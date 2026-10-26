import { describe, expect, it } from 'vitest';
import { discoverBuiltin } from '../../shared/clientIntake';
import { flattenFields } from '../../shared/clientIntake/selection';
import type { IntakeSelection } from '../../shared/clientIntake/types';
import { applyPartyAutofillSuggestions, readPartyAutofillValue } from '../../shared/documentAutofill/partyApply';
import { discoverAgreementPartyScopes } from '../../shared/documentAutofill/registry';

const discovery = discoverBuiltin({ organizationId: 'org', templateId: 'tpl_agreement_of_sale', templateVersion: '1.0' }, 'sale');
const allFields = (fields: typeof discovery.fields): string[] => fields.flatMap(field => [field.id, ...allFields(field.children)]);
const selection: IntakeSelection = { organizationId: 'org', templateId: discovery.templateId, templateVersion: discovery.templateVersion,
  sourceHash: discovery.sourceHash, fields: allFields(discovery.fields).map(fieldId => ({ fieldId, required: false })) };
const partyField = flattenFields(discovery.fields).find(field => field.id === 'sale:vendors.*.name')!;

describe('partner party document autofill apply', () => {
  it('writes only to the selected stable party row, even when another row is present', () => {
    const state = {
      vendors: [{ id: 'vendor-one', name: 'Existing vendor' }, { id: 'vendor-two', name: '' }],
      purchasers: [], witnesses: [],
    };
    const target = { scopeId: 'vendors', instanceId: 'vendor-two' };
    const suggestion = { fieldId: partyField.id, value: 'Second vendor', partyTarget: target };
    const scope = discoverAgreementPartyScopes({ discovery, state, role: 'partner', authorizedTemplate: true,
      selectedClientFieldIds: new Set(selection.fields.map(field => field.fieldId)) }).find(item => item.scopeId === 'vendors')!;
    const registered = scope.instances.find(item => item.id === target.instanceId)!.fields.find(field => field.id === partyField.id)!;
    expect(readPartyAutofillValue(state, registered, target.instanceId)).toBe('');
    const updated = applyPartyAutofillSuggestions({ state, discovery, selection, target, suggestions: [suggestion] });
    expect(updated.vendors[0].name).toBe('Existing vendor');
    expect(updated.vendors[1].name).toBe('Second vendor');
  });

  it('keeps partner edits unchanged when the returned party target does not match', () => {
    const state = { vendors: [{ id: 'vendor-one', name: 'Keep this' }], purchasers: [], witnesses: [] };
    const updated = applyPartyAutofillSuggestions({ state, discovery, selection, target: { scopeId: 'vendors', instanceId: 'vendor-one' },
      suggestions: [{ fieldId: partyField.id, value: 'Wrong row', partyTarget: { scopeId: 'vendors', instanceId: 'vendor-other' } }] });
    expect(updated).toBe(state);
    expect(updated.vendors[0].name).toBe('Keep this');
  });

  it('synchronizes the registered first-row legacy alias for existing wizard compilers', () => {
    const state = { vendors: [{ id: 'vendor-one', name: '' }], purchasers: [], witnesses: [] };
    const alias = partyField.mapping.firstRowAliases?.[0];
    expect(alias).toBeTruthy();
    const updated = applyPartyAutofillSuggestions({ state, discovery, selection,
      target: { scopeId: 'vendors', instanceId: 'vendor-one' },
      suggestions: [{ fieldId: partyField.id, value: 'Mapped vendor', partyTarget: { scopeId: 'vendors', instanceId: 'vendor-one' } }] });
    const aliasValue = alias!.split('.').reduce<unknown>((value, part) => value && typeof value === 'object' ? (value as Record<string, unknown>)[part] : undefined, updated);
    expect(aliasValue).toBe('Mapped vendor');
  });

  it('reads a populated first-row legacy alias so the review protects existing wizard values', () => {
    const state = { vendors: [{ id: 'vendor-one', name: '' }], purchasers: [], witnesses: [], vendorName: 'Existing legacy value' };
    const registered = discoverAgreementPartyScopes({ discovery, state, role: 'partner', authorizedTemplate: true,
      selectedClientFieldIds: new Set(selection.fields.map(field => field.fieldId)) })
      .find(item => item.scopeId === 'vendors')!.instances[0].fields.find(field => field.id === partyField.id)!;
    expect(readPartyAutofillValue(state, registered, 'vendor-one')).toBe('Existing legacy value');
  });
});
