import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, getAccessToken, invalidateAuthSession, refreshAccessToken, setAccessToken, setAuthSessionBoundary } from '../../src/services/api';
import { AUTH_SESSION_AUTO, AUTH_SESSION_BOUNDARY_HEADER } from '../../shared/authSessionBoundary';

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

afterEach(() => {
  invalidateAuthSession();
  vi.unstubAllGlobals();
});

describe('auth session coordinator', () => {
  it('sends the active session boundary with a refresh request', async () => {
    setAuthSessionBoundary('client');
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => response({ data: { accessToken: 'client-fresh-token' } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(refreshAccessToken()).resolves.toBe('client-fresh-token');

    const refreshCall = fetchMock.mock.calls.find(([input]) => String(input).includes('/auth/refresh'));
    expect(new Headers(refreshCall?.[1]?.headers).get(AUTH_SESSION_BOUNDARY_HEADER)).toBe('client');
  });

  it('uses separate browser refresh locks for Client and staff cookies', async () => {
    const lockNames: string[] = [];
    vi.stubGlobal('navigator', {
      locks: {
        request: async (name: string, _options: unknown, callback: () => Promise<unknown>) => {
          lockNames.push(name);
          return callback();
        },
      },
    });
    vi.stubGlobal('fetch', vi.fn(async () => response({ data: { accessToken: 'fresh-token' } })));

    setAuthSessionBoundary('client');
    await refreshAccessToken();
    invalidateAuthSession();
    setAuthSessionBoundary('staff');
    await refreshAccessToken();
    await api.authPost('/auth/logout', undefined, 'staff');
    invalidateAuthSession();
    setAuthSessionBoundary(AUTH_SESSION_AUTO);
    await refreshAccessToken(AUTH_SESSION_AUTO);

    expect(lockNames).toEqual([
      'lexdraft-auth-session-client',
      'lexdraft-auth-session-staff',
      'lexdraft-auth-session-staff',
      'lexdraft-auth-session-client',
      'lexdraft-auth-session-staff',
    ]);
  });

  it('does not commit a refresh response after the active workspace boundary changes', async () => {
    setAuthSessionBoundary('client');
    setAccessToken('expired-token');
    let resolveRefresh!: (value: Response) => void;
    let refreshStarted!: () => void;
    const started = new Promise<void>(resolve => { refreshStarted = resolve; });
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith('/auth/refresh')) {
        refreshStarted();
        return new Promise<Response>(resolve => { resolveRefresh = resolve; });
      }
      return Promise.resolve(response({ message: 'expired' }, 401));
    }));

    const pending = api.get('/protected-boundary-resource');
    await started;
    setAuthSessionBoundary('staff');
    resolveRefresh(response({ data: { accessToken: 'stale-client-token' } }));

    await expect(pending).rejects.toThrow('session changed');
    expect(getAccessToken()).toBeNull();
  });

  it('shares one refresh across concurrent requests in the same tab', async () => {
    setAccessToken('expired-token');
    let refreshCount = 0;
    const protectedCalls = new Map<string, number>();
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith('/auth/refresh')) {
        refreshCount += 1;
        await new Promise(resolve => setTimeout(resolve, 5));
        return response({ data: { accessToken: 'fresh-token' } });
      }
      const count = protectedCalls.get(url.pathname) ?? 0;
      protectedCalls.set(url.pathname, count + 1);
      if (count === 0) return response({ message: 'expired' }, 401);
      return response({ status: 'success', data: { path: url.pathname } });
    }));

    await Promise.all([api.get('/alpha'), api.get('/beta')]);

    expect(refreshCount).toBe(1);
    expect(getAccessToken()).toBe('fresh-token');
    expect(protectedCalls.get('/api/alpha')).toBe(2);
    expect(protectedCalls.get('/api/beta')).toBe(2);
  });

  it('does not install a refresh token returned after logout invalidated its session', async () => {
    setAccessToken('expired-token');
    let resolveRefresh!: (value: Response) => void;
    let refreshStarted!: () => void;
    const started = new Promise<void>(resolve => { refreshStarted = resolve; });
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith('/auth/refresh')) {
        refreshStarted();
        return new Promise<Response>(resolve => { resolveRefresh = resolve; });
      }
      return Promise.resolve(response({ message: 'expired' }, 401));
    }));

    const pending = api.get('/protected');
    await started;
    invalidateAuthSession();
    resolveRefresh(response({ data: { accessToken: 'stale-token' } }));

    await expect(pending).rejects.toThrow('session changed');
    expect(getAccessToken()).toBeNull();
  });
});
