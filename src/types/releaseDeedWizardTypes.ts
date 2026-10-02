// Type definitions for the Release Deed wizard.
// This module contains state only. Legal wording and compilation belong to later phases.

export type ReleaseDeedTabId =
  | 'parties'
  | 'titleHistory'
  | 'consideration'
  | 'scheduleProperty'
  | 'witnessesSigning';

export type ReleaseDeedAcquisitionType =
  | 'bda_sale_deed'
  | 'private_sale_deed'
  | 'gift_deed'
  | 'inheritance'
  | 'court_decree';

export type ReleaseDeedModeOfDeath = 'intestate' | 'testate';
export type ReleaseDeedYesNo = 'yes' | 'no';

export type ReleaseDeedClauseLayout = import('./previewClauses').PreviewClauseLayout<{ id: string; text: string }>;

export interface ReleasorMember {
  id: string;
  salutation: string;
  name: string;
  relationPrefix: string;
  relativeName: string;
  secondaryRelation: string;
  age: string;
  address: string;
  relationshipToReleasee: string;
}

export interface ReleaseeMember {
  id: string;
  salutation: string;
  name: string;
  relationPrefix: string;
  relativeName: string;
  age: string;
  address: string;
}

export const DEFAULT_RELEASEE: ReleaseeMember = {
  id: 'releasee-1',
  salutation: '',
  name: '',
  relationPrefix: '',
  relativeName: '',
  age: '',
  address: '',
};

export interface ReleaseDeedWitness {
  id: string;
  name: string;
}

export const DEFAULT_RELEASE_DEED_WITNESSES: ReleaseDeedWitness[] = [
  { id: 'witness-1', name: '' },
  { id: 'witness-2', name: '' },
];

export const DEFAULT_RELEASOR: ReleasorMember = {
  id: 'releasor-1',
  salutation: '',
  name: '',
  relationPrefix: '',
  relativeName: '',
  secondaryRelation: '',
  age: '',
  address: '',
  relationshipToReleasee: '',
};

export interface ReleaseDeedWizardState {
  /** Persisted preview clause operations; source wording remains compiler-owned. */
  clauseLayout?: ReleaseDeedClauseLayout;
  // TAB 1: Parties
  executionDate: string;
  executionCity: string;
  releasors: ReleasorMember[];
  releaseeSalutation: string;
  releaseeName: string;
  releaseeRelationPrefix: string;
  releaseeRelativeName: string;
  releaseeAge: string;
  releaseeAddress: string;
  /** Optional to preserve compatibility with drafts saved before Releasee was repeatable. */
  releasees?: ReleaseeMember[];

  // TAB 2: Title History
  originalOwnerName: string;
  hasPriorOwnershipChain: boolean;
  acquisitionType: ReleaseDeedAcquisitionType | '';
  acquisitionDate: string;
  executingAuthority: string;
  docNumber: string;
  bookNumber: string;
  volumeNumber: string;
  pageNumbers: string;
  registrationDate: string;
  subRegistrarOffice: string;
  hasOriginalOwnerDeceased: boolean;
  deceasedOwnerName: string;
  dateOfDeath: string;
  modeOfDeath: ReleaseDeedModeOfDeath | '';
  khatadharName: string;
  khataMutationBasis: string;

  // TAB 3: Consideration and conditional recitals
  familyRelationshipNote: string;
  hasLitigation: boolean;
  priorInstrumentChallenged: string;
  trialCourtName: string;
  suitNumber: string;
  suitDismissalDate: string;
  appealNumber: string;
  appellateCourtName: string;
  mediationReferred: boolean;
  hasPropertyExchange: boolean;
  exchangePropertyDescription: string;
  lifeInterestGrantee: string;
  lifeInterestDuration: string;
  remainderBeneficiaries: string;
  hasMonetaryConsideration: boolean;
  monetaryAmount: string;
  monthlyMaintenance: string;
  maintenanceBeneficiary: string;
  maintenanceDuration: string;

  // TAB 4: Schedule Property
  siteNumber: string;
  stageBlock: string;
  layoutExtension: string;
  scheduleCity: string;
  propertyDescription: string;
  eastWestMeasure: string;
  northSouthMeasure: string;
  totalBuiltUpArea: string;
  boundaryEast: string;
  boundaryWest: string;
  boundaryNorth: string;
  boundarySouth: string;

  // TAB 5: Witnesses and signing
  /** Optional for compatibility with drafts saved before witness fields existed. */
  witnesses?: ReleaseDeedWitness[];
  includeStampPaper: ReleaseDeedYesNo;
  requiresEsign: boolean;
  esignMethod: 'aadhaar_mock' | 'manual';
}

export const DEFAULT_RELEASE_DEED_WIZARD_STATE: ReleaseDeedWizardState = {
  executionDate: '',
  executionCity: 'Bengaluru',
  releasors: [{ ...DEFAULT_RELEASOR }],
  releaseeSalutation: '',
  releaseeName: '',
  releaseeRelationPrefix: '',
  releaseeRelativeName: '',
  releaseeAge: '',
  releaseeAddress: '',

  originalOwnerName: '',
  hasPriorOwnershipChain: false,
  acquisitionType: '',
  acquisitionDate: '',
  executingAuthority: '',
  docNumber: '',
  bookNumber: '',
  volumeNumber: '',
  pageNumbers: '',
  registrationDate: '',
  subRegistrarOffice: '',
  hasOriginalOwnerDeceased: false,
  deceasedOwnerName: '',
  dateOfDeath: '',
  modeOfDeath: '',
  khatadharName: '',
  khataMutationBasis: '',

  familyRelationshipNote: '',
  hasLitigation: false,
  priorInstrumentChallenged: '',
  trialCourtName: '',
  suitNumber: '',
  suitDismissalDate: '',
  appealNumber: '',
  appellateCourtName: "Hon'ble High Court of Karnataka",
  mediationReferred: false,
  hasPropertyExchange: false,
  exchangePropertyDescription: '',
  lifeInterestGrantee: '',
  lifeInterestDuration: 'till her death',
  remainderBeneficiaries: '',
  hasMonetaryConsideration: false,
  monetaryAmount: '',
  monthlyMaintenance: '',
  maintenanceBeneficiary: '',
  maintenanceDuration: '',

  siteNumber: '',
  stageBlock: '',
  layoutExtension: '',
  scheduleCity: '',
  propertyDescription: '',
  eastWestMeasure: '',
  northSouthMeasure: '',
  totalBuiltUpArea: '',
  boundaryEast: '',
  boundaryWest: '',
  boundaryNorth: '',
  boundarySouth: '',

  includeStampPaper: 'no',
  witnesses: DEFAULT_RELEASE_DEED_WITNESSES.map(witness => ({ ...witness })),
  requiresEsign: false,
  esignMethod: 'manual',
};
