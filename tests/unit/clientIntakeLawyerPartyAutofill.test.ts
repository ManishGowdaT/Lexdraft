import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  user: { findFirst: vi.fn() }, legalTemplate: { findFirst: vi.fn() }, workflowTask: { findFirst: vi.fn() },
  clientIntakeConfiguration: { findFirst: vi.fn() }, $transaction: vi.fn(),
}));
vi.mock('../../server/src/lib/prisma', () => ({ prisma: db }));
vi.mock('../../server/src/config/env', () => ({ env: { CLIENT_REQUESTS_ENABLED: 'true', CLIENT_INTAKE_ENABLED: 'true' } }));
vi.mock('../../server/src/middlewares/errorHandler', () => ({ AppError: class extends Error { constructor(message: string, public statusCode: number) { super(message); } } }));

import { getIntakeBuilder, getLawyerPartyAutofillMetadata, getLawyerPartyExtractionContext, getPartnerPartyExtractionContext } from '../../server/src/services/client-intake.service';
import { planRestoreAll } from '../../shared/clientIntake/builderSelection';
import type { IntakeSelection } from '../../shared/clientIntake/types';

describe('assigned lawyer party OCR context', () => {
  const partner = { userId: 'partner', organizationId: 'org', role: 'BOSS' };
  const lawyer = { userId: 'lawyer', organizationId: 'org', role: 'EMPLOYEE' };
  let definition: any;
  let task: any;
  let lawyerAccessMode: 'ALL' | 'NONE' = 'ALL';

  beforeEach(async () => {
    vi.resetAllMocks();
    db.$transaction.mockImplementation(fn => fn(db));
    lawyerAccessMode = 'ALL';
    db.user.findFirst.mockImplementation(({ where }) => ({ id: where.id, role: where.id === 'partner' ? 'BOSS' : 'EMPLOYEE', accountStatus: 'active',
      templateAccessMode: where.id === 'partner' ? 'ALL' : lawyerAccessMode, templateCategoryKeys: [] }));
    const template = { id: 'tpl_agreement_of_sale', organizationId: 'org', status: 'active', version: '1.0', documentType: 'agreement_of_sale', contentTemplate: '<p>Fixture</p>', variables: [] };
    db.legalTemplate.findFirst.mockResolvedValue(template);
    const discovery = (await getIntakeBuilder(partner, template.id)).discovery;
    const fields = planRestoreAll(discovery.fields, []).next;
    const selection: IntakeSelection = { organizationId: 'org', templateId: discovery.templateId, templateVersion: discovery.templateVersion, sourceHash: discovery.sourceHash, fields };
    definition = { id: 'published-v1', organizationId: 'org', templateId: template.id, sourceHash: discovery.sourceHash, discovery, selection };
    db.clientIntakeConfiguration.findFirst.mockResolvedValue({ publishedDefinition: definition });
    task = { id: 'task-1', organizationId: 'org', templateId: template.id, assigneeId: 'lawyer', status: 'in_progress', documentId: null };
    db.workflowTask.findFirst.mockImplementation(({ where }) => where.id === task.id && where.organizationId === task.organizationId
      && where.templateId === task.templateId && where.assigneeId === task.assigneeId && where.status.in.includes(task.status) ? task : null);
  });

  it('returns only the current published form for the assigned lawyer task', async () => {
    const result = await getLawyerPartyAutofillMetadata(lawyer, definition.templateId, task.id);
    expect(result.publishedDefinition).toMatchObject({ id: 'published-v1', selection: definition.selection });
    expect(db.workflowTask.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ assigneeId: 'lawyer', organizationId: 'org', templateId: definition.templateId }) }));
  });

  it('rejects another lawyer, cross-organization tasks, inactive tasks, and tasks with saved documents', async () => {
    await expect(getLawyerPartyAutofillMetadata({ ...lawyer, userId: 'other-lawyer' }, definition.templateId, task.id)).rejects.toMatchObject({ statusCode: 403 });
    await expect(getLawyerPartyAutofillMetadata({ ...lawyer, organizationId: 'other-org' }, definition.templateId, task.id)).rejects.toMatchObject({ statusCode: 403 });
    task.status = 'completed';
    await expect(getLawyerPartyAutofillMetadata(lawyer, definition.templateId, task.id)).rejects.toMatchObject({ statusCode: 403 });
    task.status = 'in_progress'; task.documentId = 'saved-document';
    await expect(getLawyerPartyAutofillMetadata(lawyer, definition.templateId, task.id)).rejects.toMatchObject({ statusCode: 409 });
  });

  it('also enforces the partner-configured lawyer template-category permission', async () => {
    lawyerAccessMode = 'NONE';
    await expect(getLawyerPartyAutofillMetadata(lawyer, definition.templateId, task.id)).rejects.toMatchObject({ statusCode: 403 });
  });

  it('rejects an unregistered party target and never returns fields for a different assignment', async () => {
    await expect(getLawyerPartyExtractionContext(lawyer, definition.templateId, { scopeId: 'not-a-party', instanceId: 'row-1' }, task.id)).rejects.toMatchObject({ statusCode: 422 });
    task.assigneeId = 'reassigned-lawyer';
    await expect(getLawyerPartyExtractionContext(lawyer, definition.templateId, { scopeId: 'vendors', instanceId: 'row-1' }, task.id)).rejects.toMatchObject({ statusCode: 403 });
  });

  it('returns only registry-mapped party fields for a valid assigned task', async () => {
    const context = await getLawyerPartyExtractionContext(lawyer, definition.templateId, { scopeId: 'vendors', instanceId: 'vendor-row-1' }, task.id);
    expect(context.partyTarget).toMatchObject({ scopeId: 'vendors', instanceId: 'vendor-row-1', authorizedTemplate: true });
    expect(context.fields.length).toBeGreaterThan(0);
    expect(context.agreement).toBe('sale');
  });

  it('allows staff party document autofill when no client intake form has been published', async () => {
    db.clientIntakeConfiguration.findFirst.mockResolvedValue(null);
    const metadata = await getLawyerPartyAutofillMetadata(lawyer, definition.templateId, task.id);
    expect(metadata.discovery.templateId).toBe(definition.templateId);
    expect(metadata).not.toHaveProperty('publishedDefinition');

    const lawyerContext = await getLawyerPartyExtractionContext(lawyer, definition.templateId, { scopeId: 'vendors', instanceId: 'vendor-row-1' }, task.id);
    expect(lawyerContext.fields.length).toBeGreaterThan(0);
    expect(lawyerContext.partyTarget).toMatchObject({ scopeId: 'vendors', instanceId: 'vendor-row-1' });

    const partnerContext = await getPartnerPartyExtractionContext(partner, definition.templateId, { scopeId: 'vendors', instanceId: 'vendor-row-1' });
    expect(partnerContext.fields.length).toBeGreaterThan(0);
    expect(partnerContext.partyTarget).toMatchObject({ scopeId: 'vendors', instanceId: 'vendor-row-1' });
  });
});
