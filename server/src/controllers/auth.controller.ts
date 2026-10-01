import { Request, Response, NextFunction } from 'express';
import {
  loginUser,
  refreshUserSession,
  logoutUser,
  getCurrentUser,
  listOrganizationUsers,
  updateUserActionPermissions,
  updateOrganizationLawyerLimit,
  removeOrganizationLawyer
} from '../services/auth.service';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/errorHandler';

const COOKIE_NAME = 'lexdraft_refresh_token';

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  // sameSite must be 'none' in production because frontend and backend are on different
  // subdomains (lexdraft-frontend.onrender.com vs lexdraft-qgb1.onrender.com).
  // 'strict' blocks cross-origin cookies entirely, causing all API calls to fail with 401.
  sameSite: (env.NODE_ENV === 'production' ? 'none' : 'strict') as 'none' | 'strict',
  maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days in ms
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
    const { email, password, isSwitch, expectedRole } = req.body;
    const { accessToken, refreshToken, user } = await loginUser(email, password, expectedRole);

    res.cookie(COOKIE_NAME, refreshToken, COOKIE_OPTIONS);

    if (isSwitch) {
      await prisma.activityLog.create({
        data: {
          userId: (user as any).id,
          action: 'ACCOUNT_SWITCH_LOGIN',
          entityType: 'user',
          entityId: (user as any).id,
          entityName: (user as any).name,
          details: `Account switch successful: switched to ${(user as any).email}`,
          organizationId: (user as any).organizationId,
        }
      });
    }

    res.status(200).json({
      status: 'success',
      data: { accessToken, user }
    });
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
    const rawRefreshToken: string | undefined = req.cookies[COOKIE_NAME];

    if (!rawRefreshToken) {
      res.status(401).json({
        status: 'error',
        message: 'No refresh token found. Please log in.'
      });
      return;
    }

    const { accessToken, newRefreshToken } = await refreshUserSession(rawRefreshToken);

    // Rotate the cookie with the new refresh token
    res.cookie(COOKIE_NAME, newRefreshToken, COOKIE_OPTIONS);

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
    const rawRefreshToken: string | undefined = req.cookies[COOKIE_NAME];

    if (rawRefreshToken) {
      await logoutUser(rawRefreshToken);
    }

    res.clearCookie(COOKIE_NAME, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: (env.NODE_ENV === 'production' ? 'none' : 'strict') as 'none' | 'strict'
    });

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
