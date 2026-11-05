import { PassThrough } from 'node:stream';
import { createRequire } from 'node:module';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSafeRequestLogger } from '../../server/src/middlewares/requestLogger';
import { errorHandler, logger } from '../../server/src/middlewares/errorHandler';
import { sanitizeLogText, sanitizeRequestUrl } from '../../server/src/utils/logSanitizer';

afterEach(() => vi.restoreAllMocks());
const require = createRequire(import.meta.url);
const express = require('../../server/node_modules/express');

describe('application log secret redaction', () => {
  it('redacts relative signing URLs embedded in error messages', () => {
    expect(sanitizeLogText('Failed GET /api/signatures/signer/private-signing-token/pdf'))
      .toBe('Failed GET /api/signatures/signer/[redacted]/pdf');
  });
  it('redacts raw JWTs even when an error omits a bearer label', () => {
    const jwt = `eyJ${'a'.repeat(24)}.${'b'.repeat(24)}.${'c'.repeat(24)}`;
    expect(sanitizeLogText(`provider failure: ${jwt}`)).not.toContain(jwt);
  });

  it.each([
    ['/api/auth/reset-password/validate/reset-token-value', '/api/auth/reset-password/validate/[redacted]'],
    ['/api/invitations/accept/invitation-token-value', '/api/invitations/accept/[redacted]'],
    ['/api/client-actions/review/review-token-value/pdf', '/api/client-actions/review/[redacted]/pdf'],
    ['/api/client-actions/delivery/status/status-token-value', '/api/client-actions/delivery/status/[redacted]'],
    ['/api/client-actions/approve/approval-token-value', '/api/client-actions/approve/[redacted]'],
    ['/api/partner/template-id/document-extractions?code=verification-code', '/api/partner/[redacted]/document-extractions?code=%5Bredacted%5D'],
  ])('redacts token route %s', (url, expected) => {
    expect(sanitizeRequestUrl(url)).toBe(expected);
  });

  it('redacts signing and sensitive query tokens in actual Morgan access logs', async () => {
    const output = new PassThrough();
    const chunks: Buffer[] = [];
    output.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
    const app = express();
    app.use(createSafeRequestLogger('test', output));
    app.get('/api/signatures/signer/:token', (_req, res) => res.status(500).end());
    const server = app.listen(0);
    try {
      const address = server.address();
      if (!address || typeof address === 'string') throw new Error('Test HTTP server did not bind');
      const bearer = 'sensitive-signing-token-value-123456789';
      await fetch(`http://127.0.0.1:${address.port}/api/signatures/signer/${bearer}?access_token=${bearer}`, {
        headers: { authorization: `Bearer ${bearer}`, referer: `https://example.test/sign/${bearer}` },
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
      const log = Buffer.concat(chunks).toString('utf8');
      expect(log).toContain('/api/signatures/signer/[redacted]?access_token=%5Bredacted%5D');
      expect(log).not.toContain(bearer);
      expect(log).not.toContain('authorization');
      expect(log).not.toContain('referer');
    } finally {
      await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
      output.end();
    }
  });

  it('redacts token values from error messages, stacks, and request paths before Winston receives them', () => {
    const spy = vi.spyOn(logger, 'error').mockImplementation((() => logger) as typeof logger.error);
    const secret = 'f'.repeat(64);
    const error = new Error(`failed https://example.test/api?reset_token=${secret}; Authorization: Bearer ${secret}`);
    error.stack = `Error: ${error.message}\n at /api/invitations/accept/${secret}`;
    const req = { originalUrl: `/api/invitations/accept/${secret}`, path: `/api/invitations/accept/${secret}`, method: 'POST' } as any;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;

    errorHandler(error, req, res, vi.fn());

    const logged = JSON.stringify(spy.mock.calls[0][0]);
    expect(logged).toContain('/api/invitations/accept/[redacted]');
    expect(logged).not.toContain(secret);
    expect(logged).not.toContain('Bearer ');
  });
});
