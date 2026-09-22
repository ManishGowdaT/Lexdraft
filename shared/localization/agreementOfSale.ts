import { DocumentLanguage } from './types';
import agreementOfSaleKannadaHtml from '../../src/templates/agreement-of-sale/agreement-of-sale.kn.html?raw';

export interface ApprovedAgreementOfSaleKannadaContent {
  /** Complete Kannada HTML variant with the same compiler markers as English. */
  html: string;
  /** Approved strings used for compiler-generated phrases, as plain text templates. */
  generatedText: {
    amountText: string;
    scheduleDescription: string;
    propertyOwnershipWhereas: string;
    payments: {
      cash: string;
      cashWithDate: string;
      cheque: string;
      dd: string;
      neft: string;
    };
    controlledTokens: Record<string, string>;
  };
  /** Content-owner approval metadata; required before resolution succeeds. */
  approvedBy: string;
  approvedAt: string;
}

/** Content version 1.0 was approved for implementation by the user on 2026-09-22. */
export const AGREEMENT_OF_SALE_TRANSLATIONS: Record<
  string,
  Partial<Record<typeof DocumentLanguage.KN, ApprovedAgreementOfSaleKannadaContent>>
> = {
  '1.0': {
    [DocumentLanguage.KN]: {
      html: agreementOfSaleKannadaHtml,
      generatedText: {
        amountText: '{{amount}} ({{words}})',
        scheduleDescription: 'ಸರ್ವೇ ನಂ. {{surveyNumber}} ರಲ್ಲಿರುವ, {{extentDescription}} ವಿಸ್ತೀರ್ಣದ, {{village}} ಗ್ರಾಮ, {{hobli}} ಹೋಬಳಿ, {{taluk}} ತಾಲ್ಲೂಕು, {{district}} ಜಿಲ್ಲೆಯಲ್ಲಿ ಇರುವ ಎಲ್ಲಾ ತುಂಡು ಮತ್ತು ಭಾಗಗಳ ಜಮೀನು, ಇದರ ಗಡಿಗಳು ಹೀಗಿವೆ:',
        propertyOwnershipWhereas: 'ಯಾಕೆಂದರೆ, ಮಾರಾಟಗಾರರು ಸರ್ವೇ ನಂ. {{surveyNumber}} ರಲ್ಲಿರುವ {{extentDescription}} ವಿಸ್ತೀರ್ಣದ ಜಮೀನಿನ ಸಂಪೂರ್ಣ ಮಾಲೀಕರಾಗಿದ್ದು, ಅದರ ಸ್ವಾಧೀನದಲ್ಲಿದ್ದಾರೆ. ಈ ಜಮೀನು {{village}} ಗ್ರಾಮ, {{hobli}} ಹೋಬಳಿ, {{taluk}} ತಾಲ್ಲೂಕು, {{district}} ಜಿಲ್ಲೆಯಲ್ಲಿ ಇದ್ದು, ಈ ಒಪ್ಪಂದದ ಅನುಸೂಚಿಯಲ್ಲಿ ಸ್ಪಷ್ಟವಾಗಿ ವಿವರಿಸಲಾಗಿದೆ.',
        payments: {
          cash: '{{index}}. {{amount}} ({{words}}) ನಗದು ರೂಪದಲ್ಲಿ ಪಾವತಿಸಲಾಗಿದೆ.',
          cashWithDate: '{{index}}. {{amount}} ({{words}}) ಮೊತ್ತವನ್ನು {{date}} ರಂದು ನಗದು ರೂಪದಲ್ಲಿ ಪಾವತಿಸಲಾಗಿದೆ.',
          cheque: '{{index}}. {{amount}} ({{words}}) ಮೊತ್ತವನ್ನು {{bank}} ಬ್ಯಾಂಕಿನ ಮೇಲೆ ಪಡೆದ, ಸಂಖ್ಯೆ {{instrument}} ರ ಚೆಕ್ ಮೂಲಕ {{date}} ರಂದು ಪಾವತಿಸಲಾಗಿದೆ.',
          dd: '{{index}}. {{amount}} ({{words}}) ಮೊತ್ತವನ್ನು {{bank}} ಬ್ಯಾಂಕಿನಿಂದ ಪಡೆದ, ಸಂಖ್ಯೆ {{instrument}} ರ ಡಿಮ್ಯಾಂಡ್ ಡ್ರಾಫ್ಟ್ ಮೂಲಕ {{date}} ರಂದು ಪಾವತಿಸಲಾಗಿದೆ.',
          neft: '{{index}}. {{amount}} ({{words}}) ಮೊತ್ತವನ್ನು {{bank}} ಮೂಲಕ RTGS/NEFT ವರ್ಗಾವಣೆಯಲ್ಲಿ, UTR ಸಂಖ್ಯೆ {{instrument}} ಬಳಸಿ {{date}} ರಂದು ಪಾವತಿಸಲಾಗಿದೆ.',
        },
        controlledTokens: {
          'Sri.': 'ಶ್ರೀ',
          'Smt.': 'ಶ್ರೀಮತಿ',
          'S/o': 'ಅವರ ಮಗ',
          'W/o': 'ಅವರ ಪತ್ನಿ',
          'D/o': 'ಅವರ ಮಗಳು',
          'C/o': 'ಅವರ ವಶಕ್ಕೆ',
        },
      },
      approvedBy: 'User approval via explicit PROCEED',
      approvedAt: '2026-09-22',
    },
  },
};

const REQUIRED_TEMPLATE_MARKERS = [
  'data-agreement-template="agreement-of-sale"',
  'data-field="executionDate"',
  'data-field="executionCity"',
  'data-field="vendorSalutation"',
  'data-field="vendorName"',
  'data-field="vendorRelationPrefix"',
  'data-field="vendorRelativeName"',
  'data-field="vendorAge"',
  'data-field="vendorAddress"',
  'data-field="purchaserSalutation"',
  'data-field="purchaserName"',
  'data-field="purchaserRelationPrefix"',
  'data-field="purchaserRelativeName"',
  'data-field="purchaserAge"',
  'data-field="purchaserAddress"',
  'data-field="historicalPaymentSchedule"',
  '<div data-field="historicalPaymentSchedule"></div>',
  'data-field="totalSaleConsiderationText"',
  'data-field="advanceReceivedText"',
  'data-field="vendorPronoun"',
  'data-field="vendorPronounCapitalized"',
  'data-field="purchaserPronoun"',
  'data-field="scheduleDescription"',
  'data-field="boundaryEast"',
  'data-field="boundaryWest"',
  'data-field="boundaryNorth"',
  'data-field="boundarySouthPrefix"',
  'data-field="boundarySouthRemainder"',
  'data-field="witness1Name"',
  'data-field="witness1Address"',
  'data-field="witness2Name"',
  'data-field="witness2Address"',
  '<!-- optional-whereas:propertyOwnershipNarrative -->',
  '<!-- optional-whereas:titleAcquisitionNarrative -->',
  '<!-- optional-whereas:priorAgreementNarrative -->',
  '<!-- optional-whereas:extendedAgreementNarrative -->',
  '<!-- optional-whereas:familyAgreementNarrative -->',
  '<!-- optional-whereas:successionNarrative -->',
  '<!-- optional-whereas:freshAgreementNarrative -->',
  '<!-- optional-whereas:additionalPaymentNarrative -->',
  'lexdraft-iframe-height',
  'lexdraft-scroll-to',
];

const hasTokens = (template: string, tokens: string[]): boolean =>
  tokens.every(token => template.includes(`{{${token}}}`));

function contentIsComplete(
  content: ApprovedAgreementOfSaleKannadaContent | undefined,
): content is ApprovedAgreementOfSaleKannadaContent {
  if (!content?.html.trim() || !content.approvedBy.trim() || !content.approvedAt.trim()) return false;
  if (!REQUIRED_TEMPLATE_MARKERS.every(marker => content.html.includes(marker))) return false;
  const generated = content.generatedText;
  if (!generated || !generated.payments || !generated.controlledTokens) return false;
  if (!generated?.amountText || !hasTokens(generated.amountText, ['amount', 'words'])) return false;
  if (!generated.scheduleDescription || !hasTokens(generated.scheduleDescription, ['surveyNumber', 'extentDescription', 'village', 'hobli', 'taluk', 'district'])) return false;
  if (!generated.propertyOwnershipWhereas || !hasTokens(generated.propertyOwnershipWhereas, ['surveyNumber', 'extentDescription', 'village', 'hobli', 'taluk', 'district'])) return false;
  if (!generated.payments.cash || !hasTokens(generated.payments.cash, ['index', 'amount', 'words'])) return false;
  if (!generated.payments.cashWithDate || !hasTokens(generated.payments.cashWithDate, ['index', 'amount', 'words', 'date'])) return false;
  if (!generated.payments.cheque || !hasTokens(generated.payments.cheque, ['index', 'amount', 'words', 'instrument', 'date', 'bank'])) return false;
  if (!generated.payments.dd || !hasTokens(generated.payments.dd, ['index', 'amount', 'words', 'instrument', 'date', 'bank'])) return false;
  if (!generated.payments.neft || !hasTokens(generated.payments.neft, ['index', 'amount', 'words', 'instrument', 'date', 'bank'])) return false;
  if (!['Sri.', 'Smt.', 'S/o', 'W/o', 'D/o', 'C/o'].every(token => content.generatedText.controlledTokens[token]?.trim())) return false;
  return true;
}

export function hasApprovedAgreementOfSaleKannadaContent(version = 'default'): boolean {
  const content = AGREEMENT_OF_SALE_TRANSLATIONS[version]?.[DocumentLanguage.KN]
  return contentIsComplete(content);
}

export function getAgreementOfSaleKannadaContent(version = 'default'): ApprovedAgreementOfSaleKannadaContent {
  const content = AGREEMENT_OF_SALE_TRANSLATIONS[version]?.[DocumentLanguage.KN]
  if (!contentIsComplete(content)) {
    throw new Error(
      'Approved Kannada fixed legal wording is not available for Agreement of Sale. The English template cannot be presented as a Kannada document.',
    );
  }
  return content;
}
