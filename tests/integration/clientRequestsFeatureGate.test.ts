import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Server } from 'node:http';
// Disabled-route coverage must never reach a real database, even if local env is configured.
vi.mock('../../server/src/lib/prisma', () => ({ prisma: {} }));

describe('Phase 4 request API feature gate', () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    vi.stubEnv('CLIENT_REQUESTS_ENABLED', 'false');
    const { default: app } = await import('../../server/src/app');
    server = app.listen(0);
    await new Promise<void>(resolve => server.once('listening', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
    baseUrl = `http://127.0.0.1:${address.port}`;
  }, 60_000);

  afterAll(async () => {
    if (server) await new Promise<void>(resolve => { server.closeAllConnections(); server.close(() => resolve()); });
    vi.unstubAllEnvs();
  });

  it('keeps new catalogue and request endpoints closed until explicitly enabled', async () => {
    const catalogue = await fetch(`${baseUrl}/api/client-services`);
    expect(catalogue.status).toBe(503);
    expect((await catalogue.json()).message).toMatch(/temporarily unavailable/i);

    const submission = await fetch(`${baseUrl}/api/public/client-requests`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}'
    });
    expect(submission.status).toBe(503);

    const inbox = await fetch(`${baseUrl}/api/partner/client-requests`);
    expect(inbox.status).toBe(503);
  });

  it('does not intercept existing auth or health routes while the feature is off', async () => {
    const health = await fetch(`${baseUrl}/api/status`);
    expect(health.status).toBe(200);

    const auth = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}'
    });
    expect(auth.status).toBe(400);
  });
});
