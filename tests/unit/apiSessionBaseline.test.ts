import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const makeResponse = (status: number, body: unknown) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

const waitFor = (predicate: () => boolean, timeoutMs = 500) => new Promise<void>((resolve, reject) => {
  const startedAt = Date.now();
  const check = () => {
    if (predicate()) return resolve();
    if (Date.now() - startedAt >= timeoutMs) return reject(new Error('Timed out waiting for the mocked request.'));
    setTimeout(check, 1);
  };
  check();
});

describe('auth API refresh and retry behavior', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_API_URL', 'http://audit-api.test/api');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it('retries the request that initiates a successful refresh exactly once', async () => {
    const resourceCalls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        return makeResponse(200, { status: 'success', data: { accessToken: 'fresh-token' } });
      }
      resourceCalls.push(url);
      return resourceCalls.length === 1
        ? makeResponse(401, { status: 'error', message: 'Expired access token' })
        : makeResponse(200, { status: 'success', data: 'retried' });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { api, setAccessToken } = await import('../../src/services/api');
    setAccessToken('expired-token');

    await expect(api.get('/baseline-resource')).resolves.toEqual({ status: 'success', data: 'retried' });

    expect(fetchMock.mock.calls.filter(([input]) => String(input).endsWith('/auth/refresh'))).toHaveLength(1);
    expect(resourceCalls).toHaveLength(2);
    const retryCall = fetchMock.mock.calls.find(([input, init]) =>
      String(input).endsWith('/baseline-resource') && new Headers(init?.headers).get('Authorization') === 'Bearer fresh-token');
    expect(retryCall).toBeDefined();
    setAccessToken(null);
  });

  it('shares one refresh between concurrent 401 requests and retries each request', async () => {
    const resourceAttempts = new Map<string, number>();
    let refreshCalls = 0;
    let releaseRefresh: ((response: Response) => void) | undefined;
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        refreshCalls += 1;
        return new Promise<Response>(resolve => { releaseRefresh = resolve; });
      }
      const path = new URL(url).pathname.replace(/^\/api/, '');
      const attempt = (resourceAttempts.get(path) ?? 0) + 1;
      resourceAttempts.set(path, attempt);
      return Promise.resolve(attempt === 1
        ? makeResponse(401, { status: 'error', message: 'Expired access token' })
        : makeResponse(200, { status: 'success', data: path }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const { api, setAccessToken } = await import('../../src/services/api');
    setAccessToken('expired-token');
    const first = api.get('/parallel-first');
    const second = api.get('/parallel-second');

    await waitFor(() => resourceAttempts.size === 2 && releaseRefresh !== undefined);
    expect(refreshCalls).toBe(1);
    releaseRefresh!(makeResponse(200, { status: 'success', data: { accessToken: 'fresh-token' } }));

    await expect(Promise.all([first, second])).resolves.toEqual([
      { status: 'success', data: '/parallel-first' },
      { status: 'success', data: '/parallel-second' },
    ]);
    expect(resourceAttempts).toEqual(new Map([['/parallel-first', 2], ['/parallel-second', 2]]));
    expect(refreshCalls).toBe(1);
    setAccessToken(null);
  });

  it('rejects every request waiting on a failed refresh', async () => {
    const resourceCalls: string[] = [];
    let releaseRefresh: ((response: Response) => void) | undefined;
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        return new Promise<Response>(resolve => { releaseRefresh = resolve; });
      }
      resourceCalls.push(url);
      return Promise.resolve(makeResponse(401, { status: 'error', message: 'Expired access token' }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const { api, setAccessToken } = await import('../../src/services/api');
    setAccessToken('expired-token');

    const first = api.get('/first-resource');
    const second = api.get('/second-resource');
    await waitFor(() => resourceCalls.length === 2 && releaseRefresh !== undefined);
    releaseRefresh!(makeResponse(401, { status: 'error', message: 'Refresh session expired' }));

    const outcomes = await Promise.race([
      Promise.allSettled([first, second]),
      new Promise<null>(resolve => setTimeout(() => resolve(null), 500)),
    ]);
    expect(outcomes).not.toBeNull();
    expect(outcomes?.map(outcome => outcome.status)).toEqual(['rejected', 'rejected']);
    expect(fetchMock.mock.calls.filter(([input]) => String(input).endsWith('/auth/refresh'))).toHaveLength(1);

    setAccessToken(null);
  });

  it('announces session expiry when a protected request cannot refresh', async () => {
    const fetchMock = vi.fn(async () => makeResponse(401, { status: 'error', message: 'Session expired' }));
    const sessionEvents = new EventTarget();
    let expiryEvents = 0;
    sessionEvents.addEventListener('lexdraft:session-expired', () => { expiryEvents += 1; });
    vi.stubGlobal('window', sessionEvents);
    vi.stubGlobal('fetch', fetchMock);

    const { api, getAccessToken, setAccessToken } = await import('../../src/services/api');
    setAccessToken('expired-token');

    await expect(api.get('/protected-resource')).rejects.toMatchObject({ status: 401 });
    expect(expiryEvents).toBe(1);
    expect(getAccessToken()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    setAccessToken(null);
  });

  it('does not announce session expiry for a transient refresh server error', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
      String(input).endsWith('/auth/refresh')
        ? makeResponse(503, { status: 'error', message: 'Service unavailable' })
        : makeResponse(401, { status: 'error', message: 'Expired access token' }));
    const sessionEvents = new EventTarget();
    let expiryEvents = 0;
    sessionEvents.addEventListener('lexdraft:session-expired', () => { expiryEvents += 1; });
    vi.stubGlobal('window', sessionEvents);
    vi.stubGlobal('fetch', fetchMock);

    const { api, setAccessToken } = await import('../../src/services/api');
    setAccessToken('expired-token');

    await expect(api.get('/protected-resource')).rejects.toMatchObject({ status: 503 });
    expect(expiryEvents).toBe(0);
    setAccessToken(null);
  });

  it('does not attempt session refresh after an explicit logout request', async () => {
    let refreshCalls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith('/auth/refresh')) refreshCalls += 1;
      return makeResponse(401, { status: 'error', message: 'Already signed out' });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { api, setAccessToken } = await import('../../src/services/api');
    setAccessToken('current-token');

    await expect(api.post('/auth/logout')).rejects.toMatchObject({ status: 401 });
    expect(refreshCalls).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    setAccessToken(null);
  });

  it('reuses a newer access token when an older request returns 401 late', async () => {
    let releaseRequest: ((response: Response) => void) | undefined;
    let refreshCalls = 0;
    let retriedWith: string | null = null;
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        refreshCalls += 1;
        return Promise.resolve(makeResponse(200, { status: 'success', data: { accessToken: 'unneeded-token' } }));
      }
      const auth = new Headers(init?.headers).get('Authorization');
      if (auth === 'Bearer old-token') {
        return new Promise<Response>(resolve => { releaseRequest = resolve; });
      }
      retriedWith = auth;
      return Promise.resolve(makeResponse(200, { status: 'success', data: 'ok' }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const { api, setAccessToken } = await import('../../src/services/api');
    setAccessToken('old-token');
    const request = api.get('/late-401-resource');
    await waitFor(() => releaseRequest !== undefined);
    setAccessToken('new-token-from-another-refresh');
    releaseRequest!(makeResponse(401, { status: 'error', message: 'Stale token rejected' }));

    await expect(request).resolves.toEqual({ status: 'success', data: 'ok' });
    expect(refreshCalls).toBe(0);
    expect(retriedWith).toBe('Bearer new-token-from-another-refresh');
    setAccessToken(null);
  });

  it('does not refresh or retry again when the single retry also returns 401', async () => {
    let resourceCalls = 0;
    let refreshCalls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith('/auth/refresh')) {
        refreshCalls += 1;
        return makeResponse(200, { status: 'success', data: { accessToken: 'fresh-token' } });
      }
      resourceCalls += 1;
      return makeResponse(401, { status: 'error', message: 'Still unauthorized' });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { api, setAccessToken } = await import('../../src/services/api');
    setAccessToken('expired-token');

    await expect(api.get('/retry-once')).rejects.toMatchObject({ status: 401, message: 'Still unauthorized' });
    expect(resourceCalls).toBe(2);
    expect(refreshCalls).toBe(1);
    setAccessToken(null);
  });
});
