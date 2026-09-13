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

export interface PaymentInstallment {
  id: string;
  amount: number;
  amountInWords: string;
  chequeNumber: string;
  date: string;
  bank: string;
}

export const DEFAULT_PAYMENT_INSTALLMENT: PaymentInstallment = {
  id: 'payment-1',
  amount: 0,
  amountInWords: '',
  chequeNumber: '',
  date: '',
  bank: '',
};

export interface AgreementOfSaleWizardState {
  // TAB 1: Parties
  executionDate: string;
  executionCity: string;
  vendorSalutation: string;
  vendorName: string;
  vendorRelationPrefix: string;
  vendorRelativeName: string;
  vendorAge: number;
  vendorAddress: string;
  purchaserSalutation: string;
  purchaserName: string;
  purchaserRelationPrefix: string;
  purchaserRelativeName: string;
  purchaserAge: number;
  purchaserAddress: string;

  // TAB 2: Title History
  originalOwnerName: string;
  originalOwnerDeathDate: string;
  titleAcquisitionNarrative: string;
  priorAgreementNarrative: string;
  successionNarrative: string;

  // TAB 3: Sale Consideration & Payment Schedule
  totalSaleConsideration: number;
  advanceReceivedToDate: number;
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
}

export const DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE: AgreementOfSaleWizardState = {
  executionDate: new Date().toISOString().split('T')[0],
  executionCity: 'Bangalore',
  vendorSalutation: 'Smt.',
  vendorName: '',
  vendorRelationPrefix: 'W/o',
  vendorRelativeName: '',
  vendorAge: 0,
  vendorAddress: '',
  purchaserSalutation: 'Sri',
  purchaserName: '',
  purchaserRelationPrefix: 'S/o',
  purchaserRelativeName: '',
  purchaserAge: 0,
  purchaserAddress: '',

  originalOwnerName: '',
  originalOwnerDeathDate: '',
  titleAcquisitionNarrative: '',
  priorAgreementNarrative: '',
  successionNarrative: '',

  totalSaleConsideration: 0,
  advanceReceivedToDate: 0,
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
};
