import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isOcrExtractionPath, OCR_BROWSER_TIMEOUT_MS, OCR_SERVER_TIMEOUT_MS, OCR_EXTRACTION_TIMEOUT_MS } from '../../shared/ocrRequestPolicy';

beforeEach(() => { vi.resetModules(); vi.stubEnv('VITE_API_URL', 'http://api.test/api'); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); vi.useRealTimers(); });

describe('OCR-only browser request deadline', () => {
  it.each(['/partner/tpl_gift/document-extractions', '/lawyer/tpl_release/document-extractions', '/client/intake-drafts/draft-id/document-extractions', '/client/requests/request-id/intake-document-extractions'])('uses the OCR budget for %s', async path => {
    const timers = vi.spyOn(globalThis, 'setTimeout');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: 'success', data: { suggestions: [] } }), { headers: { 'content-type': 'application/json' } })));
    const { api } = await import('../../src/services/api');
    await api.post(path, new FormData());
    expect(timers.mock.calls.some(call => call[1] === OCR_BROWSER_TIMEOUT_MS)).toBe(true);
  });
  it('keeps ordinary API requests at 60 seconds and uses ordered server budgets', async () => {
    expect(OCR_EXTRACTION_TIMEOUT_MS).toBeLessThan(OCR_SERVER_TIMEOUT_MS);
    expect(OCR_SERVER_TIMEOUT_MS).toBeLessThan(OCR_BROWSER_TIMEOUT_MS);
    expect(isOcrExtractionPath('/auth/login')).toBe(false);
    expect(isOcrExtractionPath('/partner/id/document-extractions/unrelated')).toBe(false);
    const timers = vi.spyOn(globalThis, 'setTimeout');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { headers: { 'content-type': 'application/json' } })));
    const { api } = await import('../../src/services/api');
    await api.get('/documents');
    expect(timers.mock.calls.some(call => call[1] === 60000)).toBe(true);
    expect(timers.mock.calls.some(call => call[1] === OCR_BROWSER_TIMEOUT_MS)).toBe(false);
  });
  it('keeps the OCR deadline active while reading the response body', async () => {
    const { api } = await import('../../src/services/api');
    vi.useFakeTimers();
    let signal!: AbortSignal;
    vi.stubGlobal('fetch', vi.fn(async (_url: string, options: RequestInit) => {
      signal = options.signal!;
      return new Response(new ReadableStream({ start(controller) {
        signal.addEventListener('abort', () => controller.error(new DOMException('Aborted', 'AbortError')), { once: true });
      } }), { headers: { 'content-type': 'application/json' } });
    }));
    const request = api.post('/partner/template/document-extractions', new FormData()).catch(error => error);
    await vi.advanceTimersByTimeAsync(60000);
    expect(signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(OCR_BROWSER_TIMEOUT_MS - 60000);
    expect(await request).toMatchObject({ status: 408 });
    expect(signal.aborted).toBe(true);
  });
});
