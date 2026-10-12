import { beforeEach, describe, expect, it, vi } from 'vitest';

const { findRefreshTokenMock, transactionMock } = vi.hoisted(() => ({
  findRefreshTokenMock: vi.fn(),
  transactionMock: vi.fn(),
}));

vi.mock('../../server/src/repositories/auth.repository', () => ({
  findUserByEmail: vi.fn(),
  findUserById: vi.fn(),
  findRefreshToken: findRefreshTokenMock,
  deleteRefreshToken: vi.fn(),
  deleteAllRefreshTokensForUser: vi.fn(),
  findUsersByOrganization: vi.fn(),
  updateUserActionPermissions: vi.fn(),
  suspendOrganizationLawyer: vi.fn(),
}));

vi.mock('../../server/src/lib/prisma', () => ({
  prisma: { $transaction: transactionMock },
}));

import { refreshUserSession } from '../../server/src/services/auth.service';

describe('refresh session boundary validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects a cross-workspace cookie before replay handling can revoke its session', async () => {
    findRefreshTokenMock.mockResolvedValue({
      id: 'refresh-client-1',
      userId: 'client-1',
      sessionId: 'session-client-1',
      usedAt: new Date(Date.now() - 60_000),
      user: { role: 'CLIENT' },
    });

    await expect(refreshUserSession('client-refresh-token', 'staff'))
      .rejects.toThrow('different workspace');
    expect(transactionMock).not.toHaveBeenCalled();
  });
});
