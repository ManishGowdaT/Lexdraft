import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { UserRole } from '@prisma/client';
import { AppError } from '../middlewares/errorHandler';
import { prisma } from '../lib/prisma';
import {
  findUserByEmail,
  findUserById,
  findRefreshToken,
  deleteRefreshToken,
  deleteAllRefreshTokensForUser,
  findUsersByOrganization,
  updateUserActionPermissions as repoUpdateUserActionPermissions,
  suspendOrganizationLawyer
} from '../repositories/auth.repository';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
  AccessTokenPayload
} from '../utils/tokens';
import { getAuthSessionBoundary, type AuthSessionBoundary } from '../../../shared/authSessionBoundary';

const REFRESH_TOKEN_EXPIRY_DAYS = 7;

/**
 * Validates credentials and returns a new access token + opaque refresh token.
 * Throws 401 if email or password does not match.
 */
export const loginUser = async (
  email: string,
  password: string,
  expectedRole?: 'BOSS' | 'EMPLOYEE' | 'CLIENT'
): Promise<{ accessToken: string; refreshToken: string; user: Record<string, unknown> }> => {
  const user = await findUserByEmail(email.toLowerCase().trim());
  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (user.accountStatus !== 'active') {
    throw new AppError(user.role === UserRole.CLIENT && user.accountStatus === 'pending'
      ? 'Verify your email before signing in.'
      : 'This workspace account is unavailable. Please contact support.', 403);
  }

  const passwordMatch = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (expectedRole && user.role !== expectedRole) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (user.role === UserRole.CLIENT && !user.emailVerifiedAt) {
    throw new AppError('Verify your email before signing in.', 403);
  }

  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

  const payload: AccessTokenPayload = {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    organizationId: user.organizationId,
    sid: sessionId,
    authVersion: user.authVersion
  };

  const accessToken = signAccessToken(payload);
  const rawRefreshToken = signRefreshToken(payload);

  await prisma.$transaction(async (tx) => {
    await tx.authSession.create({ data: { id: sessionId, userId: user.id, expiresAt } });
    await tx.refreshToken.create({ data: { userId: user.id, sessionId, tokenHash: hashToken(rawRefreshToken), expiresAt } });
  });

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      title: user.title,
      avatarUrl: user.avatarUrl,
      status: user.status,
      ...(user.role === UserRole.CLIENT ? {} : {
        organizationId: user.organizationId,
        canInviteClients: user.canInviteClients,
        templateAccessMode: user.templateAccessMode, templateCategoryKeys: user.templateCategoryKeys, templateAccessRevision: user.templateAccessRevision,
    canDownloadDocuments: user.canDownloadDocuments
      })
    }
  };
};

/** Returns the server-recorded role boundary and session ID for cookie policy decisions. */
export const getRefreshTokenSessionInfo = async (
  rawRefreshToken: string,
): Promise<{ boundary: AuthSessionBoundary | null; sessionId: string | null } | null> => {
  const record = await findRefreshToken(rawRefreshToken);
  if (!record) return null;
  return {
    boundary: getAuthSessionBoundary(record.user.role),
    sessionId: record.sessionId,
  };
};

/** True only when two persisted refresh tokens belong to the same server session. */
export const refreshTokensShareSession = async (firstToken: string, secondToken: string): Promise<boolean> => {
  if (firstToken === secondToken) return true;
  const [first, second] = await Promise.all([
    getRefreshTokenSessionInfo(firstToken),
    getRefreshTokenSessionInfo(secondToken),
  ]);
  return Boolean(first?.sessionId && second?.sessionId && first.sessionId === second.sessionId);
};

/**
 * Validates a raw refresh token from the httpOnly cookie.
 * Rotates the token (deletes old, creates new) and returns a new access token.
 * Throws 401 if the token is missing, not found in DB, or expired.
 */
export const refreshUserSession = async (
  rawRefreshToken: string,
  expectedBoundary?: AuthSessionBoundary,
): Promise<{ accessToken: string; newRefreshToken: string }> => {
  const record = await findRefreshToken(rawRefreshToken);

  if (!record) {
    throw new AppError('Invalid or expired refresh token. Please log in again.', 401);
  }

  // Check the requested cookie partition against the database role before any
  // replay-detection cleanup can revoke a session from another workspace.
  if (expectedBoundary && getAuthSessionBoundary(record.user.role) !== expectedBoundary) {
    throw new AppError('This session belongs to a different workspace. Please sign in there first.', 403);
  }

  if (record.usedAt) {
    const recentlyRotated = Date.now() - record.usedAt.getTime() <= 10_000;
    if (recentlyRotated) throw new AppError('Session refresh is already in progress. Retry shortly.', 409);
    if (record.sessionId) {
      await prisma.$transaction(async tx => {
        await tx.authSession.updateMany({ where: { id: record.sessionId!, revokedAt: null }, data: { revokedAt: new Date() } });
        await tx.refreshToken.deleteMany({ where: { sessionId: record.sessionId } });
      });
    } else {
      await prisma.$transaction(async tx => {
        await tx.user.update({ where: { id: record.userId }, data: { authVersion: { increment: 1 } } });
        await tx.refreshToken.deleteMany({ where: { userId: record.userId } });
      });
    }
    throw new AppError('Refresh token reuse detected. Please sign in again.', 401);
  }

  if (record.expiresAt < new Date()) {
    // Clean up the expired record
    await deleteRefreshToken(rawRefreshToken);
    throw new AppError('Session expired. Please log in again.', 401);
  }

  // Verify the token signature as an additional integrity check
  let tokenPayload: AccessTokenPayload;
  try {
    tokenPayload = verifyRefreshToken(rawRefreshToken);
    if (tokenPayload.userId !== record.userId || tokenPayload.organizationId !== record.user.organizationId ||
        (record.sessionId && tokenPayload.sid !== record.sessionId)) {
      throw new Error('Refresh token does not match its server-side record.');
    }
  } catch {
    await deleteRefreshToken(rawRefreshToken);
    throw new AppError('Invalid refresh token. Please log in again.', 401);
  }

  const user = record.user;
  if (tokenPayload.role !== user.role || tokenPayload.email !== user.email || tokenPayload.name !== user.name ||
      (record.sessionId && tokenPayload.authVersion !== user.authVersion) || (!record.sessionId && tokenPayload.sid)) {
    await deleteRefreshToken(rawRefreshToken);
    throw new AppError('Account permissions changed. Please sign in again.', 401);
  }

  if (user.accountStatus !== 'active' || (user.role === UserRole.CLIENT && !user.emailVerifiedAt)) {
    await deleteAllRefreshTokensForUser(user.id);
    throw new AppError(user.role === UserRole.CLIENT ? 'Email verification is required. Please verify your email first.' : 'This workspace account has been removed. Please contact your firm administrator.', 403);
  }

  if (record.sessionId && record.session && (record.session.userId !== user.id || record.session.revokedAt || record.session.expiresAt <= new Date())) {
    throw new AppError('Session has expired. Please sign in again.', 401);
  }
  if (user.role === UserRole.CLIENT && !record.sessionId) {
    throw new AppError('A current secure session is required. Please sign in again.', 401);
  }
  const sessionId = record.sessionId || crypto.randomUUID();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

  const payload: AccessTokenPayload = {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    organizationId: user.organizationId,
    sid: sessionId,
    authVersion: user.authVersion
  };

  const newRawRefreshToken = signRefreshToken(payload);
  const accessToken = signAccessToken(payload);

  try {
    await prisma.$transaction(async (tx) => {
      if (!record.sessionId) {
        await tx.authSession.create({ data: { id: sessionId, userId: user.id, expiresAt, lastUsedAt: now } });
      } else {
        // The session row is the serialization point for refresh and logout.
        // Lock and re-read it inside the transaction so a concurrent logout
        // cannot be overwritten by a refresh based on a stale preflight read.
        await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "AuthSession" WHERE "id" = ${sessionId} FOR UPDATE`;
        const session = await tx.authSession.findUnique({ where: { id: sessionId } });
        if (!session || session.userId !== user.id || session.revokedAt || session.expiresAt <= now) {
          throw new AppError('Session has expired. Please sign in again.', 401);
        }
      }
      const currentToken = await tx.refreshToken.findUnique({ where: { id: record.id } });
      if (!currentToken || currentToken.usedAt || currentToken.expiresAt <= now) {
        throw new AppError('Session refresh is already in progress. Retry shortly.', 409);
      }
      const consumed = await tx.refreshToken.updateMany({
        where: { id: record.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now, sessionId, replacedByTokenHash: hashToken(newRawRefreshToken) }
      });
      if (consumed.count !== 1) throw new AppError('Session refresh is already in progress. Retry shortly.', 409);
      await tx.refreshToken.create({ data: { userId: user.id, sessionId, tokenHash: hashToken(newRawRefreshToken), expiresAt } });
      if (record.sessionId) await tx.authSession.update({ where: { id: sessionId }, data: { lastUsedAt: now, expiresAt } });
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('Unable to refresh the session right now. Please retry shortly.', 503);
  }

  return { accessToken, newRefreshToken: newRawRefreshToken };
};

/**
 * Revokes the current session by deleting the refresh token from the DB.
 */
export const logoutUser = async (rawRefreshToken: string): Promise<void> => {
  const record = await findRefreshToken(rawRefreshToken);
  if (!record) return;
  await prisma.$transaction(async tx => {
    if (record.sessionId) {
      await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "AuthSession" WHERE "id" = ${record.sessionId} FOR UPDATE`;
      await tx.authSession.updateMany({ where: { id: record.sessionId, userId: record.userId, revokedAt: null }, data: { revokedAt: new Date() } });
      // Revoke every rotated token in this session, including a replacement
      // created immediately before this logout acquired the row lock.
      await tx.refreshToken.deleteMany({ where: { sessionId: record.sessionId } });
    } else {
      await tx.refreshToken.deleteMany({ where: { id: record.id, userId: record.userId } });
    }
  });
};

/**
 * Returns the current authenticated user's profile from the database.
 * Throws 404 if the user no longer exists.
 */
export const getCurrentUser = async (userId: string): Promise<Record<string, unknown>> => {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError('User not found.', 404);
  }
  if (user.accountStatus !== 'active') {
    throw new AppError('This workspace account has been removed. Please contact your firm administrator.', 403);
  }

  if (user.role === UserRole.CLIENT && !user.emailVerifiedAt) {
    throw new AppError('Email verification is required.', 403);
  }

  if (user.role === UserRole.CLIENT) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      title: user.title,
      avatarUrl: user.avatarUrl,
      status: user.status,
      canInviteClients: false,
      canDownloadDocuments: false
    };
  }

  const org = await prisma.organization.findUnique({ where: { id: user.organizationId } });
  if (!org) throw new AppError('Organization not found.', 404);
  const actualMemberCount = await prisma.user.count({
    where: { organizationId: user.organizationId, accountStatus: 'active', role: { in: ['BOSS', 'EMPLOYEE'] } }
  });

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    title: user.title,
    avatarUrl: user.avatarUrl,
    status: user.status,
    organizationId: user.organizationId,
    canInviteClients: user.canInviteClients,
    templateAccessMode: user.templateAccessMode, templateCategoryKeys: user.templateCategoryKeys, templateAccessRevision: user.templateAccessRevision,
    canDownloadDocuments: user.canDownloadDocuments,
    organization: {
      id: org.id,
      name: org.name,
      plan: org.plan,
      totalMembers: actualMemberCount,
      lawyerLimit: org.lawyerLimit
    }
  };
};

export const updateOrganizationLawyerLimit = async (organizationId: string, lawyerLimit: number): Promise<Record<string, unknown>> => {
  const organization = await prisma.organization.update({ where: { id: organizationId }, data: { lawyerLimit } });
  return {
    id: organization.id,
    name: organization.name,
    plan: organization.plan,
    totalMembers: await prisma.user.count({ where: { organizationId, accountStatus: 'active', role: { in: ['BOSS', 'EMPLOYEE'] } } }),
    lawyerLimit: organization.lawyerLimit
  };
};

/**
 * Lists all users belonging to the specified organization.
 */
export const listOrganizationUsers = async (organizationId: string): Promise<Record<string, unknown>[]> => {
  const users = await findUsersByOrganization(organizationId);
  return users.map(user => ({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    title: user.title,
    avatarUrl: user.avatarUrl,
    status: user.status,
    canInviteClients: user.canInviteClients,
    templateAccessMode: user.templateAccessMode, templateCategoryKeys: user.templateCategoryKeys, templateAccessRevision: user.templateAccessRevision,
    canDownloadDocuments: user.canDownloadDocuments
  }));
};

export const updateUserActionPermissions = async (
  targetUserId: string,
  organizationId: string,
  data: { canInviteClients: boolean; canDownloadDocuments: boolean }
): Promise<Record<string, unknown>> => {
  const user = await repoUpdateUserActionPermissions(targetUserId, organizationId, data);
  if (!user) throw new AppError('Lawyer not found in this organization.', 404);
  return {
    id: user.id, name: user.name, email: user.email, role: user.role,
    title: user.title, avatarUrl: user.avatarUrl, status: user.status,
    canInviteClients: user.canInviteClients,
    templateAccessMode: user.templateAccessMode, templateCategoryKeys: user.templateCategoryKeys, templateAccessRevision: user.templateAccessRevision,
    canDownloadDocuments: user.canDownloadDocuments
  };
};

/** Suspends a lawyer and revokes sessions while preserving their legal history. */
export const removeOrganizationLawyer = async (
  targetUserId: string,
  requestingUserId: string,
  organizationId: string
): Promise<Record<string, unknown>> => {
  if (targetUserId === requestingUserId) {
    throw new AppError('You cannot remove your own account.', 422);
  }

  const user = await suspendOrganizationLawyer(targetUserId, organizationId);
  if (!user) {
    throw new AppError('Active lawyer not found in this organization. Partner accounts cannot be removed here.', 404);
  }

  await prisma.activityLog.create({
    data: {
      userId: requestingUserId,
      action: 'LAWYER_REMOVED_FROM_WORKSPACE',
      entityType: 'user',
      entityId: user.id,
      entityName: user.name,
      details: `Lawyer ${user.name} was removed from the workspace. Their existing documents, tasks, and audit records were retained.`,
      organizationId
    }
  });

  return { id: user.id, name: user.name, email: user.email };
};
