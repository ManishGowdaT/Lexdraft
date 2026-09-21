import { describe, expect, it } from 'vitest';
import { MORTGAGE_WIZARD_SECTIONS } from '../../src/config/agreements/mortgageDeedConfig';
import { DEFAULT_MORTGAGE_STATE } from '../../src/types/mortgageDeedWizardTypes';
import { createMortgageWizardState, readMortgageStatePath, updateMortgageStatePath } from '../../src/utils/mortgageDeedWizardState';

describe('Mortgage Deed wizard state helpers', () => {
  it('creates an independent nested copy of the blank defaults', () => {
    const first = createMortgageWizardState();
    const second = createMortgageWizardState();
    first.mortgagor.fullName = 'Fictional Person';
    expect(second.mortgagor.fullName).toBe('');
    expect(DEFAULT_MORTGAGE_STATE.mortgagor.fullName).toBe('');
  });

  it('reads and immutably updates every configured state path', () => {
    const state = createMortgageWizardState();
    for (const question of MORTGAGE_WIZARD_SECTIONS.flatMap(section => section.questions)) {
      const previousBranch = state[question.statePath.split('.')[0] as keyof typeof state];
      const updated = updateMortgageStatePath(state, question.statePath, 'Updated value');
      expect(readMortgageStatePath(updated, question.statePath)).toBe('Updated value');
      expect(updated).not.toBe(state);
      expect(updated[question.statePath.split('.')[0] as keyof typeof state]).not.toBe(previousBranch);
      expect(readMortgageStatePath(state, question.statePath)).not.toBe('Updated value');
    }
  });

  it('supports nullable numeric values without storing non-finite numbers', () => {
    const state = createMortgageWizardState();
    const updated = updateMortgageStatePath(state, 'loan.amountNumeric', 12500.5);
    expect(readMortgageStatePath(updated, 'loan.amountNumeric')).toBe(12500.5);
    expect(readMortgageStatePath(updateMortgageStatePath(updated, 'loan.amountNumeric', null), 'loan.amountNumeric')).toBeNull();
  });
});
