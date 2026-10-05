import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../config/env';

export interface AccessTokenPayload {
  userId: string;
  email: string;
  name: string;
  role: 'BOSS' | 'EMPLOYEE' | 'CLIENT';
  organizationId: string;
  sid?: string;
  authVersion?: number;
}

const TOKEN_ISSUER = 'lexdraft-api';
const TOKEN_AUDIENCE = 'lexdraft-client';

const verifyToken = (token: string, secret: string): AccessTokenPayload => {
  const decoded = jwt.decode(token);
  if (!decoded || typeof decoded !== 'object') throw new jwt.JsonWebTokenError('Invalid token payload.');
  const isCurrent = decoded.iss === TOKEN_ISSUER;
  if (!isCurrent && decoded.iss !== undefined) throw new jwt.JsonWebTokenError('Invalid token issuer.');
  const verified = jwt.verify(token, secret, {
    algorithms: ['HS256'],
    ...(isCurrent ? { issuer: TOKEN_ISSUER, audience: TOKEN_AUDIENCE } : {})
  });
  if (!verified || typeof verified !== 'object' ||
      typeof verified.userId !== 'string' || typeof verified.email !== 'string' ||
      typeof verified.name !== 'string' || typeof verified.organizationId !== 'string' ||
      !['BOSS', 'EMPLOYEE', 'CLIENT'].includes(verified.role)) {
    throw new jwt.JsonWebTokenError('Invalid token claims.');
  }
  if (isCurrent && (typeof verified.sid !== 'string' || !Number.isInteger(verified.authVersion))) {
    throw new jwt.JsonWebTokenError('Invalid session claims.');
  }
  return verified as unknown as AccessTokenPayload;
};

/**
 * Signs a short-lived JWT access token (15 minutes).
 */
export const signAccessToken = (payload: AccessTokenPayload): string => {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: '15m', algorithm: 'HS256', issuer: TOKEN_ISSUER, audience: TOKEN_AUDIENCE });
};

/**
 * Signs a long-lived JWT refresh token (7 days).
 */
export const signRefreshToken = (payload: AccessTokenPayload): string => {
  return jwt.sign(
    { ...payload, jti: crypto.randomUUID() },
    env.JWT_REFRESH_SECRET,
    { expiresIn: '7d', algorithm: 'HS256', issuer: TOKEN_ISSUER, audience: TOKEN_AUDIENCE }
  );
};

/**
 * Verifies and decodes an access token. Throws if invalid or expired.
 */
export const verifyAccessToken = (token: string): AccessTokenPayload => {
  return verifyToken(token, env.JWT_ACCESS_SECRET);
};

/**
 * Verifies and decodes a refresh token. Throws if invalid or expired.
 */
export const verifyRefreshToken = (token: string): AccessTokenPayload => {
  return verifyToken(token, env.JWT_REFRESH_SECRET);
};

/**
 * Generates a cryptographically secure opaque token string.
 * Used as the raw refresh token stored in the httpOnly cookie.
 */
export const generateOpaqueToken = (): string => {
  return crypto.randomBytes(64).toString('hex');
};

/**
 * Returns a SHA-256 hash of the raw token for safe DB storage.
 * Only the hash is stored — the raw token is never persisted.
 */
export const hashToken = (token: string): string => {
  return crypto.createHash('sha256').update(token).digest('hex');
};
