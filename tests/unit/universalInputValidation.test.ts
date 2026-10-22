import { describe, expect, it } from 'vitest';
import definitions from '../../shared/clientIntake/builtin.generated.json';
import { validateSemanticInput, validCalendarDate } from '../../shared/inputValidation';
import { validateInputValue } from '../../shared/clientIntake/mapping';
import { inputRuleFor, wordsFieldFor } from '../../shared/clientIntake/inputPolicy';
import { validateAgreementInputs, agreementStateFromVariables } from '../../shared/clientIntake/agreementInputValidation';
import { updateIntakeAmountWords } from '../../src/components/client-intake/intakeAmountWords';
import { amountToWords, updateAmountWords } from '../../shared/amountToWords';
import type { IntakeField, BuiltinDefinition } from '../../shared/clientIntake/types';
import type { IntakeFormField } from '../../src/components/client-intake/IntakeFormFields';
import type { IntakeAnswers } from '../../shared/clientIntake/submission';
import { createHash } from 'node:crypto';
import { canonicalJson, discoverBuiltin } from '../../shared/clientIntake/discovery';
import { isCompatibleLegacyIntake } from '../../server/src/services/client-intake-compatibility';
import transitions from '../../server/src/services/client-intake-validation-transition.json';
import { validateIntakeAnswers } from '../../shared/clientIntake/submission';

const flatten = (fields: IntakeField[]): IntakeField[] => fields.flatMap(f => [f, ...flatten(f.children)]);
const project = (f: IntakeField): IntakeFormField => ({ ...f, condition: undefined, type: f.control, required: false, children: f.children.map(project) });
const definitionsTyped = definitions as unknown as BuiltinDefinition[];
describe('reviewed semantic validation', () => {
  it.each(['John123', '12345', 'John@Doe', '123', '<script>'])('rejects invalid person name %s', value => expect(validateSemanticInput('person', value)).toBeTruthy());
  it.each(["O’Connor", "D'Souza", 'Anne-Marie', 'M. G. Rao', 'ಮಂಜುನಾಥ್ ಗೌಡ', 'محمد علي', 'José Núñez', '李 小龍', 'Jean‐Luc', 'Ána'])('accepts legitimate Unicode name %s', value => expect(validateSemanticInput('person', value)).toBeUndefined());
  it.each(['50a', '1e3', '0x10', 'Infinity', '-3', '1.2.3', '50.', '1,2'])('rejects invalid amount %s', value => expect(validateSemanticInput('amount', value)).toBeTruthy());
  it.each(['0', '500', '12.50', '.5', 25000])('accepts amount %s', value => expect(validateSemanticInput('amount', value)).toBeUndefined());
  it.each(['2026-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '2026-1-01'])('rejects impossible date %s', value => expect(validCalendarDate(value)).toBe(false));
  it('accepts leap dates and existing phone formatting', () => {
    expect(validCalendarDate('2028-02-29')).toBe(true);
    expect(validateSemanticInput('phone', '+91 (98765) 43210')).toBeUndefined();
    expect(validateSemanticInput('phone', '12345')).toBeTruthy();
    expect(validateSemanticInput('age', '23a')).toBeTruthy();
    expect(validateSemanticInput('age', '23.5')).toBeTruthy();
    expect(validateSemanticInput('positiveRate', '12.5%')).toBeUndefined();
    expect(validateSemanticInput('positiveRate', '12a')).toBeTruthy();
    expect(validateSemanticInput('positiveInteger', '2.5')).toBeTruthy();
    expect(validateSemanticInput('positiveAmount', 0)).toBeTruthy();
  });
  it.each(definitionsTyped)('$agreement validates every reviewed field without restricting addresses, IDs or prose', d => {
    for (const field of flatten(d.fields)) {
      const rule = inputRuleFor(field);
      if (rule === 'person') {
        expect(validateInputValue(field, 'John123'), field.id).not.toEqual([]);
        expect(validateInputValue(field, 'ಮಂಜುನಾಥ್ ಗೌಡ'), field.id).toEqual([]);
      }
      if (rule === 'age') expect(validateInputValue(field, field.control === 'number' ? 23.5 : '23a'), field.id).not.toEqual([]);
      if (['text', 'multiline'].includes(field.control) && !rule) expect(validateInputValue(field, 'Flat 4B, #23/7; Bengaluru – 560073\nSurvey 12/A & 3.'), field.id).toEqual([]);
    }
  });
  it('validates only active fields and identifies repeated rows and serialized API inputs', () => {
    const state = { donors: [{ name: 'Valid Name', relativeName: 'Parent Name', age: '25' }, { name: 'John123', relativeName: 'Parent Name', age: '23a' }], propertyNatureRecital: 'Section 123/A', includePropertyNatureRecital: false, executionDate: '2026-02-30' };
    const issues = validateAgreementInputs('gift', state);
    expect(issues.map(i => i.path)).toEqual(expect.arrayContaining(['donors.1.name', 'donors.1.age', 'executionDate']));
    expect(issues.some(i => i.path === 'propertyNatureRecital')).toBe(false);
    expect(validateAgreementInputs('gift', agreementStateFromVariables({ donors: JSON.stringify(state.donors) })).map(i => i.path)).toContain('donors.1.name');
    expect(validateAgreementInputs('trust', agreementStateFromVariables({ trust_deed_state: JSON.stringify({ authors: [{ fullName: 'Name123' }] }) }))).toHaveLength(1);
    expect(validateAgreementInputs('trust', { author1: { fullName: 'Valid Person' }, author2: { fullName: 'Name123' } }).map(issue => issue.path)).toContain('authors.1.fullName');
    expect(validateAgreementInputs('house-rental', { landlordType: 'company', landlords: ['3M India Ltd'], tenants: ['Enterprise 24 LLP'] })).toEqual([]);
    expect(validateAgreementInputs('house-rental', { landlordType: 'individual', landlords: ['Person123'] })).toHaveLength(1);
  });
  it('server submission rejects invalid names while drafts and historical autofill retain answers', () => {
    const d = discoverBuiltin({ organizationId: 'org', templateId: 'tpl_gift_deed', templateVersion: '1.0' }, 'gift');
    const parent = d.fields.find(f => f.mapping.statePath === 'donors')!;
    const name = parent.children.find(f => f.mapping.statePath.endsWith('.name'))!;
    // Required children are selected to keep the publication contract valid.
    const selected = [parent, ...parent.children.filter(f => f.requiredPolicy === 'required' || f === name)];
    const selection = { organizationId: d.organizationId, templateId: d.templateId, templateVersion: d.templateVersion, sourceHash: d.sourceHash, fields: selected.map(f => ({ fieldId: f.id, required: f.requiredPolicy === 'required' })) };
    const row = Object.fromEntries(parent.children.map(f => [f.id, f.control === 'select' ? f.options[0].value : f.mapping.statePath.endsWith('.age') ? '25' : 'Valid Person']));
    const answers = { [parent.id]: [{ ...row, [name.id]: 'John123' }] };
    expect(() => validateIntakeAnswers(d, selection, answers, true)).toThrow(/letters/);
    expect(validateIntakeAnswers(d, selection, answers, false)).toEqual(answers);
    expect(validateIntakeAnswers(d, selection, answers, true, false)).toEqual(answers);
  });
  it.each(definitionsTyped)('$agreement retains exactly the previous published contract without allowing source drift', d => {
    const transition = transitions.find(t => t.agreement === d.agreement)!;
    const current = discoverBuiltin({ organizationId: 'org', templateId: d.agreement === 'spa' ? 'spa-test' : ({ 'house-rental': 'tpl_house_rental', sale: 'tpl_agreement_of_sale', gift: 'tpl_gift_deed', release: 'tpl_release_deed', mortgage: 'tpl_simple_mortgage_deed', trust: 'tpl_trust_deed', will: 'tpl_will', lease: 'tpl_lease_agreement' } as Record<string, string>)[d.agreement], templateVersion: '1.0', ...(d.agreement === 'spa' ? { documentType: 'special_power_of_attorney' } : {}) }, d.agreement);
    const template = { contentTemplate: '<p>Unchanged template</p>', variables: [] };
    const hash = createHash('sha256').update(canonicalJson({ adapterHash: transition.fromHash, content: template.contentTemplate, variables: [] })).digest('hex');
    const old = { ...structuredClone(current), sourceHash: hash };
    const definition = { organizationId: 'org', templateId: current.templateId, sourceHash: hash, discovery: old };
    expect(isCompatibleLegacyIntake(definition, current, template)).toBe(true);
    expect(isCompatibleLegacyIntake(definition, current, { ...template, contentTemplate: 'Changed legal source' })).toBe(false);
    old.fields[0].label += ' changed';
    expect(isCompatibleLegacyIntake(definition, current, template)).toBe(false);
  });
});

describe('stable amount words and overrides', () => {
  it.each(definitionsTyped.filter(d => ['sale', 'mortgage', 'trust', 'lease'].includes(d.agreement)))('$agreement updates only existing selected pairs', d => {
    const all = flatten(d.fields);
    for (const source of all.filter(f => wordsFieldFor(f.id))) {
      const target = all.find(f => f.id === wordsFieldFor(source.id))!;
      const fields = [source, target].map(project);
      expect(updateIntakeAmountWords(fields, {}, { [source.id]: 1500 })[target.id]).toBe(amountToWords(1500));
      expect(updateIntakeAmountWords([project(source)], {}, { [source.id]: 1500 })[target.id]).toBeUndefined();
      expect(updateIntakeAmountWords(fields, { [source.id]: 1000, [target.id]: 'Deliberate wording' }, { [source.id]: 1500, [target.id]: 'Deliberate wording' })[target.id]).toBe('Deliberate wording');
      expect(updateIntakeAmountWords(fields, { [source.id]: 1000, [target.id]: amountToWords(1000) }, { [source.id]: 1500, [target.id]: amountToWords(1000) })[target.id]).toBe(amountToWords(1500));
      expect(updateIntakeAmountWords(fields, {}, { [source.id]: '50a' })[target.id]).toBeUndefined();
    }
  });
  it('updates repeated installments independently and retains custom words', () => {
    const d = definitionsTyped.find(d => d.agreement === 'sale')!;
    const field = d.fields.find(f => f.mapping.statePath === 'paymentInstallments')!;
    const numeric = field.children.find(f => f.mapping.statePath.endsWith('.amount'))!, words = wordsFieldFor(numeric.id)!;
    const before: IntakeAnswers = { [field.id]: [{ [numeric.id]: 100, [words]: amountToWords(100) }, { [numeric.id]: 200, [words]: 'Custom' }] };
    const next: IntakeAnswers = { [field.id]: [{ [numeric.id]: 500, [words]: amountToWords(100) }, { [numeric.id]: 700, [words]: 'Custom' }] };
    const result = updateIntakeAmountWords([project(field)], before, next);
    expect(result[field.id]).toEqual([{ [numeric.id]: 500, [words]: amountToWords(500) }, { [numeric.id]: 700, [words]: 'Custom' }]);
    expect(before[field.id]).not.toEqual(result[field.id]);
  });
  it('preserves INR decimals, grouping, languages and intentional staff wording', () => {
    expect(amountToWords('1,50,000')).toBe('Rupees One Lakh Fifty Thousand only');
    expect(amountToWords('50.')).toBe('');
    expect(amountToWords('0x10')).toBe('');
    expect(amountToWords(100000000000)).not.toContain('undefined');
    expect(updateAmountWords(500, 'Custom wording', 1000)).toBe('Custom wording');
    expect(updateAmountWords(500, amountToWords(500), 1000)).toBe(amountToWords(1000));
    expect(updateAmountWords(500, amountToWords(500, 'kn'), 1000, 'kn')).toBe(amountToWords(1000, 'kn'));
  });
});
