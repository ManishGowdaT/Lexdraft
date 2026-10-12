import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Server } from 'node:http';

const publicReviewMarker = (_req: any, res: any) => res.status(200).send('token-review-route');
const publicSigningMarker = (_req: any, res: any) => res.status(200).send('token-signing-route');
vi.mock('../../server/src/controllers/client-approval.controller', async importOriginal => ({
  ...await importOriginal<typeof import('../../server/src/controllers/client-approval.controller')>(),
  getReviewPage: publicReviewMarker
}));
vi.mock('../../server/src/controllers/signature.controller', async importOriginal => ({
  ...await importOriginal<typeof import('../../server/src/controllers/signature.controller')>(),
  getSigningPage: publicSigningMarker
}));

describe('Public token route ordering', () => {
  let server: Server; let baseUrl: string;
  beforeAll(async () => {
    const { default: app } = await import('../../server/src/app');
    server = app.listen(0); await new Promise<void>(resolve => server.once('listening', resolve));
    const address = server.address(); if (!address || typeof address === 'string') throw new Error('Test server did not bind.');
    baseUrl = `http://127.0.0.1:${address.port}`;
  });
  afterAll(async () => { server?.closeAllConnections(); await new Promise<void>(resolve => server?.close(() => resolve())); });
  it('routes token review before the broad staff-only Clients/Matters router', async () => {
    const response = await fetch(`${baseUrl}/api/client-actions/review/test-token`);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('token-review-route');
  });
  it('routes email signer links before the broad staff-only Clients/Matters router', async () => {
    const response = await fetch(`${baseUrl}/api/signatures/signer/test-token`);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('token-signing-route');
  });
});
