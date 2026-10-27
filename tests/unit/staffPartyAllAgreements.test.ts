import { describe, expect, it } from 'vitest';
import { AGREEMENT_KEYS, discoverBuiltin } from '../../shared/clientIntake';
import { buildPartyAutofillSelection, discoverAgreementPartyScopes, getPartyRegistration } from '../../shared/documentAutofill/registry';
import { staffPartyMetadata } from '../../shared/documentAutofill/staffPartyMetadata';
import { applyPartyAutofillSuggestions, readPartyAutofillValue } from '../../shared/documentAutofill/partyApply';
import { mapDocumentCandidates } from '../../server/src/services/document-autofill/partyMapping.service';

describe('staff party upload coverage across all agreement types', () => {
  for (const role of ['partner', 'lawyer'] as const) it.each(AGREEMENT_KEYS)(`${role}: discovers and fills every registered %s party without changing another row`, agreement => {
    const ids = ['tpl_house_rental', 'tpl_agreement_of_sale', 'tpl_gift_deed', 'tpl_release_deed', 'tpl_simple_mortgage_deed', 'tpl_trust_deed', 'tpl_will', 'tpl_lease_agreement', 'test-spa'];
    const original = discoverBuiltin({ organizationId: 'org', templateId: ids[AGREEMENT_KEYS.indexOf(agreement)], templateVersion: '1.0',
      ...(agreement === 'spa' ? { documentType: 'special_power_of_attorney' } : {}) }, agreement);
    const discovery = staffPartyMetadata(original);
    const selection = buildPartyAutofillSelection(discovery);
    const state: Record<string, unknown> = {};
    const registration = getPartyRegistration(agreement)!;
    for (const scope of registration.scopes) {
      state[scope.statePath] = scope.cardinality === 'single' ? {} : [{ id: `${scope.id}-first` }, { id: `${scope.id}-second` }];
    }
    const scopes = discoverAgreementPartyScopes({ discovery, state, role, authorizedTemplate: true,
      selectedClientFieldIds: new Set(selection.fields.map(field => field.fieldId)) });
    expect(scopes.length).toBe(registration.scopes.length);
    expect(scopes.every(scope => scope.registered)).toBe(true);
    for (const scope of scopes) {
      const instance = scope.instances.at(-1)!;
      const name = instance.fields.find(field => /\.(?:name|fullName)$/.test(field.path));
      expect(name, `${agreement}/${scope.scopeId} must expose its real name input`).toBeTruthy();
      const mapped = mapDocumentCandidates({ fields: discovery.fields, answers: {}, agreement,
        document: { contractVersion: 1, format: 'text', method: 'plain-text', text: 'Name: Alice Example', warnings: [],
          blocks: [{ text: 'Name: Alice Example', source: { kind: 'line', line: 1 } }] },
        partyTarget: { agreement, scopeId: scope.scopeId, instanceId: instance.id, authorizedTemplate: true,
          partyConfirmed: true, availableInstanceIds: new Set(scope.instances.map(row => row.id)) },
      });
      expect(mapped.suggestions.some(suggestion => suggestion.fieldId === name!.id), `${agreement}/${scope.scopeId}`).toBe(true);
      const next = applyPartyAutofillSuggestions({ state, discovery, selection, role,
        target: { scopeId: scope.scopeId, instanceId: instance.id }, suggestions: mapped.suggestions });
      expect(readPartyAutofillValue(next, name!, instance.id)).toBe('Alice Example');
      expect(readPartyAutofillValue(state, name!, instance.id)).not.toBe('Alice Example');
      if (scope.instances.length > 1) expect(readPartyAutofillValue(next, name!, scope.instances[0].id)).not.toBe('Alice Example');
    }
    if (agreement === 'house-rental') {
      expect(original.fields.find(field => field.id === 'house-rental:landlords')?.collection?.kind).toBe('scalar');
      expect(discovery.fields.find(field => field.id === 'house-rental:landlords')?.collection?.kind).toBe('object');
    }
  });
});
