import { createHash } from 'crypto';
import baseline from './client-intake-legacy-v1.json';
import successors from './client-intake-policy-transition.json';
import { canonicalJson } from '../../../shared/clientIntake/discovery';
import type { IntakeDiscovery } from '../../../shared/clientIntake/types';

interface Definition { organizationId: string; templateId: string; sourceHash: string; discovery: unknown }
interface TemplateSource { contentTemplate: string | null; variables: { id: string; key: string; type: string; required: boolean; options: unknown }[] }

/** A single reviewed policy transition, not a general stale-source bypass.
 * Historical snapshots stay immutable. Actual template/variable or subsequent adapter drift still fails closed.
 */
export function isCompatibleLegacyIntake(def: Definition, current: IntakeDiscovery, template: TemplateSource): boolean {
  try {
    const old = def.discovery as IntakeDiscovery;
    const entry = baseline.find(b => b.agreement === current.agreement);
    if (!entry || successors[entry.agreement as keyof typeof successors] !== currentAdapterHash(current)) return false;
    if (old.contractVersion !== current.contractVersion || old.agreement !== current.agreement || old.adapterVersion !== entry.adapterVersion
      || def.organizationId !== current.organizationId || def.templateId !== current.templateId
      || old.organizationId !== current.organizationId || old.templateId !== current.templateId
      || old.templateVersion !== current.templateVersion || old.documentType !== current.documentType
      || old.sourceHash !== def.sourceHash || canonicalJson(old.fields) !== canonicalJson(entry.fields)) return false;
    const hash = createHash('sha256').update(canonicalJson({ adapterHash: entry.sourceHash, content: template.contentTemplate,
      variables: template.variables.map(v => ({ id: v.id, key: v.key, type: v.type, required: v.required, options: v.options })).sort((a, b) => a.id.localeCompare(b.id)) })).digest('hex');
    return hash === def.sourceHash;
  } catch { return false; }
}

// The public discovery hash also includes database content; recover the reviewed adapter's independent fingerprint.
import builtins from '../../../shared/clientIntake/builtin.generated.json';
function currentAdapterHash(current: IntakeDiscovery): string | undefined {
  return builtins.find(b => b.agreement === current.agreement && b.adapterVersion === current.adapterVersion)?.sourceHash;
}
