import {
  DEFAULT_MORTGAGE_STATE,
  type MortgageWizardStatePath,
  type MortgageWizardState,
} from '../types/mortgageDeedWizardTypes';

/** Create a fresh nested state so edits never mutate the exported defaults. */
export function createMortgageWizardState(): MortgageWizardState {
  return structuredClone(DEFAULT_MORTGAGE_STATE);
}

export function readMortgageStatePath(state: MortgageWizardState, path: MortgageWizardStatePath): unknown {
  return path.split('.').reduce<unknown>((current, key) => {
    if (current === null || typeof current !== 'object') return undefined;
    return (current as Record<string, unknown>)[key];
  }, state);
}

/** Updates a typed two-segment canonical state path without mutating nested state. */
export function updateMortgageStatePath(
  state: MortgageWizardState,
  path: MortgageWizardStatePath,
  value: string | number | null,
): MortgageWizardState {
  const [root, leaf] = path.split('.') as [keyof MortgageWizardState, string];
  const currentBranch = state[root] as unknown as Record<string, unknown>;
  return {
    ...state,
    [root]: { ...currentBranch, [leaf]: value },
  } as MortgageWizardState;
}
