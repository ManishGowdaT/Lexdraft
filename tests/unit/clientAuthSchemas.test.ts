import { describe, expect, it } from 'vitest';
import { clientRegistrationSchema, emailVerificationSchema, loginSchema, resetPasswordSchema } from '../../server/src/schemas/auth.schemas';

describe('Client authentication input boundaries', () => {
  it('accepts only public profile fields and rejects role or tenant selection', () => {
    const base = { name: 'A Client', email: 'CLIENT@example.test', password: 'correct horse battery staple' };
    expect(clientRegistrationSchema.safeParse(base).success).toBe(true);
    expect(clientRegistrationSchema.safeParse({ ...base, role: 'BOSS' }).success).toBe(false);
    expect(clientRegistrationSchema.safeParse({ ...base, organizationId: 'attacker-selected' }).success).toBe(false);
    expect(clientRegistrationSchema.safeParse({ ...base, clientId: 'someone-elses-record' }).success).toBe(false);
  });

  it('enforces the password policy without silently truncating bcrypt input', () => {
    expect(resetPasswordSchema.safeParse({ password: 'short-password' }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ password: 'correct horse battery staple' }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ password: 'é'.repeat(37) }).success).toBe(false);
  });

  it('allows CLIENT only as a sign-in hint and validates one-time verification tokens', () => {
    expect(loginSchema.safeParse({ email: 'x@example.test', password: 'password', expectedRole: 'CLIENT' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: 'x@example.test', password: 'password', expectedRole: 'ADMIN' }).success).toBe(false);
    expect(emailVerificationSchema.safeParse({ token: 'a'.repeat(64) }).success).toBe(true);
    expect(emailVerificationSchema.safeParse({ token: 'a'.repeat(63) }).success).toBe(false);
    expect(emailVerificationSchema.safeParse({ token: 'a'.repeat(64), role: 'BOSS' }).success).toBe(false);
  });
});
