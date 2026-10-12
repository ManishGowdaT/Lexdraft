/**
 * Authentication session partitions used by the browser and API.
 *
 * These are session-isolation boundaries, not authorization roles. Authorization
 * must continue to use the user's actual CLIENT/BOSS/EMPLOYEE role.
 */
export const AUTH_SESSION_BOUNDARY = {
  CLIENT: 'client',
  STAFF: 'staff',
} as const;

export const AUTH_SESSION_BOUNDARY_HEADER = 'X-LexDraft-Session-Boundary';
export const AUTH_SESSION_AUTO = 'auto' as const;

export type AuthSessionBoundary = typeof AUTH_SESSION_BOUNDARY[keyof typeof AUTH_SESSION_BOUNDARY];
export type AuthSessionBoundaryRequest = AuthSessionBoundary | typeof AUTH_SESSION_AUTO;
export type AuthenticatedRole = 'CLIENT' | 'BOSS' | 'EMPLOYEE';

/** Maps a verified application role to its independent browser session partition. */
export const getAuthSessionBoundary = (role: unknown): AuthSessionBoundary | null => {
  switch (role) {
    case 'CLIENT':
    case 'client':
      return AUTH_SESSION_BOUNDARY.CLIENT;
    case 'BOSS':
    case 'EMPLOYEE':
    case 'boss':
    case 'employee':
      return AUTH_SESSION_BOUNDARY.STAFF;
    default:
      return null;
  }
};

/** Confirms that a verified role belongs to the requested session partition. */
export const roleMatchesAuthSessionBoundary = (
  role: unknown,
  boundary: AuthSessionBoundary,
): boolean => getAuthSessionBoundary(role) === boundary;

/**
 * Select the session partition from the workspace URL. Public/ambiguous pages
 * ask the API to choose only when exactly one valid session partition exists.
 */
export const getAuthSessionBoundaryForPath = (
  pathname: string,
  search = '',
): AuthSessionBoundaryRequest => {
  let path = pathname;
  if (pathname === '/login' || pathname === '/client/login') {
    const returnTo = new URLSearchParams(search).get('returnTo');
    if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') && !returnTo.includes('\\')) {
      try {
        path = new URL(returnTo, 'https://lexdraft.invalid').pathname;
      } catch {
        path = pathname;
      }
    }
  }

  if (path === '/client' || path.startsWith('/client/') || path === '/services') {
    return AUTH_SESSION_BOUNDARY.CLIENT;
  }

  const publicPath = path === '/' || path === '/login' || path === '/client/login' ||
    path === '/client/register' || path === '/client/verify-email' ||
    path === '/accept-invitation' || path.startsWith('/accept-invitation/') ||
    path === '/reset-password' || path.startsWith('/reset-password/');
  return publicPath ? AUTH_SESSION_AUTO : AUTH_SESSION_BOUNDARY.STAFF;
};
