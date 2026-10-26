/**
 * Small Zod 3-to-4 compatibility helpers for existing validation messages.
 * Keep the established missing-value and invalid-type wording during the
 * security upgrade without using Zod's vulnerable v3 compatibility export.
 */
type IssueInput = { input?: unknown; code?: string };

function receivedType(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (value instanceof Date) return 'date';
  return typeof value;
}

export function requiredTypeError(expected: string, message: string) {
  return {
    error: (issue: IssueInput) => {
      if (issue.input === undefined) return message;
      if (issue.code === 'invalid_type') {
        return `Expected ${expected}, received ${receivedType(issue.input)}`;
      }
      return undefined;
    },
  };
}

export function enumError(
  values: readonly string[],
  options: {
    required?: string;
    invalidType?: string;
    invalidValue?: string;
  } = {},
) {
  const expected = values.map((value) => `'${value}'`).join(' | ');
  return (issue: IssueInput) => {
    if (issue.input === undefined && options.required) return options.required;
    if (typeof issue.input !== 'string') {
      return options.invalidType ?? `Expected ${expected}, received ${receivedType(issue.input)}`;
    }
    if (options.invalidValue) return options.invalidValue;
    return `Invalid enum value. Expected ${expected}, received '${issue.input}'`;
  };
}
