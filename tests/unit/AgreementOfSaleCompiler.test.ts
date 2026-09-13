import { describe, expect, it } from 'vitest';
import {
  compileAgreementOfSale,
  wizardStateToVariables,
} from '../../src/utils/AgreementOfSaleCompiler';
import { DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE } from '../../src/types/agreementOfSaleWizardTypes';

describe('Agreement of Sale compiler', () => {
  it('renders repeated consideration and schedule values from one state source', () => {
    const html = compileAgreementOfSale({
      ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE,
      totalSaleConsideration: 11000000,
      advanceReceivedToDate: 2350000,
      surveyNumber: '63',
      extentDescription: '3 Acres and 20 Guntas',
      village: 'Lakkenahalli',
      hobli: 'Solur',
      taluk: 'Magadi',
      district: 'Ramanagara',
      titleAcquisitionNarrative: 'First title paragraph.\n\nSecond title paragraph.',
      originalOwnerName: 'Smt. Venkatamma',
      originalOwnerDeathDate: '2019-03-16',
      priorAgreementNarrative: 'Prior agreement paragraph one.\n\nPrior agreement paragraph two.',
      successionNarrative: 'Succession paragraph one.\n\nSuccession paragraph two.',
      paymentInstallments: [{
        id: 'payment-1', amount: 300000, amountInWords: 'Rupees Three Lakhs only',
        chequeNumber: '000088', date: '2020-03-05', bank: 'HDFC Bank, Nelamangala Branch',
      }],
    });

    expect((html.match(/₹1,10,00,000\.00/g) || []).length).toBeGreaterThanOrEqual(2);
    expect((html.match(/data-field="surveyNumber"/g) || []).length).toBeGreaterThanOrEqual(2);
    expect((html.match(/data-narrative-field="titleAcquisitionNarrative"/g) || []).length).toBe(2);
    expect((html.match(/data-narrative-field="priorAgreementNarrative"/g) || []).length).toBe(2);
    expect((html.match(/data-narrative-field="successionNarrative"/g) || []).length).toBe(2);
    expect(html).toContain('data-field="originalOwnerDeathDate"');
    expect(html).toContain('data-field="paymentInstallments.0.chequeNumber"');

    console.log(html);
  });

  it('serializes the full wizard state without losing repeater data', () => {
    const variables = wizardStateToVariables(DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE);
    expect(typeof variables.paymentInstallments).toBe('string');
    expect(JSON.parse(String(variables.paymentInstallments))).toHaveLength(1);
    expect(variables.executionCity).toBe('Bangalore');
  });
});
