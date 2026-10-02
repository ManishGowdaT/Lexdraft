import type { AgreementOfSaleWizardState } from '../types/agreementOfSaleWizardTypes';

/** Flatten only the nested payment values approved for translation. */
export function agreementOfSaleTranslationValues(
  state: AgreementOfSaleWizardState,
): Record<string, string | number | boolean | null | undefined> {
  const {
    paymentInstallments,
    witnesses: _witnesses,
    vendors = [],
    purchasers = [],
    clauseLayout: _clauseLayout,
    totalSaleConsiderationInWordsByLanguage: _localizedWords,
    advanceReceivedInWordsByLanguage: _localizedAdvanceWords,
    ...scalarFields
  } = state;
  const fields: Record<string, string | number | boolean | null | undefined> = scalarFields;

  paymentInstallments.forEach((payment, index) => {
    fields[`paymentInstallments__${index}__amountInWords`] = payment.amountInWords;
  });
  vendors.forEach((party, index) => Object.entries(party).forEach(([key, value]) => {
    if (key !== 'id') fields[`vendors__${index}__${key}`] = value as string | number | boolean | null | undefined;
  }));
  purchasers.forEach((party, index) => Object.entries(party).forEach(([key, value]) => {
    if (key !== 'id') fields[`purchasers__${index}__${key}`] = value as string | number | boolean | null | undefined;
  }));
  return fields;
}

/** Add identical synthetic raw values to saved variables for snapshot hashing. */
export function agreementOfSalePaymentTranslationVariables(
  state: AgreementOfSaleWizardState,
): Record<string, string> {
  return Object.fromEntries(state.paymentInstallments.map((payment, index) => [
    `paymentInstallments__${index}__amountInWords`,
    payment.amountInWords,
  ]));
}
