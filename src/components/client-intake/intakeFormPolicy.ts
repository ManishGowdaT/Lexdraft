import type { IntakeAnswers, AnswerValue } from '../../../shared/clientIntake/submission';
import { validateInputValue } from '../../../shared/clientIntake/mapping';
import type { IntakeField } from '../../../shared/clientIntake/types';
import type { FormCondition, IntakeFormField } from './IntakeFormFields';
import { validateSemanticInput } from '../../../shared/inputValidation';

export function findAnswer(answers: IntakeAnswers, id: string): AnswerValue | undefined {
  if (Object.hasOwn(answers, id)) return answers[id];
  for (const value of Object.values(answers)) if (value && typeof value === 'object' && !Array.isArray(value)) {
    const found = findAnswer(value, id); if (found !== undefined) return found;
  }
  return undefined;
}
export function isIntakeFieldActive(c: FormCondition, root: IntakeAnswers, row: IntakeAnswers): boolean {
  if (c.op === 'constant') return c.value;
  if ('conditions' in c) return c.op === 'all' ? c.conditions.every(x => isIntakeFieldActive(x, root, row)) : c.conditions.some(x => isIntakeFieldActive(x, root, row));
  if (c.op === 'some') { const values = findAnswer(root, c.fieldId); return Array.isArray(values) && values.some(v => v && typeof v === 'object' && !Array.isArray(v) && isIntakeFieldActive(c.condition, root, v)); }
  const value = findAnswer(c.scope === 'root' ? root : row, c.fieldId);
  return value !== undefined && value !== null && (c.op === 'truthy' ? value === true : c.op === 'equals' ? value === c.value : value !== c.value);
}
export const answerObject = (value: AnswerValue | undefined): IntakeAnswers => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
export const emptyAnswer = (v: unknown) => v === null || v === undefined || typeof v === 'string' && !v.trim() || Array.isArray(v) && v.length === 0;
/** Strip only inactive values from an explicit submission copy. Editable originals remain in the form. */
export function activeIntakeAnswers(fields: IntakeFormField[], answers: IntakeAnswers, root = answers, row = answers): IntakeAnswers {
  return Object.fromEntries(fields.filter(f => !f.condition || isIntakeFieldActive(f.condition, root, row)).filter(f => Object.hasOwn(answers, f.id)).map(f => {
    let v = answers[f.id];
    if (f.type === 'group') v = activeIntakeAnswers(f.children, answerObject(v), root, row);
    if (f.type === 'repeater' && Array.isArray(v) && f.collection?.kind !== 'scalar') v = v.map(r => {
      const rowAnswers = answerObject(r);
      return { ...activeIntakeAnswers(f.children, rowAnswers, root, rowAnswers), ...(typeof rowAnswers._rowId === 'string' ? { _rowId: rowAnswers._rowId } : {}) };
    });
    return [f.id, v];
  }));
}
export interface AnswerReviewRow { path: string; label: string; value: string; changed: boolean; missing: boolean; required: boolean }
export function reviewIntakeAnswers(fields: IntakeFormField[], answers: IntakeAnswers, previous?: IntakeAnswers, prefix = '', root = answers, row = answers): AnswerReviewRow[] {
  return fields.flatMap(f => {
    if (f.condition && !isIntakeFieldActive(f.condition, root, row)) return [];
    const v = answers[f.id]; const before = previous?.[f.id]; const label = prefix + f.label;
    if (f.type === 'group' && !emptyAnswer(v)) return reviewIntakeAnswers(f.children, answerObject(v), previous ? answerObject(before) : undefined, `${label} / `, root, row);
    if (f.type === 'repeater' && Array.isArray(v) && v.length && f.collection?.kind !== 'scalar') return v.flatMap((r, i) => reviewIntakeAnswers(f.children, answerObject(r), previous ? answerObject(Array.isArray(before) ? before[i] : undefined) : undefined, `${label} ${i + 1} / `, root, answerObject(r)));
    return [{ path: label, label, value: emptyAnswer(v) ? 'Not provided' : typeof v === 'boolean' ? v ? 'Yes' : 'No' : Array.isArray(v) ? v.join(', ') : f.type === 'select' ? f.options.find(o => o.value === v)?.label ?? String(v) : String(v), changed: previous !== undefined && JSON.stringify(v) !== JSON.stringify(before), missing: emptyAnswer(v), required: f.required }];
  });
}
export function validatePublicIntake(fields: IntakeFormField[], answers: IntakeAnswers): string[] {
  const errors: string[] = [];
  const visit = (schema: IntakeFormField[], values: IntakeAnswers, prefix = '', row = answers) => {
    schema.forEach(f => {
      if (f.condition && !isIntakeFieldActive(f.condition, answers, row)) return;
      const v = values[f.id]; const label = prefix + f.label;
      if (emptyAnswer(v)) { if (f.required) errors.push(`${label} is required.`); return; }
      const issues = validateInputValue({ ...f, control: f.type } as unknown as IntakeField, v);
      if (issues.length) errors.push(`${label}: ${issues[0]}`);
      if (f.id === 'house-rental:landlords' && answers['house-rental:landlordType'] === 'individual' && Array.isArray(v)) v.forEach((entry, index) => {
        const issue = validateSemanticInput('person', entry); if (issue) errors.push(`${label}: entry ${index + 1}: ${issue}`);
      });
      if (f.id === 'house-rental:guarantorName' && answers['house-rental:guarantorType'] === 'individual') {
        const issue = validateSemanticInput('person', v); if (issue) errors.push(`${label}: ${issue}`);
      }
      if (f.type === 'group') visit(f.children, answerObject(v), `${label} / `, row);
      if (f.type === 'repeater' && Array.isArray(v) && f.collection?.kind !== 'scalar') v.forEach((r, i) => visit(f.children, answerObject(r), `${label} ${i + 1} / `, answerObject(r)));
    });
  };
  visit(fields, answers); return errors;
}
