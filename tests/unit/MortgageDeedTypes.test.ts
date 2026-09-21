import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MORTGAGE_STATE,
  MORTGAGE_CANONICAL_FIELD_IDS,
  MORTGAGE_FIELD_STATE_PATHS,
  type MortgageStatePath,
} from '../../src/types/mortgageDeedWizardTypes';

const expectedFieldIds = [
  'execution.day', 'execution.month', 'execution.year',
  'mortgagor.full_name', 'mortgagor.title', 'mortgagor.relation_type', 'mortgagor.relation_name',
  'mortgagor.occupation', 'mortgagor.age_years', 'mortgagor.address',
  'mortgagee.title', 'mortgagee.full_name', 'mortgagee.relation_type', 'mortgagee.relation_name',
  'mortgagee.occupation', 'mortgagee.age_years', 'mortgagee.address',
  'property.number', 'property.name', 'property.location', 'property.acquisition_mode',
  'loan.purpose', 'loan.amount_numeric', 'loan.amount_words', 'repayment.due_date',
  'interest.rate', 'interest.day', 'interest.month', 'repayment.installment_day',
  'insurance.cover_amount', 'property.measurement', 'property.boundary_east', 'property.boundary_west',
  'property.boundary_south', 'property.boundary_north', 'property.market_value_numeric',
  'property.market_value_words',
] as const;

function readPath(value: unknown, path: MortgageStatePath): unknown {
  return path.split('.').reduce<unknown>((current, key) => {
    if (current === null || typeof current !== 'object') return undefined;
    return (current as Record<string, unknown>)[key];
  }, value);
}

describe('Mortgage Deed canonical type contract', () => {
  it('matches all 37 canonical field IDs from the reviewed field map', () => {
    expect(MORTGAGE_CANONICAL_FIELD_IDS).toEqual(expectedFieldIds);
    expect(Object.keys(MORTGAGE_FIELD_STATE_PATHS)).toEqual(expectedFieldIds);
  });

  it('maps each canonical field to a distinct state path that exists', () => {
    const paths = Object.values(MORTGAGE_FIELD_STATE_PATHS);
    expect(new Set(paths).size).toBe(37);
    for (const path of paths) {
      expect(readPath(DEFAULT_MORTGAGE_STATE, path as MortgageStatePath)).not.toBeUndefined();
    }
  });

  it('starts every text field blank and every numeric field null', () => {
    const expected = {
      execution: { day: '', month: '', year: '' },
      mortgagor: { title: '', fullName: '', relationType: '', relationName: '', occupation: '', ageYears: null, address: '' },
      mortgagee: { title: '', fullName: '', relationType: '', relationName: '', occupation: '', ageYears: null, address: '' },
      property: {
        number: '', name: '', location: '', acquisitionMode: '', measurement: '',
        boundaryEast: '', boundaryWest: '', boundarySouth: '', boundaryNorth: '',
        marketValueNumeric: null, marketValueWords: '',
      },
      loan: { purpose: '', amountNumeric: null, amountWords: '' },
      repayment: { dueDate: '', installmentDay: '' },
      interest: { rate: '', day: '', month: '' },
      insurance: { coverAmount: null },
      witnesses: { witness1Name: '', witness2Name: '' },
    };
    expect(DEFAULT_MORTGAGE_STATE).toEqual(expected);
  });

  it('keeps witness fields app-specific and does not derive amount words from numeric values', () => {
    expect(DEFAULT_MORTGAGE_STATE.witnesses).toEqual({ witness1Name: '', witness2Name: '' });
    expect(MORTGAGE_CANONICAL_FIELD_IDS).toHaveLength(37);
    expect(DEFAULT_MORTGAGE_STATE.loan.amountNumeric).toBeNull();
    expect(DEFAULT_MORTGAGE_STATE.loan.amountWords).toBe('');
  });
});
