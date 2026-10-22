import { describe, expect, it } from 'vitest';
import { AGREEMENT_KEYS, discoverBuiltin, flattenFields, encodeMappedInput, readPath } from '../../shared/clientIntake';
import { applyPrefill, buildPrefillChanges, type PrefillSource } from '../../shared/clientIntake/prefill';
import { validateIntakeAnswers } from '../../shared/clientIntake/submission';
import type { AgreementKey, IntakeField } from '../../shared/clientIntake/types';
import { needsPartnerReview } from '../../shared/clientIntake/collectionPolicy';
import { planFieldAddition } from '../../shared/clientIntake/builderSelection';
import snapshots from '../../docs/evidence/client-intake-phase0/default-state-snapshots.json';
import { compileHouseAgreement } from '../../src/utils/HouseAgreementCompiler';
import { compileAgreementOfSale } from '../../src/utils/AgreementOfSaleCompiler';
import { compileGiftDeed } from '../../src/utils/GiftDeedCompiler';
import { compileReleaseDeed } from '../../src/utils/ReleaseDeedCompiler';
import { compileMortgageDeed } from '../../src/utils/MortgageDeedCompiler';
import { compileTrustDeed } from '../../src/utils/TrustDeedCompiler';
import { compileWill } from '../../src/utils/WillCompiler';
import { compileLeaseAgreement } from '../../src/utils/LeaseAgreementCompiler';
import { compileSpecialPowerOfAttorney } from '../../shared/specialPowerOfAttorneyCompiler';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';

const ids = ['tpl_house_rental', 'tpl_agreement_of_sale', 'tpl_gift_deed', 'tpl_release_deed', 'tpl_simple_mortgage_deed', 'tpl_trust_deed', 'tpl_will', 'tpl_lease_agreement', 'test-spa'];
const discovery = (key: AgreementKey) => discoverBuiltin({ organizationId: 'test-org', templateId: ids[AGREEMENT_KEYS.indexOf(key)], templateVersion: '1.0', ...(key === 'spa' ? { documentType: 'special_power_of_attorney' } : {}) }, key);
const example = (f: IntakeField): any => f.control === 'select' ? f.options[0].value : f.control === 'boolean' ? false : f.control === 'date' ? '2026-10-21' : ['number', 'currency'].includes(f.control) ? 42 : /age/i.test(f.label) ? '42' : 'Synthetic & <review> value';
function source(key: AgreementKey, sourceIds: string[], values: Record<string, any>): PrefillSource {
  const d = discovery(key); const flat = flattenFields(d.fields);
  return { taskId: 'task', submissionId: 'submission', revision: 1, sourceHash: d.sourceHash, mappingVersion: d.adapterVersion, discovery: d,
    selection: { organizationId: d.organizationId, templateId: d.templateId, templateVersion: d.templateVersion, sourceHash: d.sourceHash,
      fields: sourceIds.map(id => { const f = flat.find(f => f.sourceId === id)!; return { fieldId: f.id, required: f.requiredPolicy === 'required' }; }) },
    answers: Object.fromEntries(Object.entries(values).map(([id, v]) => [flat.find(f => f.sourceId === id)!.id, v])) };
}
function set(o: any, path: string, value: any) { const keys = path.split('.'); let n = o; keys.slice(0, -1).forEach(k => { n = n[k] ??= {}; }); n[keys.at(-1)!] = value; }
const compilers: Record<AgreementKey, (state: any) => string> = { 'house-rental': compileHouseAgreement, sale: compileAgreementOfSale, gift: compileGiftDeed, release: compileReleaseDeed, mortgage: compileMortgageDeed, trust: compileTrustDeed, will: compileWill, lease: compileLeaseAgreement, spa: compileSpecialPowerOfAttorney };

describe('Phase 6 exact-state and compiler parity', () => {
  it.each(AGREEMENT_KEYS.filter(key => key !== 'spa'))('%s partner-authorized input follows the original mapping and compiles identically', key => {
    const d = discovery(key), field = flattenFields(d.fields).find(f => needsPartnerReview(f) && !f.condition && !f.children.length)!;
    const plan = planFieldAddition(d.fields, [], field.id);
    const value = example(field);
    const s = source(key, [field.sourceId], { [field.sourceId]: value });
    s.selection.fields = plan.next;
    const baseline = JSON.parse(readFileSync(`docs/evidence/client-intake-phase0/baselines/${key}.state.json`, 'utf8'));
    const manual = structuredClone(baseline); set(manual, field.mapping.statePath, encodeMappedInput(field, value));
    const originalAnswers = JSON.stringify(s.answers), originalState = JSON.stringify(baseline);
    const proposals = buildPrefillChanges(s, baseline);
    const result = applyPrefill(s, baseline, (snapshots as any)[key].defaults, proposals.map(p => p.id), true);
    expect(result.state).toEqual(manual);
    expect(compilers[key](result.state)).toBe(compilers[key](manual));
    expect(JSON.stringify(s.answers)).toBe(originalAnswers);
    expect(JSON.stringify(baseline)).toBe(originalState);
  });
  it.each(AGREEMENT_KEYS)('%s manual and autofilled final state compile identically', key => {
    const field = discovery(key).fields.find(f => f.publishable && f.control === 'text' && !f.condition && !f.children.length && !f.dependencies.length)!;
    expect(field, 'Unconditional factual text input').toBeTruthy();
    const value = 'Synthetic long name & address <review> — Bengaluru / Office 42; '.repeat(2);
    const s = source(key, [field.sourceId], { [field.sourceId]: value });
    const baseline = JSON.parse(readFileSync(`docs/evidence/client-intake-phase0/baselines/${key}.state.json`, 'utf8'));
    const manual = structuredClone(baseline); set(manual, field.mapping.statePath, encodeMappedInput(field, value));
    const before = JSON.stringify(s.answers); const changes = buildPrefillChanges(s, baseline);
    const applied = applyPrefill(s, baseline, (snapshots as any)[key].defaults, changes.map(c => c.id), true);
    expect(applied.state).toEqual(manual);
    expect(compilers[key](applied.state)).toBe(compilers[key](manual));
    if (process.env.CLIENT_INTAKE_WRITE_EVIDENCE === 'true') {
      const folder = 'docs/evidence/client-intake-phase6';
      mkdirSync(folder, { recursive: true });
      writeFileSync(`${folder}/${key}.manual.html`, compilers[key](manual));
      writeFileSync(`${folder}/${key}.autofill.html`, compilers[key](applied.state));
    }
    expect(JSON.stringify(s.answers)).toBe(before);
    expect(buildPrefillChanges(s, applied.state).every(c => c.unchanged)).toBe(true);
    expect(applyPrefill(s, applied.state, {}, changes.map(c => c.id), true).fieldIds).toEqual([]);
  });
  it('does not overwrite populated staff edits without confirmation', () => {
    const s = source('house-rental', ['propertyAddress'], { propertyAddress: 'Client address' });
    const state = { propertyAddress: 'Lawyer correction', clauseLayout: { order: ['preserved'] } };
    const proposals = buildPrefillChanges(s, state);
    expect(proposals[0].conflict).toBe(true);
    expect(() => applyPrefill(s, state, {}, proposals.map(c => c.id), false)).toThrow(/Confirm/);
    expect(state.propertyAddress).toBe('Lawyer correction');
    expect(applyPrefill(s, state, {}, proposals.map(c => c.id), true).state.clauseLayout).toEqual(state.clauseLayout);
  });
  it('keeps false and zero as values, not missing input', () => {
    const s = source('house-rental', ['rentPaidByCash', 'rent'], { rentPaidByCash: false, rent: 0 });
    const changes = buildPrefillChanges(s, {});
    expect(changes.map(c => c.value)).toEqual([false, 0]);
    const result = applyPrefill(s, {}, {}, changes.map(c => c.id), false);
    expect(result.state).toMatchObject({ rentPaidByCash: false, rent: 0 });
  });
  it('includes linked amount words in conflict review', () => {
    const s = source('sale', ['totalSaleConsideration'], { totalSaleConsideration: 42000 });
    const changes = buildPrefillChanges(s, { totalSaleConsiderationInWords: 'Staff wording' });
    expect(changes[0].conflict).toBe(true);
    expect(changes[0].writes.map(w => w.path)).toContain('totalSaleConsiderationInWordsByLanguage.kn');
    expect(() => applyPrefill(s, { totalSaleConsiderationInWords: 'Staff wording' }, {}, [changes[0].id], false)).toThrow(/Confirm/);
  });
  it('maps mortgage calendar dates without changing other groups', () => {
    const s = source('mortgage', ['execution.day'], { 'execution.day': '2026-10-21' });
    const result = applyPrefill(s, { execution: { day: '', month: '', year: '' }, loan: { purpose: 'Keep' } }, {}, buildPrefillChanges(s, {}).map(c => c.id), false);
    expect(result.state).toEqual({ execution: { day: '21', month: 'October', year: '2026' }, loan: { purpose: 'Keep' } });
  });
  it('rejects stale fingerprints and unexpected answer fields', () => {
    const s = source('house-rental', ['propertyAddress'], { propertyAddress: 'Safe' });
    expect(() => buildPrefillChanges({ ...s, sourceHash: 'stale' }, {})).toThrow(/version/);
    expect(() => validateIntakeAnswers(s.discovery, s.selection, { ...s.answers, '__content__': '<p>Injected</p>' }, true)).toThrow(/unpublished/);
    expect(() => applyPrefill(s, {}, {}, ['invented'], true)).toThrow(/selection/);
  });
  it('applies nested repeaters and aliases without duplicating first parties or losing later rows', () => {
    const d = discovery('gift'); const donor = d.fields.find(f => f.sourceId === 'donors')!;
    const row = Object.fromEntries(donor.children.map(f => [f.id, example(f)]));
    const s = source('gift', [donor.sourceId, ...donor.children.map(f => f.sourceId)], { donors: [row, { ...row, [donor.children.find(f => f.sourceId.endsWith('.name'))!.id]: 'Second donor' }] });
    const state = structuredClone((snapshots as any).gift.defaults);
    const proposals = buildPrefillChanges(s, state);
    const result = applyPrefill(s, state, (snapshots as any).gift.defaults, proposals.map(c => c.id), true);
    expect(readPath(result.state, 'donors.1.name')).toBe('Second donor');
    expect(result.state.donorName).toBe(readPath(result.state, 'donors.0.name'));
    expect((result.state.donors as unknown[]).length).toBe(2);
    expect(result.paths).toContain('donors.1.name');
  });
  it('rejects duplicate client row identities', () => {
    const d = discovery('gift'); const donor = d.fields.find(f => f.sourceId === 'donors')!;
    const row = { ...Object.fromEntries(donor.children.map(f => [f.id, example(f)])), _rowId: '12345678-1234-4234-8234-123456789012' };
    const s = source('gift', [donor.sourceId, ...donor.children.map(f => f.sourceId)], { donors: [row, row] });
    expect(() => buildPrefillChanges(s, {})).toThrow(/unique/);
  });
});
