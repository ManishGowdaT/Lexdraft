import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ findFirst: vi.fn(), permission: vi.fn() }));
vi.mock('../../server/src/lib/prisma', () => ({ prisma: { legalDocument: { findFirst: mocks.findFirst } } }));
vi.mock('../../server/src/services/actionPermissions.service', () => ({ assertActionPermission: mocks.permission }));
import { getDocumentWord } from '../../server/src/controllers/documents.controller';

describe('staff Word download authorization', () => {
  beforeEach(() => vi.resetAllMocks());
  it('checks download permission before reading any agreement', async () => {
    mocks.permission.mockRejectedValue(Object.assign(new Error('Download disabled'), { statusCode: 403 }));
    const next = vi.fn();
    await getDocumentWord({ user: { role: 'EMPLOYEE', userId: 'lawyer', organizationId: 'org' }, params: { id: 'doc' } } as any, {} as any, next);
    expect(next.mock.calls[0][0].statusCode).toBe(403); expect(mocks.findFirst).not.toHaveBeenCalled();
  });
  it('scopes document lookup to the authenticated organization', async () => {
    mocks.findFirst.mockResolvedValue(null); const next = vi.fn();
    await getDocumentWord({ user: { role: 'BOSS', userId: 'partner', organizationId: 'org' }, params: { id: 'other-doc' } } as any, {} as any, next);
    expect(mocks.findFirst.mock.calls[0][0].where).toEqual({ id: 'other-doc', organizationId: 'org' });
    expect(next.mock.calls[0][0].statusCode).toBe(404);
  });
  it('rejects another lawyer document using the existing PDF access rule', async () => {
    mocks.findFirst.mockResolvedValue({ authorId: 'another-lawyer' }); const next = vi.fn();
    await getDocumentWord({ user: { role: 'EMPLOYEE', userId: 'lawyer', organizationId: 'org' }, params: { id: 'doc' } } as any, {} as any, next);
    expect(next.mock.calls[0][0].statusCode).toBe(403);
  });
});
