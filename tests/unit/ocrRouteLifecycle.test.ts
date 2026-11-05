import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';
import { request as httpRequest } from 'node:http';

const mocks = vi.hoisted(() => ({ extract: vi.fn(), context: vi.fn() }));
vi.mock('../../server/src/middlewares/authenticate', () => ({ authenticate: (req: any, _res: any, next: any) => { req.user = { userId: req.header('x-test-user') || 'synthetic', organizationId: 'synthetic', role: req.header('x-test-role') || 'BOSS' }; next(); } }));
vi.mock('../../server/src/middlewares/authorize', () => ({ authorize: () => (_req: any, _res: any, next: any) => next() }));
vi.mock('../../server/src/middlewares/rateLimiter', () => ({ clientRequestRateLimiter: (_req: any, _res: any, next: any) => next() }));
vi.mock('../../server/src/services/client-intake.service', () => ({ assertIntakeEnabled: () => {}, getPartnerPartyExtractionContext: mocks.context }));
vi.mock('../../server/src/services/client-intake-document-extraction.service', () => ({ extractClientIntakeDocument: mocks.extract }));
import routes from '../../server/src/routes/client-intake.routes';
const require = createRequire(import.meta.url);
const express = require('../../server/node_modules/express');
let server: any;
beforeEach(() => { vi.clearAllMocks(); mocks.context.mockResolvedValue({ fields: [], agreement: 'gift', partyTarget: {} }); });
afterEach(async () => {
  if (server) { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); server = undefined; }
});
const start = () => {
  const app = express(); app.use('/api', routes);
  app.use((error: any, _req: any, res: any, _next: any) => res.status(error.statusCode || 500).json({ status: 'error', message: error.message }));
  server = app.listen(0);
  return `http://127.0.0.1:${server.address().port}/api/partner/tpl_gift/document-extractions`;
};
const upload = () => { const form = new FormData(); form.append('file', new Blob(['synthetic content'], { type: 'text/plain' }), 'synthetic.txt'); return form; };
const headers = { 'x-intake-party-scope': 'donors', 'x-intake-party-instance': 'synthetic-row' };
const submit = (url: string) => fetch(url, { method: 'POST', body: upload(), headers: { ...headers, 'x-ocr-job-id': crypto.randomUUID() } });
const statusUrl = (url: string, jobId: string) => `${new URL(url).origin}/api/ocr-jobs/${encodeURIComponent(jobId)}`;
const cancelUrl = (url: string, jobId: string) => `${statusUrl(url, jobId)}/cancel`;

describe('existing OCR route lifecycle', () => {
  it('returns an accepted job, preserves the extraction result, and erases its in-memory upload buffer', async () => {
    let input: any;
    mocks.extract.mockImplementation(async value => { input = value; return { suggestions: [{ fieldId: 'name', value: 'Synthetic' }], message: 'Found one.' }; });
    const url = start();
    const response = await submit(url);
    expect(response.status).toBe(202);
    const accepted = await response.json() as any;
    expect(accepted).toMatchObject({ status: 'success', data: { state: expect.stringMatching(/queued|processing/) } });
    let status: any;
    await vi.waitFor(async () => {
      const result = await fetch(statusUrl(url, accepted.data.jobId));
      status = await result.json();
      expect(status.data.state).toBe('completed');
    });
    expect(status).toMatchObject({ status: 'success', data: { result: { suggestions: [{ fieldId: 'name', value: 'Synthetic' }], message: 'Found one.' } } });
    expect(input.signal.aborted).toBe(false);
    expect(input.buffer.every((byte: number) => byte === 0)).toBe(true);
  });
  it('cancels an accepted in-memory job and erases its upload buffer after processing exits', async () => {
    let input: any;
    let started!: () => void;
    const processing = new Promise<void>(resolve => { started = resolve; });
    mocks.extract.mockImplementation(value => {
      input = value; started();
      return new Promise((_resolve, reject) => value.signal.addEventListener('abort', () => reject(value.signal.reason), { once: true }));
    });
    const url = start();
    const response = await submit(url);
    const accepted = await response.json() as any;
    await processing;
    const cancelled = await fetch(cancelUrl(url, accepted.data.jobId), { method: 'POST' });
    expect((await cancelled.json() as any).data.state).toBe('processing');
    await vi.waitFor(() => expect(input.signal.aborted).toBe(true));
    await vi.waitFor(() => expect(input.buffer.every((byte: number) => byte === 0)).toBe(true));
    await vi.waitFor(async () => expect((await (await fetch(statusUrl(url, accepted.data.jobId))).json() as any).data.state).toBe('cancelled'));
  });

  it('does not expose a job status to another user or role', async () => {
    mocks.extract.mockResolvedValue({ suggestions: [] });
    const url = start();
    const jobId = crypto.randomUUID();
    const response = await fetch(url, { method: 'POST', body: upload(), headers: { ...headers, 'x-ocr-job-id': jobId } });
    expect(response.status).toBe(202);
    const forbidden = await fetch(statusUrl(url, jobId), { headers: { 'x-test-user': 'another-user' } });
    expect(forbidden.status).toBe(404);
    const wrongRole = await fetch(statusUrl(url, jobId), { headers: { 'x-test-role': 'CLIENT' } });
    expect(wrongRole.status).toBe(404);
  });

  it('bounds queued plus processing jobs to two and rejects excess multipart before buffering', async () => {
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    mocks.extract.mockImplementation(async () => { await held; return { suggestions: [], matchedCount: 0 }; });
    const url = start();
    const first = await submit(url);
    const second = await submit(url);
    expect(first.status).toBe(202);
    expect(second.status).toBe(202);
    await vi.waitFor(() => expect(mocks.extract).toHaveBeenCalledTimes(1));

    const rejected = await submit(url);
    expect(rejected.status).toBe(503);
    expect(rejected.headers.get('retry-after')).toBe('2');
    expect(mocks.extract).toHaveBeenCalledTimes(1);

    release();
    await vi.waitFor(() => expect(mocks.extract).toHaveBeenCalledTimes(2));
    await vi.waitFor(async () => {
      const firstId = (await first.json() as any).data.jobId;
      const secondId = (await second.json() as any).data.jobId;
      expect((await (await fetch(statusUrl(url, firstId))).json() as any).data.state).toBe('completed');
      expect((await (await fetch(statusUrl(url, secondId))).json() as any).data.state).toBe('completed');
    });
    expect((await submit(url)).status).toBe(202);
  });

  it('rejects a declared oversized multipart request before accepting its body', async () => {
    const url = new URL(start());
    const response = new Promise<{ status: number; body: string }>((resolve, reject) => {
      const req = httpRequest({ hostname: url.hostname, port: Number(url.port), path: url.pathname, method: 'POST', headers: {
        ...headers, 'x-ocr-job-id': crypto.randomUUID(), 'content-type': 'multipart/form-data; boundary=phase2-test', 'content-length': String(13 * 1024 * 1024),
      } }, res => {
        let body = '';
        res.setEncoding('utf8'); res.on('data', chunk => { body += chunk; });
        res.on('end', () => resolve({ status: res.statusCode || 0, body }));
      });
      req.on('error', reject);
      req.flushHeaders();
    });
    await expect(response).resolves.toMatchObject({ status: 413 });
    expect(mocks.extract).not.toHaveBeenCalled();
  });
});
