import type { AgreementFormStateAdapter } from './registry.types';

const FORBIDDEN = new Set(['__proto__', 'prototype', 'constructor']);
function partsOf(path: string): string[] {
  const parts = path.split('.');
  if (!path || parts.some(part => part !== '*' && !/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(part) || FORBIDDEN.has(part))) {
    throw new Error('Invalid state path.');
  }
  if (parts.filter(part => part === '*').length > 1) throw new Error('Only one stable party row may be addressed per field path.');
  return parts;
}
function findRow(rows: unknown, instanceId: string | undefined): { rows: unknown[]; index: number } {
  if (!instanceId || !Array.isArray(rows)) throw new Error('A stable party row ID is required.');
  const matches = rows.map((row, index) => ({ row, index })).filter(({ row }) => row && typeof row === 'object'
    && (row as Record<string, unknown>).id === instanceId);
  if (matches.length !== 1) throw new Error('The stable party row ID is missing or ambiguous.');
  return { rows, index: matches[0].index };
}
function readAt(value: unknown, parts: string[], instanceId?: string): unknown {
  let current = value;
  for (const part of parts) {
    if (part === '*') {
      const { rows, index } = findRow(current, instanceId);
      current = rows[index];
    } else {
      if (!current || typeof current !== 'object') return undefined;
      current = (current as Record<string, unknown>)[part];
    }
  }
  return current;
}
function writeAt(value: unknown, parts: string[], nextValue: unknown, instanceId?: string): unknown {
  if (!parts.length) return nextValue;
  const [part, ...rest] = parts;
  if (part === '*') {
    const { rows, index } = findRow(value, instanceId);
    const updated = rows.slice();
    updated[index] = writeAt(updated[index], rest, nextValue, instanceId);
    return updated;
  }
  const record = value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
  return { ...record, [part]: writeAt(record[part], rest, nextValue, instanceId) };
}

/** Generic immutable JSON state adapter. It never selects rows by array index. */
export const jsonAgreementFormStateAdapter: AgreementFormStateAdapter<unknown> = {
  id: 'json-stable-row-id',
  version: 1,
  read(state, path, instanceId) { return readAt(state, partsOf(path), instanceId); },
  write(state, path, value, instanceId) { return writeAt(state, partsOf(path), value, instanceId); },
};
