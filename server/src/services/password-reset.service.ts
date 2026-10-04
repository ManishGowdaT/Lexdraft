import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/errorHandler';
import { sendPasswordResetEmail } from './email.service';

const RESET_EXPIRY_MINUTES = 30;
const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

export async function requestPasswordReset(email: string, frontendBaseUrl: string) {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (!user || user.accountStatus !== 'active') {
    await bcrypt.compare('not-a-password', '$2b$12$zZK59u0RkSnRj6DAzMkmwuxH0gvDPNKe35FW8g7anOylz.Ki3TPsa');
    return;
  }

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + RESET_EXPIRY_MINUTES * 60_000);
  await prisma.$transaction(async tx => {
    await tx.passwordReset.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } });
    await tx.passwordReset.create({ data: { userId: user.id, email: user.email, tokenHash: hashToken(token), expiresAt } });
  });
  const resetLink = `${frontendBaseUrl}/reset-password/${token}`;
  await sendPasswordResetEmail(user.email, user.name, resetLink, RESET_EXPIRY_MINUTES);
}

export async function validateResetToken(token: string) {
  const record = await prisma.passwordReset.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!record || !record.userId || record.usedAt || record.expiresAt <= new Date()) {
    throw new AppError('This reset link is invalid or expired. Please request a new one.', 400);
  }
  return record;
}

export async function resetPassword(token: string, newPassword: string) {
  const record = await validateResetToken(token);
  const userId = record.userId!;
  const passwordHash = await bcrypt.hash(newPassword, 12);
  const now = new Date();
  await prisma.$transaction(async tx => {
    const consumed = await tx.passwordReset.updateMany({
      where: { id: record.id, userId, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (consumed.count !== 1) throw new AppError('This reset link is invalid or expired. Please request a new one.', 400);

    const updated = await tx.user.updateMany({ where: { id: userId, email: record.email, accountStatus: 'active' }, data: { passwordHash, authVersion: { increment: 1 } } });
    if (updated.count !== 1) throw new AppError('This account is unavailable. Please contact support.', 403);
    await tx.passwordReset.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } });
    await tx.authSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
    await tx.refreshToken.deleteMany({ where: { userId } });
  });
}
