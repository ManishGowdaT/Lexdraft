import { describe, expect, it } from 'vitest';
import {
  MORTGAGE_DEED_TEMPLATE_ID,
  MORTGAGE_WIZARD_SECTIONS,
  validateMortgageSection,
  validateMortgageWizardState,
} from '../../src/config/agreements/mortgageDeedConfig';
import {
  DEFAULT_MORTGAGE_STATE,
  MORTGAGE_CANONICAL_FIELD_IDS,
  MORTGAGE_FIELD_STATE_PATHS,
  type MortgageWizardState,
} from '../../src/types/mortgageDeedWizardTypes';
import { compileMortgageDeed } from '../../src/utils/MortgageDeedCompiler';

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

const expectedSourceTypes: Record<(typeof expectedFieldIds)[number], string> = {
  'execution.day': 'text', 'execution.month': 'text', 'execution.year': 'text',
  'mortgagor.full_name': 'text', 'mortgagor.title': 'select', 'mortgagor.relation_type': 'select',
  'mortgagor.relation_name': 'text', 'mortgagor.occupation': 'text', 'mortgagor.age_years': 'number', 'mortgagor.address': 'multiline',
  'mortgagee.title': 'select', 'mortgagee.full_name': 'text', 'mortgagee.relation_type': 'select',
  'mortgagee.relation_name': 'text', 'mortgagee.occupation': 'text', 'mortgagee.age_years': 'number', 'mortgagee.address': 'multiline',
  'property.number': 'text', 'property.name': 'text', 'property.location': 'text', 'property.acquisition_mode': 'text',
  'loan.purpose': 'text', 'loan.amount_numeric': 'currency', 'loan.amount_words': 'text', 'repayment.due_date': 'date',
  'interest.rate': 'text', 'interest.day': 'text', 'interest.month': 'text', 'repayment.installment_day': 'text',
  'insurance.cover_amount': 'currency', 'property.measurement': 'text', 'property.boundary_east': 'text',
  'property.boundary_west': 'text', 'property.boundary_south': 'text', 'property.boundary_north': 'text',
  'property.market_value_numeric': 'currency', 'property.market_value_words': 'text',
};

function completeState(): MortgageWizardState {
  return {
    execution: { day: '15', month: 'September', year: '2026' },
    mortgagor: {
      title: 'Sri.', fullName: 'Example Person One', relationType: 'S/o.', relationName: 'Example Parent One',
      occupation: 'Consultant', ageYears: 45, address: 'Example Street, Example City',
    },
    mortgagee: {
      title: 'Smt.', fullName: 'Example Person Two', relationType: 'W/o.', relationName: 'Example Parent Two',
      occupation: 'Accountant', ageYears: 42, address: 'Second Example Street, Example City',
    },
    property: {
      number: '12A', name: 'Example House', location: 'Example Layout', acquisitionMode: 'purchase',
      measurement: '30 x 40 feet', boundaryEast: 'Example Road', boundaryWest: 'Example Site',
      boundarySouth: 'Example Lane', boundaryNorth: 'Example Park', marketValueNumeric: 2500000,
      marketValueWords: 'Twenty five lakh rupees',
    },
    loan: { purpose: 'Property repairs', amountNumeric: 1000000, amountWords: 'Ten lakh rupees' },
    repayment: { dueDate: '2027-09-15', installmentDay: '15th' },
    interest: { rate: '12.5%', day: '15th', month: 'October' },
    insurance: { coverAmount: 1000000 },
    witnesses: { witness1Name: 'Fictional Witness One', witness2Name: 'Fictional Witness Two' },
  };
}

describe('Mortgage Deed wizard configuration', () => {
  it('exports the stable registration ID used by navigation entry points', () => {
    expect(MORTGAGE_DEED_TEMPLATE_ID).toBe('tpl_simple_mortgage_deed');
  });

  it('adds interactive preview scroll targeting and saves target or manual position for reloads', () => {
    const preview = compileMortgageDeed(DEFAULT_MORTGAGE_STATE, { interactive: true });
    const exported = compileMortgageDeed(DEFAULT_MORTGAGE_STATE);
    expect(preview).toContain("data.type==='lexdraft-scroll-to'");
    expect(preview).toContain("item.getAttribute('data-field')===data.fieldKey");
    expect(preview).toContain('lexdraft_mortgage_deed_active_target');
    expect(preview).toContain('sessionStorage.removeItem(ACTIVE_KEY)');
    expect(preview).toContain('var programmatic=false');
    expect(preview).toContain('.field-active{background:');
    expect(exported).not.toContain('lexdraft-scroll-to');
  });

  it('defines the six data sections and final informational review section in order', () => {
    expect(MORTGAGE_WIZARD_SECTIONS.map(section => section.label)).toEqual([
      'Execution Details', 'Mortgagor Details', 'Mortgagee Details', 'Property & Ownership',
      'Loan & Repayment', 'Property Schedule', 'Witnesses', 'Review / Preview',
    ]);
    expect(MORTGAGE_WIZARD_SECTIONS.at(-1)).toMatchObject({ informational: true, questions: [] });
  });

  it('contains each of the 37 source fields once, plus two app-only witness fields and stamp-space option', () => {
    const questions = MORTGAGE_WIZARD_SECTIONS.flatMap(section => section.questions);
    const ids = questions.map(item => item.id);
    expect(ids).toHaveLength(38);
    expect(ids.filter(id => expectedFieldIds.includes(id as (typeof expectedFieldIds)[number])).sort()).toEqual(expectedFieldIds.filter(id => !['execution.month', 'execution.year'].includes(id)).sort());
    expect([...MORTGAGE_CANONICAL_FIELD_IDS].sort()).toEqual([...expectedFieldIds].sort());
    expect(ids.filter(id => id.startsWith('witnesses.'))).toEqual(['witnesses.witness1_name', 'witnesses.witness2_name', 'witnesses.stamp_paper_space']);
    expect(new Set(ids).size).toBe(38);
    expect(questions.find(item => item.id === 'execution.day')).toMatchObject({ label: 'Execution date', controlType: 'date' });
    for (const item of questions) {
      if (item.id.startsWith('witnesses.')) {
        expect(item.statePath).toBe(item.id === 'witnesses.witness1_name' ? 'witnesses.witness1Name' : item.id === 'witnesses.witness2_name' ? 'witnesses.witness2Name' : 'witnesses.stampPaperSpace');
        expect(item.sourceType).toBe('text');
      } else {
        expect(item.statePath).toBe(MORTGAGE_FIELD_STATE_PATHS[item.id as keyof typeof MORTGAGE_FIELD_STATE_PATHS]);
        expect(item.sourceType).toBe(expectedSourceTypes[item.id as keyof typeof expectedSourceTypes]);
      }
      expect(item.required).toBe(item.id === 'witnesses.stamp_paper_space' ? false : true);
    }
  });

  it('keeps four boundaries independent and adds two witness controls plus stamp-space option', () => {
    const questions = MORTGAGE_WIZARD_SECTIONS.flatMap(section => section.questions);
    const scheduleIds = MORTGAGE_WIZARD_SECTIONS.find(section => section.id === 'propertySchedule')?.questions.map(item => item.id);
    expect(scheduleIds).toEqual([
      'property.measurement', 'property.boundary_east', 'property.boundary_west', 'property.boundary_south',
      'property.boundary_north', 'property.market_value_numeric', 'property.market_value_words',
    ]);
    expect(questions.filter(item => item.id.startsWith('witnesses.')).map(item => item.label)).toEqual(['Witness 1 name', 'Witness 2 name', 'Is there stamp paper space needed for execution?']);
    expect(questions.filter(item => item.id === 'mortgagee.relation_type')).toHaveLength(1);
    expect(questions.find(item => item.id === 'mortgagor.title')?.options?.map(option => option.value)).toEqual(['Sri.', 'Smt.', 'Mr.', 'Mrs.', 'Ms.']);
    expect(questions.find(item => item.id === 'mortgagee.relation_type')?.options?.map(option => option.value)).toEqual(['S/o.', 'W/o.', 'D/o.', 'C/o.']);
  });

  it('accepts a complete state without changing it', () => {
    const state = completeState();
    const before = structuredClone(state);
    expect(validateMortgageWizardState(state)).toEqual([]);
    expect(state).toEqual(before);
  });

  it('reports all missing canonical fields and no extra date errors for blank dates', () => {
    expect(validateMortgageWizardState(DEFAULT_MORTGAGE_STATE)).toHaveLength(39);
    expect(validateMortgageSection(DEFAULT_MORTGAGE_STATE, 'execution').map(item => item.field)).toEqual(['execution.day']);
    expect(validateMortgageSection(DEFAULT_MORTGAGE_STATE, 'review')).toEqual([]);
    expect(validateMortgageSection(DEFAULT_MORTGAGE_STATE, 'witnesses').map(item => item.field)).toEqual(['witnesses.witness1_name', 'witnesses.witness2_name']);
  });

  it('validates execution and repayment dates, including calendar validity', () => {
    const state = completeState();
    state.execution = { day: '30', month: 'Feb', year: '2025' };
    state.repayment.dueDate = '2027-02-29';
    const issues = validateMortgageWizardState(state);
    expect(issues).toContainEqual(expect.objectContaining({ field: 'execution.day', code: 'invalid_execution_date' }));
    expect(issues).toContainEqual(expect.objectContaining({ field: 'repayment.due_date', code: 'invalid_date' }));

    state.execution = { day: '29', month: '2', year: '2024' };
    state.repayment.dueDate = '2028-02-29';
    expect(validateMortgageWizardState(state)).toEqual([]);

    state.execution.year = '0000';
    expect(validateMortgageWizardState(state)).toContainEqual(
      expect.objectContaining({ field: 'execution.year', code: 'invalid_execution_year' }),
    );
  });

  it('rejects invalid ages, monetary values, and interest rates', () => {
    const state = completeState();
    state.mortgagor.ageYears = 42.5;
    state.mortgagee.ageYears = 0;
    state.loan.amountNumeric = 0;
    state.insurance.coverAmount = -1;
    state.property.marketValueNumeric = Number.POSITIVE_INFINITY;
    state.interest.rate = 'not numeric';
    const issues = validateMortgageWizardState(state);
    expect(issues.filter(item => item.code === 'invalid_age')).toHaveLength(2);
    expect(issues.filter(item => item.code === 'invalid_amount')).toHaveLength(3);
    expect(issues).toContainEqual(expect.objectContaining({ field: 'interest.rate', code: 'invalid_interest_rate' }));
  });

  it('keeps the principal and market-value word inputs canonical and separate', () => {
    const state = completeState();
    state.loan.amountNumeric = 7654321;
    state.loan.amountWords = '';
    state.property.marketValueNumeric = 8765432;
    state.property.marketValueWords = '';
    const issues = validateMortgageWizardState(state);
    expect(issues.filter(item => item.code === 'required').map(item => item.field)).toEqual([
      'loan.amount_words', 'property.market_value_words',
    ]);
  });

  it('attributes section validation issues to the selected section only', () => {
    const state = completeState();
    state.property.boundaryEast = '';
    state.loan.amountNumeric = -100;
    expect(validateMortgageSection(state, 'propertySchedule')).toContainEqual(
      expect.objectContaining({ field: 'property.boundary_east', code: 'required' }),
    );
    expect(validateMortgageSection(state, 'propertySchedule').some(item => item.field === 'loan.amount_numeric')).toBe(false);
    expect(validateMortgageSection(state, 'loanRepayment')).toContainEqual(
      expect.objectContaining({ field: 'loan.amount_numeric', code: 'invalid_amount' }),
    );
  });
});
