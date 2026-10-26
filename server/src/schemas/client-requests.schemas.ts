import { z } from 'zod';

// Persisted record identifiers are opaque database keys. Older LexDraft
// records may predate UUID IDs, so validate size here and authorize the
// selected record with organization/role/status-scoped database lookups.
const databaseRecordId = z.string().trim().min(1).max(100);

export const createOfferingSchema = z.object({
  templateId: z.string().min(1),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(1000),
  category: z.string().trim().min(2).max(80),
  published: z.boolean().default(false),
  confirmPublicRelease: z.boolean().default(false),
  fields: z.array(z.object({ variableId: z.string().min(1), label: z.string().trim().min(1).max(100), required: z.boolean().default(false) }).strict()).min(1).max(30)
}).strict().refine(value => !value.published || value.confirmPublicRelease, { message: 'Confirm the public content is approved before publishing.', path: ['confirmPublicRelease'] });

export const submitClientRequestSchema = z.object({
  offeringId: databaseRecordId.optional(),
  catalogTemplateId: databaseRecordId.optional(),
  idempotencyKey: z.string().uuid(),
  contactPhone: z.string().trim().transform(v => v.replace(/[\s\-()]/g, '')).refine(v => /^\+?[0-9]{7,15}$/.test(v)),
  answers: z.record(z.string(), z.union([z.string().max(2000), z.number(), z.boolean(), z.array(z.string().max(200)).max(30)])).refine(a => Object.keys(a).length <= 30)
}).strict().refine(value => Boolean(value.offeringId) !== Boolean(value.catalogTemplateId), { message: 'Select exactly one available service.', path: ['catalogTemplateId'] });

export const submitPublicClientRequestSchema = z.object({
  offeringId: databaseRecordId.optional(),
  catalogTemplateId: databaseRecordId.optional(),
  idempotencyKey: z.string().uuid(),
  contactName: z.string().trim().min(2).max(100),
  contactEmail: z.string().trim().email().max(254).toLowerCase(),
  contactPhone: z.string().trim().transform(v => v.replace(/[\s\-()]/g, '')).refine(v => /^\+?[0-9]{7,15}$/.test(v))
}).strict().refine(value => Boolean(value.offeringId) !== Boolean(value.catalogTemplateId), { message: 'Select exactly one available service.', path: ['catalogTemplateId'] });

export const updateClientCatalogSchema = z.object({
  visibility: z.enum(['HIDDEN', 'PUBLIC']),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(1000),
  category: z.string().trim().min(2).max(80),
  confirmPublicRelease: z.boolean().default(false),
  fields: z.array(z.discriminatedUnion('source', [
    z.object({ source: z.literal('template_variable'), variableId: z.string().min(1), label: z.string().trim().min(1).max(100), required: z.boolean().default(false) }).strict(),
    z.object({ source: z.literal('intake_only'), label: z.string().trim().min(1).max(100), type: z.enum(['text', 'date', 'number', 'currency', 'phone', 'email', 'address', 'select', 'boolean']), required: z.boolean().default(false), options: z.array(z.string().trim().min(1).max(200)).max(30).default([]) }).strict()
  ])).max(12).optional()
}).strict()
  .refine(value => value.visibility !== 'PUBLIC' || value.confirmPublicRelease, { message: 'Confirm the public document listing before publishing.', path: ['confirmPublicRelease'] })
  .refine(value => !value.fields || value.fields.every(field => field.source !== 'intake_only' || field.type !== 'select' || field.options.length > 0), { message: 'Client-created select fields need at least one option.', path: ['fields'] });

export const updateClientAnswersSchema = z.object({
  answers: z.record(z.string(), z.union([z.string().max(2000), z.number(), z.boolean(), z.array(z.string().max(200)).max(30)])).refine(a => Object.keys(a).length <= 30)
}).strict();

export const reviewRequestSchema = z.object({
  expectedIntakeRevision: z.number().int().min(1).max(2147483646).optional(),
  action: z.enum(['needs_information', 'reject']),
  response: z.string().trim().min(2).max(2000)
}).strict();

export const convertRequestSchema = z.object({
  expectedIntakeRevision: z.number().int().min(1).max(2147483646).optional(),
  clientId: databaseRecordId.optional(),
  clientName: z.string().trim().min(2).max(100).optional(),
  matterTitle: z.string().trim().min(2).max(150),
  matterCode: z.string().trim().min(2).max(30).transform(v => v.toUpperCase()),
  assigneeId: databaseRecordId.optional(),
  handlingMode: z.enum(['PARTNER', 'LAWYER']).default('LAWYER'),
  dueDate: z.string().datetime(),
  relationshipConfirmed: z.literal(true).optional(),
  canDecide: z.boolean().default(false),
  canPay: z.boolean().default(false)
}).strict()
  .refine(value => Boolean(value.clientId || value.clientName), { message: 'Provide a new Client name or select an existing Client.', path: ['clientId'] })
  .refine(value => value.handlingMode === 'PARTNER' || Boolean(value.assigneeId), { message: 'Choose a Lawyer for Lawyer handling.', path: ['assigneeId'] })
  .refine(value => value.handlingMode !== 'PARTNER' || !value.assigneeId, { message: 'Partner handling cannot include a Lawyer assignee.', path: ['assigneeId'] });

