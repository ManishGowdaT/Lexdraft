import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';
import { OCRClientService } from '../../server/src/services/pdf-extraction/ocrClient.service';
import { OCRReadinessService } from '../../server/src/services/pdf-extraction/ocrReadiness.service';
import { createOcrControl, OCRProcessingError } from '../../server/src/services/document-autofill/ocrProcessingControl';
import { extractDocumentSource } from '../../server/src/services/document-autofill/documentExtractionPipeline.service';

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const require = createRequire(import.meta.url);
const response = (status: number, headers = {}) => new Response(JSON.stringify({ detail: 'private-provider-message' }), { status, headers });

describe('OCR lifecycle error boundaries', () => {
  it.each([[401, {}, 502, 'authentication'], [503, { 'Retry-After': '2' }, 503, 'busy'], [504, {}, 504, 'timeout']])('preserves service failure classification through image extraction (%s)', async (status, headers, statusCode, code) => {
    const { createCanvas } = require('../../server/node_modules/@napi-rs/canvas');
    const canvas = createCanvas(10, 10);
    const buffer = canvas.toBuffer('image/png'); canvas.width = 0; canvas.height = 0;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => url.endsWith('/health')
      ? new Response(JSON.stringify({ status: 'ok', loaded: true, primary: 'rapidocr' }))
      : response(status as number, headers)));
    await expect(extractDocumentSource({ buffer, filename: 'synthetic.png', mimeType: 'image/png' })).rejects.toMatchObject({ statusCode, code });
  });
  it.each([
    [401, {}, 'authentication'], [403, {}, 'authentication'], [503, { 'Retry-After': '2' }, 'busy'],
    [429, {}, 'busy'], [503, {}, 'unavailable'], [504, {}, 'timeout'], [413, {}, 'resource_limit'],
  ])('classifies service HTTP %s without forwarding provider data', async (status, headers, failure) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(status as number, headers)));
    const result = await new OCRClientService({ baseUrl: 'http://ocr.test' }).performOCR(1, Buffer.from('image'));
    expect(result).toEqual({ candidates: [], manualMappingRequired: true, failure });
    expect(JSON.stringify(result)).not.toContain('private-provider-message');
  });

  it('does not send a pre-cancelled extraction to OCR', async () => {
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    const caller = new AbortController(); caller.abort();
    expect(await new OCRClientService().performOCR(1, Buffer.from('image'), 1, 100, caller.signal)).toMatchObject({ failure: 'cancelled' });
    expect(fetch).not.toHaveBeenCalled();
    await expect(extractDocumentSource({ buffer: Buffer.from('hello'), filename: 'synthetic.txt', mimeType: 'text/plain', signal: caller.signal })).rejects.toMatchObject({ code: 'cancelled', statusCode: 499 });
    expect((await extractDocumentSource({ buffer: Buffer.from('hello'), filename: 'synthetic.txt', mimeType: 'text/plain' })).text).toBe('hello');
  });

  it('bounds a stalled OCR response body, not just response headers', async () => {
    vi.useFakeTimers();
    let cancelled = false;
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(new ReadableStream({ cancel() { cancelled = true; } }), { status: 200 })));
    const result = new OCRClientService().performOCR(1, Buffer.from('image'), 1, 50);
    await vi.advanceTimersByTimeAsync(50);
    expect(await result).toMatchObject({ failure: 'timeout' });
    expect(cancelled).toBe(true);
  });

  it('preserves timeout reasons through nested controls and disposes timers', async () => {
    vi.useFakeTimers();
    const parent = createOcrControl(50);
    const child = createOcrControl(200, parent.signal);
    await vi.advanceTimersByTimeAsync(50);
    expect(() => child.check()).toThrow(OCRProcessingError);
    try { child.check(); } catch (error) { expect(error).toMatchObject({ code: 'timeout', statusCode: 504 }); }
    child.dispose(); parent.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('cancels one readiness waiter without cancelling another user or login warm-up', async () => {
    let finish!: (value: boolean) => void;
    const service = new OCRReadinessService(() => new Promise(resolve => { finish = resolve; }));
    const shared = service.warmUp();
    const caller = new AbortController();
    const first = service.waitUntilReady(1000, caller.signal);
    const assertion = expect(first).rejects.toMatchObject({ code: 'cancelled' });
    const second = service.waitUntilReady(1000);
    caller.abort(); await assertion;
    finish(true);
    expect(await shared).toBe(true);
    expect(await second).toBe(true);
  });
  it('bounds the initial readiness probe even when its implementation stalls', async () => {
    vi.useFakeTimers();
    const service = new OCRReadinessService(() => new Promise(() => {}));
    const result = service.waitUntilReady(50);
    await vi.advanceTimersByTimeAsync(50);
    expect(await result).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('aborts a caller-owned health probe without starting background retries', async () => {
    const check = vi.fn((_timeout: number, signal?: AbortSignal) => new Promise<boolean>(resolve => {
      signal!.addEventListener('abort', () => resolve(false), { once: true });
    }));
    const service = new OCRReadinessService(check);
    const caller = new AbortController();
    const result = service.waitUntilReady(1000, caller.signal);
    const assertion = expect(result).rejects.toMatchObject({ code: 'cancelled' });
    caller.abort(); await assertion;
    expect(check).toHaveBeenCalledTimes(1);
    expect(check.mock.calls[0][1]!.aborted).toBe(true);
  });

  it('does not start another PDF page after the caller cancels', async () => {
    const PDFDocument = require('../../server/node_modules/pdfkit');
    const buffer = await new Promise<Buffer>(resolve => {
      const d = new PDFDocument(); const chunks: Buffer[] = [];
      d.on('data', (c: Buffer) => chunks.push(c)); d.on('end', () => resolve(Buffer.concat(chunks)));
      d.addPage(); d.end();
    });
    const caller = new AbortController();
    let pages = 0;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('/health')) return new Response(JSON.stringify({ status: 'ok', loaded: true, primary: 'rapidocr' }));
      pages++; caller.abort();
      return new Response(JSON.stringify({ page: 1, runs: [{ text: 'synthetic', bbox: [1, 1, 10, 10], confidence: 1 }] }));
    }));
    await expect(extractDocumentSource({ buffer, filename: 'synthetic.pdf', mimeType: 'application/pdf', signal: caller.signal })).rejects.toMatchObject({ code: 'cancelled' });
    expect(pages).toBe(1);
  });
});
