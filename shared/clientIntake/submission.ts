import { matchesCondition, pathParts } from './conditions';
import { flattenFields, validateSelection } from './selection';
import { encodeMappedInput, validateInputValue } from './mapping';
import type { Condition, IntakeDiscovery, IntakeField, IntakeSelection } from './types';
import { validateAgreementInputs } from './agreementInputValidation';

export type AnswerValue = string | number | boolean | null | AnswerValue[] | { [key: string]: AnswerValue };
export type IntakeAnswers = Record<string, AnswerValue>;
export interface SelectedIntakeField extends IntakeField { required: boolean; children: SelectedIntakeField[] }

/** Bound hostile JSON before traversing schemas or evaluating conditions. */
export function assertAnswerEnvelope(value: unknown): asserts value is IntakeAnswers {
  let nodes = 0;
  const visit = (v: unknown, depth: number): void => {
    if (++nodes > 10000 || depth > 16) throw new Error('Intake answers exceed supported complexity.');
    if (v === null || typeof v === 'boolean') return;
    if (typeof v === 'number' && Number.isFinite(v)) return;
    if (typeof v === 'string' && v.length <= 2000) return;
    if (Array.isArray(v) && v.length <= 100) { v.forEach(x => visit(x, depth + 1)); return; }
    if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
      for (const [k, x] of Object.entries(v)) {
        if (k.length > 240 || ['__proto__', 'constructor', 'prototype'].includes(k)) throw new Error('Unsafe answer key.');
        visit(x, depth + 1);
      }
      return;
    }
    throw new Error('Unsupported intake answer value.');
  };
  if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error('Answers must be an object.');
  visit(value, 0);
  if (new TextEncoder().encode(JSON.stringify(value)).byteLength > 65536) throw new Error('Intake answers exceed 64 KB.');
}

export function selectedIntakeFields(discovery: IntakeDiscovery, selection: IntakeSelection): SelectedIntakeField[] {
  if (validateSelection(discovery, selection).length) throw new Error('Invalid published intake selection.');
  const order = new Map(selection.fields.map((f, i) => [f.fieldId, { ...f, order: i }]));
  const select = (fields: IntakeField[]): SelectedIntakeField[] => fields.filter(f => order.has(f.id))
    .sort((a, b) => order.get(a.id)!.order - order.get(b.id)!.order)
    .map(f => ({ ...f, required: order.get(f.id)!.required, children: select(f.children) }));
  return select(discovery.fields);
}

/** Clients receive selected form metadata only, never mappings, source files or unselected fields. */
export function publicIntakeFields(discovery: IntakeDiscovery, selection: IntakeSelection) {
  const chosen = selectedIntakeFields(discovery, selection);
  const all = flattenFields(chosen);
  const reference = (path: string, scope: 'root' | 'row', rowBase: string) => {
    const matches = all.filter(f => f.mapping.statePath === (scope === 'root' ? path : `${rowBase}${path}`));
    if (matches.length !== 1) throw new Error('Condition cannot be projected safely.');
    return matches[0].id;
  };
  const condition = (c: Condition, rowBase: string): unknown => {
    if (c.op === 'constant') return c;
    if ('conditions' in c) return { op: c.op, conditions: c.conditions.map(x => condition(x, rowBase)) };
    if (c.op === 'some') return { op: c.op, fieldId: reference(c.path, 'root', ''), condition: condition(c.condition, `${c.path}.*.`) };
    return { op: c.op, scope: c.scope, fieldId: reference(c.path, c.scope, rowBase), ...('value' in c ? { value: c.value } : {}) };
  };
  const project = (fields: SelectedIntakeField[]): unknown[] => fields.map(f => ({
    id: f.id, label: f.label, section: f.section, group: f.group, type: f.control, required: f.required,
    options: f.options, constraints: f.constraints, collection: f.collection,
    ...(f.helpText ? { helpText: f.helpText } : {}), ...(f.condition ? { condition: condition(f.condition, f.mapping.statePath.includes('*.') ? f.mapping.statePath.slice(0, f.mapping.statePath.lastIndexOf('*.') + 2) : '') } : {}), children: project(f.children)
  }));
  return project(chosen);
}

function writeState(root: Record<string, unknown>, path: string[], value: unknown): void {
  let cursor: any = root;
  path.forEach((p, i) => {
    if (i === path.length - 1) cursor[p] = value;
    else { if (!Object.hasOwn(cursor, p)) cursor[p] = /^\d+$/.test(path[i + 1]) ? [] : {}; cursor = cursor[p]; }
  });
}

/** Build validation context only; never passes content, IDs, clauses or layout into document generation. */
function answerState(fields: SelectedIntakeField[], answers: IntakeAnswers, root: Record<string, unknown> = {}, indices: number[] = []): Record<string, unknown> {
  for (const f of fields) {
    const value = answers[f.id];
    if (value === undefined || value === null || value === '') continue;
    let wild = 0;
    const path = pathParts(f.mapping.statePath, true).map(p => p === '*' ? String(indices[wild++]) : p);
    if (f.control === 'group') answerState(f.children, value as IntakeAnswers, root, indices);
    else if (f.control === 'repeater' && f.collection?.kind !== 'scalar') {
      writeState(root, path, []);
      (value as IntakeAnswers[]).forEach((row, i) => answerState(f.children, row, root, [...indices, i]));
    } else writeState(root, path, encodeMappedInput(f, value));
  }
  return root;
}

/** Original answers are returned unchanged; inactive answers are rejected at submission, never silently erased. */
export function validateIntakeAnswers(discovery: IntakeDiscovery, selection: IntakeSelection, value: unknown, submit: boolean, semantics = submit): IntakeAnswers {
  assertAnswerEnvelope(value);
  const fields = selectedIntakeFields(discovery, selection);
  const checkStructure = (schema: SelectedIntakeField[], answers: IntakeAnswers, repeaterRow = false, prefix = ''): void => {
    const ids = new Set(schema.map(f => f.id));
    // Transport-only row identity; never a wizard mapping, database record ID or permission.
    if (repeaterRow && Object.hasOwn(answers, '_rowId')) {
      if (typeof answers._rowId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(answers._rowId)) throw new Error('Invalid repeater row identity.');
      ids.add('_rowId');
    }
    if (Object.keys(answers).some(id => !ids.has(id))) throw new Error('Answers contain an unpublished field.');
    for (const f of schema) {
      const v = answers[f.id];
      if (v === undefined || v === null || v === '') continue;
      const constraints = !submit && f.control === 'repeater' ? { ...f.constraints, minItems: 0 } : f.constraints;
      const issues = validateInputValue({ ...f, constraints }, v, semantics);
      if (issues.length) throw new Error(`${prefix}${f.label}: ${issues[0]}`);
      if (f.control === 'group') checkStructure(f.children, v as IntakeAnswers, false, `${prefix}${f.label} / `);
      if (f.control === 'repeater' && f.collection?.kind !== 'scalar') {
        const rowIds = new Set<string>();
        (v as IntakeAnswers[]).forEach((row, index) => {
          checkStructure(f.children, row, true, `${prefix}${f.label} ${index + 1} / `);
          if (typeof row._rowId === 'string') { if (rowIds.has(row._rowId)) throw new Error('Repeater row identities must be unique.'); rowIds.add(row._rowId); }
        });
      }
    }
  };
  checkStructure(fields, value);
  if (submit) {
    const root = answerState(fields, value);
    if (semantics && discovery.agreement === 'house-rental') {
      const issue = validateAgreementInputs('house-rental', root)[0];
      if (issue) throw new Error(issue.message);
    }
    const required = (schema: SelectedIntakeField[], answers: IntakeAnswers, row: unknown, indices: number[] = []): void => {
      for (const f of schema) {
        const v = answers[f.id];
        const empty = v === undefined || v === null || typeof v === 'string' && !v.trim() || Array.isArray(v) && !v.length;
        const active = !f.condition || matchesCondition(f.condition, root, row);
        if (!active && !empty) throw new Error(`Remove the inactive answer for ${f.label} before submitting.`);
        if (!active) continue;
        if (f.required && empty) throw new Error(`${f.label} is required.`);
        if (empty) continue;
        if (f.control === 'group') required(f.children, v as IntakeAnswers, row, indices);
        if (f.control === 'repeater' && f.collection?.kind !== 'scalar') {
          // Row context is reconstructed from stable mappings, not labels or client-supplied paths.
          (v as IntakeAnswers[]).forEach((r, i) => {
            let wildcard = 0;
            const parts = pathParts(f.mapping.statePath, true).map(p => p === '*' ? String(indices[wildcard++]) : p);
            let collection: any = root; for (const p of parts) collection = collection?.[p];
            required(f.children, r, collection?.[i], [...indices, i]);
          });
        }
      }
    };
    required(fields, value, root);
  }
  return structuredClone(value);
}
