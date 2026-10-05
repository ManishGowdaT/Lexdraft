import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, AccessTokenPayload } from '../utils/tokens';
import { AppError } from './errorHandler';
import { prisma } from '../lib/prisma';

// Extend Express Request to carry the authenticated user payload
declare global {
  namespace Express {
    interface Request {
      user?: AccessTokenPayload;
    }
  }
}

/**
 * Verifies the JWT access token from the Authorization header.
 * Attaches the decoded payload to req.user.
 * Returns 401 if the token is missing, malformed, or expired.
 */
export const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('Authentication required. Please log in.', 401));
  }

  const token = authHeader.split(' ')[1];

  let payload: AccessTokenPayload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    // Only JWT verification failures are authentication failures. Keep database
    // lookups below outside this catch so an outage is not mislabeled as 401.
    const error = err as { name?: string };
    if (error.name === 'TokenExpiredError') {
      return next(new AppError('Session expired. Please refresh your token.', 401));
    }
    return next(new AppError('Invalid authentication token.', 401));
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: payload.userId }, select: { organizationId: true, accountStatus: true, role: true, emailVerifiedAt: true, authVersion: true } });
    if (!user || user.organizationId !== payload.organizationId || user.accountStatus !== 'active') {
      return next(new AppError('This workspace account is no longer active. Please contact your firm administrator.', 401));
    }
    if (user.role === 'CLIENT' && !user.emailVerifiedAt) {
      return next(new AppError('Email verification is required before accessing this account.', 403));
    }
    if (payload.role !== user.role) {
      return next(new AppError('Account permissions changed. Please sign in again.', 401));
    }
    if (payload.sid) {
      if (payload.authVersion !== user.authVersion) {
        return next(new AppError('Session has been revoked. Please sign in again.', 401));
      }
      const session = await prisma.authSession.findUnique({ where: { id: payload.sid } });
      if (!session || session.userId !== payload.userId || session.revokedAt || session.expiresAt <= new Date()) {
        return next(new AppError('Session has expired. Please sign in again.', 401));
      }
    } else if (user.role === 'CLIENT') {
      return next(new AppError('A current secure session is required.', 401));
    }
    // Role is current server state, not an authorization claim from a possibly
    // stale access token. This also makes role changes take effect immediately.
    req.user = { ...payload, role: user.role };
  } catch (err) {
    return next(err);
  }
  next();
};
