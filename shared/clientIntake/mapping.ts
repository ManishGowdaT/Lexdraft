import type { IntakeField } from './types';
import { pathParts, readPath } from './conditions';
import { validCalendarDate, validateSemanticInput } from '../inputValidation';
import { inputRuleFor } from './inputPolicy';

/** Resolve an input for a prefill preview. Does not mutate wizard state or execute compiler code. */
export function readMappedInput(field: IntakeField, state: unknown, rowIndex?: number): unknown {
  if (field.mapping.transform === 'mortgageDate') {
    const execution = readPath(state, field.mapping.statePath) as { day?: unknown; month?: unknown; year?: unknown } | undefined;
    if (!execution) return undefined;
    const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
    const rawMonth = String(execution.month ?? '').trim();
    const month = /^\d{1,2}$/.test(rawMonth) ? Number(rawMonth) : months.indexOf(rawMonth.toLowerCase()) + 1;
    const iso = `${execution.year}-${String(month).padStart(2, '0')}-${String(execution.day ?? '').padStart(2, '0')}`;
    return validDate(iso) ? iso : undefined;
  }
  const parts = pathParts(field.mapping.statePath, true);
  if (parts.includes('*')) {
    if (!Number.isSafeInteger(rowIndex) || rowIndex! < 0 || rowIndex! >= 100) throw new Error('A valid repeater row index is required.');
    const root = parts.slice(0, parts.indexOf('*')).join('.');
    const collection = readPath(state, root);
    if (Array.isArray(collection) && rowIndex! >= collection.length) return undefined;
    const path = parts.map(p => p === '*' ? String(rowIndex) : p).join('.');
    const value = readPath(state, path);
    if (value !== undefined) return decode(field, value);
    if (rowIndex === 0) for (const alias of field.mapping.firstRowAliases || []) {
      const legacy = readPath(state, alias);
      if (legacy !== undefined) return decode(field, legacy);
    }
    for (const alias of field.mapping.rowAliases || []) if (alias.index === rowIndex) {
      const legacy = readPath(state, alias.path);
      if (legacy !== undefined) return decode(field, legacy);
    }
    return undefined;
  }
  return decode(field, readPath(state, field.mapping.statePath));
}
function decode(field: IntakeField, value: unknown): unknown {
  if (field.mapping.transform !== 'numericString') return value;
  return typeof value === 'string' && /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : undefined;
}
/** Prepare one value for the existing state shape; does not write state, authorize or overwrite edits. */
export function encodeMappedInput(field: IntakeField, input: unknown): unknown {
  const errors = validateInputValue(field, input, false);
  if (errors.length) throw new Error(errors[0]);
  if (field.mapping.transform === 'numericString') {
    if (typeof input !== 'number') throw new Error('A numeric value is required.');
    return String(input);
  }
  if (field.mapping.transform === 'mortgageDate') {
    if (!validDate(input)) throw new Error('A valid execution date is required.');
    const [year, month, day] = input.split('-');
    return { day: String(Number(day)), month: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(month) - 1], year };
  }
  return structuredClone(input);
}
export function validDate(value: unknown): value is string {
  return validCalendarDate(value);
}
/** Primitive constraints only. Complete legal/cross-field validation remains the existing wizard's responsibility. */
export function validateInputValue(field: IntakeField, value: unknown, semantics = true): string[] {
  if (value === undefined || value === null || value === '') return []; // Selection/conditional required checks belong to submission policy.
  const semanticError = semantics ? validateSemanticInput(inputRuleFor(field), value) : undefined;
  if (semanticError) return [semanticError];
  const c = field.constraints;
  switch (field.control) {
    case 'text': case 'multiline':
      return typeof value === 'string' && value.length <= (c.maxLength ?? 2000) ? [] : ['Enter a supported text value.'];
    case 'date': return validDate(value) ? [] : ['Enter a valid calendar date.'];
    case 'number': case 'currency':
      if (typeof value !== 'number' || !Number.isFinite(value)) return ['Enter a valid number using digits only.'];
      if (c.integer && !Number.isSafeInteger(value)) return ['Enter a whole number.'];
      if (c.min !== undefined && value < c.min) return [`Enter a value of ${c.min} or greater.`];
      if (c.max !== undefined && value > c.max) return [`Enter a value of ${c.max} or less.`];
      return [];
    case 'boolean': return typeof value === 'boolean' ? [] : ['Enter a boolean value.'];
    case 'select': return typeof value === 'string' && field.options.some(o => o.value === value) ? [] : ['Choose an allowed option.'];
    case 'repeater':
      if (!Array.isArray(value) || value.length > (c.maxItems ?? 100) || value.length < (c.minItems ?? 0)) return ['Enter a supported number of rows.'];
      if (field.collection?.kind === 'scalar' && value.some(v => typeof v !== 'string' || v.length > 2000)) return ['Enter text rows only.'];
      if (field.collection?.kind === 'object' && value.some(v => !v || typeof v !== 'object' || Array.isArray(v) || Object.getPrototypeOf(v) !== Object.prototype)) return ['Enter structured rows only.'];
      return [];
    case 'group': return value && typeof value === 'object' && !Array.isArray(value) ? [] : ['Enter a supported group value.'];
    default: return ['This control is not an editable input.'];
  }
}
