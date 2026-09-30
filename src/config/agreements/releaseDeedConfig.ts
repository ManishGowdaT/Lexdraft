// Single source of truth for the Release Deed wizard questions.
// Phase 2 contains configuration only; legal compilation is intentionally separate.

import type {
  WizardGroup,
  WizardQuestion,
  WizardTab,
} from '../../types/houseWizardTypes';
import type {
  ReleaseDeedTabId,
  ReleaseDeedWizardState,
} from '../../types/releaseDeedWizardTypes';

export const RELEASE_DEED_TEMPLATE_ID = 'tpl_release_deed';

const text = (
  id: keyof ReleaseDeedWizardState,
  label: string,
  required = false,
  placeholder?: string,
  showIf?: (state: ReleaseDeedWizardState) => boolean,
): WizardQuestion<ReleaseDeedWizardState> => ({
  id,
  label,
  type: 'text',
  required,
  placeholder,
  showIf,
});

const textarea = (
  id: keyof ReleaseDeedWizardState,
  label: string,
  required = false,
  placeholder?: string,
  showIf?: (state: ReleaseDeedWizardState) => boolean,
): WizardQuestion<ReleaseDeedWizardState> => ({
  id,
  label,
  type: 'textarea',
  required,
  placeholder,
  showIf,
});

const date = (
  id: keyof ReleaseDeedWizardState,
  label: string,
  required = false,
  showIf?: (state: ReleaseDeedWizardState) => boolean,
): WizardQuestion<ReleaseDeedWizardState> => ({
  id,
  label,
  type: 'date',
  required,
  showIf,
});

const checkbox = (
  id: keyof ReleaseDeedWizardState,
  label: string,
): WizardQuestion<ReleaseDeedWizardState> => ({ id, label, type: 'checkbox' });

const group = (
  id: string,
  title: string,
  questions: WizardQuestion<ReleaseDeedWizardState>[],
): WizardGroup<ReleaseDeedWizardState> => ({ id, title, questions });

const partyText = (
  id: keyof ReleaseDeedWizardState,
  label: string,
  required = true,
  placeholder?: string,
): WizardQuestion<ReleaseDeedWizardState> => text(id, label, required, placeholder);

const partySelect = (
  id: keyof ReleaseDeedWizardState,
  label: string,
  options: string[],
  required = false,
): WizardQuestion<ReleaseDeedWizardState> => ({
  id,
  label,
  type: 'select',
  required,
  options: options.map(value => ({ value, label: value })),
});

export const RELEASE_DEED_HONORIFIC_OPTIONS = ['Sri.', 'Smt.', 'Mr.', 'Mrs.', 'Ms.'];
export const RELEASE_DEED_RELATION_PREFIX_OPTIONS = ['S/o', 'W/o', 'D/o', 'C/o'];

export const RELEASE_DEED_WIZARD_TABS: WizardTab<ReleaseDeedWizardState, ReleaseDeedTabId>[] = [
  {
    id: 'parties',
    label: 'Parties',
    groups: [
      group('execution', 'Execution Details', [
        date('executionDate', 'Execution date', true),
        partyText('executionCity', 'City where the deed is executed', true, 'e.g. Bengaluru'),
      ]),
      group('releasors', 'Releasors', [
        {
          id: 'releasors',
          label: 'Releasor members',
          type: 'repeater',
          required: true,
          helpText: 'Add every releasor. Each row captures the name, relationship line, age, address, and optional relationship to the releasee.',
        },
      ]),
      group('releasee', 'Releasee', [
        partySelect('releaseeSalutation', 'Salutation', RELEASE_DEED_HONORIFIC_OPTIONS),
        partyText('releaseeName', 'Releasee full name'),
        partySelect('releaseeRelationPrefix', 'Relation type', RELEASE_DEED_RELATION_PREFIX_OPTIONS, true),
        partyText('releaseeRelativeName', "Releasee's relative full name"),
        partyText('releaseeAge', 'Releasee age', true, 'e.g. 45'),
        textarea('releaseeAddress', 'Releasee full residential address', true),
      ]),
    ],
  },
  {
    id: 'titleHistory',
    label: 'Title History',
    groups: [
      group('prior-ownership', 'Prior Ownership Chain', [
        text('originalOwnerName', 'Original owner name', false, 'Leave blank for jointly-held property'),
        checkbox('hasPriorOwnershipChain', 'Property passed through a different prior owner'),
        {
          id: 'acquisitionType',
          label: 'How the property was acquired',
          type: 'select',
          required: true,
          showIf: state => state.hasPriorOwnershipChain,
          options: [
            { value: 'bda_sale_deed', label: 'BDA sale deed' },
            { value: 'private_sale_deed', label: 'Private sale deed' },
            { value: 'gift_deed', label: 'Gift deed' },
            { value: 'inheritance', label: 'Inheritance' },
            { value: 'court_decree', label: 'Court decree' },
          ],
        },
        date('acquisitionDate', 'Acquisition date', true, state => state.hasPriorOwnershipChain),
        text('executingAuthority', 'Executing authority', true, 'e.g. BDA / individual seller', state => state.hasPriorOwnershipChain),
        text('docNumber', 'Document number', true, undefined, state => state.hasPriorOwnershipChain),
        text('bookNumber', 'Book number', false, undefined, state => state.hasPriorOwnershipChain),
        text('volumeNumber', 'Volume number', false, undefined, state => state.hasPriorOwnershipChain),
        text('pageNumbers', 'Page numbers', false, undefined, state => state.hasPriorOwnershipChain),
        date('registrationDate', 'Registration date', true, state => state.hasPriorOwnershipChain),
        text('subRegistrarOffice', 'Sub-Registrar office', true, undefined, state => state.hasPriorOwnershipChain),
      ]),
      group('devolution', 'Death and Devolution', [
        checkbox('hasOriginalOwnerDeceased', 'Prior owner is deceased'),
        text('deceasedOwnerName', 'Deceased owner name', true, undefined, state => state.hasOriginalOwnerDeceased),
        date('dateOfDeath', 'Date of death', true, state => state.hasOriginalOwnerDeceased),
        {
          id: 'modeOfDeath',
          label: 'Mode of death',
          type: 'select',
          required: true,
          showIf: state => state.hasOriginalOwnerDeceased,
          options: [
            { value: 'intestate', label: 'Intestate' },
            { value: 'testate', label: 'Testate' },
          ],
        },
      ]),
      group('khata', 'Current Khata', [
        text('khatadharName', 'Current khatadhar name', false),
        text('khataMutationBasis', 'Basis for khata entry', false, 'e.g. joint purchase, family partition, gift'),
      ]),
    ],
  },
  {
    id: 'consideration',
    label: 'Consideration',
    groups: [
      group('family-relationship', 'Family Relationship', [
        textarea(
          'familyRelationshipNote',
          'Relationship note',
          false,
          'Generated from releasor relationships; edit only when the wording needs adjustment.',
        ),
      ]),
      group('litigation', 'Litigation History', [
        checkbox('hasLitigation', 'Include litigation history'),
        textarea('priorInstrumentChallenged', 'Prior instrument challenged', false, undefined, state => state.hasLitigation),
        text('trialCourtName', 'Trial court name', false, undefined, state => state.hasLitigation),
        text('suitNumber', 'Suit number', false, undefined, state => state.hasLitigation),
        date('suitDismissalDate', 'Suit dismissal date', false, state => state.hasLitigation),
        text('appealNumber', 'Appeal number', false, undefined, state => state.hasLitigation),
        text('appellateCourtName', 'Appellate court name', false, undefined, state => state.hasLitigation),
        {
          id: 'mediationReferred',
          label: 'Matter was referred to mediation',
          type: 'checkbox',
          showIf: state => state.hasLitigation,
        },
      ]),
      group('property-exchange', 'Property Exchange / Life Interest', [
        checkbox('hasPropertyExchange', 'Include property exchange or life interest'),
        textarea(
          'exchangePropertyDescription',
          'Exchange property description',
          false,
          'Use separate paragraphs for multiple sentences or property details.',
          state => state.hasPropertyExchange,
        ),
        text('lifeInterestGrantee', 'Life-interest grantee', false, undefined, state => state.hasPropertyExchange),
        text('lifeInterestDuration', 'Life-interest duration', false, 'e.g. till her death', state => state.hasPropertyExchange),
        textarea(
          'remainderBeneficiaries',
          'Remainder beneficiaries',
          false,
          'Describe the beneficiaries and split in separate paragraphs when needed.',
          state => state.hasPropertyExchange,
        ),
      ]),
      group('monetary-consideration', 'Monetary Consideration', [
        checkbox('hasMonetaryConsideration', 'Include monetary consideration'),
        text('monetaryAmount', 'Monetary amount', false, 'Enter the amount exactly as it should appear', state => state.hasMonetaryConsideration),
        text('monthlyMaintenance', 'Monthly maintenance amount', false, undefined, state => state.hasMonetaryConsideration),
        text('maintenanceBeneficiary', 'Maintenance beneficiary', false, undefined, state => state.hasMonetaryConsideration),
        text('maintenanceDuration', 'Maintenance duration', false, undefined, state => state.hasMonetaryConsideration),
      ]),
    ],
  },
  {
    id: 'scheduleProperty',
    label: 'Schedule Property',
    groups: [
      group('schedule-details', 'Property Details', [
        partyText('siteNumber', 'Site / property number', true),
        text('stageBlock', 'Stage / block', false),
        text('layoutExtension', 'Layout / extension', false),
        partyText('scheduleCity', 'Schedule city', true),
        textarea('propertyDescription', 'Property description', true, 'Describe the scheduled property in complete paragraphs.'),
        text('eastWestMeasure', 'East–West measurement', false),
        text('northSouthMeasure', 'North–South measurement', false),
        text('totalBuiltUpArea', 'Total built-up area', false),
      ]),
      group('boundaries', 'Boundaries', [
        partyText('boundaryEast', 'East boundary', true),
        partyText('boundaryWest', 'West boundary', true),
        partyText('boundaryNorth', 'North boundary', true),
        partyText('boundarySouth', 'South boundary', true),
      ]),
    ],
  },
  {
    id: 'witnessesSigning',
    label: 'Witnesses & Signing',
    groups: [
      group('witnesses', 'Witnesses', [
      ]),
      group('signing', 'Document Presentation', [
        {
          id: 'includeStampPaper',
          label: 'Is there stamp paper space needed for execution?',
          type: 'yesno',
          required: false,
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

// Paragraph-aware fields are selected by realistic input shape rather than by
// the sample document's line wrapping. These values can contain multiple
// sentences or independently meaningful paragraphs.
export const RELEASE_DEED_PARAGRAPH_AWARE_FIELDS: readonly (keyof ReleaseDeedWizardState)[] = [
  'exchangePropertyDescription',
  'remainderBeneficiaries',
  'propertyDescription',
  'familyRelationshipNote',
  'priorInstrumentChallenged',
];

export const RELEASE_DEED_SHORT_TEXTAREA_FIELDS: readonly (keyof ReleaseDeedWizardState)[] = [
  'releaseeAddress',
];
