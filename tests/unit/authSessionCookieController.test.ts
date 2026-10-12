import { beforeEach, describe, expect, it, vi } from 'vitest';

const authMocks = vi.hoisted(() => ({
  loginUser: vi.fn(),
  refreshUserSession: vi.fn(),
  logoutUser: vi.fn(),
  getRefreshTokenSessionInfo: vi.fn(),
  refreshTokensShareSession: vi.fn(),
  getCurrentUser: vi.fn(),
  listOrganizationUsers: vi.fn(),
  updateUserActionPermissions: vi.fn(),
  updateOrganizationLawyerLimit: vi.fn(),
  removeOrganizationLawyer: vi.fn(),
}));

vi.mock('../../server/src/services/auth.service', () => authMocks);
vi.mock('../../server/src/lib/prisma', () => ({ prisma: {} }));

import { login, refresh } from '../../server/src/controllers/auth.controller';

const makeResponse = () => {
  const response: any = {
    cookie: vi.fn(),
    clearCookie: vi.fn(),
    status: vi.fn(),
    json: vi.fn(),
  };
  response.status.mockReturnValue(response);
  response.json.mockReturnValue(response);
  return response;
};

describe('auth controller workspace cookie isolation', () => {
  beforeEach(() => vi.clearAllMocks());

  it('uses the persisted legacy session role when a different workspace signs in', async () => {
    authMocks.getRefreshTokenSessionInfo.mockResolvedValue({ boundary: 'client', sessionId: 'client-session' });
    authMocks.loginUser.mockResolvedValue({
      accessToken: 'staff-access',
      refreshToken: 'staff-refresh',
      user: { id: 'partner-1', role: 'BOSS' },
    });
    const req: any = {
      get: () => 'auto',
      cookies: { lexdraft_refresh_token: 'legacy-client-refresh' },
      body: { email: 'partner@example.test', password: 'password' },
    };
    const res = makeResponse();
    const next = vi.fn();

    await login(req, res, next);

    expect(authMocks.getRefreshTokenSessionInfo).toHaveBeenCalledWith('legacy-client-refresh');
    expect(res.clearCookie).not.toHaveBeenCalled();
    expect(res.cookie).toHaveBeenCalledWith('lexdraft_staff_refresh_token', 'staff-refresh', expect.any(Object));
    expect(res.status).toHaveBeenCalledWith(200);
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects a legacy Client cookie for a staff refresh before rotating or clearing it', async () => {
    authMocks.getRefreshTokenSessionInfo.mockResolvedValue({ boundary: 'client', sessionId: 'client-session' });
    const req: any = {
      get: () => 'staff',
      cookies: { lexdraft_refresh_token: 'legacy-client-refresh' },
    };
    const res = makeResponse();
    const next = vi.fn();

    await refresh(req, res, next);

    expect(authMocks.refreshUserSession).not.toHaveBeenCalled();
    expect(res.cookie).not.toHaveBeenCalled();
    expect(res.clearCookie).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
  });
});
