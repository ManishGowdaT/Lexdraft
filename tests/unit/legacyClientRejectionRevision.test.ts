import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  clientAgreementApproval: { findUnique: vi.fn(), updateMany: vi.fn() },
  legalDocument: { updateMany: vi.fn() },
  workflowTask: { findFirst: vi.fn(), updateMany: vi.fn() },
  activityLog: { create: vi.fn() },
  notification: { create: vi.fn() },
  $transaction: vi.fn(),
  resolveClientActionTokenHash: vi.fn(async () => 'token-hash'),
  sendClientRejectionNotification: vi.fn(async () => ({ success: true })),
  sendClientApprovalNotification: vi.fn(async () => ({ success: true })),
}));

vi.mock('../../server/src/lib/prisma', () => ({ prisma: mocks }));
vi.mock('../../server/src/services/client-workspace-security.service', () => ({
  resolveClientActionTokenHash: mocks.resolveClientActionTokenHash,
  clientWorkspaceUrl: vi.fn(() => 'https://example.test/client'),
}));
vi.mock('../../server/src/services/email.service', () => ({
  sendClientRejectionNotification: mocks.sendClientRejectionNotification,
  sendClientApprovalNotification: mocks.sendClientApprovalNotification,
  sendAgreementForReviewEmail: vi.fn(async () => ({ success: true })),
  sendMockDeliveryUpdateEmail: vi.fn(async () => ({ success: true })),
}));
vi.mock('../../server/src/services/storage.service', () => ({ storage: { saveFile: vi.fn(), getFile: vi.fn() } }));
vi.mock('../../server/src/services/binaryAssets.service', () => ({ readDocumentAsset: vi.fn() }));
vi.mock('../../server/src/services/storageKeys.service', () => ({ storageKeys: { documentGenerated: vi.fn(), documentSealed: vi.fn() } }));
vi.mock('../../server/src/config/env', () => ({ env: { JWT_ACCESS_SECRET: 'unit-test-secret' } }));
vi.mock('../../server/src/services/pdf.service', () => ({ generatePdfFromHtml: vi.fn() }));

import { processClientAction, sendAgreementToClient } from '../../server/src/services/client-approval.service';

const approval = (currentVersion = 4) => ({
  id: 'approval-1', taskId: 'task-1', documentId: 'doc-1', documentVersion: 4,
  status: 'PENDING', expiresAt: new Date(Date.now() + 60_000),
  client: { name: 'Client' },
  document: { id: 'doc-1', title: 'Agreement', currentVersion, status: 'approved', lockedAt: new Date(), pdfExportUrl: '/sealed.pdf' },
  task: {
    id: 'task-1', organizationId: 'org-1', assigneeId: 'lawyer-1', assignedById: 'partner-1',
    assignee: { name: 'Lawyer', email: 'lawyer@example.test' },
    assignedBy: { email: 'partner@example.test' },
  },
});

describe('legacy client rejection revision workflow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.clientAgreementApproval.findUnique.mockResolvedValue(approval());
    mocks.clientAgreementApproval.updateMany.mockResolvedValue({ count: 1 });
    mocks.legalDocument.updateMany.mockResolvedValue({ count: 1 });
    mocks.workflowTask.updateMany.mockResolvedValue({ count: 1 });
    mocks.activityLog.create.mockResolvedValue({});
    mocks.notification.create.mockResolvedValue({});
    mocks.$transaction.mockImplementation(async (callback: (tx: typeof mocks) => unknown) => callback(mocks));
  });

  it('unlocks the exact rejected approved version and reopens its workflow task', async () => {
    const result = await processClientAction({ rawToken: 'raw-token', action: 'reject', rejectionReason: 'Please revise clause 4.' });

    expect(result.success).toBe(true);
    expect(mocks.legalDocument.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: 'doc-1', organizationId: 'org-1', currentVersion: 4 },
      data: { status: 'rejected', lockedAt: null, pdfExportUrl: null },
    });
    expect(mocks.workflowTask.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: 'task-1', documentId: 'doc-1', organizationId: 'org-1', status: 'under_review' },
      data: { status: 'in_progress' },
    });
  });

  it('does not reopen the current document when the rejected approval is for an older version', async () => {
    mocks.clientAgreementApproval.findUnique.mockResolvedValue(approval(5));
    mocks.legalDocument.updateMany.mockResolvedValue({ count: 0 });

    await processClientAction({ rawToken: 'raw-token', action: 'reject', rejectionReason: 'This release is outdated.' });

    expect(mocks.legalDocument.updateMany.mock.calls[0][0].where.currentVersion).toBe(4);
    expect(mocks.workflowTask.updateMany).not.toHaveBeenCalled();
  });

  it('prevents a lawyer from bypassing Partner review to send directly to the Client', async () => {
    await expect(sendAgreementToClient({
      taskId: 'task-1', documentId: 'doc-1', requestingUserId: 'lawyer-1',
      requestingUserRole: 'EMPLOYEE', organizationId: 'org-1',
    })).rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.workflowTask.findFirst).not.toHaveBeenCalled();
  });
});
