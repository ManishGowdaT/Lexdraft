import type { WizardGroup, WizardQuestion, WizardTab } from '../../types/houseWizardTypes';
import type { LeaseAgreementTabId, LeaseWizardState, PaymentInstallment } from '../../types/leaseAgreementWizardTypes';

export const LEASE_AGREEMENT_TEMPLATE_ID = 'tpl_lease_agreement';

type LeaseQuestion = WizardQuestion<LeaseWizardState>;
type QuestionType = LeaseQuestion['type'];

const q = (
  id: string,
  label: string,
  type: QuestionType = 'text',
  required = true,
  placeholder?: string,
  helpText?: string,
  options?: LeaseQuestion['options'],
): LeaseQuestion => ({ id, label, type, required, placeholder, helpText, options });

const PARTY_HONORIFIC_OPTIONS = ['Sri.', 'Smt.', 'Mr.', 'Mrs.', 'Ms.'].map(value => ({ value, label: value }));
const PARTY_RELATION_OPTIONS = ['S/o', 'W/o', 'D/o', 'C/o'].map(value => ({ value, label: value }));

const group = (id: string, title: string, questions: LeaseQuestion[]): WizardGroup<LeaseWizardState> => ({ id, title, questions });

/** Field labels, control types, and requiredness for the code-authored Lease Agreement workflow. */
export const LEASE_AGREEMENT_WIZARD_TABS: WizardTab<LeaseWizardState, LeaseAgreementTabId>[] = [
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
    id: 'lessorDetails',
    label: 'Lessor Details',
    groups: [
      group('lessor', 'Lessor details', [
        q('lessor.salutation', 'Salutation', 'select', false, undefined, undefined, PARTY_HONORIFIC_OPTIONS),
        q('lessor.fullName', 'Lessor full legal name'),
        q('lessor.relationType', 'Relation type', 'select', false, undefined, undefined, PARTY_RELATION_OPTIONS),
        q('lessor.relationName', "Relative's name", 'text', false),
        q('lessor.age', 'Lessor age'),
        q('lessor.address', 'Lessor address', 'textarea'),
        q('lessor.mobile', 'Lessor mobile number (optional)', 'text', false),
      ]),
    ],
  },
  {
    id: 'lesseeDetails',
    label: 'Lessee Details',
    groups: [
      group('lessee', 'Lessee details', [
        q('lessee.salutation', 'Salutation', 'select', false, undefined, undefined, PARTY_HONORIFIC_OPTIONS),
        q('lessee.fullName', 'Lessee full legal name'),
        q('lessee.relationType', 'Relation type', 'select', false, undefined, undefined, PARTY_RELATION_OPTIONS),
        q('lessee.relationName', "Relative's name", 'text', false),
        q('lessee.age', 'Lessee age'),
        q('lessee.address', 'Lessee address', 'textarea'),
        q('lessee.mobile', 'Lessee mobile number (optional)', 'text', false),
      ]),
    ],
  },
  {
    id: 'premisesAndTerms',
    label: 'Premises & Lease Terms',
    groups: [
      group('premises', 'Premises', [
        q('premises.premisesAddress', 'House / premises address', 'textarea', true, undefined, 'Used in the recitals and again in the Schedule.'),
        q('premises.premisesComposition', 'Lease premises composition', 'textarea', true, undefined, 'Describe the rooms, facilities, and floor included in the lease.'),
      ]),
      group('lease-term', 'Lease term and possession', [
        q('term.termYears', 'Lease term (years)'),
        q('term.occupationDate', 'Occupation date', 'date'),
      ]),
    ],
  },
  {
    id: 'financialTerms',
    label: 'Financial Terms',
    groups: [
      group('financials', 'Lease amount', [
        q('financials.totalLeaseAmount', 'Total lease amount', 'number'),
        q('financials.totalLeaseAmountWords', 'Total amount in words'),
      ]),
      group('payments', 'Payment installments', [
        q('financials.payments', 'Payment installments', 'repeater', true, undefined, 'Add at least one installment. Each entry includes an amount, method, and date; the list has no fixed upper count.'),
      ]),
      group('utilities', 'Utilities and additional clauses', [
        q('utilities.useStandardUtilitiesClause', 'Include the standard electricity, water, and motor-charge clause', 'checkbox', false, undefined, 'Includes or omits the fixed clause shown in the source agreement.'),
        q('utilities.additionalClauses', 'Additional clauses', 'repeater', false, undefined, 'Add any other agreed clause. Each non-empty clause is added as a numbered term in the agreement.'),
      ]),
    ],
  },
  {
    id: 'scheduleAndWitnesses',
    label: 'Schedule & Witnesses',
    groups: [
      group('schedule', 'Schedule property', [
        q('schedule.buildingDescription', 'Building, fittings, and amenities description', 'textarea'),
        q('schedule.eastWestMeasurement', 'East-to-West measurement'),
        q('schedule.northSouthMeasurement', 'North-to-South measurement'),
        q('schedule.boundaryEast', 'East boundary'),
        q('schedule.boundaryWest', 'West boundary'),
        q('schedule.boundaryNorth', 'North boundary'),
        q('schedule.boundarySouth', 'South boundary'),
      ]),
      group('witnesses', 'Witnesses', [
        q('witnesses', 'Witness names', 'repeater', true, undefined, 'Add at least one witness. Add more witnesses as required.'),
      ]),
      group('stamp-paper', 'Execution', [
        q('execution.stampPaperSpace', 'Is there stamp paper space needed for execution?', 'yesno', false, undefined, 'When Yes, reserves a blank stamp-paper space at the top of Page 1.'),
      ]),
    ],
  },
  {
    id: 'reviewPreview',
    label: 'Review / Preview',
    groups: [],
  },
];

export interface LeaseAgreementValidationIssue {
  field: string;
  code: 'required' | 'invalid_date' | 'invalid_age' | 'invalid_amount' | 'too_long';
  message: string;
}

const MAX_TEXT_LENGTH = 3000;

function readPath(state: LeaseWizardState, path: string): unknown {
  return path.split('.').reduce<unknown>((value, segment) => {
    if (value === null || typeof value !== 'object') return undefined;
    return (value as Record<string, unknown>)[segment];
  }, state);
}

function isEmpty(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function addLongTextIssues(value: unknown, path: string, issues: LeaseAgreementValidationIssue[]): void {
  if (typeof value === 'string') {
    if (value.length > MAX_TEXT_LENGTH) {
      issues.push({ field: path, code: 'too_long', message: 'This field must be 3,000 characters or fewer.' });
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      const itemId = item && typeof item === 'object' && 'id' in item ? String((item as { id: unknown }).id) : String(index);
      addLongTextIssues(item, path ? `${path}.${itemId}` : itemId, issues);
    });
    return;
  }
  if (value && typeof value === 'object') {
    Object.entries(value as Record<string, unknown>).forEach(([key, nested]) => addLongTextIssues(nested, path ? `${path}.${key}` : key, issues));
  }
}

function validatePositiveAmount(value: unknown, field: string, label: string, issues: LeaseAgreementValidationIssue[]): void {
  if (isEmpty(value)) return; // The generic required check reports missing amounts once.
  const amount = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    issues.push({ field, code: 'invalid_amount', message: `${label} must be a number greater than zero.` });
  }
}

function validatePayment(payment: PaymentInstallment, issues: LeaseAgreementValidationIssue[]): void {
  const base = `financials.payments.${payment.id}`;
  if (isEmpty(payment.amount)) {
    issues.push({ field: `${base}.amount`, code: 'required', message: 'Installment amount is required.' });
  } else {
    validatePositiveAmount(payment.amount, `${base}.amount`, 'Installment amount', issues);
  }
  if (isEmpty(payment.method)) {
    issues.push({ field: `${base}.method`, code: 'required', message: 'Payment method is required.' });
  }
  if (isEmpty(payment.date)) {
    issues.push({ field: `${base}.date`, code: 'required', message: 'Payment date is required.' });
  } else if (!isIsoDate(payment.date)) {
    issues.push({ field: `${base}.date`, code: 'invalid_date', message: 'Payment date must be a valid date.' });
  }
}

/** Validates the nested Lease Agreement state without mutating or normalizing it. */
export function validateLeaseAgreementState(state: LeaseWizardState): LeaseAgreementValidationIssue[] {
  const issues: LeaseAgreementValidationIssue[] = [];

  for (const tab of LEASE_AGREEMENT_WIZARD_TABS) {
    for (const item of tab.groups.flatMap(entry => entry.questions)) {
      const value = readPath(state, String(item.id));
      if (item.type === 'repeater') continue; // Repeaters have structured field-level checks below.

      if (item.required && isEmpty(value)) {
        issues.push({ field: String(item.id), code: 'required', message: `${item.label} is required.` });
        continue;
      }

      if (item.type === 'date' && !isEmpty(value) && (typeof value !== 'string' || !isIsoDate(value))) {
        issues.push({ field: String(item.id), code: 'invalid_date', message: `${item.label} must be a valid date.` });
      }

      if ((item.id === 'lessor.age' || item.id === 'lessee.age') && !isEmpty(value)) {
        const age = String(value).trim();
        if (!/^\d{1,3}$/.test(age) || Number(age) < 1) {
          issues.push({ field: String(item.id), code: 'invalid_age', message: 'Age must be a whole number greater than zero.' });
        }
      }

      if (item.id === 'financials.totalLeaseAmount') {
        validatePositiveAmount(value, String(item.id), item.label, issues);
      }
    }
  }

  const payments = state.financials.payments;
  if (payments.length === 0) {
    issues.push({ field: 'financials.payments', code: 'required', message: 'Add at least one payment installment.' });
  }
  payments.forEach(payment => validatePayment(payment, issues));

  if (state.witnesses.length === 0) {
    issues.push({ field: 'witnesses', code: 'required', message: 'Add at least one witness.' });
  }
  state.witnesses.forEach((witness, index) => {
    if (!witness.name.trim()) {
      issues.push({ field: `witnesses.${witness.id}.name`, code: 'required', message: `Witness ${index + 1} name is required.` });
    }
  });

  addLongTextIssues(state, '', issues);
  return issues;
}
