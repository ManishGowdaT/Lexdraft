import { INTAKE_CONTRACT_VERSION } from './types';
import type { FieldControl, IntakeDiscovery, IntakeField, TemplateScope } from './types';
import { assertDiscovery } from './selection';
import { assertScope, definitionFingerprint, resolveBuiltin } from './discovery';
import { pathParts } from './conditions';

export interface ReviewedStudioField {
  id: string;
  key: string;
  label: string;
  type: string;
  required: boolean;
  section: string;
  options: string[];
  /** Explicit server-owned review policy. Never infer client ownership from a label. */
  clientEligible?: boolean;
}
/** Only server-reviewed template records belong here. Extracted candidates are not eligible inputs. */
export async function discoverStudio(scope: TemplateScope, variables: ReviewedStudioField[]): Promise<IntakeDiscovery> {
  assertScope(scope);
  if (resolveBuiltin(scope)) throw new Error('Use the selected agreement adapter for built-in templates.');
  if (!Array.isArray(variables) || variables.length > 1000) throw new Error('Invalid reviewed variable list.');
  const controls: Record<string, FieldControl> = { text: 'text', multiline: 'multiline', textarea: 'multiline',
    date: 'date', number: 'number', currency: 'currency', select: 'select', boolean: 'boolean', email: 'text', phone: 'text', address: 'multiline' };
  const keys = new Set<string>();
  const fields: IntakeField[] = variables.map(v => {
    if (!v || typeof v.id !== 'string' || !v.id.trim() || v.id.length > 150 || typeof v.label !== 'string' || !v.label.trim()
      || v.label.length > 200 || typeof v.key !== 'string' || typeof v.required !== 'boolean' || typeof v.section !== 'string'
      || !Array.isArray(v.options) || v.options.length > 100 || v.options.some(o => typeof o !== 'string' || !o || o.length > 200)) throw new Error('Invalid reviewed field metadata.');
    let safe = true; try { pathParts(v.key); } catch { safe = false; }
    if (keys.has(v.key)) throw new Error('Duplicate reviewed template key.');
    keys.add(v.key);
    const control = controls[v.type] || 'readonly';
    const eligible = safe && control !== 'readonly' && (control !== 'select' || v.options.length > 0) && v.clientEligible === true;
    // Unsafe keys remain visible but have no usable mapping path; publication is locked.
    return { id: `studio:${v.id}`, sourceId: v.id, label: v.label, section: v.section, group: v.section,
      control, options: v.options.map(value => ({ value, label: value })), owner: eligible ? 'client' : 'unclassified',
      publishable: eligible, ...(eligible ? {} : { lockedReason: 'Input needs explicit client eligibility and a supported safe mapping.' }),
      documentRequired: v.required, requiredPolicy: v.required ? 'required' : 'configurable', constraints: ['text', 'multiline'].includes(control) ? { maxLength: 2000 } : {},
      dependencies: [], mapping: { statePath: safe ? v.key : 'unsupported', transform: 'identity', templateKeys: [v.key] }, children: [],
      source: { file: 'reviewed-template-record', sourceType: v.type, originalIds: [v.id], validationRefs: ['reviewed-template-version'], legacyValidation: [] } };
  });
  const sourceHash = await definitionFingerprint({ scope, adapterVersion: 'studio-1.0.0', fields });
  const result: IntakeDiscovery = { ...scope, contractVersion: INTAKE_CONTRACT_VERSION, agreement: 'studio', adapterVersion: 'studio-1.0.0', sourceHash, fields };
  assertDiscovery(result); return result;
}
