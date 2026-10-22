import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import current from '../../shared/clientIntake/builtin.generated.json';
import baseline from '../../server/src/services/client-intake-legacy-v1.json';
import { isCompatibleLegacyIntake } from '../../server/src/services/client-intake-compatibility';
import { canonicalJson, discoverBuiltin } from '../../shared/clientIntake/discovery';
import { canCollectField, needsPartnerReview } from '../../shared/clientIntake/collectionPolicy';
import { planFieldAddition, planFieldRemoval } from '../../shared/clientIntake/builderSelection';
import { flattenFields, validateSelection } from '../../shared/clientIntake/selection';
import { publicIntakeFields } from '../../shared/clientIntake/submission';
import { intakeBuilderSchema } from '../../server/src/schemas/client-intake.schemas';
import type { AgreementKey, FieldSelection, IntakeDiscovery, IntakeSelection } from '../../shared/clientIntake/types';

const ids = ['tpl_house_rental', 'tpl_agreement_of_sale', 'tpl_gift_deed', 'tpl_release_deed', 'tpl_simple_mortgage_deed', 'tpl_trust_deed', 'tpl_will', 'tpl_lease_agreement', 'spa'];
const get = (index: number) => discoverBuiltin({ organizationId: 'org', templateId: ids[index], templateVersion: '1.0', ...(index === 8 ? { documentType: 'special_power_of_attorney' } : {}) }, current[index].agreement as AgreementKey);
const selection = (d: IntakeDiscovery, fields: FieldSelection[]): IntakeSelection => ({ organizationId: d.organizationId, templateId: d.templateId, templateVersion: d.templateVersion, sourceHash: d.sourceHash, fields });
const source = { contentTemplate: '<p>Unchanged template</p>', variables: [{ id: 'v', key: 'name', type: 'text', required: true, options: [] }] };
const boundHash = (adapterHash: string, template = source) => createHash('sha256').update(canonicalJson({ adapterHash, content: template.contentTemplate, variables: template.variables })).digest('hex');

describe('partner field policy and atomic selection', () => {
  it.each(current.map((d, i) => [d.agreement, i] as const))('%s exposes the same stable input IDs and exact mappings', (_, index) => {
    const d = get(index), old = flattenFields(baseline[index].fields as any), fields = flattenFields(d.fields);
    expect(fields.map(f => f.id)).toEqual(old.map(f => f.id));
    expect(fields.map(f => f.mapping)).toEqual(old.map(f => f.mapping));
    expect(fields.map(f => f.condition)).toEqual(old.map(f => f.condition));
    expect(fields.map(f => f.options)).toEqual(old.map(f => f.options));
    for (const f of fields.filter(canCollectField)) {
      const plan = planFieldAddition(d.fields, [], f.id);
      expect(plan.blocked, f.id).toEqual([]);
      expect(validateSelection(d, selection(d, plan.next)), f.id).toEqual([]);
      expect(() => publicIntakeFields(d, selection(d, plan.next)), f.id).not.toThrow();
    }
  });
  it('unlocks exactly 70 reviewed nodes; all 16 protected controls stay protected', () => {
    const fields = current.flatMap(d => flattenFields(d.fields as any));
    expect(fields.filter(needsPartnerReview)).toHaveLength(70);
    expect(fields.filter(f => !canCollectField(f))).toHaveLength(16);
    expect(fields.filter(f => /stampPaper|requiresEsign/i.test(f.mapping.statePath)).every(f => !canCollectField(f))).toBe(true);
    expect(fields.find(f => f.id === 'mortgage:witnesses.stamp_paper_space')?.owner).toBe('system');
  });
  it('requires explicit authorization at server validation, not only in the UI', () => {
    const d = get(2), plan = planFieldAddition(d.fields, [], 'gift:relationshipToDonor');
    expect(plan.review.map(f => f.id)).toContain('gift:includeRelationshipRecital');
    const fields = plan.next.map(({ fieldId, required }) => ({ fieldId, required }));
    expect(validateSelection(d, selection(d, fields)).map(i => i.code)).toContain('REVIEW_AUTHORIZATION_REQUIRED');
    expect(intakeBuilderSchema.safeParse({ expectedRevision: 0, sourceHash: d.sourceHash, fields: plan.next }).success).toBe(true);
    expect(intakeBuilderSchema.safeParse({ expectedRevision: 0, sourceHash: d.sourceHash, fields: [{ ...plan.next[0], reviewAuthorized: false }] }).success).toBe(false);
  });
  it('never partially adds a field with a protected dependency', () => {
    const d = get(2), f = d.fields.find(f => f.id === 'gift:relationshipToDonor')!;
    f.dependencies.push('gift:stampPaperSpace');
    const existing = planFieldAddition(d.fields, [], 'gift:executionDate').next;
    const plan = planFieldAddition(d.fields, existing, f.id);
    expect(plan.blocked).not.toEqual([]); expect(plan.next).toBe(existing);
  });
  it('rejects unsupported controls and protected ownership even with a review flag', () => {
    const field = flattenFields(get(0).fields).find(needsPartnerReview)!;
    expect(canCollectField({ ...field, control: 'file-upload' as any })).toBe(false);
    expect(canCollectField({ ...field, owner: 'system' })).toBe(false);
    expect(canCollectField({ ...field, owner: 'calculated' })).toBe(false);
  });
  it('counts only selected dependencies during removal and retains independent fields', () => {
    const d = get(2), first = planFieldAddition(d.fields, [], 'gift:relationshipToDonor');
    const both = planFieldAddition(d.fields, first.next, 'gift:executionDate');
    const removed = planFieldRemoval(d.fields, both.next, 'gift:includeRelationshipRecital');
    expect(removed.removed).toHaveLength(2);
    expect(removed.next.map(f => f.fieldId)).toEqual(['gift:executionDate']);
  });
  it('corrects new Will repeater and Sale optional payment metadata without editing old snapshots', () => {
    expect(get(6).fields.find(f => f.sourceId === 'beneficiaries')?.control).toBe('repeater');
    expect(baseline[6].fields.find(f => f.sourceId === 'beneficiaries')?.control).toBe('text');
    const payments = get(1).fields.find(f => f.sourceId === 'paymentInstallments')!;
    expect(payments.constraints.minItems).toBe(0);
    expect(payments.children.find(f => f.sourceId.endsWith('amountInWords'))?.documentRequired).toBe(false);
  });
});

describe('immutable publication compatibility', () => {
  it.each(current.map((d, i) => [d.agreement, i] as const))('%s accepts only the exact reviewed historical contract against unchanged template records', (_, index) => {
    const d = get(index), old = baseline[index], hash = boundHash(old.sourceHash);
    const snapshot = { ...d, adapterVersion: old.adapterVersion, fields: structuredClone(old.fields), sourceHash: hash };
    const def = { organizationId: d.organizationId, templateId: d.templateId, sourceHash: hash, discovery: snapshot };
    expect(isCompatibleLegacyIntake(def, d, source)).toBe(true);
    expect(isCompatibleLegacyIntake(def, d, { ...source, contentTemplate: 'changed' })).toBe(false);
    expect(isCompatibleLegacyIntake(def, d, { ...source, variables: [{ ...source.variables[0], required: false }] })).toBe(false);
    expect(isCompatibleLegacyIntake({ ...def, organizationId: 'other' }, d, source)).toBe(false);
    expect(isCompatibleLegacyIntake({ ...def, discovery: { ...snapshot, templateVersion: '2.0' } }, d, source)).toBe(false);
    expect(isCompatibleLegacyIntake({ ...def, discovery: { ...snapshot, fields: [] } }, d, source)).toBe(false);
    expect(isCompatibleLegacyIntake({ ...def, sourceHash: 'invented' }, d, source)).toBe(false);
  });
});
