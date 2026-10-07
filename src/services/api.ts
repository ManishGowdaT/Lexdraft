// API base URL — reads VITE_API_URL from environment (set in Render/Vercel dashboard)
// Falls back to localhost for local development
export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5001/api').replace(/\/+$/, '');

let accessToken: string | null = null;
let refreshPromise: Promise<string> | null = null;
let refreshPromiseEpoch = -1;
let sessionEpoch = 0;
const AuthBroadcastChannel = typeof window !== 'undefined'
  ? (window as unknown as { BroadcastChannel?: typeof BroadcastChannel }).BroadcastChannel
  : undefined;

class AuthTransitionError extends Error {
  constructor() { super('The session changed while this request was in progress.'); }
}

export const setAccessToken = (token: string | null) => {
  accessToken = token;
};

export const getAccessToken = () => accessToken;

export const getAuthEpoch = () => sessionEpoch;

if (typeof window !== 'undefined') {
  const receiveInvalidation = () => {
    sessionEpoch += 1;
    accessToken = null;
    refreshPromise = null;
    refreshPromiseEpoch = -1;
    window.dispatchEvent(new Event('lexdraft:session-invalidated'));
  };
  if (AuthBroadcastChannel) {
    const channel = new AuthBroadcastChannel('lexdraft-auth');
    channel.addEventListener('message', event => {
      if (event.data?.type === 'invalidate') receiveInvalidation();
    });
  } else {
    window.addEventListener('storage', event => {
      if (event.key === 'lexdraft-auth-invalidation' && event.newValue) receiveInvalidation();
    });
  }
}

/** Invalidate pending refreshes before logout or a new login attempt. */
export const invalidateAuthSession = (broadcast = false) => {
  sessionEpoch += 1;
  accessToken = null;
  refreshPromise = null;
  refreshPromiseEpoch = -1;
  if (broadcast && typeof window !== 'undefined') {
    const event = { type: 'invalidate', at: Date.now(), nonce: crypto.randomUUID() };
    try {
      if (AuthBroadcastChannel) {
        const channel = new AuthBroadcastChannel('lexdraft-auth');
        channel.postMessage(event);
        channel.close();
      } else {
        localStorage.setItem('lexdraft-auth-invalidation', JSON.stringify(event));
      }
    } catch { /* Cross-tab synchronization is best effort; server sessions remain authoritative. */ }
  }
  return sessionEpoch;
};

export const refreshAccessToken = (): Promise<string> => getRefreshedAccessToken(sessionEpoch);

const withAuthCookieLock = async <T,>(operation: () => Promise<T>): Promise<T> => {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  return locks
    ? locks.request('lexdraft-auth-refresh-v1', { mode: 'exclusive' }, operation)
    : operation();
};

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
const getRefreshedAccessToken = (expectedEpoch: number): Promise<string> => {
  if (expectedEpoch !== sessionEpoch) return Promise.reject(new AuthTransitionError());
  if (!refreshPromise || refreshPromiseEpoch !== expectedEpoch) {
    const refreshOperation = (async () => {
      const refreshRequest = async () => {
        if (expectedEpoch !== sessionEpoch) throw new AuthTransitionError();
        return performFetch('/auth/refresh', { method: 'POST' });
      };
      let refreshResult: any;
      try {
        // Serializing cookie rotation across tabs prevents two tabs from consuming
        // the same one-time refresh token at once. The cookie itself is never shared.
        refreshResult = await withAuthCookieLock(refreshRequest);
      } catch (error) {
        // A tab may have rotated the shared cookie immediately before this tab's
        // request reached the server. Retry once after the cookie update settles.
        if (error instanceof ApiError && error.status === 409 && expectedEpoch === sessionEpoch) {
          await new Promise(resolve => setTimeout(resolve, 300));
          refreshResult = await withAuthCookieLock(refreshRequest);
        } else {
          throw error;
        }
      }
      if (expectedEpoch !== sessionEpoch) throw new AuthTransitionError();
      const newAccessToken = refreshResult?.data?.accessToken;
      if (typeof newAccessToken !== 'string' || newAccessToken.length === 0) {
        throw new ApiError('The session refresh response did not include an access token.', 502, refreshResult);
      }
      setAccessToken(newAccessToken);
      return newAccessToken;
    })()
      .catch((error) => {
        const message = error instanceof ApiError ? String(error.data?.message ?? '').toLowerCase() : '';
        const terminalAuthFailure = error instanceof ApiError && (
          error.status === 401 || (error.status === 403 && !message.includes('origin is not authorized'))
        );
        if (expectedEpoch === sessionEpoch && terminalAuthFailure) {
          setAccessToken(null);
          if (typeof window !== 'undefined') window.dispatchEvent(new Event('lexdraft:session-expired'));
        }
        throw error;
      });

    const coordinatedRefresh = refreshOperation.finally(() => {
      if (refreshPromise === coordinatedRefresh) refreshPromise = null;
    });
    refreshPromise = coordinatedRefresh;
    refreshPromiseEpoch = expectedEpoch;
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
    const requestEpoch = sessionEpoch;
    try {
      return await performFetch(path, options);
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 401 && !path.includes('/auth/login') && !path.includes('/auth/refresh') && !path.includes('/auth/logout')) {
        if (requestEpoch !== sessionEpoch) throw new AuthTransitionError();
        // Another request may have refreshed the token while this request was in flight.
        // Reuse that token instead of rotating the refresh cookie again.
        const retryToken = accessToken && accessToken !== tokenUsedForRequest
          ? accessToken
          : await getRefreshedAccessToken(requestEpoch);

        if (requestEpoch !== sessionEpoch) throw new AuthTransitionError();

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
    const requestEpoch = sessionEpoch;
    try { return await performBlobFetch(path); }
    catch (err: any) {
      if (err instanceof ApiError && err.status === 401 && !path.includes('/auth/')) {
        if (requestEpoch !== sessionEpoch) throw new AuthTransitionError();
        const retryToken = accessToken && accessToken !== tokenUsedForRequest ? accessToken : await getRefreshedAccessToken(requestEpoch);
        if (requestEpoch !== sessionEpoch) throw new AuthTransitionError();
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

  /** Serialize login/logout cookie changes with refresh-token rotation. */
  authPost: async (path: string, body?: any): Promise<any> => withAuthCookieLock(() => performFetch(path, {
    method: 'POST',
    body: body === undefined ? undefined : JSON.stringify(body),
  })),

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
