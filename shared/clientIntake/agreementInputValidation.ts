import data from './builtin.generated.json';
import type { AgreementKey, BuiltinDefinition, IntakeField } from './types';
import { matchesCondition, readPath } from './conditions';
import { inputRuleFor } from './inputPolicy';
import { validateSemanticInput, validCalendarDate } from '../inputValidation';

export interface AgreementInputIssue { path: string; sourceId: string; aliases: string[]; section: string; message: string }
/** Additional format checks only: required, legal and cross-field rules stay with each wizard. */
export function validateAgreementInputs(agreement: AgreementKey, state: unknown): AgreementInputIssue[] {
  const definition = (data as unknown as BuiltinDefinition[]).find(d => d.agreement === agreement);
  const issues: AgreementInputIssue[] = [];
  if (!definition) return issues;
  const concrete = (path: string, indices: number[]) => { let i = 0; return path.split('.').map(p => p === '*' ? String(indices[i++]) : p).join('.'); };
  const visit = (fields: IntakeField[], indices: number[] = [], row = state) => {
    for (const field of fields) {
      if (field.condition && !matchesCondition(field.condition, state, row)) continue;
      const path = concrete(field.mapping.statePath, indices);
      let value = readPath(state, path);
      const aliases = [...(indices.at(-1) === 0 ? field.mapping.firstRowAliases ?? [] : []), ...(field.mapping.rowAliases ?? []).filter(a => a.index === indices.at(-1)).map(a => a.path)];
      if (value === undefined) for (const alias of aliases) { value = readPath(state, alias); if (value !== undefined) break; }
      if (field.control === 'group') { visit(field.children, indices, row); continue; }
      if (field.control === 'repeater') {
        if (field.collection?.kind !== 'scalar' && Array.isArray(value)) value.forEach((r, i) => visit(field.children, [...indices, i], r));
        else if (field.collection?.kind !== 'scalar') {
          const legacyIndices = new Set<number>();
          field.children.forEach(child => {
            if (child.mapping.firstRowAliases?.some(alias => readPath(state, alias) !== undefined)) legacyIndices.add(0);
            child.mapping.rowAliases?.forEach(alias => { if (readPath(state, alias.path) !== undefined) legacyIndices.add(alias.index); });
          });
          [...legacyIndices].sort((a, b) => a - b).forEach(index => visit(field.children, [...indices, index], state));
        }
        continue;
      }
      if (value === undefined || value === null || String(value).trim() === '' || field.control === 'readonly' || field.mapping.transform === 'mortgageDate') continue;
      let message = validateSemanticInput(inputRuleFor(field), value);
      if (!message && field.control === 'date' && !validCalendarDate(value)) message = 'Enter a valid calendar date.';
      if (!message && ['number', 'currency'].includes(field.control)) {
        const text = String(value).trim(), number = Number(text), c = field.constraints;
        if (!/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(text) || !Number.isFinite(number)) message = 'Enter a valid number using digits only.';
        else if (c.integer && !Number.isSafeInteger(number)) message = 'Enter a whole number.';
        else if (c.min !== undefined && number < c.min) message = `Enter a value of ${c.min} or greater.`;
        else if (c.max !== undefined && number > c.max) message = `Enter a value of ${c.max} or less.`;
      }
      if (message) issues.push({ path, sourceId: field.sourceId, aliases, section: field.section, message: `${field.label}: ${message}` });
    }
  };
  visit(definition.fields);
  if (agreement === 'house-rental') {
    const object = state as Record<string, unknown>;
    for (const key of ['landlords'] as const) {
      if (object?.landlordType !== 'individual') continue; // Company/unspecified identities may have digits and punctuation.
      const rows = object?.[key];
      if (Array.isArray(rows)) rows.forEach((name, index) => {
        const message = validateSemanticInput('person', name);
        if (message) issues.push({ path: `${key}.${index}`, sourceId: key, aliases: [], section: 'Landlord Details', message: `Landlord ${index + 1}: ${message}` });
      });
    }
    if (object?.guarantorRequired === 'yes' && object.guarantorType === 'individual') {
      const message = validateSemanticInput('person', object.guarantorName);
      if (message) issues.push({ path: 'guarantorName', sourceId: 'guarantorName', aliases: [], section: 'Tenant Details', message: `Guarantor: ${message}` });
    }
  }
  return issues;
}

/** Existing API variable contracts only. No inspection or modification of legal HTML. */
export function agreementStateFromVariables(variables: Record<string, unknown>): Record<string, unknown> {
  const state: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(variables)) {
    if (key.startsWith('__')) continue;
    if (typeof value !== 'string') { state[key] = value; continue; }
    if (['_state', 'State'].some(suffix => key.endsWith(suffix))) {
      try {
        const parsed = JSON.parse(value);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) for (const [name, input] of Object.entries(parsed)) {
          if (!['__proto__', 'prototype', 'constructor'].includes(name)) state[name] = input;
        }
      } catch { /* Existing schema/canonical checks handle malformed source. */ }
    } else {
      try { state[key] = /^[\[{]/.test(value) ? JSON.parse(value) : value; } catch { state[key] = value; }
    }
  }
  return state;
}
