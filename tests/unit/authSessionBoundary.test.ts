import { describe, expect, it } from 'vitest';
import {
  AUTH_SESSION_AUTO,
  getAuthSessionBoundary,
  getAuthSessionBoundaryForPath,
  roleMatchesAuthSessionBoundary,
} from '../../shared/authSessionBoundary';
import {
  LEGACY_REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_NAMES,
  parseAuthSessionBoundaryRequest,
  selectRefreshCookie,
} from '../../server/src/auth/refreshCookiePolicy';

describe('role-isolated auth session boundaries', () => {
  it('maps each stored application role to the intended session partition', () => {
    expect(getAuthSessionBoundary('CLIENT')).toBe('client');
    expect(getAuthSessionBoundary('BOSS')).toBe('staff');
    expect(getAuthSessionBoundary('EMPLOYEE')).toBe('staff');
    expect(getAuthSessionBoundary('ADMIN')).toBeNull();
    expect(roleMatchesAuthSessionBoundary('CLIENT', 'staff')).toBe(false);
  });

  it('uses workspace routes and safe return destinations to select the refresh boundary', () => {
    expect(getAuthSessionBoundaryForPath('/client/matters')).toBe('client');
    expect(getAuthSessionBoundaryForPath('/partner-dashboard')).toBe('staff');
    expect(getAuthSessionBoundaryForPath('/login', '?returnTo=%2Fclient%2Fdocuments')).toBe('client');
    expect(getAuthSessionBoundaryForPath('/login', '?returnTo=%2Fpartner-dashboard')).toBe('staff');
    expect(getAuthSessionBoundaryForPath('/login')).toBe(AUTH_SESSION_AUTO);
    expect(getAuthSessionBoundaryForPath('/', '?returnTo=https%3A%2F%2Fevil.example')).toBe(AUTH_SESSION_AUTO);
  });

  it('accepts only supported boundary selector values', () => {
    expect(parseAuthSessionBoundaryRequest(undefined)).toBeNull();
    expect(parseAuthSessionBoundaryRequest('client')).toBe('client');
    expect(parseAuthSessionBoundaryRequest('STAFF')).toBe('staff');
    expect(parseAuthSessionBoundaryRequest('auto')).toBe('auto');
    expect(parseAuthSessionBoundaryRequest('partner')).toBe('invalid');
  });

  it('selects only the cookie for the requested workspace', () => {
    const cookies = {
      [REFRESH_COOKIE_NAMES.client]: 'client-token',
      [REFRESH_COOKIE_NAMES.staff]: 'staff-token',
    };
    expect(selectRefreshCookie(cookies, 'client', null)).toMatchObject({
      kind: 'selected', boundary: 'client', token: 'client-token', source: 'client',
    });
    expect(selectRefreshCookie(cookies, 'staff', null)).toMatchObject({
      kind: 'selected', boundary: 'staff', token: 'staff-token', source: 'staff',
    });
  });

  it('migrates the legacy cookie only when its persisted role matches the requested boundary', () => {
    const cookies = { [LEGACY_REFRESH_COOKIE_NAME]: 'legacy-token' };
    expect(selectRefreshCookie(cookies, 'client', 'client')).toMatchObject({
      kind: 'selected', boundary: 'client', token: 'legacy-token', source: 'legacy',
    });
    expect(selectRefreshCookie(cookies, 'staff', 'client')).toEqual({ kind: 'boundary-mismatch' });
  });

  it('uses automatic selection only when exactly one workspace session is available', () => {
    expect(selectRefreshCookie({ [REFRESH_COOKIE_NAMES.client]: 'client-token' }, 'auto', null)).toMatchObject({ boundary: 'client' });
    expect(selectRefreshCookie({ [REFRESH_COOKIE_NAMES.staff]: 'staff-token' }, 'auto', null)).toMatchObject({ boundary: 'staff' });
    expect(selectRefreshCookie({
      [REFRESH_COOKIE_NAMES.client]: 'client-token',
      [REFRESH_COOKIE_NAMES.staff]: 'staff-token',
    }, 'auto', null)).toEqual({ kind: 'ambiguous' });
  });

  it('keeps the legacy single-cookie protocol available to older frontend bundles', () => {
    expect(selectRefreshCookie({ [LEGACY_REFRESH_COOKIE_NAME]: 'legacy-token' }, null, 'staff')).toMatchObject({
      kind: 'selected', boundary: 'staff', cookieName: LEGACY_REFRESH_COOKIE_NAME, token: 'legacy-token', source: 'legacy',
    });
  });
});
