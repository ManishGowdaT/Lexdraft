import type { Condition } from './types';

const forbidden = new Set(['__proto__', 'prototype', 'constructor', '__content__', 'clauseLayout']);
export function pathParts(path: string, allowWildcard = false): string[] {
  if (typeof path !== 'string' || !path || path.length > 240) throw new Error('Invalid intake path.');
  const parts = path.split('.');
  if (parts.length > 16 || parts.some(p => forbidden.has(p) || !(allowWildcard && p === '*') && !/^[A-Za-z0-9_]+$/.test(p))) {
    throw new Error('Unsafe intake path.');
  }
  return parts;
}
export function readPath(value: unknown, path: string): unknown {
  return pathParts(path).reduce<unknown>((current, part) => current !== null && typeof current === 'object'
    && Object.prototype.hasOwnProperty.call(current, part) ? (current as Record<string, unknown>)[part] : undefined, value);
}
/** Missing values never activate a branch, including notEquals. No eval or coercive equality. */
export function matchesCondition(condition: Condition, root: unknown, row: unknown = root, depth = 0): boolean {
  if (depth > 16) throw new Error('Intake condition is too deeply nested.');
  switch (condition.op) {
    case 'constant': return condition.value;
    case 'all': return condition.conditions.length <= 30 && condition.conditions.every(c => matchesCondition(c, root, row, depth + 1));
    case 'any': return condition.conditions.length <= 30 && condition.conditions.some(c => matchesCondition(c, root, row, depth + 1));
    case 'some': {
      const values = readPath(root, condition.path);
      return Array.isArray(values) && values.length <= 100 && values.some(v => matchesCondition(condition.condition, root, v, depth + 1));
    }
    case 'truthy': {
      const value = readPath(condition.scope === 'row' ? row : root, condition.path);
      return value === true; // Current truthy predicates control explicit boolean inputs.
    }
    case 'equals': case 'notEquals': {
      const value = readPath(condition.scope === 'row' ? row : root, condition.path);
      return value !== undefined && value !== null && (condition.op === 'equals' ? value === condition.value : value !== condition.value);
    }
    default: throw new Error('Unknown intake condition.');
  }
}
export function conditionPaths(c: Condition): { path: string; scope: 'root' | 'row' }[] {
  if (c.op === 'constant') return [];
  if ('conditions' in c) return c.conditions.flatMap(conditionPaths);
  if (c.op === 'some') return [{ path: c.path, scope: 'root' }];
  return [{ path: c.path, scope: c.scope }];
}
