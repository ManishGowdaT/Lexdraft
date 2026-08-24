import { z } from 'zod';
import { validateEmailSyntax } from '../utils/validation';

export const sendInvitationSchema = z.object({
  name: z
    .string({ required_error: 'Name is required.' })
    .min(2, 'Name must be at least 2 characters.')
    .max(100, 'Name must be at most 100 characters.')
    .trim(),
  email: z
    .string({ required_error: 'Email is required.' })
    .trim()
    .toLowerCase()
    .refine(val => validateEmailSyntax(val), {
      message: 'Invalid email address format.'
    }),
  role: z.enum(['BOSS', 'EMPLOYEE'], {
    required_error: 'Role is required.',
    invalid_type_error: 'Role must be either BOSS or EMPLOYEE.'
  })
});

export type SendInvitationInput = z.infer<typeof sendInvitationSchema>;
