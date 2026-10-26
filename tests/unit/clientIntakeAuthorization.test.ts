import { beforeEach, describe, expect, it, vi } from 'vitest';
const db = vi.hoisted(() => ({
  user: { findFirst: vi.fn() }, legalTemplate: { findFirst: vi.fn() },
  clientIntakeConfiguration: { findFirst: vi.fn(), create: vi.fn(), updateMany: vi.fn(), findUnique: vi.fn() },
  clientIntakeDefinition: { findFirst: vi.fn(), create: vi.fn() }, workflowTask: { findFirst: vi.fn() }, documentIntakePrefill: { create: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock('../../server/src/lib/prisma', () => ({ prisma: db }));
vi.mock('../../server/src/config/env', () => ({ env: { CLIENT_REQUESTS_ENABLED: 'true', CLIENT_INTAKE_ENABLED: 'true' } }));
vi.mock('../../server/src/middlewares/errorHandler', () => ({ AppError: class extends Error { constructor(message: string, public statusCode: number) { super(message); } } }));
import { getIntakeBuilder, intakeHash, previewTaskIntake, recordIntakePrefill, saveIntakeBuilder, publishIntakeBuilder } from '../../server/src/services/client-intake.service';
import legacy from '../../server/src/services/client-intake-legacy-v1.json';
import { planFieldAddition } from '../../shared/clientIntake/builderSelection';

describe('Phase 6 staff authority and tampered provenance', () => {
  const partner = { userId: 'partner', organizationId: 'org', role: 'BOSS' };
  let task: any;
  let definition: any;
  let input: any;
  const doc = { id: 'doc', organizationId: 'org', templateId: 'tpl_house_rental', templateVersionAtGeneration: '1.0', clientId: 'client', matterId: 'matter', currentVersion: 1, lockedAt: null, status: 'draft' };
  beforeEach(async () => {
    vi.resetAllMocks();
    db.$transaction.mockImplementation(fn => fn(db));
    db.user.findFirst.mockImplementation(({ where }) => ({ id: where.id, role: where.id === 'partner' ? 'BOSS' : 'EMPLOYEE', templateAccessMode: 'ALL', templateCategoryKeys: [] }));
    db.legalTemplate.findFirst.mockResolvedValue({ id: 'tpl_house_rental', organizationId: 'org', status: 'active', version: '1.0', contentTemplate: '<p>Fixture</p>', variables: [] });
    db.clientIntakeConfiguration.findFirst.mockResolvedValue(null);
    const d = (await getIntakeBuilder(partner, 'tpl_house_rental')).discovery;
    const field = d.fields.find(f => f.sourceId === 'propertyAddress')!;
    const answers = { [field.id]: 'Synthetic address' };
    definition = { id: 'definition', organizationId: 'org', templateId: d.templateId, templateVersion: '1.0', sourceHash: d.sourceHash, adapterVersion: d.adapterVersion, discovery: d,
      selection: { organizationId: 'org', templateId: d.templateId, templateVersion: '1.0', sourceHash: d.sourceHash, fields: [{ fieldId: field.id, required: field.requiredPolicy === 'required' }] } };
    task = { id: 'task', organizationId: 'org', templateId: d.templateId, assigneeId: 'lawyer', clientId: 'client', matterId: 'matter', status: 'assigned', documentId: null,
      acceptedIntakeSubmission: { id: 'submission', organizationId: 'org', revision: 1, definitionId: 'definition', answers, answersHash: intakeHash(answers), definition,
        request: { organizationId: 'org', convertedTaskId: 'task', convertedClientId: 'client', convertedMatterId: 'matter', status: 'CONVERTED', intakeDefinitionId: 'definition', intakeRevision: 1, answers } } };
    db.workflowTask.findFirst.mockImplementation(({ where }) => where.organizationId === task.organizationId && (!where.assigneeId || where.assigneeId === task.assigneeId) ? task : null);
    input = { taskId: 'task', submissionId: 'submission', sourceHash: d.sourceHash, appliedFieldIds: [field.id], appliedPaths: ['propertyAddress'], expectedDocumentVersion: 0, confirmOverwrite: true };
    db.documentIntakePrefill.create.mockResolvedValue({ id: 'audit' });
  });
  it('allows only the assigned lawyer and organization-scoped partner', async () => {
    expect((await previewTaskIntake({ ...partner, userId: 'lawyer', role: 'EMPLOYEE' }, 'task')).submissionId).toBe('submission');
    await expect(previewTaskIntake({ ...partner, userId: 'other', role: 'EMPLOYEE' }, 'task')).rejects.toMatchObject({ statusCode: 404 });
    await expect(previewTaskIntake({ ...partner, organizationId: 'other' }, 'task')).rejects.toMatchObject({ statusCode: 404 });
    await expect(previewTaskIntake({ ...partner, role: 'CLIENT' }, 'task')).rejects.toMatchObject({ statusCode: 403 });
  });
  it('refuses suspended accounts, completed tasks and saved-document regeneration', async () => {
    db.user.findFirst.mockResolvedValueOnce(null);
    await expect(previewTaskIntake(partner, 'task')).rejects.toMatchObject({ statusCode: 403 });
    task.status = 'completed'; await expect(previewTaskIntake(partner, 'task')).rejects.toMatchObject({ statusCode: 404 });
    task.status = 'assigned'; task.documentId = 'doc'; await expect(previewTaskIntake(partner, 'task')).rejects.toMatchObject({ statusCode: 409 });
  });
  it('refuses stale source and mismatched immutable answers', async () => {
    definition.sourceHash = 'stale'; await expect(previewTaskIntake(partner, 'task')).rejects.toMatchObject({ statusCode: 409 });
    task.acceptedIntakeSubmission.answersHash = 'tampered'; await expect(previewTaskIntake(partner, 'task')).rejects.toMatchObject({ statusCode: 404 });
  });
  it('refuses reassignment between preview and persistence', async () => {
    const lawyer = { ...partner, userId: 'lawyer', role: 'EMPLOYEE' };
    await previewTaskIntake(lawyer, 'task'); task.assigneeId = 'new-lawyer'; task.documentId = 'doc';
    await expect(recordIntakePrefill(db as any, lawyer, doc as any, input)).rejects.toMatchObject({ statusCode: 404 });
    expect(db.documentIntakePrefill.create).not.toHaveBeenCalled();
  });
  it('rejects invented paths, wrong submission, document version and locked target', async () => {
    task.documentId = 'doc';
    await expect(recordIntakePrefill(db as any, partner, doc as any, { ...input, appliedPaths: ['clauseLayout.order'] })).rejects.toMatchObject({ statusCode: 422 });
    await expect(recordIntakePrefill(db as any, partner, doc as any, { ...input, submissionId: 'other' })).rejects.toMatchObject({ statusCode: 409 });
    await expect(recordIntakePrefill(db as any, partner, doc as any, { ...input, expectedDocumentVersion: 2 })).rejects.toMatchObject({ statusCode: 409 });
    await expect(recordIntakePrefill(db as any, partner, { ...doc, lockedAt: new Date() } as any, input)).rejects.toMatchObject({ statusCode: 409 });
    expect(db.documentIntakePrefill.create).not.toHaveBeenCalled();
  });
  it('records exact source, concrete path and saved version after authorization', async () => {
    task.documentId = 'doc'; await recordIntakePrefill(db as any, partner, doc as any, input);
    expect(db.documentIntakePrefill.create).toHaveBeenCalledWith({ data: expect.objectContaining({ taskId: 'task', submissionId: 'submission', documentVersion: 1, appliedPaths: ['propertyAddress'], actorId: 'partner' }) });
  });
  it('preserves assigned-task autofill from an immutable pre-policy publication, but rejects real source changes', async () => {
    const old = legacy.find(d => d.agreement === 'house-rental')!;
    const hash = intakeHash({ adapterHash: old.sourceHash, content: '<p>Fixture</p>', variables: [] });
    definition.sourceHash = hash; definition.adapterVersion = old.adapterVersion;
    definition.discovery = { ...definition.discovery, fields: structuredClone(old.fields), adapterVersion: old.adapterVersion, sourceHash: hash };
    definition.selection.sourceHash = hash;
    const before = JSON.stringify(task.acceptedIntakeSubmission.answers);
    const result = await previewTaskIntake({ ...partner, userId: 'lawyer', role: 'EMPLOYEE' }, 'task');
    expect(result.sourceHash).toBe(hash);
    expect(result.discovery.adapterVersion).toBe('1.1.0');
    expect(JSON.stringify(task.acceptedIntakeSubmission.answers)).toBe(before);
    db.legalTemplate.findFirst.mockResolvedValue({ id: definition.templateId, status: 'active', version: '1.0', contentTemplate: '<p>Changed</p>', variables: [] });
    await expect(previewTaskIntake(partner, 'task')).rejects.toMatchObject({ statusCode: 409 });
  });
  it('persists the exclusion-workflow marker in existing JSON without changing field selections', async () => {
    const d = (await getIntakeBuilder(partner, 'tpl_house_rental')).discovery;
    const fields = planFieldAddition(d.fields, [], 'house-rental:propertyAddress').next;
    db.clientIntakeConfiguration.findUnique.mockResolvedValue({ revision: 1 });
    await saveIntakeBuilder(partner, d.templateId, { expectedRevision: 0, sourceHash: d.sourceHash, fields, builderMode: 'exclude-v1' });
    expect(db.clientIntakeConfiguration.create).toHaveBeenCalledWith({ data: expect.objectContaining({ selection: expect.objectContaining({ fields, builderMode: 'exclude-v1' }) }) });
  });
  it('persists partner review authorization and publishes a new immutable version without updating old definitions', async () => {
    const d = (await getIntakeBuilder(partner, 'tpl_house_rental')).discovery;
    const plan = planFieldAddition(d.fields, [], 'house-rental:pets');
    const selection = { organizationId: 'org', templateId: d.templateId, templateVersion: '1.0', sourceHash: d.sourceHash, fields: plan.next };
    const draft = { id: 'config', revision: 1, sourceHash: d.sourceHash, selection };
    db.clientIntakeConfiguration.findUnique.mockResolvedValue(draft);
    db.clientIntakeConfiguration.findFirst.mockResolvedValue(draft);
    db.clientIntakeConfiguration.updateMany.mockResolvedValue({ count: 1 });
    db.legalTemplate.findFirst.mockResolvedValue({ id: d.templateId, organizationId: 'org', status: 'active', version: '1.0', contentTemplate: '<p>Fixture</p>', variables: [], clientCatalogVisibility: 'PUBLIC', clientTitle: 'House rental', clientDescription: 'A published rental service.', clientCategory: 'Property' });
    await expect(saveIntakeBuilder(partner, d.templateId, { expectedRevision: 0, sourceHash: d.sourceHash, fields: plan.next.map(({ fieldId, required }) => ({ fieldId, required })) })).rejects.toMatchObject({ statusCode: 422 });
    expect(db.clientIntakeConfiguration.create).not.toHaveBeenCalled();
    await saveIntakeBuilder(partner, d.templateId, { expectedRevision: 0, sourceHash: d.sourceHash, fields: plan.next });
    expect(db.clientIntakeConfiguration.create).toHaveBeenCalledWith({ data: expect.objectContaining({ selection }) });
    db.clientIntakeDefinition.findFirst.mockResolvedValue({ id: 'old', version: 4 });
    db.clientIntakeDefinition.create.mockResolvedValue({ id: 'new', version: 5 });
    expect(await publishIntakeBuilder(partner, d.templateId, 1)).toMatchObject({ definitionId: 'new', version: 5 });
    expect(db.clientIntakeDefinition.create).toHaveBeenCalledWith({ data: expect.objectContaining({ version: 5, selection, createdById: 'partner' }) });
    db.clientIntakeConfiguration.updateMany.mockResolvedValue({ count: 0 });
    await expect(saveIntakeBuilder(partner, d.templateId, { expectedRevision: 1, sourceHash: d.sourceHash, fields: plan.next })).rejects.toMatchObject({ statusCode: 409 });
    await expect(saveIntakeBuilder({ ...partner, role: 'CLIENT' }, d.templateId, { expectedRevision: 1, sourceHash: d.sourceHash, fields: plan.next })).rejects.toMatchObject({ statusCode: 403 });
  });
});
