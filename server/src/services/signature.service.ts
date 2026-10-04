import crypto from 'crypto';
import { resolveClientActionTokenHash, clientWorkspaceUrl, assertClientMatter } from './client-workspace-security.service';
import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/errorHandler';
import { assertStaffRole } from '../middlewares/authorize';
import { storage } from './storage.service';
import { storageKeys } from './storageKeys.service';
import {
  SignatureRequestStatus,
  SignerStatus,
  SignerType,
  SignatureType,
  EntityType,
  DocumentStatus
} from '@prisma/client';
import {
  sendSignatureRequestEmail,
  sendSignatureCompletedEmail,
  sendSignatureDeclinedEmail,
  buildPdfBufferFromVersion
} from './email.service';

const APP_BASE_URL = (process.env.APP_BASE_URL || 'http://localhost:5000').replace(/\/+$/, '');
const SIGNER_TOKEN_EXPIRY_DAYS = parseInt(process.env.SIGNER_TOKEN_EXPIRY_DAYS || '7', 10);
const SIGNATURE_REQUEST_EXPIRY_DAYS = parseInt(process.env.SIGNATURE_REQUEST_EXPIRY_DAYS || '30', 10);

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CreateSignerInput {
  signerName: string;
  signerEmail: string;
  signerRole: string;
  signerType: 'INTERNAL_USER' | 'EXISTING_CLIENT' | 'EXTERNAL';
  signingOrder: number;
  userId?: string;   // for INTERNAL_USER
  clientId?: string; // for EXISTING_CLIENT
}

const VALID_SIGNER_TYPES = new Set<CreateSignerInput['signerType']>([
  'INTERNAL_USER',
  'EXISTING_CLIENT',
  'EXTERNAL',
]);

async function ensureTaskMatchesDocument(params: {
  task: { id: string; documentId: string | null; templateId: string; clientId: string; matterId: string };
  document: { id: string; templateId: string; clientId: string; matterId: string };
}) {
  const { task, document } = params;
  if (task.documentId && task.documentId !== document.id) {
    throw new AppError('The selected task is linked to a different document.', 422);
  }
  if (task.templateId !== document.templateId || task.clientId !== document.clientId || task.matterId !== document.matterId) {
    throw new AppError('The selected task does not match this document, client, matter, and template.', 422);
  }
  if (!task.documentId) {
    await prisma.workflowTask.update({
      where: { id: task.id },
      data: { documentId: document.id },
    });
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function generateSecureToken(): { raw: string; hash: string } {
  const raw = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(raw).digest('hex');
  return { raw, hash };
}

/**
 * Injects signature images into the sig-line divs of the agreement HTML.
 * Matches signers by role and name (case-insensitive) in the execution block.
 * Preserves ALL original formatting, margins, typography, and agreement structure.
 */
export function injectSignaturesIntoHtml(
  html: string,
  signers: Array<{
    signerName: string;
    signerRole: string;
    signatureData: string | null;
    signedAt: Date | null;
    signingOrder?: number;
    isMock?: boolean;
  }>
): string {
  // 1. Sort signers by signingOrder
  const sortedSigners = [...signers].sort((a, b) => {
    return (a.signingOrder || 0) - (b.signingOrder || 0);
  });

  // 2. Generate the dynamic signature blocks HTML
  const signerBlocksHtml = sortedSigners.map((signer) => {
    const signedAtStr = signer.signedAt
      ? new Date(signer.signedAt).toLocaleString('en-IN', {
          day: 'numeric', month: 'long', year: 'numeric',
          hour: '2-digit', minute: '2-digit', hour12: true
        })
      : '';

    return `
    <div class="sig-col" style="flex: 1 1 200pt; max-width: calc(50% - 20pt); min-width: 180pt; margin-bottom: 20pt; page-break-inside: avoid; break-inside: avoid; display: flex; flex-direction: column;">
      <div style="height: 55px; margin-bottom: 4px; display: flex; flex-direction: column; justify-content: flex-end;">
        ${signer.signatureData ? `
          <img src="${signer.signatureData}" alt="Signature of ${signer.signerName}" style="max-height: 48px; max-width: 180px; display: block; mix-blend-mode: multiply;" />
          <span style="font-size: 7.5pt; color: #555; display: block; font-family: Arial, sans-serif; margin-top: 2px;">
            ${signer.isMock ? 'DEMO / MOCK Aadhaar e-Sign · ' : 'Digitally signed by '}${signer.signerName} · ${signedAtStr}
          </span>
        ` : ''}
      </div>
      <div class="sig-line" style="border-top: 1px solid #000; margin-top: 4px; margin-bottom: 5px; width: 100%;"></div>
      <p class="sig-name" style="font-weight: bold; font-size: 12pt; margin: 0 0 2px 0; font-family: 'Times New Roman', Times, serif;">${signer.signerName}</p>
      <p class="sig-role" style="font-size: 11pt; margin: 0; font-family: 'Times New Roman', Times, serif;">${signer.signerRole}</p>
    </div>`;
  }).join('\n');

  const signatureSectionHtml = `
    <div class="sig-grid" style="display: flex; flex-wrap: wrap; row-gap: 30pt; column-gap: 40pt; width: 100%; margin-top: 20pt;">
      ${signerBlocksHtml}
    </div>`;

  // 3. Strip out the hardcoded signature section and replace it!
  const witnessWhereofRegex = /(?:<p[^>]*>)?\s*<strong>\s*IN WITNESS WHEREOF<\/strong>[\s\S]*?<\/p>/i;
  const whereofMatch = html.match(witnessWhereofRegex);

  let bodyBeforeExecution = html;
  let execHeadingHtml = `<p class="exec-heading"><strong>IN WITNESS WHEREOF</strong>, the Parties have executed this Agreement by affixing their signatures below.</p>`;

  if (whereofMatch) {
    execHeadingHtml = whereofMatch[0];
    const index = html.indexOf(whereofMatch[0]);
    bodyBeforeExecution = html.substring(0, index);
  } else {
    const executionDivIndex = html.indexOf('<div class="execution">');
    if (executionDivIndex !== -1) {
      bodyBeforeExecution = html.substring(0, executionDivIndex);
    } else {
      const hrIndex = html.indexOf('<hr style="margin: 40px 0; border: 1px solid #000;"/>');
      if (hrIndex !== -1) {
        bodyBeforeExecution = html.substring(0, hrIndex);
      } else {
        const sigRowIndex = html.indexOf('<div class="sig-row">');
        if (sigRowIndex !== -1) {
          bodyBeforeExecution = html.substring(0, sigRowIndex);
        }
      }
    }
  }

  // Clean up any stray open tags at the end of bodyBeforeExecution
  bodyBeforeExecution = bodyBeforeExecution.trim().replace(/<div class="execution">\s*$/i, '');
  bodyBeforeExecution = bodyBeforeExecution.trim().replace(/<hr[^>]*>\s*$/i, '');

  // 4. Extract trailing tags of the HTML document
  let trailingHtml = '</div>\n</body>\n</html>';
  const scriptMatch = html.match(/(<\/div>\s*)*<script[\s\S]*<\/html>\s*$/i);
  if (scriptMatch) {
    trailingHtml = scriptMatch[0];
  } else {
    const bodyHtmlMatch = html.match(/(<\/div>\s*)*<\/body>\s*<\/html>\s*$/i);
    if (bodyHtmlMatch) {
      trailingHtml = bodyHtmlMatch[0];
    }
  }

  // Return the reconstructed HTML with the new dynamic signature section!
  return `
${bodyBeforeExecution}
<div class="execution" style="margin-top: 28pt; padding-top: 14pt; border-top: 2px solid #000; page-break-inside: avoid; break-inside: avoid; width: 100%;">
  ${execHeadingHtml}
  ${signatureSectionHtml}
</div>
${trailingHtml}
  `.trim();
}

// ─── Service Functions ────────────────────────────────────────────────────────

/**
 * Creates a SignatureRequest for the latest DocumentVersion and initialises all signers.
 * Immediately activates the first signer and dispatches their signing email.
 */
export async function createSignatureRequest(params: {
  taskId: string;
  documentId: string;
  requestingUserId: string;
  requestingUserRole: string;
  organizationId: string;
  signers: CreateSignerInput[];
  signingMode?: 'DIGITAL' | 'MANUAL';
}) {
  const { taskId, documentId, requestingUserId, requestingUserRole, organizationId, signers } = params;
  const signingMode = params.signingMode || 'DIGITAL';

  // 1. RBAC: only BOSS may start a signing process
  if (requestingUserRole !== 'BOSS') {
    throw new AppError('Only Senior Partners can initiate a signing process.', 403);
  }

  if (signingMode !== 'DIGITAL' && signingMode !== 'MANUAL') {
    throw new AppError('Signing mode must be DIGITAL or MANUAL.', 422);
  }

  if (!signers || signers.length === 0) {
    throw new AppError('At least one signer is required.', 422);
  }

  // 2. Validate task belongs to org
  const task = await prisma.workflowTask.findFirst({
    where: { id: taskId, organizationId }
  });
  if (!task) throw new AppError('Workflow task not found.', 404);

  // 3. Validate document belongs to org
  const doc = await prisma.legalDocument.findFirst({
    where: { id: documentId, organizationId },
    include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } }
  });
  if (!doc) throw new AppError('Legal document not found.', 404);
  await ensureTaskMatchesDocument({ task, document: doc });

  // 4. Ensure we have an exact DocumentVersion snapshot
  let latestVersion = doc.versions[0];
  if (!latestVersion) {
    latestVersion = await prisma.documentVersion.create({
      data: {
        documentId: doc.id,
        versionNumber: doc.currentVersion || 1,
        content: doc.content,
        variablesState: doc.variables || {},
        changeDescription: 'Approved version snapshot for signing',
        authorId: doc.authorId
      }
    });
  }

  // 5. Prevent duplicate active/completed signing requests or sealed documents
  if (doc.lockedAt !== null) {
    throw new AppError('This document is sealed and cannot start a signing process.', 409);
  }

  const existingRequest = await prisma.signatureRequest.findFirst({
    where: {
      documentId,
      status: { in: ['PENDING', 'IN_PROGRESS', 'COMPLETED'] }
    }
  });
  if (existingRequest) {
    if (existingRequest.status === 'COMPLETED') {
      throw new AppError('This document has already been fully signed and completed.', 409);
    } else {
      throw new AppError('An active signing process already exists for this document.', 409);
    }
  }

  // 6. Validate signer inputs and organization ownership.
  const signingOrders = new Set<number>();
  for (const signer of signers) {
    if (!VALID_SIGNER_TYPES.has(signer.signerType)) {
      throw new AppError(`Signer "${signer.signerName}" has an invalid signer type.`, 422);
    }
    if (!Number.isInteger(signer.signingOrder) || signer.signingOrder < 1 || signingOrders.has(signer.signingOrder)) {
      throw new AppError('Each signer must have a unique positive signing order.', 422);
    }
    signingOrders.add(signer.signingOrder);
    if (signer.signerType === 'INTERNAL_USER' && !signer.userId) {
      throw new AppError(`Signer "${signer.signerName}" of type INTERNAL_USER must have a userId.`, 422);
    }
    if (signer.signerType === 'EXISTING_CLIENT' && !signer.clientId) {
      throw new AppError(`Signer "${signer.signerName}" of type EXISTING_CLIENT must have a clientId.`, 422);
    }
    if (signer.userId && signer.signerType === 'EXISTING_CLIENT') {
      const grant = await assertClientMatter(signer.userId, organizationId, task.matterId);
      const account = await prisma.user.findUnique({ where: { id: signer.userId }, select: { email: true } });
      if (grant.matter.clientId !== signer.clientId || account?.email.toLowerCase() !== signer.signerEmail.trim().toLowerCase()) throw new AppError('The selected Client signer account does not match this matter or recipient.', 422);
    } else if (signer.userId && signer.signerType !== 'INTERNAL_USER') throw new AppError('External signers cannot include an account assignment.', 422);
  }

  const [internalUserIds, clientIds] = [
    signers.filter((signer) => signer.signerType === 'INTERNAL_USER').map((signer) => signer.userId!),
    signers.filter((signer) => signer.signerType === 'EXISTING_CLIENT').map((signer) => signer.clientId!),
  ];
  if (internalUserIds.length) {
    const matchingUsers = await prisma.user.count({ where: { id: { in: internalUserIds }, organizationId, role: { in: ['BOSS', 'EMPLOYEE'] }, accountStatus: 'active' } });
    if (matchingUsers !== new Set(internalUserIds).size) throw new AppError('An internal signer does not belong to this organization.', 422);
  }
  if (clientIds.length) {
    const matchingClients = await prisma.client.count({ where: { id: { in: clientIds }, organizationId } });
    if (matchingClients !== new Set(clientIds).size) throw new AppError('A client signer does not belong to this organization.', 422);
    if (clientIds.some((clientId) => clientId !== task.clientId)) {
      throw new AppError('An existing-client signer must be the client linked to this workflow task.', 422);
    }
  }

  // Auto-approve only after the request and every signer have passed validation.
  if (doc.status !== 'approved') {
    await prisma.legalDocument.update({ where: { id: doc.id }, data: { status: 'approved' } });
  }

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + SIGNATURE_REQUEST_EXPIRY_DAYS);

  // 7. Create SignatureRequest + all DocumentSigners in a transaction
  const signatureRequest = await prisma.$transaction(async (tx) => {
    const req = await tx.signatureRequest.create({
      data: {
        taskId,
        documentId,
        documentVersionId: latestVersion.id,
        status: signingMode === 'MANUAL' ? SignatureRequestStatus.IN_PROGRESS : SignatureRequestStatus.PENDING,
        signingMode,
        createdById: requestingUserId,
        expiresAt
      }
    });

    // Sort signers by signingOrder before inserting
    const sorted = [...signers].sort((a, b) => a.signingOrder - b.signingOrder);
    for (const signer of sorted) {
      if (signer.signerType === 'EXISTING_CLIENT' && signer.userId) {
        await tx.clientDocumentRelease.upsert({ where: { userId_documentVersionId: { userId: signer.userId, documentVersionId: latestVersion.id } }, create: { userId: signer.userId, clientId: task.clientId, matterId: task.matterId, organizationId, documentId: doc.id, documentVersionId: latestVersion.id, releasedById: requestingUserId, canDecide: false }, update: {} });
      }
      await tx.documentSigner.create({
        data: {
          signatureRequestId: req.id,
          userId: signer.userId || null,
          clientId: signer.clientId || null,
          signerName: signer.signerName,
          signerEmail: (signer.signerEmail || '').trim(),
          signerRole: signer.signerRole,
          signerType: signer.signerType as SignerType,
          signingOrder: signer.signingOrder,
          status: SignerStatus.PENDING
        }
      });
    }

    return req;
  });

  // 8. Log audit event
  await prisma.activityLog.create({
    data: {
      userId: requestingUserId,
      action: 'SIGNATURE_REQUESTED',
      entityType: EntityType.document,
      entityId: doc.id,
      entityName: doc.title,
      details: `Signing process started for v${latestVersion.versionNumber} with ${signers.length} signer(s).`,
      organizationId
    }
  });

  // 9. Activate the first signer (lowest signingOrder)
  if (signingMode === 'DIGITAL') {
    await activateNextSigner(signatureRequest.id, organizationId, requestingUserId, doc.id);
  }

  return { ...signatureRequest, signingMode };
}

/** Creates and completes a deterministic, clearly marked mock Aadhaar signing request. */
export async function createMockAadhaarSignatureRequest(params: {
  taskId: string;
  documentId: string;
  signerName: string;
  signerEmail: string;
  clientId?: string;
  requestingUserId: string;
  requestingUserRole: string;
  organizationId: string;
  aadhaarNumber: string;
  otp: string;
}) {
  if (params.requestingUserRole !== 'BOSS') throw new AppError('Only Senior Partners can initiate a signing process.', 403);
  if (!/^\d{12}$/.test(params.aadhaarNumber)) throw new AppError('Enter exactly 12 digits for the demo Aadhaar number.', 422);
  if (params.otp !== '123456') throw new AppError('Invalid demo OTP.', 422);

  const task = await prisma.workflowTask.findFirst({ where: { id: params.taskId, organizationId: params.organizationId } });
  if (!task) throw new AppError('Workflow task not found.', 404);
  const doc = await prisma.legalDocument.findFirst({
    where: { id: params.documentId, organizationId: params.organizationId },
    include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } }
  });
  if (!doc) throw new AppError('Legal document not found.', 404);
  await ensureTaskMatchesDocument({ task, document: doc });
  if (params.clientId && params.clientId !== task.clientId) {
    throw new AppError('The mock e-sign client does not match the selected task.', 422);
  }
  if (doc.lockedAt) throw new AppError('This document is sealed and cannot be signed again.', 409);
  const existing = await prisma.signatureRequest.findFirst({ where: { documentId: doc.id, status: { in: ['PENDING', 'IN_PROGRESS', 'COMPLETED'] } } });
  if (existing) throw new AppError('An active signing process already exists for this document.', 409);
  if (!params.signerName.trim() || !params.signerEmail.trim()) throw new AppError('Mock signer name and email are required.', 422);

  const version = doc.versions[0] || await prisma.documentVersion.create({
    data: { documentId: doc.id, versionNumber: doc.currentVersion || 1, content: doc.content, variablesState: doc.variables || {}, changeDescription: 'Mock Aadhaar signing version snapshot', authorId: doc.authorId }
  });
  const mockReference = `MOCK-AADHAAR-${crypto.randomUUID().toUpperCase()}`;
  const verifiedAt = new Date();
  const expiresAt = new Date(verifiedAt.getTime() + SIGNATURE_REQUEST_EXPIRY_DAYS * 24 * 60 * 60 * 1000);
  const transparentSignature = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

  const request = await prisma.$transaction(async (tx) => {
    const created = await tx.signatureRequest.create({
      data: { taskId: params.taskId, documentId: doc.id, documentVersionId: version.id, status: SignatureRequestStatus.IN_PROGRESS, createdById: params.requestingUserId, expiresAt, isMock: true, method: 'aadhaar_mock', mockReference, mockVerifiedAt: verifiedAt }
    });
    await tx.documentSigner.create({
      data: { signatureRequestId: created.id, clientId: params.clientId || null, signerName: params.signerName.trim(), signerEmail: params.signerEmail.trim(), signerRole: 'Client', signerType: 'EXISTING_CLIENT', signingOrder: 1, status: SignerStatus.SIGNED, signatureType: SignatureType.DIGITAL_CERTIFICATE, signatureData: transparentSignature, isMock: true, method: 'aadhaar_mock', mockReference, signedAt: verifiedAt, ipAddress: 'MOCK_CLIENT_IP', userAgent: 'LexDraft Mock Aadhaar Demo' }
    });
    return created;
  });

  await completeSignatureRequest(request.id, params.organizationId, params.requestingUserId, doc, version);
  await prisma.activityLog.create({ data: { userId: params.requestingUserId, action: 'MOCK_AADHAAR_VERIFIED', entityType: EntityType.document, entityId: doc.id, entityName: doc.title, details: `DEMO / MOCK Aadhaar e-Sign completed. Reference: ${mockReference}.`, organizationId: params.organizationId } });
  return { id: request.id, mockReference, verifiedAt };
}

/**
 * Finds the next PENDING signer, makes them ACTIVE, issues a secure token, and emails them.
 */
export async function activateNextSigner(
  signatureRequestId: string,
  organizationId: string,
  triggeredByUserId: string,
  documentId: string
): Promise<void> {
  const req = await prisma.signatureRequest.findUnique({
    where: { id: signatureRequestId },
    include: {
      signers: { orderBy: { signingOrder: 'asc' } },
      document: true,
      documentVersion: true
    }
  });
  if (!req) return;

  const nextSigner = req.signers.find((s) => s.status === SignerStatus.PENDING);
  if (!nextSigner) {
    // All signers done → complete the request
    await completeSignatureRequest(signatureRequestId, organizationId, triggeredByUserId, req.document, req.documentVersion);
    return;
  }

  const { raw, hash } = generateSecureToken();
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + SIGNER_TOKEN_EXPIRY_DAYS);

  // Atomically set signer to ACTIVE, assign token, update request status to IN_PROGRESS
  await prisma.$transaction(async (tx) => {
    await tx.documentSigner.update({
      where: { id: nextSigner.id },
      data: {
        status: SignerStatus.ACTIVE,
        tokenHash: hash,
        expiresAt
      }
    });
    await tx.signatureRequest.update({
      where: { id: signatureRequestId },
      data: { status: SignatureRequestStatus.IN_PROGRESS }
    });
  });

  const signingUrl = nextSigner.signerType === 'EXISTING_CLIENT' && nextSigner.userId ? clientWorkspaceUrl(`/client/signatures/${nextSigner.id}`) : `${APP_BASE_URL}/api/signatures/signer/${raw}`;

  // Dispatch email to this specific signer (NOT the client contact email)
  await sendSignatureRequestEmail({
    recipientEmail: nextSigner.signerEmail,
    signerName: nextSigner.signerName,
    signerRole: nextSigner.signerRole,
    documentTitle: req.document.title,
    documentVersion: req.documentVersion.versionNumber,
    signingUrl,
    expiresAt,
    totalSigners: req.signers.length,
    currentOrder: nextSigner.signingOrder,
    documentId
  });
}

/**
 * Returns safe signing page metadata for a given raw token.
 */
export async function getSignerDetails(rawToken: string) {
  const tokenHash = await resolveClientActionTokenHash(rawToken, 'SIGNER');

  const signer = await prisma.documentSigner.findUnique({
    where: { tokenHash },
    include: {
      signatureRequest: {
        include: {
          document: { select: { title: true } },
          documentVersion: { select: { versionNumber: true, content: true } },
          signers: { orderBy: { signingOrder: 'asc' }, select: { signerName: true, signerRole: true, status: true, signingOrder: true } }
        }
      }
    }
  });

  if (!signer) return { valid: false, reason: 'INVALID', message: 'This signing link is invalid or no longer exists.' };
  if (new Date() > signer.expiresAt!) return { valid: false, reason: 'EXPIRED', message: 'This signing link has expired. Please contact your assigned lawyer.' };
  if (signer.status !== SignerStatus.ACTIVE) {
    if (signer.status === SignerStatus.SIGNED) return { valid: false, reason: 'ALREADY_SIGNED', message: 'You have already signed this document.' };
    if (signer.status === SignerStatus.PENDING) return { valid: false, reason: 'NOT_YOUR_TURN', message: 'It is not yet your turn to sign. You will receive an email when it is.' };
    return { valid: false, reason: 'UNAVAILABLE', message: 'This signing link is no longer available.' };
  }
  if (signer.signatureRequest.status === SignatureRequestStatus.COMPLETED || signer.signatureRequest.status === SignatureRequestStatus.CANCELLED) {
    return { valid: false, reason: 'CLOSED', message: 'This signing process has been closed.' };
  }

  return {
    valid: true,
    signerId: signer.id,
    signerName: signer.signerName,
    signerRole: signer.signerRole,
    signerEmail: signer.signerEmail,
    documentTitle: signer.signatureRequest.document.title,
    documentVersionNumber: signer.signatureRequest.documentVersion.versionNumber,
    documentContent: signer.signatureRequest.documentVersion.content,
    expiresAt: signer.expiresAt,
    totalSigners: signer.signatureRequest.signers.length,
    currentOrder: signer.signingOrder,
    signers: signer.signatureRequest.signers,
    signatureRequestId: signer.signatureRequestId
  };
}

/**
 * Processes a signature submission. Validates the token strictly server-side.
 * Uses an atomic transaction to prevent duplicate signing.
 */
export async function submitSignature(params: {
  rawToken: string;
  signatureType: 'DRAWN' | 'UPLOADED' | 'DIGITAL_CERTIFICATE';
  signatureData: string; // base64 image string
  ipAddress: string;
  userAgent: string;
  deviceInfo?: string;
}) {
  const tokenHash = await resolveClientActionTokenHash(params.rawToken, 'SIGNER');
  const now = new Date();

  const signer = await prisma.documentSigner.findUnique({
    where: { tokenHash },
    include: {
      signatureRequest: {
        include: {
          document: true,
          documentVersion: true,
          signers: { orderBy: { signingOrder: 'asc' } }
        }
      }
    }
  });

  if (!signer) return { success: false, code: 'INVALID', message: 'Invalid signing token.' };
  if (now > signer.expiresAt!) return { success: false, code: 'EXPIRED', message: 'This signing link has expired.' };
  if (signer.status !== SignerStatus.ACTIVE) {
    if (signer.status === SignerStatus.SIGNED) return { success: false, code: 'ALREADY_SIGNED', message: 'This document has already been signed by you.' };
    return { success: false, code: 'OUT_OF_ORDER', message: 'It is not currently your turn to sign.' };
  }
  if (signer.signatureRequest.status === SignatureRequestStatus.COMPLETED ||
      signer.signatureRequest.status === SignatureRequestStatus.CANCELLED) {
    return { success: false, code: 'CLOSED', message: 'This signing process is closed.' };
  }

  // Validate signatureData: must be a non-empty base64 string for DRAWN/UPLOADED
  if (params.signatureType !== 'DIGITAL_CERTIFICATE') {
    if (!params.signatureData || !params.signatureData.startsWith('data:image/')) {
      return { success: false, code: 'INVALID_SIGNATURE', message: 'Invalid signature image data.' };
    }
  }

  // Atomic update: only proceed if signer is still ACTIVE (prevents race conditions)
  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.documentSigner.updateMany({
      where: { id: signer.id, status: SignerStatus.ACTIVE },
      data: {
        status: SignerStatus.SIGNED,
        signatureType: params.signatureType as SignatureType,
        signatureData: params.signatureData,
        signedAt: now,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        deviceInfo: params.deviceInfo || null,
        tokenHash: null // invalidate the token immediately after use
      }
    });
    return result.count > 0;
  });

  if (!updated) {
    return { success: false, code: 'ALREADY_SIGNED', message: 'This document has already been signed.' };
  }

  // Log audit
  const docId = signer.signatureRequest.documentId;
  const docTitle = signer.signatureRequest.document.title;
  await prisma.activityLog.create({
    data: {
      userId: signer.userId || signer.signatureRequest.document.authorId,
      action: 'SIGNATURE_SIGNED',
      entityType: EntityType.document,
      entityId: docId,
      entityName: docTitle,
      details: `${signer.signerName} (${signer.signerRole}) signed document v${signer.signatureRequest.documentVersion.versionNumber} using ${params.signatureType}. IP: ${params.ipAddress}.`,
      organizationId: signer.signatureRequest.document.organizationId
    }
  });

  // Activate the next signer
  await activateNextSigner(
    signer.signatureRequestId,
    signer.signatureRequest.document.organizationId,
    signer.userId || signer.signatureRequest.document.authorId,
    docId
  );

  return { success: true, message: 'Your signature has been recorded successfully.' };
}

/**
 * Records a decline and marks the SignatureRequest as CANCELLED.
 */
export async function declineSignature(params: {
  rawToken: string;
  declineReason?: string;
  ipAddress: string;
  userAgent: string;
}) {
  const tokenHash = await resolveClientActionTokenHash(params.rawToken, 'SIGNER');
  const now = new Date();

  const signer = await prisma.documentSigner.findUnique({
    where: { tokenHash },
    include: {
      signatureRequest: {
        include: { document: true, documentVersion: true }
      }
    }
  });

  if (!signer) return { success: false, code: 'INVALID', message: 'Invalid token.' };
  if (signer.status !== SignerStatus.ACTIVE) return { success: false, code: 'UNAVAILABLE', message: 'This action is not available.' };

  await prisma.$transaction(async (tx) => {
    await tx.documentSigner.update({
      where: { id: signer.id },
      data: {
        status: SignerStatus.DECLINED,
        declinedAt: now,
        declineReason: params.declineReason || null,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        tokenHash: null
      }
    });
    await tx.signatureRequest.update({
      where: { id: signer.signatureRequestId },
      data: { status: SignatureRequestStatus.CANCELLED }
    });
  });

  const doc = signer.signatureRequest.document;
  await prisma.activityLog.create({
    data: {
      userId: signer.userId || doc.authorId,
      action: 'SIGNATURE_DECLINED',
      entityType: EntityType.document,
      entityId: doc.id,
      entityName: doc.title,
      details: `${signer.signerName} (${signer.signerRole}) declined to sign. Reason: ${params.declineReason || 'Not specified'}.`,
      organizationId: doc.organizationId
    }
  });

  // Notify internal lawyers of the decline (scoped to organization)
  await sendSignatureDeclinedEmail({
    documentTitle: doc.title,
    signerName: signer.signerName,
    signerRole: signer.signerRole,
    declineReason: params.declineReason,
    documentId: doc.id,
    organizationId: doc.organizationId
  }).catch((e) => console.error('Failed to send signature declined email:', e));

  return { success: true, message: 'Your decision has been recorded.' };
}

/**
 * Records a Partner's confirmation that one signer completed an offline/manual signature.
 * This route never issues a signing token or sends email.
 */
export async function completeManualSigner(params: {
  signatureRequestId: string;
  signerId: string;
  requestingUserId: string;
  requestingUserRole: string;
  organizationId: string;
}) {
  if (params.requestingUserRole !== 'BOSS') {
    throw new AppError('Only Senior Partners can record manual signatures.', 403);
  }

  const req = await prisma.signatureRequest.findUnique({
    where: { id: params.signatureRequestId },
    include: {
      document: true,
      documentVersion: true,
      signers: { orderBy: { signingOrder: 'asc' } }
    }
  });
  if (!req) throw new AppError('Signature request not found.', 404);
  if (req.document.organizationId !== params.organizationId) {
    throw new AppError('Access denied: Document belongs to a different organization.', 403);
  }
  if (req.signingMode !== 'MANUAL') {
    throw new AppError('Only manual signing requests can be completed this way.', 409);
  }
  if (req.status === SignatureRequestStatus.COMPLETED) {
    throw new AppError('This manual signing process is already completed.', 409);
  }
  if (req.status !== SignatureRequestStatus.IN_PROGRESS) {
    throw new AppError('This manual signing process is not active.', 409);
  }

  const signer = req.signers.find((item) => item.id === params.signerId);
  if (!signer) throw new AppError('Signer not found in this signing request.', 404);
  const alreadyRecordedOffline = signer.status === SignerStatus.SIGNED && signer.method === 'offline_manual';
  if (signer.status !== SignerStatus.PENDING && !alreadyRecordedOffline) {
    throw new AppError('This signer has already been recorded or is not awaiting manual confirmation.', 409);
  }

  if (!alreadyRecordedOffline) {
    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.documentSigner.updateMany({
        where: { id: signer.id, signatureRequestId: req.id, status: SignerStatus.PENDING },
        data: { status: SignerStatus.SIGNED, signedAt: new Date(), method: 'offline_manual' }
      });
      if (result.count === 1) {
        await tx.activityLog.create({
          data: {
            userId: params.requestingUserId,
            action: 'MANUAL_SIGNATURE_RECORDED',
            entityType: EntityType.document,
            entityId: req.document.id,
            entityName: req.document.title,
            details: `Partner recorded an offline signature for ${signer.signerName} (${signer.signerRole}) on document v${req.documentVersion.versionNumber}.`,
            organizationId: params.organizationId
          }
        });
      }
      return result.count;
    });
    if (updated !== 1) throw new AppError('This signer was updated by another action. Refresh and try again.', 409);
  }

  const updatedRequest = await prisma.signatureRequest.findUnique({
    where: { id: req.id },
    include: { signers: { orderBy: { signingOrder: 'asc' } } }
  });
  if (!updatedRequest) throw new AppError('Signature request not found.', 404);
  const allRecorded = updatedRequest.signers.length > 0 && updatedRequest.signers.every((item) => item.status === SignerStatus.SIGNED);
  if (allRecorded) {
    await completeManualSignatureRequest(req.id, params.organizationId, params.requestingUserId, req.document, req.documentVersion);
  }

  return { signatureRequestId: req.id, signerId: signer.id, completed: allRecorded };
}

/** Finalizes a manual request without fabricating digital signatures or notifying signers. */
async function completeManualSignatureRequest(
  signatureRequestId: string,
  organizationId: string,
  triggeredByUserId: string,
  doc: any,
  docVersion: any
) {
  const req = await prisma.signatureRequest.findUnique({
    where: { id: signatureRequestId },
    include: { signers: { orderBy: { signingOrder: 'asc' } } }
  });
  if (!req || req.status === SignatureRequestStatus.COMPLETED) return;
  if (req.signingMode !== 'MANUAL' || req.signers.length === 0 || req.signers.some((signer) => signer.status !== SignerStatus.SIGNED || signer.method !== 'offline_manual')) {
    throw new AppError('Every signer must have a Partner-recorded offline signature before completion.', 409);
  }

  const finalHtml = injectSignaturesIntoHtml(
    docVersion.content,
    req.signers.map((signer) => ({
      signerName: signer.signerName,
      signerRole: signer.signerRole,
      signatureData: null,
      signedAt: null,
      signingOrder: signer.signingOrder,
      isMock: false
    }))
  );

  let pdfBuffer: Buffer;
  try {
    pdfBuffer = await buildPdfBufferFromVersion(finalHtml, doc.title, doc.pageSetup as any);
  } catch (error) {
    console.error('Failed to build manually executed PDF:', error);
    throw new AppError('Failed to generate the manually executed agreement PDF.', 500);
  }
  if (!pdfBuffer?.length) throw new AppError('Generated PDF is empty or invalid.', 500);

  const sealedKey = storageKeys.documentSealed(doc.id);
  try {
    await storage.saveFile(sealedKey, pdfBuffer);
  } catch (error) {
    console.error('Failed to store manually executed PDF:', error);
    throw new AppError('Failed to store the manually executed agreement PDF.', 500);
  }

  const pdfUrl = `/exports/doc_${doc.id}_sealed.pdf`;
  await prisma.$transaction(async (tx) => {
    const requestUpdated = await tx.signatureRequest.updateMany({
      where: { id: signatureRequestId, status: SignatureRequestStatus.IN_PROGRESS, signingMode: 'MANUAL' },
      data: { status: SignatureRequestStatus.COMPLETED }
    });
    if (requestUpdated.count !== 1) return;

    await tx.legalDocument.update({
      where: { id: doc.id },
      data: { status: DocumentStatus.approved, lockedAt: new Date(), pdfExportUrl: pdfUrl, content: finalHtml }
    });
    await tx.documentVersion.update({ where: { id: docVersion.id }, data: { content: finalHtml } });
    await tx.workflowTask.updateMany({ where: { documentId: doc.id }, data: { status: 'completed' } });
    await tx.activityLog.create({
      data: {
        userId: triggeredByUserId,
        action: 'MANUAL_SIGNATURE_COMPLETED',
        entityType: EntityType.document,
        entityId: doc.id,
        entityName: doc.title,
        details: `Partner confirmed all ${req.signers.length} offline signature(s) for document v${docVersion.versionNumber}. No signer emails were sent.`,
        organizationId
      }
    });
    await tx.activityLog.create({
      data: {
        userId: triggeredByUserId,
        action: 'MANUAL_EXECUTED_PDF_STORED',
        entityType: EntityType.document,
        entityId: doc.id,
        entityName: doc.title,
        details: `Manual execution PDF stored at ${pdfUrl}; signature names and placement were preserved without fabricating digital signature images.`,
        organizationId
      }
    });
  });
}

/**
 * Called when all digital signers have signed. Builds the final signed PDF and notifies all parties.
 */
async function completeSignatureRequest(
  signatureRequestId: string,
  organizationId: string,
  triggeredByUserId: string,
  doc: any,
  docVersion: any
) {
  // 1. Backend Verification: reload request to prevent duplicate/race conditions
  const req = await prisma.signatureRequest.findUnique({
    where: { id: signatureRequestId },
    include: { signers: { orderBy: { signingOrder: 'asc' } } }
  });
  if (!req) return;

  if (req.status === SignatureRequestStatus.COMPLETED) {
    return; // Already completed, exit early
  }

  // Verify all required signers are signed
  const unsigned = req.signers.filter((s) => s.status !== SignerStatus.SIGNED);
  if (unsigned.length > 0) {
    throw new AppError(`Cannot complete signature request. The following signers are still pending: ${unsigned.map(u => u.signerName).join(', ')}`, 400);
  }

  const missingSig = req.signers.filter((s) => !s.signatureData);
  if (missingSig.length > 0) {
    throw new AppError(`Cannot complete signature request. The following signers are missing signature data: ${missingSig.map(m => m.signerName).join(', ')}`, 400);
  }

  // 2. Build final HTML and compile to PDF buffer
  let finalHtml = docVersion.content;
  finalHtml = injectSignaturesIntoHtml(
    finalHtml,
    req.signers.map((s) => ({
      signerName: s.signerName,
      signerRole: s.signerRole,
      signatureData: s.signatureData,
      signedAt: s.signedAt,
      signingOrder: s.signingOrder,
      isMock: s.isMock
    }))
  );

  let pdfBuffer: Buffer;
  try {
    pdfBuffer = await buildPdfBufferFromVersion(finalHtml, doc.title, doc.pageSetup as any);
  } catch (e) {
    console.error('Failed to build signed PDF:', e);
    throw new AppError('Failed to generate final signed PDF document.', 500);
  }

  if (!pdfBuffer || pdfBuffer.length === 0) {
    throw new AppError('Generated PDF is empty or invalid.', 500);
  }

  // 3. Store the final signed PDF in private object storage.
  const sealedKey = storageKeys.documentSealed(doc.id);
  try {
    await storage.saveFile(sealedKey, pdfBuffer);
  } catch (e) {
    console.error('Failed to save signed PDF to object storage:', e);
    throw new AppError('Failed to store final signed PDF document.', 500);
  }

  const pdfUrl = `/exports/doc_${doc.id}_sealed.pdf`;

  // 4. Update Database States inside an atomic transaction
  await prisma.$transaction(async (tx) => {
    // Update LegalDocument status, locked timestamp, and export URL
    await tx.legalDocument.update({
      where: { id: doc.id },
      data: {
        status: DocumentStatus.approved, // appropriate final state
        lockedAt: new Date(),
        pdfExportUrl: pdfUrl,
        content: finalHtml
      }
    });

    // Update DocumentVersion content
    await tx.documentVersion.update({
      where: { id: docVersion.id },
      data: {
        content: finalHtml
      }
    });

    // Mark SignatureRequest = COMPLETED
    await tx.signatureRequest.update({
      where: { id: signatureRequestId },
      data: { status: SignatureRequestStatus.COMPLETED }
    });

    // Mark WorkflowTask = completed
    await tx.workflowTask.updateMany({
      where: { documentId: doc.id },
      data: { status: 'completed' }
    });
  });

  // 5. Activity Logging
  await prisma.activityLog.create({
    data: {
      userId: triggeredByUserId,
      action: 'SIGNATURE_COMPLETED',
      entityType: EntityType.document,
      entityId: doc.id,
      entityName: doc.title,
      details: `All ${req.signers.length} signer(s) completed. Document v${docVersion.versionNumber} fully signed.`,
      organizationId
    }
  });

  await prisma.activityLog.create({
    data: {
      userId: triggeredByUserId,
      action: 'FINAL_SIGNED_PDF_CREATED',
      entityType: EntityType.document,
      entityId: doc.id,
      entityName: doc.title,
      details: `Final signed PDF successfully generated for document "${doc.title}".`,
      organizationId
    }
  });

  await prisma.activityLog.create({
    data: {
      userId: triggeredByUserId,
      action: 'FINAL_SIGNED_DOCUMENT_STORED',
      entityType: EntityType.document,
      entityId: doc.id,
      entityName: doc.title,
      details: `Final signed PDF successfully stored at ${pdfUrl}.`,
      organizationId
    }
  });

  // 6. Send final completed signed PDF to all parties
  const recipientEmails = Array.from(new Set(req.signers.map((s) => s.signerEmail)));
  try {
    await sendSignatureCompletedEmail({
      recipientEmails,
      documentTitle: doc.title,
      documentVersion: docVersion.versionNumber,
      signers: req.signers.map((s) => ({ name: s.signerName, role: s.signerRole })),
      pdfBuffer,
      documentId: doc.id
    });

    await prisma.activityLog.create({
      data: {
        userId: triggeredByUserId,
        action: 'FINAL_SIGNED_DOCUMENT_EMAILED',
        entityType: EntityType.document,
        entityId: doc.id,
        entityName: doc.title,
        details: `Final signed document emailed to all participants: ${recipientEmails.join(', ')}.`,
        organizationId
      }
    });
  } catch (e) {
    console.error('Failed to send signature completed email:', e);
  }
}

/**
 * Returns the full SignatureRequest for a given document (for Kanban display).
 * Enforces organization boundary and author/assignee-level IDOR checks for EMPLOYEE.
 */
export async function getSignatureRequestForDocument(
  documentId: string,
  organizationId?: string,
  userId?: string,
  role?: string
) {
  if (role !== undefined) assertStaffRole(role);
  const doc = await prisma.legalDocument.findUnique({
    where: { id: documentId },
    include: { tasks: true }
  });
  if (!doc) {
    return null;
  }

  if (organizationId && doc.organizationId !== organizationId) {
    throw new AppError('Access denied: Document belongs to another organization.', 403);
  }

  if (role === 'EMPLOYEE' && userId) {
    const isAuthor = doc.authorId === userId;
    const isAssigned = doc.tasks?.some((t) => t.assigneeId === userId || t.assignedById === userId);
    if (!isAuthor && !isAssigned) {
      throw new AppError('Access denied: You are not authorized to view this signature request.', 403);
    }
  }

  return prisma.signatureRequest.findFirst({
    where: { documentId, status: { in: ['PENDING', 'IN_PROGRESS', 'COMPLETED'] } },
    include: { signers: { orderBy: { signingOrder: 'asc' } } },
    orderBy: { createdAt: 'desc' }
  });
}

/**
 * Returns all signature requests for a given task (for Kanban display).
 * Enforces organization boundary and task assignment checks.
 */
export async function getSignatureRequestsForTask(
  taskId: string,
  organizationId?: string,
  userId?: string,
  role?: string
) {
  if (role !== undefined) assertStaffRole(role);
  const task = await prisma.workflowTask.findUnique({
    where: { id: taskId }
  });
  if (!task) {
    return [];
  }

  if (organizationId && task.organizationId !== organizationId) {
    throw new AppError('Access denied: Task belongs to another organization.', 403);
  }

  if (role === 'EMPLOYEE' && userId) {
    const isAssigned = task.assigneeId === userId || task.assignedById === userId;
    if (!isAssigned) {
      throw new AppError('Access denied: You are not assigned to this task.', 403);
    }
  }

  return prisma.signatureRequest.findMany({
    where: { taskId },
    include: { signers: { orderBy: { signingOrder: 'asc' } } },
    orderBy: { createdAt: 'desc' }
  });
}

/**
 * Returns read-only signature status for a task, safe for client consumption.
 */
export async function getSignatureStatusForTask(taskId: string, organizationId?: string) {
  const req = await prisma.signatureRequest.findFirst({
    where: { taskId, ...(organizationId ? { document: { organizationId } } : {}) },
    include: { signers: { orderBy: { signingOrder: 'asc' } } },
    orderBy: { createdAt: 'desc' }
  });

  if (!req) {
    return { hasRequest: false, requestStatus: null, totalSigners: 0, signedCount: 0, pendingCount: 0, activeSigner: null, signers: [] };
  }

  const signers = req.signers.map((s) => ({
    id: s.id,
    signerName: s.signerName,
    signerEmail: s.signerEmail,
    signerRole: s.signerRole,
    signingOrder: s.signingOrder,
    status: s.status,
    signedAt: s.signedAt,
    declinedAt: s.declinedAt
  }));

  const signedCount = signers.filter((s) => s.status === SignerStatus.SIGNED).length;
  const activeSigner = signers.find((s) => s.status === SignerStatus.ACTIVE) || null;

  return {
    hasRequest: true,
    requestId: req.id,
    requestStatus: req.status,
    totalSigners: signers.length,
    signedCount,
    pendingCount: signers.length - signedCount,
    activeSigner,
    signers
  };
}

/**
 * Updates a signer's email, invalidates the old token, generates a new one,
 * and resends the signing email if the signer is currently ACTIVE.
 */
export async function updateSignerEmail(params: {
  signerId: string;
  newEmail: string;
  requestingUserId: string;
  requestingUserRole: string;
  organizationId: string;
}) {
  const { signerId, newEmail, requestingUserId: _requestingUserId, requestingUserRole, organizationId } = params;

  // 1. RBAC check: only BOSS
  if (requestingUserRole !== 'BOSS') {
    throw new AppError('Only Senior Partners can modify signer emails.', 403);
  }

  // 2. Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!newEmail || !emailRegex.test(newEmail)) {
    throw new AppError('Invalid email format.', 422);
  }

  // 3. Query signer and verify ownership
  const signer = await prisma.documentSigner.findUnique({
    where: { id: signerId },
    include: {
      signatureRequest: {
        include: {
          document: true,
          documentVersion: true,
          signers: { orderBy: { signingOrder: 'asc' } }
        }
      }
    }
  });

  if (!signer) {
    throw new AppError('Signer record not found.', 404);
  }

  const req = signer.signatureRequest;
  if (req.document.organizationId !== organizationId) {
    throw new AppError('Access denied: Document belongs to a different organization.', 403);
  }

  // 4. Completed requests are immutable
  if (req.status === 'COMPLETED') {
    throw new AppError('This signature request has already been completed.', 400);
  }

  // 5. SIGNED signers cannot be modified
  if (signer.status === 'SIGNED') {
    throw new AppError('Cannot edit email for a signer who has already signed.', 400);
  }

  // 6. Update signer email
  if (signer.status === 'ACTIVE') {
    const { raw, hash } = generateSecureToken();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + SIGNER_TOKEN_EXPIRY_DAYS);

    await prisma.documentSigner.update({
      where: { id: signerId },
      data: {
        signerEmail: newEmail,
        ...(signer.signerType === 'EXISTING_CLIENT' ? {userId:null} : {}),
        tokenHash: hash,
        expiresAt
      }
    });

    const signingUrl = `${APP_BASE_URL}/api/signatures/signer/${raw}`;

    await sendSignatureRequestEmail({
      recipientEmail: newEmail,
      signerName: signer.signerName,
      signerRole: signer.signerRole,
      documentTitle: req.document.title,
      documentVersion: req.documentVersion.versionNumber,
      signingUrl,
      expiresAt,
      totalSigners: req.signers.length,
      currentOrder: signer.signingOrder,
      documentId: req.documentId
    });
  } else {
    // PENDING signer: just update email in DB
    await prisma.documentSigner.update({
      where: { id: signerId },
      data: {
        signerEmail: newEmail,
        ...(signer.signerType === 'EXISTING_CLIENT' ? {userId:null} : {})
      }
    });
  }

  // Return updated signature request details
  return prisma.signatureRequest.findUnique({
    where: { id: req.id },
    include: { signers: { orderBy: { signingOrder: 'asc' } } }
  });
}
