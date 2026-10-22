import { HouseWizardState, WizardQuestion } from '../types/houseWizardTypes';
import { validatePhone, validateEmailSyntax } from './validation';
import { validateAgreementInputs } from '../../shared/clientIntake/agreementInputValidation';

export function validateTabFields(
  state: HouseWizardState,
  questions: WizardQuestion[]
): { isValid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  let isValid = true;

  questions.forEach(q => {
    // 1. Skip if the field is conditionally hidden
    if (q.showIf && !q.showIf(state)) {
      return;
    }

    const key = q.id as keyof HouseWizardState;
    const value = state[key];

    // 2. Validate required fields
    if (q.required) {
      if (q.type === 'repeater') {
        const arr = value as string[];
        if (!arr || arr.filter(x => x.trim()).length === 0) {
          errors[q.id] = `${q.label} requires at least one entry.`;
          isValid = false;
        }
      } else if (q.type === 'number') {
        if (value === undefined || value === null || String(value).trim() === '') {
          errors[q.id] = `${q.label} is required.`;
          isValid = false;
        }
      } else {
        if (value === undefined || value === null || String(value).trim() === '') {
          errors[q.id] = `${q.label} is required.`;
          isValid = false;
        }
      }
    }

    // 3. Email and Phone validation if populated (regardless of required attribute)
    const valStr = String(value ?? '').trim();
    if (valStr !== '') {
      const lowerId = q.id.toLowerCase();
      
      // Email fields
      if (lowerId.includes('email')) {
        if (!validateEmailSyntax(valStr)) {
          errors[q.id] = 'Invalid email format (e.g. user@example.com).';
          isValid = false;
        }
      }

      // Phone fields
      if (lowerId.includes('phone')) {
        if (!validatePhone(valStr)) {
          errors[q.id] = 'Phone number must contain 7 to 15 digits.';
          isValid = false;
        }
      }
    }
  });

  // 4. Special validation for checkbox groups (e.g. rent payment methods)
  // If the current step's questions contain 'rentPayDay' or similar payment controls,
  // we must ensure at least one payment method is selected.
  const hasRentFields = questions.some(q => q.id === 'rentPayDay');
  if (hasRentFields) {
    const hasAnyMethod = state.rentPaidByCheque ||
                         state.rentPaidByCash ||
                         state.rentPaidByBank ||
                         state.rentPaidByOnline ||
                         (state.rentPaidByOther && state.rentPaidByOtherDescription.trim());
    if (!hasAnyMethod) {
      errors['rentPaidByCheque'] = 'At least one payment method must be selected.';
      isValid = false;
    }
  }

  for (const issue of validateAgreementInputs('house-rental', state)) {
    if (questions.some(question => question.id === issue.sourceId || issue.path.startsWith(question.id + '.'))) {
      errors[issue.sourceId] ||= issue.message; isValid = false;
    }
  }
  return { isValid, errors };
}
