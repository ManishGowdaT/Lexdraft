import { z } from 'zod';
import { enumError, requiredTypeError } from './zod-compat';

// ─── Allowed Categories ───────────────────────────────────────────────────────
export const TEMPLATE_CATEGORIES = [
  'Real Estate',
  'Corporate',
  'IP & Tech',
  'Employment',
  'Litigation',
  'General'
] as const;

export type TemplateCategory = typeof TEMPLATE_CATEGORIES[number];

// ─── Variable type enum (mirrors Prisma VariableType enum) ───────────────────
const VARIABLE_TYPES = ['text', 'currency', 'date', 'number', 'multiline', 'address', 'select'] as const;

// ─── Single variable schema (used both standalone and nested in requests) ─────
export const templateVariableSchema = z.object({
  key: z
    .string(requiredTypeError('string', 'Variable key is required.'))
    .min(1, 'Variable key cannot be empty.')
    .max(80, 'Variable key must be at most 80 characters.')
    .regex(
      /^[A-Za-z_][A-Za-z0-9_]*$/,
      'Variable key must start with a letter or underscore and contain only letters, numbers, or underscores.'
    ),
  label: z
    .string(requiredTypeError('string', 'Variable label is required.'))
    .min(1, 'Label cannot be empty.')
    .max(120, 'Label must be at most 120 characters.'),
  type: z.enum(VARIABLE_TYPES, {
    error: enumError(VARIABLE_TYPES, {
      required: 'Variable type is required.',
      invalidValue: `Variable type must be one of: ${VARIABLE_TYPES.join(', ')}.`
    })
  }),
  required: z.boolean(requiredTypeError('boolean', 'required flag is required.')),
  defaultValue: z.string().max(500).optional(),
  options: z
    .array(z.string().min(1).max(100))
    .max(50, 'At most 50 options are allowed.')
    .optional()
    .default([]),
  clause: z.string().optional(),
  insertionStrategy: z.enum(['SECTION_ANCHOR', 'TEXT_ANCHOR', 'REPLACE_EXISTING', 'END_OF_DOCUMENT']).optional(),
  insertionTarget: z.string().max(300).optional()
});

export type TemplateVariableInput = z.infer<typeof templateVariableSchema>;

// ─── Create Template ──────────────────────────────────────────────────────────
export const createTemplateSchema = z.object({
  name: z
    .string(requiredTypeError('string', 'Template name is required.'))
    .min(3, 'Template name must be at least 3 characters.')
    .max(150, 'Template name must be at most 150 characters.')
    .trim(),
  category: z.enum(TEMPLATE_CATEGORIES, {
    error: enumError(TEMPLATE_CATEGORIES, {
      required: 'Category is required.',
      invalidValue: `Category must be one of: ${TEMPLATE_CATEGORIES.join(', ')}.`
    })
  }),
  description: z
    .string(requiredTypeError('string', 'Description is required.'))
    .min(10, 'Description must be at least 10 characters.')
    .max(500, 'Description must be at most 500 characters.')
    .trim(),
  originalFileName: z
    .string(requiredTypeError('string', 'Original file name is required.'))
    .min(1, 'Original file name is required.')
    .max(200)
    .trim(),
  contentTemplate: z
    .string(requiredTypeError('string', 'Content template is required.'))
    .min(20, 'Content template must be at least 20 characters.'),
  variables: z
    .array(templateVariableSchema)
    .max(100, 'A template can have at most 100 variables.')
    .optional()
    .default([])
});

export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;

// ─── Update (Edit) Template ───────────────────────────────────────────────────
export const updateTemplateSchema = z.object({
  name: z
    .string()
    .min(3, 'Template name must be at least 3 characters.')
    .max(150)
    .trim()
    .optional(),
  category: z
    .enum(TEMPLATE_CATEGORIES, {
      message: `Category must be one of: ${TEMPLATE_CATEGORIES.join(', ')}.`
    })
    .optional(),
  description: z
    .string()
    .min(10, 'Description must be at least 10 characters.')
    .max(500)
    .trim()
    .optional(),
  contentTemplate: z
    .string()
    .min(20, 'Content template must be at least 20 characters.')
    .optional(),
  status: z.enum(['active', 'inactive']).optional(),
  variables: z
    .array(templateVariableSchema)
    .max(100)
    .optional(),
  changeSummary: z
    .string(requiredTypeError('string', 'Change summary is required when editing a template.'))
    .min(5, 'Change summary must be at least 5 characters.')
    .max(500)
    .trim()
}).refine(
  (data) => Object.keys(data).some((k) => k !== 'changeSummary' && data[k as keyof typeof data] !== undefined),
  { message: 'At least one field must be provided for update.' }
);

export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;

// ─── Customization Request ────────────────────────────────────────────────────
export const createCustomizationRequestSchema = z.object({
  templateId: z
    .string(requiredTypeError('string', 'Template ID is required.'))
    .min(1, 'Template ID is required.'),
  reason: z
    .string(requiredTypeError('string', 'Reason is required.'))
    .min(10, 'Reason must be at least 10 characters.')
    .max(1000, 'Reason must be at most 1000 characters.')
    .trim(),
  customVariables: z
    .array(templateVariableSchema)
    .min(1, 'At least one custom variable must be provided.')
    .max(20, 'At most 20 custom variables per request.')
});

export type CreateCustomizationRequestInput = z.infer<typeof createCustomizationRequestSchema>;

// ─── Reject Customization Request ────────────────────────────────────────────
export const rejectCustomizationRequestSchema = z.object({
  rejectionNote: z
    .string()
    .max(500, 'Rejection note must be at most 500 characters.')
    .trim()
    .optional()
});

export type RejectCustomizationRequestInput = z.infer<typeof rejectCustomizationRequestSchema>;

export const reviewVariableUpdateSchema = z.object({
  key: templateVariableSchema.shape.key,
  label: templateVariableSchema.shape.label,
  type: templateVariableSchema.shape.type,
  required: z.boolean(),
  section: z.string().min(1).max(120),
  stepOrder: z.number().int().min(0).max(100),
});

export const reviewOccurrenceUpdateSchema = z.object({
  page: z.number().int().min(1),
  x: z.number().finite().min(0),
  y: z.number().finite().min(0),
  width: z.number().finite().positive(),
  height: z.number().finite().positive(),
  sourceText: z.string().min(1),
  reviewedByPartner: z.boolean(),
  safeReplacementConfirmed: z.boolean(),
});

export const reviewMergeSchema = z.object({
  variableIds: z.array(z.string().min(1)).min(2).max(50),
  key: reviewVariableUpdateSchema.shape.key,
  label: reviewVariableUpdateSchema.shape.label,
  type: reviewVariableUpdateSchema.shape.type,
  required: z.boolean(),
  section: reviewVariableUpdateSchema.shape.section,
  stepOrder: reviewVariableUpdateSchema.shape.stepOrder,
});

export const reviewSplitSchema = z.object({
  splits: z.array(reviewVariableUpdateSchema.merge(reviewOccurrenceUpdateSchema.omit({ reviewedByPartner: true, safeReplacementConfirmed: true }))).min(2).max(50),
});

export const reviewManualMapSchema = reviewVariableUpdateSchema;

export const reviewProgressSchema = z.object({
  variables: z.array(reviewVariableUpdateSchema.extend({ id: z.string().uuid() })).max(100),
});
