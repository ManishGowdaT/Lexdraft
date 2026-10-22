/** Versioned, JSON-only discovery contracts. No React, database, or executable predicates. */
export const INTAKE_CONTRACT_VERSION = 1 as const;
export const AGREEMENT_KEYS = ['house-rental', 'sale', 'gift', 'release', 'mortgage', 'trust', 'will', 'lease', 'spa'] as const;
export type AgreementKey = typeof AGREEMENT_KEYS[number];
export type FieldOwner = 'client' | 'lawyer' | 'partner' | 'calculated' | 'system' | 'unclassified';
export type Scalar = string | number | boolean | null;
export type FieldControl = 'text' | 'multiline' | 'date' | 'number' | 'currency' | 'select' | 'boolean' | 'repeater' | 'group' | 'readonly';
export type Condition =
  | { op: 'constant'; value: boolean }
  | { op: 'equals' | 'notEquals'; path: string; value: Scalar; scope: 'root' | 'row' }
  | { op: 'truthy'; path: string; scope: 'root' | 'row' }
  | { op: 'all' | 'any'; conditions: Condition[] }
  | { op: 'some'; path: string; condition: Condition };
export interface FieldConstraints {
  /** Operational intake bounds do not change the existing wizard validator. */
  maxLength?: number;
  min?: number;
  max?: number;
  integer?: boolean;
  minItems?: number;
  maxItems?: number;
}
export interface FieldMapping {
  statePath: string;
  transform: 'identity' | 'mortgageDate' | 'numericString';
  /** Synchronize only the first row; integration is deliberately deferred to Phase 5. */
  firstRowAliases?: string[];
  rowAliases?: { index: number; path: string }[];
  templateKeys: string[];
}
export interface IntakeField {
  id: string;
  sourceId: string;
  label: string;
  section: string;
  group: string;
  control: FieldControl;
  options: { value: string; label: string }[];
  owner: FieldOwner;
  publishable: boolean;
  lockedReason?: string;
  /** Server-owned publication policy; legal-review inputs require explicit partner consent. */
  collectionPolicy?: { mode: 'partner_authorized'; reviewReason: string; policyVersion: '2026-10-22' };
  documentRequired: boolean;
  requiredPolicy: 'optional' | 'configurable' | 'required';
  constraints: FieldConstraints;
  condition?: Condition;
  dependencies: string[];
  mapping: FieldMapping;
  children: IntakeField[];
  collection?: { kind: 'scalar' | 'object'; scalarControl?: 'text' };
  source: { file: string; originalIds: string[]; validationRefs: string[]; legacyValidation: string[]; sourceType?: string };
  helpText?: string;
}
export interface BuiltinDefinition {
  agreement: AgreementKey;
  adapterVersion: string;
  sourceHash: string;
  sourceHashes: Record<string, string>;
  fields: IntakeField[];
}
export interface TemplateScope {
  organizationId: string;
  templateId: string;
  templateVersion: string;
  documentType?: string;
}
/** Internal staff discovery. Not a client response and not an authorization grant. */
export interface IntakeDiscovery extends TemplateScope {
  contractVersion: typeof INTAKE_CONTRACT_VERSION;
  agreement: AgreementKey | 'studio';
  adapterVersion: string;
  sourceHash: string;
  fields: IntakeField[];
}
export interface FieldSelection { fieldId: string; required: boolean; reviewAuthorized?: true; }
export interface SelectionIssue { code: string; fieldId?: string; message: string; }
export interface IntakeSelection {
  organizationId: string;
  templateId: string;
  templateVersion: string;
  sourceHash: string;
  fields: FieldSelection[];
}

export interface IntakePrefillReceipt {
  taskId: string;
  submissionId: string;
  sourceHash: string;
  appliedFieldIds: string[];
  appliedPaths: string[];
  expectedDocumentVersion: number;
  confirmOverwrite: true;
}
