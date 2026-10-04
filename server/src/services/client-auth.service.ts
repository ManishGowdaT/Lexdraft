import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { UserRole } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { AppError } from '../middlewares/errorHandler';
import { hashToken } from '../utils/tokens';
import { sendClientVerificationEmail } from './email.service';

const VERIFICATION_EXPIRY_MINUTES = 60 * 24;
const BCRYPT_COST = 12;
const DUMMY_BCRYPT_HASH = '$2b$12$zZK59u0RkSnRj6DAzMkmwuxH0gvDPNKe35FW8g7anOylz.Ki3TPsa';
const GENERIC_REGISTRATION_MESSAGE = 'If the address can be used for a Client account, a verification email will be sent.';

const getClientVerificationLink = (token: string): string => {
  const configured = env.FRONTEND_URL || (env.NODE_ENV === 'production' ? 'https://lexdraft-frontend.onrender.com' : 'http://localhost:5173');
  let base: URL;
  try { base = new URL(configured); } catch { throw new AppError('Client signup is not configured.', 503); }
  if ((env.NODE_ENV === 'production' && base.protocol !== 'https:') || !['http:', 'https:'].includes(base.protocol)) {
    throw new AppError('Client signup is not configured.', 503);
  }
  return `${base.origin}/client/verify-email#${token}`;
};

const createVerification = async (userId: string, email: string, name: string): Promise<void> => {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + VERIFICATION_EXPIRY_MINUTES * 60_000);
  await prisma.$transaction(async tx => {
    await tx.emailVerification.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } });
    await tx.emailVerification.create({ data: { userId, tokenHash: hashToken(token), expiresAt } });
  });
  const delivery = await sendClientVerificationEmail(email, name, getClientVerificationLink(token), VERIFICATION_EXPIRY_MINUTES);
  if (delivery?.success === false) console.error('Client verification email could not be delivered.', { userId });
};

export async function registerClientAccount(input: { name: string; email: string; password: string }) {
  // Pay the same password-hash cost even when signup is disabled, so this
  // endpoint does not become a deployment-state oracle.
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);
  const organizationId = env.CLIENT_SIGNUP_ORGANIZATION_ID;
  if (!organizationId) throw new AppError('Client registration is temporarily unavailable.', 503);

  const organization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { id: true } });
  if (!organization) {
    await bcrypt.compare(input.password, DUMMY_BCRYPT_HASH);
    throw new AppError('Client registration is temporarily unavailable.', 503);
  }

  // Hash before the existence branch so duplicate-address attempts do not take
  // the cheap path and can never replace an existing account's password.
  const email = input.email.toLowerCase().trim();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) await bcrypt.compare(input.password, existing.passwordHash || DUMMY_BCRYPT_HASH);
  if (existing) {
    if (existing.role !== UserRole.CLIENT || existing.accountStatus !== 'pending' || existing.emailVerifiedAt) {
      await bcrypt.compare(input.password, DUMMY_BCRYPT_HASH);
    }
    if (existing.role === UserRole.CLIENT && existing.accountStatus === 'pending' && !existing.emailVerifiedAt) {
      await createVerification(existing.id, existing.email, existing.name);
    }
    return { message: GENERIC_REGISTRATION_MESSAGE };
  }

  let user;
  try {
    user = await prisma.user.create({
      data: {
        organizationId,
        email,
        name: input.name.trim(),
        title: 'Client',
        role: UserRole.CLIENT,
        passwordHash,
        accountStatus: 'pending',
        emailVerifiedAt: null,
        canInviteClients: false,
        canDownloadDocuments: false,
      },
      select: { id: true, email: true, name: true },
    });
  } catch (error) {
    if ((error as { code?: string }).code === 'P2002') return { message: GENERIC_REGISTRATION_MESSAGE };
    throw error;
  }

  try {
    await createVerification(user.id, user.email, user.name);
  } catch (error) {
    // Leave the account pending. A public resend can safely issue a new link.
    console.error('Client verification dispatch failed.', { userId: user.id, error: error instanceof Error ? error.message : 'unknown' });
  }
  return { message: GENERIC_REGISTRATION_MESSAGE };
}

export async function resendClientVerification(emailInput: string): Promise<void> {
  const email = emailInput.toLowerCase().trim();
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true, name: true, role: true, accountStatus: true, emailVerifiedAt: true } });
  if (user?.role === UserRole.CLIENT && user.accountStatus === 'pending' && !user.emailVerifiedAt) {
    try { await createVerification(user.id, user.email, user.name); }
    catch (error) { console.error('Client verification resend failed.', { userId: user.id, error: error instanceof Error ? error.message : 'unknown' }); }
  }
}

export async function verifyClientEmail(rawToken: string): Promise<void> {
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  await prisma.$transaction(async tx => {
    const record = await tx.emailVerification.findUnique({ where: { tokenHash }, include: { user: true } });
    if (!record || record.usedAt || record.expiresAt <= now || record.user.role !== UserRole.CLIENT || record.user.accountStatus !== 'pending' || record.user.emailVerifiedAt) {
      throw new AppError('This verification link is invalid or expired. Request a new email.', 400);
    }
    const consumed = await tx.emailVerification.updateMany({ where: { id: record.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
    if (consumed.count !== 1) throw new AppError('This verification link is invalid or expired. Request a new email.', 400);
    const activated = await tx.user.updateMany({
      where: { id: record.userId, role: UserRole.CLIENT, accountStatus: 'pending', emailVerifiedAt: null },
      data: { emailVerifiedAt: now, accountStatus: 'active' },
    });
    if (activated.count !== 1) throw new AppError('This account cannot be activated. Contact support.', 403);
  });
}
