import { afterEach, describe, expect, it, vi } from 'vitest';
import { setAccessToken } from '../../src/services/api';
import { initializeSessionOnce } from '../../src/services/sessionInitialization';

const profile = {
  id: 'session-user',
  name: 'Session User',
  email: 'session@example.test',
  role: 'BOSS',
  title: 'Senior Partner',
  avatarUrl: 'https://example.test/avatar.png',
  canInviteClients: false,
  canDownloadDocuments: true,
};

const jsonResponse = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

afterEach(() => {
  vi.unstubAllGlobals();
  setAccessToken(null);
});

describe('initializeSessionOnce', () => {
  it('shares one refresh/profile sequence across concurrent startup effects', async () => {
    const requestCounts = { refresh: 0, profile: 0 };
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        requestCounts.refresh += 1;
        await new Promise(resolve => setTimeout(resolve, 10));
        return jsonResponse({ status: 'success', data: { accessToken: 'session-token' } });
      }
      if (url.endsWith('/auth/me')) {
        requestCounts.profile += 1;
        return jsonResponse({ status: 'success', data: { user: profile } });
      }
      throw new Error(`Unexpected request: ${url}`);
    }));

    const [first, second] = await Promise.all([
      initializeSessionOnce(),
      initializeSessionOnce(),
    ]);

    expect(requestCounts).toEqual({ refresh: 1, profile: 1 });
    expect(first).toEqual(second);
    expect(first).toMatchObject({
      id: profile.id,
      role: 'boss',
      title: profile.title,
      canInviteClients: false,
      canDownloadDocuments: true,
    });
  });

  it('releases a failed initialization so a later app mount can check the session again', async () => {
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error('network unavailable'))
      .mockRejectedValueOnce(new Error('network unavailable'))
      .mockResolvedValueOnce(jsonResponse({ status: 'success', data: { accessToken: 'recovered-token' } }))
      .mockResolvedValueOnce(jsonResponse({ status: 'success', data: { user: profile } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(initializeSessionOnce()).resolves.toBeNull();
    await expect(initializeSessionOnce()).resolves.toMatchObject({ id: profile.id, role: 'boss' });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
