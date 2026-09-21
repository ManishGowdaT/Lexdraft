/** Dedicated code-authored Lease Agreement wizard state. */
export type LeaseAgreementTabId =
  | 'executionDetails'
  | 'lessorDetails'
  | 'lesseeDetails'
  | 'premisesAndTerms'
  | 'financialTerms'
  | 'scheduleAndWitnesses'
  | 'reviewPreview';

export interface LeaseExecution {
  executionDate: string;
}

export interface LeaseParty {
  fullName: string;
  /** Optional in the HTML wizard plan; the lessee source sample omits it. */
  relationLine?: string;
  age: string;
  address: string;
  mobile?: string;
}

export interface LeasePremises {
  premisesAddress: string;
  premisesComposition: string;
}

export interface LeaseTerm {
  termYears: string;
  occupationDate: string;
}

export interface PaymentInstallment {
  id: string;
  amount: number | '';
  /** Free text because the source uses multiple payment-method phrasings. */
  method: string;
  date: string;
}

export interface LeaseFinancials {
  /** Canonical total reused wherever the lease amount appears. */
  totalLeaseAmount: number | '';
  totalLeaseAmountWords: string;
  payments: PaymentInstallment[];
}

export interface LeaseUtilitiesClause {
  /** Include or omit the fixed source utilities wording. */
  useStandardUtilitiesClause: boolean;
  /** Additional clauses supplied by the parties for this agreement. */
  additionalClauses: LeaseAdditionalClause[];
}

export interface LeaseAdditionalClause {
  id: string;
  text: string;
}

export interface LeaseSchedule {
  buildingDescription: string;
  eastWestMeasurement: string;
  northSouthMeasurement: string;
  boundaryEast: string;
  boundaryWest: string;
  boundaryNorth: string;
  boundarySouth: string;
}

export interface LeaseWitness {
  id: string;
  name: string;
}

export interface LeaseWizardState {
  execution: LeaseExecution;
  lessor: LeaseParty;
  lessee: LeaseParty;
  premises: LeasePremises;
  term: LeaseTerm;
  financials: LeaseFinancials;
  utilities: LeaseUtilitiesClause;
  schedule: LeaseSchedule;
  /** The planned wizard supports zero, one, or two witnesses. */
  witnesses: LeaseWitness[];
}

/** All input values begin empty; no source-sample parties, amounts, dates, or addresses. */
export const DEFAULT_LEASE_STATE: LeaseWizardState = {
  execution: { executionDate: '' },
  lessor: { fullName: '', relationLine: '', age: '', address: '', mobile: '' },
  lessee: { fullName: '', relationLine: '', age: '', address: '', mobile: '' },
  premises: { premisesAddress: '', premisesComposition: '' },
  term: { termYears: '', occupationDate: '' },
  financials: { totalLeaseAmount: '', totalLeaseAmountWords: '', payments: [] },
  utilities: { useStandardUtilitiesClause: false, additionalClauses: [] },
  schedule: {
    buildingDescription: '',
    eastWestMeasurement: '',
    northSouthMeasurement: '',
    boundaryEast: '',
    boundaryWest: '',
    boundaryNorth: '',
    boundarySouth: '',
  },
  witnesses: [],
};
