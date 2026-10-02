/** Dedicated code-authored Gift Deed wizard state. Kept separate from Release Deed. */
export type GiftDeedTabId = 'parties' | 'titleHistory' | 'transaction' | 'propertySchedule' | 'witnessesSigning';
export type GiftDeedGenderProfile = 'female' | 'male' | 'neutral' | '';
export type GiftDeedYesNo = 'yes' | 'no' | '';
export type GiftDeedWitnessCount = '0' | '1' | '2';
export type GiftDeedClauseLayout = import('./previewClauses').PreviewClauseLayout<{ id: string; text: string }>;

export interface GiftDeedWitness {
  id: string;
  name: string;
  address: string;
}

export interface GiftDeedPartyMember {
  id: string;
  salutation: string;
  name: string;
  gender: GiftDeedGenderProfile;
  relationPrefix: string;
  relativeName: string;
  age: string;
  address: string;
}

export interface GiftDeedWizardState {
  /** Persisted operative-clause ordering and inserted text for preview/export. */
  clauseLayout?: GiftDeedClauseLayout;
  executionDate: string;
  executionCity: string;
  donorSalutation: string;
  donorName: string;
  donorGender: GiftDeedGenderProfile;
  donorParentRelation: string;
  donorParentName: string;
  donorAge: string;
  donorAddress: string;
  /** Optional collection keeps documents created before party repeaters compatible. */
  donors?: GiftDeedPartyMember[];
  doneeSalutation: string;
  doneeName: string;
  doneeGender: GiftDeedGenderProfile;
  doneeRelationPrefix: string;
  doneeRelationPersonName: string;
  doneeAge: string;
  doneeAddress: string;
  /** Optional collection keeps documents created before party repeaters compatible. */
  donees?: GiftDeedPartyMember[];
  includeRelationshipRecital: boolean;
  relationshipToDonor: string;
  includePropertyNatureRecital: boolean;
  propertyNatureRecital: string;
  priorSaleDeedDate: string;
  priorRegistrationDate: string;
  priorDocumentNumber: string;
  priorBookNumber: string;
  priorPageNumbers: string;
  priorVolumeNumber: string;
  priorSubRegistrarOffice: string;
  houseListNumber: string;
  siteNumbers: string;
  propertyVillage: string;
  propertyHobli: string;
  propertyTaluk: string;
  propertyDistrictCity: string;
  eastWestMeasurement: string;
  northSouthMeasurement: string;
  totalArea: string;
  builtDescription: string;
  waterFacility: string;
  electricityFacility: string;
  sanitaryFacility: string;
  boundaryEast: string;
  boundaryWest: string;
  boundaryNorth: string;
  boundarySouth: string;
  possessionHandedOver: GiftDeedYesNo;
  originalDocumentsHandedOver: GiftDeedYesNo;
  witnessCount: GiftDeedWitnessCount;
  witness1Name: string;
  witness1Address: string;
  witness2Name: string;
  witness2Address: string;
  /** Repeatable witnesses; legacy scalar fields and count remain synchronized for compatibility. */
  witnesses?: GiftDeedWitness[];
  draftedBy: string;
  stampPaperSpace: GiftDeedYesNo;
}

/** No client/property sample values are used as wizard defaults. */
export const DEFAULT_GIFT_DEED_WIZARD_STATE: GiftDeedWizardState = {
  executionDate: '', executionCity: '',
  donorSalutation: '',
  donorName: '', donorGender: '', donorParentRelation: '', donorParentName: '', donorAge: '', donorAddress: '',
  doneeSalutation: '',
  doneeName: '', doneeGender: '', doneeRelationPrefix: '', doneeRelationPersonName: '', doneeAge: '', doneeAddress: '',
  includeRelationshipRecital: false, relationshipToDonor: '',
  includePropertyNatureRecital: false, propertyNatureRecital: '',
  priorSaleDeedDate: '', priorRegistrationDate: '', priorDocumentNumber: '', priorBookNumber: '', priorPageNumbers: '', priorVolumeNumber: '', priorSubRegistrarOffice: '',
  houseListNumber: '', siteNumbers: '', propertyVillage: '', propertyHobli: '', propertyTaluk: '', propertyDistrictCity: '',
  eastWestMeasurement: '', northSouthMeasurement: '', totalArea: '', builtDescription: '', waterFacility: '', electricityFacility: '', sanitaryFacility: '',
  boundaryEast: '', boundaryWest: '', boundaryNorth: '', boundarySouth: '',
  possessionHandedOver: '', originalDocumentsHandedOver: '', witnessCount: '2',
  witness1Name: '', witness1Address: '', witness2Name: '', witness2Address: '', draftedBy: '', stampPaperSpace: 'no',
};
