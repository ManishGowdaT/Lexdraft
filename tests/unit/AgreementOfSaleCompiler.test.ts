import { describe, expect, it } from 'vitest';
import {
  compileAgreementOfSale,
  getAgreementOfSaleClauseOrder,
  wizardStateToVariables,
} from '../../src/utils/AgreementOfSaleCompiler';
import { DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE } from '../../src/types/agreementOfSaleWizardTypes';
import { AGREEMENT_OF_SALE_WIZARD_TABS } from '../../src/config/agreements/agreementOfSaleConfig';
import { DocumentLanguage } from '../../shared/localization/types';
import { hasApprovedAgreementOfSaleKannadaContent } from '../../shared/localization/agreementOfSale';
import { getSigningParties } from '../../src/config/signingProfiles';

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
    const witness = { id: 'witness-custom', name: 'Witness One', address: 'Mysuru' };
    const state = {
      ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE,
      totalSaleConsiderationInWordsByLanguage: { en: 'Rupees Five Thousand only', kn: 'ಐದು ಸಾವಿರ ರೂಪಾಯಿ ಮಾತ್ರ' },
      paymentInstallments: [{ ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE.paymentInstallments[0], amountInWordsByLanguage: { en: 'Rupees Five Thousand only', kn: 'ಐದು ಸಾವಿರ ರೂಪಾಯಿ ಮಾತ್ರ' } }],
      witnesses: [witness],
    };
    const variables = wizardStateToVariables(state);
    expect(typeof variables.paymentInstallments).toBe('string');
    expect(JSON.parse(String(variables.paymentInstallments))).toHaveLength(1);
    expect(JSON.parse(String(variables.paymentInstallments))[0].amountInWordsByLanguage.kn).toBe('ಐದು ಸಾವಿರ ರೂಪಾಯಿ ಮಾತ್ರ');
    expect(JSON.parse(String(variables.totalSaleConsiderationInWordsByLanguage))).toEqual(state.totalSaleConsiderationInWordsByLanguage);
    expect(JSON.parse(String(variables.witnesses))).toEqual([witness]);
    expect(variables.executionCity).toBe('Bangalore');
  });

  it('renders every Vendor and Purchaser in the live preview and saved English and Kannada documents', () => {
    const state = {
      ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE,
      vendors: [
        { id: 'v1', salutation: 'Mr.', name: 'Vendor One', relationPrefix: 'S/o', relativeName: 'Parent One', age: 42, pronoun: 'he', address: 'Vendor One address' },
        { id: 'v2', salutation: 'Ms.', name: 'Vendor Two', relationPrefix: 'D/o', relativeName: 'Parent Two', age: 39, pronoun: 'she', address: 'Vendor Two address' },
      ],
      purchasers: [
        { id: 'p1', salutation: 'Mrs.', name: 'Purchaser One', relationPrefix: 'W/o', relativeName: 'Parent Three', age: 35, pronoun: 'her', address: 'Purchaser One address' },
        { id: 'p2', salutation: 'Mr.', name: 'Purchaser Two', relationPrefix: 'S/o', relativeName: 'Parent Four', age: 37, pronoun: 'his', address: 'Purchaser Two address' },
      ],
    };
    const preview = compileAgreementOfSale(state, DocumentLanguage.EN, {}, 'default', { interactive: true });
    const exported = compileAgreementOfSale(state);
    for (const name of ['Vendor One', 'Vendor Two', 'Purchaser One', 'Purchaser Two']) {
      expect(preview).toContain(name);
      expect(exported).toContain(name);
    }
    expect(preview).toContain('data-field="vendors.1.name"');
    expect(preview).toContain('data-field="purchasers.1.name"');
    expect(exported).toContain('data-field="vendors.1.address"');
    expect(exported).toContain('data-field="purchasers.1.address"');
    const kannada = compileAgreementOfSale(state, DocumentLanguage.KN, {}, '1.0');
    expect(kannada).toContain('Vendor Two');
    expect(kannada).toContain('Purchaser Two');
    expect(kannada).toContain('data-field="vendors.1.name"');

    const saved = wizardStateToVariables(state);
    expect(JSON.parse(String(saved.vendors))).toHaveLength(2);
    expect(JSON.parse(String(saved.purchasers))).toHaveLength(2);
    const signers = getSigningParties('tpl_agreement_of_sale', saved as Record<string, string>);
    expect(signers.filter(party => party.role === 'Vendor').map(party => party.name)).toEqual(['Vendor One', 'Vendor Two']);
    expect(signers.filter(party => party.role === 'Purchaser').map(party => party.name)).toEqual(['Purchaser One', 'Purchaser Two']);

  });

  it('renders configured witnesses in generated English and Kannada documents', () => {
    const state = {
      ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE,
      witnesses: [{ id: 'witness-1', name: 'Witness Name', address: 'Witness Address' }],
      witness1Name: 'Witness Name',
      witness1Address: 'Witness Address',
      witness2Name: '',
      witness2Address: '',
    };

    const english = compileAgreementOfSale(state);
    expect(english).toContain('Witness Name');
    expect(english).toContain('Witness Address');
    expect(english).not.toContain('witness2Name');

    const kannada = compileAgreementOfSale(state, DocumentLanguage.KN, {}, '1.0');
    expect(kannada).toContain('Witness Name');
    expect(kannada).toContain('ಸಾಕ್ಷಿಗಳು:');
    expect(kannada).not.toContain('ಮಾರಾಟಗಾರ</p>');
  });

  it('renders unlimited Agreement of Sale witnesses as a clean numbered list in preview and saved output', () => {
    const state = {
      ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE,
      witnesses: [
        { id: 'witness-1', name: 'Witness One', address: 'First address' },
        { id: 'witness-2', name: 'Witness Two', address: 'Second address' },
        { id: 'witness-3', name: 'Witness Three', address: 'Third address' },
      ],
    };
    const preview = compileAgreementOfSale(state, DocumentLanguage.EN, {}, 'default', { interactive: true });
    const saved = compileAgreementOfSale(state);
    for (const html of [preview, saved]) {
      const signing = html.slice(html.indexOf('IN WITNESSETH WHEREOF'));
      expect(signing).toContain('<p class="left witness-label">WITNESSES:</p>');
      expect(signing).toContain('1. <span data-field="witness1Name"');
      expect(signing).toContain('2. <span data-field="witness2Name"');
      expect(signing).toContain('3. <span data-field="witness3Name"');
      expect(signing).toContain('Witness Three');
      expect(signing).not.toContain('VENDOR</p>');
      expect(signing).not.toContain('signature-1');
    }
    expect(preview.indexOf('witness-label')).toBeLessThan(preview.indexOf('witness-name'));
  });

  it('keeps legacy fixed witness values readable when no structured witness rows exist', () => {
    const state = {
      ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE,
      witnesses: undefined,
      witness1Name: 'Legacy Witness',
      witness1Address: 'Legacy Address',
      witness2Name: '',
      witness2Address: '',
    };
    const html = compileAgreementOfSale(state);
    expect(html).toContain('Legacy Witness');
    expect(html).toContain('Legacy Address');
  });

  it('reserves the optional blank stamp-paper area before the title in English and Kannada', () => {
    const question = AGREEMENT_OF_SALE_WIZARD_TABS.find(tab => tab.id === 'witnessesSigning')
      ?.groups.flatMap(group => group.questions).find(item => item.id === 'stampPaperSpace');
    expect(question?.type).toBe('yesno');
    expect(DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE.stampPaperSpace).toBe('no');

    const defaultHtml = compileAgreementOfSale(DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE);
    expect(defaultHtml).not.toContain('class="stamp-paper-space"');
    expect(defaultHtml).toContain('<p class="title" data-field="stampPaperSpace">');

    for (const language of [DocumentLanguage.EN, DocumentLanguage.KN]) {
      const state = { ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE, stampPaperSpace: 'yes' };
      const version = language === DocumentLanguage.KN ? '1.0' : 'default';
      const preview = compileAgreementOfSale(state, language, {}, version, { interactive: true });
      const exported = compileAgreementOfSale(state, language, {}, version);
      const previewStamp = preview.match(/<div data-field="stampPaperSpace"[\s\S]*?<\/div>/)?.[0];
      const exportedStamp = exported.match(/<div data-field="stampPaperSpace"[\s\S]*?<\/div>/)?.[0];

      expect(previewStamp).toContain('SPACE FOR STAMP PAPER');
      expect(exportedStamp).toBeTruthy();
      expect(exportedStamp).not.toContain('SPACE FOR STAMP PAPER');
      expect(exportedStamp).not.toMatch(/<img\b|data:image\//i);
      expect(exported).toContain('.stamp-paper-space { display:flex; align-items:center; justify-content:center; width:100%; aspect-ratio:763 / 321; margin:0 0 24pt;');
      expect(preview.indexOf('data-field="stampPaperSpace"')).toBeLessThan(preview.indexOf('<p class="title">'));
      expect((preview.match(/data-field="stampPaperSpace"/g) || [])).toHaveLength(1);
    }
  });

  it('renders clause controls only in the preview and preserves the original 12 operative terms in export', () => {
    const preview = compileAgreementOfSale(DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE, DocumentLanguage.EN, {}, 'default', { interactive: true });
    const exported = compileAgreementOfSale(DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE);

    expect(preview.match(/aria-label="Insert clause after this clause"/g)).toHaveLength(12);
    expect(preview.match(/aria-label="Delete this clause"/g)).toHaveLength(12);
    expect(preview).toContain('min-width:44px;min-height:44px');
    expect(exported).not.toContain('data-clause-action');
    expect(exported).not.toContain('data-control-clause');
    expect(exported).not.toContain('contenteditable');
    expect(exported).not.toContain('preview-clause:');
    expect(exported).toContain('1. The sale consideration has been fixed at');
    expect(exported).toContain('2. The Vendor has received a total sale consideration of');
    expect(exported).toContain('as on the date of executing this agreement of sale, towards the earnest money');
    expect(exported).toContain('12. Time is not the essence of the contract.');
  });

  it('inserts after the selected term, derives numbering, deletes a split term as one clause, and saves the same text', () => {
    const ids = getAgreementOfSaleClauseOrder();
    const insertedId = 'agreement-clause-test';
    const layout = {
      order: [...ids.slice(0, 3), insertedId, ...ids.slice(3)],
      inserted: [{ id: insertedId, text: 'The parties will complete registration promptly.' }],
      deleted: [],
    };
    const state = { ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE, clauseLayout: layout };
    const exported = compileAgreementOfSale(state);
    const preview = compileAgreementOfSale(state, DocumentLanguage.EN, {}, 'default', { interactive: true });

    expect(exported).toContain('4. <span>The parties will complete registration promptly.</span>');
    expect(exported).toContain('5. The Vendor further promises and assures');
    expect(preview).toContain('contenteditable="plaintext-only"');
    expect(JSON.parse(String(wizardStateToVariables(state).clauseLayout))).toEqual(layout);

    const deletedSplitClause = {
      ...layout,
      order: layout.order.filter(id => id !== 'agreement-term-2'),
      deleted: ['agreement-term-2'],
    };
    const deletedHtml = compileAgreementOfSale({ ...state, clauseLayout: deletedSplitClause });
    expect(deletedHtml).not.toContain('The Vendor has received a total sale consideration of');
    expect(deletedHtml).not.toContain('as on the date of executing this agreement of sale, towards the earnest money');
    expect(deletedHtml).toContain('2. The Vendor hereby assures the purchaser');
  });

  it('adds preview clause controls to the approved Kannada operative terms too', () => {
    const html = compileAgreementOfSale(DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE, DocumentLanguage.KN, {}, '1.0', { interactive: true });
    expect(html).toContain('ಎರಡೂ ಪಕ್ಷಗಳ ಒಪ್ಪಿಗೆಯ ಮೇರೆಗೆ ಮಾರಾಟದ ಪ್ರತಿಫಲವನ್ನು');
    expect(html.match(/aria-label="Insert clause after this clause"/g)).toHaveLength(12);
    expect(html).toContain('12. ಈ ಒಪ್ಪಂದದಲ್ಲಿ ಸಮಯವನ್ನು');
  });

  it('keeps preview auto-scroll anchors and exact indexed payment targets in English and Kannada output', () => {
    const paymentInstallments = [
      { ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE.paymentInstallments[0], amount: 1000, paymentMethod: 'cash' as const },
      { ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE.paymentInstallments[0], id: 'payment-second', amount: 2000, paymentMethod: 'cash' as const },
    ];
    const state = { ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE, paymentInstallments };
    for (const language of [DocumentLanguage.EN, DocumentLanguage.KN]) {
      const html = compileAgreementOfSale(state, language, {}, language === DocumentLanguage.KN ? '1.0' : 'default');
      expect(html).toContain('data-field="paymentInstallments.1.amount"');
      expect(html).toContain('var activeTargetKey = \'lexdraft_agreement_of_sale_active_target\'');
      expect(html).toContain('var scrollPositionKey = \'lexdraft_agreement_of_sale_preview_scroll_y\'');
      expect(html).toContain('window.addEventListener(\'message\'');
      expect(html).toContain('if (moved && command.fieldKey)');
      expect(html).toContain('scrollToTarget(parsed.targetId, parsed.targetText, parsed.fieldKey, false, false)');
      expect(html).toContain('data-field="paymentInstallments.1.amount"');
      expect(html).toContain('if (!matches.length) matches = [target]');
    }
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

  it('uses language-specific amount overrides in the preview and installment rows', () => {
    const html = compileAgreementOfSale({
      ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE,
      totalSaleConsideration: 5000,
      totalSaleConsiderationInWords: 'Rupees Five Thousand only',
      totalSaleConsiderationInWordsByLanguage: { en: 'Rupees Five Thousand only', kn: 'ಕನ್ನಡ ಕೈಯಾರೆ ತಿದ್ದುಪಡಿ' },
      paymentInstallments: [{
        ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE.paymentInstallments[0],
        amount: 5000,
        amountInWords: 'Rupees Five Thousand only',
        amountInWordsByLanguage: { en: 'Rupees Five Thousand only', kn: 'ಕಂತಿನ ಕನ್ನಡ ತಿದ್ದುಪಡಿ' },
      }],
    }, DocumentLanguage.KN, { totalSaleConsiderationInWords: 'stale translation', 'paymentInstallments__0__amountInWords': 'stale translation' }, '1.0');
    expect(html).toContain('ಕನ್ನಡ ಕೈಯಾರೆ ತಿದ್ದುಪಡಿ');
    expect(html).toContain('ಕಂತಿನ ಕನ್ನಡ ತಿದ್ದುಪಡಿ');
    expect(html).not.toContain('stale translation');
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
