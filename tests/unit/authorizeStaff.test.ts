import { describe, expect, it } from 'vitest';
import { authorizeStaff } from '../../server/src/middlewares/authorize';

const authorizeRole = (role?: string) => {
  let result: unknown = 'next';
  authorizeStaff(
    { user: role ? { userId: 'u1', email: 'user@example.test', name: 'User', role: role as any, organizationId: 'org1' } : undefined } as any,
    {} as any,
    error => { if (error) result = error; }
  );
  return result;
};

describe('staff API allowlist', () => {
  it.each(['BOSS', 'EMPLOYEE'])('allows existing staff role %s', role => {
    expect(authorizeRole(role)).toBe('next');
  });

  it.each(['CLIENT', 'UNKNOWN'])('denies non-staff role %s', role => {
    const result = authorizeRole(role) as { statusCode?: number };
    expect(result.statusCode).toBe(403);
  });

  it('requires authentication', () => {
    const result = authorizeRole() as { statusCode?: number };
    expect(result.statusCode).toBe(401);
  });
});
