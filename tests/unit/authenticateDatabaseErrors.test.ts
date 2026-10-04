import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  verifyAccessToken: vi.fn(),
  userFindUnique: vi.fn(),
  sessionFindUnique: vi.fn()
}));

vi.mock('../../server/src/utils/tokens', () => ({ verifyAccessToken: mocks.verifyAccessToken }));
vi.mock('../../server/src/lib/prisma', () => ({
  prisma: { user: { findUnique: mocks.userFindUnique }, authSession: { findUnique: mocks.sessionFindUnique } }
}));

import { authenticate } from '../../server/src/middlewares/authenticate';

const request = { headers: { authorization: 'Bearer signed-token' } } as any;

describe('authentication middleware database errors', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns 401 when the supplied access token is invalid', async () => {
    mocks.verifyAccessToken.mockImplementation(() => { throw new Error('bad signature'); });
    let result: any;
    await authenticate(request, {} as any, error => { result = error; });
    expect(result.statusCode).toBe(401);
    expect(result.message).toBe('Invalid authentication token.');
    expect(mocks.userFindUnique).not.toHaveBeenCalled();
  });

  it('forwards database outages instead of misreporting them as invalid credentials', async () => {
    const databaseError = new Error('database unavailable');
    mocks.verifyAccessToken.mockReturnValue({ userId: 'user-1', role: 'BOSS', organizationId: 'org-1' });
    mocks.userFindUnique.mockRejectedValue(databaseError);
    let result: unknown;
    await authenticate(request, {} as any, error => { result = error; });
    expect(result).toBe(databaseError);
  });
});
