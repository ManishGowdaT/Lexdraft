import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { AGREEMENT_KEYS } from '../../shared/clientIntake';
import { planRestoreAll } from '../../shared/clientIntake/builderSelection';
import { getPartyRegistration } from '../../shared/documentAutofill/registry';
import { mapDocumentCandidates } from '../../server/src/services/document-autofill/partyMapping.service';

const db = vi.hoisted(() => ({ user: { findFirst: vi.fn() }, legalTemplate: { findFirst: vi.fn() },
  clientIntakeConfiguration: { findFirst: vi.fn() }, clientIntakeDraft: { findFirst: vi.fn() }, clientRequest: { findFirst: vi.fn() }, $transaction: vi.fn() }));
vi.mock('../../server/src/lib/prisma', () => ({ prisma: db }));
vi.mock('../../server/src/config/env', () => ({ env: { CLIENT_REQUESTS_ENABLED: 'true', CLIENT_INTAKE_ENABLED: 'true' } }));
vi.mock('../../server/src/middlewares/errorHandler', () => ({ AppError: class extends Error { constructor(message: string, public statusCode: number) { super(message); } } }));
import { getClientIntakeExtractionContext, getClientRequestExtractionContext, getIntakeBuilder } from '../../server/src/services/client-intake.service';

describe('published client party upload', () => {
  const client = { userId: 'client', organizationId: 'org', role: 'CLIENT' };
  const ids = ['tpl_house_rental', 'tpl_agreement_of_sale', 'tpl_gift_deed', 'tpl_release_deed', 'tpl_simple_mortgage_deed', 'tpl_trust_deed', 'tpl_will', 'tpl_lease_agreement', 'test-spa'];
  const rowId = '11111111-1111-4111-8111-111111111111';
  beforeEach(() => {
    vi.resetAllMocks(); db.$transaction.mockImplementation(fn => fn(db));
    db.user.findFirst.mockImplementation(({ where }) => ({ role: where.id === 'partner' ? 'BOSS' : 'CLIENT' }));
  });
  async function fixture(agreement: typeof AGREEMENT_KEYS[number]) {
    const template = { id: ids[AGREEMENT_KEYS.indexOf(agreement)], organizationId: 'org', status: 'active', version: '1.0',
      documentType: agreement === 'spa' ? 'special_power_of_attorney' : undefined, contentTemplate: '', variables: [] };
    db.legalTemplate.findFirst.mockResolvedValue(template);
    const { discovery } = await getIntakeBuilder({ userId: 'partner', organizationId: 'org', role: 'BOSS' }, template.id);
    const selection = { organizationId: 'org', templateId: template.id, templateVersion: '1.0', sourceHash: discovery.sourceHash,
      fields: planRestoreAll(discovery.fields, []).next };
    const answers: Record<string, unknown> = {};
    for (const scope of getPartyRegistration(agreement)!.scopes) if (scope.containerFieldId) {
      answers[scope.containerFieldId] = agreement === 'house-rental' ? ['', ''] : [{ _rowId: rowId }];
    }
    const definition = { id: 'definition', organizationId: 'org', templateId: template.id, sourceHash: discovery.sourceHash, discovery, selection };
    db.clientIntakeDraft.findFirst.mockResolvedValue({ answers, definition });
    db.clientRequest.findFirst.mockResolvedValue({ answers, intakeDefinition: definition });
    return { answers, selection };
  }
  it.each(AGREEMENT_KEYS)('extracts only published fields for every %s party', async agreement => {
    const { answers } = await fixture(agreement);
    for (const scope of getPartyRegistration(agreement)!.scopes) {
      const scalar = agreement === 'house-rental';
      const instanceId = scalar ? `scalar-1-${createHash('sha256').update(JSON.stringify(answers[scope.containerFieldId!])).digest('hex')}`
        : scope.cardinality === 'single' ? 'singleton' : rowId;
      const context = await getClientIntakeExtractionContext(client, 'draft', { scopeId: scope.id, instanceId });
      const mapped = mapDocumentCandidates({ ...context, agreement, document: { contractVersion: 1, format: 'text', method: 'plain-text',
        text: 'Name: Alice Example', warnings: [], blocks: [{ text: 'Name: Alice Example', source: { kind: 'line', line: 1 } }] } });
      expect(mapped.suggestions.length, `${agreement}/${scope.id}`).toBeGreaterThan(0);
      expect(mapped.suggestions.every(item => item.partyTarget?.instanceId === instanceId)).toBe(true);
    }
  });
  it('rejects stale scalar snapshots and excluded fields', async () => {
    const { answers, selection } = await fixture('house-rental');
    const instanceId = `scalar-0-${createHash('sha256').update(JSON.stringify(['old'])).digest('hex')}`;
    await expect(getClientIntakeExtractionContext(client, 'draft', { scopeId: 'landlords', instanceId })).rejects.toMatchObject({ statusCode: 409 });
    selection.fields = selection.fields.filter(field => field.fieldId !== 'house-rental:landlords');
    const current = `scalar-0-${createHash('sha256').update(JSON.stringify(answers['house-rental:landlords'])).digest('hex')}`;
    await expect(getClientIntakeExtractionContext(client, 'draft', { scopeId: 'landlords', instanceId: current })).rejects.toMatchObject({ statusCode: 409 });
  });
  it('supports a new scalar entry in an owned information-request correction without storing it', async () => {
    await fixture('house-rental');
    const instanceId = `scalar-2-${createHash('sha256').update(JSON.stringify(['', '', ''])).digest('hex')}`;
    const context = await getClientRequestExtractionContext(client, 'request', { scopeId: 'tenants', instanceId });
    expect(context.partyTarget?.instanceId).toBe(instanceId);
    expect(db.clientRequest.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ requesterUserId: 'client', organizationId: 'org', status: 'NEEDS_INFORMATION' }) }));
  });
});
