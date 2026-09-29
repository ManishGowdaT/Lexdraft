import { describe, expect, it } from 'vitest';
import { loginSchema } from '../../server/src/schemas/auth.schemas';

describe('login schema role intent', () => {
  it('keeps existing login payloads valid when no role is supplied', () => {
    expect(loginSchema.safeParse({ email: 'lawyer@example.test', password: 'secret123' }).success).toBe(true);
  });

  it.each(['BOSS', 'EMPLOYEE'] as const)('accepts the supported expected role %s', expectedRole => {
    expect(loginSchema.safeParse({ email: 'lawyer@example.test', password: 'secret123', expectedRole }).success).toBe(true);
  });

  it('rejects unknown expected roles', () => {
    expect(loginSchema.safeParse({ email: 'lawyer@example.test', password: 'secret123', expectedRole: 'ADMIN' }).success).toBe(false);
  });
});
