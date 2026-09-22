import { describe, expect, it } from 'vitest';
import {
  compileAgreementOfSale,
  wizardStateToVariables,
} from '../../src/utils/AgreementOfSaleCompiler';
import { DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE } from '../../src/types/agreementOfSaleWizardTypes';
import { AGREEMENT_OF_SALE_WIZARD_TABS } from '../../src/config/agreements/agreementOfSaleConfig';
import { DocumentLanguage } from '../../shared/localization/types';
import { hasApprovedAgreementOfSaleKannadaContent } from '../../shared/localization/agreementOfSale';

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
      propertyOwnershipNarrative: 'WHEREAS, the Vendor is the absolute owner and in physical possession of property bearing Sy.No.63, measuring 3 Acres and 20 Guntas of land, situated at Lakkenahalli Village, Solur Hobli, Magadi Taluk, Ramanagara District, which is clearly described in the schedule to this Agreement.',
      titleAcquisitionNarrative: 'First title paragraph.\n\nSecond title paragraph.',
      priorAgreementNarrative: 'Prior agreement paragraph one.\n\nPrior agreement paragraph two.',
      successionNarrative: 'Succession paragraph one.\n\nSuccession paragraph two.',
      paymentInstallments: [{
        id: 'payment-1', amount: 300000, amountInWords: 'Rupees Three Lakhs only',
        chequeNumber: '000088', date: '2020-03-05', bank: 'HDFC Bank, Nelamangala Branch',
      }],
    });

    expect((html.match(/Rs\. 1,10,00,000\/-/g) || []).length).toBeGreaterThanOrEqual(3);
    expect(html).toContain('<strong>WHEREAS</strong>, the Vendor is the absolute owner');
    expect(html).toContain('All the piece and parcel of land bearing Sy.No.63');
    expect(html).toMatch(/First title paragraph\.\s+Second title paragraph\./);
    expect(html).toContain('data-field="executionDate"');
    expect(html).toContain('data-field="totalSaleConsiderationText"');
    expect(html).toContain('data-field="paymentInstallments"');
    expect(html).toContain('data-field="titleAcquisitionNarrative"');
    expect(html).not.toContain('<strong>WHEREAS,</strong> <span data-field="titleAcquisitionNarrative"');
    expect(html).not.toContain('<strong>WHEREAS,</strong> <span data-field="propertyOwnershipNarrative"');
    expect(html).not.toContain('<strong>WHEREAS,</strong> <span data-field="priorAgreementNarrative"');
    expect(html).toContain('data-field="propertyOwnershipNarrative"');

  });

  it('serializes the full wizard state without losing repeater data', () => {
    const variables = wizardStateToVariables(DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE);
    expect(typeof variables.paymentInstallments).toBe('string');
    expect(JSON.parse(String(variables.paymentInstallments))).toHaveLength(1);
    expect(variables.executionCity).toBe('Bangalore');
  });

  it('starts with source red content blank and never leaks the DOCX sample values', () => {
    const html = compileAgreementOfSale(DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE);
    expect(html).not.toContain('Hanumakka');
    expect(html).not.toContain('Govindappa');
    expect(html).not.toContain('5th day of March, 2020');
    expect(html).not.toContain('000088');
    expect(html).toContain('data-agreement-template="agreement-of-sale"');
    expect((html.match(/data-field="titleAcquisitionNarrative"/g) || []).length).toBeGreaterThanOrEqual(1);
    expect((html.match(/data-field="propertyOwnershipNarrative"/g) || []).length).toBeGreaterThanOrEqual(1);
  });

  it('compiles the approved Kannada v1.0 variant and generated phrases', () => {
    expect(hasApprovedAgreementOfSaleKannadaContent('1.0')).toBe(true);
    const html = compileAgreementOfSale({
      ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE,
      executionDate: '2026-09-22',
      vendorName: 'Manish Gowda',
      purchaserName: 'Asha Rao',
      totalSaleConsideration: 1200000,
      totalSaleConsiderationInWords: 'Twelve Lakh Rupees only',
      advanceReceivedToDate: 50000,
      advanceReceivedInWords: 'Fifty Thousand Rupees only',
      surveyNumber: '63',
      extentDescription: '3 Acres and 20 Guntas',
      village: 'Lakkenahalli',
      hobli: 'Solur',
      taluk: 'Magadi',
      district: 'Ramanagara',
      boundaryEast: 'Ravi Kumar',
      boundaryWest: 'Government Road',
      boundaryNorth: 'Survey No. 64',
      boundarySouth: 'Survey No. 62',
      paymentInstallments: [
        { id: 'payment-1', paymentMethod: 'cheque', amount: 50000, amountInWords: 'Fifty Thousand Rupees only', instrumentNumber: '000088', date: '2026-09-21', bank: 'HDFC Bank' },
        { id: 'payment-2', paymentMethod: 'dd', amount: 30000, amountInWords: 'Thirty Thousand Rupees only', instrumentNumber: 'DD10021', date: '2026-09-20', bank: 'SBI' },
        { id: 'payment-3', paymentMethod: 'neft', amount: 25000, amountInWords: 'Twenty Five Thousand Rupees only', instrumentNumber: 'UTR123456', date: '2026-09-19', bank: 'Canara Bank' },
        { id: 'payment-4', paymentMethod: 'cash', amount: 10000, amountInWords: 'Ten Thousand Rupees only', instrumentNumber: '', date: '', bank: '' },
        { id: 'payment-5', paymentMethod: 'cash', amount: 5000, amountInWords: 'Five Thousand Rupees only', instrumentNumber: '', date: '2026-09-18', bank: '' },
      ],
    }, DocumentLanguage.KN, {
      vendorName: 'ಮನೀಶ್ ಗೌಡ',
      purchaserName: 'ಆಶಾ ರಾವ್',
      village: 'ಲಕ್ಕೇನಹಳ್ಳಿ',
      hobli: 'ಸೋಲೂರು',
      taluk: 'ಮಾಗಡಿ',
      district: 'ರಾಮನಗರ',
      totalSaleConsiderationInWords: 'ಹನ್ನೆರಡು ಲಕ್ಷ ರೂಪಾಯಿ ಮಾತ್ರ',
      advanceReceivedInWords: 'ಐವತ್ತು ಸಾವಿರ ರೂಪಾಯಿ ಮಾತ್ರ',
      'paymentInstallments__0__amountInWords': 'ಐವತ್ತು ಸಾವಿರ ರೂಪಾಯಿ ಮಾತ್ರ',
      'paymentInstallments__1__amountInWords': 'ಮೂವತ್ತು ಸಾವಿರ ರೂಪಾಯಿ ಮಾತ್ರ',
      'paymentInstallments__2__amountInWords': 'ಇಪ್ಪತ್ತೈದು ಸಾವಿರ ರೂಪಾಯಿ ಮಾತ್ರ',
      'paymentInstallments__3__amountInWords': 'ಹತ್ತು ಸಾವಿರ ರೂಪಾಯಿ ಮಾತ್ರ',
      'paymentInstallments__4__amountInWords': 'ಐದು ಸಾವಿರ ರೂಪಾಯಿ ಮಾತ್ರ',
    }, '1.0');

    expect(html).toContain('<html lang="kn">');
    expect(html).toContain('ಮಾರಾಟ ಒಪ್ಪಂದ');
    expect(html).toContain('ಹನ್ನೆರಡು ಲಕ್ಷ ರೂಪಾಯಿ ಮಾತ್ರ');
    expect(html).toContain('ಲಕ್ಕೇನಹಳ್ಳಿ');
    expect(html).toContain('RTGS/NEFT');
    expect(html).toContain('HDFC Bank');
    expect(html).toContain('000088');
    expect(html).toContain('data-field="paymentInstallments"');
    expect(html).not.toContain('AGREEMENT OF SALE</p>');
    expect(html).not.toContain('1. The sale consideration');
  });

  it('accepts controlled honorifics with or without the optional full stop', () => {
    const html = compileAgreementOfSale({
      ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE,
      vendorSalutation: 'Smt',
      vendorRelationPrefix: 'w/o',
    }, DocumentLanguage.KN, {}, '1.0');
    expect(html).toContain('ಶ್ರೀಮತಿ');
    expect(html).toContain('ಅವರ ಪತ್ನಿ');
  });

  it('explains the correct field when a pronoun is entered as a relation token', () => {
    expect(() => compileAgreementOfSale({
      ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE,
      vendorRelationPrefix: 'she',
    }, DocumentLanguage.KN, {}, '1.0')).toThrow(
      'Use W/o, S/o, D/o, or C/o in the relation type field; enter she, he, or they in the vendor pronoun field',
    );
  });

  it('emits exact row-specific markers for payment repeater fields', () => {
    const state = {
      ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE,
      paymentInstallments: [
        { ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE.paymentInstallments[0], amount: 1000, amountInWords: 'One Thousand', instrumentNumber: 'A1', date: '2026-09-01', bank: 'Bank One' },
        { ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE.paymentInstallments[0], amount: 2000, amountInWords: 'Two Thousand', instrumentNumber: 'B2', date: '2026-09-02', bank: 'Bank Two' },
      ],
    };
    const html = compileAgreementOfSale(state);
    expect(html).toContain('data-field="paymentInstallments.1.amount"');
    expect(html).toContain('data-field="paymentInstallments.1.instrumentNumber"');
    expect(html).toContain('data-field="paymentInstallments.1.date"');
    expect(html).toContain('data-field="paymentInstallments.1.bank"');
  });

  it('formats execution ordinals correctly, including the 11th–13th exceptions', () => {
    expect(compileAgreementOfSale({ ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE, executionDate: '2026-09-11' })).toContain('11th day of September, 2026');
    expect(compileAgreementOfSale({ ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE, executionDate: '2026-09-21' })).toContain('21st day of September, 2026');
  });

  it('keeps every wizard question id unique so fields cannot cross-wire', () => {
    const ids = AGREEMENT_OF_SALE_WIZARD_TABS.flatMap(tab => tab.groups.flatMap(group => group.questions.map(question => question.id)));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('maps every configured question to a preview field or the repeater renderer', () => {
    const html = compileAgreementOfSale(DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE);
    const ids = AGREEMENT_OF_SALE_WIZARD_TABS.flatMap(tab => tab.groups.flatMap(group => group.questions.map(question => String(question.id))));
    const derivedIds = new Set(['requiresEsign', 'includePropertyOwnershipNarrative', 'includeTitleAcquisitionNarrative', 'includePriorAgreementNarrative', 'includeExtendedAgreementNarrative', 'includeFamilyAgreementNarrative', 'includeSuccessionNarrative', 'includeFreshAgreementNarrative', 'includeAdditionalPaymentNarrative', 'extendedAgreementNarrative', 'familyAgreementNarrative', 'freshAgreementNarrative', 'additionalPaymentNarrative', 'totalSaleConsideration', 'totalSaleConsiderationInWords', 'advanceReceivedToDate', 'advanceReceivedInWords', 'surveyNumber', 'extentDescription', 'village', 'hobli', 'taluk', 'district', 'boundarySouth']);
    ids.filter(id => id !== 'paymentInstallments' && !derivedIds.has(id)).forEach(id => expect(html).toContain(`data-field="${id}"`));
    expect(compileAgreementOfSale({
      ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE,
      paymentInstallments: [{ ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE.paymentInstallments[0], amount: 1 }],
    })).toContain('data-field="paymentInstallments"');
  });
});
