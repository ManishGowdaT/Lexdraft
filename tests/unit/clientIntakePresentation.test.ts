import { inputRuleFor } from '../../shared/clientIntake/inputPolicy';
import { describe, it, expect } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { AGREEMENT_KEYS, discoverBuiltin, flattenFields, validateSelection } from '../../shared/clientIntake';
import { publicIntakeFields, validateIntakeAnswers, type IntakeAnswers } from '../../shared/clientIntake/submission';
import { activeIntakeAnswers, validatePublicIntake } from '../../src/components/client-intake/intakeFormPolicy';
import type { IntakeSelection, AgreementKey } from '../../shared/clientIntake/types';
import type { IntakeFormField } from '../../src/components/client-intake/IntakeFormFields';
import { intakeSections, sectionProgress } from '../../src/components/client-intake/intakePresentation';

const ids = ['tpl_house_rental', 'tpl_agreement_of_sale', 'tpl_gift_deed', 'tpl_release_deed', 'tpl_simple_mortgage_deed', 'tpl_trust_deed', 'tpl_will', 'tpl_lease_agreement', 'test-spa'];
function fixture(key: AgreementKey) {
  const d = discoverBuiltin({ organizationId: 'org', templateId: ids[AGREEMENT_KEYS.indexOf(key)], templateVersion: '1.0', ...(key === 'spa' ? { documentType: 'special_power_of_attorney' } : {}) }, key);
  const all = flattenFields(d.fields);
  let chosen = all.filter(f => f.publishable && f.owner === 'client');
  // Mirror publication restrictions: do not include fields whose dependency is locked.
  let changed = true;
  while (changed) {
    const before = chosen.length;
    chosen = chosen.filter(f => f.dependencies.every(id => chosen.some(c => c.id === id)));
    chosen = chosen.filter(f => !all.some(parent => parent.children.some(c => c.id === f.id) && !chosen.includes(parent)));
    changed = before !== chosen.length;
  }
  const selection: IntakeSelection = { organizationId: d.organizationId, templateId: d.templateId, templateVersion: d.templateVersion, sourceHash: d.sourceHash, fields: chosen.map(f => ({ fieldId: f.id, required: f.requiredPolicy === 'required' })) };
  expect(validateSelection(d, selection)).toEqual([]);
  const fields = publicIntakeFields(d, selection) as IntakeFormField[];
  const seed = (schema: IntakeFormField[]): IntakeAnswers => Object.fromEntries(schema.map(f => [f.id,
    f.type === 'group' ? seed(f.children) : f.type === 'repeater' ? Array.from({ length: Math.max(1, f.constraints.minItems ?? 0) }, (_, index) => f.collection?.kind === 'scalar' ? 'Synthetic person' : { ...seed(f.children), _rowId: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}` })
      : f.type === 'date' ? '2026-10-21' : f.type === 'boolean' ? true : f.type === 'select' ? f.options[0].value
        : ['number', 'currency'].includes(f.type) ? Math.min(f.constraints.max ?? 42, Math.max(f.constraints.min ?? 0, 42)) : inputRuleFor(f) === 'age' ? '35' : inputRuleFor(f) === 'positiveRate' ? '12.5%' : inputRuleFor(f) === 'phone' ? '+919876543210' : inputRuleFor(f) === 'email' ? 'person@example.com' : 'Synthetic value']));
  const answers = activeIntakeAnswers(fields, seed(fields));
  expect(validatePublicIntake(fields, answers)).toEqual([]);
  expect(() => validateIntakeAnswers(d, selection, answers, true)).not.toThrow();
  return { agreement: key, templateId: d.templateId, fields, answers };
}
describe('client intake presentation only', () => {
  it.each(AGREEMENT_KEYS)('%s retains published order and schema while grouping', key => {
    const value = fixture(key);
    const before = JSON.stringify(value.fields);
    const sections = intakeSections(value.fields, {});
    expect(sections.flatMap(s => s.fields).every(f => value.fields.includes(f))).toBe(true);
    expect(JSON.stringify(value.fields)).toBe(before);
    expect(sections.every(s => s.fields.length > 0)).toBe(true);
    if (process.env.CLIENT_INTAKE_WRITE_UI_FIXTURES === 'true') {
      mkdirSync('tests/fixtures/client-intake-ui', { recursive: true });
      writeFileSync(`tests/fixtures/client-intake-ui/${key}.json`, JSON.stringify(value, null, 2) + '\n');
    }
  });
  const field = (id: string, section: string): IntakeFormField => ({ id, section, label: id, group: '', type: 'text', required: true, options: [], constraints: {}, children: [] });
  it('does not combine noncontiguous sections or reorder fields', () => {
    const fields = [field('a', 'Parties'), field('b', 'Property'), field('c', 'Parties')];
    expect(intakeSections(fields, {}).map(s => s.id)).toEqual(['a', 'b', 'c']);
  });
  it('uses full root answers for conditions without deleting hidden answers', () => {
    const fields = [field('a', 'Details'), { ...field('b', 'Extra'), condition: { op: 'truthy' as const, fieldId: 'a', scope: 'root' as const } }];
    const answers = { a: false, b: 'Retained' };
    expect(intakeSections(fields, answers).map(s => s.title)).toEqual(['Details']);
    expect(answers.b).toBe('Retained');
    expect(intakeSections(fields, { ...answers, a: true })).toHaveLength(2);
  });
  it('counts false/zero as answered without claiming validation completion', () => {
    expect(sectionProgress([field('a', 'A'), field('b', 'A')], { a: false, b: 0 })).toEqual({ answered: 2, total: 2 });
  });
});
