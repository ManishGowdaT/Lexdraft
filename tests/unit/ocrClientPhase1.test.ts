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

  it('converts OCR image coordinates back to PDF page coordinates', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      page: 1,
      manualMappingRequired: false,
      runs: [{ text: 'scaled', bbox: [20, 40, 100, 16], confidence: 0.99 }]
    }), { status: 200 }))); 
    const result = await new OCRClientService({ baseUrl: 'http://ocr.test' }).performOCR(1, Buffer.from('png'), 2);
    expect(result.candidates[0].bbox).toEqual({ x: 10, y: 20, width: 50, height: 8 });
  });
});
