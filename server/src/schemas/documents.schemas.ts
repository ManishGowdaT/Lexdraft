import { z } from 'zod';
import { requiredTypeError } from './zod-compat';
import { DocumentLanguage } from '../../../shared/localization/types';
import { intakePrefillSchema } from './client-intake.schemas';

export const generateDocumentSchema = z.object({
  intakePrefill: intakePrefillSchema.optional(),
  templateId: z
    .string(requiredTypeError('string', 'Template ID is required.'))
    .min(1, 'Template ID is required.'),
  clientId: z
    .string(requiredTypeError('string', 'Client ID is required.'))
    .min(1, 'Client ID is required.'),
  matterId: z
    .string(requiredTypeError('string', 'Matter ID is required.'))
    .min(1, 'Matter ID is required.'),
  taskId: z
    .string()
    .min(1)
    .nullable()
    .optional(),
  title: z
    .string()
    .min(3, 'Title must be at least 3 characters.')
    .max(200, 'Title cannot exceed 200 characters.')
    .nullable()
    .optional(),
  priority: z
    .enum(['low', 'medium', 'high', 'urgent'])
    .optional()
    .default('medium'),
  dueDate: z
    .string()
    .nullable()
    .optional(),
  variables: z
    .record(z.string(), z.string())
    .refine((val) => typeof val === 'object' && val !== null, {
      message: 'Variables must be a key-value object.'
    }),
  templateVersion: z.string().nullable().optional(),
  language: z.nativeEnum(DocumentLanguage).nullable().optional(),
  translationSnapshot: z.object({
    snapshotId: z.string(),
    language: z.nativeEnum(DocumentLanguage),
    templateId: z.string(),
    templateVersion: z.string(),
    rawValuesHash: z.string(),
    provider: z.string(),
    timestamp: z.string(),
    status: z.enum(['complete', 'partial', 'failed'])
  }).nullable().optional()
});

export type GenerateDocumentInput = z.infer<typeof generateDocumentSchema>;

export const saveDraftSchema = z.object({
  intakePrefill: intakePrefillSchema.optional(),
  content: z
    .string(requiredTypeError('string', 'Document content is required.'))
    .min(1, 'Document content cannot be empty.'),
  variables: z
    .record(z.string(), z.string())
    .optional()
    .default({}),
  changeDescription: z
    .string()
    .max(500, 'Change description cannot exceed 500 characters.')
    .optional()
    .default('Saved draft version checkpoint.')
  ,pageSetup: z.object({
    size: z.enum(['A4', 'LEGAL', 'LETTER', 'A3', 'A5']),
    orientation: z.literal('portrait').optional(),
    widthMm: z.number().positive(),
    heightMm: z.number().positive(),
    marginsPx: z.object({ top: z.number().nonnegative(), right: z.number().nonnegative(), bottom: z.number().nonnegative(), left: z.number().nonnegative() })
  }).optional()
});

export type SaveDraftInput = z.infer<typeof saveDraftSchema>;

export const renewDocumentSchema = z.object({
  title: z
    .string()
    .min(3, 'Title must be at least 3 characters.')
    .max(200, 'Title cannot exceed 200 characters.')
    .optional(),
  dueDate: z
    .string()
    .optional(),
  variables: z
    .record(z.string(), z.string())
    .optional()
});

export type RenewDocumentInput = z.infer<typeof renewDocumentSchema>;

export const deliveryStatusSchema = z.object({
  status: z.enum(['SCHEDULED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'READY_FOR_PICKUP', 'COLLECTED', 'CANCELLED']),
  note: z.string().max(500, 'Delivery note cannot exceed 500 characters.').optional()
});

