import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  legalDocument: { findFirst: vi.fn() },
  workflowTask: { findFirst: vi.fn(), count: vi.fn() },
  documentVersion: { findFirst: vi.fn() },
  saveDraftTx: vi.fn(),
  restoreVersionTx: vi.fn(),
  submitReviewTx: vi.fn(),
}));

vi.mock('../../server/src/lib/prisma', () => ({ prisma: mocks }));
vi.mock('../../server/src/repositories/documents.repository', () => ({
  findAllDocuments: vi.fn(), findDocumentById: vi.fn(), generateDocumentTx: vi.fn(),
  saveDraftTx: mocks.saveDraftTx, restoreVersionTx: mocks.restoreVersionTx,
  deliverDocumentTx: vi.fn(), renewDocumentTx: vi.fn(), findExpiringDocuments: vi.fn(),
  deleteLegalDocumentTx: vi.fn(),
}));
vi.mock('../../server/src/repositories/review-comments.repository', () => ({
  submitReviewTx: mocks.submitReviewTx,
  reviewDecisionTx: vi.fn(), getReviewHistory: vi.fn(), getComments: vi.fn(),
  createCommentTx: vi.fn(), resolveCommentTx: vi.fn(),
}));

import { saveDraft, restoreVersion } from '../../server/src/services/documents.service';
import { submitForReview } from '../../server/src/services/review-comments.service';

const rejectedDoc = {
  id: 'doc-1', authorId: 'partner-1', status: 'rejected', lockedAt: null,
  title: 'Agreement', currentVersion: 3,
};

describe('client-rejected document revision permissions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.legalDocument.findFirst.mockResolvedValue(rejectedDoc);
    mocks.workflowTask.findFirst.mockResolvedValue({ id: 'task-1', assigneeId: 'lawyer-1' });
    mocks.documentVersion.findFirst.mockResolvedValue({
      documentId: 'doc-1', versionNumber: 2, content: '<p>Previous</p>',
      variablesState: {}, pageSetup: null,
    });
    mocks.saveDraftTx.mockResolvedValue({ id: 'doc-1' });
    mocks.restoreVersionTx.mockResolvedValue({ id: 'doc-1' });
    mocks.workflowTask.count.mockResolvedValue(1);
    mocks.submitReviewTx.mockResolvedValue({ id: 'doc-1', status: 'under_review' });
  });

  it('allows only the assigned lawyer to save a client-rejected document', async () => {
    await expect(saveDraft('doc-1', { content: '<p>Revised</p>', variables: {} }, 'lawyer-1', 'EMPLOYEE', 'org-1'))
      .resolves.toEqual({ id: 'doc-1' });
    expect(mocks.workflowTask.findFirst).toHaveBeenCalledWith({
      where: { documentId: 'doc-1', organizationId: 'org-1' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, assigneeId: true },
    });
    expect(mocks.saveDraftTx).toHaveBeenCalledOnce();
  });

  it('does not let the document author bypass the assignment after client rejection', async () => {
    mocks.workflowTask.findFirst.mockResolvedValue(null);
    await expect(saveDraft('doc-1', { content: '<p>Revised</p>', variables: {} }, 'partner-1', 'EMPLOYEE', 'org-1'))
      .rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.saveDraftTx).not.toHaveBeenCalled();
  });

  it('applies the same assigned-lawyer restriction to restoring a version', async () => {
    mocks.workflowTask.findFirst.mockResolvedValue(null);
    await expect(restoreVersion('doc-1', 2, 'partner-1', 'EMPLOYEE', 'org-1'))
      .rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.restoreVersionTx).not.toHaveBeenCalled();
  });

  it('keeps Partner editing available for an unlocked rejected document', async () => {
    await expect(saveDraft('doc-1', { content: '<p>Partner revision</p>', variables: {} }, 'partner-1', 'BOSS', 'org-1'))
      .resolves.toEqual({ id: 'doc-1' });
    expect(mocks.workflowTask.findFirst).not.toHaveBeenCalled();
  });

  it('allows the assigned lawyer to submit a rejected revision to Partner review', async () => {
    await expect(submitForReview('doc-1', 'lawyer-1', 'Assigned Lawyer', 'EMPLOYEE', 'org-1'))
      .resolves.toMatchObject({ status: 'under_review' });
    expect(mocks.submitReviewTx).toHaveBeenCalledWith(
      'doc-1', 'org-1', 'lawyer-1', 'Assigned Lawyer', 'Agreement', 3, 'rejected',
    );
  });

  it('denies an unassigned lawyer submitting a client-rejected document, even if they authored it', async () => {
    mocks.workflowTask.findFirst.mockResolvedValue(null);
    await expect(submitForReview('doc-1', 'partner-1', 'Original Author', 'EMPLOYEE', 'org-1'))
      .rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.submitReviewTx).not.toHaveBeenCalled();
  });
});
