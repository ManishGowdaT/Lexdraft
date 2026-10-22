import { validCalendarDate, validateSemanticInput } from './inputValidation';
export function legacyIntakeError(field: { type: string; required: boolean }, value: unknown): string | undefined {
  if (value === undefined || value === null || typeof value === 'string' && !value.trim()) return field.required ? 'This field is required.' : undefined;
  if (field.type === 'date' && !validCalendarDate(value)) return 'Enter a valid calendar date.';
  if (field.type === 'phone') return validateSemanticInput('phone', typeof value === 'string' ? value.replace(/\./g, '') : value);
  if (field.type === 'email') return validateSemanticInput('email', value);
  if (field.type === 'currency') return validateSemanticInput('amount', value);
  if (field.type === 'number' && (!/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(String(value).trim()) || !Number.isFinite(Number(value)))) return 'Enter a valid number using digits only.';
}
