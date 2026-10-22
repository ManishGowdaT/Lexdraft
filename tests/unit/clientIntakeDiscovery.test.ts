import { canCollectField } from '../../shared/clientIntake/collectionPolicy';
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import data from '../../shared/clientIntake/builtin.generated.json';
import {
  AGREEMENT_KEYS, assertDiscovery, canonicalJson, definitionFingerprint, discoverBuiltin, discoverStudio,
  flattenFields, matchesCondition, pathParts, readMappedInput, resolveBuiltin, validateInputValue, validateSelection, encodeMappedInput,
} from '../../shared/clientIntake';
import type { AgreementKey, IntakeSelection } from '../../shared/clientIntake';

const ids: Record<AgreementKey, string> = { 'house-rental': 'tpl_house_rental', sale: 'tpl_agreement_of_sale', gift: 'tpl_gift_deed',
  release: 'tpl_release_deed', mortgage: 'tpl_simple_mortgage_deed', trust: 'tpl_trust_deed', will: 'tpl_will', lease: 'tpl_lease_agreement', spa: 'authorized-org-spa-id' };
const get = (key: AgreementKey) => discoverBuiltin({ organizationId: 'org-a', templateId: ids[key], templateVersion: '1.0', ...(key === 'spa' ? { documentType: 'special_power_of_attorney' } : {}) }, key);
const field = (key: AgreementKey, sourceId: string) => {
  const f = flattenFields(get(key).fields).find(v => v.sourceId === sourceId);
  if (!f) throw new Error(`Missing ${key} ${sourceId}`);
  return f;
};
const selection = (key: AgreementKey, fields: string[]): IntakeSelection => {
  const d = get(key); return { organizationId: d.organizationId, templateId: d.templateId, templateVersion: d.templateVersion,
    sourceHash: d.sourceHash, fields: fields.map(s => { const f = field(key, s); return { fieldId: f.id, required: f.requiredPolicy === 'required' }; }) };
};

describe('source-bound agreement discovery', () => {
  it.each(AGREEMENT_KEYS)('%s has unique, JSON-only, safe, agreement-scoped metadata', key => {
    const d = get(key);
    expect(() => assertDiscovery(d)).not.toThrow();
    const fields = flattenFields(d.fields);
    expect(fields.length).toBeGreaterThan(10);
    expect(new Set(fields.map(f => f.id)).size).toBe(fields.length);
    expect(fields.every(f => f.id.startsWith(key + ':'))).toBe(true);
    expect(() => canonicalJson(d)).not.toThrow();
    expect(JSON.stringify(d)).not.toContain('=>');
    expect(fields.every(f => !f.publishable || canCollectField(f))).toBe(true);
    for (const f of fields) expect(() => pathParts(f.mapping.statePath, true)).not.toThrow();
  });
  it('fingerprints source files so configuration/renderer/type drift fails the standard unit suite', () => {
    for (const [file, hash] of Object.entries(data[0].sourceHashes)) {
      expect(createHash('sha256').update(readFileSync(file)).digest('hex'), file).toBe(hash);
    }
  });
  it('never guesses a built-in for unknown template IDs or legacy rental aliases', () => {
    expect(resolveBuiltin({ organizationId: 'a', templateId: 'tpl_rental', templateVersion: '1.0' })).toBeUndefined();
    expect(() => discoverBuiltin({ organizationId: 'a', templateId: ids.sale, templateVersion: '1.0' }, 'gift')).toThrow();
    expect(() => discoverBuiltin({ organizationId: 'a', templateId: ids.gift, templateVersion: 'old' }, 'gift')).toThrow(/version/);
    expect(() => discoverBuiltin({ organizationId: '', templateId: ids.gift, templateVersion: '1.0' }, 'gift')).toThrow();
  });
  it('requires SPA document type and returns fresh isolated metadata', () => {
    expect(() => discoverBuiltin({ organizationId: 'a', templateId: ids.spa, templateVersion: '1.0' }, 'spa')).toThrow();
    const d = get('spa'); d.fields[0].label = 'Changed';
    expect(get('spa').fields[0].label).not.toBe('Changed');
  });
  it('discovers Gift actual child inputs without gender or first-donor duplicates', () => {
    const d = get('gift'); const donor = d.fields.find(f => f.sourceId === 'donors')!;
    expect(donor.children.map(f => f.mapping.statePath.split('.').at(-1))).toEqual(['salutation', 'name', 'relationPrefix', 'relativeName', 'age', 'address']);
    expect(flattenFields(d.fields).some(f => /gender|donorName/i.test(f.sourceId))).toBe(false);
    expect(field('gift', 'witnesses').constraints.minItems).toBe(0);
    expect(field('gift', 'donors.*.name').source.originalIds).toContain('donorName');
    expect(readMappedInput(field('gift', 'donors.*.name'), { donorName: 'Legacy donor' }, 0)).toBe('Legacy donor');
    expect(readMappedInput(field('gift', 'donors.*.name'), { donors: [{ name: 'First' }, { name: 'Second' }] }, 1)).toBe('Second');
  });
  it('preserves Rental names-only repeaters, all furnishing keys, and utility choices', () => {
    expect(field('house-rental', 'landlords').collection?.kind).toBe('scalar');
    expect(field('house-rental', 'furnishingDetails').children).toHaveLength(12);
    expect(validateInputValue(field('house-rental', 'furnishingDetails.beds'), -1)).not.toEqual([]);
    expect(validateInputValue(field('house-rental', 'furnishingDetails.beds'), 0)).toEqual([]);
    expect(field('house-rental', 'utilOther').options.map(o => o.value)).toEqual(['landlord', 'tenant', 'dns']);
    expect(field('house-rental', 'governingLawLabel').publishable).toBe(false);
  });
  it('keeps Sale editable words and optional witnesses, and does not duplicate hidden pronoun aliases', () => {
    expect(field('sale', 'paymentInstallments.*.amountInWords').publishable).toBe(true);
    expect(field('sale', 'witnesses').constraints.minItems).toBe(0);
    expect(flattenFields(get('sale').fields).filter(f => f.sourceId === 'vendorPronoun')).toHaveLength(0);
    expect(field('sale', 'vendors.*.pronoun').publishable).toBe(true);
    expect(field('sale', 'vendors.*.pronoun').condition).toBeUndefined();
    expect(field('sale', 'paymentInstallments.*.instrumentNumber').dependencies).toContain('sale:paymentInstallments.*.paymentMethod');
  });
  it('handles Mortgage date parts and exact dotted relationship choices', () => {
    const date = field('mortgage', 'execution.day');
    expect(readMappedInput(date, { execution: { day: '9', month: 'October', year: '2026' } })).toBe('2026-10-09');
    expect(readMappedInput(date, { execution: { day: '31', month: '02', year: '2026' } })).toBeUndefined();
    expect(encodeMappedInput(date, '2026-10-09')).toEqual({ day: '9', month: 'October', year: '2026' });
    expect(readMappedInput(date, { execution: encodeMappedInput(date, '2026-10-09') })).toBe('2026-10-09');
    expect(field('mortgage', 'mortgagors.*.relationType').options.map(o => o.value)).toEqual(['S/o.', 'W/o.', 'D/o.', 'C/o.']);
  });
  it('keeps Trust source limits, readonly accounting text, and Will row conditions', () => {
    expect(field('trust', 'trustees').constraints.maxItems).toBe(5);
    expect(field('trust', 'accountingPeriod.useStandardPeriod').publishable).toBe(false);
    expect(readMappedInput(field('trust', 'authors.*.fullName'), { author1: { fullName: 'Author one' }, author2: { fullName: 'Author two' } }, 1)).toBe('Author two');
    const guardian = field('will', 'beneficiaries.*.guardian.fullName');
    expect(guardian.dependencies).toContain('will:beneficiaries.*.isMinor');
    expect(matchesCondition(guardian.condition!, {}, { isMinor: false })).toBe(false);
    expect(matchesCondition(guardian.condition!, {}, { isMinor: true })).toBe(true);
    expect(field('will', 'witnessEntries').children.map(f => f.sourceId)).toEqual(['witnessEntries.*.name']);
    expect(readMappedInput(field('will', 'witnessEntries.*.name'), { witnesses: { witness2Name: 'Second witness' } }, 1)).toBe('Second witness');
  });
  it('keeps exact witness and payment shapes; no unsupported property or gender inputs', () => {
    expect(field('release', 'witnesses').children.map(f => f.sourceId)).toEqual(['witnesses.*.name']);
    expect(field('lease', 'financials.payments').children.map(f => f.sourceId.split('.').at(-1))).toEqual(['amount', 'method', 'date']);
    expect(flattenFields(get('lease').fields).some(f => /relationLine/.test(f.sourceId))).toBe(false);
    expect(field('spa', 'witnessEntries').constraints.minItems).toBe(2);
    const age = field('spa', 'principalEntries.*.age');
    expect(encodeMappedInput(age, 35)).toBe('35');
    expect(readMappedInput(age, { principalEntries: [{ age: encodeMappedInput(age, 35) }] }, 0)).toBe(35);
    expect(() => encodeMappedInput(age, 121)).toThrow();
    expect(field('spa', 'witnessEntries.*.name').constraints.maxLength).toBe(70);
    expect(field('release', 'releasors').children.filter(f => f.documentRequired).map(f => f.sourceId)).toEqual(['releasors.*.name']);
  });
});

describe('safe selection and conditional dependencies', () => {
  it('accepts a scoped factual scalar and preserves requested presentation order', () => {
    const s = selection('gift', ['executionCity', 'executionDate']);
    expect(validateSelection(get('gift'), s)).toEqual([]);
    expect(s.fields.map(f => f.fieldId)).toEqual(['gift:executionCity', 'gift:executionDate']);
  });
  it('rejects tenant/template/version/hash substitution', () => {
    const d = get('gift'); const s = selection('gift', ['executionDate']);
    for (const key of ['organizationId', 'templateId', 'templateVersion', 'sourceHash'] as const) {
      expect(validateSelection(d, { ...s, [key]: 'tampered' })[0].code).toBe('STALE_OR_WRONG_SCOPE');
    }
  });
  it('rejects restricted, foreign, duplicate fields and illegal required overrides', () => {
    const d = get('gift'); const s = selection('gift', ['executionDate']);
    expect(validateSelection(d, { ...s, fields: [...s.fields, ...s.fields] }).some(i => i.code === 'DUPLICATE_FIELD')).toBe(true);
    expect(validateSelection(d, { ...s, fields: [{ fieldId: 'sale:executionDate', required: true }] })[0].code).toBe('UNKNOWN_FIELD');
    expect(validateSelection(d, selection('gift', ['stampPaperSpace']))[0].code).toBe('RESTRICTED_FIELD');
    expect(validateSelection(d, { ...s, fields: [{ fieldId: 'gift:executionDate', required: false }] })[0].code).toBe('REQUIRED_POLICY');
  });
  it('requires containing repeaters and mandatory child identity fields', () => {
    expect(validateSelection(get('gift'), selection('gift', ['donors.*.name'])).some(i => i.code === 'MISSING_PARENT')).toBe(true);
    expect(validateSelection(get('gift'), selection('gift', ['donors'])).some(i => i.code === 'EMPTY_GROUP')).toBe(true);
    const donor = field('gift', 'donors');
    const s = selection('gift', ['donors', ...donor.children.filter(c => c.documentRequired).map(c => c.sourceId)]);
    expect(validateSelection(get('gift'), s)).toEqual([]);
  });
  it('does not silently select a missing or internal controller', () => {
    expect(validateSelection(get('house-rental'), selection('house-rental', ['fixedEndDateEnd'])).some(i => i.code === 'MISSING_DEPENDENCY')).toBe(true);
    expect(validateSelection(get('house-rental'), selection('house-rental', ['leaseTermType', 'fixedEndDateEnd']))).toEqual([]);
    expect(validateSelection(get('gift'), selection('gift', ['includeRelationshipRecital', 'relationshipToDonor'])).some(i => i.code === 'REVIEW_AUTHORIZATION_REQUIRED')).toBe(true);
  });
  it('fails closed for unsafe condition paths and missing negative conditions', () => {
    expect(() => pathParts('a.__proto__.x')).toThrow();
    expect(() => pathParts('__content__')).toThrow();
    expect(matchesCondition({ op: 'notEquals', scope: 'root', path: 'missing', value: 'no' }, {})).toBe(false);
    expect(matchesCondition({ op: 'truthy', scope: 'root', path: 'flag' }, { flag: 'true' })).toBe(false);
    expect(() => matchesCondition({ op: 'eval' } as never, {})).toThrow();
  });
});

describe('reviewed Template Studio metadata', () => {
  const scope = { organizationId: 'org-a', templateId: 'uploaded-a', templateVersion: '3' };
  const variable = { id: 'v-a', key: 'Owner_Name', label: 'Owner name', type: 'text', required: true, section: 'Owner', options: [] };
  it('defaults to locked; eligibility must be server-reviewed', async () => {
    expect((await discoverStudio(scope, [variable])).fields[0].publishable).toBe(false);
    const d = await discoverStudio(scope, [{ ...variable, clientEligible: true }]);
    expect(d.fields[0].mapping.templateKeys).toEqual(['Owner_Name']);
    expect(d.fields[0].publishable).toBe(true);
  });
  it('locks unsupported or unsafe keys, rejects duplicates and prevents built-in bypass', async () => {
    const d = await discoverStudio(scope, [{ ...variable, key: '__content__', clientEligible: true }]);
    expect(d.fields[0].publishable).toBe(false);
    expect((await discoverStudio(scope, [{ ...variable, type: 'repeater', clientEligible: true }])).fields[0].publishable).toBe(false);
    await expect(discoverStudio(scope, [variable, { ...variable, id: 'b' }])).rejects.toThrow(/Duplicate/);
    await expect(discoverStudio({ ...scope, templateId: ids.gift }, [variable])).rejects.toThrow(/adapter/);
  });
  it('hashes all metadata deterministically while preserving order and version changes', async () => {
    expect(await definitionFingerprint({ b: 2, a: 1 })).toBe(await definitionFingerprint({ a: 1, b: 2 }));
    expect(await definitionFingerprint([1, 2])).not.toBe(await definitionFingerprint([2, 1]));
    expect((await discoverStudio(scope, [variable])).sourceHash).not.toBe((await discoverStudio({ ...scope, templateVersion: '4' }, [variable])).sourceHash);
    expect(() => canonicalJson({ fn: () => true })).toThrow();
  });
});
