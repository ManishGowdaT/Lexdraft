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
  titleHistory: '<strong>What belongs in title history?</strong><br/>Describe the original owner\'s acquisition, revenue-record transfers, earlier agreements, payments, and succession in complete factual paragraphs. Confirm the wording against the title documents before signing.',
  consideration: '<strong>How should consideration and payments be entered?</strong><br/>Use one total sale consideration amount. Add each payment as a separate cheque or payment entry, and verify the amount, date, cheque number, and bank details against the records.',
  property: '<strong>Why must the schedule be precise?</strong><br/>The survey number, extent, location, and boundaries identify the land being sold. Use the same verified description throughout the form.',
  signing: '<strong>What should be checked before signing?</strong><br/>Confirm the witness names and addresses, party details, consideration, title history, and schedule property before generating the final document.',
};

const text = (id: keyof AgreementOfSaleWizardState, label: string, required = false, placeholder?: string): WizardQuestion<AgreementOfSaleWizardState> => ({
  id, label, type: 'text', required, placeholder,
});

const partyIdentitySelect = (id: keyof AgreementOfSaleWizardState, label: string, options: string[]): WizardQuestion<AgreementOfSaleWizardState> => ({
  id,
  label,
  type: 'select',
  required: true,
  options: options.map(value => ({ value, label: value })),
});

const PARTY_HONORIFIC_OPTIONS = ['Sri.', 'Smt.', 'Mr.', 'Mrs.', 'Ms.'];
const PARTY_RELATION_PREFIX_OPTIONS = ['S/o', 'W/o', 'D/o', 'C/o'];

const textarea = (
  id: keyof AgreementOfSaleWizardState,
  label: string,
  required = false,
  placeholder?: string,
  showIf?: (s: AgreementOfSaleWizardState) => boolean,
): WizardQuestion<AgreementOfSaleWizardState> => ({
  id, label, type: 'textarea', required, placeholder, showIf,
});

const date = (id: keyof AgreementOfSaleWizardState, label: string, required = false): WizardQuestion<AgreementOfSaleWizardState> => ({
  id, label, type: 'date', required,
});

const currency = (id: keyof AgreementOfSaleWizardState, label: string, required = false): WizardQuestion<AgreementOfSaleWizardState> => ({
  id, label, type: 'number', required, placeholder: 'Enter amount in rupees',
});

const whereasToggle = (
  toggleId: keyof AgreementOfSaleWizardState,
  label: string,
): WizardQuestion<AgreementOfSaleWizardState> => ({
  id: toggleId, label, type: 'checkbox',
});

const partyGroup = (id: string, title: string, questions: WizardQuestion<AgreementOfSaleWizardState>[]): WizardGroup<AgreementOfSaleWizardState> => ({
  id, title, questions,
});

export const AGREEMENT_OF_SALE_WIZARD_TABS: WizardTab<AgreementOfSaleWizardState, AgreementOfSaleTabId>[] = [
  {
    id: 'parties',
    label: 'Parties',
    groups: [
      partyGroup('execution', 'Execution Details', [
        date('executionDate', 'Agreement execution date', true),
        text('executionCity', 'City where agreement is executed', true, 'e.g. Bangalore'),
      ]),
      partyGroup('vendor', 'Vendor', [
        partyIdentitySelect('vendorSalutation', 'Salutation', PARTY_HONORIFIC_OPTIONS),
        text('vendorName', 'Full name', true, 'e.g. Hanumakka @ Hanumamma'),
        partyIdentitySelect('vendorRelationPrefix', 'Relation type', PARTY_RELATION_PREFIX_OPTIONS),
        text('vendorRelativeName', "Relative's name", true, 'e.g. ThimmeGowda'),
        { id: 'vendorAge', label: 'Vendor age (years)', type: 'number', required: true },
        text('vendorPronoun', 'Vendor pronoun (used in clauses)', true, 'e.g. she / he / they'),
        textarea('vendorAddress', 'Vendor full residential address', true),
      ]),
      partyGroup('purchaser', 'Purchaser', [
        partyIdentitySelect('purchaserSalutation', 'Salutation', PARTY_HONORIFIC_OPTIONS),
        text('purchaserName', 'Full name', true, 'e.g. T. Govindappa'),
        partyIdentitySelect('purchaserRelationPrefix', 'Relation type', PARTY_RELATION_PREFIX_OPTIONS),
        text('purchaserRelativeName', "Relative's name", true, 'e.g. Late Thimmegowda'),
        { id: 'purchaserAge', label: 'Purchaser age (years)', type: 'number', required: true },
        text('purchaserPronoun', 'Purchaser possessive pronoun (used in clauses)', true, 'e.g. his / her / their'),
        textarea('purchaserAddress', 'Purchaser full residential address', true),
      ]),
    ],
  },
  {
    id: 'titleHistory',
    label: 'Title History',
    groups: [
      partyGroup('history-narratives', 'Title and Succession Narrative', [
        whereasToggle('includePropertyOwnershipNarrative', "Include: Current vendor's ownership & possession WHEREAS"),
        {
          id: 'propertyOwnershipNarrative' as const,
          label: 'Vendor ownership & possession WHEREAS',
          type: 'text' as const,
          required: false,
          placeholder: '',
          // This field is auto-generated from the Schedule Property fields (Tab 4).
          // It is never shown as an editable textarea in the wizard.
          showIf: () => false,
        },

        whereasToggle('includeTitleAcquisitionNarrative', "Include: Original owner's title acquisition WHEREAS"),
        textarea(
          'titleAcquisitionNarrative',
          "Original owner's title acquisition WHEREAS paragraph",
          false,
          "Enter the WHEREAS paragraph about how the original owner acquired the property.",
          s => s.includeTitleAcquisitionNarrative,
        ),

        whereasToggle('includePriorAgreementNarrative', 'Include: Prior agreement & payment history WHEREAS'),
        textarea(
          'priorAgreementNarrative',
          'Prior agreement & payment history WHEREAS paragraph',
          false,
          'Enter the WHEREAS paragraph covering the prior sale agreement, payment schedule, cheque details, and total advance received.',
          s => s.includePriorAgreementNarrative,
        ),

        whereasToggle('includeExtendedAgreementNarrative', 'Include: Extended agreement WHEREAS (if applicable)'),
        textarea(
          'extendedAgreementNarrative',
          'Extended agreement WHEREAS paragraph',
          false,
          'Enter the extended agreement WHEREAS paragraph if applicable.',
          s => s.includeExtendedAgreementNarrative,
        ),

        whereasToggle('includeFamilyAgreementNarrative', 'Include: Family necessity / subsequent agreement WHEREAS (if applicable)'),
        textarea(
          'familyAgreementNarrative',
          'Family necessity / subsequent agreement WHEREAS paragraph',
          false,
          'Enter the family necessity or subsequent agreement WHEREAS paragraph if applicable.',
          s => s.includeFamilyAgreementNarrative,
        ),

        whereasToggle('includeSuccessionNarrative', "Include: Vendor's succession to property WHEREAS"),
        textarea(
          'successionNarrative',
          "Vendor's succession to property (how vendor inherited / became owner)",
          false,
          "Describe how the current vendor succeeded to the property (e.g. as sole legal heir after mother's death), and any obligations this created.",
          s => s.includeSuccessionNarrative,
        ),

        whereasToggle('includeFreshAgreementNarrative', 'Include: Fresh agreement recital WHEREAS (if applicable)'),
        textarea(
          'freshAgreementNarrative',
          'Fresh agreement recital (if a new agreement is being executed)',
          false,
          'Enter the fresh agreement recital WHEREAS paragraph if applicable.',
          s => s.includeFreshAgreementNarrative,
        ),

        whereasToggle('includeAdditionalPaymentNarrative', 'Include: Additional payment recital WHEREAS (if applicable)'),
        textarea(
          'additionalPaymentNarrative',
          'Additional payment recital (if any further payment was received)',
          false,
          'Enter the additional payment recital WHEREAS paragraph if applicable.',
          s => s.includeAdditionalPaymentNarrative,
        ),
      ]),
    ],
  },
  {
    id: 'considerationPayment',
    label: 'Consideration & Payments',
    groups: [
      partyGroup('consideration', 'Sale Consideration', [
        currency('totalSaleConsideration', 'Total sale consideration amount (\u20b9)', true),
        textarea('totalSaleConsiderationInWords', 'Total sale consideration in words (e.g. Rupees One Crore Ten Lakhs only)'),
        currency('advanceReceivedToDate', 'Total advance paid by purchaser to date (\u20b9)', true),
        textarea('advanceReceivedInWords', 'Advance amount in words (e.g. Rupees Twenty Lakhs Fifty Thousand only)'),
        { id: 'paymentInstallments', label: 'Individual payment installments (cheques / cash)', type: 'repeater', required: false, helpText: 'Add each cheque or cash payment as a separate entry with amount, cheque number, date, and bank.' },
      ]),
    ],
  },
  {
    id: 'scheduleProperty',
    label: 'Schedule Property',
    groups: [
      partyGroup('property-description', 'Property Description', [
        text('surveyNumber', 'Survey / Sy. number', true, 'e.g. Sy.No.63'),
        text('extentDescription', 'Total extent of land', true, 'e.g. 3 Acres 20 Guntas'),
        text('village', 'Village name', true, 'e.g. Lakkenahalli'),
        text('hobli', 'Hobli name', true, 'e.g. Solur Hobli'),
        text('taluk', 'Taluk name', true, 'e.g. Magadi Taluk'),
        text('district', 'District name', true, 'e.g. Ramanagara District'),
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
        text('witness1Name', 'Witness 1 \u2014 Full name'),
        textarea('witness1Address', 'Witness 1 \u2014 Full residential address'),
        text('witness2Name', 'Witness 2 \u2014 Full name'),
        textarea('witness2Address', 'Witness 2 \u2014 Full residential address'),
        {
          id: 'stampPaperSpace',
          label: 'Is there stamp paper space needed for execution?',
          type: 'yesno',
          helpText: 'When Yes, reserves a blank stamp-paper space at the top of Page 1.',
        },
        {
          id: 'requiresEsign',
          label: 'E-Sign Agreement Required',
          type: 'checkbox',
          helpText: 'Digitally sign via Aadhaar — no need for parties to meet in person. Valid only for the soft copy. (Demo mode — not a live Aadhaar integration.)',
        },
      ]),
    ],
  },
];

export const AGREEMENT_OF_SALE_PARAGRAPH_AWARE_FIELDS: readonly (keyof AgreementOfSaleWizardState)[] = [
  'titleAcquisitionNarrative',
  'priorAgreementNarrative',
  'successionNarrative',
];
