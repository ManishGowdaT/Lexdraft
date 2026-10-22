import { conditionPaths, pathParts } from './conditions';
import { canCollectField, needsPartnerReview } from './collectionPolicy';
import type { IntakeDiscovery, IntakeField, IntakeSelection, SelectionIssue } from './types';

export function flattenFields(fields: readonly IntakeField[], depth = 0): IntakeField[] {
  if (depth > 16 || !Array.isArray(fields) || fields.length > 1000) throw new Error('Invalid intake field tree.');
  const result = fields.flatMap(f => [f, ...flattenFields(f.children, depth + 1)]);
  if (result.length > 1000) throw new Error('Too many intake fields.');
  return result;
}
/** Pure selection validation; callers must supply a server-resolved definition and authorize the record. */
export function validateSelection(discovery: IntakeDiscovery, selection: IntakeSelection): SelectionIssue[] {
  const issues: SelectionIssue[] = [];
  if (!selection || selection.organizationId !== discovery.organizationId || selection.templateId !== discovery.templateId
    || selection.templateVersion !== discovery.templateVersion || selection.sourceHash !== discovery.sourceHash) {
    return [{ code: 'STALE_OR_WRONG_SCOPE', message: 'Reload the selected agreement and its current definition.' }];
  }
  if (!Array.isArray(selection.fields) || selection.fields.length === 0 || selection.fields.length > 1000) {
    return [{ code: 'INVALID_SELECTION_SIZE', message: 'Select between 1 and 1000 supported fields.' }];
  }
  const flat = flattenFields(discovery.fields);
  const byId = new Map(flat.map(f => [f.id, f]));
  const chosen = new Set<string>();
  const parents = new Map<string, string>();
  const visit = (fields: IntakeField[], parent?: string) => fields.forEach(f => { if (parent) parents.set(f.id, parent); visit(f.children, f.id); });
  visit(discovery.fields);
  for (const s of selection.fields) {
    if (!s || typeof s.fieldId !== 'string' || typeof s.required !== 'boolean') {
      issues.push({ code: 'INVALID_SELECTION', message: 'Supply an existing field ID and a boolean required setting.' }); continue;
    }
    const f = byId.get(s.fieldId);
    if (!f) { issues.push({ code: 'UNKNOWN_FIELD', fieldId: s.fieldId, message: 'This field does not belong to the selected agreement.' }); continue; }
    if (chosen.has(f.id)) issues.push({ code: 'DUPLICATE_FIELD', fieldId: f.id, message: 'Select a field only once.' });
    chosen.add(f.id);
    if (!canCollectField(f)) issues.push({ code: 'RESTRICTED_FIELD', fieldId: f.id, message: f.lockedReason || 'This field is internal.' });
    if (needsPartnerReview(f) && s.reviewAuthorized !== true) issues.push({ code: 'REVIEW_AUTHORIZATION_REQUIRED', fieldId: f.id, message: 'Authorize client collection; the legal team must verify this answer.' });
    if (f.requiredPolicy === 'required' && !s.required || f.requiredPolicy === 'optional' && s.required) {
      issues.push({ code: 'REQUIRED_POLICY', fieldId: f.id, message: 'This required setting conflicts with the agreement rules.' });
    }
  }
  for (const id of chosen) {
    const f = byId.get(id)!;
    const parent = parents.get(id);
    if (parent && !chosen.has(parent)) issues.push({ code: 'MISSING_PARENT', fieldId: id, message: 'Select the containing group or repeater.' });
    if (f.children.length) {
      const children = f.children.filter(c => chosen.has(c.id));
      if (!children.length) issues.push({ code: 'EMPTY_GROUP', fieldId: id, message: 'Select at least one supported child input.' });
      for (const child of f.children.filter(c => c.documentRequired && c.publishable)) {
        if (!chosen.has(child.id)) issues.push({ code: 'MISSING_REQUIRED_CHILD', fieldId: id, message: `Include ${child.label} for a valid row.` });
      }
    }
    for (const dep of f.dependencies) if (!chosen.has(dep)) issues.push({ code: 'MISSING_DEPENDENCY', fieldId: id, message: `Select the controlling field ${dep}.` });
  }
  return issues;
}

/** Validate internal generated or supplied metadata before exposing it to a staff builder. */
export function assertDiscovery(discovery: IntakeDiscovery): void {
  const ids = new Set<string>();
  const fields = flattenFields(discovery.fields);
  if (fields.length > 1000) throw new Error('Too many discovered fields.');
  for (const f of fields) {
    if (!f.id || ids.has(f.id)) throw new Error('Duplicate or missing intake ID.');
    ids.add(f.id); pathParts(f.mapping.statePath, true);
    if (f.publishable && !canCollectField(f)) throw new Error('Invalid publication policy.');
    if (f.condition) for (const d of conditionPaths(f.condition)) pathParts(d.path);
    for (const alias of f.mapping.firstRowAliases || []) pathParts(alias);
    for (const alias of f.mapping.rowAliases || []) {
      if (!Number.isSafeInteger(alias.index) || alias.index < 0 || alias.index >= 100) throw new Error('Invalid alias row.');
      pathParts(alias.path);
    }
    if (f.options.some((o, i) => f.options.findIndex(v => v.value === o.value) !== i)) throw new Error('Duplicate intake option.');
  }
  for (const f of fields) for (const dep of f.dependencies) if (!ids.has(dep)) throw new Error(`Unresolved intake dependency: ${dep}`);
}
