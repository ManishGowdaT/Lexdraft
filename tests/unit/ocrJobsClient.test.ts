import { afterEach, describe, expect, it, vi } from 'vitest';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('../../src/services/api', async importOriginal => {
  const actual = await importOriginal<typeof import('../../src/services/api')>();
  return { ...actual, api: { get, post } };
});

import { ApiError } from '../../src/services/api';
import { submitAndWaitForOCRJob } from '../../src/services/ocrJobs';

afterEach(() => vi.clearAllMocks());

describe('memory-only OCR job client', () => {
  it('submits a job then reads the completed result from the owner-scoped status route', async () => {
    get.mockResolvedValue({ data: { jobId: expect.any(String), state: 'completed', result: { suggestions: [{ fieldId: 'name', value: 'Synthetic' }] } } });
    const submit = vi.fn(async (jobId: string) => ({ data: { jobId, state: 'queued' as const } }));

    await expect(submitAndWaitForOCRJob(submit, new AbortController().signal)).resolves.toEqual({ suggestions: [{ fieldId: 'name', value: 'Synthetic' }] });
    const jobId = (submit.mock.calls[0] as unknown as [string])[0];
    expect(get).toHaveBeenCalledWith(`/ocr-jobs/${encodeURIComponent(jobId)}`, expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it('surfaces a safe job failure as an API error', async () => {
    get.mockResolvedValue({ data: { jobId: 'job', state: 'failed', error: { message: 'Try again manually.', statusCode: 503 } } });
    const submit = vi.fn(async (jobId: string) => ({ data: { jobId, state: 'queued' as const } }));
    await expect(submitAndWaitForOCRJob(submit, new AbortController().signal)).rejects.toMatchObject<ApiError>({
      message: 'Try again manually.', status: 503,
    });
  });

  it('requests best-effort cancellation after the caller aborts', async () => {
    get.mockResolvedValue({ data: { jobId: 'job', state: 'queued' } });
    post.mockResolvedValue({});
    const submit = vi.fn(async (jobId: string) => ({ data: { jobId, state: 'queued' as const } }));
    const controller = new AbortController();
    const result = submitAndWaitForOCRJob(submit, controller.signal);
    await vi.waitFor(() => expect(get).toHaveBeenCalledOnce());
    controller.abort();
    await expect(result).rejects.toMatchObject({ name: 'AbortError' });
    await vi.waitFor(() => expect(post).toHaveBeenCalledWith(expect.stringMatching(/^\/ocr-jobs\/.+\/cancel$/)));
  });
});
