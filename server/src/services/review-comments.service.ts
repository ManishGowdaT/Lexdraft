import { DocumentStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/errorHandler';
import { assertStaffRole } from '../middlewares/authorize';
import { validateDocumentTransition } from '../utils/transitions';
import {
  submitReviewTx,
  reviewDecisionTx,
  getReviewHistory,
  getComments,
  createCommentTx,
  resolveCommentTx
} from '../repositories/review-comments.repository';
import { buildPdfBufferFromVersion } from './email.service';
import { storage } from './storage.service';
import { storageKeys } from './storageKeys.service';
import {
  ReviewDecisionInput,
  CreateCommentInput,
  ResolveCommentInput
} from '../schemas/review-comments.schemas';

// ─── Review Service ───────────────────────────────────────────────────────────

/**
 * Submits a document for Partner review.
 * Enforces:
 *   - Document must exist and belong to organization.
 *   - EMPLOYEE must be the author of the document.
 *   - Document state transition must be valid (draft -> under_review or rejected -> under_review).
 */
export const submitForReview = async (
  documentId: string,
  userId: string,
  userName: string,
  role: string,
  organizationId: string
) => {
  assertStaffRole(role);
  const doc = await prisma.legalDocument.findFirst({
    where: { id: documentId, organizationId }
  });
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  // Match document-view access. For a client-rejected document, only its
  // currently assigned lawyer may return the revised version to the Partner.
  if (role === 'EMPLOYEE') {
    const assignedTask = await prisma.workflowTask.findFirst({
      where: { documentId: doc.id, organizationId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, assigneeId: true }
    });
    const isAssigned = assignedTask?.assigneeId === userId;
    const canSubmit = doc.status === DocumentStatus.rejected
      ? isAssigned
      : doc.authorId === userId || isAssigned;
    if (!canSubmit) {
      throw new AppError('Access denied. You can only submit documents you authored or that are assigned to you.', 403);
    }
  }

  // State transition check
  const isValidTransition = validateDocumentTransition(doc.status, DocumentStatus.under_review);
  if (!isValidTransition) {
    throw new AppError(
      `Invalid state transition: Cannot submit document in status "${doc.status}" for review.`,
      422
    );
  }

  // Older generation paths could create the document successfully but omit
  // the workflow task link. Repair that one-way association only when the
  // document identifies exactly one unlinked task for the same assignment.
  // This keeps the existing task/document lifecycle intact without guessing
  // when a client has multiple active assignments.
  const linkedTaskCount = await prisma.workflowTask.count({
    where: { documentId: doc.id }
  });
  if (linkedTaskCount === 0) {
    const candidates = await prisma.workflowTask.findMany({
      where: {
        organizationId,
        documentId: null,
        templateId: doc.templateId,
        clientId: doc.clientId,
        matterId: doc.matterId,
        assigneeId: doc.authorId,
        status: { in: ['assigned', 'in_progress', 'draft_ready'] }
      },
      select: { id: true },
      take: 2
    });
    if (candidates.length === 1) {
      await prisma.workflowTask.update({
        where: { id: candidates[0].id },
        data: { documentId: doc.id }
      });
    }
  }

  return submitReviewTx(
    doc.id,
    organizationId,
    userId,
    userName,
    doc.title,
    doc.currentVersion,
    doc.status
  );
};

/**
 * Submits a Partner review decision ('approved' or 'rejected').
 * Enforces:
 *   - Must have BOSS role.
 *   - Document must exist in organization and be in 'under_review' status.
 */
export const submitReviewDecision = async (
  documentId: string,
  data: ReviewDecisionInput,
  userId: string,
  userName: string,
  role: string,
  organizationId: string
) => {
  assertStaffRole(role);
  if (role !== 'BOSS') {
    throw new AppError('Access denied. Only Senior Partners can make review decisions.', 403);
  }

  const doc = await prisma.legalDocument.findFirst({
    where: { id: documentId, organizationId },
    include: {
      // Fetch latest version content so we can render an accurate sealed PDF
      versions: { orderBy: { versionNumber: 'desc' }, take: 1, select: { content: true } }
    }
  });
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  const targetStatus =
    data.decision === 'approved' ? DocumentStatus.approved : DocumentStatus.rejected;

  const isValidTransition = validateDocumentTransition(doc.status, targetStatus);
  if (!isValidTransition) {
    throw new AppError(
      `Invalid state transition: Cannot ${data.decision} a document in status "${doc.status}". Document must be under review.`,
      422
    );
  }

  // Generate and persist the sealed PDF to object storage before committing DB
  // approval. This ensures the file referenced by pdfExportUrl already exists
  // when the editor streams it via GET /api/documents/:id/download-sealed.
  if (data.decision === 'approved') {
    const htmlContent = doc.versions[0]?.content ?? doc.content;
    try {
      const pdfBuffer = await buildPdfBufferFromVersion(htmlContent, doc.title, doc.pageSetup as any);
      await storage.saveFile(storageKeys.documentSealed(doc.id), pdfBuffer);
    } catch (pdfErr) {
      // Non-fatal: log the error but allow the approval to proceed.
      // The sealed viewer will show an error until the file is regenerated.
      console.error(`[reviewDecision] Failed to generate sealed PDF for document ${doc.id}:`, pdfErr);
    }
  }

  return reviewDecisionTx(
    doc.id,
    data.decision,
    data.notes || '',
    userId,
    userName,
    organizationId,
    {
      id: doc.id,
      title: doc.title,
      authorId: doc.authorId,
      currentVersion: doc.currentVersion,
      templateId: doc.templateId,
      variables: doc.variables as Record<string, string>
    }
  );
};

/**
 * Returns review cycle history for a document.
 * Enforces IDOR for EMPLOYEE role.
 */
export const listReviewHistory = async (
  documentId: string,
  userId: string,
  role: string,
  organizationId: string
) => {
  assertStaffRole(role);
  const doc = await prisma.legalDocument.findFirst({
    where: { id: documentId, organizationId }
  });
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  if (role === 'EMPLOYEE' && doc.authorId !== userId) {
    throw new AppError('Access denied. You can only view review history for your own documents.', 403);
  }

  return getReviewHistory(documentId);
};

// ─── Comment Service ──────────────────────────────────────────────────────────

/**
 * Adds an inline comment or threaded reply.
 * Enforces:
 *   - Document must exist in organization.
 *   - Document cannot be approved/locked.
 *   - EMPLOYEE can only comment on own authored documents.
 *   - If parentCommentId is provided, parent comment must exist on this document and be top-level.
 */
export const addComment = async (
  documentId: string,
  data: CreateCommentInput,
  userId: string,
  userName: string,
  role: string,
  organizationId: string
) => {
  assertStaffRole(role);
  const doc = await prisma.legalDocument.findFirst({
    where: { id: documentId, organizationId }
  });
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  // IDOR check
  if (role === 'EMPLOYEE' && doc.authorId !== userId) {
    throw new AppError('Access denied. You can only comment on documents you authored.', 403);
  }

  // Sealed / locked check
  if (doc.lockedAt !== null || doc.status === DocumentStatus.approved) {
    throw new AppError('Cannot add comments to approved and locked documents.', 422);
  }

  // If parentCommentId provided, validate parent comment
  if (data.parentCommentId) {
    const parent = await prisma.inlineComment.findFirst({
      where: { id: data.parentCommentId, documentId }
    });
    if (!parent) {
      throw new AppError('Parent comment not found on this document.', 404);
    }
    if (parent.parentCommentId !== null) {
      throw new AppError('Nested replies beyond 1 level are not supported.', 400);
    }
  }

  return createCommentTx(
    doc.id,
    userId,
    userName,
    data.selectedText || '',
    data.commentText,
    data.parentCommentId,
    {
      id: doc.id,
      title: doc.title,
      authorId: doc.authorId
    },
    organizationId
  );
};

/**
 * Resolves or reopens a comment thread.
 * Enforces:
 *   - Document must exist in organization.
 *   - Document cannot be approved/locked.
 *   - EMPLOYEE must be document author or comment author.
 */
export const resolveComment = async (
  documentId: string,
  commentId: string,
  data: ResolveCommentInput,
  userId: string,
  _userName: string,
  role: string,
  organizationId: string
) => {
  assertStaffRole(role);
  const doc = await prisma.legalDocument.findFirst({
    where: { id: documentId, organizationId }
  });
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  if (doc.lockedAt !== null || doc.status === DocumentStatus.approved) {
    throw new AppError('Cannot modify comments on approved and locked documents.', 422);
  }

  const comment = await prisma.inlineComment.findFirst({
    where: { id: commentId, documentId }
  });
  if (!comment) {
    throw new AppError('Comment not found on this document.', 404);
  }

  if (role === 'EMPLOYEE' && doc.authorId !== userId && comment.authorId !== userId) {
    throw new AppError('Access denied. You can only resolve comments on your own documents.', 403);
  }

  return resolveCommentTx(
    comment.id,
    data.resolved !== undefined ? data.resolved : true,
    userId,
    doc.title,
    doc.id,
    organizationId
  );
};

/**
 * Returns all comments with threaded replies for a document.
 * Enforces IDOR for EMPLOYEE role.
 */
export const listComments = async (
  documentId: string,
  userId: string,
  role: string,
  organizationId: string
) => {
  assertStaffRole(role);
  const doc = await prisma.legalDocument.findFirst({
    where: { id: documentId, organizationId }
  });
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  if (role === 'EMPLOYEE' && doc.authorId !== userId) {
    throw new AppError('Access denied. You can only view comments for your own documents.', 403);
  }

  return getComments(documentId);
};
