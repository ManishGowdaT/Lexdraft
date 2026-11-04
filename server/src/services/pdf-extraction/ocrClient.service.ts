import { OCRDetectedRun, OCRPageResponse, ExtractedCandidate } from './types';

export class OCRClientService {
  constructor(
    private readonly config: {
      baseUrl?: string;
      authToken?: string;
      timeoutMs?: number;
    } = {}
  ) {}

  async performOCR(page: number, image: Buffer, imageScale = 1, requestTimeoutMs?: number): Promise<{ candidates: ExtractedCandidate[]; manualMappingRequired: boolean }> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), requestTimeoutMs ?? this.config.timeoutMs ?? 30_000);
    try {
      const form = new FormData();
      form.append('page', String(page));
      // Node 20's Buffer may be backed by SharedArrayBuffer, which is not a
      // valid DOM BlobPart in the TypeScript definitions. Copy into a regular
      // Uint8Array before constructing the multipart Blob.
      const imageBytes = new Uint8Array(image.byteLength);
      imageBytes.set(image);
      form.append('file', new Blob([imageBytes], { type: 'image/png' }), `page-${page}.png`);
      const authToken = this.authToken();
      const response = await fetch(`${this.baseUrl()}/ocr`, {
        method: 'POST',
        body: form,
        headers: authToken ? { 'X-LexDraft-OCR-Token': authToken } : undefined,
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`OCR service returned HTTP ${response.status}`);
      const payload = await readBoundedJson(response, 2 * 1024 * 1024) as OCRPageResponse;
      // Confidence policy belongs to the OCR service. The Node client is a
      // transport boundary and must not introduce a second drifting threshold.
      if (payload.page !== page || payload.manualMappingRequired || !Array.isArray(payload.runs) || !payload.runs.length
        || payload.runs.length > 500 || payload.runs.some(run => !validRun(run))) {
        return { candidates: [], manualMappingRequired: true };
      }
      return {
        candidates: payload.runs.map((run, index) => this.toCandidate(page, run, index, imageScale)),
        manualMappingRequired: false,
      };
    } catch {
      return { candidates: [], manualMappingRequired: true };
    } finally {
      clearTimeout(timeout);
    }
  }

  async checkHealth(timeoutMs?: number): Promise<boolean> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs ?? this.config.timeoutMs ?? 5_000);
    try {
      const response = await fetch(`${this.baseUrl()}/health`, { signal: controller.signal });
      if (!response.ok) return false;
      const payload = await readBoundedJson(response, 8 * 1024) as { status?: unknown; primary?: unknown; loaded?: unknown };
      return payload.status === 'ok' && payload.loaded === true && (payload.primary === 'rapidocr' || payload.primary === 'paddleocr');
    } catch {
      return false;
    } finally {
      clearTimeout(timeout);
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

async function readBoundedJson(response: Response, maxBytes: number): Promise<unknown> {
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) throw new Error('OCR response exceeds the safe processing limit.');
  if (!response.body) throw new Error('OCR response is empty.');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); throw new Error('OCR response exceeds the safe processing limit.'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes));
}

export const ocrClient = new OCRClientService();
