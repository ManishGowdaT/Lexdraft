import { z } from 'zod';
import { enumError, requiredTypeError } from './zod-compat';

// ─── Client Schemas ───────────────────────────────────────────────────────────

import { validateEmailSyntax } from '../utils/validation';

export const createClientSchema = z.object({
  name: z
    .string(requiredTypeError('string', 'Client name is required.'))
    .min(2, 'Client name must be at least 2 characters.')
    .max(100, 'Client name must be at most 100 characters.')
    .trim(),
  contactEmail: z
    .string(requiredTypeError('string', 'Contact email is required.'))
    .trim()
    .toLowerCase()
    .refine(val => validateEmailSyntax(val), {
      message: 'Invalid email address format.'
    }),
  contactPhone: z
    .string(requiredTypeError('string', 'Contact phone is required.'))
    .trim()
    .transform(val => val.replace(/[\s\-()]/g, ''))
    .refine(val => /^\+?[0-9]{7,15}$/.test(val), {
      message: 'Invalid phone number format. Must contain 7 to 15 digits.'
    })
});

export type CreateClientInput = z.infer<typeof createClientSchema>;

export const updateClientSchema = z.object({
  name: z
    .string()
    .min(2, 'Client name must be at least 2 characters.')
    .max(100, 'Client name must be at most 100 characters.')
    .trim()
    .optional(),
  contactEmail: z
    .string()
    .trim()
    .toLowerCase()
    .refine(val => validateEmailSyntax(val), {
      message: 'Invalid email address format.'
    })
    .optional(),
  contactPhone: z
    .string()
    .trim()
    .transform(val => val.replace(/[\s\-()]/g, ''))
    .refine(val => /^\+?[0-9]{7,15}$/.test(val), {
      message: 'Invalid phone number format. Must contain 7 to 15 digits.'
    })
    .optional()
});

export type UpdateClientInput = z.infer<typeof updateClientSchema>;

// ─── Matter Schemas ───────────────────────────────────────────────────────────

export const createMatterSchema = z.object({
  clientId: z
    .string(requiredTypeError('string', 'Client ID is required.'))
    .min(1, 'Client ID is required.'),
  title: z
    .string(requiredTypeError('string', 'Matter title is required.'))
    .min(2, 'Matter title must be at least 2 characters.')
    .max(150, 'Matter title must be at most 150 characters.')
    .trim(),
  matterCode: z
    .string(requiredTypeError('string', 'Matter code is required.'))
    .min(2, 'Matter code must be at least 2 characters.')
    .max(30, 'Matter code must be at most 30 characters.')
    .trim()
    .toUpperCase()
});

export type CreateMatterInput = z.infer<typeof createMatterSchema>;

// ─── Task Schemas ─────────────────────────────────────────────────────────────

export const createTaskSchema = z.object({
  templateId: z
    .string(requiredTypeError('string', 'Template ID is required.'))
    .min(1),
  documentId: z.string().uuid().nullable().optional(),
  title: z
    .string(requiredTypeError('string', 'Task title is required.'))
    .min(2, 'Title must be at least 2 characters.')
    .max(200, 'Title must be at most 200 characters.')
    .trim(),
  clientId: z
    .string(requiredTypeError('string', 'Client ID is required.'))
    .min(1, 'Client ID is required.'),
  matterId: z
    .string(requiredTypeError('string', 'Matter ID is required.'))
    .min(1, 'Matter ID is required.'),
  assigneeId: z
    .string(requiredTypeError('string', 'Assignee ID is required.'))
    .min(1, 'Assignee ID is required.'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  dueDate: z
    .string(requiredTypeError('string', 'Due date is required.'))
    .datetime({ message: 'dueDate must be a valid ISO 8601 date-time string.' }),
  notes: z.string().max(1000).trim().optional(),
  requirements: z.string().max(2000).trim().optional()
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;

export const updateTaskStatusSchema = z.object({
  status: z.enum(
    ['assigned', 'in_progress', 'draft_ready', 'under_review', 'approved', 'completed'],
    { error: enumError(['assigned', 'in_progress', 'draft_ready', 'under_review', 'approved', 'completed'], { required: 'Status is required.' }) }
  )
});

export type UpdateTaskStatusInput = z.infer<typeof updateTaskStatusSchema>;
