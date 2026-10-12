import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, getAccessToken, invalidateAuthSession, setAccessToken } from '../../src/services/api';

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

afterEach(() => {
  invalidateAuthSession();
  vi.unstubAllGlobals();
});

describe('auth session coordinator', () => {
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
