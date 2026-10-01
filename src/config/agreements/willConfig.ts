import type {
  WillBeneficiary,
  WillGuardian,
  WillWizardState,
} from '../../types/willWizardTypes';

export type WillTabId =
  | 'execution'
  | 'testator'
  | 'beneficiaries'
  | 'recitals'
  | 'schedule'
  | 'witnesses';

type WillFieldPath =
  | 'execution.date'
  | 'execution.place'
  | 'testator.title'
  | 'testator.fullName'
  | 'testator.relationshipType'
  | 'testator.relationshipName'
  | 'testator.ageYears'
  | 'testator.address'
  | 'testator.pronounProfile'
  | 'recitals.childBackground'
  | 'recitals.guardianAppointment'
  | 'recitals.propertyAcquisition'
  | 'recitals.childEnjoyment'
  | 'schedule.propertyDescription'
  | 'schedule.boundaryEast'
  | 'schedule.boundaryWest'
  | 'schedule.boundaryNorth'
  | 'schedule.boundarySouth'
  | 'witnesses.witness1Name'
  | 'witnesses.witness2Name'
  | 'witnesses.stampPaperSpace';

export type WillControl = 'text' | 'date' | 'textarea' | 'select' | 'checkbox' | 'yesno';

export interface WillFieldQuestion {
  kind: 'field';
  id: string;
  path: WillFieldPath;
  label: string;
  control: WillControl;
  required: boolean;
  helpText?: string;
  options?: ReadonlyArray<{ value: string; label: string }>;
  showWhen?: 'hasMinorBeneficiary';
  /** Identifies the semantic field-map input(s) this control contributes to. */
  sourceFields: readonly string[];
}

export type WillBeneficiaryRowPath =
  | Exclude<keyof WillBeneficiary, 'id' | 'guardian'>
  | `guardian.${keyof WillGuardian}`;

export interface WillBeneficiaryRowField {
  id: string;
  path: WillBeneficiaryRowPath;
  label: string;
  control: WillControl;
  required: boolean;
  helpText?: string;
  options?: ReadonlyArray<{ value: string; label: string }>;
  /** Guardian row fields are shown only for the current row when it is minor. */
  showWhen?: 'rowIsMinor';
  sourceFields: readonly string[];
}

export interface WillBeneficiaryRepeater {
  kind: 'repeater';
  id: 'beneficiaries';
  path: 'beneficiaries';
  label: string;
  required: boolean;
  minItems: number;
  helpText: string;
  /** The first row corresponds to beneficiary.0.*; later rows generalize the map. */
  sourceFields: readonly string[];
  rowFields: readonly WillBeneficiaryRowField[];
}

export type WillQuestion = WillFieldQuestion | WillBeneficiaryRepeater;

export interface WillQuestionGroup {
  id: string;
  title: string;
  questions: readonly WillQuestion[];
}

export interface WillWizardTab {
  id: WillTabId;
  label: string;
  groups: readonly WillQuestionGroup[];
}

const field = (
  id: string,
  path: WillFieldPath,
  label: string,
  control: WillControl,
  required: boolean,
  sourceFields: readonly string[],
  options?: WillFieldQuestion['options'],
  helpText?: string,
  showWhen?: WillFieldQuestion['showWhen'],
): WillFieldQuestion => ({
  kind: 'field',
  id,
  path,
  label,
  control,
  required,
  sourceFields,
  ...(options ? { options } : {}),
  ...(helpText ? { helpText } : {}),
  ...(showWhen ? { showWhen } : {}),
});

const rowField = (
  id: string,
  path: WillBeneficiaryRowPath,
  label: string,
  control: WillControl,
  required: boolean,
  sourceFields: readonly string[],
  helpText?: string,
  showWhen?: WillBeneficiaryRowField['showWhen'],
  options?: WillBeneficiaryRowField['options'],
): WillBeneficiaryRowField => ({
  id,
  path,
  label,
  control,
  required,
  sourceFields,
  ...(helpText ? { helpText } : {}),
  ...(showWhen ? { showWhen } : {}),
  ...(options ? { options } : {}),
});

const PARTY_HONORIFIC_OPTIONS = ['Sri.', 'Smt.', 'Mr.', 'Mrs.', 'Ms.'].map(value => ({ value, label: value }));
const PARTY_RELATION_OPTIONS = ['S/o', 'W/o', 'D/o', 'C/o'].map(value => ({ value, label: value }));

/** Pure state predicate for the optional, minor-dependent recital field. */
export const hasMinorBeneficiary = (state: WillWizardState): boolean =>
  state.beneficiaries.some((beneficiary) => beneficiary.isMinor);

/**
 * This repeater deliberately extends the map's single `beneficiary.0.*` set.
 * The map does not authorize additional PDF occurrences for later beneficiaries.
 */
export const WILL_BENEFICIARY_REPEATER: WillBeneficiaryRepeater = {
  kind: 'repeater',
  id: 'beneficiaries',
  path: 'beneficiaries',
  label: 'Beneficiaries',
  required: true,
  minItems: 1,
  helpText: 'Add each beneficiary. Guardian details apply only to a beneficiary marked as a minor.',
  sourceFields: [
    'beneficiary.0.name',
    'beneficiary.0.relation_line',
    'beneficiary.0.age_years',
    'beneficiary.0.minor_status',
    'beneficiary.0.guardian.identity_line',
    'beneficiary.0.guardian.address',
    'beneficiary.0.guardian.relationship_text',
  ],
  rowFields: [
    rowField('beneficiary-name', 'fullName', 'Full name', 'text', true, ['beneficiary.0.name']),
    rowField('beneficiary-relationship', 'relationshipLine', 'Relationship to the testator', 'text', true, ['beneficiary.0.relation_line']),
    rowField('beneficiary-age', 'ageYears', 'Age in years', 'text', true, ['beneficiary.0.age_years']),
    rowField('beneficiary-minor', 'isMinor', 'Is this beneficiary a minor?', 'checkbox', false, ['beneficiary.0.minor_status'], 'Enter minor status explicitly; it is not inferred from age.'),
    rowField('guardian-title', 'guardian.title', 'Salutation', 'select', false, ['beneficiary.0.guardian.identity_line'], undefined, 'rowIsMinor', PARTY_HONORIFIC_OPTIONS),
    rowField('guardian-name', 'guardian.fullName', 'Guardian full name', 'text', false, ['beneficiary.0.guardian.identity_line'], undefined, 'rowIsMinor'),
    rowField('guardian-relationship-type', 'guardian.relationshipType', 'Relation type', 'select', false, ['beneficiary.0.guardian.identity_line'], undefined, 'rowIsMinor', PARTY_RELATION_OPTIONS),
    rowField('guardian-relationship-name', 'guardian.relationshipName', "Relative's name", 'text', false, ['beneficiary.0.guardian.identity_line'], undefined, 'rowIsMinor'),
    rowField('guardian-address', 'guardian.address', 'Guardian address', 'textarea', false, ['beneficiary.0.guardian.address'], undefined, 'rowIsMinor'),
    rowField('guardian-relationship-to-testator', 'guardian.relationshipToTestator', 'Guardian relationship to the testator', 'text', false, ['beneficiary.0.guardian.relationship_text'], undefined, 'rowIsMinor'),
  ],
};

const group = (id: string, title: string, questions: readonly WillQuestion[]): WillQuestionGroup => ({
  id,
  title,
  questions,
});

/** Single configuration source for Will wizard section and field metadata. */
export const WILL_WIZARD_TABS: readonly WillWizardTab[] = [
  {
    id: 'execution',
    label: 'Execution Details',
    groups: [group('execution-details', 'Execution details', [
      field('execution-date', 'execution.date', 'Execution date', 'date', true, ['execution.date'], undefined, 'One date supplies all written and numeric date occurrences.'),
      field('execution-place', 'execution.place', 'Place of execution', 'text', true, ['execution.place']),
    ])],
  },
  {
    id: 'testator',
    label: 'Testator',
    groups: [
      group('testator-identity', 'Testator identity', [
        field('testator-title', 'testator.title', 'Salutation', 'select', true, ['testator.identity_line'], PARTY_HONORIFIC_OPTIONS),
        field('testator-name', 'testator.fullName', 'Full name', 'text', true, ['testator.identity_line']),
        field('testator-relationship-type', 'testator.relationshipType', 'Relation type', 'select', true, ['testator.identity_line'], PARTY_RELATION_OPTIONS),
        field('testator-relationship-name', 'testator.relationshipName', "Relative's name", 'text', true, ['testator.identity_line']),
        field('testator-age', 'testator.ageYears', 'Age in years', 'text', true, ['testator.age_years']),
        field('testator-address', 'testator.address', 'Full address', 'textarea', true, ['testator.address']),
      ]),
    ],
  },
  {
    id: 'beneficiaries',
    label: 'Beneficiary / Guardian',
    groups: [group('beneficiary-details', 'Beneficiary details', [WILL_BENEFICIARY_REPEATER])],
  },
  {
    id: 'recitals',
    label: 'Will Recitals',
    groups: [group('variable-recitals', 'Matter-specific recital wording', [
      field('child-background', 'recitals.childBackground', 'Child / background recital', 'textarea', true, ['recital.child_background'], undefined, 'Use approved matter-specific wording. No sample clause is supplied.'),
      field('guardian-appointment', 'recitals.guardianAppointment', 'Guardian appointment recital', 'textarea', false, ['recital.guardian_appointment'], undefined, 'No approved starter wording is supplied.', 'hasMinorBeneficiary'),
      field('property-acquisition', 'recitals.propertyAcquisition', 'Property acquisition recital', 'textarea', true, ['recital.property_acquisition'], undefined, 'Use approved matter-specific wording. No sample clause is supplied.'),
      field('child-enjoyment', 'recitals.childEnjoyment', 'Beneficiary enjoyment recital', 'textarea', true, ['recital.child_enjoyment'], undefined, 'Use approved matter-specific wording. No sample clause is supplied.'),
    ])],
  },
  {
    id: 'schedule',
    label: 'Schedule Property',
    groups: [
      group('schedule-description', 'Schedule property description', [
        field('property-description', 'schedule.propertyDescription', 'Property description', 'textarea', true, ['schedule.property_description'], undefined, 'The fixed SCHEDULE heading is not editable.'),
      ]),
      group('schedule-boundaries', 'Property boundaries', [
        field('boundary-east', 'schedule.boundaryEast', 'East boundary', 'text', true, ['schedule.boundary_east']),
        field('boundary-west', 'schedule.boundaryWest', 'West boundary', 'text', true, ['schedule.boundary_west']),
        field('boundary-north', 'schedule.boundaryNorth', 'North boundary', 'text', true, ['schedule.boundary_north']),
        field('boundary-south', 'schedule.boundarySouth', 'South boundary', 'text', true, ['schedule.boundary_south']),
      ]),
    ],
  },
  {
    id: 'witnesses',
    label: 'Witnesses',
    groups: [group('attesting-witnesses', 'Attesting witnesses', [
      field('witness-1-name', 'witnesses.witness1Name', 'Witness 1 Name', 'text', false, ['witnesses.witness1Name'], undefined, 'This name appears below the fixed ATTESTING WITNESSES heading.'),
      field('witness-2-name', 'witnesses.witness2Name', 'Witness 2 Name', 'text', false, ['witnesses.witness2Name'], undefined, 'This name appears below the fixed ATTESTING WITNESSES heading.'),
      field('stamp-paper-space', 'witnesses.stampPaperSpace', 'Is there stamp paper space needed for execution?', 'yesno', false, [], undefined, 'When Yes, reserves a blank stamp-paper space at the top of Page 1.'),
    ])],
  },
];
