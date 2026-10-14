import { ClientApprovalStatus, EntityType, TaskStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/errorHandler';
import { sanitizeHtml } from '../utils/sanitize';
import { generatePdfFromHtml } from './pdf.service';
import { readDocumentAsset } from './binaryAssets.service';
import { storage } from './storage.service';
import { storageKeys } from './storageKeys.service';
import { sendClientApprovalNotification, sendClientRejectionNotification } from './email.service';
import { boundedWordExport, wordFromPdf } from './wordExport.service';

function releaseQuery(id: string, userId: string, organizationId: string) {
  return {
    ...(id ? { id } : {}), userId, organizationId, revokedAt: null,
    user: { role: 'CLIENT' as const, accountStatus: 'active', emailVerifiedAt: { not: null } },
    matter: { accessGrants: { some: { userId, organizationId, revokedAt: null } }, client: { organizationId, accessGrants: { some: { userId, organizationId, revokedAt: null } } } }
  };
}

const publicReleaseSelect = {
  id: true, canDecide: true, createdAt: true,
  clientId: true, matterId: true,
  document: { select: { id: true, title: true, clientId: true, matterId: true, organizationId: true } },
  documentVersion: { select: { id: true, versionNumber: true } },
  matter: { select: { id: true, title: true, matterCode: true, clientId: true } },
  approval: { select: { id: true, status: true, expiresAt: true, approvedAt: true, rejectedAt: true, rejectionReason: true } }
};

export async function listClientMatters(userId: string, organizationId: string) {
  const grants = await prisma.clientMatterAccess.findMany({
    where: {
      userId, organizationId, revokedAt: null,
      matter: { client: { organizationId, accessGrants: { some: { userId, organizationId, revokedAt: null } } } }
    },
    take: 50, orderBy: { matter: { updatedAt: 'desc' } }, select: { matter: { select: { id: true, title: true, matterCode: true, status: true, updatedAt: true, client: { select: { name: true } }, documentReleases: { where: { userId, organizationId, revokedAt: null }, select: { id: true, approval: { select: { status: true } } } } } } }
  });
  return grants.map(({ matter }) => ({ ...matter, releasedDocumentCount: matter.documentReleases.length, pendingDecisionCount: matter.documentReleases.filter(r => r.approval?.status === ClientApprovalStatus.PENDING).length })).map(({ documentReleases: _internal, ...matter }) => matter);
}

export async function listClientMatterDocuments(matterId: string | undefined, userId: string, organizationId: string) {
  if (matterId) {
    const access = await prisma.clientMatterAccess.findFirst({
      where: { matterId, userId, organizationId, revokedAt: null, matter: { client: { organizationId, accessGrants: { some: { userId, organizationId, revokedAt: null } } } } }
    });
    if (!access) throw new AppError('Matter not found.', 404);
  }
  const releases = await prisma.clientDocumentRelease.findMany({ where: { ...releaseQuery('', userId, organizationId), ...(matterId ? { matterId } : {}) }, select: publicReleaseSelect, orderBy: { createdAt: 'desc' }, take: 200 });
  return releases.filter(r => r.document.clientId === r.clientId && r.document.matterId === r.matterId && r.document.organizationId === organizationId && r.matter.id === r.matterId && r.matter.clientId === r.clientId).map(({ clientId: _clientId, matterId: _matterId, document, matter, ...release }) => ({ ...release, document: { id: document.id, title: document.title }, matter: { id: matter.id, title: matter.title, matterCode: matter.matterCode } }));
}

async function getAuthorizedRelease(id: string, userId: string, organizationId: string) {
  const release = await prisma.clientDocumentRelease.findFirst({ where: releaseQuery(id, userId, organizationId), include: { document: { select: { id: true, title: true, clientId: true, matterId: true, organizationId: true, currentVersion: true, language: true, template: { select: { documentType: true } } } }, documentVersion: true, matter: { select: { id: true, title: true, matterCode: true, clientId: true } }, approval: true } });
  if (!release || release.documentVersion.documentId !== release.documentId || release.document.clientId !== release.clientId || release.document.matterId !== release.matterId || release.document.organizationId !== organizationId || release.matter.id !== release.matterId || release.matter.clientId !== release.clientId) throw new AppError('Document release not found.', 404);
  return release;
}

export async function getClientRelease(id: string, userId: string, organizationId: string) {
  const release = await getAuthorizedRelease(id, userId, organizationId);
  const signatureRequests = await prisma.signatureRequest.findMany({
    where: { documentId: release.documentId, documentVersionId: release.documentVersionId, signers: { some: { clientId: release.clientId } } },
    select: { status: true, expiresAt: true, signers: { where: { clientId: release.clientId }, select: { status: true, signingOrder: true } } }
  });
  return {
    id: release.id, title: release.document.title, matter: release.matter,
    version: release.documentVersion.versionNumber, contentHtml: sanitizeHtml(release.documentVersion.content),
    releasedAt: release.createdAt, canDecide: release.canDecide,
    approval: release.approval ? { status: release.approval.status, expiresAt: release.approval.expiresAt, approvedAt: release.approval.approvedAt, rejectedAt: release.approval.rejectedAt, rejectionReason: release.approval.rejectionReason } : null,
    signatures: signatureRequests.map(request => ({ status: request.status, expiresAt: request.expiresAt, signers: request.signers.map(s => ({ status: s.status, signingOrder: s.signingOrder })) }))
  };
}

export async function getClientReleaseWord(id: string, userId: string, organizationId: string) {
  const release = await getAuthorizedRelease(id, userId, organizationId);
  return boundedWordExport(async () => wordFromPdf(await getClientReleasePdfForRelease(release)));
}

async function getClientReleasePdfForRelease(release: Awaited<ReturnType<typeof getAuthorizedRelease>>) {
  const latestSigning = await prisma.signatureRequest.findFirst({ where: { documentId: release.documentId, document: { organizationId: release.organizationId } }, orderBy: { createdAt: 'desc' }, select: { status: true, documentVersionId: true } });
  if (latestSigning?.status === 'COMPLETED' && latestSigning.documentVersionId === release.documentVersionId) {
    try { return await storage.getFile(storageKeys.documentSealed(release.documentId)); }
    catch { throw new AppError('The completed signed PDF is unavailable. Contact your legal team.', 404); }
  }
  const filename = `document_${release.documentId}_v${release.documentVersion.versionNumber}.pdf`;
  const asset = await prisma.documentAsset.findUnique({ where: { documentId_filename: { documentId: release.documentId, filename } }, select: { documentId: true, filename: true, data: true, storageKey: true } });
  if (asset) return readDocumentAsset(asset);
  if (release.document.template.documentType === 'manual_docx') {
    try { return await storage.getFile(storageKeys.documentGenerated(release.documentId, release.documentVersion.versionNumber)); }
    catch { throw new AppError('The released PDF is not available. Contact your legal team.', 404); }
  }
  return generatePdfFromHtml(release.documentVersion.content, release.document.language || undefined, release.documentVersion.pageSetup as any);
}

export async function getClientReleasePdf(id: string, userId: string, organizationId: string) {
  return getClientReleasePdfForRelease(await getAuthorizedRelease(id, userId, organizationId));
}

export async function decideClientRelease(params: { id: string; userId: string; organizationId: string; action: 'approve' | 'reject'; rejectionReason?: string }) {
  const release = await getAuthorizedRelease(params.id, params.userId, params.organizationId);
  if (!release.canDecide || !release.approval || release.approval.documentVersionId !== release.documentVersionId) throw new AppError('You are not the designated approver for this document version.', 403);
  const currentApproverGrant = await prisma.clientMatterAccess.findFirst({ where: { userId: params.userId, matterId: release.matterId, organizationId: params.organizationId, revokedAt: null, canDecide: true }, select: { id: true } });
  if (!currentApproverGrant) throw new AppError('Your approval authority for this matter is no longer active.', 403);
  const now = new Date();
  if (release.approval.status !== ClientApprovalStatus.PENDING || release.approval.expiresAt <= now) throw new AppError('This approval is no longer pending. Contact your legal team for the latest version.', 409);
  if (params.action === 'reject' && !params.rejectionReason?.trim()) throw new AppError('Please provide a reason when requesting changes.', 422);
  const nextStatus = params.action === 'approve' ? ClientApprovalStatus.ACCEPTED : ClientApprovalStatus.REJECTED;
  try {
    await prisma.$transaction(async tx => {
      const updated = await tx.clientAgreementApproval.updateMany({ where: { id: release.approval!.id, documentVersionId: release.documentVersionId, status: ClientApprovalStatus.PENDING, expiresAt: { gt: now } }, data: { status: nextStatus, usedAt: now, approvedAt: params.action === 'approve' ? now : null, rejectedAt: params.action === 'reject' ? now : null, rejectionReason: params.action === 'reject' ? params.rejectionReason!.trim() : null, decidedByUserId: params.userId } });
      if (!updated.count) throw new AppError('This approval has already been recorded or expired.', 409);
      if (params.action === 'reject') {
        // Reopen only the exact version the Client decided on. The immutable
        // release/version remains available for audit and download, while the
        // live document becomes a new editable revision rather than staying
        // sealed after a prior Partner approval.
        const reopened = await tx.legalDocument.updateMany({
          where: {
            id: release.documentId,
            organizationId: params.organizationId,
            currentVersion: release.documentVersion.versionNumber
          },
          data: { status: 'rejected', lockedAt: null, pdfExportUrl: null }
        });
        if (reopened.count > 0) {
          await tx.workflowTask.updateMany({
            where: { id: release.approval!.taskId, documentId: release.documentId, organizationId: params.organizationId, status: TaskStatus.under_review },
            data: { status: TaskStatus.in_progress }
          });
        }
      }
      const task = await tx.workflowTask.findFirst({ where: { documentId: release.documentId, organizationId: params.organizationId }, orderBy: { updatedAt: 'desc' }, select: { assigneeId: true, assignedById: true, client: { select: { name: true } } } });
      await tx.activityLog.create({ data: { userId: params.userId, action: params.action === 'approve' ? 'CLIENT_PORTAL_APPROVED' : 'CLIENT_PORTAL_REJECTED', entityType: EntityType.document, entityId: release.documentId, entityName: release.document.title, details: `Client account recorded ${params.action} for released version ${release.documentVersion.versionNumber}.${params.action === 'reject' ? ` Reason: ${params.rejectionReason!.trim()}` : ''}`, organizationId: params.organizationId } });
      if (task) {
        const recipientIds = [...new Set([task.assigneeId, task.assignedById])];
        await tx.notification.createMany({ data: recipientIds.map(userId => ({ userId, title: params.action === 'approve' ? 'Client approved document' : 'Client requested changes', message: `${task.client.name} ${params.action === 'approve' ? 'approved' : 'requested changes to'} ${release.document.title} (v${release.documentVersion.versionNumber}).`, type: params.action === 'approve' ? 'approval' : 'rejection', linkId: release.documentId })) });
      }
    }, { isolationLevel: 'Serializable', maxWait: 5_000, timeout: 15_000 });
  } catch (error: any) {
    if (error instanceof AppError) throw error;
    if (error?.code === 'P2034') throw new AppError('Another update is being processed. Refresh and check the decision status.', 409);
    throw error;
  }
  const task = await prisma.workflowTask.findFirst({ where: { documentId: release.documentId, organizationId: params.organizationId }, select: { id: true, client: { select: { name: true } }, assignee: { select: { name: true, email: true } }, assignedBy: { select: { email: true } } } });
  if (task) {
    const common = { recipientEmails: [...new Set([task.assignee.email, task.assignedBy.email])], clientName: task.client.name, matterTitle: release.document.title, lawyerName: task.assignee.name, versionNumber: release.documentVersion.versionNumber, taskId: task.id, documentId: release.documentId };
    const email = params.action === 'approve' ? sendClientApprovalNotification({ ...common, approvedAt: now.toISOString() }) : sendClientRejectionNotification({ ...common, rejectedAt: now.toISOString(), rejectionReason: params.rejectionReason });
    email.catch(() => console.error('Client decision email delivery failed.'));
  }
  return { status: nextStatus };
}

export async function revokeClientDocumentRelease(id: string, userId: string, organizationId: string) {
  const release = await prisma.clientDocumentRelease.findFirst({ where: { id, organizationId, revokedAt: null }, select: { documentId: true, document: { select: { title: true } } } });
  if (!release) throw new AppError('Document release not found.', 404);
  await prisma.$transaction(async tx => {
    const result = await tx.clientDocumentRelease.updateMany({ where: { id, organizationId, revokedAt: null }, data: { revokedAt: new Date() } });
    if (!result.count) throw new AppError('Document release not found.', 404);
    await tx.activityLog.create({ data: { userId, action: 'CLIENT_DOCUMENT_RELEASE_REVOKED', entityType: EntityType.document, entityId: release.documentId, entityName: release.document.title, details: 'Client document release access was revoked by the Partner.', organizationId } });
  });
  return { revoked: true };
}

export async function listVerifiedClientAccounts(organizationId: string) {
  return prisma.user.findMany({ where: { organizationId, role: 'CLIENT', accountStatus: 'active', emailVerifiedAt: { not: null } }, select: { id: true, name: true, email: true }, orderBy: { name: 'asc' }, take: 500 });
}

export async function grantClientMatterAccess(params: { clientUserId: string; clientId: string; matterId: string; grantedById: string; organizationId: string; canDecide: boolean }) {
  const [account, client, matter] = await Promise.all([
    prisma.user.findFirst({ where: { id: params.clientUserId, organizationId: params.organizationId, role: 'CLIENT', accountStatus: 'active', emailVerifiedAt: { not: null } }, select: { id: true } }),
    prisma.client.findFirst({ where: { id: params.clientId, organizationId: params.organizationId }, select: { id: true } }),
    prisma.matter.findFirst({ where: { id: params.matterId, clientId: params.clientId }, select: { id: true, clientId: true } })
  ]);
  if (!account || !client || !matter || matter.clientId !== client.id) throw new AppError('Choose a verified Client account, Client record, and matching matter in your organization.', 404);
  const now = new Date();
  await prisma.$transaction(async tx => {
    await tx.clientAccess.upsert({
      where: { userId_clientId: { userId: account.id, clientId: client.id } },
      create: { userId: account.id, clientId: client.id, organizationId: params.organizationId, grantedById: params.grantedById, relationshipVerifiedAt: now },
      update: { organizationId: params.organizationId, grantedById: params.grantedById, relationshipVerifiedAt: now, revokedAt: null }
    });
    await tx.clientMatterAccess.upsert({
      where: { userId_matterId: { userId: account.id, matterId: matter.id } },
      create: { userId: account.id, matterId: matter.id, organizationId: params.organizationId, grantedById: params.grantedById, canDecide: params.canDecide },
      update: { organizationId: params.organizationId, grantedById: params.grantedById, revokedAt: null, canDecide: params.canDecide }
    });
    await tx.activityLog.create({ data: { userId: params.grantedById, action: 'CLIENT_MATTER_ACCESS_GRANTED', entityType: EntityType.user, entityId: account.id, entityName: 'Client matter access', details: `Partner verified and linked a Client account to Client record ${client.id} and matter ${matter.id}; designated approver: ${params.canDecide ? 'yes' : 'no'}.`, organizationId: params.organizationId } });
  }, { isolationLevel: 'Serializable', maxWait: 5_000, timeout: 15_000 });
  return { linked: true, canDecide: params.canDecide };
}

export async function revokeClientMatterAccess(params: { clientUserId: string; matterId: string; revokedById: string; organizationId: string }) {
  const grant = await prisma.clientMatterAccess.findFirst({ where: { userId: params.clientUserId, matterId: params.matterId, organizationId: params.organizationId, revokedAt: null }, select: { id: true, matter: { select: { title: true } } } });
  if (!grant) throw new AppError('Client matter access was not found.', 404);
  await prisma.$transaction(async tx => {
    const now = new Date();
    await tx.clientMatterAccess.update({ where: { id: grant.id }, data: { revokedAt: now, canDecide: false } });
    await tx.clientDocumentRelease.updateMany({ where: { userId: params.clientUserId, matterId: params.matterId, organizationId: params.organizationId, revokedAt: null }, data: { revokedAt: now } });
    await tx.activityLog.create({ data: { userId: params.revokedById, action: 'CLIENT_MATTER_ACCESS_REVOKED', entityType: EntityType.user, entityId: params.clientUserId, entityName: 'Client matter access', details: `Partner revoked Client access to matter ${grant.matter.title}.`, organizationId: params.organizationId } });
  }, { isolationLevel: 'Serializable', maxWait: 5_000, timeout: 15_000 });
  return { revoked: true };
}

