import { z } from 'zod';
import { enumError, requiredTypeError } from './zod-compat';
import { validateEmailSyntax } from '../utils/validation';

export const sendInvitationSchema = z.object({
  name: z
    .string(requiredTypeError('string', 'Name is required.'))
    .min(2, 'Name must be at least 2 characters.')
    .max(100, 'Name must be at most 100 characters.')
    .trim(),
  email: z
    .string(requiredTypeError('string', 'Email is required.'))
    .trim()
    .toLowerCase()
    .refine(val => validateEmailSyntax(val), {
      message: 'Invalid email address format.'
    }),
  role: z.enum(['BOSS', 'EMPLOYEE'], {
    error: enumError(['BOSS', 'EMPLOYEE'], {
      required: 'Role is required.',
      invalidType: 'Role must be either BOSS or EMPLOYEE.'
    })
  })
});

export type SendInvitationInput = z.infer<typeof sendInvitationSchema>;
