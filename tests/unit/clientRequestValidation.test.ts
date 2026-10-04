import { describe, expect, it } from 'vitest';
import { validateClientRequestAnswers } from '../../server/src/services/client-request-validation';

const fields = [{ id: 'name', label: 'name', type: 'text', required: true, options: [] }];

describe('authenticated Client request intake validation', () => {
  it('allows initial document requests to contain only the authenticated account contact details', () => {
    expect(validateClientRequestAnswers(fields, {}, false)).toEqual({});
  });

  it('still requires the field when a Partner has requested missing information', () => {
    expect(() => validateClientRequestAnswers(fields, {})).toThrow('name is required.');
  });

  it('validates submitted values even when required fields are deferred', () => {
    expect(() => validateClientRequestAnswers(fields, { name: 42 }, false)).toThrow('Invalid value for name.');
    expect(() => validateClientRequestAnswers(fields, { unrelated: 'value' }, false)).toThrow('unknown intake field');
  });
});
