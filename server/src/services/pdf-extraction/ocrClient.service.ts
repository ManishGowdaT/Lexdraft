import { ocrTraceId, startOcrStage } from '../document-autofill/ocrTelemetry';
import { OCRDetectedRun, OCRPageResponse, ExtractedCandidate } from './types';

export type OCRFailure = 'unavailable' | 'busy' | 'timeout' | 'authentication' | 'cancelled' | 'invalid_response' | 'resource_limit';
export interface OCRResult { candidates: ExtractedCandidate[]; manualMappingRequired: boolean; failure?: OCRFailure }

export class OCRClientService {
  constructor(
    private readonly config: {
      baseUrl?: string;
      authToken?: string;
      timeoutMs?: number;
    } = {}
  ) {}

  async performOCR(page: number, image: Buffer, imageScale = 1, requestTimeoutMs?: number, signal?: AbortSignal,
    imageContentType: 'image/png' | 'image/jpeg' | 'image/webp' = 'image/png'): Promise<OCRResult> {
    const endTelemetry = startOcrStage('ocr_transport');
    let telemetryStatus = 500;
    const controller = new AbortController();
    let timedOut = false;
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, requestTimeoutMs ?? this.config.timeoutMs ?? 30_000);
    try {
      if (signal?.aborted) return { candidates: [], manualMappingRequired: true, failure: 'cancelled' };
      const form = new FormData();
      form.append('page', String(page));
      // Node 20's Buffer may be backed by SharedArrayBuffer, which is not a
      // valid DOM BlobPart in the TypeScript definitions. Copy into a regular
      // Uint8Array before constructing the multipart Blob.
      const imageBytes = new Uint8Array(image.byteLength);
      imageBytes.set(image);
      const imageExtension = imageContentType === 'image/jpeg' ? 'jpg' : imageContentType === 'image/webp' ? 'webp' : 'png';
      form.append('file', new Blob([imageBytes], { type: imageContentType }), `page-${page}.${imageExtension}`);
      const authToken = this.authToken();
      const response = await fetch(`${this.baseUrl()}/ocr`, {
        method: 'POST',
        body: form,
        headers: { ...(authToken ? { 'X-LexDraft-OCR-Token': authToken } : {}), ...(ocrTraceId() ? { 'X-LexDraft-OCR-Trace': ocrTraceId()! } : {}) },
        signal: controller.signal,
      });
      telemetryStatus = response.status;
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        const failure: OCRFailure = response.status === 401 || response.status === 403 ? 'authentication'
          : response.status === 429 || response.status === 503 && response.headers.has('retry-after') ? 'busy'
          : response.status === 408 || response.status === 504 ? 'timeout'
          : response.status === 413 || response.status === 422 ? 'resource_limit' : 'unavailable';
        return { candidates: [], manualMappingRequired: true, failure };
      }
      const payload = await readBoundedJson(response, 2 * 1024 * 1024, controller.signal) as OCRPageResponse;
      // Confidence policy belongs to the OCR service. The Node client is a
      // transport boundary and must not introduce a second drifting threshold.
      if (payload.page !== page || !Array.isArray(payload.runs)
        || payload.runs.length > 500 || payload.runs.some(run => !validRun(run))) {
        return { candidates: [], manualMappingRequired: true, failure: 'invalid_response' };
      }
      if (payload.manualMappingRequired || !payload.runs.length) {
        return { candidates: [], manualMappingRequired: true };
      }
      return {
        candidates: payload.runs.map((run, index) => this.toCandidate(page, run, index, imageScale)),
        manualMappingRequired: false,
      };
    } catch {
      telemetryStatus = signal?.aborted ? 499 : timedOut ? 504 : telemetryStatus;
      return { candidates: [], manualMappingRequired: true, failure: signal?.aborted ? 'cancelled' : timedOut ? 'timeout' : telemetryStatus === 200 ? 'invalid_response' : 'unavailable' };
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
      endTelemetry(telemetryStatus);
    }
  }

  async checkHealth(timeoutMs?: number, signal?: AbortSignal): Promise<boolean> {
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(() => controller.abort(), timeoutMs ?? this.config.timeoutMs ?? 5_000);
    try {
      if (signal?.aborted) return false;
      const response = await fetch(`${this.baseUrl()}/health`, { signal: controller.signal });
      if (!response.ok) return false;
      const payload = await readBoundedJson(response, 8 * 1024, controller.signal) as { status?: unknown; primary?: unknown; loaded?: unknown };
      return payload.status === 'ok' && payload.loaded === true && (payload.primary === 'rapidocr' || payload.primary === 'paddleocr');
    } catch {
      return false;
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
    }
  }

  private baseUrl(): string {
    return (this.config.baseUrl || process.env.OCR_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
  }

  private authToken(): string | undefined {
    return this.config.authToken || process.env.OCR_SERVICE_TOKEN || undefined;
  }

  private toCandidate(page: number, run: OCRDetectedRun, index: number, imageScale: number): ExtractedCandidate {
    const [x, y, width, height] = run.bbox;
    const scale = Number.isFinite(imageScale) && imageScale > 0 ? imageScale : 1;
    return {
      candidateId: `cand_p${page}_ocr_${index}`,
      text: run.text.trim(),
      page,
      bbox: { x: x / scale, y: y / scale, width: width / scale, height: height / scale },
      confidence: run.confidence,
      signalType: 'ocr',
      surroundingContext: run.text.trim(),
    };
  }
}

function validRun(value: unknown): value is OCRDetectedRun {
  if (!value || typeof value !== 'object') return false;
  const run = value as Partial<OCRDetectedRun>;
  return typeof run.text === 'string' && run.text.trim().length > 0 && run.text.length <= 2_000
    && Array.isArray(run.bbox) && run.bbox.length === 4 && run.bbox.every(part => typeof part === 'number' && Number.isFinite(part) && Math.abs(part) <= 100_000)
    && (run.bbox[2] as number) >= 0 && (run.bbox[3] as number) >= 0
    && typeof run.confidence === 'number' && Number.isFinite(run.confidence) && run.confidence >= 0 && run.confidence <= 1;
}

async function readBoundedJson(response: Response, maxBytes: number, signal?: AbortSignal): Promise<unknown> {
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) throw new Error('OCR response exceeds the safe processing limit.');
  if (!response.body) throw new Error('OCR response is empty.');
  const reader = response.body.getReader();
  const abort = () => { void reader.cancel().catch(() => {}); };
  signal?.addEventListener('abort', abort, { once: true });
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      if (signal?.aborted) throw new Error('OCR request aborted');
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); throw new Error('OCR response exceeds the safe processing limit.'); }
      chunks.push(value);
    }
  } finally { signal?.removeEventListener('abort', abort); reader.releaseLock(); }
  if (signal?.aborted) throw new Error('OCR request aborted');
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes));
}

export const ocrClient = new OCRClientService();
