import { describe, expect, it } from 'vitest';
import { AGREEMENT_KEYS, discoverBuiltin } from '../../shared/clientIntake';
import { getPartyRegistration } from '../../shared/documentAutofill/registry';
import { mapDocumentCandidates } from '../../server/src/services/document-autofill/partyMapping.service';
import { identityDocumentBlocks } from '../../server/src/services/document-autofill/identityDocumentFacts.service';

function extract(text: string, agreement: typeof AGREEMENT_KEYS[number] = 'lease') {
  const templateIds = ['tpl_house_rental', 'tpl_agreement_of_sale', 'tpl_gift_deed', 'tpl_release_deed', 'tpl_simple_mortgage_deed', 'tpl_trust_deed', 'tpl_will', 'tpl_lease_agreement', 'test-spa'];
  const discovery = discoverBuiltin({ organizationId: 'org', templateId: templateIds[AGREEMENT_KEYS.indexOf(agreement)], templateVersion: '1.0',
    ...(agreement === 'spa' ? { documentType: 'special_power_of_attorney' } : {}) }, agreement);
  const scope = getPartyRegistration(agreement)!.scopes[0];
  const result = mapDocumentCandidates({ fields: discovery.fields, answers: {}, agreement,
    document: { contractVersion: 1, format: 'text', method: 'plain-text', text, warnings: [],
      blocks: text.split('\n').map((text, index) => ({ text, source: { kind: 'line' as const, line: index + 1 } })) },
    partyTarget: { agreement, scopeId: scope.id, instanceId: 'row-1', authorizedTemplate: true,
      partyConfirmed: true, availableInstanceIds: new Set(['row-1']) } });
  const fields = discovery.fields.flatMap(function flatten(field): typeof discovery.fields {
    return [field, ...field.children.flatMap(flatten)];
  });
  return result.suggestions.map(suggestion => ({ ...suggestion,
    leaf: fields.find(field => field.id === suggestion.fieldId)!.mapping.statePath.split('.').at(-1) }));
}

describe('party OCR relationship names', () => {
  it.each([
    ['S/O: Alice Example\nS/O:aror\nS/O:Alice Example, Example Street', ['Alice Example', 'Alice Example']],
    ['S/O: Alice Example\nS/O: Bob Example', ['Alice Example', 'Bob Example']],
    ['S/O: Alice Example\nS/O: Alice Example\nS/O: Bob Example\nS/O: Bob Example', ['Alice Example', 'Alice Example', 'Bob Example', 'Bob Example']],
  ])('uses independent Aadhaar OCR corroboration without resolving ties: %s', (lines, expected) => {
    const text = `AADHAAR\n${lines}`;
    const facts = identityDocumentBlocks({ contractVersion: 1, format: 'image', method: 'image-ocr', text, warnings: [],
      blocks: text.split('\n').map((text, index) => ({ text, source: { kind: 'line' as const, line: index + 1 } })) });
    expect(facts.filter(f => f.text.startsWith("Relative's name: ")).map(f => f.text.slice("Relative's name: ".length))).toEqual(expected);
  });
  it.each(['sale', 'gift', 'release', 'mortgage', 'trust', 'will', 'lease', 'spa'] as const)('maps S/O name for %s', agreement => {
    const suggestions = extract('Manish Gowda T\nS/O: Thimmegowda\nAddress: Doddabidarakallu, Bangalore 560073', agreement);
    expect(suggestions.filter(item => /relativeName|relationName|relationshipName/.test(item.leaf!)).map(item => item.value)).toEqual(['Thimmegowda']);
  });
  it.each(['S/O: Thimmegowda', 'S / O : Thimmegowda', 'S/O Thimmegowda', 'S/O\nThimmegowda',
    'D/O: Thimmegowda', 'W/O — Thimmegowda'])('extracts the adjacent relative separately: %s', text => {
    const suggestions = extract(`Name: Manish Gowda T\n${text}`);
    expect(suggestions.find(item => item.leaf === 'relationName')?.value).toBe('Thimmegowda');
    expect(suggestions.find(item => item.leaf === 'relationType')?.value).toBe(`${text[0]}/o`);
    expect(suggestions.find(item => item.leaf === 'fullName')?.value).toBe('Manish Gowda T');
  });
  it.each(['Relative name: Thimmegowda', "Relative’s name: Thimmegowda", "Father's name\nThimmegowda",
    'Mother name: Lakshmi'])('maps equivalent relationship labels: %s', text => {
    expect(extract(text).find(item => item.leaf === 'relationName')?.value).toBe(text.includes('Lakshmi') ? 'Lakshmi' : 'Thimmegowda');
  });
  it('withholds conflicting relative names and does not invent a relationship', () => {
    const suggestions = extract("Father name: Thimmegowda\nMother name: Lakshmi");
    expect(suggestions.some(item => item.leaf === 'relationName' || item.leaf === 'relationType')).toBe(false);
  });
  it.each(['S/O:\nAddress: Bangalore', 'S/O: 123456789012', 'S/O:\nDate of birth: 01/01/1990'])('does not treat unrelated data as a relative: %s', text => {
    expect(extract(text).some(item => item.leaf === 'relationName')).toBe(false);
  });
});
