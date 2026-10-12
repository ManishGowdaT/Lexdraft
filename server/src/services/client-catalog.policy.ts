export const CLIENT_INTAKE_TYPES = new Set(['text', 'date', 'number', 'currency', 'phone', 'email', 'address', 'select', 'boolean']);

/** Public catalogue documents may intentionally require only contact details.
 * Treat the nullable Prisma field as an empty intake definition for that flow. */
export function normalizeCatalogIntakeFields(value: unknown) {
  return value === null || value === undefined ? [] : value;
}

export function isSafeClientIntake(value: unknown, allowEmpty = false) {
  return Array.isArray(value)
    && value.length <= 12
    && (allowEmpty || value.length > 0)
    && value.every((field: any) => field
      && typeof field.id === 'string' && field.id.length <= 100
      && typeof field.label === 'string' && field.label.trim().length > 0 && field.label.length <= 100
      && CLIENT_INTAKE_TYPES.has(field.type)
      && typeof field.required === 'boolean'
      && (field.type !== 'select' || (Array.isArray(field.options) && field.options.length > 0 && field.options.length <= 100 && field.options.every((option: unknown) => typeof option === 'string' && option.length <= 200))));
}

export function toPublicClientCatalogItem(template: any) {
  const eligible = template.status === 'active'
    && template.clientCatalogVisibility === 'PUBLIC'
    && typeof template.clientTitle === 'string' && template.clientTitle.trim().length >= 3 && template.clientTitle.length <= 120
    && typeof template.clientDescription === 'string' && template.clientDescription.trim().length >= 10 && template.clientDescription.length <= 1000
    && typeof template.clientCategory === 'string' && template.clientCategory.trim().length >= 2 && template.clientCategory.length <= 80;
  if (!eligible) return null;
  return {
    id: template.id,
    catalogTemplateId: template.id,
    title: template.clientTitle,
    description: template.clientDescription,
    category: template.clientCategory,
    intakeVersion: template.clientIntakeVersion
  };
}
