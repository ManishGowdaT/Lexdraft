import { describe, it, expect } from 'vitest';
import {
  compileHouseAgreementWithCustomVariables,
  formatAsNumberedClause,
  renumberClauses
} from '../../src/utils/HouseAgreementCompiler';
import { DEFAULT_HOUSE_WIZARD_STATE, HouseWizardState } from '../../src/types/houseWizardTypes';
import { TemplateVariable } from '../../src/types';

describe('HouseAgreementCompiler Unit Tests', () => {
  const baseState: HouseWizardState = {
    ...DEFAULT_HOUSE_WIZARD_STATE,
    landlords: ['Rajesh Kumar'],
    tenants: ['Amit Sharma'],
    propertyAddress: 'No. 12, Indiranagar, Bangalore',
  };

  const customVariables: TemplateVariable[] = [
    {
      id: 'var_1',
      key: 'maintenanceFee',
      label: 'Monthly Maintenance Fee',
      type: 'currency',
      required: true,
      defaultValue: '2000',
      clause: '<p>The Tenant agrees to pay a monthly maintenance fee of {{maintenanceFee}} to the Association.</p>',
      insertionStrategy: 'SECTION_ANCHOR',
      insertionTarget: 'Rent'
    }
  ];

  it('should compile document and replace standard variables correctly', () => {
    const html = compileHouseAgreementWithCustomVariables(baseState, []);
    expect(html).toContain('Rajesh Kumar');
    expect(html).toContain('Amit Sharma');
    expect(html).toContain('No. 12, Indiranagar, Bangalore');
  });

  it('should process clause insertion strategies successfully', () => {
    const html = compileHouseAgreementWithCustomVariables(baseState, customVariables);
    expect(html).toContain('monthly maintenance fee of');
    expect(html).toContain('2000');
  });

  it('should format clause as a numbered block correctly', () => {
    const rawText = 'This is a custom covenant.';
    const formatted = formatAsNumberedClause(rawText);
    expect(formatted).toContain('class="clause"');
    expect(formatted).toContain('class="cbody"');
    expect(formatted).toContain(rawText);
  });

  it('should dynamically renumber clauses sequentially', () => {
    const html = `
      <div class="clause"><span class="cnum"></span><span class="cbody">Clause A</span></div>
      <div class="clause"><span class="cnum"></span><span class="cbody">Clause B</span></div>
    `;
    const renumbered = renumberClauses(html);
    expect(renumbered).toContain('1.');
    expect(renumbered).toContain('2.');
  });
});
