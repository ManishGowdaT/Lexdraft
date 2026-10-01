import type { WizardGroup, WizardQuestion, WizardTab } from '../../types/houseWizardTypes';
import type { TrustWizardState } from '../../types/trustDeedWizardTypes';

export const TRUST_DEED_TEMPLATE_ID = 'tpl_trust_deed';

export type TrustTabId =
  | 'executionDetails'
  | 'authors'
  | 'corpusTrustSetup'
  | 'governance'
  | 'accountingPeriod'
  | 'trusteesWitnesses'
  | 'reviewPreview';

/** Stable paths into the nested state, including one-based fixed slot IDs. */
export type TrustFieldPath =
  | 'execution.executionDate'
  | 'stampPaperSpace'
  | 'author1.title'
  | 'author1.fullName'
  | 'author1.relationType'
  | 'author1.relationName'
  | 'author1.address'
  | 'author2.title'
  | 'author2.fullName'
  | 'author2.relationType'
  | 'author2.relationName'
  | 'author2.address'
  | 'corpus.amountNumeric'
  | 'corpus.amountWords'
  | 'trust.name'
  | 'trust.officeAddress'
  | 'governance.minTrustees'
  | 'governance.maxTrustees'
  | 'governance.meetingIntervalMonths'
  | 'governance.noticeDays'
  | 'governance.quorumNumber'
  | 'accountingPeriod.useStandardPeriod'
  | 'trusteeSignatures.1.name'
  | 'trusteeSignatures.2.name'
  | 'trusteeSignatures.3.name'
  | 'trusteeSignatures.4.name'
  | 'trusteeSignatures.5.name'
  | 'witnesses.1.name'
  | 'witnesses.2.name';

/**
 * Trust-specific presentation metadata consumed by the later wizard UI.
 * `staticText` supports fixed approved wording; `readOnly` prevents exposing
 * an unconfigured legal variant as editable free text or an unsafe toggle.
 */
export type TrustQuestion = Omit<WizardQuestion<TrustWizardState>, 'id'> & {
  id: TrustFieldPath;
  staticText?: string;
  readOnly?: boolean;
};

type TrustWizardGroup = Omit<WizardGroup<TrustWizardState>, 'questions'> & {
  questions: TrustQuestion[];
};

type TrustWizardTab = Omit<WizardTab<TrustWizardState, TrustTabId>, 'groups'> & {
  groups: TrustWizardGroup[];
};

const q = (
  id: TrustFieldPath,
  label: string,
  type: TrustQuestion['type'] = 'text',
  required = true,
  placeholder?: string,
  helpText?: string,
  extra: Pick<TrustQuestion, 'staticText' | 'readOnly' | 'options'> = {},
): TrustQuestion => ({ id, label, type, required, placeholder, helpText, ...extra });

const PARTY_HONORIFIC_OPTIONS = ['Sri.', 'Smt.', 'Mr.', 'Mrs.', 'Ms.'].map(value => ({ value, label: value }));
const PARTY_RELATION_OPTIONS = ['S/o.', 'W/o.', 'D/o.', 'C/o.'].map(value => ({ value, label: value }));

const group = (id: string, title: string, questions: TrustQuestion[]): TrustWizardGroup => ({
  id,
  title,
  questions,
});

/** Form metadata for the Trust Deed; no rendering or validation occurs here. */
export const TRUST_DEED_WIZARD_TABS: TrustWizardTab[] = [
  {
    id: 'executionDetails',
    label: 'Execution Details',
    groups: [
      group('execution', 'Execution details', [
        q('execution.executionDate', 'Execution date', 'date'),
      ]),
    ],
  },
  {
    id: 'authors',
    label: 'Authors of the Trust',
    groups: [
      group('author1', 'Author 1', [
        q('author1.title', 'Salutation', 'select', true, undefined, undefined, { options: PARTY_HONORIFIC_OPTIONS }),
        q('author1.fullName', 'Full name'),
        q('author1.relationType', 'Relation type', 'select', true, undefined, undefined, { options: PARTY_RELATION_OPTIONS }),
        q('author1.relationName', "Relative's name"),
        q('author1.address', 'Author 1 address', 'textarea'),
      ]),
      group('author2', 'Author 2', [
        q('author2.title', 'Salutation', 'select', true, undefined, undefined, { options: PARTY_HONORIFIC_OPTIONS }),
        q('author2.fullName', 'Full name'),
        q('author2.relationType', 'Relation type', 'select', true, undefined, undefined, { options: PARTY_RELATION_OPTIONS }),
        q('author2.relationName', "Relative's name"),
        q('author2.address', 'Author 2 address', 'textarea'),
      ]),
    ],
  },
  {
    id: 'corpusTrustSetup',
    label: 'Corpus & Trust Setup',
    groups: [
      group('corpus', 'Corpus amount', [
        q('corpus.amountNumeric', 'Corpus amount (numeric)', 'number'),
        q('corpus.amountWords', 'Corpus amount (in words)'),
      ]),
      group('trust', 'Trust details', [
        q('trust.name', 'Trust name'),
        q('trust.officeAddress', 'Trust office address', 'textarea', true, undefined,
          'This canonical multiline address is used at both source occurrences.'),
      ]),
    ],
  },
  {
    id: 'governance',
    label: 'Governance Settings',
    groups: [
      group('trusteeCounts', 'Trustee counts', [
        q('governance.minTrustees', 'Minimum number of trustees', 'number'),
        q('governance.maxTrustees', 'Maximum number of trustees', 'number'),
      ]),
      group('meetings', 'Meetings and quorum', [
        q('governance.meetingIntervalMonths', 'Meeting interval (months)', 'number'),
        q('governance.noticeDays', 'Meeting notice (days)', 'number'),
        q('governance.quorumNumber', 'Quorum number', 'number'),
      ]),
    ],
  },
  {
    id: 'accountingPeriod',
    label: 'Accounting Period',
    groups: [
      group('accountingPeriod', 'Approved accounting-period wording', [
        q(
          'accountingPeriod.useStandardPeriod',
          'Standard accounting period',
          'readonly',
          true,
          undefined,
          'This is a controlled clause variant. No alternate wording is configured, so users cannot edit or disable it here.',
          {
            staticText: '1 st April to the 31st March of next year.',
            readOnly: true,
          },
        ),
      ]),
    ],
  },
  {
    id: 'trusteesWitnesses',
    label: 'Trustees & Witnesses',
    groups: [
      group('trusteeSignatures', 'Trustee signature names', [
        q('trusteeSignatures.1.name', 'Trustee signature name 1', 'text', false),
        q('trusteeSignatures.2.name', 'Trustee signature name 2', 'text', false),
        q('trusteeSignatures.3.name', 'Trustee signature name 3', 'text', false),
        q('trusteeSignatures.4.name', 'Trustee signature name 4', 'text', false),
        q('trusteeSignatures.5.name', 'Trustee signature name 5', 'text', false),
      ]),
      group('witnesses', 'Attesting witnesses', [
        q('witnesses.1.name', 'Witness 1 name'),
        q('witnesses.2.name', 'Witness 2 name'),
      ]),
      group('stampPaper', 'Execution', [
        q('stampPaperSpace', 'Is there stamp paper space needed for execution?', 'yesno', false, undefined, 'When Yes, reserves a blank stamp-paper space at the top of Page 1.'),
      ]),
    ],
  },
  {
    id: 'reviewPreview',
    label: 'Review / Preview',
    groups: [],
  },
];
