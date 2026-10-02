/** Dedicated canonical state for the Simple Mortgage Deed wizard. */
export interface MortgageExecution {
  day: string;
  month: string;
  year: string;
}

export interface MortgageParty {
  id?: string;
  title: string;
  fullName: string;
  relationType: string;
  relationName: string;
  occupation: string;
  ageYears: number | null;
  address: string;
}

export interface MortgageWitness {
  id: string;
  name: string;
}

export interface MortgageProperty {
  number: string;
  name: string;
  location: string;
  acquisitionMode: string;
  measurement: string;
  boundaryEast: string;
  boundaryWest: string;
  boundarySouth: string;
  boundaryNorth: string;
  marketValueNumeric: number | null;
  marketValueWords: string;
}

export interface MortgageLoan {
  purpose: string;
  amountNumeric: number | null;
  amountWords: string;
}

export interface MortgageRepayment {
  dueDate: string;
  installmentDay: string;
}

export interface MortgageInterest {
  rate: string;
  day: string;
  month: string;
}

export interface MortgageInsurance {
  coverAmount: number | null;
}

export interface MortgageWitnesses {
  witness1Name: string;
  witness2Name: string;
  stampPaperSpace: 'yes' | 'no';
}

export interface MortgageWizardState {
  /** Persisted operative-clause ordering and inserted text for preview/export. */
  clauseLayout?: import('./previewClauses').PreviewClauseLayout<{ id: string; text: string }>;
  execution: MortgageExecution;
  mortgagor: MortgageParty;
  /** Optional party collections preserve compatibility with existing single-party drafts. */
  mortgagors?: MortgageParty[];
  mortgagee: MortgageParty;
  mortgagees?: MortgageParty[];
  property: MortgageProperty;
  loan: MortgageLoan;
  repayment: MortgageRepayment;
  interest: MortgageInterest;
  insurance: MortgageInsurance;
  witnesses: MortgageWitnesses;
  /** Optional witness list; legacy witness1Name/witness2Name remain readable. */
  witnessEntries?: MortgageWitness[];
}

/**
 * Canonical semantic inputs from mortgage_deed_field_map.json.
 * Repeated PDF occurrences intentionally do not appear as separate IDs.
 */
export const MORTGAGE_CANONICAL_FIELD_IDS = [
  'execution.day',
  'execution.month',
  'execution.year',
  'mortgagor.full_name',
  'mortgagor.title',
  'mortgagor.relation_type',
  'mortgagor.relation_name',
  'mortgagor.occupation',
  'mortgagor.age_years',
  'mortgagor.address',
  'mortgagee.title',
  'mortgagee.full_name',
  'mortgagee.relation_type',
  'mortgagee.relation_name',
  'mortgagee.occupation',
  'mortgagee.age_years',
  'mortgagee.address',
  'property.number',
  'property.name',
  'property.location',
  'property.acquisition_mode',
  'loan.purpose',
  'loan.amount_numeric',
  'loan.amount_words',
  'repayment.due_date',
  'interest.rate',
  'interest.day',
  'interest.month',
  'repayment.installment_day',
  'insurance.cover_amount',
  'property.measurement',
  'property.boundary_east',
  'property.boundary_west',
  'property.boundary_south',
  'property.boundary_north',
  'property.market_value_numeric',
  'property.market_value_words',
] as const;

export type MortgageCanonicalFieldId = typeof MORTGAGE_CANONICAL_FIELD_IDS[number];

/** Additional wizard-only names; these do not occur in the source field map. */
export const MORTGAGE_WITNESS_FIELD_IDS = ['witnesses.witness1_name', 'witnesses.witness2_name', 'witnesses.stamp_paper_space'] as const;
export type MortgageWitnessFieldId = typeof MORTGAGE_WITNESS_FIELD_IDS[number];
export type MortgageWizardFieldId = MortgageCanonicalFieldId | MortgageWitnessFieldId;

export type MortgageStatePath =
  | `execution.${keyof MortgageExecution}`
  | `mortgagor.${keyof MortgageParty}`
  | `mortgagee.${keyof MortgageParty}`
  | `property.${keyof MortgageProperty}`
  | `loan.${keyof MortgageLoan}`
  | `repayment.${keyof MortgageRepayment}`
  | `interest.${keyof MortgageInterest}`
  | `insurance.${keyof MortgageInsurance}`;

export type MortgageWitnessStatePath = `witnesses.${keyof MortgageWitnesses}`;
export type MortgageWizardStatePath = MortgageStatePath | MortgageWitnessStatePath;

export const MORTGAGE_WITNESS_FIELD_STATE_PATHS: Record<MortgageWitnessFieldId, MortgageWitnessStatePath> = {
  'witnesses.witness1_name': 'witnesses.witness1Name',
  'witnesses.witness2_name': 'witnesses.witness2Name',
  'witnesses.stamp_paper_space': 'witnesses.stampPaperSpace',
};

/** Exhaustive bridge from the source JSON's snake_case IDs to canonical state. */
export const MORTGAGE_FIELD_STATE_PATHS: Record<MortgageCanonicalFieldId, MortgageStatePath> = {
  'execution.day': 'execution.day',
  'execution.month': 'execution.month',
  'execution.year': 'execution.year',
  'mortgagor.full_name': 'mortgagor.fullName',
  'mortgagor.title': 'mortgagor.title',
  'mortgagor.relation_type': 'mortgagor.relationType',
  'mortgagor.relation_name': 'mortgagor.relationName',
  'mortgagor.occupation': 'mortgagor.occupation',
  'mortgagor.age_years': 'mortgagor.ageYears',
  'mortgagor.address': 'mortgagor.address',
  'mortgagee.title': 'mortgagee.title',
  'mortgagee.full_name': 'mortgagee.fullName',
  'mortgagee.relation_type': 'mortgagee.relationType',
  'mortgagee.relation_name': 'mortgagee.relationName',
  'mortgagee.occupation': 'mortgagee.occupation',
  'mortgagee.age_years': 'mortgagee.ageYears',
  'mortgagee.address': 'mortgagee.address',
  'property.number': 'property.number',
  'property.name': 'property.name',
  'property.location': 'property.location',
  'property.acquisition_mode': 'property.acquisitionMode',
  'loan.purpose': 'loan.purpose',
  'loan.amount_numeric': 'loan.amountNumeric',
  'loan.amount_words': 'loan.amountWords',
  'repayment.due_date': 'repayment.dueDate',
  'interest.rate': 'interest.rate',
  'interest.day': 'interest.day',
  'interest.month': 'interest.month',
  'repayment.installment_day': 'repayment.installmentDay',
  'insurance.cover_amount': 'insurance.coverAmount',
  'property.measurement': 'property.measurement',
  'property.boundary_east': 'property.boundaryEast',
  'property.boundary_west': 'property.boundaryWest',
  'property.boundary_south': 'property.boundarySouth',
  'property.boundary_north': 'property.boundaryNorth',
  'property.market_value_numeric': 'property.marketValueNumeric',
  'property.market_value_words': 'property.marketValueWords',
};

/** No client, party, property, or loan sample values are used as defaults. */
export const DEFAULT_MORTGAGE_STATE: MortgageWizardState = {
  execution: { day: '', month: '', year: '' },
  mortgagor: {
    title: '',
    fullName: '',
    relationType: '',
    relationName: '',
    occupation: '',
    ageYears: null,
    address: '',
  },
  mortgagee: {
    title: '',
    fullName: '',
    relationType: '',
    relationName: '',
    occupation: '',
    ageYears: null,
    address: '',
  },
  property: {
    number: '',
    name: '',
    location: '',
    acquisitionMode: '',
    measurement: '',
    boundaryEast: '',
    boundaryWest: '',
    boundarySouth: '',
    boundaryNorth: '',
    marketValueNumeric: null,
    marketValueWords: '',
  },
  loan: { purpose: '', amountNumeric: null, amountWords: '' },
  repayment: { dueDate: '', installmentDay: '' },
  interest: { rate: '', day: '', month: '' },
  insurance: { coverAmount: null },
  witnesses: { witness1Name: '', witness2Name: '', stampPaperSpace: 'no' },
};
