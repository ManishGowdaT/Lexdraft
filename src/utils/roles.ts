import type { UserRole } from '../types';

/** Parse the backend's role as an explicit allowlist; unknown values fail closed. */
export const parseUserRole = (role: unknown): UserRole => {
  switch (String(role).toUpperCase()) {
    case 'BOSS': return 'boss';
    case 'EMPLOYEE': return 'employee';
    case 'CLIENT': return 'client';
    default: throw new Error('The account role is not supported.');
  }
};
