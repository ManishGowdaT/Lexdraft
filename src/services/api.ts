import { isOcrExtractionPath, OCR_BROWSER_TIMEOUT_MS } from '../../shared/ocrRequestPolicy';
import { AUTH_SESSION_AUTO, AUTH_SESSION_BOUNDARY_HEADER, type AuthSessionBoundary, type AuthSessionBoundaryRequest } from '../../shared/authSessionBoundary';

// API base URL — reads VITE_API_URL from environment (set in Render/Vercel dashboard)
// Falls back to localhost for local development
export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5001/api').replace(/\/+$/, '');

let accessToken: string | null = null;
const refreshPromises = new Map<string, Promise<string>>();
let sessionEpoch = 0;
let activeSessionBoundary: AuthSessionBoundaryRequest | null = null;
const authTabId = typeof window !== 'undefined'
  ? (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`)
  : null;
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

export const setAuthSessionBoundary = (boundary: AuthSessionBoundaryRequest | null) => {
  if (activeSessionBoundary === boundary) return;
  const adoptingResolvedRole = activeSessionBoundary === AUTH_SESSION_AUTO &&
    (boundary === 'client' || boundary === 'staff');
  activeSessionBoundary = boundary;
  if (!adoptingResolvedRole) {
    sessionEpoch += 1;
    accessToken = null;
    refreshPromises.clear();
  }
};

if (typeof window !== 'undefined') {
  const receiveInvalidation = () => {
    const invalidatedBoundary = activeSessionBoundary;
    sessionEpoch += 1;
    accessToken = null;
    refreshPromises.clear();
    activeSessionBoundary = null;
    window.dispatchEvent(new CustomEvent('lexdraft:session-invalidated', { detail: { boundary: invalidatedBoundary } }));
  };
  if (AuthBroadcastChannel) {
    const channel = new AuthBroadcastChannel('lexdraft-auth');
    channel.addEventListener('message', event => {
      if (event.data?.sourceId !== authTabId && event.data?.type === 'invalidate' &&
          event.data.boundary === activeSessionBoundary) receiveInvalidation();
    });
  } else {
    window.addEventListener('storage', event => {
      if (event.key !== 'lexdraft-auth-invalidation' || !event.newValue) return;
      try {
        const message = JSON.parse(event.newValue);
        if (message?.sourceId !== authTabId && message?.type === 'invalidate' &&
            message.boundary === activeSessionBoundary) receiveInvalidation();
      } catch { /* Ignore malformed cross-tab messages. */ }
    });
  }
}

/** Invalidate pending refreshes before logout or a new login attempt. */
export const invalidateAuthSession = () => {
  sessionEpoch += 1;
  accessToken = null;
  refreshPromises.clear();
  activeSessionBoundary = null;
  return sessionEpoch;
};

/** Notify only tabs using the same cookie/session partition. */
export const broadcastAuthSessionInvalidation = (boundary: AuthSessionBoundary) => {
  if (typeof window === 'undefined') return;
  try {
    const nonce = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const event = { type: 'invalidate', boundary, sourceId: authTabId, at: Date.now(), nonce };
    if (AuthBroadcastChannel) {
      const channel = new AuthBroadcastChannel('lexdraft-auth');
      channel.postMessage(event);
      channel.close();
    } else {
      localStorage.setItem('lexdraft-auth-invalidation', JSON.stringify(event));
    }
  } catch { /* Cross-tab synchronization is best effort; server sessions remain authoritative. */ }
};

export const refreshAccessToken = (boundary: AuthSessionBoundaryRequest = activeSessionBoundary ?? AUTH_SESSION_AUTO): Promise<string> =>
  getRefreshedAccessToken(sessionEpoch, boundary);

const withAuthCookieLock = async <T,>(boundary: AuthSessionBoundaryRequest, operation: () => Promise<T>): Promise<T> => {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (!locks) return operation();

  // `auto` can resolve to either cookie, so hold both locks in a stable order.
  // A login also uses `auto` because the server determines the role from the account.
  const boundaries: AuthSessionBoundary[] = boundary === AUTH_SESSION_AUTO
    ? ['client', 'staff']
    : [boundary];
  const acquire = (index: number): Promise<T> => {
    if (index >= boundaries.length) return operation();
    return locks.request(`lexdraft-auth-session-${boundaries[index]}`, { mode: 'exclusive' }, () => acquire(index + 1));
  };
  return acquire(0);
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

  const ocrRequest = isOcrExtractionPath(path);
  const timeoutMs = ocrRequest ? OCR_BROWSER_TIMEOUT_MS : 60000;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  let signal = controller.signal;
  const abortFromCaller = () => controller.abort();
  if (options.signal) {
    const userSignal = options.signal;
    userSignal.addEventListener('abort', abortFromCaller, { once: true });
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

    if (!ocrRequest) clearTimeout(timeoutId);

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
  } finally {
    clearTimeout(timeoutId);
    options.signal?.removeEventListener('abort', abortFromCaller);
  }
};

/** Share one rotating refresh-token request across all concurrent 401 responses. */
const getRefreshedAccessToken = (
  expectedEpoch: number,
  boundary: AuthSessionBoundaryRequest = activeSessionBoundary ?? AUTH_SESSION_AUTO,
): Promise<string> => {
  if (expectedEpoch !== sessionEpoch) return Promise.reject(new AuthTransitionError());
  if ((activeSessionBoundary === null && boundary !== AUTH_SESSION_AUTO) ||
      (activeSessionBoundary !== null && activeSessionBoundary !== boundary)) {
    return Promise.reject(new AuthTransitionError());
  }
  const refreshKey = `${expectedEpoch}:${boundary}`;
  const existingRefresh = refreshPromises.get(refreshKey);
  if (existingRefresh) return existingRefresh;

  const refreshOperation = (async () => {
    const refreshRequest = async () => {
        if (expectedEpoch !== sessionEpoch || !isBoundaryActive(boundary)) {
        throw new AuthTransitionError();
      }
      return performFetch('/auth/refresh', {
        method: 'POST',
        headers: { [AUTH_SESSION_BOUNDARY_HEADER]: boundary },
      });
    };
    let refreshResult: any;
    try {
      // Serialize rotation within a cookie boundary. `auto` holds both locks
      // because the server may select either cookie from the public entry point.
      refreshResult = await withAuthCookieLock(boundary, refreshRequest);
    } catch (error) {
      // A tab may have rotated the cookie immediately before this request
      // reached the server. Retry once after the cookie update settles.
      if (error instanceof ApiError && error.status === 409 && expectedEpoch === sessionEpoch) {
        await new Promise(resolve => setTimeout(resolve, 300));
        refreshResult = await withAuthCookieLock(boundary, refreshRequest);
      } else {
        throw error;
      }
    }
    if (expectedEpoch !== sessionEpoch || !isBoundaryActive(boundary)) {
      throw new AuthTransitionError();
    }
    const newAccessToken = refreshResult?.data?.accessToken;
    if (typeof newAccessToken !== 'string' || newAccessToken.length === 0) {
      throw new ApiError('The session refresh response did not include an access token.', 502, refreshResult);
    }
    setAccessToken(newAccessToken);
    return newAccessToken;
  })().catch((error) => {
    const message = error instanceof ApiError ? String(error.data?.message ?? '').toLowerCase() : '';
    const terminalAuthFailure = error instanceof ApiError && (
      error.status === 401 || (error.status === 403 && !message.includes('origin is not authorized'))
    );
    if (expectedEpoch === sessionEpoch && isBoundaryActive(boundary) && terminalAuthFailure) {
      setAccessToken(null);
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('lexdraft:session-expired'));
    }
    throw error;
  });

  let coordinatedRefresh: Promise<string>;
  coordinatedRefresh = refreshOperation.finally(() => {
    if (refreshPromises.get(refreshKey) === coordinatedRefresh) refreshPromises.delete(refreshKey);
  });
  refreshPromises.set(refreshKey, coordinatedRefresh);
  return coordinatedRefresh;
};

const isCurrentRequestSession = (epoch: number, boundary: AuthSessionBoundaryRequest): boolean =>
  epoch === sessionEpoch && isBoundaryActive(boundary);

const isBoundaryActive = (boundary: AuthSessionBoundaryRequest): boolean =>
  activeSessionBoundary === boundary || (activeSessionBoundary === null && boundary === AUTH_SESSION_AUTO);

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
    const requestBoundary = activeSessionBoundary ?? AUTH_SESSION_AUTO;
    try {
      return await performFetch(path, options);
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 401 && !path.includes('/auth/login') && !path.includes('/auth/refresh') && !path.includes('/auth/logout')) {
        if (!isCurrentRequestSession(requestEpoch, requestBoundary)) throw new AuthTransitionError();
        // Another request may have refreshed the token while this request was in flight.
        // Reuse that token instead of rotating the refresh cookie again.
        const retryToken = accessToken && accessToken !== tokenUsedForRequest
          ? accessToken
          : await getRefreshedAccessToken(requestEpoch, requestBoundary);

        if (!isCurrentRequestSession(requestEpoch, requestBoundary)) throw new AuthTransitionError();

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
    const requestBoundary = activeSessionBoundary ?? AUTH_SESSION_AUTO;
    try { return await performBlobFetch(path); }
    catch (err: any) {
      if (err instanceof ApiError && err.status === 401 && !path.includes('/auth/')) {
        if (!isCurrentRequestSession(requestEpoch, requestBoundary)) throw new AuthTransitionError();
        const retryToken = accessToken && accessToken !== tokenUsedForRequest ? accessToken : await getRefreshedAccessToken(requestEpoch, requestBoundary);
        if (!isCurrentRequestSession(requestEpoch, requestBoundary)) throw new AuthTransitionError();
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

  /** Serialize login/logout cookie changes with the affected refresh boundary. */
  authPost: async (path: string, body?: any, boundary?: AuthSessionBoundaryRequest): Promise<any> => {
    const headers = boundary ? { [AUTH_SESSION_BOUNDARY_HEADER]: boundary } : undefined;
    const cookieBoundary = boundary ?? AUTH_SESSION_AUTO;
    return withAuthCookieLock(cookieBoundary, () => performFetch(path, {
      method: 'POST',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }));
  },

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
