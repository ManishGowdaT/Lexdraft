import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Server } from 'node:http';

describe('Phase 5 Client document portal guard', () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    vi.stubEnv('CLIENT_DOCUMENTS_ENABLED', 'false');
    const { default: app } = await import('../../server/src/app');
    server = app.listen(0);
    await new Promise<void>(resolve => server.once('listening', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
    baseUrl = `http://127.0.0.1:${address.port}`;
  }, 30000);

  afterAll(async () => {
    await new Promise<void>(resolve => server?.close(() => resolve()));
    vi.unstubAllEnvs();
  }, 30000);

  it('fails closed for portal reads, decisions, and Partner release revocation until enabled', async () => {
    for (const [path, method] of [
      ['/api/client/matters', 'GET'],
      ['/api/client/documents/fake-release', 'GET'],
      ['/api/client/documents/fake-release/decision', 'POST'],
      ['/api/partner/client-document-releases/fake-release/revoke', 'POST'],
      ['/api/partner/client-access-options', 'GET'],
      ['/api/partner/client-matter-access', 'POST'],
      ['/api/partner/client-matter-access/fake-client/fake-matter', 'DELETE']
    ] as const) {
      const response = await fetch(`${baseUrl}${path}`, { method });
      expect(response.status, `${method} ${path}`).toBe(503);
    }
  });

  it('leaves existing health checks available', async () => {
    const response = await fetch(`${baseUrl}/api/status`);
    expect(response.status).toBe(200);
  });
});
