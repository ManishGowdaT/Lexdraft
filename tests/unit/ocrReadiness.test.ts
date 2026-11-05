import { afterEach, describe, expect, it, vi } from 'vitest';
import { OCRReadinessService } from '../../server/src/services/pdf-extraction/ocrReadiness.service';

afterEach(() => vi.useRealTimers());

describe('OCR wake-up coordination', () => {
  it('shares a pending wake-up and briefly caches readiness', async () => {
    let finish!: (ready: boolean) => void;
    const check = vi.fn(() => new Promise<boolean>(resolve => { finish = resolve; }));
    const service = new OCRReadinessService(check);
    const first = service.warmUp();
    expect(service.warmUp()).toBe(first);
    finish(true);
    expect(await first).toBe(true);
    expect(await service.warmUp()).toBe(true);
    expect(check).toHaveBeenCalledTimes(1);
  });

  it('bounds upload waiting without cancelling the shared wake-up', async () => {
    vi.useFakeTimers();
    let finish!: (ready: boolean) => void;
    const service = new OCRReadinessService(() => new Promise(resolve => { finish = resolve; }));
    service.warmUp();
    const waiting = service.waitUntilReady(100);
    await vi.advanceTimersByTimeAsync(100);
    expect(await waiting).toBe(false);
    finish(true);
    expect(await service.warmUp()).toBe(true);
  });

  it('limits retries and cools down unavailable services', async () => {
    vi.useFakeTimers();
    const check = vi.fn().mockResolvedValue(false);
    const service = new OCRReadinessService(check);
    const ready = service.warmUp();
    await vi.advanceTimersByTimeAsync(4_000);
    expect(await ready).toBe(false);
    expect(await service.warmUp()).toBe(false);
    expect(check).toHaveBeenCalledTimes(3);
  });

  it('contains health-check errors', async () => {
    const service = new OCRReadinessService(async () => { throw new Error('offline'); });
    expect(await service.warmUp()).toBe(false);
  });
});
