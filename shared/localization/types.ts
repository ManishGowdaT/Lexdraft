/**
 * shared/localization/types.ts
 *
 * Single source of truth for supported document languages.
 * Imported by both the frontend (Vite/React) and backend (Node/Express).
 *
 * ADDING A NEW LANGUAGE:
 *   1. Add a new entry to the DocumentLanguage enum below.
 *   2. Add translations for it in templates.ts and houseRental.ts.
 *   3. No other core business logic changes are required.
 */

// --- Supported Language Registry ---

/** Production-supported document language codes (ISO 639-1). */
export const DocumentLanguage = {
  EN: 'en',
  KN: 'kn',
} as const;

export type DocumentLanguage = (typeof DocumentLanguage)[keyof typeof DocumentLanguage];

/** Human-readable display labels for each language. */
export const LANGUAGE_LABELS: Record<DocumentLanguage, string> = {
  [DocumentLanguage.EN]: 'English',
  [DocumentLanguage.KN]: 'ಕನ್ನಡ (Kannada)'
};

/** All production-supported language codes as an array. */
export const SUPPORTED_LANGUAGES: DocumentLanguage[] = Object.values(DocumentLanguage);

// --- Version-Aware Translation Types ---

export interface TemplateVersionTranslation {
  title: string;
  contentTemplate: string;
}

export type TemplateTranslationMap = Record<
  string,
  Record<string, Partial<Record<DocumentLanguage, TemplateVersionTranslation>>>
>;

// --- House Rental Wizard Translation Types ---

export interface HouseRentalStrings {
  docTitle: string;
  preambleThis: string;
  preambleDesc: string;
  preambleBetween: string;
  partyLandlordRole: string;
  partyTenantRole: string;
  partyCollective: string;
  partyAnd: string;
  consideration: string;
  headingLeasedProperty: string;
  headingTerm: string;
  headingRent: string;
  headingRentalDeposit: string;
  headingQuietEnjoyment: string;
  headingLandlordImprovements: string;
  headingTenantImprovements: string;
  headingAttorneyFees: string;
  headingGoverningLaw: string;
  headingSeverability: string;
  headingAmendmentOfLease: string;
  headingAssignmentAndSubletting: string;
  headingMaintenance: string;
  headingCareAndUse: string;
  headingRulesAndRegulations: string;
  headingAdditionalCharges: string;
  headingPropertyManager: string;
  headingInspectionReport: string;
  headingGuarantor: string;
  headingAddressForNotice: string;
  headingGeneralProvisions: string;
  stampBadge: string;
  stampNote: string;
  utilElectricity: string;
  utilWater: string;
  utilSanitation: string;
  utilDrainage: string;
  utilAC: string;
  utilPropertyTax: string;
  utilStorage: string;
  utilPaidBy: string;
  utilLandlord: string;
  utilTenant: string;
  roleLandlord: string;
  roleTenant: string;
  roleGuarantor: string;
  execHeading: string;
  execLandlordLabel: string;
  execTenantLabel: string;
  execWitnessLabel: string;
  execSignLabel: string;
  execDateLabel: string;
  execPrintLabel: string;
  execWitness1Label: string;
  execWitness2Label: string;
  clausePropertyDescription: string;
  clausePropertyPhoto: string;
  clauseNoOtherOccupants: string;
  clauseOtherOccupants: string;
  clauseGuests: string;
  clausePetsAllowed: string;
  clausePetsWithConsent: string;
  clausePetsNone: string;
  clauseSmokingAllowed: string;
  clauseSmokingNone: string;
  clauseFurnished: string;
  clauseLeaseFixed: string;
  clauseLeasePeriodic: string;
  clauseBreach: string;
  clauseTerminationNotice: string;
  clauseEntryNotice: string;
  clauseRentAmount: string;
  clauseRentPayment: string;
  clauseBankDetails: string;
  clauseDepositAmount: string;
  clauseDepositReturn: string;
  clauseDepositDeductions: string;
  clauseDepositNoRent: string;
  clauseDepositDeadline: string;
  clauseQuietEnjoyment: string;
  clauseLandlordImprovements: string;
  clauseTenantImprovements: string;
  subTenantImproveA: string;
  subTenantImproveB: string;
  subTenantImproveC: string;
  subTenantImproveD: string;
  subTenantImproveE: string;
  subTenantImproveF: string;
  clauseAttorneyFees: string;
  clauseGoverningLaw: string;
  clauseSeverabilityAct: string;
  clauseSeverabilityInvalid: string;
  clauseAmendment: string;
  clauseSublettingYes: string;
  clauseSublettingNo: string;
  clauseMaintenanceTenant: string;
  clauseMaintenanceLandlord: string;
  clauseCareNotify: string;
  clauseCareIllegal: string;
  clauseCareHealth: string;
  clauseCareAbsence: string;
  clauseCareSurrender: string;
  clauseCareLocks: string;
  clauseRulesAndRegs: string;
  clauseAdditionalCharges: string;
  clausePropertyManager: string;
  clauseInspectionReport: string;
  clauseInspectionBasisDeposit: string;
  clauseInspectionBasisCondition: string;
  clauseGuarantor: string;
  clauseNoticesTenant: string;
  clauseNoticesLandlord: string;
  subNoticeName: string;
  subNoticePhone: string;
  subNoticeEmail: string;
  subNoticePostTermAddr: string;
  subNoticeAddress: string;
  clauseGeneralWholeLease: string;
  clauseGeneralTime: string;
  clauseGeneralBothParties: string;
  clauseGeneralHeadings: string;
  clauseGeneralCurrency: string;
  clauseGeneralHeldOver: string;
  clauseGeneralNotices: string;
  clauseGeneralCounterparts: string;
  clauseGeneralEntireAgreement: string;
  clauseGeneralWaiver?: string;
  clauseGeneralHeirs?: string;
  clauseGeneralAdditionalRent?: string;
  clauseGeneralLocks?: string;
  clauseGeneralInterpretation?: string;
  clauseGeneralIndemnification?: string;
  clauseGeneralLandlordLiability?: string;
  clauseGeneralGuestResponsibility?: string;
  headingAdditionalProvisions?: string;
  subDepositA: string;
  subDepositB: string;
  subDepositC: string;
  subDepositD: string;
  subDepositE: string;
  subDepositF: string;
  subDepositG: string;
  subDepositH: string;
  subDepositI: string;
  subDepositJ: string;
  periodMonth: string;
  periodWeek: string;
  periodDay: string;
}

export type HouseRentalTranslationMap = Record<
  string,
  Partial<Record<DocumentLanguage, HouseRentalStrings>>
>;

export type FallbackPolicy = 'optional' | 'mandatory';

export function resolveTranslation<T>(
  map: Partial<Record<DocumentLanguage, T>>,
  language: DocumentLanguage,
  policy: FallbackPolicy = 'optional',
  contextLabel = 'translation'
): T {
  if (map[language]) return map[language]!;
  if (policy === 'optional' && map[DocumentLanguage.EN]) return map[DocumentLanguage.EN]!;
  throw new Error(
    `[Localization] No approved ${contextLabel} found for language "${language}". ` +
    `Fallback to English is not permitted for mandatory legal content.`
  );
}
