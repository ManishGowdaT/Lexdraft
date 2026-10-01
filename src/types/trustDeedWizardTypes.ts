/** Canonical execution details for the Trust Deed wizard. */
export interface TrustExecution {
  executionDate: string;
}

/** One Trust Deed author; signature text is derived from fullName when rendered. */
export interface TrustAuthor {
  title: string;
  fullName: string;
  relationType: string;
  relationName: string;
  address: string;
}

export interface TrustCorpus {
  amountNumeric: number;
  amountWords: string;
}

export interface TrustSetup {
  name: string;
  officeAddress: string;
}

export interface TrustGovernance {
  minTrustees: number;
  maxTrustees: number;
  meetingIntervalMonths: number;
  noticeDays: number;
  quorumNumber: number;
}

/** A controlled approved accounting-period wording choice, not free text. */
export interface TrustAccountingPeriod {
  useStandardPeriod: boolean;
}

/** One of the five fixed trustee signature lines on the source document. */
export interface TrustTrusteeSignature {
  slot: 1 | 2 | 3 | 4 | 5;
  name: string;
}

export interface TrustWitness {
  slot: 1 | 2;
  name: string;
}

export interface TrustWizardState {
  /** Persisted operative-clause ordering and inserted text for preview/export. */
  clauseLayout?: import('./previewClauses').PreviewClauseLayout<{ id: string; text: string }>;
  stampPaperSpace: 'yes' | 'no';
  execution: TrustExecution;
  author1: TrustAuthor;
  author2: TrustAuthor;
  corpus: TrustCorpus;
  trust: TrustSetup;
  governance: TrustGovernance;
  accountingPeriod: TrustAccountingPeriod;
  /** Filled entries are limited to the five fixed signature slots. */
  trusteeSignatures: TrustTrusteeSignature[];
  /** The source document has exactly two witness signature lines. */
  witnesses: TrustWitness[];
}

/** Empty, sample-free Trust Deed state. Witness slots match the two fixed lines. */
export const DEFAULT_TRUST_STATE: TrustWizardState = {
  stampPaperSpace: 'no',
  execution: {
    executionDate: '',
  },
  author1: {
    title: '',
    fullName: '',
    relationType: '',
    relationName: '',
    address: '',
  },
  author2: {
    title: '',
    fullName: '',
    relationType: '',
    relationName: '',
    address: '',
  },
  corpus: {
    amountNumeric: 0,
    amountWords: '',
  },
  trust: {
    name: '',
    officeAddress: '',
  },
  governance: {
    minTrustees: 0,
    maxTrustees: 0,
    meetingIntervalMonths: 0,
    noticeDays: 0,
    quorumNumber: 0,
  },
  accountingPeriod: {
    useStandardPeriod: true,
  },
  trusteeSignatures: [],
  witnesses: [
    { slot: 1, name: '' },
    { slot: 2, name: '' },
  ],
};
