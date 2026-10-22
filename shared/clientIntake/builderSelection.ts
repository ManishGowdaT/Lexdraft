import { canCollectField, needsPartnerReview } from './collectionPolicy';
import { flattenFields } from './selection';
import type { FieldSelection, IntakeField } from './types';

export function fieldParents(fields: IntakeField[]): Map<string, string> {
  const result = new Map<string, string>();
  const visit = (items: IntakeField[], parent?: string) => items.forEach(f => {
    if (parent) result.set(f.id, parent);
    visit(f.children, f.id);
  });
  visit(fields); return result;
}

/** Only an explicit absent configuration gets defaults. Saved empty selections are intentional. */
export function initialBuilderFields(tree: IntakeField[], saved: FieldSelection[] | null): FieldSelection[] {
  if (saved !== null) return structuredClone(saved);
  return flattenFields(tree).filter(canCollectField).map(f => ({ fieldId: f.id,
    required: f.requiredPolicy === 'required' || f.requiredPolicy === 'configurable' && f.documentRequired }));
}

/** Upgrade pre-exclusion configurations once; later saved exclusions remain intentional. */
export function initializeExclusionBuilder(tree: IntakeField[], configuration: { fields: FieldSelection[]; builderMode?: string } | null): FieldSelection[] {
  if (!configuration || configuration.builderMode === 'exclude-v1') return initialBuilderFields(tree, configuration?.fields ?? null);
  const defaults = initialBuilderFields(tree, null);
  const missing = defaults.filter(f => !configuration.fields.some(s => s.fieldId === f.fieldId));
  return restoreOrder(tree, configuration.fields, [...structuredClone(configuration.fields), ...missing]);
}

/** Insert restored fields in source-relative order without reordering the partner's existing choices. */
function restoreOrder(tree: IntakeField[], existing: FieldSelection[], next: FieldSelection[]): FieldSelection[] {
  const all = flattenFields(tree), rank = new Map(all.map((f, i) => [f.id, i])), parents = fieldParents(tree);
  const result = existing.map(s => next.find(n => n.fieldId === s.fieldId) ?? s);
  for (const field of next.filter(s => !existing.some(e => e.fieldId === s.fieldId)).sort((a, b) => rank.get(a.fieldId)! - rank.get(b.fieldId)!)) {
    const sibling = result.findIndex(s => parents.get(s.fieldId) === parents.get(field.fieldId) && rank.get(s.fieldId)! > rank.get(field.fieldId)!);
    if (sibling >= 0) result.splice(sibling, 0, field); else result.push(field);
  }
  return result;
}

/** Plan the whole dependency closure before changing state. A protected dependency blocks the entire add. */
export function planFieldAddition(tree: IntakeField[], selected: FieldSelection[], fieldId: string) {
  const all = flattenFields(tree), byId = new Map(all.map(f => [f.id, f])), parents = fieldParents(tree);
  const chosen = new Set(selected.map(s => s.fieldId)), planned = new Set<string>(), blocked = new Set<string>();
  const include = (id: string): void => {
    if (planned.has(id)) return;
    const f = byId.get(id);
    if (!f || !canCollectField(f)) { blocked.add(f?.label ?? id); return; }
    planned.add(id);
    const parent = parents.get(id); if (parent) include(parent);
    f.dependencies.forEach(include);
    const required = f.children.filter(c => c.documentRequired && canCollectField(c));
    required.forEach(c => include(c.id));
  };
  include(fieldId);
  // A newly selected optional container still needs a real child. Prefer its first collectable input.
  for (const id of planned) {
    const f = byId.get(id)!;
    if (f.children.length && !f.children.some(c => chosen.has(c.id) || planned.has(c.id))) {
      const first = f.children.find(canCollectField);
      if (first) include(first.id); else blocked.add(f.label);
    }
  }
  const added = all.filter(f => planned.has(f.id) && !chosen.has(f.id));
  // Includes older private drafts containing a reviewed field without its acknowledgement.
  const review = all.filter(f => planned.has(f.id) && needsPartnerReview(f) && !selected.some(s => s.fieldId === f.id && s.reviewAuthorized));
  const next = selected.map(s => review.some(f => f.id === s.fieldId) ? { ...s, reviewAuthorized: true as const } : s).concat(added.map(f => ({
    fieldId: f.id, required: f.requiredPolicy === 'required' || f.requiredPolicy === 'configurable' && f.documentRequired,
    ...(needsPartnerReview(f) ? { reviewAuthorized: true as const } : {}),
  })));
  return { added, review, blocked: [...blocked], next: blocked.size ? selected : restoreOrder(tree, selected, next) };
}

/** Consent flags in this proposal may only be committed after its review list is explicitly authorized. */
export function planRestoreAll(tree: IntakeField[], selected: FieldSelection[]) {
  let next = selected;
  const blocked = new Set<string>(), review = new Map<string, IntakeField>();
  for (const field of flattenFields(tree).filter(canCollectField)) {
    const plan = planFieldAddition(tree, next, field.id);
    plan.blocked.forEach(label => blocked.add(label));
    plan.review.forEach(f => review.set(f.id, f));
    next = plan.next;
  }
  return { next: blocked.size ? selected : next, review: [...review.values()], blocked: [...blocked] };
}

export function planFieldRemoval(tree: IntakeField[], selected: FieldSelection[], id: string) {
  const all = flattenFields(tree), parents = fieldParents(tree), removed = new Set([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const f of all) if (!removed.has(f.id) && (removed.has(parents.get(f.id) ?? '') || f.dependencies.some(d => removed.has(d))
      || selected.some(s => s.fieldId === f.id) && f.children.length > 0 && (
        f.children.some(c => c.documentRequired && canCollectField(c) && removed.has(c.id))
        || !f.children.some(c => selected.some(s => s.fieldId === c.id) && !removed.has(c.id))))) {
      removed.add(f.id); changed = true;
    }
  }
  return { removed: selected.filter(s => removed.has(s.fieldId)), next: selected.filter(s => !removed.has(s.fieldId)) };
}
