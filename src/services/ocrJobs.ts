import { api, ApiError } from './api';

interface OCRJobReceipt { jobId: string; state: 'queued' | 'processing' }
interface OCRJobPoll<T> {
  jobId: string;
  state: 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';
  result?: T;
  error?: { message: string; statusCode: number };
}

function wait(milliseconds: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.reject(new DOMException('Document reading was cancelled.', 'AbortError'));
  return new Promise((resolve, reject) => {
    const finish = () => { clearTimeout(timer); signal.removeEventListener('abort', cancel); };
    const cancel = () => { finish(); reject(new DOMException('Document reading was cancelled.', 'AbortError')); };
    const timer = setTimeout(() => { finish(); resolve(); }, milliseconds);
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) cancel();
  });
}

/** Submits an in-memory OCR job and polls only its owner-scoped status endpoint. */
export async function submitAndWaitForOCRJob<T>(
  submit: (jobId: string) => Promise<{ data?: OCRJobReceipt }>,
  signal: AbortSignal,
): Promise<T> {
  const jobId = crypto.randomUUID();
  let completed = false;
  try {
    const receipt = await submit(jobId);
    if (receipt.data?.jobId !== jobId) throw new ApiError('The document-reading job could not be started. Upload the document again.', 502, null);
    while (!signal.aborted) {
      const response = await api.get(`/ocr-jobs/${encodeURIComponent(jobId)}`, { signal });
      const job = response.data as OCRJobPoll<T>;
      if (job.state === 'completed' && job.result) { completed = true; return job.result; }
      if (job.state === 'failed') {
        const error = job.error ?? { message: 'We could not read this document. Please try again or enter the details manually.', statusCode: 500 };
        throw new ApiError(error.message, error.statusCode, null);
      }
      if (job.state === 'cancelled') throw new DOMException('Document reading was cancelled.', 'AbortError');
      await wait(1_000, signal);
    }
    throw new DOMException('Document reading was cancelled.', 'AbortError');
  } catch (error) {
    if (signal.aborted && !completed) {
      // Best-effort cancellation erases queued bytes immediately and aborts an
      // active OCR transport. A restarted process has no job to cancel.
      void api.post(`/ocr-jobs/${encodeURIComponent(jobId)}/cancel`).catch(() => undefined);
    }
    throw error;
  }
}
