import { pathParts, readPath } from './conditions';
import { canonicalJson } from './discovery';
import { encodeMappedInput, readMappedInput } from './mapping';
import { selectedIntakeFields, validateIntakeAnswers, type IntakeAnswers, type SelectedIntakeField } from './submission';
import type { IntakeDiscovery, IntakeSelection } from './types';
import { amountToWords } from '../amountToWords';

export interface PrefillSource {
  taskId: string; submissionId: string; revision: number; sourceHash: string; mappingVersion: string;
  answers: IntakeAnswers; selection: IntakeSelection; discovery: IntakeDiscovery;
}
export interface PrefillChange {
  id: string; fieldId: string; label: string; path: string; value: unknown;
  writes: { path: string; value: unknown }[]; current: unknown; conflict: boolean; unchanged: boolean;
}
const empty = (v: unknown): boolean => v === undefined || v === null || typeof v === 'string' && !v.trim() || Array.isArray(v) && v.length === 0
  || !!v && typeof v === 'object' && !Array.isArray(v) && Object.entries(v).every(([k, x]) => k === 'id' || empty(x));
const same = (a: unknown, b: unknown) => a === undefined || b === undefined ? a === b : canonicalJson(a) === canonicalJson(b);
function concrete(path: string, indices: number[]): string {
  let i = 0; return pathParts(path, true).map(p => p === '*' ? String(indices[i++]) : p).join('.');
}
function aliases(f: SelectedIntakeField, indices: number[]): string[] {
  const index = indices.at(-1);
  return [...(index === 0 ? f.mapping.firstRowAliases ?? [] : []), ...(f.mapping.rowAliases ?? []).filter(a => a.index === index).map(a => a.path)];
}
/** Proposals carry only trusted field paths. No answer key is ever used as a state path. */
export function buildPrefillChanges(source: PrefillSource, state: unknown): PrefillChange[] {
  if (source.sourceHash !== source.discovery.sourceHash || source.mappingVersion !== source.discovery.adapterVersion) throw new Error('Intake mapping version mismatch.');
  // Previously accepted submissions remain usable; new/corrected submissions are validated on write.
  const answers = validateIntakeAnswers(source.discovery, source.selection, source.answers, true, false);
  const changes: PrefillChange[] = [];
  const visit = (schema: SelectedIntakeField[], values: IntakeAnswers, indices: number[] = [], prefix = '') => {
    for (const f of schema) {
      const input = values[f.id];
      if (input === undefined || input === null || input === '') continue;
      if (f.control === 'group') { visit(f.children, input as IntakeAnswers, indices, `${prefix}${f.label} / `); continue; }
      if (f.control === 'repeater' && f.collection?.kind !== 'scalar') {
        // Preserve existing row ordering and extra lawyer rows. Never replace an object collection wholesale.
        (input as IntakeAnswers[]).forEach((row, i) => visit(f.children, row, [...indices, i], `${prefix}${f.label} ${i + 1} / `)); continue;
      }
      const path = concrete(f.mapping.statePath, indices);
      const value = encodeMappedInput(f, input);
      const writes = [path, ...aliases(f, indices)].map(p => ({ path: p, value }));
      // Reuse the same deterministic derived-word rules as the current inputs,
      // and include these writes in conflict review rather than overwriting them invisibly.
      const wordTargets: Record<string, Record<string, string>> = {
        sale: { totalSaleConsideration: 'totalSaleConsiderationInWords', advanceReceivedToDate: 'advanceReceivedInWords' },
        mortgage: { 'loan.amountNumeric': 'loan.amountWords', 'property.marketValueNumeric': 'property.marketValueWords' },
        lease: { 'financials.totalLeaseAmount': 'financials.totalLeaseAmountWords' },
      };
      const wordPath = wordTargets[source.discovery.agreement]?.[path];
      if (wordPath && (typeof input === 'number' || typeof input === 'string')) {
        writes.push({ path: wordPath, value: amountToWords(input) });
        if (source.discovery.agreement === 'sale') for (const language of ['en', 'kn'] as const) writes.push({ path: `${wordPath}ByLanguage.${language}`, value: amountToWords(input, language) });
      }
      if (source.discovery.agreement === 'sale' && ['totalSaleConsiderationInWords', 'advanceReceivedInWords'].includes(path)) writes.push({ path: `${path}ByLanguage.en`, value });
      if (source.discovery.agreement === 'trust' && indices.length === 1) {
        const target = path.startsWith('trustees.') ? 'trusteeSignatures' : path.startsWith('witnessEntries.') ? 'witnesses' : null;
        if (target) writes.push({ path: `${target}.${indices[0]}.name`, value }, { path: `${target}.${indices[0]}.slot`, value: indices[0] + 1 });
      }
      const current = indices.length <= 1 ? readMappedInput(f, state, indices[0]) : readPath(state, path);
      const unchanged = writes.every(w => same(readPath(state, w.path), w.value));
      const conflict = writes.some(w => !empty(readPath(state, w.path)) && !same(readPath(state, w.path), w.value));
      changes.push({ id: `${f.id}@${indices.join('.')}`, fieldId: f.id, label: prefix + f.label, path, value: input, writes, current, conflict, unchanged });
    }
  };
  visit(selectedIntakeFields(source.discovery, source.selection), answers);
  return changes;
}

function set(root: any, path: string, value: unknown, defaults: unknown): void {
  const parts = pathParts(path); let current = root;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i]; const next = parts[i + 1];
    if (Array.isArray(current) && /^\d+$/.test(p)) {
      const seedPath = parts.slice(0, i + 1).map(segment => /^\d+$/.test(segment) ? '0' : segment).join('.');
      const seed = readPath(defaults, seedPath);
      for (let row = 0; row <= Number(p); row++) if (!Object.hasOwn(current, row)) {
        current[row] = seed && typeof seed === 'object' ? structuredClone(seed) : {};
        current[row].id = `intake-row-${parts.slice(0, i).join('-')}-${row}`;
      }
    }
    if (current[p] === undefined || current[p] === null) {
      const seedPath = parts.slice(0, i + 1).map(segment => /^\d+$/.test(segment) ? '0' : segment).join('.');
      const seed = readPath(defaults, seedPath);
      current[p] = seed && typeof seed === 'object' ? structuredClone(seed) : /^\d+$/.test(next) ? [] : {};
      if (current[p] && !Array.isArray(current[p]) && typeof current[p] === 'object' && /^\d+$/.test(p)) current[p].id = `intake-row-${parts.slice(0, i + 1).join('-')}`;
    }
    if (typeof current[p] !== 'object') throw new Error('The current wizard state is incompatible with this mapping.');
    current = current[p];
  }
  current[parts.at(-1)!] = structuredClone(value);
}
/** Pure copy-on-apply; re-check proposals against the latest state to protect edits made after preview. */
export function applyPrefill(source: PrefillSource, state: unknown, defaults: unknown, selected: string[], confirmed: boolean) {
  const proposals = buildPrefillChanges(source, state);
  if (new Set(selected).size !== selected.length || selected.some(id => !proposals.some(p => p.id === id))) throw new Error('Invalid prefill selection.');
  const chosen = proposals.filter(p => selected.includes(p.id) && !p.unchanged);
  if (chosen.some(p => p.conflict) && !confirmed) throw new Error('Confirm replacement of existing values before applying.');
  const result = structuredClone(state) as Record<string, unknown>;
  const planned = new Map<string, unknown>();
  for (const p of chosen) for (const w of p.writes) {
    if (planned.has(w.path) && !same(planned.get(w.path), w.value)) throw new Error('The selected client answers conflict with a derived or linked value. Select one source, apply it, then review the remaining value.');
    planned.set(w.path, w.value);
  }
  for (const p of chosen) for (const w of p.writes) set(result, w.path, w.value, defaults);
  return { state: result, fieldIds: [...new Set(chosen.map(p => p.fieldId))], paths: [...new Set(chosen.flatMap(p => p.writes.map(w => w.path)))] };
}
