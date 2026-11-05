import { AppError } from '../../middlewares/errorHandler';
import { OCRProcessingError } from './ocrProcessingControl';

export type OCRJobRole = 'BOSS' | 'EMPLOYEE' | 'CLIENT';
export type OCRJobState = 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';
export interface OCRJobResult { suggestions: unknown[]; message?: string }
interface OCRJobInput {
  id: string;
  ownerId: string;
  role: OCRJobRole;
  buffer: Buffer;
  execute: (buffer: Buffer, signal: AbortSignal) => Promise<OCRJobResult>;
}
interface OCRJobRecord {
  id: string;
  ownerId: string;
  role: OCRJobRole;
  state: OCRJobState;
  buffer: Buffer;
  execute?: OCRJobInput['execute'];
  controller: AbortController;
  result?: OCRJobResult;
  error?: { message: string; statusCode: number };
  expiresAt: number;
  expiryTimer?: ReturnType<typeof setTimeout>;
}

// Phase 4 uses bounded process memory only: uploaded bytes and review results are
// never written to Redis, PostgreSQL, object storage, or the application filesystem.
// One inference at a time, with one queued upload, keeps the upload-memory bound
// at two files (the existing 12 MiB per-file cap still applies).
const MAX_PENDING_JOBS = 2;
const MAX_TRACKED_JOBS = 64;
const TERMINAL_RESULT_TTL_MS = 2 * 60_000;
const jobs = new Map<string, OCRJobRecord>();
const queue: string[] = [];
let processing = false;

function removeJob(job: OCRJobRecord): void {
  if (job.expiryTimer) clearTimeout(job.expiryTimer);
  job.buffer.fill(0);
  job.result = undefined;
  job.execute = undefined;
  jobs.delete(job.id);
}

function expireLater(job: OCRJobRecord): void {
  job.expiresAt = Date.now() + TERMINAL_RESULT_TTL_MS;
  job.expiryTimer = setTimeout(() => removeJob(job), TERMINAL_RESULT_TTL_MS);
  job.expiryTimer.unref?.();
}

function activeJobCount(): number {
  return [...jobs.values()].filter(job => job.state === 'queued' || job.state === 'processing').length;
}

export function canAcceptOCRJob(): boolean {
  return activeJobCount() < MAX_PENDING_JOBS;
}

export function getActiveOCRJobCount(): number {
  return activeJobCount();
}

export function enqueueOCRJob(input: OCRJobInput): { jobId: string; state: OCRJobState } {
  for (const job of jobs.values()) {
    if (job.expiresAt <= Date.now()) removeJob(job);
  }
  const existing = jobs.get(input.id);
  if (existing) {
    input.buffer.fill(0);
    if (existing.ownerId !== input.ownerId || existing.role !== input.role) {
      throw new AppError('This document-reading request is unavailable.', 404);
    }
    return { jobId: existing.id, state: existing.state };
  }
  if (!canAcceptOCRJob()) {
    input.buffer.fill(0);
    throw new OCRProcessingError('busy', 'Document uploads are busy. Try again shortly or enter the details manually.', 503);
  }
  if (jobs.size >= MAX_TRACKED_JOBS) {
    input.buffer.fill(0);
    throw new OCRProcessingError('busy', 'Document processing is temporarily busy. Try again shortly or enter the details manually.', 503);
  }

  const job: OCRJobRecord = {
    id: input.id,
    ownerId: input.ownerId,
    role: input.role,
    state: 'queued',
    buffer: input.buffer,
    execute: input.execute,
    controller: new AbortController(),
    expiresAt: Number.POSITIVE_INFINITY,
  };
  jobs.set(job.id, job);
  queue.push(job.id);
  void processQueue();
  return { jobId: job.id, state: job.state };
}

async function processQueue(): Promise<void> {
  if (processing) return;
  processing = true;
  try {
    while (queue.length) {
      const id = queue.shift()!;
      const job = jobs.get(id);
      if (!job || job.state !== 'queued') continue;
      job.state = 'processing';
      const execute = job.execute;
      try {
        if (!execute) throw new Error('OCR job payload is unavailable.');
        const result = await execute(job.buffer, job.controller.signal);
        if (job.controller.signal.aborted) job.state = 'cancelled';
        else {
          job.result = result;
          job.state = 'completed';
        }
      } catch (error) {
        if (job.controller.signal.aborted || error instanceof OCRProcessingError && error.code === 'cancelled') {
          job.state = 'cancelled';
        } else {
          job.state = 'failed';
          job.error = error instanceof AppError
            ? { message: error.message, statusCode: error.statusCode }
            : { message: 'We could not read this document. Please try again or enter the details manually.', statusCode: 500 };
        }
      } finally {
        job.buffer.fill(0);
        job.buffer = Buffer.alloc(0);
        job.execute = undefined;
        expireLater(job);
      }
    }
  } finally {
    processing = false;
    if (queue.length) void processQueue();
  }
}

function ownedJob(id: string, ownerId: string, role: OCRJobRole): OCRJobRecord {
  const job = jobs.get(id);
  if (!job || job.ownerId !== ownerId || job.role !== role || job.expiresAt <= Date.now()) {
    if (job && job.expiresAt <= Date.now()) removeJob(job);
    throw new AppError('This document-reading job is no longer available. Upload the document again.', 404);
  }
  return job;
}

export function readOCRJob(id: string, ownerId: string, role: OCRJobRole) {
  const job = ownedJob(id, ownerId, role);
  return {
    jobId: job.id,
    state: job.state,
    ...(job.state === 'completed' && job.result ? { result: job.result } : {}),
    ...(job.state === 'failed' && job.error ? { error: job.error } : {}),
  };
}

export function cancelOCRJob(id: string, ownerId: string, role: OCRJobRole) {
  const job = ownedJob(id, ownerId, role);
  if (job.state === 'queued') {
    job.state = 'cancelled';
    job.buffer.fill(0);
    job.buffer = Buffer.alloc(0);
    job.execute = undefined;
    expireLater(job);
  } else if (job.state === 'processing') {
    job.controller.abort(new OCRProcessingError('cancelled', 'Document reading was cancelled.', 499));
  }
  return { jobId: job.id, state: job.state };
}
