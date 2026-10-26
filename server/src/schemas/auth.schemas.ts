import { z } from 'zod';
import { requiredTypeError } from './zod-compat';

export const loginSchema = z.object({
  email: z
    .string(requiredTypeError('string', 'Email is required.'))
    .email('Must be a valid email address.')
    .toLowerCase()
    .trim(),
  password: z
    .string(requiredTypeError('string', 'Password is required.'))
    .min(6, 'Password must be at least 6 characters.'),
  expectedRole: z.enum(['BOSS', 'EMPLOYEE', 'CLIENT']).optional(),
});

const passwordPolicy = z.string()
  .min(15, 'Password must be at least 15 characters.')
  .refine(value => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be no more than 72 UTF-8 bytes.');

export const clientRegistrationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().email().trim().toLowerCase().max(254),
  password: passwordPolicy,
}).strict();

export const emailVerificationSchema = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/i) }).strict();
export const resendVerificationSchema = z.object({ email: z.string().email().trim().toLowerCase().max(254) }).strict();
export const resetPasswordSchema = z.object({ password: passwordPolicy }).strict();
export const forgotPasswordSchema = z.object({ email: z.string().email().trim().toLowerCase().max(254) }).strict();

export type LoginInput = z.infer<typeof loginSchema>;
