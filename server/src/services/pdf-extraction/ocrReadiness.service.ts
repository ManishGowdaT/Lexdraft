import { ocrClient } from './ocrClient.service';

/** One bounded wake-up per API process; no credentials or documents are sent. */
export class OCRReadinessService {
  private pending?: Promise<boolean>;
  private readyUntil = 0;
  private retryAfter = 0;

  constructor(private readonly check = (timeout: number) => ocrClient.checkHealth(timeout)) {}

  warmUp(): Promise<boolean> {
    if (this.pending) return this.pending;
    if (Date.now() < this.readyUntil) return Promise.resolve(true);
    if (Date.now() < this.retryAfter) return Promise.resolve(false);
    this.pending = this.run().catch(() => false).then(ready => {
      this.readyUntil = ready ? Date.now() + 30_000 : 0;
      this.retryAfter = ready ? 0 : Date.now() + 10_000;
      this.pending = undefined;
      return ready;
    });
    return this.pending;
  }

  async waitUntilReady(maxWaitMs = 20_000): Promise<boolean> {
    const started = Date.now();
    if (!this.pending) {
      if (await this.check(Math.min(5_000, maxWaitMs)).catch(() => false)) return true;
      this.readyUntil = 0;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        this.warmUp(),
        new Promise<boolean>(resolve => { timer = setTimeout(() => resolve(false), Math.max(0, maxWaitMs - (Date.now() - started))); }),
      ]);
    } finally { if (timer) clearTimeout(timer); }
  }

  private async run(): Promise<boolean> {
    const deadline = Date.now() + 90_000;
    for (let attempt = 0; attempt < 3; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      if (await this.check(Math.min(30_000, remaining))) return true;
      if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 2_000));
    }
    return false;
  }
}

export const ocrReadiness = new OCRReadinessService();
