import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  clientDocumentRelease: { findFirst: vi.fn(), updateMany: vi.fn() },
  clientAccess: { upsert: vi.fn() },
  clientMatterAccess: { findFirst: vi.fn(), upsert: vi.fn() },
  user: { findFirst: vi.fn() },
  client: { findFirst: vi.fn() },
  matter: { findFirst: vi.fn() },
  documentAsset: { findUnique: vi.fn() },
  generatePdfFromHtml: vi.fn(),
  signatureRequest: { findMany: vi.fn(), findFirst: vi.fn() },
  clientAgreementApproval: { updateMany: vi.fn() },
  legalDocument: { updateMany: vi.fn() },
  workflowTask: { findFirst: vi.fn(), updateMany: vi.fn() },
  activityLog: { create: vi.fn() },
  notification: { createMany: vi.fn() },
  $transaction: vi.fn()
}));

vi.mock('../../server/src/lib/prisma', () => ({ prisma: mocks }));
vi.mock('../../server/src/services/email.service', () => ({
  sendClientApprovalNotification: vi.fn(async () => ({ success: true })),
  sendClientRejectionNotification: vi.fn(async () => ({ success: true })),
  sendMockDeliveryUpdateEmail: vi.fn(async () => ({ success: true })),
}));
vi.mock('../../server/src/services/pdf.service', () => ({ generatePdfFromHtml: mocks.generatePdfFromHtml }));

import { decideClientRelease, getClientRelease, getClientReleaseWord, grantClientMatterAccess } from '../../server/src/services/client-portal.service';
import JSZip from 'jszip';
import { PDFDocument } from '../../server/node_modules/pdf-lib';

const release = (overrides: Record<string, unknown> = {}) => ({
  id: 'release-1', userId: 'client-user', organizationId: 'org-1', revokedAt: null,
  clientId: 'client-1', matterId: 'matter-1', documentId: 'doc-1', documentVersionId: 'version-3',
  canDecide: true, createdAt: new Date(),
  document: { id: 'doc-1', title: 'Agreement', clientId: 'client-1', matterId: 'matter-1', organizationId: 'org-1', currentVersion: 3, language: 'en', template: { documentType: 'html' } },
  documentVersion: { id: 'version-3', documentId: 'doc-1', versionNumber: 3, content: '<p>Version 3</p>', pageSetup: null },
  matter: { id: 'matter-1', title: 'Matter', matterCode: 'M-1', clientId: 'client-1' },
  approval: { id: 'approval-1', taskId: 'task-1', documentId: 'doc-1', clientId: 'client-1', documentVersionId: 'version-3', status: 'PENDING', expiresAt: new Date(Date.now() + 60_000) },
  ...overrides
});

describe('Client portal release authorization', () => {
  it('denies Word downloads outside the account and revoked release scope', async () => {
    mocks.clientDocumentRelease.findFirst.mockResolvedValue(null);
    await expect(getClientReleaseWord('guessed-id', 'client-user', 'org-1')).rejects.toMatchObject({ statusCode: 404 });
    expect(mocks.clientDocumentRelease.findFirst.mock.calls[0][0].where).toMatchObject({ id: 'guessed-id', userId: 'client-user', organizationId: 'org-1', revokedAt: null });
  });

  it('exports the released Word version rather than the current document content', async () => {
    mocks.clientDocumentRelease.findFirst.mockResolvedValue(release());
    mocks.signatureRequest.findFirst.mockResolvedValue(null);
    mocks.documentAsset.findUnique.mockResolvedValue(null);
    const bytes = await getClientReleaseWord('release-1', 'client-user', 'org-1');
    const zip = await JSZip.loadAsync(bytes);
    const documentXml = await zip.file('word/document.xml')!.async('text');
    expect(documentXml).toContain('<w:drawing>');
    expect(documentXml).not.toContain('Version 3');
    expect(mocks.generatePdfFromHtml).toHaveBeenCalledWith('<p>Version 3</p>', 'en', null);
    expect(mocks.legalDocument.updateMany).not.toHaveBeenCalled();
  });
  beforeEach(async () => {
    vi.clearAllMocks();
    const pdf = await PDFDocument.create(); pdf.addPage([600, 800]);
    mocks.generatePdfFromHtml.mockResolvedValue(Buffer.from(await pdf.save()));
    mocks.$transaction.mockImplementation(async (callback: (tx: typeof mocks) => unknown) => callback(mocks));
    mocks.clientAgreementApproval.updateMany.mockResolvedValue({ count: 1 });
    mocks.legalDocument.updateMany.mockResolvedValue({ count: 1 });
    mocks.activityLog.create.mockResolvedValue({});
    mocks.notification.createMany.mockResolvedValue({ count: 0 });
    mocks.workflowTask.findFirst.mockResolvedValue(null);
  });

  it('returns not found for a release outside the authenticated account scope', async () => {
    mocks.clientDocumentRelease.findFirst.mockResolvedValue(null);
    await expect(getClientRelease('guessed-id', 'client-user', 'org-1')).rejects.toMatchObject({ statusCode: 404 });
    expect(mocks.clientDocumentRelease.findFirst.mock.calls[0][0].where).toMatchObject({ id: 'guessed-id', userId: 'client-user', organizationId: 'org-1', revokedAt: null });
  });

  it('denies decisions when the current matter grant no longer designates this Client as approver', async () => {
    mocks.clientDocumentRelease.findFirst.mockResolvedValue(release());
    mocks.clientMatterAccess.findFirst.mockResolvedValue(null);
    await expect(decideClientRelease({ id: 'release-1', userId: 'client-user', organizationId: 'org-1', action: 'approve' })).rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.$transaction).not.toHaveBeenCalled();
  });

  it('denies a release whose approval is pinned to a different document version', async () => {
    mocks.clientDocumentRelease.findFirst.mockResolvedValue(release({ approval: { id: 'approval-1', documentVersionId: 'version-2', status: 'PENDING', expiresAt: new Date(Date.now() + 60_000) } }));
    await expect(decideClientRelease({ id: 'release-1', userId: 'client-user', organizationId: 'org-1', action: 'approve' })).rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.clientMatterAccess.findFirst).not.toHaveBeenCalled();
  });

  it('records a single version-bound decision against the authenticated Client account', async () => {
    mocks.clientDocumentRelease.findFirst.mockResolvedValue(release());
    mocks.clientMatterAccess.findFirst.mockResolvedValue({ id: 'matter-grant' });
    const result = await decideClientRelease({ id: 'release-1', userId: 'client-user', organizationId: 'org-1', action: 'approve' });
    expect(result.status).toBe('ACCEPTED');
    expect(mocks.clientAgreementApproval.updateMany.mock.calls[0][0]).toMatchObject({ where: { id: 'approval-1', documentVersionId: 'version-3', status: 'PENDING' }, data: { decidedByUserId: 'client-user' } });
    expect(mocks.activityLog.create.mock.calls[0][0].data.userId).toBe('client-user');
  });

  it('reopens the exact rejected version and returns its task to the assigned lawyer', async () => {
    mocks.clientDocumentRelease.findFirst.mockResolvedValue(release());
    mocks.clientMatterAccess.findFirst.mockResolvedValue({ id: 'matter-grant' });
    mocks.workflowTask.findFirst.mockResolvedValue({ id: 'task-1', client: { name: 'Client' }, assignee: { name: 'Lawyer', email: 'lawyer@example.test' }, assignedBy: { email: 'partner@example.test' } });

    const result = await decideClientRelease({ id: 'release-1', userId: 'client-user', organizationId: 'org-1', action: 'reject', rejectionReason: 'Please correct clause 4.' });

    expect(result.status).toBe('REJECTED');
    expect(mocks.legalDocument.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: 'doc-1', organizationId: 'org-1', currentVersion: 3 },
      data: { status: 'rejected', lockedAt: null, pdfExportUrl: null }
    });
    expect(mocks.workflowTask.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: 'task-1', documentId: 'doc-1', organizationId: 'org-1', status: 'under_review' },
      data: { status: 'in_progress' }
    });
  });

  it('does not reopen or reset workflow for a stale rejected release', async () => {
    mocks.clientDocumentRelease.findFirst.mockResolvedValue(release({
      document: { ...release().document, currentVersion: 4 }
    }));
    mocks.clientMatterAccess.findFirst.mockResolvedValue({ id: 'matter-grant' });
    mocks.legalDocument.updateMany.mockResolvedValue({ count: 0 });

    await decideClientRelease({ id: 'release-1', userId: 'client-user', organizationId: 'org-1', action: 'reject', rejectionReason: 'This version is outdated.' });

    expect(mocks.legalDocument.updateMany.mock.calls[0][0].where.currentVersion).toBe(3);
    expect(mocks.workflowTask.updateMany).not.toHaveBeenCalled();
  });

  it('rejects duplicate or raced decisions when the conditional approval update loses', async () => {
    mocks.clientDocumentRelease.findFirst.mockResolvedValue(release());
    mocks.clientMatterAccess.findFirst.mockResolvedValue({ id: 'matter-grant' });
    mocks.clientAgreementApproval.updateMany.mockResolvedValue({ count: 0 });
    await expect(decideClientRelease({ id: 'release-1', userId: 'client-user', organizationId: 'org-1', action: 'approve' })).rejects.toMatchObject({ statusCode: 409 });
    expect(mocks.activityLog.create).not.toHaveBeenCalled();
  });

  it('does not grant access when the selected matter belongs to a different Client record', async () => {
    mocks.user.findFirst.mockResolvedValue({ id: 'client-user' });
    mocks.client.findFirst.mockResolvedValue({ id: 'client-1' });
    mocks.matter.findFirst.mockResolvedValue({ id: 'matter-1', clientId: 'another-client' });
    await expect(grantClientMatterAccess({ clientUserId: 'client-user', clientId: 'client-1', matterId: 'matter-1', grantedById: 'partner-1', organizationId: 'org-1', canDecide: true })).rejects.toMatchObject({ statusCode: 404 });
    expect(mocks.$transaction).not.toHaveBeenCalled();
  });

  it('creates explicit account and matter grants only after a same-tenant verified relationship selection', async () => {
    mocks.user.findFirst.mockResolvedValue({ id: 'client-user' });
    mocks.client.findFirst.mockResolvedValue({ id: 'client-1' });
    mocks.matter.findFirst.mockResolvedValue({ id: 'matter-1', clientId: 'client-1' });
    const result = await grantClientMatterAccess({ clientUserId: 'client-user', clientId: 'client-1', matterId: 'matter-1', grantedById: 'partner-1', organizationId: 'org-1', canDecide: true });
    expect(result).toEqual({ linked: true, canDecide: true });
    expect(mocks.user.findFirst.mock.calls[0][0].where).toMatchObject({ id: 'client-user', organizationId: 'org-1', role: 'CLIENT', accountStatus: 'active', emailVerifiedAt: { not: null } });
    expect(mocks.clientAccess.upsert.mock.calls[0][0].create).toMatchObject({ userId: 'client-user', clientId: 'client-1', organizationId: 'org-1', grantedById: 'partner-1' });
    expect(mocks.clientMatterAccess.upsert.mock.calls[0][0].create).toMatchObject({ userId: 'client-user', matterId: 'matter-1', organizationId: 'org-1', canDecide: true });
  });
});
