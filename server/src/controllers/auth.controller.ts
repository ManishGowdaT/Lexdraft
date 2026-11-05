import { Request, Response, NextFunction } from 'express';
import {
  loginUser,
  refreshUserSession,
  logoutUser,
  getRefreshTokenSessionInfo,
  refreshTokensShareSession,
  getCurrentUser,
  listOrganizationUsers,
  updateUserActionPermissions,
  updateOrganizationLawyerLimit,
  removeOrganizationLawyer
} from '../services/auth.service';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { ocrReadiness } from '../services/pdf-extraction/ocrReadiness.service';
import { AppError } from '../middlewares/errorHandler';
import { AUTH_SESSION_BOUNDARY_HEADER, getAuthSessionBoundary } from '../../../shared/authSessionBoundary';
import {
  LEGACY_REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_NAMES,
  parseAuthSessionBoundaryRequest,
  selectRefreshCookie,
  type RefreshCookieSelection,
} from '../auth/refreshCookiePolicy';

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  // sameSite must be 'none' in production because frontend and backend are on different
  // subdomains (lexdraft-frontend.onrender.com vs lexdraft-qgb1.onrender.com).
  // 'strict' blocks cross-origin cookies entirely, causing all API calls to fail with 401.
  sameSite: (env.NODE_ENV === 'production' ? 'none' : 'strict') as 'none' | 'strict',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days in ms
};

const CLEAR_COOKIE_OPTIONS = {
  httpOnly: COOKIE_OPTIONS.httpOnly,
  secure: COOKIE_OPTIONS.secure,
  sameSite: COOKIE_OPTIONS.sameSite,
  path: COOKIE_OPTIONS.path,
};

const clearRefreshCookie = (res: Response, cookieName: string): void => {
  res.clearCookie(cookieName, CLEAR_COOKIE_OPTIONS);
};

const getBoundaryRequest = (req: Request) => {
  const parsed = parseAuthSessionBoundaryRequest(req.get(AUTH_SESSION_BOUNDARY_HEADER));
  if (parsed === 'invalid') throw new AppError('Invalid workspace session selector.', 400);
  return parsed;
};

const getRefreshCookieSelection = async (
  req: Request,
  boundaryRequest: ReturnType<typeof getBoundaryRequest>,
  includeLegacyInfo = false,
) => {
  const legacyToken = req.cookies[LEGACY_REFRESH_COOKIE_NAME] as string | undefined;
  const hasClientCookie = Boolean(req.cookies[REFRESH_COOKIE_NAMES.client]);
  const hasStaffCookie = Boolean(req.cookies[REFRESH_COOKIE_NAMES.staff]);
  const needsLegacyRole = includeLegacyInfo || boundaryRequest === null ||
    (boundaryRequest === 'auto' && !hasClientCookie && !hasStaffCookie) ||
    (boundaryRequest !== null && boundaryRequest !== 'auto' && !req.cookies[REFRESH_COOKIE_NAMES[boundaryRequest]]);
  const legacyInfo = legacyToken && needsLegacyRole ? await getRefreshTokenSessionInfo(legacyToken) : null;
  return {
    legacyToken,
    legacyInfo,
    selection: selectRefreshCookie(req.cookies, boundaryRequest, legacyInfo?.boundary ?? null),
  };
};

const throwForCookieSelection = (kind: string): never => {
  if (kind === 'ambiguous') throw new AppError('Choose a workspace before restoring your session.', 409);
  if (kind === 'boundary-mismatch') throw new AppError('This session belongs to a different workspace. Please sign in there first.', 403);
  if (kind === 'unrecognized-legacy') throw new AppError('The saved session is no longer valid. Please sign in again.', 401);
  throw new AppError('No refresh token found. Please log in.', 401);
};

const requireSelectedRefreshCookie = (selection: RefreshCookieSelection) => {
  if (selection.kind === 'selected') return selection;
  return throwForCookieSelection(selection.kind);
};

/**
 * POST /api/auth/login
 * Authenticates user, returns access token in body, refresh token in httpOnly cookie.
 */
export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, password, expectedRole } = req.body;
    const boundaryRequest = getBoundaryRequest(req);
    const legacyToken = req.cookies[LEGACY_REFRESH_COOKIE_NAME] as string | undefined;
    // Use the database record's current role, not the role claim embedded in
    // an older signed token, to decide whether this login may retire the cookie.
    const legacySessionInfo = boundaryRequest !== null && legacyToken
      ? await getRefreshTokenSessionInfo(legacyToken)
      : null;
    const legacyBoundary = legacySessionInfo?.boundary ?? null;
    const { accessToken, refreshToken, user } = await loginUser(email, password, expectedRole);
    const boundary = getAuthSessionBoundary(user.role);
    if (!boundary) throw new AppError('The account role is not supported.', 403);

    if (boundaryRequest === null) {
      // Older frontend bundles do not send the selector header. Preserve their
      // single-session flow until they refresh onto the boundary-aware client.
      res.cookie(LEGACY_REFRESH_COOKIE_NAME, refreshToken, COOKIE_OPTIONS);
    } else {
      // Retire only a legacy cookie in the same workspace. A legacy Client
      // cookie must remain migratable when a staff member signs in (and vice versa).
      if (legacyToken && (!legacyBoundary || legacyBoundary === boundary)) {
        clearRefreshCookie(res, LEGACY_REFRESH_COOKIE_NAME);
      }
      res.cookie(REFRESH_COOKIE_NAMES[boundary], refreshToken, COOKIE_OPTIONS);
    }

    res.status(200).json({
      status: 'success',
      data: { accessToken, user }
    });
    // Fire after successful sign-in; OCR availability must never delay login.
    void ocrReadiness.warmUp();
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/auth/refresh
 * Reads the httpOnly refresh token cookie, rotates the session,
 * and returns a new access token.
 */
export const refresh = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const boundaryRequest = getBoundaryRequest(req);
    const { legacyToken, selection } = await getRefreshCookieSelection(req, boundaryRequest);
    const selected = requireSelectedRefreshCookie(selection);
    const legacySharesSession = legacyToken
      ? await refreshTokensShareSession(selected.token, legacyToken)
      : false;

    const { accessToken, newRefreshToken } = await refreshUserSession(selected.token, selected.boundary);

    // Rotate only the selected workspace cookie. During a rolling migration,
    // keep a legacy cookie in sync only when it belongs to this same session.
    res.cookie(selected.cookieName, newRefreshToken, COOKIE_OPTIONS);
    if (selected.source === 'legacy') {
      if (selected.cookieName !== LEGACY_REFRESH_COOKIE_NAME) {
        res.cookie(LEGACY_REFRESH_COOKIE_NAME, newRefreshToken, COOKIE_OPTIONS);
      }
      if (selected.cookieName === LEGACY_REFRESH_COOKIE_NAME) {
        res.cookie(REFRESH_COOKIE_NAMES[selected.boundary], newRefreshToken, COOKIE_OPTIONS);
      }
    } else if (legacySharesSession) {
      res.cookie(LEGACY_REFRESH_COOKIE_NAME, newRefreshToken, COOKIE_OPTIONS);
    }

    res.status(200).json({
      status: 'success',
      data: { accessToken }
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/auth/logout
 * Revokes the refresh token from the DB and clears the cookie.
 */
export const logout = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const boundaryRequest = getBoundaryRequest(req);
    const { legacyToken, selection } = await getRefreshCookieSelection(req, boundaryRequest, true);
    if (selection.kind === 'ambiguous' || selection.kind === 'boundary-mismatch') throwForCookieSelection(selection.kind);

    if (selection.kind === 'selected') {
      const legacyInfo = legacyToken ? await getRefreshTokenSessionInfo(legacyToken) : null;
      const legacyMatchesBoundary = legacyInfo?.boundary === selection.boundary;
      const [legacySharesSession, boundaryCookieSharesSession] = await Promise.all([
        legacyToken && selection.cookieName !== LEGACY_REFRESH_COOKIE_NAME
          ? refreshTokensShareSession(selection.token, legacyToken)
          : Promise.resolve(selection.source === 'legacy'),
        selection.source === 'legacy'
          ? refreshTokensShareSession(selection.token, req.cookies[REFRESH_COOKIE_NAMES[selection.boundary]] || '')
          : Promise.resolve(false),
      ]);
      const selectedInfo = await getRefreshTokenSessionInfo(selection.token);
      if (selectedInfo && selectedInfo.boundary !== selection.boundary) {
        throw new AppError('This session belongs to a different workspace. Please sign in there first.', 403);
      }
      // Clear browser credentials even if server revocation later fails. The
      // client reports that failure, and a reload cannot silently restore it.
      clearRefreshCookie(res, selection.cookieName);
      if (legacyMatchesBoundary || legacySharesSession || selection.source === 'legacy') {
        clearRefreshCookie(res, LEGACY_REFRESH_COOKIE_NAME);
      }
      if (boundaryCookieSharesSession) clearRefreshCookie(res, REFRESH_COOKIE_NAMES[selection.boundary]);
      await logoutUser(selection.token);
      if (legacyMatchesBoundary && legacyToken && legacyToken !== selection.token) {
        await logoutUser(legacyToken);
      }
    } else {
      // Idempotent sign-out: clear only the requested partition. Keep a legacy
      // token for another role untouched when its persisted role says it belongs there.
      if (boundaryRequest && boundaryRequest !== 'auto') clearRefreshCookie(res, REFRESH_COOKIE_NAMES[boundaryRequest]);
      else if (boundaryRequest === null || selection.kind === 'unrecognized-legacy') clearRefreshCookie(res, LEGACY_REFRESH_COOKIE_NAME);
    }

    res.status(200).json({
      status: 'success',
      message: 'Logged out successfully.'
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile data from the database.
 */
export const me = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const user = await getCurrentUser(userId);

    res.status(200).json({
      status: 'success',
      data: { user }
    });
    // A restored browser session loads this profile without calling login.
    void ocrReadiness.warmUp();
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/auth/users
 * Returns list of all users/lawyers in the same organization.
 */
export const getUsers = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const orgId = req.user!.organizationId;
    const users = await listOrganizationUsers(orgId);

    res.status(200).json({
      status: 'success',
      data: { users }
    });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/auth/users/:id/action-permissions — partner-managed lawyer controls. */
export const patchUserActionPermissions = async (
  req: Request, res: Response, next: NextFunction
): Promise<void> => {
  try {
    const { canInviteClients, canDownloadDocuments } = req.body || {};
    if (typeof canInviteClients !== 'boolean' || typeof canDownloadDocuments !== 'boolean') {
      throw new AppError('Both action permissions must be boolean.', 400);
    }
    const user = await updateUserActionPermissions(req.params.id, req.user!.organizationId, { canInviteClients, canDownloadDocuments });
    res.status(200).json({ status: 'success', data: { user } });
  } catch (err) { next(err); }
};

export const patchOrganizationLawyerLimit = async (
  req: Request, res: Response, next: NextFunction
): Promise<void> => {
  try {
    const lawyerLimit = Number(req.body?.lawyerLimit);
    if (!Number.isInteger(lawyerLimit) || lawyerLimit < 0 || lawyerLimit > 100000) {
      throw new AppError('Lawyer limit must be a whole number from 0 to 100000.', 400);
    }
    const organization = await updateOrganizationLawyerLimit(req.user!.organizationId, lawyerLimit);
    res.status(200).json({ status: 'success', data: { organization } });
  } catch (err) { next(err); }
};

/** GET /api/auth/organization/pickup-location - Partner-only firm pickup settings. */
export const getOrganizationPickupLocation = async (
  req: Request, res: Response, next: NextFunction
): Promise<void> => {
  try {
    const organization = await prisma.organization.findUnique({
      where: { id: req.user!.organizationId },
      select: { pickupAddress: true, pickupContactName: true, pickupContactPhone: true, pickupInstructions: true }
    });
    if (!organization) throw new AppError('Organization not found.', 404);
    res.status(200).json({ status: 'success', data: { pickupLocation: organization } });
  } catch (err) { next(err); }
};

/** PATCH /api/auth/organization/pickup-location - configure or disable client self-pickup. */
export const patchOrganizationPickupLocation = async (
  req: Request, res: Response, next: NextFunction
): Promise<void> => {
  try {
    const address = typeof req.body?.pickupAddress === 'string' ? req.body.pickupAddress.trim() : '';
    const contactName = typeof req.body?.pickupContactName === 'string' ? req.body.pickupContactName.trim() : '';
    const contactPhone = typeof req.body?.pickupContactPhone === 'string' ? req.body.pickupContactPhone.trim() : '';
    const instructions = typeof req.body?.pickupInstructions === 'string' ? req.body.pickupInstructions.trim() : '';
    const empty = !address && !contactName && !contactPhone && !instructions;
    if (!empty) {
      if (address.length < 10 || address.length > 1000) throw new AppError('Enter a complete pickup address (10 to 1000 characters).', 422);
      if (contactName.length < 2 || contactName.length > 120) throw new AppError('Enter a pickup contact name.', 422);
      if (!/^[0-9+()\-\s]{7,15}$/.test(contactPhone)) throw new AppError('Enter a valid pickup contact phone number.', 422);
      if (instructions.length > 500) throw new AppError('Pickup instructions cannot exceed 500 characters.', 422);
    }
    const organization = await prisma.organization.update({
      where: { id: req.user!.organizationId },
      data: empty
        ? { pickupAddress: null, pickupContactName: null, pickupContactPhone: null, pickupInstructions: null }
        : { pickupAddress: address, pickupContactName: contactName, pickupContactPhone: contactPhone, pickupInstructions: instructions || null },
      select: { pickupAddress: true, pickupContactName: true, pickupContactPhone: true, pickupInstructions: true }
    });
    res.status(200).json({ status: 'success', data: { pickupLocation: organization } });
  } catch (err) { next(err); }
};

/** DELETE /api/auth/users/:id — safely removes a lawyer from the workspace. */
export const deleteOrganizationLawyer = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await removeOrganizationLawyer(req.params.id, req.user!.userId, req.user!.organizationId);
    res.status(200).json({ status: 'success', message: 'Lawyer removed from the workspace.', data: { user } });
  } catch (err) { next(err); }
};
