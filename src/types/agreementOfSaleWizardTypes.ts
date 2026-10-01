// Type definitions for the Agreement of Sale Wizard.
// Shared wizard schema types are re-exported from the House Rental type module
// so the wizard system continues to use one configuration-shape definition.

export type {
  WizardQuestion,
  WizardGroup,
  WizardTab,
  DocumentClause,
} from './houseWizardTypes';

export type AgreementOfSaleTabId =
  | 'parties'
  | 'titleHistory'
  | 'considerationPayment'
  | 'scheduleProperty'
  | 'witnessesSigning';

export type PaymentMethod = 'cheque' | 'dd' | 'neft' | 'cash';

export type AgreementOfSaleClauseLayout = import('./previewClauses').PreviewClauseLayout<{ id: string; text: string }>;

export interface PaymentInstallment {
  id: string;
  paymentMethod: PaymentMethod;
  amount: number;
  amountInWords: string;
  amountInWordsByLanguage?: Partial<Record<'en' | 'kn', string>>;
  /** Cheque No. / DD No. / UTR / Transaction Ref — not used for cash */
  instrumentNumber: string;
  date: string;
  bank: string;
}

export const DEFAULT_PAYMENT_INSTALLMENT: PaymentInstallment = {
  id: 'payment-1',
  paymentMethod: 'cheque',
  amount: 0,
  amountInWords: '',
  instrumentNumber: '',
  date: '',
  bank: '',
};

export interface AgreementOfSaleWizardState {
  /** Persisted preview clause operations; original legal wording stays in the compiler template. */
  clauseLayout?: AgreementOfSaleClauseLayout;
  // TAB 1: Parties
  executionDate: string;
  executionCity: string;
  vendorSalutation: string;
  vendorName: string;
  vendorRelationPrefix: string;
  vendorRelativeName: string;
  vendorAge: number;
  vendorPronoun: string;
  vendorAddress: string;
  purchaserSalutation: string;
  purchaserName: string;
  purchaserRelationPrefix: string;
  purchaserRelativeName: string;
  purchaserAge: number;
  purchaserPronoun: string;
  purchaserAddress: string;

  // TAB 2: Title History — narrative fields + per-WHEREAS include toggles
  // include* defaults to true so existing saved documents are unaffected.
  includePropertyOwnershipNarrative: boolean;
  propertyOwnershipNarrative: string;
  includeTitleAcquisitionNarrative: boolean;
  titleAcquisitionNarrative: string;
  includePriorAgreementNarrative: boolean;
  priorAgreementNarrative: string;
  includeExtendedAgreementNarrative: boolean;
  extendedAgreementNarrative: string;
  includeFamilyAgreementNarrative: boolean;
  familyAgreementNarrative: string;
  includeSuccessionNarrative: boolean;
  successionNarrative: string;
  includeFreshAgreementNarrative: boolean;
  freshAgreementNarrative: string;
  includeAdditionalPaymentNarrative: boolean;
  additionalPaymentNarrative: string;

  // TAB 3: Sale Consideration & Payment Schedule
  totalSaleConsideration: number;
  totalSaleConsiderationInWords: string;
  totalSaleConsiderationInWordsByLanguage?: Partial<Record<'en' | 'kn', string>>;
  advanceReceivedToDate: number;
  advanceReceivedInWords: string;
  advanceReceivedInWordsByLanguage?: Partial<Record<'en' | 'kn', string>>;
  paymentInstallments: PaymentInstallment[];

  // TAB 4: Schedule Property
  surveyNumber: string;
  extentDescription: string;
  village: string;
  hobli: string;
  taluk: string;
  district: string;
  boundaryEast: string;
  boundaryWest: string;
  boundaryNorth: string;
  boundarySouth: string;

  // TAB 5: Witnesses & Signing
  witness1Name: string;
  witness1Address: string;
  witness2Name: string;
  witness2Address: string;
  stampPaperSpace: 'yes' | 'no';
  requiresEsign: boolean;
  esignMethod: 'aadhaar_mock' | 'manual';
}

export const DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE: AgreementOfSaleWizardState = {
  executionDate: '',
  executionCity: 'Bangalore',
  vendorSalutation: '',
  vendorName: '',
  vendorRelationPrefix: '',
  vendorRelativeName: '',
  vendorAge: 0,
  vendorPronoun: '',
  vendorAddress: '',
  purchaserSalutation: '',
  purchaserName: '',
  purchaserRelationPrefix: '',
  purchaserRelativeName: '',
  purchaserAge: 0,
  purchaserPronoun: '',
  purchaserAddress: '',

  includePropertyOwnershipNarrative: true,
  propertyOwnershipNarrative: '',
  includeTitleAcquisitionNarrative: true,
  titleAcquisitionNarrative: '',
  includePriorAgreementNarrative: true,
  priorAgreementNarrative: '',
  includeExtendedAgreementNarrative: false,
  extendedAgreementNarrative: '',
  includeFamilyAgreementNarrative: false,
  familyAgreementNarrative: '',
  includeSuccessionNarrative: true,
  successionNarrative: '',
  includeFreshAgreementNarrative: false,
  freshAgreementNarrative: '',
  includeAdditionalPaymentNarrative: false,
  additionalPaymentNarrative: '',

  totalSaleConsideration: 0,
  totalSaleConsiderationInWords: '',
  advanceReceivedToDate: 0,
  advanceReceivedInWords: '',
  paymentInstallments: [{ ...DEFAULT_PAYMENT_INSTALLMENT }],

  surveyNumber: '',
  extentDescription: '',
  village: '',
  hobli: '',
  taluk: '',
  district: '',
  boundaryEast: '',
  boundaryWest: '',
  boundaryNorth: '',
  boundarySouth: '',

  witness1Name: '',
  witness1Address: '',
  witness2Name: '',
  witness2Address: '',
  stampPaperSpace: 'no',
  requiresEsign: false,
  esignMethod: 'manual',
};
