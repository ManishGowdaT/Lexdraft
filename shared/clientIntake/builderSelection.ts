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
  return { added, review, blocked: [...blocked], next: blocked.size ? selected : next };
}

export function planFieldRemoval(tree: IntakeField[], selected: FieldSelection[], id: string) {
  const all = flattenFields(tree), parents = fieldParents(tree), removed = new Set([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const f of all) if (!removed.has(f.id) && (removed.has(parents.get(f.id) ?? '') || f.dependencies.some(d => removed.has(d)))) {
      removed.add(f.id); changed = true;
    }
  }
  return { removed: selected.filter(s => removed.has(s.fieldId)), next: selected.filter(s => !removed.has(s.fieldId)) };
}
