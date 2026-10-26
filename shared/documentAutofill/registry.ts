import { flattenFields } from '../clientIntake/selection';
import type { AgreementKey, BuiltinDefinition, IntakeDiscovery, IntakeField, IntakeSelection } from '../clientIntake/types';
import type {
  AgreementPartyRegistration, DiscoveredPartyScope, PartyScopeDiscoveryContext,
  PartyScopeRegistration, RegisteredPartyField,
} from './registry.types';

const roles = ['client', 'partner', 'lawyer'] as const;

/**
 * Central agreement party scope registry. Field contracts remain sourced from the
 * generated, reviewed agreement intake definitions; this registry only identifies
 * their party context and stable row identity rules.
 */
export const AGREEMENT_PARTY_REGISTRY: readonly AgreementPartyRegistration[] = [
  { agreement: 'house-rental', version: 1, scopes: [
    { id: 'landlords', label: 'Landlords', role: 'landlord', cardinality: 'repeatable', statePath: 'landlords', containerFieldId: 'house-rental:landlords', rowIdentityPath: "id", stateAdapterId: "json-stable-row-id", staffSupported: true, clientSupported: true, unsupportedReason: 'Legacy landlord entries are strings without stable row IDs.', source: 'HouseRentalWizard.tsx / HouseWizardState' },
    { id: 'tenants', label: 'Tenants', role: 'tenant', cardinality: 'repeatable', statePath: 'tenants', containerFieldId: 'house-rental:tenants', rowIdentityPath: "id", stateAdapterId: "json-stable-row-id", staffSupported: true, clientSupported: true, unsupportedReason: 'Legacy tenant entries are strings without stable row IDs.', source: 'HouseRentalWizard.tsx / HouseWizardState' },
  ] },
  { agreement: 'sale', version: 1, scopes: [
    { id: 'vendors', label: 'Vendors', role: 'vendor', cardinality: 'repeatable', statePath: 'vendors', containerFieldId: 'sale:vendors', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'AgreementOfSaleParty / AgreementOfSaleWizard.tsx' },
    { id: 'purchasers', label: 'Purchasers', role: 'purchaser', cardinality: 'repeatable', statePath: 'purchasers', containerFieldId: 'sale:purchasers', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'AgreementOfSaleParty / AgreementOfSaleWizard.tsx' },
    { id: 'witnesses', label: 'Witnesses', role: 'witness', cardinality: 'repeatable', statePath: 'witnesses', containerFieldId: 'sale:witnesses', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'AgreementOfSaleWizard.tsx' },
  ] },
  { agreement: 'gift', version: 1, scopes: [
    { id: 'donors', label: 'Donors', role: 'donor', cardinality: 'repeatable', statePath: 'donors', containerFieldId: 'gift:donors', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'GiftDeedPartyMember / GiftDeedWizard.tsx' },
    { id: 'donees', label: 'Donees', role: 'donee', cardinality: 'repeatable', statePath: 'donees', containerFieldId: 'gift:donees', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'GiftDeedPartyMember / GiftDeedWizard.tsx' },
    { id: 'witnesses', label: 'Witnesses', role: 'witness', cardinality: 'repeatable', statePath: 'witnesses', containerFieldId: 'gift:witnesses', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'GiftDeedWizard.tsx' },
  ] },
  { agreement: 'release', version: 1, scopes: [
    { id: 'releasors', label: 'Releasors', role: 'releasor', cardinality: 'repeatable', statePath: 'releasors', containerFieldId: 'release:releasors', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'ReleasorMember / ReleaseDeedWizard.tsx' },
    { id: 'releasees', label: 'Releasees', role: 'releasee', cardinality: 'repeatable', statePath: 'releasees', containerFieldId: 'release:releasees', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'ReleaseeMember / ReleaseDeedWizard.tsx' },
    { id: 'witnesses', label: 'Witnesses', role: 'witness', cardinality: 'repeatable', statePath: 'witnesses', containerFieldId: 'release:witnesses', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'ReleaseDeedWizard.tsx' },
  ] },
  { agreement: 'mortgage', version: 1, scopes: [
    { id: 'mortgagors', label: 'Mortgagors', role: 'mortgagor', cardinality: 'repeatable', statePath: 'mortgagors', containerFieldId: 'mortgage:mortgagors', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'MortgageParty / MortgageDeedWizard.tsx' },
    { id: 'mortgagees', label: 'Mortgagees', role: 'mortgagee', cardinality: 'repeatable', statePath: 'mortgagees', containerFieldId: 'mortgage:mortgagees', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'MortgageParty / MortgageDeedWizard.tsx' },
    { id: 'witnesses', label: 'Witnesses', role: 'witness', cardinality: 'repeatable', statePath: 'witnessEntries', containerFieldId: 'mortgage:witnessEntries', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'MortgageDeedWizard.tsx' },
  ] },
  { agreement: 'trust', version: 1, scopes: [
    { id: 'authors', label: 'Authors / Settlors', role: 'author', cardinality: 'repeatable', statePath: 'authors', containerFieldId: 'trust:authors', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'TrustAuthor / TrustDeedWizard.tsx' },
    { id: 'trustees', label: 'Trustee signatures', role: 'trustee', cardinality: 'repeatable', statePath: 'trustees', containerFieldId: 'trust:trustees', rowIdentityPath: "id", stateAdapterId: "json-stable-row-id", staffSupported: true, clientSupported: true, unsupportedReason: 'Trustee signature entries represent fixed document slots and do not have stable party row IDs.', source: 'TrustTrusteeSignature / TrustDeedWizard.tsx' },
    { id: 'witnesses', label: 'Witnesses', role: 'witness', cardinality: 'repeatable', statePath: 'witnessEntries', containerFieldId: 'trust:witnessEntries', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'TrustDeedWizard.tsx' },
  ] },
  { agreement: 'will', version: 1, scopes: [
    { id: 'testator', label: 'Testator', role: 'testator', cardinality: 'single', statePath: 'testator', stateAdapterId: 'json-stable-row-id', fieldIds: ['will:testator-title', 'will:testator-name', 'will:testator-relationship-type', 'will:testator-relationship-name', 'will:testator-age', 'will:testator-address'], source: 'WillTestator / WillWizard.tsx' },
    { id: 'beneficiaries', label: 'Beneficiaries', role: 'beneficiary', cardinality: 'repeatable', statePath: 'beneficiaries', containerFieldId: 'will:beneficiaries', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'WillBeneficiary / WillWizard.tsx' },
    { id: 'witnesses', label: 'Witnesses', role: 'witness', cardinality: 'repeatable', statePath: 'witnessEntries', containerFieldId: 'will:witnessEntries', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'WillWizard.tsx' },
  ] },
  { agreement: 'lease', version: 1, scopes: [
    { id: 'lessors', label: 'Lessors', role: 'lessor', cardinality: 'repeatable', statePath: 'lessors', containerFieldId: 'lease:lessors', rowIdentityPath: "id", stateAdapterId: "json-stable-row-id", staffSupported: true, clientSupported: true, unsupportedReason: 'Legacy LeaseParty rows do not define a stable row ID.', source: 'LeaseParty / LeaseAgreementWizard.tsx' },
    { id: 'lessees', label: 'Lessees', role: 'lessee', cardinality: 'repeatable', statePath: 'lessees', containerFieldId: 'lease:lessees', rowIdentityPath: "id", stateAdapterId: "json-stable-row-id", staffSupported: true, clientSupported: true, unsupportedReason: 'Legacy LeaseParty rows do not define a stable row ID.', source: 'LeaseParty / LeaseAgreementWizard.tsx' },
    { id: 'witnesses', label: 'Witnesses', role: 'witness', cardinality: 'repeatable', statePath: 'witnesses', containerFieldId: 'lease:witnesses', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'LeaseAgreementWizard.tsx' },
  ] },
  { agreement: 'spa', version: 1, scopes: [
    { id: 'principals', label: 'Principals', role: 'principal', cardinality: 'repeatable', statePath: 'principalEntries', containerFieldId: 'spa:principalEntries', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'SpecialPowerOfAttorneyWizard.tsx' },
    { id: 'attorneys', label: 'Attorneys-in-fact', role: 'attorney', cardinality: 'repeatable', statePath: 'attorneyEntries', containerFieldId: 'spa:attorneyEntries', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'SpecialPowerOfAttorneyWizard.tsx' },
    { id: 'witnesses', label: 'Witnesses', role: 'witness', cardinality: 'repeatable', statePath: 'witnessEntries', containerFieldId: 'spa:witnessEntries', rowIdentityPath: 'id', stateAdapterId: 'json-stable-row-id', source: 'SpecialPowerOfAttorneyWizard.tsx' },
  ] },
];

const SAFE_PATH_SEGMENTS = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const FORBIDDEN_PATH_SEGMENTS = new Set(['__proto__', 'prototype', 'constructor']);

export function validateAgreementPartyRegistry(registry: readonly AgreementPartyRegistration[] = AGREEMENT_PARTY_REGISTRY): string[] {
  const issues: string[] = [];
  const agreements = new Set<string>();
  for (const agreement of registry) {
    if (!agreement || agreement.version !== 1 || !agreement.agreement || agreements.has(agreement.agreement)) {
      issues.push('Registry agreement is missing, duplicated, or uses an unsupported version.');
      continue;
    }
    agreements.add(agreement.agreement);
    const scopeIds = new Set<string>();
    for (const scope of agreement.scopes || []) {
      if (!scope.id || scopeIds.has(scope.id)) issues.push(`${agreement.agreement}: duplicate or missing scope ID.`);
      scopeIds.add(scope.id);
      if (!scope.label?.trim() || !scope.role?.trim() || !scope.source?.trim()) issues.push(`${agreement.agreement}/${scope.id}: incomplete reviewed metadata.`);
      const parts = scope.statePath.split('.');
      if (!parts.length || parts.some(part => !SAFE_PATH_SEGMENTS.test(part) || FORBIDDEN_PATH_SEGMENTS.has(part))) issues.push(`${agreement.agreement}/${scope.id}: unsafe state path.`);
      if (scope.cardinality === 'repeatable' && !scope.unsupportedReason && !scope.rowIdentityPath) issues.push(`${agreement.agreement}/${scope.id}: repeatable scope has no stable row identity.`);
      if (!scope.unsupportedReason && scope.stateAdapterId !== 'json-stable-row-id') issues.push(`${agreement.agreement}/${scope.id}: no reviewed state adapter is registered.`);
      if (scope.rowIdentityPath && scope.rowIdentityPath.split('.').some(part => !SAFE_PATH_SEGMENTS.test(part) || FORBIDDEN_PATH_SEGMENTS.has(part))) issues.push(`${agreement.agreement}/${scope.id}: unsafe row identity path.`);
      if (scope.cardinality === 'repeatable' && scope.fieldIds?.length) issues.push(`${agreement.agreement}/${scope.id}: repeatable scopes must use container field metadata.`);
    }
  }
  return issues;
}

/** Cross-check the declarations against generated agreement definitions at build/test time. */
export function validateRegistryAgainstDefinitions(
  definitions: readonly BuiltinDefinition[], registry: readonly AgreementPartyRegistration[] = AGREEMENT_PARTY_REGISTRY,
): string[] {
  const issues = validateAgreementPartyRegistry(registry);
  const definitionByAgreement = new Map(definitions.map(definition => [definition.agreement, definition]));
  const registrationByAgreement = new Map(registry.map(item => [item.agreement, item]));
  for (const agreement of definitionByAgreement.keys()) {
    if (!registrationByAgreement.has(agreement)) issues.push(`${agreement}: no party metadata registration.`);
  }
  for (const registration of registry) {
    const definition = definitionByAgreement.get(registration.agreement);
    if (!definition) { issues.push(`${registration.agreement}: registration has no generated agreement definition.`); continue; }
    const fields = flattenFields(definition.fields);
    for (const scope of registration.scopes) {
      if (scope.containerFieldId) {
        const container = fields.find(field => field.id === scope.containerFieldId);
        if (!container || container.control !== 'repeater' || container.mapping.statePath !== scope.statePath) {
          issues.push(`${registration.agreement}/${scope.id}: container does not match the generated agreement definition.`);
        } else if (!scope.unsupportedReason && container.collection?.kind !== 'object') {
          issues.push(`${registration.agreement}/${scope.id}: an enabled party scope must have object rows.`);
        }
      }
      for (const id of scope.fieldIds || []) {
        const field = fields.find(item => item.id === id);
        if (!field || field.owner !== 'client' || !field.publishable || field.control === 'readonly') {
          issues.push(`${registration.agreement}/${scope.id}: field ${id} is missing or not an eligible client input.`);
        }
      }
    }
  }
  return issues;
}

function valueAtPath(value: unknown, path: string): unknown {
  let current = value;
  for (const part of path.split('.')) {
    if (!current || typeof current !== 'object' || FORBIDDEN_PATH_SEGMENTS.has(part)) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function safeFields(discovery: IntakeDiscovery, registration: PartyScopeRegistration): RegisteredPartyField[] {
  const all = flattenFields(discovery.fields);
  if (registration.containerFieldId) {
    const container = all.find(field => field.id === registration.containerFieldId);
    if (!container || container.control !== 'repeater' || container.mapping.statePath !== registration.statePath || container.collection?.kind !== 'object') return [];
    return flattenFields(container.children).filter(field => field.owner === 'client' && field.publishable && field.control !== 'readonly'
      && field.mapping.statePath.startsWith(`${registration.statePath}.*.`)).map(toRegisteredField);
  }
  const byId = new Map(all.map(field => [field.id, field]));
  return (registration.fieldIds || []).map(id => byId.get(id)).filter((field): field is IntakeField => Boolean(field)
    && field!.owner === 'client' && field!.publishable && field!.control !== 'readonly').map(toRegisteredField);
}

function toRegisteredField(field: IntakeField): RegisteredPartyField {
  return { id: field.id, path: field.mapping.statePath, normalizer: field.mapping.transform, sensitivity: 'personal', extractionEligible: true,
    control: field.control, required: field.requiredPolicy === 'required',
    condition: field.condition, dependencies: [...field.dependencies], constraints: { ...field.constraints }, field };
}

function identityAt(row: unknown, path: string): string | undefined {
  const value = valueAtPath(row, path);
  return typeof value === 'string' && value.trim() && value.length <= 200 ? value : undefined;
}

/** Discover only registry-approved scopes and source-defined, publishable client fields. */
export function discoverAgreementPartyScopes(context: PartyScopeDiscoveryContext): DiscoveredPartyScope[] {
  const { discovery, state, role, authorizedTemplate, selectedClientFieldIds } = context;
  if (!roles.includes(role) || !authorizedTemplate || !selectedClientFieldIds || discovery.contractVersion !== 1) return [];
  const registration = AGREEMENT_PARTY_REGISTRY.find(item => item.agreement === discovery.agreement);
  if (!registration || registration.version !== 1) return [];
  return registration.scopes.map(scope => {
    if (scope.unsupportedReason && !(scope.staffSupported && role !== "client") && !(scope.clientSupported && role === 'client')) return { agreement: registration.agreement, scopeId: scope.id, label: scope.label, role: scope.role,
      cardinality: scope.cardinality, registered: false, reason: scope.unsupportedReason, instances: [] };
    if (scope.stateAdapterId !== 'json-stable-row-id') return { agreement: registration.agreement, scopeId: scope.id,
      label: scope.label, role: scope.role, cardinality: scope.cardinality, registered: false,
      reason: 'No reviewed form-state adapter is available for this scope.', instances: [] };
    const fields = safeFields(discovery, scope).filter(field => selectedClientFieldIds.has(field.id));
    const container = scope.containerFieldId ? flattenFields(discovery.fields).find(field => field.id === scope.containerFieldId) : undefined;
    const repeatPolicy = scope.cardinality === 'repeatable' ? {
      ...(container?.constraints.minItems !== undefined ? { minItems: container.constraints.minItems } : {}),
      ...(container?.constraints.maxItems !== undefined ? { maxItems: container.constraints.maxItems } : {}),
      ...(scope.rowIdentityPath ? { identityPath: scope.rowIdentityPath } : {}),
    } : undefined;
    const repeatPolicyMetadata = repeatPolicy ? { repeatPolicy } : {};
    if (!fields.length) return { agreement: registration.agreement, scopeId: scope.id, label: scope.label, role: scope.role,
      cardinality: scope.cardinality, ...repeatPolicyMetadata, registered: false, reason: scope.unsupportedReason || 'No reviewed, publishable fields match this registered scope.', instances: [] };
    if (scope.cardinality === 'single') return { agreement: registration.agreement, scopeId: scope.id, label: scope.label, role: scope.role,
      cardinality: scope.cardinality, registered: true, instances: [{ id: 'singleton', fields }] };
    const rows = valueAtPath(state, scope.statePath);
    if (!Array.isArray(rows)) return { agreement: registration.agreement, scopeId: scope.id, label: scope.label, role: scope.role,
      cardinality: scope.cardinality, ...repeatPolicyMetadata, registered: false, reason: 'The registered repeatable state is missing or invalid.', instances: [] };
    const ids = rows.map(row => scope.rowIdentityPath ? identityAt(row, scope.rowIdentityPath) : undefined);
    if (ids.some(id => !id) || new Set(ids).size !== ids.length) return { agreement: registration.agreement, scopeId: scope.id, label: scope.label,
      role: scope.role, cardinality: scope.cardinality, ...repeatPolicyMetadata, registered: false,
      reason: 'One or more rows have missing or duplicate stable IDs; no positional mapping is allowed.', instances: [] };
    return { agreement: registration.agreement, scopeId: scope.id, label: scope.label, role: scope.role,
      cardinality: scope.cardinality, ...repeatPolicyMetadata, registered: true,
      instances: rows.map((_, index) => ({ id: ids[index]!, fields })) };
  });
}

export function getPartyRegistration(agreement: AgreementKey): AgreementPartyRegistration | undefined {
  return AGREEMENT_PARTY_REGISTRY.find(item => item.agreement === agreement);
}

/**
 * Ephemeral staff autofill scope: expose the agreement's eligible client-owned
 * fields to the party-scoped mapper without requiring client intake publication.
 * This is never persisted or returned as a client form definition.
 */
export function buildPartyAutofillSelection(discovery: IntakeDiscovery): IntakeSelection {
  return {
    organizationId: discovery.organizationId,
    templateId: discovery.templateId,
    templateVersion: discovery.templateVersion,
    sourceHash: discovery.sourceHash,
    fields: flattenFields(discovery.fields)
      .filter(field => field.owner === 'client' && field.publishable && field.control !== 'readonly')
      .map(field => ({ fieldId: field.id, required: field.requiredPolicy === 'required' })),
  };
}

/**
 * Party inputs are withheld from the legacy bulk intake importer unless a caller
 * has an explicit, registry-validated party/row target. This check is deliberately
 * conservative and independent of field labels.
 */
export function isRegisteredPartyField(field: IntakeField, agreement?: AgreementKey): boolean {
  const registrations = agreement
    ? AGREEMENT_PARTY_REGISTRY.filter(item => item.agreement === agreement)
    : AGREEMENT_PARTY_REGISTRY;
  return registrations.some(registration => registration.scopes.some(scope => {
    if (scope.fieldIds?.includes(field.id)) return true;
    if (scope.containerFieldId === field.id) return true;
    return Boolean(scope.containerFieldId && field.mapping.statePath.startsWith(`${scope.statePath}.*.`));
  }));
}

export function assertAgreementPartyRegistry(): void {
  const issues = validateAgreementPartyRegistry();
  if (issues.length) throw new Error(`Invalid agreement party registry: ${issues.join(' ')}`);
}
