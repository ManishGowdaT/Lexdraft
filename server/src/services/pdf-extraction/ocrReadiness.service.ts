import { createOcrControl, OCRProcessingError } from '../document-autofill/ocrProcessingControl';
import { OCR_READINESS_TIMEOUT_MS } from '../../../../shared/ocrRequestPolicy';
import { ocrClient } from './ocrClient.service';
import { logger } from '../../middlewares/errorHandler';

/** One bounded wake-up per API process; no credentials or documents are sent. */
export class OCRReadinessService {
  private pending?: Promise<boolean>;
  private readyUntil = 0;
  private retryAfter = 0;

  constructor(private readonly check = (timeout: number, signal?: AbortSignal) => ocrClient.checkHealth(timeout, signal)) {}

  warmUp(): Promise<boolean> {
    if (this.pending) return this.pending;
    if (Date.now() < this.readyUntil) return Promise.resolve(true);
    if (Date.now() < this.retryAfter) return Promise.resolve(false);
    this.pending = this.run().catch(() => false).then(ready => {
      this.readyUntil = ready ? Date.now() + 30_000 : 0;
      this.retryAfter = ready ? 0 : Date.now() + 10_000;
      this.pending = undefined;
      if (!ready) logger.warn('OCR warm-up failed. Check OCR_SERVICE_URL and the OCR service status.');
      return ready;
    });
    return this.pending;
  }

  async waitUntilReady(maxWaitMs = OCR_READINESS_TIMEOUT_MS, signal?: AbortSignal): Promise<boolean> {
    const control = createOcrControl(maxWaitMs, signal);
    let onAbort: () => void = () => {};
    const interrupted = new Promise<boolean>((resolve, reject) => {
      onAbort = () => {
        try { control.check(); }
        catch (error) {
          if (error instanceof OCRProcessingError && error.code === 'timeout') resolve(false);
          else reject(error);
        }
      };
      control.signal.addEventListener('abort', onAbort, { once: true });
      if (control.signal.aborted) onAbort();
    });
    const wait = async () => {
      control.check();
      if (!this.pending) {
        if (await this.check(Math.min(5_000, control.remainingMs()), control.signal).catch(() => false)) {
          control.check();
          return true;
        }
        control.check();
        this.readyUntil = 0;
      }
      return this.warmUp();
    };
    try { return await Promise.race([wait(), interrupted]); }
    finally {
      control.signal.removeEventListener('abort', onAbort);
      control.dispose();
    }
  }

  private async run(): Promise<boolean> {
    const deadline = Date.now() + 90_000;
    for (let attempt = 0; attempt < 3; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      if (await this.check(Math.min(70_000, remaining))) return true;
      if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 2_000));
    }
    return false;
  }
}

export const ocrReadiness = new OCRReadinessService();
