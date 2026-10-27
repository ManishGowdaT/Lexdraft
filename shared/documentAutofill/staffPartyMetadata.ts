import type { IntakeDiscovery, IntakeField } from '../clientIntake/types';

/** Temporary OCR projection. Original scalar intake definitions and saved answers stay intact. */
export function staffPartyMetadata(discovery: IntakeDiscovery): IntakeDiscovery {
  if (discovery.agreement !== 'house-rental') return discovery;
  return { ...discovery, fields: discovery.fields.map(field => {
    if (!['house-rental:landlords', 'house-rental:tenants'].includes(field.id) || field.collection?.kind !== 'scalar') return field;
    const name: IntakeField = { ...field, id: `${field.id}.*.name`, sourceId: field.sourceId, label: 'Full name', control: 'text',
      collection: undefined, children: [], condition: undefined, dependencies: [],
      mapping: { ...field.mapping, statePath: `${field.mapping.statePath}.*.name`, firstRowAliases: [], rowAliases: [] } };
    return { ...field, collection: { kind: 'object' as const }, children: [name] };
  }) };
}
