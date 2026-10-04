import crypto from 'crypto';
import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/errorHandler';
import { assertClientMatter, hashCapability, issueClientActionProof, clientWorkspaceUrl } from './client-workspace-security.service';
import { listClientMatters, listClientMatterDocuments } from './client-portal.service';
import { sendClientWorkspaceEmail } from './email.service';
import { createClientDeliveryQuote } from './client-approval.service';
import { createRazorpayTestOrder, verifyRazorpayTestPayment } from './delivery-payment.service';
import { getSignerDetails, submitSignature, declineSignature } from './signature.service';
import { sanitizeHtml } from '../utils/sanitize';

const progress: Record<string, string> = { assigned: 'Your legal team is assigned', in_progress: 'Drafting in progress', draft_ready: 'Draft prepared for legal review', under_review: 'Review in progress', approved: 'Approved — signing and fulfillment', completed: 'Completed' };

export async function setRequestAuthority(requestId: string, partnerId: string, organizationId: string, permissions: { canDecide: boolean; canPay: boolean }) {
  const request = await prisma.clientRequest.findFirst({ where: { id: requestId, organizationId, status: 'CONVERTED' } });
  if (!request?.requesterUserId || !request.convertedMatterId || !request.convertedClientId) throw new AppError('Connect this accepted request first.', 409);
  await assertClientMatter(request.requesterUserId, organizationId, request.convertedMatterId);
  await prisma.$transaction(async tx => {
    await tx.clientMatterAccess.updateMany({ where: { userId: request.requesterUserId!, organizationId, matterId: request.convertedMatterId!, revokedAt: null }, data: permissions });
    await tx.clientDocumentRelease.updateMany({ where: { userId: request.requesterUserId!, organizationId, matterId: request.convertedMatterId!, clientId: request.convertedClientId!, revokedAt: null, approvalId: { not: null } }, data: { canDecide: permissions.canDecide } });
    await tx.clientRequest.update({ where: { id: request.id }, data: { portalCanDecide: permissions.canDecide, portalCanPay: permissions.canPay } });
    await tx.activityLog.create({ data: { userId: partnerId, organizationId, action: 'CLIENT_ACTION_AUTHORITY_UPDATED', entityType: 'task', entityId: request.convertedTaskId || request.id, entityName: request.serviceTitleSnapshot, details: `Approval authority: ${permissions.canDecide}; payment authority: ${permissions.canPay}. Signing remains separately assigned.` } });
  });
  return { updated: true };
}

export async function sendRequestClaim(requestId: string, partnerId: string, organizationId: string, permissions: { canDecide: boolean; canPay: boolean }) {
  const request = await prisma.clientRequest.findFirst({ where: { id: requestId, organizationId, status: 'CONVERTED', requesterUserId: null } });
  if (!request?.convertedMatterId || !request.convertedClientId) throw new AppError('Only an accepted, unclaimed request can receive a connection link.', 409);
  const token = crypto.randomBytes(32).toString('hex');
  const result = await prisma.clientRequest.updateMany({ where: { id: request.id, organizationId, requesterUserId: null, status: 'CONVERTED' }, data: { claimTokenHash: hashCapability(token), claimExpiresAt: new Date(Date.now() + 7 * 86400_000), portalCanDecide: permissions.canDecide, portalCanPay: permissions.canPay } });
  if (!result.count) throw new AppError('This request has already been connected.', 409);
  const sent = await sendClientWorkspaceEmail(request.contactEmail, request.contactName, clientWorkspaceUrl(`/client/claim/${token}`));
  if (!sent.success) throw new AppError('The connection email could not be delivered. Please retry.', 502);
  await prisma.activityLog.create({ data: { userId: partnerId, organizationId, action: 'CLIENT_WORKSPACE_CLAIM_SENT', entityType: 'task', entityId: request.convertedTaskId || request.id, entityName: request.serviceTitleSnapshot, details: 'Sent an expiring connection link for the accepted Client request.' } });
  return { sent: true };
}

export async function claimClientRequest(token: string, userId: string, organizationId: string) {
  const account = await prisma.user.findFirst({ where: { id: userId, organizationId, role: 'CLIENT', accountStatus: 'active', emailVerifiedAt: { not: null } }, select: { id: true, email: true } });
  if (!account) throw new AppError('Your Client account must be active and email verified before you connect this request. Verify your email, sign in again, and reopen the invitation.', 403);
  // Do not include email or request metadata in the lookup error. The random,
  // high-entropy capability remains required; organization scope is authoritative.
  const request = await prisma.clientRequest.findFirst({ where: { claimTokenHash: hashCapability(token), organizationId, status: 'CONVERTED' } });
  if (!request) throw new AppError('This invitation is invalid, already used, or belongs to another organization. Ask the Partner handling your request to send a new connection invitation.', 410);
  if (!request.claimExpiresAt || request.claimExpiresAt <= new Date()) throw new AppError('This invitation has expired. Ask the Partner handling your request to send a new connection invitation.', 410);
  if (request.contactEmail.trim().toLowerCase() !== account.email.trim().toLowerCase()) throw new AppError('This invitation was sent to a different email address. Sign in using the verified Client account for the address that received it, or ask the Partner to correct the request contact and resend the invitation.', 403);
  if ((request.requesterUserId && request.requesterUserId !== userId) || !request.convertedMatterId || !request.convertedClientId || !request.reviewedById) throw new AppError('This invitation can no longer connect to a Client workspace. Ask the Partner handling your request for help.', 409);
  const matter = await prisma.matter.findFirst({ where: { id: request.convertedMatterId, clientId: request.convertedClientId, client: { organizationId } }, select: { id: true } });
  if (!matter) throw new AppError('The accepted matter is unavailable.', 404);
  await prisma.$transaction(async tx => {
    const claimed = await tx.clientRequest.updateMany({ where: { id: request.id, organizationId, requesterUserId: null, claimTokenHash: hashCapability(token), claimExpiresAt: { gt: new Date() } }, data: { requesterUserId: userId, claimTokenHash: null, claimExpiresAt: null } });
    if (!claimed.count) throw new AppError('This link has already been used. Open My requests to check the connected case.', 409);
    await tx.clientAccess.upsert({ where: { userId_clientId: { userId, clientId: request.convertedClientId! } }, create: { userId, clientId: request.convertedClientId!, organizationId, grantedById: request.reviewedById!, relationshipVerifiedAt: new Date() }, update: { revokedAt: null } });
    await tx.clientMatterAccess.upsert({ where: { userId_matterId: { userId, matterId: matter.id } }, create: { userId, matterId: matter.id, organizationId, grantedById: request.reviewedById!, canDecide: request.portalCanDecide, canPay: request.portalCanPay }, update: { revokedAt: null, canDecide: request.portalCanDecide, canPay: request.portalCanPay } });
    const approvals = await tx.clientAgreementApproval.findMany({ where: { clientId: request.convertedClientId!, document: { matterId: matter.id, organizationId }, documentVersionId: { not: null } }, select: { id: true, documentId: true, documentVersionId: true } });
    for (const approval of approvals) await tx.clientDocumentRelease.upsert({ where: { userId_documentVersionId: { userId, documentVersionId: approval.documentVersionId! } }, create: { userId, clientId: request.convertedClientId!, matterId: matter.id, documentId: approval.documentId, documentVersionId: approval.documentVersionId!, approvalId: approval.id, organizationId, releasedById: request.reviewedById!, canDecide: request.portalCanDecide }, update: {} });
    await tx.activityLog.create({ data: { userId, organizationId, action: 'CLIENT_WORKSPACE_CONNECTED', entityType: 'task', entityId: request.convertedTaskId || request.id, entityName: request.serviceTitleSnapshot, details: 'Verified Client used a request-specific connection capability.' } });
  }, { isolationLevel: 'Serializable' });
  return { matterId: matter.id };
}

export async function getClientMatterLifecycle(userId: string, organizationId: string, matterId: string) {
  const grant = await assertClientMatter(userId, organizationId, matterId);
  const [matter, tasks, documents, request] = await Promise.all([
    prisma.matter.findUnique({ where: { id: matterId }, select: { id: true, title: true, matterCode: true, status: true, createdAt: true } }),
    prisma.workflowTask.findMany({ where: { matterId, clientId: grant.matter.clientId, organizationId }, select: { status: true, updatedAt: true, dueDate: true, assignee: { select: { name: true, role: true } } }, orderBy: { createdAt: 'desc' } }),
    listClientMatterDocuments(matterId, userId, organizationId),
    prisma.clientRequest.findFirst({ where: { requesterUserId: userId, organizationId, convertedMatterId: matterId }, select: { serviceTitleSnapshot: true, status: true, createdAt: true, convertedAt: true } })
  ]);
  const documentIds = documents.map(d => d.document.id);
  const [deliveries, quotes, notifications, signers] = await Promise.all([
    prisma.documentDelivery.findMany({ where: { organizationId, clientId: grant.matter.clientId, documentId: { in: documentIds } }, select: { documentId: true, option: true, status: true, isMock: true, provider: true, pricePaise: true, estimatedDate: true, updatedAt: true, pickupAddress: true, pickupContactName: true, pickupContactPhone: true, pickupInstructions: true, events: { select: { toStatus: true, createdAt: true }, orderBy: { createdAt: 'asc' } } } }),
    prisma.paymentQuote.findMany({ where: { organizationId, clientId: grant.matter.clientId, documentId: { in: documentIds } }, select: { id: true, documentId: true, totalPaise: true, currency: true, lineItems: true, expiresAt: true, createdAt: true, orders: { select: { id: true, status: true, provider: true, amountPaise: true, currency: true, verifiedAt: true, createdAt: true } } }, orderBy: { createdAt: 'desc' } }),
    prisma.clientNotification.findMany({ where: { organizationId, clientId: grant.matter.clientId, documentId: { in: documentIds } }, select: { id: true, title: true, message: true, createdAt: true, documentId: true }, orderBy: { createdAt: 'desc' }, take: 50 }),
    prisma.documentSigner.findMany({ where: { userId, clientId: grant.matter.clientId, signerType: 'EXISTING_CLIENT', signatureRequest: { document: { matterId, organizationId }, documentId: { in: documentIds } } }, select: { id: true, signerName: true, status: true, expiresAt: true, signingOrder: true, signatureRequest: { select: { documentId: true, documentVersionId: true, status: true, signingMode: true } } } })
  ]);
  return { matter, request, progress: tasks.map(t => ({ label: progress[t.status] || 'Legal team is processing your matter', status: t.status, handler: t.assignee.name, handlerRole: t.assignee.role === 'BOSS' ? 'Partner' : 'Lawyer', updatedAt: t.updatedAt, dueDate: t.dueDate })), documents, deliveries, quotes, notifications,
    signers: signers.filter(s => documents.some(d => d.document.id === s.signatureRequest.documentId && d.documentVersion.id === s.signatureRequest.documentVersionId)), permissions: { canDecide: grant.canDecide, canPay: grant.canPay } };
}

export async function listTaskSignerAccounts(taskId: string, organizationId: string) {
  const task = await prisma.workflowTask.findFirst({ where: { id: taskId, organizationId }, select: { matterId: true, clientId: true } });
  if (!task) throw new AppError('Task not found.', 404);
  return prisma.user.findMany({ where: { organizationId, role: 'CLIENT', accountStatus: 'active', emailVerifiedAt: { not: null }, clientAccessGrants: { some: { clientId: task.clientId, organizationId, revokedAt: null } }, matterAccessGrants: { some: { matterId: task.matterId, organizationId, revokedAt: null } } }, select: { id: true, name: true, email: true }, take: 100 });
}

export async function getClientOverview(userId: string, organizationId: string) {
  const [requests, matters, documents] = await Promise.all([
    prisma.clientRequest.findMany({ where: { requesterUserId: userId, organizationId }, select: { id: true, status: true, serviceTitleSnapshot: true, partnerResponse: true, convertedMatterId: true, createdAt: true, updatedAt: true }, orderBy: { createdAt: 'desc' }, take: 100 }),
    listClientMatters(userId, organizationId), listClientMatterDocuments(undefined, userId, organizationId)
  ]);
  const lifecycles = await Promise.all(matters.map(m => getClientMatterLifecycle(userId, organizationId, m.id)));
  return { requests, matters, documents, cases: lifecycles, updatedAt: new Date() };
}

export async function clientFulfillmentAction(releaseId: string, userId: string, organizationId: string, action: 'quote' | 'order' | 'verify', input: any) {
  const release = await prisma.clientDocumentRelease.findFirst({ where: { id: releaseId, userId, organizationId, revokedAt: null }, select: { approvalId: true } });
  if (!release?.approvalId) throw new AppError('Released review not found.', 404);
  const rawToken = await issueClientActionProof('REVIEW', release.approvalId, userId, organizationId);
  if (action === 'quote') return createClientDeliveryQuote({ ...input, rawToken });
  if (action === 'order') return createRazorpayTestOrder({ rawToken, quoteId: input.quoteId });
  return verifyRazorpayTestPayment({ ...input, rawToken });
}

export async function clientSigningAction(signerId: string, userId: string, organizationId: string, action: 'read' | 'sign' | 'decline', input: any = {}) {
  const rawToken = await issueClientActionProof('SIGNER', signerId, userId, organizationId);
  if (action === 'read') {
    const details = await getSignerDetails(rawToken);
    if (!details.valid) throw new AppError(details.message || 'Signing is unavailable.', 409);
    return { title: details.documentTitle, version: details.documentVersionNumber, signerName: details.signerName, contentHtml: sanitizeHtml(details.documentContent || '') };
  }
  const result = action === 'sign' ? await submitSignature({ ...input, rawToken }) : await declineSignature({ ...input, rawToken });
  if (!result.success) throw new AppError(result.message || 'Signing action unavailable.', 409);
  return result;
}
