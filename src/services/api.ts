// API base URL — reads VITE_API_URL from environment (set in Render/Vercel dashboard)
// Falls back to localhost for local development
export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5001/api').replace(/\/+$/, '');

let accessToken: string | null = null;
let refreshPromise: Promise<string> | null = null;

export const setAccessToken = (token: string | null) => {
  accessToken = token;
};

export const getAccessToken = () => accessToken;

export class ApiError extends Error {
  status: number;
  data: any;

  constructor(message: string, status: number, data: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

const performFetch = async (path: string, options: RequestInit = {}): Promise<any> => {
  const url = `${API_BASE_URL}${path}`;
  const headers = new Headers(options.headers || {});

  if (accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const timeoutMs = 60000; // 60 seconds timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  let signal = controller.signal;
  if (options.signal) {
    const userSignal = options.signal;
    userSignal.addEventListener('abort', () => {
      controller.abort();
    });
    if (userSignal.aborted) {
      controller.abort();
    }
  }

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include', // crucial for reading/writing the httpOnly refresh cookie
      signal
    });

    clearTimeout(timeoutId);

    let data: any = null;
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    } else {
      data = await response.text();
    }

    if (!response.ok) {
      throw new ApiError(data?.message || response.statusText, response.status, data);
    }

    return data;
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (options.signal?.aborted) {
        throw err; // User/component cancelled
      }
      throw new ApiError('Request timed out. Please try again.', 408, null);
    }
    throw err;
  }
};

/** Share one rotating refresh-token request across all concurrent 401 responses. */
const getRefreshedAccessToken = (): Promise<string> => {
  if (!refreshPromise) {
    const refreshOperation = performFetch('/auth/refresh', { method: 'POST' })
      .then((refreshResult) => {
        const newAccessToken = refreshResult?.data?.accessToken;
        if (typeof newAccessToken !== 'string' || newAccessToken.length === 0) {
          throw new ApiError('The session refresh response did not include an access token.', 502, refreshResult);
        }
        setAccessToken(newAccessToken);
        return newAccessToken;
      })
      .catch((error) => {
        setAccessToken(null);
        if (error instanceof ApiError && error.status === 401 && typeof window !== 'undefined') {
          window.dispatchEvent(new Event('lexdraft:session-expired'));
        }
        throw error;
      });

    const coordinatedRefresh = refreshOperation.finally(() => {
      if (refreshPromise === coordinatedRefresh) refreshPromise = null;
    });
    refreshPromise = coordinatedRefresh;
  }

  return refreshPromise;
};

const performBlobFetch = async (path: string): Promise<Blob> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);
  try {
    const headers = new Headers();
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
    const response = await fetch(`${API_BASE_URL}${path}`, { headers, credentials: 'include', signal: controller.signal });
    if (!response.ok) {
      const contentType = response.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await response.json() : await response.text();
      throw new ApiError(data?.message || response.statusText, response.status, data);
    }
    return response.blob();
  } finally { clearTimeout(timeoutId); }
};

export const api = {
  request: async (path: string, options: RequestInit = {}): Promise<any> => {
    const tokenUsedForRequest = accessToken;
    try {
      return await performFetch(path, options);
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 401 && !path.includes('/auth/login') && !path.includes('/auth/refresh') && !path.includes('/auth/logout')) {
        // Another request may have refreshed the token while this request was in flight.
        // Reuse that token instead of rotating the refresh cookie again.
        const retryToken = accessToken && accessToken !== tokenUsedForRequest
          ? accessToken
          : await getRefreshedAccessToken();

        const retryHeaders = new Headers(options.headers || {});
        retryHeaders.set('Authorization', `Bearer ${retryToken}`);
        return performFetch(path, { ...options, headers: retryHeaders });
      }

      throw err;
    }
  },

  get: (path: string, options: RequestInit = {}) =>
    api.request(path, { ...options, method: 'GET' }),

  getBlob: async (path: string): Promise<Blob> => {
    const tokenUsedForRequest = accessToken;
    try { return await performBlobFetch(path); }
    catch (err: any) {
      if (err instanceof ApiError && err.status === 401 && !path.includes('/auth/')) {
        const retryToken = accessToken && accessToken !== tokenUsedForRequest ? accessToken : await getRefreshedAccessToken();
        setAccessToken(retryToken);
        return performBlobFetch(path);
      }
      throw err;
    }
  },

  post: (path: string, body?: any, options: RequestInit = {}) =>
    api.request(path, {
      ...options,
      method: 'POST',
      // FormData must be passed untouched so the browser sets the
      // multipart/form-data Content-Type + boundary automatically.
      // JSON.stringify(new FormData()) === "{}" which destroys file data.
      body: body instanceof FormData ? body : (body ? JSON.stringify(body) : undefined)
    }),

  put: (path: string, body?: any, options: RequestInit = {}) =>
    api.request(path, {
      ...options,
      method: 'PUT',
      body: body instanceof FormData ? body : (body ? JSON.stringify(body) : undefined)
    }),

  patch: (path: string, body?: any, options: RequestInit = {}) =>
    api.request(path, {
      ...options,
      method: 'PATCH',
      body: body instanceof FormData ? body : (body ? JSON.stringify(body) : undefined)
    }),

  delete: (path: string, options: RequestInit = {}) =>
    api.request(path, { ...options, method: 'DELETE' })
};
