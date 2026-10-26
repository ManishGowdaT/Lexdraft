import { z } from 'zod';
import { assertAnswerEnvelope } from '../../../shared/clientIntake/submission';

const id = z.string().trim().min(1).max(150);
const revision = z.number().int().min(0).max(2147483646);
export const intakeAnswersSchema = z.record(z.string(), z.unknown()).superRefine((value, ctx) => {
  try { assertAnswerEnvelope(value); } catch (e) { ctx.addIssue({ code: 'custom', message: (e as Error).message }); }
});
export const intakeBuilderSchema = z.object({
  expectedRevision: revision,
  sourceHash: z.string().regex(/^[a-f0-9]{64}$/),
  builderMode: z.literal('exclude-v1').optional(),
  fields: z.array(z.object({ fieldId: z.string().min(1).max(240), required: z.boolean(), reviewAuthorized: z.literal(true).optional() }).strict()).max(1000)
}).strict();
export const intakePublishSchema = z.object({ expectedRevision: revision.min(1), confirmPublicRelease: z.literal(true) }).strict();
export const intakeCreateDraftSchema = z.object({ definitionId: id }).strict();
export const intakeSaveDraftSchema = z.object({
  expectedRevision: revision.min(1), answers: intakeAnswersSchema,
  contactPhone: z.string().max(30).regex(/^[+\d\s()-]*$/)
}).strict();
export const intakeSubmitSchema = z.object({ expectedRevision: revision.min(1), idempotencyKey: z.string().uuid() }).strict();
export const intakeCorrectionSchema = z.object({ expectedRevision: revision.min(1), answers: intakeAnswersSchema }).strict();
export const intakePrefillSchema = z.object({
  taskId: id, submissionId: id, sourceHash: z.string().regex(/^[a-f0-9]{64}$/),
  appliedFieldIds: z.array(z.string().min(1).max(240)).min(1).max(1000),
  appliedPaths: z.array(z.string().min(1).max(240)).min(1).max(10000),
  expectedDocumentVersion: z.number().int().min(0).max(2147483646),
  confirmOverwrite: z.literal(true)
}).strict();
export type IntakePrefillInput = z.infer<typeof intakePrefillSchema>;
