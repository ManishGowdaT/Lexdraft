import {
  AUTH_SESSION_AUTO,
  AUTH_SESSION_BOUNDARY,
  type AuthSessionBoundary,
  type AuthSessionBoundaryRequest,
} from '../../../shared/authSessionBoundary';

export const LEGACY_REFRESH_COOKIE_NAME = 'lexdraft_refresh_token';

export const REFRESH_COOKIE_NAMES: Record<AuthSessionBoundary, string> = {
  [AUTH_SESSION_BOUNDARY.CLIENT]: 'lexdraft_client_refresh_token',
  [AUTH_SESSION_BOUNDARY.STAFF]: 'lexdraft_staff_refresh_token',
};

export type RefreshCookieSource = 'client' | 'staff' | 'legacy';
export type RefreshCookieSelection =
  | { kind: 'selected'; boundary: AuthSessionBoundary; cookieName: string; token: string; source: RefreshCookieSource }
  | { kind: 'missing' }
  | { kind: 'ambiguous' }
  | { kind: 'boundary-mismatch' }
  | { kind: 'unrecognized-legacy' };

export const parseAuthSessionBoundaryRequest = (value: string | undefined): AuthSessionBoundaryRequest | null | 'invalid' => {
  if (value === undefined) return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === AUTH_SESSION_AUTO || normalized === AUTH_SESSION_BOUNDARY.CLIENT || normalized === AUTH_SESSION_BOUNDARY.STAFF) {
    return normalized as AuthSessionBoundaryRequest;
  }
  return 'invalid';
};

/**
 * Selects a refresh cookie without treating the request header as authority.
 * The supplied legacy boundary must come from the matching persisted token
 * record, never from token claims or browser input.
 */
export const selectRefreshCookie = (
  cookies: Record<string, string | undefined>,
  requestedBoundary: AuthSessionBoundaryRequest | null,
  legacyBoundary: AuthSessionBoundary | null,
): RefreshCookieSelection => {
  const legacyToken = cookies[LEGACY_REFRESH_COOKIE_NAME];

  if (requestedBoundary === null) {
    return legacyToken
      ? legacyBoundary
        ? { kind: 'selected', boundary: legacyBoundary, cookieName: LEGACY_REFRESH_COOKIE_NAME, token: legacyToken, source: 'legacy' }
        : { kind: 'unrecognized-legacy' }
      : { kind: 'missing' };
  }

  if (requestedBoundary === AUTH_SESSION_AUTO) {
    const clientToken = cookies[REFRESH_COOKIE_NAMES.client];
    const staffToken = cookies[REFRESH_COOKIE_NAMES.staff];
    if (clientToken && staffToken) return { kind: 'ambiguous' };
    if (clientToken) return { kind: 'selected', boundary: 'client', cookieName: REFRESH_COOKIE_NAMES.client, token: clientToken, source: 'client' };
    if (staffToken) return { kind: 'selected', boundary: 'staff', cookieName: REFRESH_COOKIE_NAMES.staff, token: staffToken, source: 'staff' };
    if (legacyToken && legacyBoundary) {
      return { kind: 'selected', boundary: legacyBoundary, cookieName: LEGACY_REFRESH_COOKIE_NAME, token: legacyToken, source: 'legacy' };
    }
    return legacyToken ? { kind: 'unrecognized-legacy' } : { kind: 'missing' };
  }

  const boundaryToken = cookies[REFRESH_COOKIE_NAMES[requestedBoundary]];
  if (boundaryToken) {
    return {
      kind: 'selected',
      boundary: requestedBoundary,
      cookieName: REFRESH_COOKIE_NAMES[requestedBoundary],
      token: boundaryToken,
      source: requestedBoundary,
    };
  }
  if (!legacyToken) return { kind: 'missing' };
  if (!legacyBoundary) return { kind: 'unrecognized-legacy' };
  if (legacyBoundary !== requestedBoundary) return { kind: 'boundary-mismatch' };
  return { kind: 'selected', boundary: requestedBoundary, cookieName: LEGACY_REFRESH_COOKIE_NAME, token: legacyToken, source: 'legacy' };
};
