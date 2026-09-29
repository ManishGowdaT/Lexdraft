import bcrypt from 'bcrypt';
import { AppError } from '../middlewares/errorHandler';
import { prisma } from '../lib/prisma';
import {
  findUserByEmail,
  findUserById,
  createRefreshToken,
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
  AccessTokenPayload
} from '../utils/tokens';

const REFRESH_TOKEN_EXPIRY_DAYS = 7;

/**
 * Validates credentials and returns a new access token + opaque refresh token.
 * Throws 401 if email or password does not match.
 */
export const loginUser = async (
  email: string,
  password: string,
  expectedRole?: 'BOSS' | 'EMPLOYEE'
): Promise<{ accessToken: string; refreshToken: string; user: Record<string, unknown> }> => {
  const user = await findUserByEmail(email.toLowerCase().trim());
  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (user.accountStatus !== 'active') {
    throw new AppError('This workspace account has been removed. Please contact your firm administrator.', 403);
  }

  const passwordMatch = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (expectedRole && user.role !== expectedRole) {
    throw new AppError('Invalid email or password.', 401);
  }

  const payload: AccessTokenPayload = {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role as 'BOSS' | 'EMPLOYEE',
    organizationId: user.organizationId
  };

  const accessToken = signAccessToken(payload);
  const rawRefreshToken = signRefreshToken(payload);

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRY_DAYS);
  await createRefreshToken(user.id, rawRefreshToken, expiresAt);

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
      organizationId: user.organizationId,
      canInviteClients: user.canInviteClients,
      canDownloadDocuments: user.canDownloadDocuments
    }
  };
};

/**
 * Validates a raw refresh token from the httpOnly cookie.
 * Rotates the token (deletes old, creates new) and returns a new access token.
 * Throws 401 if the token is missing, not found in DB, or expired.
 */
export const refreshUserSession = async (
  rawRefreshToken: string
): Promise<{ accessToken: string; newRefreshToken: string }> => {
  const record = await findRefreshToken(rawRefreshToken);

  if (!record) {
    throw new AppError('Invalid or expired refresh token. Please log in again.', 401);
  }

  if (record.expiresAt < new Date()) {
    // Clean up the expired record
    await deleteRefreshToken(rawRefreshToken);
    throw new AppError('Session expired. Please log in again.', 401);
  }

  // Verify the token signature as an additional integrity check
  try {
    verifyRefreshToken(rawRefreshToken);
  } catch {
    await deleteRefreshToken(rawRefreshToken);
    throw new AppError('Invalid refresh token. Please log in again.', 401);
  }

  const user = record.user;

  if (user.accountStatus !== 'active') {
    await deleteAllRefreshTokensForUser(user.id);
    throw new AppError('This workspace account has been removed. Please contact your firm administrator.', 403);
  }

  const payload: AccessTokenPayload = {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role as 'BOSS' | 'EMPLOYEE',
    organizationId: user.organizationId
  };

  // Token rotation — delete old, issue new
  await deleteRefreshToken(rawRefreshToken);
  const newRawRefreshToken = signRefreshToken(payload);
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRY_DAYS);
  await createRefreshToken(user.id, newRawRefreshToken, expiresAt);

  const accessToken = signAccessToken(payload);

  return { accessToken, newRefreshToken: newRawRefreshToken };
};

/**
 * Revokes the current session by deleting the refresh token from the DB.
 */
export const logoutUser = async (rawRefreshToken: string): Promise<void> => {
  await deleteRefreshToken(rawRefreshToken);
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

  const org = await prisma.organization.findUnique({
    where: { id: user.organizationId }
  });

  if (!org) {
    throw new AppError('Organization not found.', 404);
  }

  const actualMemberCount = await prisma.user.count({
    where: { organizationId: user.organizationId, accountStatus: 'active' }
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
    totalMembers: await prisma.user.count({ where: { organizationId, accountStatus: 'active' } }),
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
