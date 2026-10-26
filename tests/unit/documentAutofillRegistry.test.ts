import { describe, expect, it } from 'vitest';
import definitions from '../../shared/clientIntake/builtin.generated.json';
import { discoverBuiltin } from '../../shared/clientIntake/discovery';
import type { AgreementKey, BuiltinDefinition } from '../../shared/clientIntake/types';
import { flattenFields } from '../../shared/clientIntake/selection';
import {
  AGREEMENT_PARTY_REGISTRY, discoverAgreementPartyScopes, jsonAgreementFormStateAdapter,
  validateAgreementPartyRegistry, validateRegistryAgainstDefinitions,
} from '../../shared/documentAutofill';
import type { AgreementPartyRegistration } from '../../shared/documentAutofill/registry.types';

const typedDefinitions = definitions as unknown as BuiltinDefinition[];
const scopeFor = (agreement: AgreementKey) => ({
  organizationId: 'org-test',
  templateId: agreement === 'spa' ? 'tpl-special-power-of-attorney' : ({
    'house-rental': 'tpl_house_rental', sale: 'tpl_agreement_of_sale', gift: 'tpl_gift_deed', release: 'tpl_release_deed',
    mortgage: 'tpl_simple_mortgage_deed', trust: 'tpl_trust_deed', will: 'tpl_will', lease: 'tpl_lease_agreement',
  } as const)[agreement],
  templateVersion: '1.0',
  ...(agreement === 'spa' ? { documentType: 'special_power_of_attorney' } : {}),
});

describe('central party metadata registry', () => {
  it('validates reviewed registrations against all nine generated agreement definitions', () => {
    expect(AGREEMENT_PARTY_REGISTRY).toHaveLength(9);
    expect(validateRegistryAgainstDefinitions(typedDefinitions)).toEqual([]);
    expect(validateAgreementPartyRegistry()).toEqual([]);
  });

  it('declares every party scope for all nine agreements as supported or clearly unavailable', () => {
    for (const registration of AGREEMENT_PARTY_REGISTRY) {
      const discovery = discoverBuiltin(scopeFor(registration.agreement), registration.agreement);
      const state: Record<string, unknown> = {};
      const setPath = (path: string, value: unknown) => {
        const parts = path.split('.');
        let cursor = state;
        for (const part of parts.slice(0, -1)) cursor = (cursor[part] ||= {}) as Record<string, unknown>;
        cursor[parts.at(-1)!] = value;
      };
      for (const scope of registration.scopes) setPath(scope.statePath,
        scope.cardinality === 'single' ? {} : [{ id: `${scope.id}-row` }]);
      const selected = new Set(flattenFields(discovery.fields).filter(field => field.owner === 'client' && field.publishable).map(field => field.id));
      const result = discoverAgreementPartyScopes({ discovery, state, role: 'lawyer', authorizedTemplate: true, selectedClientFieldIds: selected });
      expect(result).toHaveLength(registration.scopes.length);
      expect(result.every(scope => scope.registered || Boolean(scope.reason))).toBe(true);
      expect(result.some(scope => scope.registered) || result.every(scope => scope.reason)).toBe(true);
    }
  });

  it('fails closed on duplicate scopes, missing repeat identity, and unsafe paths', () => {
    const invalid = [{ agreement: 'sale', version: 1 as const, scopes: [
      { id: 'party', label: 'Party', role: 'party', cardinality: 'repeatable' as const, statePath: 'vendors', source: 'test' },
      { id: 'party', label: 'Party', role: 'party', cardinality: 'single' as const, statePath: '__proto__.x', source: 'test' },
    ] }];
    const issues = validateAgreementPartyRegistry(invalid);
    expect(issues.some(issue => issue.includes('duplicate or missing scope ID'))).toBe(true);
    expect(issues.some(issue => issue.includes('no stable row identity'))).toBe(true);
    expect(issues.some(issue => issue.includes('unsafe state path'))).toBe(true);
  });

  it('discovers newly added and removed repeat rows by stable ID, not array position', () => {
    const discovery = discoverBuiltin(scopeFor('sale'), 'sale');
    const vendorField = discovery.fields.find(field => field.id === 'sale:vendors')!.children[0];
    const selected = new Set([vendorField.id]);
    const state = { vendors: [{ id: 'vendor-a' }, { id: 'vendor-b' }] };
    const first = discoverAgreementPartyScopes({ discovery, state, role: 'lawyer', authorizedTemplate: true, selectedClientFieldIds: selected });
    const vendors = first.find(scope => scope.scopeId === 'vendors')!;
    expect(vendors.instances.map(row => row.id)).toEqual(['vendor-a', 'vendor-b']);
    expect(vendors.instances.every(row => row.fields.map(field => field.id).includes(vendorField.id))).toBe(true);

    state.vendors.push({ id: 'vendor-c' });
    const afterAdd = discoverAgreementPartyScopes({ discovery, state, role: 'partner', authorizedTemplate: true, selectedClientFieldIds: selected });
    expect(afterAdd.find(scope => scope.scopeId === 'vendors')!.instances.map(row => row.id)).toEqual(['vendor-a', 'vendor-b', 'vendor-c']);
    state.vendors.splice(1, 1);
    const afterRemove = discoverAgreementPartyScopes({ discovery, state, role: 'client', authorizedTemplate: true, selectedClientFieldIds: selected });
    expect(afterRemove.find(scope => scope.scopeId === 'vendors')!.instances.map(row => row.id)).toEqual(['vendor-a', 'vendor-c']);
  });

  it('enables a synthetic future agreement through reviewed metadata and the shared adapter', () => {
    const source = discoverBuiltin(scopeFor('sale'), 'sale');
    const eligibleField = flattenFields(source.fields).find(field => field.owner === 'client' && field.publishable && field.control !== 'readonly');
    expect(eligibleField).toBeTruthy();
    const futureAgreement = 'synthetic-future-agreement' as AgreementKey;
    const futureDefinition = { ...source, agreement: futureAgreement } as BuiltinDefinition;
    const registration: AgreementPartyRegistration = {
      agreement: futureAgreement,
      version: 1,
      scopes: [{
        id: 'applicants', label: 'Applicants', role: 'applicant', cardinality: 'single', statePath: 'applicant',
        fieldIds: [eligibleField!.id], stateAdapterId: 'json-stable-row-id', source: 'Synthetic future agreement fixture',
      }],
    };
    const registrations = AGREEMENT_PARTY_REGISTRY as AgreementPartyRegistration[];
    registrations.push(registration);
    try {
      expect(validateRegistryAgainstDefinitions([futureDefinition], [registration])).toEqual([]);
      const futureDiscovery = { ...source, agreement: futureAgreement };
      const scopes = discoverAgreementPartyScopes({
        discovery: futureDiscovery, state: { applicant: {} }, role: 'client', authorizedTemplate: true,
        selectedClientFieldIds: new Set([eligibleField!.id]),
      });
      expect(scopes).toHaveLength(1);
      expect(scopes[0]).toMatchObject({ agreement: futureAgreement, scopeId: 'applicants', registered: true });
      expect(scopes[0].instances[0].fields.map(field => field.id)).toEqual([eligibleField!.id]);
      expect(jsonAgreementFormStateAdapter.read({ applicant: { name: 'Alice' } }, 'applicant.name')).toBe('Alice');
    } finally {
      registrations.splice(registrations.indexOf(registration), 1);
    }
  });

  it('does not expose a scope without trusted authorization and the published field subset', () => {
    const discovery = discoverBuiltin(scopeFor('sale'), 'sale');
    const state = { vendors: [{ id: 'vendor-a' }] };
    expect(discoverAgreementPartyScopes({ discovery, state, role: 'lawyer', authorizedTemplate: false, selectedClientFieldIds: new Set(['sale:vendors.*.name']) })).toEqual([]);
    expect(discoverAgreementPartyScopes({ discovery, state, role: 'client', authorizedTemplate: true })).toEqual([]);
    const scopes = discoverAgreementPartyScopes({ discovery, state, role: 'client', authorizedTemplate: true, selectedClientFieldIds: new Set() });
    expect(scopes.find(scope => scope.scopeId === 'vendors')?.registered).toBe(false);
  });

  it('marks legacy structures without stable IDs as unsupported instead of guessing', () => {
    const discovery = discoverBuiltin(scopeFor('house-rental'), 'house-rental');
    const scopes = discoverAgreementPartyScopes({ discovery, state: { landlords: ['A'], tenants: ['B'] }, role: 'partner', authorizedTemplate: true, selectedClientFieldIds: new Set(['house-rental:landlords', 'house-rental:tenants']) });
    expect(scopes).toHaveLength(2);
    expect(scopes.every(scope => !scope.registered && scope.instances.length === 0 && scope.reason?.includes('stable row IDs'))).toBe(true);
  });

  it('immutably reads and writes only the row identified by a stable ID', () => {
    const original = { vendors: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] };
    expect(jsonAgreementFormStateAdapter.read(original, 'vendors.*.name', 'b')).toBe('B');
    const updated = jsonAgreementFormStateAdapter.write(original, 'vendors.*.name', 'Updated B', 'b') as typeof original;
    expect(updated.vendors[1].name).toBe('Updated B');
    expect(original.vendors[1].name).toBe('B');
    expect(() => jsonAgreementFormStateAdapter.write(original, 'vendors.*.name', 'Wrong row', 'missing')).toThrow(/stable party row ID/);
    expect(() => jsonAgreementFormStateAdapter.read(original, 'vendors.*.name')).toThrow(/stable party row ID/);
    expect(() => jsonAgreementFormStateAdapter.write(original, 'vendors.*.__proto__.name', 'bad', 'a')).toThrow(/Invalid state path/);
  });
});
