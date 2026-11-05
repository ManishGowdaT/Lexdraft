import { afterEach, describe, expect, it, vi } from 'vitest';
import { ocrTraceId, recordOcrInput, startOcrStage, timeOcrStage, withOcrTrace } from '../../server/src/services/document-autofill/ocrTelemetry';
import { OCRClientService } from '../../server/src/services/pdf-extraction/ocrClient.service';

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe('private OCR performance instrumentation', () => {
  it('is silent by default', async () => {
    vi.stubEnv('OCR_TELEMETRY_ENABLED', 'false');
    const output = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    expect(await withOcrTrace(() => timeOcrStage('mapping', async () => 'answer'))).toBe('answer');
    expect(ocrTraceId()).toBeUndefined();
    expect(output).not.toHaveBeenCalled();
  });
  it('isolates concurrent traces and emits only fixed operational fields', async () => {
    vi.stubEnv('OCR_TELEMETRY_ENABLED', 'true');
    const logs: string[] = [];
    vi.spyOn(process.stdout, 'write').mockImplementation(((chunk: string) => { logs.push(String(chunk)); return true; }) as any);
    const ids = await Promise.all([1, 2].map(() => withOcrTrace(async () => {
      const id = ocrTraceId();
      await timeOcrStage('mapping', async () => { await Promise.resolve(); return { password: 'private-secret', text: 'confidential-answer' }; });
      expect(ocrTraceId()).toBe(id);
      return id;
    })));
    expect(new Set(ids).size).toBe(2);
    expect(logs).toHaveLength(2);
    expect(logs.join('')).not.toMatch(/private-secret|confidential-answer|password/);
    for (const line of logs) expect(JSON.parse(line)).toMatchObject({ event: 'ocr_performance', stage: 'mapping', outcome: 'success' });
  });
  it('preserves thrown errors and logs no error details', async () => {
    vi.stubEnv('OCR_TELEMETRY_ENABLED', 'true');
    const logs: string[] = [];
    vi.spyOn(process.stdout, 'write').mockImplementation(((chunk: string) => { logs.push(String(chunk)); return true; }) as any);
    const error = new Error('sensitive-token-and-document');
    await expect(timeOcrStage('extraction', async () => { throw error; })).rejects.toBe(error);
    expect(logs.join('')).not.toContain(error.message);
    expect(JSON.parse(logs[0]).outcome).toBe('error');
    const end = startOcrStage('request'); end(503); end(503);
    expect(logs).toHaveLength(2);
  });
  it('does not log untrusted metadata or break processing when its sink fails', async () => {
    vi.stubEnv('OCR_TELEMETRY_ENABLED', 'true');
    const logs: string[] = [];
    const output = vi.spyOn(process.stdout, 'write').mockImplementation(((chunk: string) => { logs.push(String(chunk)); return true; }) as any);
    recordOcrInput(100, 'private-file-and-token');
    expect(JSON.parse(logs[0])).toMatchObject({ format: 'unsupported', sizeBucket: 'small' });
    expect(logs.join('')).not.toContain('private-file-and-token');
    output.mockImplementation(() => { throw new Error('sink unavailable'); });
    expect(await timeOcrStage('mapping', async () => 42)).toBe(42);
  });
  it('sends correlation separately from authentication without logging either payload or secret', async () => {
    vi.stubEnv('OCR_TELEMETRY_ENABLED', 'true');
    const logs: string[] = [];
    vi.spyOn(process.stdout, 'write').mockImplementation(((chunk: string) => { logs.push(String(chunk)); return true; }) as any);
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ page: 1, runs: [], manualMappingRequired: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    let id: string | undefined;
    await withOcrTrace(async () => {
      id = ocrTraceId();
      await new OCRClientService({ baseUrl: 'http://127.0.0.1:12345', authToken: 'private-service-token' }).performOCR(1, Buffer.from('private-document'));
    });
    const headers = new Headers(fetch.mock.calls[0][1].headers);
    expect(headers.get('X-LexDraft-OCR-Trace')).toBe(id);
    expect(headers.get('X-LexDraft-OCR-Token')).toBe('private-service-token');
    expect(logs.join('')).not.toMatch(/private-service-token|private-document/);
  });
});
