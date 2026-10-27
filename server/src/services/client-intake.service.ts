import { assertTemplateAccess } from './template-access.service';
import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { AppError } from '../middlewares/errorHandler';
import { discoverBuiltin, resolveBuiltin, canonicalJson } from '../../../shared/clientIntake/discovery';
import { discoverStudio } from '../../../shared/clientIntake/studio';
import { flattenFields, validateSelection } from '../../../shared/clientIntake/selection';
import { publicIntakeFields, selectedIntakeFields, validateIntakeAnswers } from '../../../shared/clientIntake/submission';
import { AGREEMENT_KEYS, type AgreementKey, type IntakeDiscovery, type IntakeSelection } from '../../../shared/clientIntake/types';
import { buildPartyAutofillSelection, discoverAgreementPartyScopes, getPartyRegistration } from '../../../shared/documentAutofill/registry';
import { staffPartyMetadata } from '../../../shared/documentAutofill/staffPartyMetadata';
import { toPublicClientCatalogItem } from './client-catalog.policy';
import type { IntakePrefillInput } from '../schemas/client-intake.schemas';
import { buildPrefillChanges } from '../../../shared/clientIntake/prefill';
import { isCompatibleLegacyIntake } from './client-intake-compatibility';

type DB = Prisma.TransactionClient;
export interface IntakeActor { userId: string; organizationId: string; role: string }
const json = (v: unknown) => JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue;
export const intakeHash = (value: unknown) => createHash('sha256').update(canonicalJson(value)).digest('hex');
const conflict = () => new AppError('The intake changed. Reload it before trying again.', 409);
export const assertIntakeEnabled = () => {
  if (env.CLIENT_INTAKE_ENABLED !== 'true' || env.CLIENT_REQUESTS_ENABLED !== 'true') throw new AppError('Agreement intake is not available.', 503);
};
async function actor(db: DB, a: IntakeActor, roles: string[]) {
  if (!roles.includes(a.role)) throw new AppError('Access denied.', 403);
  const user = await db.user.findFirst({ where: { id: a.userId, organizationId: a.organizationId, role: { in: roles as ('CLIENT' | 'BOSS' | 'EMPLOYEE')[] }, accountStatus: 'active', ...(a.role === 'CLIENT' ? { emailVerifiedAt: { not: null } } : {}) } });
  if (!user || user.role !== a.role) throw new AppError('Account unavailable.', 403);
  return user;
}
async function transaction<T>(fn: (db: DB) => Promise<T>): Promise<T> {
  assertIntakeEnabled();
  try { return await prisma.$transaction(fn, { isolationLevel: 'Serializable', maxWait: 5000, timeout: 15000 }); }
  catch (e) { if (e instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(e.code)) throw conflict(); throw e; }
}
async function discovery(db: DB, organizationId: string, templateId: string) {
  const t = await db.legalTemplate.findFirst({ where: { id: templateId, organizationId, status: 'active' }, include: { variables: true } });
  if (!t) throw new AppError('Active agreement not found.', 404);
  const scope = { organizationId, templateId: t.id, templateVersion: t.version, ...(t.documentType ? { documentType: t.documentType } : {}) };
  try {
    const builtin = resolveBuiltin(scope);
    const d = builtin ? discoverBuiltin(scope, builtin) : await discoverStudio(scope, t.variables.map(v => ({
      id: v.id, key: v.key, label: v.label, type: v.type, required: v.required, section: String(v.stepOrder), options: v.options
      // Studio variables remain visible but locked until explicitly reviewed by a server-owned adapter.
    })));
    // Bind actual template text and reviewed variable records as well as adapter source code.
    d.sourceHash = intakeHash({ adapterHash: d.sourceHash, content: t.contentTemplate, variables: t.variables.map(v => ({ id: v.id, key: v.key, type: v.type, required: v.required, options: v.options })).sort((a, b) => a.id.localeCompare(b.id)) });
    return { template: t, discovery: d };
  } catch { throw new AppError('This agreement version needs a reviewed intake adapter.', 409); }
}
function snapshot(def: { discovery: unknown; selection: unknown }) {
  return { d: def.discovery as IntakeDiscovery, s: def.selection as IntakeSelection };
}
function validateAnswers(def: { discovery: unknown; selection: unknown }, answers: unknown, submit: boolean) {
  const { d, s } = snapshot(def);
  try { return validateIntakeAnswers(d, s, answers, submit); }
  catch (e) { throw new AppError((e as Error).message, 422); }
}
async function assertCurrent(db: DB, def: { organizationId: string; templateId: string; sourceHash: string; discovery: unknown }) {
  const current = await discovery(db, def.organizationId, def.templateId);
  if (current.discovery.sourceHash !== def.sourceHash && !isCompatibleLegacyIntake(def, current.discovery, current.template)) throw new AppError('The agreement source changed. Ask the partner to publish a compatible intake.', 409);
  return current;
}
async function available(db: DB, organizationId: string, templateId: string) {
  const t = await db.legalTemplate.findFirst({ where: { id: templateId, organizationId, status: 'active' } });
  if (!t) throw new AppError('Service unavailable.', 404);
  if (toPublicClientCatalogItem(t)) return { title: t.clientTitle!, offeringId: null };
  const offering = t.clientCatalogVisibility === 'HIDDEN' ? await db.clientServiceOffering.findFirst({ where: { organizationId, templateId, published: true } }) : null;
  if (!offering) throw new AppError('Service unavailable.', 404);
  return { title: offering.title, offeringId: offering.id };
}

export async function getIntakeBuilder(a: IntakeActor, templateId: string) {
  return transaction(async db => {
    await actor(db, a, ['BOSS']);
    const current = await discovery(db, a.organizationId, templateId);
    const draft = await db.clientIntakeConfiguration.findFirst({ where: { organizationId: a.organizationId, templateId }, include: { publishedDefinition: { select: { id: true, version: true, sourceHash: true, selection: true } } } });
    return { discovery: current.discovery, draft };
  });
}
export async function saveIntakeBuilder(a: IntakeActor, templateId: string, input: { expectedRevision: number; sourceHash: string; fields: IntakeSelection['fields']; builderMode?: 'exclude-v1' }) {
  return transaction(async db => {
    await actor(db, a, ['BOSS']);
    const { discovery: d } = await discovery(db, a.organizationId, templateId);
    if (d.sourceHash !== input.sourceHash) throw conflict();
    const selection: IntakeSelection = { organizationId: a.organizationId, templateId, templateVersion: d.templateVersion, sourceHash: d.sourceHash, fields: input.fields,
      ...(input.builderMode === 'exclude-v1' ? { builderMode: input.builderMode } : {}) };
    const issues = validateSelection(d, selection);
    // Incomplete dependency/group selections can be saved privately, but never published.
    if (issues.some(i => !['INVALID_SELECTION_SIZE', 'MISSING_PARENT', 'EMPTY_GROUP', 'MISSING_REQUIRED_CHILD', 'MISSING_DEPENDENCY'].includes(i.code))) throw new AppError('Selection contains unknown, duplicate or restricted fields.', 422);
    const data = { selection: json(selection), sourceHash: d.sourceHash, editedById: a.userId };
    if (input.expectedRevision === 0) await db.clientIntakeConfiguration.create({ data: { ...data, templateId, organizationId: a.organizationId } });
    else if (!(await db.clientIntakeConfiguration.updateMany({ where: { templateId, organizationId: a.organizationId, revision: input.expectedRevision }, data: { ...data, revision: { increment: 1 } } })).count) throw conflict();
    return { draft: await db.clientIntakeConfiguration.findUnique({ where: { templateId } }), issues };
  });
}
export async function publishIntakeBuilder(a: IntakeActor, templateId: string, expectedRevision: number) {
  return transaction(async db => {
    await actor(db, a, ['BOSS']);
    const { discovery: d } = await discovery(db, a.organizationId, templateId);
    await available(db, a.organizationId, templateId); // The partner must already approve the catalog listing.
    const draft = await db.clientIntakeConfiguration.findFirst({ where: { templateId, organizationId: a.organizationId, revision: expectedRevision } });
    if (!draft || draft.sourceHash !== d.sourceHash) throw conflict();
    const selection = draft.selection as unknown as IntakeSelection;
    const issues = validateSelection(d, selection);
    if (issues.length) throw new AppError(issues.map(i => i.message).join(' '), 422);
    publicIntakeFields(d, selection); // Refuse conditions that cannot be rendered safely to a client.
    const latest = await db.clientIntakeDefinition.findFirst({ where: { organizationId: a.organizationId, templateId }, orderBy: { version: 'desc' } });
    const def = await db.clientIntakeDefinition.create({ data: { organizationId: a.organizationId, templateId, version: (latest?.version ?? 0) + 1, templateVersion: d.templateVersion, sourceHash: d.sourceHash, adapterVersion: d.adapterVersion, discovery: json(d), selection: json(selection), createdById: a.userId } });
    if (!(await db.clientIntakeConfiguration.updateMany({ where: { id: draft.id, revision: expectedRevision }, data: { publishedDefinitionId: def.id, revision: { increment: 1 } } })).count) throw conflict();
    return { definitionId: def.id, version: def.version, revision: expectedRevision + 1 };
  });
}
function clientDefinition(def: { id: string; version: number; discovery: unknown; selection: unknown }) {
  const { d, s } = snapshot(def);
  return { definitionId: def.id, version: def.version, agreement: d.agreement, fields: publicIntakeFields(d, s) };
}
export async function getClientIntake(a: IntakeActor, templateId: string) {
  return transaction(async db => {
    await actor(db, a, ['CLIENT']);
    await available(db, a.organizationId, templateId);
    const config = await db.clientIntakeConfiguration.findFirst({ where: { organizationId: a.organizationId, templateId }, include: { publishedDefinition: true } });
    const def = config?.publishedDefinition;
    if (!def || def.organizationId !== a.organizationId || def.templateId !== templateId) throw new AppError('No published intake exists for this agreement.', 404);
    await assertCurrent(db, def);
    return clientDefinition(def);
  });
}
export async function createIntakeDraft(a: IntakeActor, definitionId: string) {
  return transaction(async db => {
    await actor(db, a, ['CLIENT']);
    // Every definition is a successfully published immutable version. A client
    // already filling a compatible older version may save it after republishing.
    const def = await db.clientIntakeDefinition.findFirst({ where: { id: definitionId, organizationId: a.organizationId } });
    if (!def) throw new AppError('Published intake not found.', 404);
    await available(db, a.organizationId, def.templateId); await assertCurrent(db, def);
    return db.clientIntakeDraft.create({ data: { organizationId: a.organizationId, ownerId: a.userId, definitionId, answers: {} } });
  });
}
export async function listIntakeDrafts(a: IntakeActor) {
  return transaction(async db => {
    await actor(db, a, ['CLIENT']);
    return db.clientIntakeDraft.findMany({ where: { organizationId: a.organizationId, ownerId: a.userId, submittedRequestId: null },
      select: { id: true, definitionId: true, revision: true, updatedAt: true, definition: { select: { templateId: true, version: true, template: { select: { clientTitle: true } } } } }, orderBy: { updatedAt: 'desc' }, take: 100 });
  });
}
export async function getIntakeDraft(a: IntakeActor, id: string) {
  return transaction(async db => {
    await actor(db, a, ['CLIENT']);
    const draft = await db.clientIntakeDraft.findFirst({ where: { id, organizationId: a.organizationId, ownerId: a.userId }, include: { definition: true } });
    if (!draft) throw new AppError('Draft not found.', 404);
    return { id: draft.id, answers: draft.answers, contactPhone: draft.contactPhone, revision: draft.revision, submittedRequestId: draft.submittedRequestId, ...clientDefinition(draft.definition) };
  });
}
type ClientPartyExtractionTarget = { scopeId: string; instanceId: string };
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** Resolve party IDs only against the saved published schema/selection and this client's active answers. */
function resolveClientPartyExtractionTarget(d: IntakeDiscovery, s: IntakeSelection, answers: Record<string, unknown>, target: ClientPartyExtractionTarget, allowNewOwnedRow: boolean) {
  if (!(AGREEMENT_KEYS as readonly string[]).includes(d.agreement)) throw new AppError('Party autofill is not registered for this agreement.', 422);
  const scalarTarget = /^scalar-(\d{1,3})-([a-f0-9]{64})$/.exec(target.instanceId);
  if (!/^[a-z0-9_-]{1,64}$/i.test(target.scopeId) || !UUID_V4.test(target.instanceId) && target.instanceId !== 'singleton' && !scalarTarget) throw new AppError('The selected party entry is invalid. Reload the form and try again.', 422);
  const agreement = d.agreement as AgreementKey;
  const registration = getPartyRegistration(agreement);
  if (!registration) throw new AppError('Party autofill is not registered for this agreement.', 422);
  const scope = registration?.scopes.find(item => item.id === target.scopeId);
  if (!scope || scope.unsupportedReason && !scope.clientSupported || scope.cardinality === 'single' && target.instanceId !== 'singleton'
    || scope.cardinality === 'repeatable' && (!scope.containerFieldId || !scope.rowIdentityPath || target.instanceId === 'singleton')) {
    throw new AppError('Party autofill is not supported for this agreement section.', 422);
  }
  if (scalarTarget) {
    const container = d.fields.find(field => field.id === scope.containerFieldId);
    const rows = scope.containerFieldId ? answers[scope.containerFieldId] : undefined;
    if (d.agreement !== 'house-rental' || !['landlords', 'tenants'].includes(scope.id)
      || container?.collection?.kind !== 'scalar' || !s.fields.some(field => field.fieldId === container.id)
      || Number(scalarTarget[1]) >= (container.constraints.maxItems ?? 100)
      // Draft uploads are saved first. Corrections can contain new, unsaved
      // entries; their digest is checked against live answers by the UI before
      // applying, just as unsaved object rows use a client-created UUID.
      || !allowNewOwnedRow && (!Array.isArray(rows) || Number(scalarTarget[1]) >= rows.length || !rows.every(row => typeof row === 'string')
        || createHash('sha256').update(JSON.stringify(rows)).digest('hex') !== scalarTarget[2])) {
      throw new AppError('This party list changed. Save your draft and upload again.', 409);
    }
    return { agreement, scopeId: scope.id, instanceId: target.instanceId, authorizedTemplate: true as const,
      partyConfirmed: true as const, availableInstanceIds: new Set([target.instanceId]) };
  }
  if (d.fields.find(field => field.id === scope.containerFieldId)?.collection?.kind === 'scalar') {
    throw new AppError('The selected party entry is invalid. Reload the form and try again.', 422);
  }
  const state: Record<string, unknown> = {};
  for (const item of registration.scopes) {
    if (!item.containerFieldId) continue;
    const value = answers[item.containerFieldId];
    if (!Array.isArray(value)) { state[item.statePath] = []; continue; }
    state[item.statePath] = value.map(row => row && typeof row === 'object' && !Array.isArray(row)
      ? { id: (row as Record<string, unknown>)._rowId } : {});
  }
  if (scope.cardinality === 'repeatable') {
    const rows = state[scope.statePath] as Array<{ id?: unknown }>;
    const found = rows.some(row => row.id === target.instanceId);
    if (!found && allowNewOwnedRow) rows.push({ id: target.instanceId });
    if (!found && !allowNewOwnedRow) throw new AppError('That party entry is no longer available. Reload the form and try again.', 409);
  }
  const selectedClientFieldIds = new Set(s.fields.map(field => field.fieldId));
  const discovered = discoverAgreementPartyScopes({ discovery: d, state, role: 'client', authorizedTemplate: true, selectedClientFieldIds });
  const selectedScope = discovered.find(item => item.scopeId === target.scopeId);
  if (!selectedScope?.registered || !selectedScope.instances.some(item => item.id === target.instanceId)) {
    throw new AppError('No published client fields are available for this party entry.', 409);
  }
  return {
    agreement, scopeId: target.scopeId, instanceId: target.instanceId,
    authorizedTemplate: true as const, partyConfirmed: true as const,
    availableInstanceIds: new Set(selectedScope.instances.map(item => item.id)),
  };
}

/** Private server-side mapping context for in-memory client document extraction. */
export async function getClientIntakeExtractionContext(a: IntakeActor, id: string, target?: ClientPartyExtractionTarget) {
  return transaction(async db => {
    await actor(db, a, ['CLIENT']);
    const draft = await db.clientIntakeDraft.findFirst({ where: { id, organizationId: a.organizationId, ownerId: a.userId, submittedRequestId: null }, include: { definition: true } });
    if (!draft) throw new AppError('An active intake draft is required to extract a document.', 404);
    await assertCurrent(db, draft.definition);
    const { d, s } = snapshot(draft.definition);
    const answers = draft.answers as Record<string, unknown>;
    return { fields: target ? staffPartyMetadata({ ...d, fields: selectedIntakeFields(d, s) }).fields : selectedIntakeFields(d, s), answers, agreement: d.agreement,
      ...(target ? { partyTarget: resolveClientPartyExtractionTarget(d, s, answers, target, false) } : {}) };
  });
}
export async function getClientRequestExtractionContext(a: IntakeActor, id: string, target?: ClientPartyExtractionTarget) {
  return transaction(async db => {
    await actor(db, a, ['CLIENT']);
    const request = await db.clientRequest.findFirst({ where: { id, organizationId: a.organizationId, requesterUserId: a.userId, status: 'NEEDS_INFORMATION' }, include: { intakeDefinition: true } });
    if (!request?.intakeDefinition) throw new AppError('This request is not accepting client information.', 409);
    await assertCurrent(db, request.intakeDefinition);
    const { d, s } = snapshot(request.intakeDefinition);
    const answers = request.answers as Record<string, unknown>;
    return { fields: target ? staffPartyMetadata({ ...d, fields: selectedIntakeFields(d, s) }).fields : selectedIntakeFields(d, s), answers, agreement: d.agreement,
      ...(target ? { partyTarget: resolveClientPartyExtractionTarget(d, s, answers, target, true) } : {}) };
  });
}

/** Private in-memory extraction context for a partner working in an active agreement wizard. */
export async function getPartnerPartyExtractionContext(a: IntakeActor, templateId: string, target: ClientPartyExtractionTarget, taskId?: string) {
  return transaction(async db => {
    await actor(db, a, ['BOSS']);
    const current = await discovery(db, a.organizationId, templateId);
    if (!(AGREEMENT_KEYS as readonly string[]).includes(current.discovery.agreement)) {
      throw new AppError('Party autofill is not registered for this agreement.', 422);
    }
    if (taskId) {
      const task = await db.workflowTask.findFirst({ where: { id: taskId, organizationId: a.organizationId, templateId }, select: { id: true, documentId: true } });
      if (!task) throw new AppError('The selected task does not match this agreement.', 409);
      if (task.documentId) throw new AppError('This task already has a saved document. Reopen its authorized editing workflow to make changes.', 409);
    }
    const d = staffPartyMetadata(current.discovery);
    if (d.templateId !== templateId) throw conflict();
    if (!/^[a-z0-9_-]{1,64}$/i.test(target.scopeId) || !/^[a-z0-9_-]{1,100}$/i.test(target.instanceId)) {
      throw new AppError('The selected party entry is invalid. Reload the form and try again.', 422);
    }
    const registration = getPartyRegistration(d.agreement as AgreementKey);
    const scope = registration?.scopes.find(item => item.id === target.scopeId);
    if (!scope || (scope.unsupportedReason && !scope.staffSupported) || scope.cardinality === 'single' && target.instanceId !== 'singleton'
      || scope.cardinality === 'repeatable' && (!scope.containerFieldId || !scope.rowIdentityPath || target.instanceId === 'singleton')) {
      throw new AppError('Party autofill is not supported for this agreement section.', 422);
    }
    const selection = buildPartyAutofillSelection(d);
    const selectedClientFieldIds = new Set(selection.fields.map(field => field.fieldId));
    const state: Record<string, unknown> = {};
    if (scope.cardinality === 'repeatable') state[scope.statePath] = [{ [scope.rowIdentityPath!]: target.instanceId }];
    const discovered = discoverAgreementPartyScopes({ discovery: d, state, role: 'partner', authorizedTemplate: true, selectedClientFieldIds });
    const selectedScope = discovered.find(item => item.scopeId === scope.id);
    if (!selectedScope?.registered || !selectedScope.instances.some(item => item.id === target.instanceId)) {
      throw new AppError('No eligible agreement fields are available for this party entry.', 409);
    }
    return {
      fields: d.fields, agreement: d.agreement as AgreementKey,
      partyTarget: { agreement: d.agreement as AgreementKey, scopeId: target.scopeId, instanceId: target.instanceId,
        authorizedTemplate: true as const, partyConfirmed: true as const,
        availableInstanceIds: new Set(selectedScope.instances.map(item => item.id)) },
    };
  });
}

/** Party autofill metadata is visible to an employee only on their assigned, unsaved task. */
export async function getLawyerPartyAutofillMetadata(a: IntakeActor, templateId: string, taskId: string) {
  return transaction(async db => {
    await actor(db, a, ['EMPLOYEE']);
    const task = await db.workflowTask.findFirst({ where: { id: taskId, organizationId: a.organizationId, templateId, assigneeId: a.userId, status: { in: ['assigned', 'in_progress'] } }, select: { id: true, documentId: true } });
    if (!task) throw new AppError('This task is not assigned to your account.', 403);
    if (task.documentId) throw new AppError('This task already has a saved document. Use its existing editing workflow.', 409);
    await assertTemplateAccess(a.userId, a.organizationId, templateId, db);
    const current = await discovery(db, a.organizationId, templateId);
    if (!(AGREEMENT_KEYS as readonly string[]).includes(current.discovery.agreement)) throw new AppError('Party autofill is not registered for this agreement.', 422);
    const config = await db.clientIntakeConfiguration.findFirst({ where: { organizationId: a.organizationId, templateId }, include: { publishedDefinition: { select: { id: true, selection: true } } } });
    const definition = config?.publishedDefinition;
    return { discovery: staffPartyMetadata(current.discovery),
      ...(definition ? { publishedDefinition: { id: definition.id, selection: definition.selection as unknown as IntakeSelection } } : {}) };
  });
}

/** Server-resolved extraction scope for the currently assigned lawyer and unsaved workflow task. */
export async function getLawyerPartyExtractionContext(a: IntakeActor, templateId: string, target: ClientPartyExtractionTarget, taskId: string) {
  return transaction(async db => {
    await actor(db, a, ['EMPLOYEE']);
    const task = await db.workflowTask.findFirst({ where: { id: taskId, organizationId: a.organizationId, templateId, assigneeId: a.userId, status: { in: ['assigned', 'in_progress'] } }, select: { id: true, documentId: true } });
    if (!task) throw new AppError('This task is not assigned to your account.', 403);
    if (task.documentId) throw new AppError('This task already has a saved document. Use its existing editing workflow.', 409);
    await assertTemplateAccess(a.userId, a.organizationId, templateId, db);
    const current = await discovery(db, a.organizationId, templateId);
    if (!(AGREEMENT_KEYS as readonly string[]).includes(current.discovery.agreement)) throw new AppError('Party autofill is not registered for this agreement.', 422);
    const d = staffPartyMetadata(current.discovery);
    if (d.templateId !== templateId) throw conflict();
    if (!/^[a-z0-9_-]{1,64}$/i.test(target.scopeId) || !/^[a-z0-9_-]{1,100}$/i.test(target.instanceId)) {
      throw new AppError('The selected party entry is invalid. Reload the form and try again.', 422);
    }
    const registration = getPartyRegistration(d.agreement as AgreementKey);
    const scope = registration?.scopes.find(item => item.id === target.scopeId);
    if (!scope || (scope.unsupportedReason && !scope.staffSupported) || scope.cardinality === 'single' && target.instanceId !== 'singleton'
      || scope.cardinality === 'repeatable' && (!scope.containerFieldId || !scope.rowIdentityPath || target.instanceId === 'singleton')) {
      throw new AppError('Party autofill is not supported for this agreement section.', 422);
    }
    const selection = buildPartyAutofillSelection(d);
    const selectedClientFieldIds = new Set(selection.fields.map(field => field.fieldId));
    const state: Record<string, unknown> = {};
    if (scope.cardinality === 'repeatable') state[scope.statePath] = [{ [scope.rowIdentityPath!]: target.instanceId }];
    const discovered = discoverAgreementPartyScopes({ discovery: d, state, role: 'lawyer', authorizedTemplate: true, selectedClientFieldIds });
    const selectedScope = discovered.find(item => item.scopeId === scope.id);
    if (!selectedScope?.registered || !selectedScope.instances.some(item => item.id === target.instanceId)) {
      throw new AppError('No eligible agreement fields are available for this party entry.', 409);
    }
    return {
      fields: d.fields, agreement: d.agreement as AgreementKey,
      partyTarget: { agreement: d.agreement as AgreementKey, scopeId: target.scopeId, instanceId: target.instanceId,
        authorizedTemplate: true as const, partyConfirmed: true as const,
        availableInstanceIds: new Set(selectedScope.instances.map(item => item.id)) },
    };
  });
}

export async function saveIntakeDraft(a: IntakeActor, id: string, input: { expectedRevision: number; answers: unknown; contactPhone: string }) {
  return transaction(async db => {
    await actor(db, a, ['CLIENT']);
    const draft = await db.clientIntakeDraft.findFirst({ where: { id, organizationId: a.organizationId, ownerId: a.userId, submittedRequestId: null }, include: { definition: true } });
    if (!draft || draft.revision !== input.expectedRevision) throw conflict();
    const answers = validateAnswers(draft.definition, input.answers, false);
    if (!(await db.clientIntakeDraft.updateMany({ where: { id, ownerId: a.userId, organizationId: a.organizationId, revision: input.expectedRevision, submittedRequestId: null }, data: { answers: json(answers), contactPhone: input.contactPhone, revision: { increment: 1 } } })).count) throw conflict();
    return { id, revision: input.expectedRevision + 1 };
  });
}
export async function submitIntakeDraft(a: IntakeActor, id: string, input: { expectedRevision: number; idempotencyKey: string }) {
  return transaction(async db => {
    const user = await actor(db, a, ['CLIENT']);
    const draft = await db.clientIntakeDraft.findFirst({ where: { id, organizationId: a.organizationId, ownerId: a.userId }, include: { definition: true } });
    if (!draft || draft.revision !== input.expectedRevision) throw conflict();
    const digest = intakeHash({ draftId: id, revision: input.expectedRevision, definitionId: draft.definitionId, answers: draft.answers, phone: draft.contactPhone });
    const prior = await db.clientRequest.findUnique({ where: { requesterUserId_idempotencyKey: { requesterUserId: a.userId, idempotencyKey: input.idempotencyKey } } });
    if (prior) {
      if (prior.organizationId !== a.organizationId || prior.intakeSubmissionHash !== digest || prior.id !== draft.submittedRequestId) throw conflict();
      return { requestId: prior.id, revision: 1 };
    }
    if (draft.submittedRequestId) throw conflict();
    const service = await available(db, a.organizationId, draft.definition.templateId); await assertCurrent(db, draft.definition);
    const answers = validateAnswers(draft.definition, draft.answers, true);
    const contactPhone = draft.contactPhone.replace(/[\s()-]/g, '');
    if (!/^\+?[0-9]{7,15}$/.test(contactPhone)) throw new AppError('Enter a valid contact phone number.', 422);
    const request = await db.clientRequest.create({ data: {
      requesterUserId: a.userId, organizationId: a.organizationId, catalogTemplateId: draft.definition.templateId,
      offeringId: service.offeringId, idempotencyKey: input.idempotencyKey, serviceTitleSnapshot: service.title,
      intakeDefinitionId: draft.definitionId, intakeRevision: 1, intakeSubmissionHash: digest,
      intakeVersionSnapshot: draft.definition.version, intakeSnapshot: json(clientDefinition(draft.definition).fields), answers: json(answers),
      contactName: user.name, contactEmail: user.email, contactPhone
    } });
    await db.clientIntakeSubmission.create({ data: { organizationId: a.organizationId, requestId: request.id, definitionId: draft.definitionId, revision: 1, answers: json(answers), answersHash: intakeHash(answers), createdById: a.userId } });
    if (!(await db.clientIntakeDraft.updateMany({ where: { id, ownerId: a.userId, revision: input.expectedRevision, submittedRequestId: null }, data: { submittedRequestId: request.id } })).count) throw conflict();
    const partners = await db.user.findMany({ where: { organizationId: a.organizationId, role: 'BOSS', accountStatus: 'active' }, select: { id: true } });
    if (partners.length) await db.notification.createMany({ data: partners.map(p => ({ userId: p.id, title: 'New Client request', message: `${user.name} submitted ${service.title}.`, type: 'client_request' as const, linkId: request.id })) });
    return { requestId: request.id, revision: 1 };
  });
}

export async function correctIntakeRequest(a: IntakeActor, id: string, input: { expectedRevision: number; answers: unknown }) {
  return transaction(async db => {
    await actor(db, a, ['CLIENT']);
    const request = await db.clientRequest.findFirst({ where: { id, organizationId: a.organizationId, requesterUserId: a.userId, status: 'NEEDS_INFORMATION' }, include: { intakeDefinition: true } });
    if (!request?.intakeDefinition || request.intakeRevision !== input.expectedRevision) throw conflict();
    const answers = validateAnswers(request.intakeDefinition, input.answers, true);
    if (!(await db.clientRequest.updateMany({ where: { id, requesterUserId: a.userId, organizationId: a.organizationId, status: 'NEEDS_INFORMATION', intakeRevision: input.expectedRevision }, data: { answers: json(answers), intakeRevision: { increment: 1 }, status: 'SUBMITTED' } })).count) throw conflict();
    await db.clientIntakeSubmission.create({ data: { organizationId: a.organizationId, requestId: id, definitionId: request.intakeDefinitionId, revision: input.expectedRevision + 1, answers: json(answers), answersHash: intakeHash(answers), createdById: a.userId } });
    const partners = await db.user.findMany({ where: { organizationId: a.organizationId, role: 'BOSS', accountStatus: 'active' }, select: { id: true } });
    if (partners.length) await db.notification.createMany({ data: partners.map(p => ({ userId: p.id, title: 'Client response received', message: `Updated information is ready for ${request.serviceTitleSnapshot}.`, type: 'client_request' as const, linkId: id })) });
    return { requestId: id, revision: input.expectedRevision + 1 };
  });
}

export async function reviewIntakeRequest(a: IntakeActor, id: string) {
  return transaction(async db => {
    await actor(db, a, ['BOSS']);
    const request = await db.clientRequest.findFirst({ where: { id, organizationId: a.organizationId }, include: { intakeSubmissions: { orderBy: { revision: 'asc' } }, intakeDefinition: true } });
    if (!request) throw new AppError('Request not found.', 404);
    return { requestId: id, revision: request.intakeRevision, version: request.intakeDefinition?.version, definitionId: request.intakeDefinitionId, status: request.status, fields: request.intakeDefinition ? clientDefinition(request.intakeDefinition).fields : request.intakeSnapshot,
      submissions: request.intakeSubmissions.map(s => ({ id: s.id, revision: s.revision, answers: s.answers, legacyBaseline: s.legacyBaseline, createdAt: s.createdAt })) };
  });
}

export async function ownIntakeRequest(a: IntakeActor, id: string) {
  return transaction(async db => {
    await actor(db, a, ['CLIENT']);
    const request = await db.clientRequest.findFirst({ where: { id, organizationId: a.organizationId, requesterUserId: a.userId }, include: { intakeDefinition: true, intakeSubmissions: { orderBy: { revision: 'asc' } } } });
    if (!request?.intakeDefinition) throw new AppError('Agreement intake not found.', 404);
    return { requestId: id, revision: request.intakeRevision, status: request.status, partnerResponse: request.partnerResponse,
      ...clientDefinition(request.intakeDefinition), answers: request.answers,
      submissions: request.intakeSubmissions.map(s => ({ revision: s.revision, answers: s.answers, createdAt: s.createdAt })) };
  });
}

/** Reused inside conversion's transaction. Does not fabricate history for overwritten legacy answers. */
export async function pinAcceptedIntake(db: DB, request: { id: string; organizationId: string; intakeDefinitionId?: string | null; intakeRevision?: number; answers: unknown }, actorId: string) {
  if (env.CLIENT_INTAKE_ENABLED !== 'true' && !request.intakeDefinitionId) return null;
  assertIntakeEnabled();
  await actor(db, { userId: actorId, organizationId: request.organizationId, role: 'BOSS' }, ['BOSS']);
  if (request.intakeDefinitionId) {
    assertIntakeEnabled();
    const submission = await db.clientIntakeSubmission.findFirst({ where: { requestId: request.id, organizationId: request.organizationId, definitionId: request.intakeDefinitionId, revision: request.intakeRevision } });
    if (!submission || submission.answersHash !== intakeHash(request.answers)) throw conflict();
    const def = await db.clientIntakeDefinition.findFirst({ where: { id: request.intakeDefinitionId, organizationId: request.organizationId } });
    if (!def) throw conflict(); await assertCurrent(db, def);
    return submission.id;
  }
  const prior = await db.clientIntakeSubmission.findFirst({ where: { requestId: request.id, organizationId: request.organizationId }, orderBy: { revision: 'desc' } });
  if (prior && prior.answersHash === intakeHash(request.answers)) return prior.id;
  return (await db.clientIntakeSubmission.create({ data: { requestId: request.id, organizationId: request.organizationId, revision: (prior?.revision ?? 0) + 1, answers: json(request.answers), answersHash: intakeHash(request.answers), legacyBaseline: true, createdById: actorId } })).id;
}

export async function authorizedTaskIntake(db: DB, a: IntakeActor, taskId: string) {
  assertIntakeEnabled();
  await actor(db, a, ['BOSS', 'EMPLOYEE']);
  const task = await db.workflowTask.findFirst({ where: { id: taskId, organizationId: a.organizationId, ...(a.role === 'EMPLOYEE' ? { assigneeId: a.userId } : {}) }, include: { acceptedIntakeSubmission: { include: { definition: true, request: true } } } });
  const sub = task?.acceptedIntakeSubmission;
  if (!task || !sub || sub.organizationId !== a.organizationId || sub.request.organizationId !== a.organizationId
    || !['assigned', 'in_progress', 'draft_ready', 'under_review'].includes(task.status)
    || sub.request.convertedTaskId !== taskId || sub.request.convertedClientId !== task.clientId || sub.request.convertedMatterId !== task.matterId
    || sub.request.status !== 'CONVERTED' || sub.request.intakeDefinitionId !== sub.definitionId || sub.request.intakeRevision !== sub.revision
    || sub.answersHash !== intakeHash(sub.answers) || sub.answersHash !== intakeHash(sub.request.answers)
    || !sub.definition || sub.definition.templateId !== task.templateId || sub.definition.organizationId !== a.organizationId) throw new AppError('Task intake unavailable.', 404);
  await assertCurrent(db, sub.definition);
  return { task, submission: sub, definition: sub.definition };
}
export async function previewTaskIntake(a: IntakeActor, taskId: string) {
  return transaction(async db => {
    const { task, submission, definition } = await authorizedTaskIntake(db, a, taskId);
    const { d, s } = snapshot(definition);
    if (a.role === 'EMPLOYEE') await assertTemplateAccess(a.userId, a.organizationId, task.templateId, db);
    if (task.documentId) throw new AppError('This task already has a saved document. Revise it in the existing editor; automatic regeneration is unavailable.', 409);
    return { taskId: task.id, clientId: task.clientId, matterId: task.matterId, templateId: task.templateId, submissionId: submission.id, revision: submission.revision, sourceHash: definition.sourceHash,
      mappingVersion: definition.adapterVersion, answers: submission.answers, selection: s, discovery: d,
      requiresOverwriteConfirmation: true };
  });
}

/** Transaction-only provenance writer. Generation/save must succeed in the same transaction. */
export async function recordIntakePrefill(db: DB, a: IntakeActor, document: { id: string; templateId: string; templateVersionAtGeneration: string; clientId: string; matterId: string; currentVersion: number; organizationId: string; lockedAt: Date | null; status: string }, input: IntakePrefillInput) {
  assertIntakeEnabled();
  const { task, submission, definition } = await authorizedTaskIntake(db, a, input.taskId);
  if (input.submissionId !== submission.id || input.sourceHash !== definition.sourceHash || document.organizationId !== a.organizationId
    || document.templateId !== task.templateId || document.templateVersionAtGeneration !== definition.templateVersion
    || document.clientId !== task.clientId || document.matterId !== task.matterId || task.documentId !== document.id
    || document.lockedAt !== null || document.status === 'approved' || input.expectedDocumentVersion !== document.currentVersion - 1) throw conflict();
  const chosen = new Set((definition.selection as unknown as IntakeSelection).fields.map(f => f.fieldId));
  const leaf = new Set(flattenFields((definition.discovery as unknown as IntakeDiscovery).fields).filter(f => chosen.has(f.id) && !f.children.length).map(f => f.id));
  if (!input.confirmOverwrite || new Set(input.appliedFieldIds).size !== input.appliedFieldIds.length || input.appliedFieldIds.some(id => !leaf.has(id))) throw new AppError('Invalid applied intake fields.', 422);
  const proposals = buildPrefillChanges({ taskId: task.id, submissionId: submission.id, revision: submission.revision,
    sourceHash: definition.sourceHash, mappingVersion: definition.adapterVersion, answers: submission.answers as unknown as import('../../../shared/clientIntake/submission').IntakeAnswers,
    selection: definition.selection as unknown as IntakeSelection, discovery: definition.discovery as unknown as IntakeDiscovery }, {});
  const appliedProposals = proposals.filter(p => input.appliedFieldIds.includes(p.fieldId));
  const allowedPaths = new Set(appliedProposals.flatMap(p => p.writes.map(w => w.path)));
  if (new Set(input.appliedPaths).size !== input.appliedPaths.length || input.appliedPaths.some(p => !allowedPaths.has(p))
    || input.appliedFieldIds.some(id => !appliedProposals.some(p => p.fieldId === id && p.writes.some(w => input.appliedPaths.includes(w.path))))) throw new AppError('Applied intake paths do not match the accepted submission.', 422);
  await db.documentIntakePrefill.create({ data: { organizationId: a.organizationId, taskId: task.id, documentId: document.id,
    documentVersion: document.currentVersion, submissionId: submission.id, sourceHash: definition.sourceHash,
    mappingVersion: definition.adapterVersion, appliedFieldIds: input.appliedFieldIds, appliedPaths: input.appliedPaths, actorId: a.userId } });
}
