import { performance } from 'node:perf_hooks';
import { AppError } from '../../middlewares/errorHandler';

export class OCRProcessingError extends AppError {
  constructor(public readonly code: 'cancelled' | 'timeout' | 'unavailable' | 'busy' | 'authentication' | 'invalid_response' | 'resource_limit', message: string, status: number) {
    super(message, status);
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/** Cooperative deadline: never releases a processing slot while native work still runs. */
export function createOcrControl(timeoutMs: number, parent?: AbortSignal) {
  const controller = new AbortController();
  const deadline = performance.now() + Math.max(0, timeoutMs);
  let timedOut = false;
  const cancel = () => controller.abort(parent?.reason);
  if (parent?.aborted) cancel();
  else parent?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => { timedOut = true; controller.abort(new OCRProcessingError('timeout', 'Document reading timed out. Try fewer pages or retry.', 504)); }, Math.max(0, timeoutMs));
  const check = () => {
    if (parent?.aborted) {
      if (parent.reason instanceof OCRProcessingError) throw parent.reason;
      throw new OCRProcessingError('cancelled', 'Document reading was cancelled.', 499);
    }
    if (timedOut || performance.now() >= deadline) throw new OCRProcessingError('timeout', 'Document reading timed out. Try fewer pages or retry.', 504);
    if (controller.signal.aborted) throw new OCRProcessingError('cancelled', 'Document reading was cancelled.', 499);
  };
  return {
    signal: controller.signal,
    check,
    remainingMs: () => { check(); return Math.max(1, deadline - performance.now()); },
    dispose: () => { clearTimeout(timer); parent?.removeEventListener('abort', cancel); },
  };
}
export type OCRControl = ReturnType<typeof createOcrControl>;
