// Single source of truth for the Agreement of Sale wizard questions and help.

import type {
  WizardGroup,
  WizardQuestion,
  WizardTab,
} from '../../types/agreementOfSaleWizardTypes';
import type {
  AgreementOfSaleTabId,
  AgreementOfSaleWizardState,
} from '../../types/agreementOfSaleWizardTypes';

export const AGREEMENT_OF_SALE_TEMPLATE_ID = 'tpl_agreement_of_sale';

export const AGREEMENT_OF_SALE_FAQ_CONTENT: Record<string, string> = {
  parties: '<strong>Who should be named as a party?</strong><br/>Enter the parties exactly as they should appear in the sale agreement, including the relationship prefix, relative name, age, and full address.',
  titleHistory: '<strong>What belongs in title history?</strong><br/>Describe the original owner’s acquisition, revenue-record transfers, earlier agreements, payments, and succession in complete factual paragraphs. Confirm the wording against the title documents before signing.',
  consideration: '<strong>How should consideration and payments be entered?</strong><br/>Use one total sale consideration amount. Add each payment as a separate cheque or payment entry, and verify the amount, date, cheque number, and bank details against the records.',
  property: '<strong>Why must the schedule be precise?</strong><br/>The survey number, extent, location, and boundaries identify the land being sold. Use the same verified description throughout the form.',
  signing: '<strong>What should be checked before signing?</strong><br/>Confirm the witness names and addresses, party details, consideration, title history, and schedule property before generating the final document.',
};

const text = (id: keyof AgreementOfSaleWizardState, label: string, required = false, placeholder?: string): WizardQuestion<AgreementOfSaleWizardState> => ({
  id,
  label,
  type: 'text',
  required,
  placeholder,
});

const textarea = (id: keyof AgreementOfSaleWizardState, label: string, required = false, placeholder?: string): WizardQuestion<AgreementOfSaleWizardState> => ({
  id,
  label,
  type: 'textarea',
  required,
  placeholder,
});

const date = (id: keyof AgreementOfSaleWizardState, label: string, required = false): WizardQuestion<AgreementOfSaleWizardState> => ({
  id,
  label,
  type: 'date',
  required,
});

const currency = (id: keyof AgreementOfSaleWizardState, label: string, required = false): WizardQuestion<AgreementOfSaleWizardState> => ({
  id,
  label,
  type: 'number',
  required,
  placeholder: 'Enter amount in rupees',
});

const partyGroup = (id: string, title: string, questions: WizardQuestion<AgreementOfSaleWizardState>[]): WizardGroup<AgreementOfSaleWizardState> => ({
  id,
  title,
  questions,
});

export const AGREEMENT_OF_SALE_WIZARD_TABS: WizardTab<AgreementOfSaleWizardState, AgreementOfSaleTabId>[] = [
  {
    id: 'parties',
    label: 'Parties',
    groups: [
      partyGroup('execution', 'Execution Details', [
        date('executionDate', 'Execution date', true),
        text('executionCity', 'Execution city', true, 'Bangalore'),
      ]),
      partyGroup('vendor', 'Vendor', [
        text('vendorSalutation', 'Salutation', true, 'e.g. Smt.'),
        text('vendorName', 'Vendor name', true),
        text('vendorRelationPrefix', 'Relationship prefix', true, 'e.g. W/o'),
        text('vendorRelativeName', 'Relative name', true),
        { id: 'vendorAge', label: 'Age', type: 'number', required: true },
        textarea('vendorAddress', 'Full address', true),
      ]),
      partyGroup('purchaser', 'Purchaser', [
        text('purchaserSalutation', 'Salutation', true, 'e.g. Sri'),
        text('purchaserName', 'Purchaser name', true),
        text('purchaserRelationPrefix', 'Relationship prefix', true, 'e.g. S/o'),
        text('purchaserRelativeName', 'Relative name', true),
        { id: 'purchaserAge', label: 'Age', type: 'number', required: true },
        textarea('purchaserAddress', 'Full address', true),
      ]),
    ],
  },
  {
    id: 'titleHistory',
    label: 'Title History',
    groups: [
      partyGroup('original-owner', 'Original Owner', [
        text('originalOwnerName', 'Original owner name', true),
        date('originalOwnerDeathDate', 'Original owner death date'),
      ]),
      partyGroup('history-narratives', 'Title and Succession Narrative', [
        textarea('titleAcquisitionNarrative', 'How the original owner acquired the property', true, 'Describe how the original owner acquired the property and any revenue-record transfers (RTC, Mutation) into their name.'),
        textarea('priorAgreementNarrative', 'Prior agreement or payment history', true, 'Describe any prior agreement(s) of sale over this property, including dates and any payments already made under them.'),
        textarea('successionNarrative', 'Vendor succession to the property', true, 'Describe how the current vendor succeeded to the property (e.g. as sole legal heir), and any obligations this created.'),
      ]),
    ],
  },
  {
    id: 'considerationPayment',
    label: 'Consideration & Payments',
    groups: [
      partyGroup('consideration', 'Sale Consideration', [
        currency('totalSaleConsideration', 'Total sale consideration', true),
        currency('advanceReceivedToDate', 'Advance received to date', true),
        { id: 'paymentInstallments', label: 'Payment installments', type: 'repeater', required: false, helpText: 'Add each cheque or payment as a separate entry.' },
      ]),
    ],
  },
  {
    id: 'scheduleProperty',
    label: 'Schedule Property',
    groups: [
      partyGroup('property-description', 'Property Description', [
        text('surveyNumber', 'Survey number', true),
        text('extentDescription', 'Extent description', true, 'e.g. 3 Acres and 20 Guntas'),
        text('village', 'Village', true),
        text('hobli', 'Hobli', true),
        text('taluk', 'Taluk', true),
        text('district', 'District', true),
      ]),
      partyGroup('boundaries', 'Boundaries', [
        text('boundaryEast', 'East boundary', true),
        text('boundaryWest', 'West boundary', true),
        text('boundaryNorth', 'North boundary', true),
        text('boundarySouth', 'South boundary', true),
      ]),
    ],
  },
  {
    id: 'witnessesSigning',
    label: 'Witnesses & Signing',
    groups: [
      partyGroup('witnesses', 'Witnesses', [
        text('witness1Name', 'Witness 1 name'),
        textarea('witness1Address', 'Witness 1 address'),
        text('witness2Name', 'Witness 2 name'),
        textarea('witness2Address', 'Witness 2 address'),
      ]),
    ],
  },
];

export const AGREEMENT_OF_SALE_PARAGRAPH_AWARE_FIELDS: readonly (keyof AgreementOfSaleWizardState)[] = [
  'titleAcquisitionNarrative',
  'priorAgreementNarrative',
  'successionNarrative',
];
