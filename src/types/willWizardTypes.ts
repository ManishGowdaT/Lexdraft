/**
 * Typed state for the Will wizard. This module contains data shape/defaults only;
 * validation, UI, and document rendering belong to later implementation phases.
 *
 * The beneficiary collection deliberately generalizes the field map's literal
 * `beneficiary.0.*` entries into a repeater, as specified by the phased plan.
 */

/** The approved source currently derives he/she forms from this profile. */
export type WillPronounProfile = 'male' | 'female' | '';

export interface WillExecution {
  /** Canonical date; written and numeric document occurrences are derived. */
  date: string;
  place: string;
}

export interface WillTestator {
  title: string;
  fullName: string;
  relationshipType: string;
  relationshipName: string;
  ageYears: string;
  address: string;
  /** Internal source for derived pronouns; never a separate pronoun input. */
  pronounProfile: WillPronounProfile;
}

export interface WillGuardian {
  title: string;
  fullName: string;
  relationshipType: string;
  relationshipName: string;
  address: string;
  relationshipToTestator: string;
}

export interface WillBeneficiary {
  /** Stable client-side key for repeater rows; contains no personal data. */
  id: string;
  fullName: string;
  relationshipLine: string;
  ageYears: string;
  /** Explicitly entered; do not infer minor status from age. */
  isMinor: boolean;
  guardian?: WillGuardian;
}

export interface WillRecitals {
  /** Approved variable legal wording; no default wording is supplied here. */
  childBackground: string;
  guardianAppointment: string;
  propertyAcquisition: string;
  childEnjoyment: string;
}

export interface WillSchedule {
  propertyDescription: string;
  boundaryEast: string;
  boundaryWest: string;
  boundaryNorth: string;
  boundarySouth: string;
}

export interface WillWitnesses {
  witness1Name: string;
  witness2Name: string;
  stampPaperSpace: 'yes' | 'no';
}

export interface WillWitnessEntry {
  id: string;
  name: string;
}

export interface WillWizardState {
  /** Persisted ordering and inserted provisions shown in the Will preview. */
  clauseLayout?: import('./previewClauses').PreviewClauseLayout<{ id: string; text: string }>;
  execution: WillExecution;
  testator: WillTestator;
  beneficiaries: WillBeneficiary[];
  recitals: WillRecitals;
  schedule: WillSchedule;
  witnesses: WillWitnesses;
  /** Optional repeatable witness rows; legacy witness1Name/witness2Name remain compatible. */
  witnessEntries?: WillWitnessEntry[];
}

/** Blank, sample-free state. The UI can add the first beneficiary in a later phase. */
export const DEFAULT_WILL_STATE: WillWizardState = {
  execution: {
    date: '',
    place: '',
  },
  testator: {
    title: '',
    fullName: '',
    relationshipType: '',
    relationshipName: '',
    ageYears: '',
    address: '',
    pronounProfile: '',
  },
  beneficiaries: [],
  recitals: {
    childBackground: '',
    guardianAppointment: '',
    propertyAcquisition: '',
    childEnjoyment: '',
  },
  schedule: {
    propertyDescription: '',
    boundaryEast: '',
    boundaryWest: '',
    boundaryNorth: '',
    boundarySouth: '',
  },
  witnesses: {
    witness1Name: '',
    witness2Name: '',
    stampPaperSpace: 'no',
  },
};
