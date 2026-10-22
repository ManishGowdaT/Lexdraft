import { AppError } from '../middlewares/errorHandler';
import { legacyIntakeError } from '../../../shared/legacyIntakeValidation';

export type ClientIntakeField = {
  id: string;
  label: string;
  type: string;
  required: boolean;
  options: string[];
  sourceKey?: string;
  origin?: 'template_variable' | 'intake_only';
};

/**
 * Validate a Client's submitted answers against the approved intake snapshot.
 * Initial requests intentionally require only contact details; legal intake
 * fields become mandatory only when the Partner asks the Client to complete
 * the missing information.
 */
export function validateClientRequestAnswers(
  definitions: ClientIntakeField[],
  inputAnswers: Record<string, unknown>,
  requireRequiredFields = true,
) {
  const allowed = new Set(definitions.map(field => field.id));
  if (Object.keys(inputAnswers).some(key => !allowed.has(key))) {
    throw new AppError('The request contains an unknown intake field.', 422);
  }

  const sanitized: Record<string, unknown> = {};
  for (const field of definitions) {
    const value = inputAnswers[field.id];
    if (requireRequiredFields && field.required && (value === undefined || value === null || value === '')) {
      throw new AppError(`${field.label} is required.`, 422);
    }
    if (value === undefined) continue;
    const formatError = legacyIntakeError({ ...field, required: requireRequiredFields && field.required }, value);
    if (formatError) throw new AppError(`${field.label}: ${formatError}`, 422);

    if (['text', 'multiline', 'textarea', 'address', 'email', 'phone', 'date', 'currency'].includes(field.type)) {
      if (typeof value !== 'string' || value.length > 2000) throw new AppError(`Invalid value for ${field.label}.`, 422);
      if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new AppError(`Invalid email for ${field.label}.`, 422);
      if (field.type === 'phone' && !/^\+?[0-9\s().-]{7,24}$/.test(value)) throw new AppError(`Invalid phone for ${field.label}.`, 422);
      // Calendar/date and numeric formats are checked by the shared frontend/server rule above.
    } else if (field.type === 'number') {
      const number = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
      if (!Number.isFinite(number)) throw new AppError(`Invalid number for ${field.label}.`, 422);
      sanitized[field.id] = number;
      continue;
    } else if (field.type === 'boolean') {
      if (typeof value !== 'boolean') throw new AppError(`Invalid value for ${field.label}.`, 422);
    } else if (field.type === 'select') {
      if (typeof value !== 'string' || !field.options.includes(value)) throw new AppError(`Invalid value for ${field.label}.`, 422);
    } else if (field.type === 'multiselect') {
      if (!Array.isArray(value) || value.length > 30 || value.some((item: unknown) => typeof item !== 'string' || !field.options.includes(item))) {
        throw new AppError(`Invalid value for ${field.label}.`, 422);
      }
    } else {
      throw new AppError(`Unsupported intake field type for ${field.label}.`, 422);
    }
    sanitized[field.id] = value;
  }
  return sanitized;
}
