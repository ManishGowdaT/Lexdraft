import type { IntakeDiscovery, IntakeSelection } from '../clientIntake/types';
import type { RegisteredPartyField } from './registry.types';
import { discoverAgreementPartyScopes, getPartyRegistration } from './registry';
import { jsonAgreementFormStateAdapter } from './jsonStateAdapter';

export interface PartyApplyTarget { scopeId: string; instanceId: string }
export interface PartyApplySuggestion {
  fieldId: string;
  value: string | number | boolean;
  partyTarget?: PartyApplyTarget;
}

function rowIndexFor(state: unknown, path: string, instanceId: string): number {
  const rows = path.split('.').reduce<unknown>((value, part) => value && typeof value === 'object' ? (value as Record<string, unknown>)[part] : undefined, state);
  if (!Array.isArray(rows)) return -1;
  const matches = rows.map((row, index) => ({ row, index })).filter(({ row }) => row && typeof row === 'object' && (row as Record<string, unknown>).id === instanceId);
  return matches.length === 1 ? matches[0].index : -1;
}

/** Read the registered field through its stable state path, never through a rendered row index. */
export function readPartyAutofillValue(state: unknown, registered: RegisteredPartyField, instanceId: string): unknown {
  try {
    const direct = jsonAgreementFormStateAdapter.read(state, registered.path, instanceId);
    if (direct !== undefined && direct !== null && direct !== '') return direct;
    const registration = registered.field.mapping;
    const scope = registered.path.includes('.*.') ? registered.path.split('.*.')[0].replace(/\.$/, '') : '';
    const index = scope ? rowIndexFor(state, scope, instanceId) : -1;
    const aliases = [...(index === 0 ? registration.firstRowAliases ?? [] : []), ...(registration.rowAliases ?? []).filter(item => item.index === index).map(item => item.path)];
    for (const alias of aliases) {
      const value = jsonAgreementFormStateAdapter.read(state, alias);
      if (value !== undefined && value !== null && value !== '') return value;
    }
    return direct;
  } catch { return undefined; }
}

/** Apply only explicitly reviewed suggestions to the same registered party row. */
export function applyPartyAutofillSuggestions<T extends object>(input: {
  state: T;
  discovery: IntakeDiscovery;
  selection: IntakeSelection;
  target: PartyApplyTarget;
  suggestions: PartyApplySuggestion[];
  role?: 'partner' | 'lawyer';
}): T {
  const selectedIds = new Set(input.selection.fields.map(item => item.fieldId));
  const scopes = discoverAgreementPartyScopes({ discovery: input.discovery, state: input.state, role: input.role ?? 'partner', authorizedTemplate: true, selectedClientFieldIds: selectedIds });
  const scope = scopes.find(item => item.scopeId === input.target.scopeId);
  const instance = scope?.instances.find(item => item.id === input.target.instanceId);
  if (!scope?.registered || !instance) throw new Error('This party entry is no longer available. Reopen the document and try again.');
  const fields = new Map(instance.fields.map(item => [item.id, item]));
  const accepted = input.suggestions.filter(item => item.partyTarget?.scopeId === input.target.scopeId
    && item.partyTarget.instanceId === input.target.instanceId && fields.has(item.fieldId));
  if (!accepted.length) return input.state;

  let next: unknown = input.state;
  const registeredScope = getPartyRegistration(input.discovery.agreement as import('../clientIntake/types').AgreementKey)?.scopes.find(item => item.id === scope.scopeId);
  if (!registeredScope) throw new Error('The selected party scope is no longer registered.');
  const rowIndex = scope.cardinality === 'repeatable' ? rowIndexFor(next, registeredScope.statePath, input.target.instanceId) : -1;
  for (const suggestion of accepted) {
    const registered = fields.get(suggestion.fieldId)!;
    const { field } = registered;
    const value = field.mapping.transform === 'numericString' && typeof suggestion.value === 'string' && /^\d+$/.test(suggestion.value)
      ? Number(suggestion.value) : suggestion.value;
    const encoded = encodeValue(field, value);
    next = jsonAgreementFormStateAdapter.write(next, registered.path, encoded, scope.cardinality === 'repeatable' ? input.target.instanceId : undefined);
    if (scope.cardinality === 'repeatable') {
      if (rowIndex < 0) throw new Error('This party entry no longer has a stable identity. Reopen the document and try again.');
      const aliases = [
        ...(rowIndex === 0 ? field.mapping.firstRowAliases ?? [] : []),
        ...(field.mapping.rowAliases ?? []).filter(alias => alias.index === rowIndex).map(alias => alias.path),
      ];
      for (const alias of aliases) next = jsonAgreementFormStateAdapter.write(next, alias, encoded);
    }
  }
  return next as T;
}

function encodeValue(field: import('../clientIntake/types').IntakeField, value: unknown): unknown {
  // OCR values have already passed shared field validation. Preserve the exact
  // wizard data representation for numeric-string and structured date fields.
  if (field.mapping.transform === 'numericString' && typeof value === 'number') return String(value);
  if (field.mapping.transform === 'mortgageDate' && typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-');
    return { day: String(Number(day)), month: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(month) - 1], year };
  }
  return structuredClone(value);
}
