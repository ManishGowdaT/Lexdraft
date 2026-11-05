import { describe, expect, it } from 'vitest';
import { discoverBuiltin } from '../../shared/clientIntake';
import type { IntakeField } from '../../shared/clientIntake/types';
import type { ExtractedDocument } from '../../server/src/services/document-autofill/documentExtractionPipeline.service';
import { mapDocumentCandidates } from '../../server/src/services/document-autofill/partyMapping.service';

const source = (...lines: string[]): ExtractedDocument => ({
  contractVersion: 1, format: 'text', method: 'plain-text', text: lines.join('\n'), warnings: [],
  blocks: lines.map((text, index) => ({ text, source: { kind: 'line' as const, line: index + 1 } })),
});
const field = (id: string, label: string, control: IntakeField['control'], options: IntakeField['options'] = [], extra: Partial<IntakeField> = {}): IntakeField => ({
  id, sourceId: id, label, section: 'Details', group: 'Details', control, owner: 'client', publishable: true,
  required: false, requiredPolicy: 'optional', documentRequired: false, options, constraints: {}, dependencies: [],
  mapping: { statePath: id, transform: 'identity', templateKeys: [] }, children: [], ...extra,
} as IntakeField);

describe('schema-aware party mapping', () => {
  it('handles compact PAN OCR labels and suggests a relative name and age for the selected releasee', () => {
    const discovery = discoverBuiltin({ organizationId: 'org', templateId: 'tpl_release_deed', templateVersion: '1.0' }, 'release');
    const result = mapDocumentCandidates({ fields: discovery.fields, document: source('INCOMETAXDEPARTMENT',
      'PermanentAccount Number Card', 'ABCDE1234F', '/Name', 'Alice Example', "OCR/Father'sName", 'Robert Example', 'Date ofBirth', '28/06/1997'),
      answers: {}, agreement: 'release', partyTarget: { agreement: 'release', scopeId: 'releasees', instanceId: 'row-1',
        authorizedTemplate: true, partyConfirmed: true, availableInstanceIds: new Set(['row-1']) } });
    expect(result.suggestions).toEqual(expect.arrayContaining([
      expect.objectContaining({ fieldId: 'release:releasees.*.relativeName', value: 'Robert Example' }),
      expect.objectContaining({ fieldId: 'release:releasees.*.age', value: expect.stringMatching(/^\d+$/) }),
    ]));
    expect(result.suggestions.every(item => item.partyTarget?.instanceId === 'row-1')).toBe(true);
  });
  it('maps bilingual PAN father and birth date labels only to eligible fields on the selected donor', () => {
    const discovery = discoverBuiltin({ organizationId: 'org', templateId: 'tpl_gift_deed', templateVersion: '1.0' }, 'gift');
    const donors = discovery.fields.find(item => item.mapping.statePath === 'donors')!;
    const dob = field('donor-dob', 'Donor date of birth', 'date', [], { mapping: { statePath: 'donors.*.dateOfBirth', transform: 'identity', templateKeys: [] } });
    const result = mapDocumentCandidates({ fields: [{ ...donors, children: [...donors.children, dob] }],
      document: source('INCOME TAX DEPARTMENT', 'ABCDE1234F', 'नाम / Name', 'Alice Example',
        'पिता का नाम / Father’s Name', 'Robert Example', 'जन्म तिथि / Date of Birth 02/03/1990'),
      answers: {}, agreement: 'gift', partyTarget: { agreement: 'gift', scopeId: 'donors', instanceId: 'donor-1',
        authorizedTemplate: true, partyConfirmed: true, availableInstanceIds: new Set(['donor-1']) } });
    expect(result.suggestions.map(({ fieldId, value }) => [fieldId, value])).toEqual([
      ['gift:donors.*.name', 'Alice Example'], ['gift:donors.*.relativeName', 'Robert Example'], ['donor-dob', '1990-03-02'],
    ]);
  });
  it.each([
    ['PAN card', ['INCOME TAX DEPARTMENT', 'Permanent Account Number', 'ABCDE1234F', 'Name', 'Alice Example', "Father's Name", 'Robert Example']],
    ['passport', ['REPUBLIC OF INDIA', 'Passport Number: A1234567', 'Full name', 'Alice Example']],
    ['driving licence', ['DRIVING LICENCE', 'DL No: KA0123456789', 'Name', 'Alice Example']],
    ['voter ID', ['ELECTION COMMISSION OF INDIA', 'EPIC No: ABC1234567', 'Name', 'Alice Example']],
    ['bank statement', ['BANK STATEMENT', 'Customer name: Alice Example', 'Address:', '14 Oak Street,', 'Bengaluru 560001']],
    ['utility bill', ['ELECTRICITY BILL', 'Consumer name', 'Alice Example', 'Address:', '14 Oak Street,', 'Bengaluru 560001']],
  ])('recognizes explicit party details in a %s without mapping other people or identifiers', (_kind, lines) => {
    const discovery = discoverBuiltin({ organizationId: 'org', templateId: 'tpl_release_deed', templateVersion: '1.0' }, 'release');
    const result = mapDocumentCandidates({ fields: discovery.fields, document: source(...lines), answers: {}, agreement: 'release', partyTarget: {
      agreement: 'release', scopeId: 'releasors', instanceId: 'party-1', authorizedTemplate: true, partyConfirmed: true, availableInstanceIds: new Set(['party-1']),
    } });
    expect(result.suggestions.find(item => item.fieldId === 'release:releasors.*.name')?.value).toBe('Alice Example');
    expect(result.suggestions.every(item => item.partyTarget?.scopeId === 'releasors' && item.partyTarget.instanceId === 'party-1')).toBe(true);
    expect(result.suggestions.some(item => item.value === 'ABCDE1234F')).toBe(false);
    // An explicit parent name belongs only in the selected party's relationship field.
    expect(result.suggestions.filter(item => item.value === 'Robert Example').every(item => item.fieldId === 'release:releasors.*.relativeName')).toBe(true);
  });

  it('preserves ambiguity for conflicting holder names rather than choosing one', () => {
    const discovery = discoverBuiltin({ organizationId: 'org', templateId: 'tpl_release_deed', templateVersion: '1.0' }, 'release');
    const result = mapDocumentCandidates({ fields: discovery.fields, document: source('Name', 'Alice Example', 'Name', 'Bob Example'), answers: {}, agreement: 'release', partyTarget: {
      agreement: 'release', scopeId: 'releasors', instanceId: 'party-1', authorizedTemplate: true, partyConfirmed: true, availableInstanceIds: new Set(['party-1']),
    } });
    expect(result.suggestions).toEqual([]);
  });
  it('maps only unambiguous exact labels, validates values, and retains source location', () => {
    const fields = [field('amount', 'Amount', 'currency'), field('choice', 'Payment method', 'select', [{ value: 'bank_transfer', label: 'Bank transfer' }])];
    const result = mapDocumentCandidates({ fields, document: source('Amount: ₹1,250', 'Payment method: Bank transfer'), answers: {} });
    expect(result.suggestions.map(item => [item.fieldId, item.value])).toEqual([['amount', 1250], ['choice', 'bank_transfer']]);
    expect(result.suggestions[0].source).toEqual({ kind: 'line', line: 1 });
  });

  it('requires an explicit locale for Indian numeric dates and rejects invalid calendar dates', () => {
    const date = field('execution-date', 'Execution date', 'date');
    expect(mapDocumentCandidates({ fields: [date], document: source('Execution date: 23/10/2026'), answers: {} }).suggestions).toEqual([]);
    expect(mapDocumentCandidates({ fields: [date], document: source('Execution date: 23/10/2026'), answers: {}, locale: 'en-IN' }).suggestions[0]?.value).toBe('2026-10-23');
    expect(mapDocumentCandidates({ fields: [date], document: source('Execution date: 31/02/2026'), answers: {}, locale: 'en-IN' }).suggestions).toEqual([]);
  });

  it('withholds registered party/repeater fields without a confirmed target and never uses row indexes', () => {
    const discovery = discoverBuiltin({ organizationId: 'org', templateId: 'tpl_will', templateVersion: '1.0' }, 'will');
    const scope = discovery.fields.find(item => item.id === 'will:testator-name')!;
    const withheld = mapDocumentCandidates({ fields: discovery.fields, document: source(`${scope.label}: Manish Gowda`), answers: {}, agreement: 'will' });
    expect(withheld.suggestions).toEqual([]);
    expect(withheld.withheldPartyFieldCount).toBeGreaterThan(0);

    const mapped = mapDocumentCandidates({ fields: discovery.fields, document: source(`${scope.label}: Manish Gowda`), answers: {}, agreement: 'will', partyTarget: {
      agreement: 'will', scopeId: 'testator', instanceId: 'singleton', authorizedTemplate: true,
      partyConfirmed: true, availableInstanceIds: new Set(['singleton']),
    } });
    expect(mapped.suggestions).toHaveLength(1);
    expect(mapped.suggestions[0]).toMatchObject({ fieldId: scope.id, partyTarget: { scopeId: 'testator', instanceId: 'singleton' } });
    expect(mapped.suggestions[0].path).not.toContain(0);
  });

  it('maps common Aadhaar and PAN identity labels only to matching fields in the confirmed party', () => {
    const discovery = discoverBuiltin({ organizationId: 'org', templateId: 'tpl_release_deed', templateVersion: '1.0' }, 'release');
    const unrelatedName = field('unrelated-name', 'Name', 'text');
    const result = mapDocumentCandidates({
      fields: [...discovery.fields, unrelatedName],
      document: source('Name: Manish Gowda', 'Address: 12 Main Road, Bengaluru', 'DOB: 01/01/2000', 'PAN: ABCDE1234F'),
      answers: {}, agreement: 'release', partyTarget: {
        agreement: 'release', scopeId: 'releasors', instanceId: 'releasor-row-1', authorizedTemplate: true,
        partyConfirmed: true, availableInstanceIds: new Set(['releasor-row-1']),
      },
    });
    expect(result.suggestions.map(item => [item.fieldId, item.value])).toEqual([
      ['release:releasors.*.name', 'Manish Gowda'],
      ['release:releasors.*.address', '12 Main Road, Bengaluru'],
    ]);
    expect(result.suggestions.every(item => item.partyTarget?.instanceId === 'releasor-row-1')).toBe(true);
  });

  it('does not map conditional, duplicate-label, or invalid values and does not mutate saved answers', () => {
    const answers = { name: 'Existing answer' };
    const result = mapDocumentCandidates({ answers, document: source('Name: Suggested', 'Age: not-a-number'), fields: [
      field('name', 'Name', 'text'), field('duplicate-a', 'Name', 'text'), field('age', 'Age', 'number'),
      field('conditional', 'Conditional note', 'text', [], { condition: { op: 'constant', value: true } }),
    ] });
    expect(result.suggestions).toEqual([]);
    expect(answers).toEqual({ name: 'Existing answer' });
  });
});
