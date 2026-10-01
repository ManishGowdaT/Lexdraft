import { describe, expect, it } from 'vitest';
import { compileMortgageDeed } from '../../src/utils/MortgageDeedCompiler';
import { DEFAULT_MORTGAGE_STATE, MORTGAGE_CANONICAL_FIELD_IDS, type MortgageWizardState } from '../../src/types/mortgageDeedWizardTypes';

function populatedState(): MortgageWizardState {
  return {
    ...DEFAULT_MORTGAGE_STATE,
    execution: { day: '15', month: 'September', year: '2026' },
    mortgagor: { title: 'Sri.', fullName: 'Fictional Owner', relationType: 'S/o.', relationName: 'Fictional Parent', occupation: 'Consultant', ageYears: 45, address: 'Example Road, Example City' },
    mortgagee: { title: 'Smt.', fullName: 'Fictional Lender', relationType: 'W/o.', relationName: 'Fictional Parent Two', occupation: 'Teacher', ageYears: 42, address: 'Sample Avenue, Sample Town' },
    property: { number: '42/7', name: 'Sample House', location: 'Example Layout', acquisitionMode: 'registered sale deed', measurement: '1200 square feet', boundaryEast: 'Road', boundaryWest: 'Park', boundarySouth: 'Site 8', boundaryNorth: 'Site 6', marketValueNumeric: 7800000, marketValueWords: 'Seventy Eight Lakh' },
    loan: { purpose: 'home repairs', amountNumeric: 2500000, amountWords: 'Twenty Five Lakh' },
    repayment: { dueDate: '2027-09-15', installmentDay: '15th' },
    interest: { rate: '12%', day: '15th', month: 'October' },
    insurance: { coverAmount: 3000000 },
    witnesses: { witness1Name: 'Fictional Witness One', witness2Name: 'Fictional Witness Two' },
  };
}

describe('Mortgage Deed HTML compiler', () => {
  it('compiles the fixed source clauses in order and injects canonical values', () => {
    const html = compileMortgageDeed(populatedState());
    expect(html).toContain('data-mortgage-deed-template="simple-mortgage-deed"');
    expect(html).toContain('SIMPLE MORTGAGE-DEED');
    expect(html.indexOf('NOW THIS DEED WITNESSETH')).toBeLessThan(html.indexOf('And this deed further witnesseth'));
    expect(html.indexOf('SCHEDULE</p>')).toBeLessThan(html.indexOf('IN WITNESS WHEREOF'));
    expect(html).toContain('Fictional Owner');
    expect(html).toContain('Fictional Lender');
    expect(html).toContain('Example Layout');
    expect(html).toContain('Twenty Five Lakh');
    expect(html).toContain('Seventy Eight Lakh');
    expect(html.match(/data-field="property\.number"/g)).toHaveLength(2);
    expect(html.match(/data-field="loan\.amount_numeric"/g)?.length).toBeGreaterThanOrEqual(4);
    expect(html).toContain('premium n the insurance policy');
    expect(html).toContain('theMortgagee will be entitled');
  });

  it('renders execution and repayment dates in long ordinal form while keeping canonical field markers', () => {
    const state = populatedState();
    state.execution = { day: '25', month: 'September', year: '2026' };
    state.repayment.dueDate = '2026-09-25';
    const html = compileMortgageDeed(state);
    expect(html).toContain('data-field="execution.day">25th</span> day of');
    expect(html).toContain('data-field="execution.month">September</span>,');
    expect(html).toContain('data-field="execution.year">2026</span> by');
    expect(html).toContain('data-field="repayment.due_date">25th day of September, 2026</span>');
  });

  it('represents all 37 canonical fields in the compiled document', () => {
    const html = compileMortgageDeed(populatedState());
    for (const id of MORTGAGE_CANONICAL_FIELD_IDS) {
      expect(html, `missing canonical field ${id}`).toContain(`data-field="${id}"`);
    }
  });

  it('uses editable witness names and keeps each Schedule boundary on one aligned row', () => {
    const html = compileMortgageDeed(populatedState());
    expect(html).toContain('WITNESSES:');
    expect(html).toContain('1. <span class="draft-var" data-field="witnesses.witness1_name">Fictional Witness One</span>');
    expect(html).toContain('2. <span class="draft-var" data-field="witnesses.witness2_name">Fictional Witness Two</span>');
    expect(html).not.toContain('1.MORTGAGOR');
    expect(html).not.toContain('2.MORTGAGEE');
    expect(html).toContain('<div class="boundary-row"><span class="boundary-label">On the East</span><span class="boundary-colon">:</span>');
    expect(html.match(/class="boundary-row"/g)).toHaveLength(4);
  });

  it('escapes user supplied HTML and keeps boundary order grouped', () => {
    const state = populatedState();
    state.mortgagor.fullName = '<script>alert("x")</script> & \'test\'';
    state.property.boundaryEast = '<img src=x onerror=alert(1)>';
    const html = compileMortgageDeed(state);
    expect(html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;test&#39;');
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    const block = html.match(/<div class="boundary-block"[\s\S]*?<p>Market value/)?.[0] ?? '';
    expect(block.indexOf('On the East')).toBeLessThan(block.indexOf('On the West'));
    expect(block.indexOf('On the West')).toBeLessThan(block.indexOf('On the South'));
    expect(block.indexOf('On the South')).toBeLessThan(block.indexOf('On the North'));
  });

  it('renders empty placeholders without sample/debug values and is deterministic', () => {
    const empty = compileMortgageDeed(DEFAULT_MORTGAGE_STATE);
    expect(empty).toContain('class="draft-var field-empty"');
    expect(empty).not.toMatch(/undefined|null|NaN|INPUT\s+\d+\.\d+/);
    expect(empty).toContain('data-field="witnesses.witness1_name"');
    expect(empty).toContain('data-field="witnesses.witness2_name"');
    expect(compileMortgageDeed(DEFAULT_MORTGAGE_STATE)).toBe(empty);
  });

  it('wraps long user values and does not mutate state', () => {
    const state = populatedState();
    state.mortgagor.fullName = 'Fictional '.repeat(35);
    state.property.boundaryEast = 'Boundary '.repeat(50);
    const before = structuredClone(state);
    const html = compileMortgageDeed(state);
    expect(html).toContain('overflow-wrap:anywhere');
    expect(html).toContain(`data-field="mortgagor.full_name">${'Fictional '.repeat(35).trim()}`);
    expect(state).toEqual(before);
  });
});
