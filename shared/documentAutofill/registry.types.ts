import type { AgreementKey, IntakeField, IntakeDiscovery } from '../clientIntake/types';

export const DOCUMENT_AUTOFILL_REGISTRY_VERSION = 1 as const;
export type DocumentAutofillRole = 'client' | 'partner' | 'lawyer';
export type PartyScopeCardinality = 'single' | 'repeatable';

/** A reviewed pointer into the existing agreement definition, not a new field schema. */
export interface PartyScopeRegistration {
  id: string;
  label: string;
  role: string;
  cardinality: PartyScopeCardinality;
  statePath: string;
  containerFieldId?: string;
  fieldIds?: string[];
  /** Reviewed name-bearing fields used only to ask the user which party a document describes. */
  identityFieldIds?: string[];
  stateAdapterId?: string;
  rowIdentityPath?: string;
  /** Explicitly prevents position-based identity for legacy structures. */
  unsupportedReason?: string;
  /** Staff-only projection supports legacy wizard rows without changing client answers. */
  staffSupported?: boolean;
  /** Client answers have their own reviewed row identity / snapshot adapter. */
  clientSupported?: boolean;
  source: string;
}

export interface AgreementPartyRegistration {
  agreement: AgreementKey;
  version: 1;
  scopes: PartyScopeRegistration[];
}

export interface RegisteredPartyField {
  id: string;
  path: string;
  normalizer: IntakeField['mapping']['transform'];
  sensitivity: 'personal';
  extractionEligible: true;
  control: IntakeField['control'];
  required: boolean;
  condition?: IntakeField['condition'];
  dependencies: string[];
  constraints: IntakeField['constraints'];
  field: IntakeField;
}

export interface DiscoveredPartyScope {
  agreement: AgreementKey;
  scopeId: string;
  label: string;
  role: string;
  cardinality: PartyScopeCardinality;
  repeatPolicy?: { minItems?: number; maxItems?: number; identityPath?: string };
  registered: boolean;
  reason?: string;
  instances: Array<{ id: string; fields: RegisteredPartyField[] }>;
}

/** Adapter boundary for existing wizard state. Implementations must not infer identity from row order. */
export interface AgreementFormStateAdapter<TState = unknown> {
  id: string;
  version: 1;
  read(state: TState, path: string, instanceId?: string): unknown;
  write(state: TState, path: string, value: unknown, instanceId?: string): TState;
}

export interface PartyScopeDiscoveryContext {
  discovery: IntakeDiscovery;
  state: unknown;
  role: DocumentAutofillRole;
  /** Trusted caller-resolved scope only; registry discovery itself grants no permission. */
  authorizedTemplate: boolean;
  selectedClientFieldIds?: ReadonlySet<string>;
}
