import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { performance, monitorEventLoopDelay } from 'node:perf_hooks';

type Stage = 'request' | 'upload' | 'authorization' | 'extraction' | 'pdf_open' | 'pdf_text' | 'pdf_render' | 'image_validation' | 'image_decode' | 'image_encode' | 'docx_text' | 'readiness' | 'ocr_transport' | 'mapping';
const context = new AsyncLocalStorage<string>();
let histogram: ReturnType<typeof monitorEventLoopDelay> | undefined;
const activeStages = new Map<Stage, number>();
export const telemetryEnabled = () => process.env.OCR_TELEMETRY_ENABLED === 'true';
export const ocrTraceId = () => telemetryEnabled() ? context.getStore() : undefined;
export function recordOcrInput(bytes: number, extension: string): void {
  if (!telemetryEnabled()) return;
  const formats: Record<string, string> = { '.pdf': 'pdf', '.docx': 'docx', '.png': 'image', '.jpg': 'image', '.jpeg': 'image', '.webp': 'image', '.txt': 'text' };
  try {
    process.stdout.write(JSON.stringify({ event: 'ocr_input_shape', traceId: context.getStore(),
      format: formats[extension] ?? 'unsupported', sizeBucket: bytes <= 256 * 1024 ? 'small' : bytes <= 2 * 1024 * 1024 ? 'medium' : 'large',
    }) + '\n');
  } catch { /* Never affect extraction. */ }
}
export function recordOcrPages(pages: number): void {
  if (!telemetryEnabled() || !Number.isInteger(pages) || pages < 1 || pages > 20) return;
  try { process.stdout.write(JSON.stringify({ event: 'ocr_page_count', traceId: context.getStore(), pages }) + '\n'); }
  catch { /* Never affect extraction. */ }
}
export function withOcrTrace<T>(work: () => T): T {
  return telemetryEnabled() && !context.getStore() ? context.run(randomUUID(), work) : work();
}

/** Fixed schema only: never accepts URLs, filenames, errors, headers or content. */
export function startOcrStage(stage: Stage): (status?: number) => void {
  if (!telemetryEnabled()) return () => {};
  if (!histogram) { histogram = monitorEventLoopDelay({ resolution: 20 }); histogram.enable(); }
  const start = performance.now();
  const traceId = context.getStore();
  const cpu = process.cpuUsage();
  const activeAtStart = (activeStages.get(stage) ?? 0) + 1;
  activeStages.set(stage, activeAtStart);
  let ended = false;
  return (status = 200) => {
    if (ended) return;
    ended = true;
    const activeAtEnd = Math.max(0, (activeStages.get(stage) ?? 1) - 1);
    activeStages.set(stage, activeAtEnd);
    try {
      const usage = process.cpuUsage(cpu);
      process.stdout.write(JSON.stringify({ event: 'ocr_performance', traceId, stage,
        durationMs: Math.round((performance.now() - start) * 100) / 100,
        outcome: status >= 400 ? 'error' : 'success', status,
        activeAtStart, activeAtEnd,
        processCpuMs: (usage.user + usage.system) / 1000, processRssBytes: process.memoryUsage().rss,
        processEventLoopP95Ms: Number.isFinite(histogram!.percentile(95)) ? histogram!.percentile(95) / 1e6 : 0,
      }) + '\n');
    } catch { /* Observability must not alter processing. */ }
  };
}

export async function timeOcrStage<T>(stage: Stage, work: () => Promise<T>): Promise<T> {
  const end = startOcrStage(stage);
  try { const result = await work(); end(); return result; }
  catch (error) { end(500); throw error; }
}
export function timeOcrSync<T>(stage: Stage, work: () => T): T {
  const end = startOcrStage(stage);
  try { const result = work(); end(); return result; }
  catch (error) { end(500); throw error; }
}
