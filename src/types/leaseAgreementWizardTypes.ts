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
  stampPaperSpace: 'yes' | 'no';
}

export interface LeaseParty {
  /** Optional direct honorific selection; kept optional for older saved drafts. */
  salutation?: string;
  fullName: string;
  /** Legacy combined relationship field retained for previously saved drafts. */
  relationLine?: string;
  relationType?: string;
  relationName?: string;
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

/** Persisted preview clause ordering. Original legal text remains compiler-owned. */
export type LeaseClauseLayout = import('./previewClauses').PreviewClauseLayout<{ id: string; text: string }>;

export interface LeaseWizardState {
  execution: LeaseExecution;
  /** Legacy single-party values remain canonical for older saved drafts. */
  lessor: LeaseParty;
  lessee: LeaseParty;
  /** Optional expanded lists; when present, index 0 mirrors the legacy value. */
  lessors?: LeaseParty[];
  lessees?: LeaseParty[];
  premises: LeasePremises;
  term: LeaseTerm;
  financials: LeaseFinancials;
  utilities: LeaseUtilitiesClause;
  schedule: LeaseSchedule;
  /** One or more witnesses; legacy drafts may still contain an empty list. */
  witnesses: LeaseWitness[];
  /** Optional for backward compatibility with drafts created before preview editing. */
  clauseLayout?: LeaseClauseLayout;
}

/** All input values begin empty; no source-sample parties, amounts, dates, or addresses. */
export const DEFAULT_LEASE_STATE: LeaseWizardState = {
  execution: { executionDate: '', stampPaperSpace: 'no' },
  lessor: { salutation: '', fullName: '', relationLine: '', relationType: '', relationName: '', age: '', address: '', mobile: '' },
  lessee: { salutation: '', fullName: '', relationLine: '', relationType: '', relationName: '', age: '', address: '', mobile: '' },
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
