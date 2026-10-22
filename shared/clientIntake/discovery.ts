import data from './builtin.generated.json';
import { INTAKE_CONTRACT_VERSION } from './types';
import type { AgreementKey, BuiltinDefinition, IntakeDiscovery, TemplateScope } from './types';
import { assertDiscovery } from './selection';

const templateIds: Record<Exclude<AgreementKey, 'spa'>, string> = {
  'house-rental': 'tpl_house_rental', sale: 'tpl_agreement_of_sale', gift: 'tpl_gift_deed',
  release: 'tpl_release_deed', mortgage: 'tpl_simple_mortgage_deed', trust: 'tpl_trust_deed',
  will: 'tpl_will', lease: 'tpl_lease_agreement',
};
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') { Object.freeze(value); Object.values(value).forEach(freeze); }
  return value;
}
const builtins = freeze(data as unknown as BuiltinDefinition[]);
export function assertScope(scope: TemplateScope): void {
  for (const s of [scope.organizationId, scope.templateId, scope.templateVersion]) {
    if (typeof s !== 'string' || !s.trim() || s !== s.trim() || s.length > 150) throw new Error('Missing or invalid template scope.');
  }
}
/** Scope must come from an already-authorized DB record. This pure adapter does not grant access. */
export function discoverBuiltin(scope: TemplateScope, agreement: AgreementKey): IntakeDiscovery {
  assertScope(scope);
  if (agreement === 'spa' ? scope.documentType !== 'special_power_of_attorney'
    : templateIds[agreement] !== scope.templateId) throw new Error('Agreement and template do not match.');
  const definition = builtins.find(d => d.agreement === agreement);
  if (!definition) throw new Error('Unsupported agreement.');
  if (scope.templateVersion !== '1.0') throw new Error('This adapter has no reviewed mapping for the selected template version.');
  const result: IntakeDiscovery = { ...scope, contractVersion: INTAKE_CONTRACT_VERSION,
    agreement, adapterVersion: definition.adapterVersion, sourceHash: definition.sourceHash,
    fields: structuredClone(definition.fields) };
  assertDiscovery(result);
  return result;
}
/** Explicit resolution only: unknown IDs never fall back to an unrelated built-in. */
export function resolveBuiltin(scope: TemplateScope): AgreementKey | undefined {
  assertScope(scope);
  if (scope.documentType === 'special_power_of_attorney') return 'spa';
  return (Object.entries(templateIds) as [Exclude<AgreementKey, 'spa'>, string][]).find(([, id]) => id === scope.templateId)?.[0];
}

/** Stable, order-independent object serialization for publication fingerprints. Arrays retain order. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  if (value && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    return '{' + Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([k, v]) => JSON.stringify(k) + ':' + canonicalJson(v)).join(',') + '}';
  }
  throw new Error('Discovery metadata must contain finite JSON values only.');
}
/** Node 22 and supported browsers provide Web Crypto; no weak hash fallback. */
export async function definitionFingerprint(value: unknown): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonicalJson(value)));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}
