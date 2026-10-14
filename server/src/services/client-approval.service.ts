import crypto from 'crypto';
import { resolveClientActionTokenHash, clientWorkspaceUrl } from './client-workspace-security.service';
import { selectWorkspaceReviewRecipient } from './client-review-routing';
import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/errorHandler';
import { TaskStatus, DocumentStatus, ClientApprovalStatus, DeliveryEventActorType, EntityType } from '@prisma/client';
import { Prisma } from '@prisma/client';
import {
  sendAgreementForReviewEmail,
  sendClientApprovalNotification,
  sendClientRejectionNotification,
  sendMockDeliveryUpdateEmail
} from './email.service';
import { storage } from './storage.service';
import { readDocumentAsset } from './binaryAssets.service';
import { storageKeys } from './storageKeys.service';
import { env } from '../config/env';
import { normalizePhone } from '../utils/validation';
import { generatePdfFromHtml } from './pdf.service';
import { boundedWordExport, wordFromPdf } from './wordExport.service';

const APP_BASE_URL = (process.env.APP_BASE_URL || 'http://localhost:5000').replace(/\/+$/, '');
const TOKEN_EXPIRY_DAYS = parseInt(process.env.CLIENT_APPROVAL_TOKEN_EXPIRY_DAYS || '7', 10);
const REVIEW_VERIFICATION_TTL_SECONDS = 15 * 60;

function hashReviewSecurityCode(phone: string): string {
  return crypto.createHmac('sha256', env.JWT_ACCESS_SECRET).update(normalizePhone(phone)).digest('hex');
}

function createReviewVerification(rawToken: string): string {
  const expiresAt = Math.floor(Date.now() / 1000) + REVIEW_VERIFICATION_TTL_SECONDS;
  const payload = `${rawToken}.${expiresAt}`;
  const signature = crypto.createHmac('sha256', env.JWT_ACCESS_SECRET).update(payload).digest('hex');
  return `${payload}.${signature}`;
}

export function isReviewVerificationValid(rawToken: string, verification: string | undefined): boolean {
  if (!verification) return false;
  const parts = verification.split('.');
  if (parts.length !== 3) return false;
  const [token, expiryText, signature] = parts;
  const expiresAt = Number(expiryText);
  if (token !== rawToken || !Number.isSafeInteger(expiresAt) || expiresAt < Math.floor(Date.now() / 1000)) return false;
  const expected = crypto.createHmac('sha256', env.JWT_ACCESS_SECRET).update(`${token}.${expiryText}`).digest('hex');
  const actualBuffer = Buffer.from(signature, 'hex');
  const expectedBuffer = Buffer.from(expected, 'hex');
  return actualBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(actualBuffer, expectedBuffer);
}

export async function verifyReviewSecurityCode(rawToken: string, securityCode: string) {
  const tokenHash = await resolveClientActionTokenHash(rawToken, 'REVIEW');
  const approval = await prisma.clientAgreementApproval.findUnique({
    where: { tokenHash },
    select: {
      status: true,
      expiresAt: true,
      securityCodeHash: true,
      documentId: true,
      document: { select: { title: true, organizationId: true } },
      task: { select: { assigneeId: true } }
    }
  });
  if (!approval || approval.status !== ClientApprovalStatus.PENDING || new Date() > approval.expiresAt || !approval.securityCodeHash) {
    return { valid: false as const, verification: undefined };
  }
  const expectedBuffer = Buffer.from(approval.securityCodeHash, 'hex');
  const actualBuffer = Buffer.from(hashReviewSecurityCode(securityCode), 'hex');
  const valid = expectedBuffer.length === actualBuffer.length && crypto.timingSafeEqual(expectedBuffer, actualBuffer);
  if (valid) {
    await prisma.activityLog.create({
      data: {
        userId: approval.task.assigneeId,
        action: 'CLIENT_REVIEW_AUTHENTICATED',
        entityType: EntityType.document,
        entityId: approval.documentId,
        entityName: approval.document.title,
        details: 'Client review security verification succeeded.',
        organizationId: approval.document.organizationId
      }
    });
  }
  return { valid, verification: valid ? createReviewVerification(rawToken) : undefined };
}

export async function getVerifiedReviewPdf(rawToken: string, format: 'pdf' | 'docx' = 'pdf'): Promise<Buffer> {
  const tokenHash = await resolveClientActionTokenHash(rawToken, 'REVIEW');
  const approval = await prisma.clientAgreementApproval.findUnique({
    where: { tokenHash },
    select: {
      status: true,
      expiresAt: true,
      documentId: true,
      documentVersion: true,
      document: {
        select: {
          organizationId: true,
          language: true,
          template: { select: { documentType: true } }
        }
      },
      documentVersionRef: { select: { id: true, versionNumber: true, content: true, pageSetup: true } }
    }
  });
  if (!approval || approval.status !== ClientApprovalStatus.PENDING || new Date() > approval.expiresAt) {
    throw new AppError('This review link is invalid or has expired.', 404);
  }
  const version = approval.documentVersionRef || await prisma.documentVersion.findUnique({
    where: { documentId_versionNumber: { documentId: approval.documentId, versionNumber: approval.documentVersion } },
    select: { id: true, versionNumber: true, content: true, pageSetup: true }
  });
  if (!version) throw new AppError('The review document version is unavailable.', 404);
  const filename = `document_${approval.documentId}_v${version.versionNumber}.pdf`;
  const asset = await prisma.documentAsset.findUnique({
    where: { documentId_filename: { documentId: approval.documentId, filename } },
    select: { documentId: true, filename: true, data: true, storageKey: true }
  });
  if (asset) { const pdf = await readDocumentAsset(asset); return format === 'docx' ? boundedWordExport(() => wordFromPdf(pdf)) : pdf; }
  if (approval.document.template.documentType === 'manual_docx') {
    try { const pdf = await storage.getFile(storageKeys.documentGenerated(approval.documentId, version.versionNumber)); return format === 'docx' ? boundedWordExport(() => wordFromPdf(pdf)) : pdf; }
    catch { throw new AppError('The review document is unavailable.', 404); }
  }
  if (!version.content) throw new AppError('The review document is unavailable.', 404);
  // Never fall back to the current document row or latest version: this link
  // authorizes precisely the immutable snapshot recorded on the approval.
  const pdf = await generatePdfFromHtml(version.content, approval.document.language || undefined, version.pageSetup as any);
  return format === 'docx' ? boundedWordExport(() => wordFromPdf(pdf)) : pdf;
}

const DELIVERY_PRICES_PAISE: Record<string, number> = {
  SAME_DAY: 49900,
  STANDARD: 14900,
  NEXT_DAY: 39900,
  SELF_PICKUP: 0
};

function isSameDayAvailable(now = new Date()): boolean {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === 'hour')?.value || 0);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value || 0);
  return hour < 15 || (hour === 15 && minute === 0);
}

/** Creates the server-authoritative delivery record and quote for a verified client review. */
export async function createClientDeliveryQuote(params: {
  rawToken: string;
  deliveryOption: string;
  recipientName: string;
  recipientPhone: string;
  address: string;
  instructions?: string;
}) {
  const tokenHash = await resolveClientActionTokenHash(params.rawToken, 'REVIEW', 'pay');
  const approval = await prisma.clientAgreementApproval.findUnique({
    where: { tokenHash },
    select: {
      status: true,
      expiresAt: true,
      taskId: true,
      clientId: true,
      documentId: true,
      client: { select: { name: true, contactPhone: true, contactEmail: true } },
      document: { select: { organizationId: true, title: true, organization: { select: { pickupAddress: true, pickupContactName: true, pickupContactPhone: true, pickupInstructions: true } } } },
      task: { select: { assignee: { select: { email: true } } } }
    }
  });

  if (!approval || approval.status !== ClientApprovalStatus.PENDING || new Date() > approval.expiresAt) {
    throw new AppError('This review link is invalid or has expired.', 404);
  }

  const option = params.deliveryOption.trim().toUpperCase();
  if (!Object.prototype.hasOwnProperty.call(DELIVERY_PRICES_PAISE, option)) throw new AppError('Select a valid delivery option.', 422);
  const selfPickup = option === 'SELF_PICKUP';
  if (option === 'SAME_DAY' && !isSameDayAvailable()) {
    throw new AppError('Same Day Delivery is unavailable after 3:00 PM IST.', 422);
  }

  const recipientName = params.recipientName.trim();
  const recipientPhone = params.recipientPhone.trim();
  const address = params.address.trim();
  if (!selfPickup && (recipientName.length < 2 || recipientName.length > 120)) throw new AppError('Enter a valid recipient name.', 422);
  if (!selfPickup && !/^[0-9+()\-\s]{7,15}$/.test(recipientPhone)) throw new AppError('Enter a valid mobile number.', 422);
  if (!selfPickup && (address.length < 10 || address.length > 1000)) throw new AppError('Enter a complete delivery address.', 422);
  if (selfPickup && (!approval.document.organization.pickupAddress || !approval.document.organization.pickupContactName || !approval.document.organization.pickupContactPhone)) {
    throw new AppError('Self-pickup is not available because the firm has not configured its pickup location.', 422);
  }
  if (params.instructions && params.instructions.trim().length > 500) throw new AppError('Delivery instructions are too long.', 422);

  const pricePaise = DELIVERY_PRICES_PAISE[option];
  const nextStatus = selfPickup ? 'PICKUP_REQUESTED' : 'PAYMENT_PENDING';
  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.paymentQuote.findFirst({
      where: { documentId: approval.documentId },
      orderBy: { quoteVersion: 'desc' },
      select: { quoteVersion: true }
    });
    const existingDelivery = await tx.documentDelivery.findUnique({
      where: { documentId: approval.documentId },
      select: { id: true, status: true, option: true }
    });
    if (existingDelivery && existingDelivery.option !== option) {
      const hasPaymentOrder = await tx.paymentOrder.findFirst({ where: { documentId: approval.documentId }, select: { id: true } });
      if (existingDelivery.status !== 'PAYMENT_PENDING' || hasPaymentOrder) {
        throw new AppError('Fulfillment cannot be changed after payment or fulfillment has started.', 409);
      }
    }
    const quoteVersion = (existing?.quoteVersion || 0) + 1;
    const delivery = await tx.documentDelivery.upsert({
      where: { documentId: approval.documentId },
      create: {
        documentId: approval.documentId,
        taskId: approval.taskId,
        clientId: approval.clientId,
        organizationId: approval.document.organizationId,
          option: option as any,
          pricePaise,
          isMock: true,
          provider: 'mock_delivery',
          status: nextStatus,
        cutoffEvaluatedAt: now,
        recipientName: selfPickup ? null : recipientName,
        recipientPhone: selfPickup ? null : recipientPhone,
        address: selfPickup ? undefined : { formatted: address },
        pickupAddress: selfPickup ? approval.document.organization.pickupAddress : null,
        pickupContactName: selfPickup ? approval.document.organization.pickupContactName : null,
        pickupContactPhone: selfPickup ? approval.document.organization.pickupContactPhone : null,
        pickupInstructions: selfPickup ? approval.document.organization.pickupInstructions : null,
        instructions: selfPickup ? null : params.instructions?.trim() || null
      },
      update: {
        taskId: approval.taskId,
          option: option as any,
          pricePaise,
          isMock: true,
          provider: 'mock_delivery',
          status: nextStatus,
        cutoffEvaluatedAt: now,
        recipientName: selfPickup ? null : recipientName,
        recipientPhone: selfPickup ? null : recipientPhone,
        address: selfPickup ? Prisma.DbNull : { formatted: address },
        pickupAddress: selfPickup ? approval.document.organization.pickupAddress : null,
        pickupContactName: selfPickup ? approval.document.organization.pickupContactName : null,
        pickupContactPhone: selfPickup ? approval.document.organization.pickupContactPhone : null,
        pickupInstructions: selfPickup ? approval.document.organization.pickupInstructions : null,
        instructions: selfPickup ? null : params.instructions?.trim() || null
      }
    });
    if (!existingDelivery || existingDelivery.status !== nextStatus) {
      await tx.deliveryEvent.create({
        data: {
          deliveryId: delivery.id,
          organizationId: approval.document.organizationId,
          fromStatus: existingDelivery?.status || null,
          toStatus: nextStatus,
          actorType: DeliveryEventActorType.CLIENT,
          metadata: { mock: true, source: 'delivery_quote' }
        }
      });
    }
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);
    const quote = await tx.paymentQuote.create({
      data: {
        documentId: approval.documentId,
        taskId: approval.taskId,
        clientId: approval.clientId,
        organizationId: approval.document.organizationId,
        quoteVersion,
        lineItems: [{ code: `DELIVERY_${option}`, label: selfPickup ? 'Self-pickup (no delivery fee)' : option === 'STANDARD' ? 'Standard Delivery' : option === 'NEXT_DAY' ? 'Next Day Delivery' : 'Same Day Delivery', amountPaise: pricePaise }],
        subtotalPaise: pricePaise,
        totalPaise: pricePaise,
        expiresAt
      }
    });
    return {
      deliveryId: delivery.id,
      quoteId: quote.id,
      quoteVersion: quote.quoteVersion,
      currency: quote.currency,
      lineItems: quote.lineItems,
      subtotalPaise: quote.subtotalPaise,
      discountPaise: quote.discountPaise,
      taxPaise: quote.taxPaise,
      totalPaise: quote.totalPaise,
      expiresAt: quote.expiresAt
    };
  });
  const partners = await prisma.user.findMany({ where: { organizationId: approval.document.organizationId, role: 'BOSS' }, select: { email: true } });
  void sendMockDeliveryUpdateEmail({
    recipientEmails: [approval.client.contactEmail, approval.task?.assignee.email || '', ...partners.map(partner => partner.email)],
    documentTitle: approval.document.title,
    status: nextStatus,
    deliveryOption: option,
    recipientName: selfPickup ? approval.document.organization.pickupContactName : recipientName,
    address: selfPickup ? approval.document.organization.pickupAddress : address,
    addressLabel: selfPickup ? 'Pickup location' : undefined,
    amountPaise: pricePaise,
    taskId: approval.taskId,
    documentId: approval.documentId
  }).catch(error => console.error('[Mock delivery email] Failed to dispatch quote update:', error));
  return result;
}

/**
 * Initiates agreement review delivery to the client.
 * Enforces authorization, captures exact immutable DocumentVersion snapshot,
 * generates a 256-bit crypto-random token, creates ClientAgreementApproval,
 * sets task status to 'under_review', generates PDF from version, and emails client.
 */
export async function sendAgreementToClient(params: {
  taskId: string;
  documentId?: string;
  requestingUserId: string;
  requestingUserRole: string;
  organizationId: string;
}) {
  const { taskId, requestingUserId, requestingUserRole, organizationId } = params;

  // Client release is a Partner handoff. Lawyers submit revisions for Partner
  // review and must not bypass that step by calling this endpoint directly.
  if (requestingUserRole !== 'BOSS') {
    throw new AppError('Access denied. Only a Partner can send an agreement to the Client.', 403);
  }

  // 1. Validate Task
  const task = await prisma.workflowTask.findFirst({
    where: { id: taskId, organizationId },
    include: {
      client: true,
      assignee: true,
      assignedBy: true,
      template: true
    }
  });

  if (!task) {
    throw new AppError('Workflow task not found.', 404);
  }

  // 2. Validate Document
  const docId = params.documentId || task.documentId;
  if (!docId) {
    throw new AppError('No legal document is associated with this task. Generate the agreement first.', 422);
  }

  const doc = await prisma.legalDocument.findFirst({
    where: { id: docId, organizationId },
    include: {
      versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
      template: { select: { documentType: true } }
    }
  });

  if (!doc) {
    throw new AppError('Legal document not found.', 404);
  }

  if (doc.clientId !== task.clientId || doc.matterId !== task.matterId || doc.templateId !== task.templateId || (task.documentId && task.documentId !== doc.id)) {
    throw new AppError('The selected document does not match this workflow task.', 422);
  }

  // A rejected client version must first be revised and saved as a new version
  // before the Partner can release it again.
  const latestClientRejection = await prisma.clientAgreementApproval.findFirst({
    where: { taskId: task.id, documentId: doc.id, status: ClientApprovalStatus.REJECTED },
    orderBy: { documentVersion: 'desc' },
    select: { documentVersion: true }
  });
  if (latestClientRejection && doc.currentVersion <= latestClientRejection.documentVersion) {
    throw new AppError('Save a new revised document version before sending it to the Client again.', 422);
  }

  // 3. Ensure exact DocumentVersion snapshot exists
  let latestVersion = doc.versions[0];
  if (!latestVersion) {
    // Create initial version snapshot if not already created
    latestVersion = await prisma.documentVersion.create({
      data: {
        documentId: doc.id,
        versionNumber: doc.currentVersion || 1,
        content: doc.content,
        variablesState: doc.variables || {},
        changeDescription: 'Initial draft ready for client review',
        authorId: doc.authorId
      }
    });
  }

  // 4. Invalidate any existing PENDING approval tokens for earlier reviews of this task
  await prisma.clientAgreementApproval.updateMany({
    where: {
      taskId: task.id,
      status: ClientApprovalStatus.PENDING
    },
    data: {
      status: ClientApprovalStatus.EXPIRED
    }
  });

  // 5. Generate secure 256-bit crypto-random token & hash
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = await resolveClientActionTokenHash(rawToken, 'REVIEW');

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + TOKEN_EXPIRY_DAYS);

  // 6. Create ClientAgreementApproval record
  const approval = await prisma.clientAgreementApproval.create({
    data: {
      taskId: task.id,
      clientId: task.clientId,
      documentId: doc.id,
      documentVersionId: latestVersion.id,
      documentVersion: latestVersion.versionNumber,
      recipientEmail: task.client.contactEmail,
      status: ClientApprovalStatus.PENDING,
      tokenHash,
      securityCodeHash: hashReviewSecurityCode(task.client.contactPhone),
      expiresAt
    }
  });

  // Publish this immutable version only to accounts with both explicit Client
  // and matter grants. Email is used only to designate the approver after the
  // grants have been proven; it never grants access on its own.
  const portalAccounts = env.CLIENT_DOCUMENTS_ENABLED === 'true' ? await prisma.user.findMany({
    where: {
      role: 'CLIENT', accountStatus: 'active', emailVerifiedAt: { not: null }, organizationId,
      clientAccessGrants: { some: { clientId: task.clientId, organizationId, revokedAt: null } },
      matterAccessGrants: { some: { matterId: task.matterId, organizationId, revokedAt: null } }
    }, select: { id: true, email: true, matterAccessGrants: { where: { matterId: task.matterId, organizationId, revokedAt: null }, select: { canDecide: true }, take: 1 } }
  }) : [];
  for (const account of portalAccounts) {
    await prisma.clientDocumentRelease.upsert({
      where: { userId_documentVersionId: { userId: account.id, documentVersionId: latestVersion.id } },
      create: { userId: account.id, clientId: task.clientId, matterId: task.matterId, documentId: doc.id, documentVersionId: latestVersion.id, approvalId: approval.id, organizationId, releasedById: requestingUserId, canDecide: account.matterAccessGrants[0]?.canDecide === true },
      update: { approvalId: approval.id, releasedById: requestingUserId, canDecide: account.matterAccessGrants[0]?.canDecide === true, revokedAt: null }
    });
  }

  // 7. Update Task Status & Document Status to 'under_review'
  await prisma.workflowTask.update({
    where: { id: task.id },
    data: {
      status: TaskStatus.under_review,
      documentId: doc.id
    }
  });

  if (doc.status !== DocumentStatus.approved) {
    await prisma.legalDocument.update({
      where: { id: doc.id },
      data: { status: DocumentStatus.under_review }
    });
  }

  // 8. Build one review URL. The document is fetched only after server-side
  // verification; it is intentionally not attached to the email.
  // Matter access determines whether the workspace is the right destination.
  // Approval authority only controls the decision buttons; view-only accounts
  // must still receive the authenticated workspace link for released versions.
  const portalRecipient = selectWorkspaceReviewRecipient(portalAccounts, task.client.contactEmail);
  const recipientRelease = portalRecipient ? await prisma.clientDocumentRelease.findUnique({ where: { userId_documentVersionId: { userId: portalRecipient.id, documentVersionId: latestVersion.id } }, select: { id: true } }) : null;
  const reviewBaseUrl = recipientRelease ? clientWorkspaceUrl(`/client/documents/${recipientRelease.id}`) : `${APP_BASE_URL}/api/client-actions/review/${rawToken}`;

  // 9. Dispatch the transactional email through the shared email service.
  const emailResult = await sendAgreementForReviewEmail({
    recipientEmail: task.client.contactEmail,
    clientName: task.client.name,
    matterTitle: doc.title,
    lawyerName: task.assignee.name,
    versionNumber: latestVersion.versionNumber,
    reviewUrl: reviewBaseUrl,
    accessMode: recipientRelease ? 'workspace' : 'guest',
    taskId: task.id,
    documentId: doc.id
  });

  // 10. Create Audit Log
  await prisma.activityLog.create({
    data: {
      userId: requestingUserId,
      action: 'AGREEMENT_SENT_FOR_REVIEW',
      entityType: EntityType.document,
      entityId: doc.id,
      entityName: doc.title,
      details: `Dispatched agreement v${latestVersion.versionNumber} to client ${task.client.name} (${task.client.contactEmail}) for review.`,
      organizationId
    }
  });

  return {
    success: true,
    approvalId: approval.id,
    versionNumber: latestVersion.versionNumber,
    recipientEmail: task.client.contactEmail,
    emailSent: emailResult.success,
    emailError: emailResult.error
  };
}

/**
 * Validates a client review token and returns safe summary metadata for the minimal confirmation view.
 */
export async function getApprovalReviewDetails(rawToken: string) {
  const tokenHash = await resolveClientActionTokenHash(rawToken, 'REVIEW');

  const approval = await prisma.clientAgreementApproval.findUnique({
    where: { tokenHash },
    include: {
      client: { select: { name: true } },
      document: { select: { title: true } },
      task: {
        include: {
          assignee: { select: { name: true, title: true } }
        }
      }
    }
  });

  if (!approval) {
    return { valid: false, reason: 'INVALID', message: 'This review link is invalid or no longer available.' };
  }

  const now = new Date();
  if (now > approval.expiresAt) {
    return { valid: false, reason: 'EXPIRED', message: 'This review link has expired. Please contact your assigned lawyer for assistance.' };
  }

  if (approval.status !== ClientApprovalStatus.PENDING) {
    return {
      valid: false,
      reason: 'ALREADY_RECORDED',
      decision: approval.status,
      message: 'Your decision has already been recorded.'
    };
  }

  return {
    valid: true,
    clientName: approval.client.name,
    matterTitle: approval.document.title,
    lawyerName: approval.task.assignee.name,
    versionNumber: approval.documentVersion,
    expiresAt: approval.expiresAt
  };
}

/** Returns recent mock delivery notifications for the authenticated review token. */
export async function getClientDeliveryNotifications(rawToken: string) {
  const tokenHash = await resolveClientActionTokenHash(rawToken, 'REVIEW');
  const approval = await prisma.clientAgreementApproval.findUnique({
    where: { tokenHash },
    select: { clientId: true, documentId: true, status: true, expiresAt: true }
  });
  if (!approval || new Date() > approval.expiresAt) return [];
  return prisma.clientNotification.findMany({
    where: { clientId: approval.clientId, documentId: approval.documentId },
    orderBy: { createdAt: 'desc' },
    take: 10,
    select: { id: true, title: true, message: true, read: true, createdAt: true, metadata: true }
  });
}

/** Returns the current delivery/payment state for a verified client review token. */
export async function getClientDeliveryStatus(rawToken: string) {
  const tokenHash = await resolveClientActionTokenHash(rawToken, 'REVIEW');
  const approval = await prisma.clientAgreementApproval.findUnique({
    where: { tokenHash },
    select: { clientId: true, documentId: true, status: true, expiresAt: true, document: { select: { organizationId: true, organization: { select: { name: true, pickupAddress: true, pickupContactName: true, pickupContactPhone: true, pickupInstructions: true } } } } }
  });
  if (!approval || approval.status !== ClientApprovalStatus.PENDING || new Date() > approval.expiresAt) {
    throw new AppError('This review link is invalid or has expired.', 404);
  }
  const [delivery, payment] = await Promise.all([
    prisma.documentDelivery.findUnique({
      where: { documentId: approval.documentId },
      select: { option: true, status: true, estimatedDate: true, updatedAt: true, recipientName: true, recipientPhone: true, address: true, instructions: true, pickupAddress: true, pickupContactName: true, pickupContactPhone: true, pickupInstructions: true }
    }),
    prisma.paymentOrder.findFirst({
      where: { documentId: approval.documentId, organizationId: approval.document.organizationId },
      orderBy: { createdAt: 'desc' },
      select: { status: true, verifiedAt: true }
    })
  ]);
  return {
    delivery,
    payment: delivery?.option === 'SELF_PICKUP' ? { status: 'NOT_REQUIRED', verifiedAt: null } : payment,
    pickupLocation: {
      firmName: approval.document.organization.name,
      address: approval.document.organization.pickupAddress,
      contactName: approval.document.organization.pickupContactName,
      contactPhone: approval.document.organization.pickupContactPhone,
      instructions: approval.document.organization.pickupInstructions,
      available: Boolean(approval.document.organization.pickupAddress && approval.document.organization.pickupContactName && approval.document.organization.pickupContactPhone)
    }
  };
}

/**
 * Processes a client Approve or Reject action with strict database atomicity,
 * updating status, writing audit logs, and dispatching internal notifications.
 */
export async function processClientAction(params: {
  rawToken: string;
  action: 'approve' | 'reject';
  rejectionReason?: string;
  actorUserId?: string;
}) {
  if (params.action === 'reject' && !params.rejectionReason?.trim()) {
    return { success: false, code: 'REJECTION_REASON_REQUIRED', message: 'A reason for rejection is required.' };
  }
  const tokenHash = await resolveClientActionTokenHash(params.rawToken, 'REVIEW');
  const now = new Date();

  // Find record
  const approval = await prisma.clientAgreementApproval.findUnique({
    where: { tokenHash },
    include: {
      client: true,
      document: true,
      task: {
        include: {
          assignee: true,
          assignedBy: true
        }
      }
    }
  });

  if (!approval) {
    return { success: false, code: 'INVALID', message: 'This review link is invalid or no longer available.' };
  }

  if (now > approval.expiresAt) {
    return { success: false, code: 'EXPIRED', message: 'This review link has expired. Please contact your assigned lawyer for assistance.' };
  }

  if (approval.status !== ClientApprovalStatus.PENDING) {
    return { success: false, code: 'ALREADY_RECORDED', message: 'Your decision has already been recorded.' };
  }

  const newStatus = params.action === 'approve'
    ? ClientApprovalStatus.ACCEPTED
    : ClientApprovalStatus.REJECTED;

  // Atomic database update using conditional WHERE status = PENDING
  const updateResult = await prisma.$transaction(async (tx) => {
    const updatedApproval = await tx.clientAgreementApproval.updateMany({
      where: {
        id: approval.id,
        status: ClientApprovalStatus.PENDING
      },
      data: {
        status: newStatus,
        usedAt: now,
        approvedAt: params.action === 'approve' ? now : null,
        rejectedAt: params.action === 'reject' ? now : null,
        rejectionReason: params.rejectionReason || null,
        decidedByUserId: params.actorUserId || null
      }
    });

    if (updatedApproval.count === 0) {
      throw new Error('ALREADY_USED');
    }

    if (params.action === 'reject') {
      const reopened = await tx.legalDocument.updateMany({
        where: {
          id: approval.documentId,
          organizationId: approval.task.organizationId,
          currentVersion: approval.documentVersion
        },
        data: { status: DocumentStatus.rejected, lockedAt: null, pdfExportUrl: null }
      });
      if (reopened.count > 0) {
        await tx.workflowTask.updateMany({
          where: { id: approval.taskId, documentId: approval.documentId, organizationId: approval.task.organizationId, status: 'under_review' },
          data: { status: 'in_progress' }
        });
      }
    }

    // Record audit log
    await tx.activityLog.create({
      data: {
        userId: params.actorUserId || approval.task.assigneeId,
        action: params.action === 'approve' ? 'CLIENT_APPROVED' : 'CLIENT_REJECTED',
        entityType: EntityType.document,
        entityId: approval.documentId,
        entityName: approval.document.title,
        details: params.action === 'approve'
          ? `Client ${approval.client.name} approved agreement v${approval.documentVersion}.`
          : `Client ${approval.client.name} rejected agreement v${approval.documentVersion}.${params.rejectionReason ? ` Reason: ${params.rejectionReason}` : ''}`,
        organizationId: approval.task.organizationId
      }
    });

    // Create in-app notification for the assigned lawyer and senior partner
    await tx.notification.create({
      data: {
        userId: approval.task.assigneeId,
        title: params.action === 'approve' ? 'Agreement Approved by Client' : 'Agreement Rejected by Client',
        message: `${approval.client.name} has ${params.action === 'approve' ? 'approved' : 'rejected'} ${approval.document.title} (v${approval.documentVersion}).`,
        type: params.action === 'approve' ? 'approval' : 'rejection',
        linkId: approval.documentId
      }
    });

    if (approval.task.assignedById !== approval.task.assigneeId) {
      await tx.notification.create({
        data: {
          userId: approval.task.assignedById,
          title: params.action === 'approve' ? 'Agreement Approved by Client' : 'Agreement Rejected by Client',
          message: `${approval.client.name} has ${params.action === 'approve' ? 'approved' : 'rejected'} ${approval.document.title} (v${approval.documentVersion}).`,
          type: params.action === 'approve' ? 'approval' : 'rejection',
          linkId: approval.documentId
        }
      });
    }

    return true;
  }).catch((err) => {
    if (err.message === 'ALREADY_USED') {
      return false;
    }
    throw err;
  });

  if (!updateResult) {
    return { success: false, code: 'ALREADY_RECORDED', message: 'Your decision has already been recorded.' };
  }

  // Dispatch internal notifications (asynchronous, non-blocking)
  const internalEmails = Array.from(new Set([
    approval.task.assignee.email,
    approval.task.assignedBy.email
  ])).filter(Boolean);

  const formattedTimestamp = now.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });

  if (params.action === 'approve') {
    sendClientApprovalNotification({
      recipientEmails: internalEmails,
      clientName: approval.client.name,
      matterTitle: approval.document.title,
      lawyerName: approval.task.assignee.name,
      versionNumber: approval.documentVersion,
      approvedAt: formattedTimestamp,
      taskId: approval.taskId,
      documentId: approval.documentId
    }).catch(e => console.error('Error dispatching client approval notification email:', e));
  } else {
    sendClientRejectionNotification({
      recipientEmails: internalEmails,
      clientName: approval.client.name,
      matterTitle: approval.document.title,
      lawyerName: approval.task.assignee.name,
      versionNumber: approval.documentVersion,
      rejectedAt: formattedTimestamp,
      rejectionReason: params.rejectionReason,
      taskId: approval.taskId,
      documentId: approval.documentId
    }).catch(e => console.error('Error dispatching client rejection notification email:', e));
  }

  return {
    success: true,
    decision: newStatus,
    message: 'Your decision has been recorded successfully.'
  };
}
