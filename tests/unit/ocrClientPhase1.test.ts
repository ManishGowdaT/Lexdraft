import { afterEach, describe, expect, it, vi } from 'vitest';
import { OCRClientService } from '../../server/src/services/pdf-extraction/ocrClient.service';

describe('Phase 1 OCR client contract', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('passes through service-approved runs without applying a second confidence threshold', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      page: 1,
      manualMappingRequired: false,
      runs: [{ text: 'low but service-approved', bbox: [10, 20, 80, 12], confidence: 0.51 }]
    }), { status: 200, headers: { 'content-type': 'application/json' } })));
    const result = await new OCRClientService({ baseUrl: 'http://ocr.test' }).performOCR(1, Buffer.from('png'));
    expect(result.manualMappingRequired).toBe(false);
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0].confidence).toBe(0.51);
  });

  it('sends the service credential only as a server-to-server header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ page: 1, manualMappingRequired: true, runs: [] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await new OCRClientService({ baseUrl: 'http://ocr.test', authToken: 'a'.repeat(48) })
      .performOCR(1, Buffer.from('png'));
    expect(result.manualMappingRequired).toBe(true);
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(request.headers).get('x-lexdraft-ocr-token')).toBe('a'.repeat(48));
    expect(fetchMock.mock.calls[0][0]).toBe('http://ocr.test/ocr');
  });

  it.each([
    ['image/jpeg', 'page-1.jpg'],
    ['image/webp', 'page-1.webp'],
    ['image/png', 'page-1.png'],
  ] as const)('preserves the source image bytes and content type for %s', async (contentType, filename) => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ page: 1, manualMappingRequired: true, runs: [] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const bytes = Buffer.from([0x01, 0x02, 0x03, 0x04]);
    await new OCRClientService({ baseUrl: 'http://ocr.test' }).performOCR(1, bytes, 1, undefined, undefined, contentType);
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    const form = request.body as FormData;
    const file = form.get('file') as File;
    expect(file.type).toBe(contentType);
    expect(file.name).toBe(filename);
    expect([...new Uint8Array(await file.arrayBuffer())]).toEqual([...bytes]);
  });

  it('fails safely when the OCR service requires manual mapping', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      page: 1, manualMappingRequired: true, runs: []
    }), { status: 200 })));
    const result = await new OCRClientService({ baseUrl: 'http://ocr.test' }).performOCR(1, Buffer.from('png'));
    expect(result).toEqual({ candidates: [], manualMappingRequired: true });
  });

  it('fails safely on timeout or service errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('connection refused')));
    const result = await new OCRClientService({ baseUrl: 'http://ocr.test', timeoutMs: 10 }).performOCR(1, Buffer.from('png'));
    expect(result.manualMappingRequired).toBe(true);
    expect(result.candidates).toHaveLength(0);
  });

  it('requires a loaded OCR model rather than accepting an unrelated HTTP service as healthy', async () => {
    const client = new OCRClientService({ baseUrl: 'http://ocr.test' });
    for (const payload of [{ status: 'ok' }, { status: 'ok', primary: 'rapidocr', loaded: false }, { title: 'Another application' }]) {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(payload), { status: 200 })));
      expect(await client.checkHealth()).toBe(false);
    }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: 'ok', primary: 'rapidocr', loaded: true }), { status: 200 })));
    expect(await client.checkHealth()).toBe(true);
  });

  it('converts OCR image coordinates back to PDF page coordinates', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      page: 1,
      manualMappingRequired: false,
      runs: [{ text: 'scaled', bbox: [20, 40, 100, 16], confidence: 0.99 }]
    }), { status: 200 }))); 
    const result = await new OCRClientService({ baseUrl: 'http://ocr.test' }).performOCR(1, Buffer.from('png'), 2);
    expect(result.candidates[0].bbox).toEqual({ x: 10, y: 20, width: 50, height: 8 });
  });

  it('rejects malformed provider coordinates, confidence, page identity, and oversized responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ page: 2, runs: [{ text: 'PII', bbox: [0, 0, 1, 1], confidence: 1 }] }), { status: 200 })));
    const wrongPage = await new OCRClientService({ baseUrl: 'http://ocr.test' }).performOCR(1, Buffer.from('png'));
    expect(wrongPage).toEqual({ candidates: [], manualMappingRequired: true, failure: 'invalid_response' });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ page: 1, runs: [{ text: 'PII', bbox: [0, 0, Number.NaN, 1], confidence: 2 }] }), { status: 200 })));
    const malformed = await new OCRClientService({ baseUrl: 'http://ocr.test' }).performOCR(1, Buffer.from('png'));
    expect(malformed).toEqual({ candidates: [], manualMappingRequired: true, failure: 'invalid_response' });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ page: 1, runs: [], padding: 'x'.repeat(2 * 1024 * 1024) }), { status: 200 })));
    const oversized = await new OCRClientService({ baseUrl: 'http://ocr.test' }).performOCR(1, Buffer.from('png'));
    expect(oversized).toEqual({ candidates: [], manualMappingRequired: true, failure: 'invalid_response' });
  });
});
