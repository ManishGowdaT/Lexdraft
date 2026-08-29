import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { api, ApiError } from '../../src/services/api';

describe('api.ts Integration Tests', () => {
  let originalFetch: typeof fetch;

  beforeEach(() => {
    originalFetch = global.fetch;
    vi.stubEnv('VITE_API_URL', 'http://mock-api.com/api');
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('should complete successfully for a normal fast request', async () => {
    const mockResponseData = { status: 'success', data: 'ok' };
    
    global.fetch = vi.fn().mockImplementation(() => {
      return Promise.resolve({
        ok: true,
        headers: { get: () => 'application/json' },
        json: () => Promise.resolve(mockResponseData)
      } as unknown as Response);
    });

    const res = await api.request('/fast');
    expect(res).toEqual(mockResponseData);
    expect(global.fetch).toHaveBeenCalled();
  });

  it('should timeout and throw a 408 ApiError when the request exceeds the limit', async () => {
    vi.useFakeTimers();

    global.fetch = vi.fn().mockImplementation((_url, options) => {
      return new Promise((_resolve, reject) => {
        if (options?.signal) {
          options.signal.addEventListener('abort', () => {
            reject(new DOMException('The user aborted a request.', 'AbortError'));
          });
        }
      });
    });

    const apiPromise = api.request('/hang');
    
    vi.advanceTimersByTime(61000);

    await expect(apiPromise).rejects.toThrowError(ApiError);
    try {
      await apiPromise;
    } catch (e: any) {
      expect(e.status).toBe(408);
      expect(e.message).toContain('Request timed out');
    }

    vi.useRealTimers();
  });

  it('should respect a caller-provided AbortSignal and throw DOMException AbortError', async () => {
    const controller = new AbortController();

    global.fetch = vi.fn().mockImplementation((_url, options) => {
      return new Promise((_resolve, reject) => {
        if (options?.signal) {
          options.signal.addEventListener('abort', () => {
            reject(new DOMException('The user aborted a request.', 'AbortError'));
          });
        }
      });
    });

    const apiPromise = api.request('/cancel', { signal: controller.signal });
    
    controller.abort();

    await expect(apiPromise).rejects.toThrowError('aborted');
  });
});
