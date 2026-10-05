import { describe, expect, it } from 'vitest';
import { isSafeClientIntake, toPublicClientCatalogItem } from '../../server/src/services/client-catalog.policy';

const template = (overrides: Record<string, unknown> = {}) => ({
  id: 'template-id', status: 'active', clientCatalogVisibility: 'PUBLIC', clientTitle: 'Basic agreement',
  clientDescription: 'A short client facing service description.', clientCategory: 'Business', clientIntakeVersion: 2,
  clientIntakeFields: [],
  ...overrides
});

describe('approved Client catalogue projection', () => {
  it('allows an empty intake only for the name, email, and phone request flow', () => {
    expect(isSafeClientIntake([], true)).toBe(true);
    expect(isSafeClientIntake([])).toBe(false);
    expect(isSafeClientIntake([{ id: 'field', label: 'Name', type: 'text', required: true, options: [] }], true)).toBe(true);
  });
  it('returns only approved document metadata and never intake fields or internal source keys', () => {
    const item = toPublicClientCatalogItem(template());
    expect(item).toMatchObject({ id: 'template-id', catalogTemplateId: 'template-id', intakeVersion: 2 });
    expect(JSON.stringify(item)).not.toContain('sourceKey');
    expect(JSON.stringify(item)).not.toContain('company_legal_name');
    expect(JSON.stringify(item)).not.toContain('fields');
  });

  it.each([
    { status: 'inactive' },
    { clientCatalogVisibility: 'HIDDEN' },
    { clientTitle: null },
    { clientTitle: '' },
    { clientDescription: '' }
  ])('hides templates that are not safe and explicitly publishable: %o', overrides => {
    expect(toPublicClientCatalogItem(template(overrides))).toBeNull();
  });

  it('ignores stored intake configuration because the public request asks only contact details', () => {
    const item = toPublicClientCatalogItem(template({ clientIntakeFields: [{ id: 'internal', label: 'Private clause', type: 'multiselect', required: true, options: ['A'] }] }));
    expect(item).not.toBeNull();
    expect(JSON.stringify(item)).not.toContain('Private clause');
    expect(JSON.stringify(item)).not.toContain('multiselect');
  });
});
