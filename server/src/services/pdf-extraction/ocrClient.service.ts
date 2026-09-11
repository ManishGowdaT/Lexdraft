import { OCRDetectedRun, OCRPageResponse, ExtractedCandidate } from './types';

export class OCRClientService {
  constructor(
    private readonly config: {
      baseUrl?: string;
      timeoutMs?: number;
    } = {}
  ) {}

  async performOCR(page: number, image: Buffer, imageScale = 1): Promise<{ candidates: ExtractedCandidate[]; manualMappingRequired: boolean }> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs ?? 30_000);
    try {
      const form = new FormData();
      form.append('page', String(page));
      // Node 20's Buffer may be backed by SharedArrayBuffer, which is not a
      // valid DOM BlobPart in the TypeScript definitions. Copy into a regular
      // Uint8Array before constructing the multipart Blob.
      const imageBytes = new Uint8Array(image.byteLength);
      imageBytes.set(image);
      form.append('file', new Blob([imageBytes], { type: 'image/png' }), `page-${page}.png`);
      const response = await fetch(`${this.baseUrl()}/ocr`, {
        method: 'POST',
        body: form,
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`OCR service returned HTTP ${response.status}`);
      const payload = await response.json() as OCRPageResponse;
      // Confidence policy belongs to the OCR service. The Node client is a
      // transport boundary and must not introduce a second drifting threshold.
      if (payload.manualMappingRequired || !payload.runs?.length) {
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

  async checkHealth(): Promise<boolean> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs ?? 5_000);
    try {
      const response = await fetch(`${this.baseUrl()}/health`, { signal: controller.signal });
      return response.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timeout);
    }
  }

  private baseUrl(): string {
    return (this.config.baseUrl || process.env.OCR_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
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

export const ocrClient = new OCRClientService();
