import {
  MORTGAGE_FIELD_STATE_PATHS,
  MORTGAGE_WITNESS_FIELD_STATE_PATHS,
  type MortgageCanonicalFieldId,
  type MortgageWizardFieldId,
  type MortgageWizardStatePath,
  type MortgageWizardState,
} from '../../types/mortgageDeedWizardTypes';

export { MORTGAGE_DEED_TEMPLATE_ID } from '../../../shared/agreementTemplateIds';

export type MortgageSourceFieldType = 'text' | 'select' | 'number' | 'currency' | 'date' | 'multiline';
export type MortgageControlType = 'text' | 'select' | 'number' | 'currency' | 'date' | 'textarea' | 'yesno';
export type MortgageValidationRule =
  | 'required'
  | 'execution_day'
  | 'execution_month'
  | 'execution_year'
  | 'positive_integer'
  | 'positive_number'
  | 'positive_decimal'
  | 'calendar_date';

export interface MortgageQuestion {
  id: MortgageWizardFieldId;
  statePath: MortgageWizardStatePath;
  label: string;
  sourceType: MortgageSourceFieldType;
  controlType: MortgageControlType;
  required: boolean;
  validation: readonly MortgageValidationRule[];
  options?: readonly { value: string; label: string }[];
  helpText?: string;
}

export interface MortgageWizardSection {
  id: 'execution' | 'mortgagor' | 'mortgagee' | 'propertyOwnership' | 'loanRepayment' | 'propertySchedule' | 'witnesses' | 'review';
  label: string;
  questions: readonly MortgageQuestion[];
  informational?: boolean;
}

export type MortgageValidationIssueCode =
  | 'required'
  | 'invalid_execution_day'
  | 'invalid_execution_month'
  | 'invalid_execution_year'
  | 'invalid_execution_date'
  | 'invalid_age'
  | 'invalid_amount'
  | 'invalid_interest_rate'
  | 'invalid_date';

export interface MortgageValidationIssue {
  field: MortgageWizardFieldId;
  code: MortgageValidationIssueCode;
  message: string;
}

const sourceTypes: Record<MortgageCanonicalFieldId, MortgageSourceFieldType> = {
  'execution.day': 'text',
  'execution.month': 'text',
  'execution.year': 'text',
  'mortgagor.full_name': 'text',
  'mortgagor.title': 'select',
  'mortgagor.relation_type': 'select',
  'mortgagor.relation_name': 'text',
  'mortgagor.occupation': 'text',
  'mortgagor.age_years': 'number',
  'mortgagor.address': 'multiline',
  'mortgagee.title': 'select',
  'mortgagee.full_name': 'text',
  'mortgagee.relation_type': 'select',
  'mortgagee.relation_name': 'text',
  'mortgagee.occupation': 'text',
  'mortgagee.age_years': 'number',
  'mortgagee.address': 'multiline',
  'property.number': 'text',
  'property.name': 'text',
  'property.location': 'text',
  'property.acquisition_mode': 'text',
  'loan.purpose': 'text',
  'loan.amount_numeric': 'currency',
  'loan.amount_words': 'text',
  'repayment.due_date': 'date',
  'interest.rate': 'text',
  'interest.day': 'text',
  'interest.month': 'text',
  'repayment.installment_day': 'text',
  'insurance.cover_amount': 'currency',
  'property.measurement': 'text',
  'property.boundary_east': 'text',
  'property.boundary_west': 'text',
  'property.boundary_south': 'text',
  'property.boundary_north': 'text',
  'property.market_value_numeric': 'currency',
  'property.market_value_words': 'text',
};

const titleOptions = [
  { value: 'Sri.', label: 'Sri.' },
  { value: 'Smt.', label: 'Smt.' },
  { value: 'Mr.', label: 'Mr.' },
  { value: 'Mrs.', label: 'Mrs.' },
  { value: 'Ms.', label: 'Ms.' },
] as const;

const relationOptions = [
  { value: 'S/o.', label: 'S/o.' },
  { value: 'W/o.', label: 'W/o.' },
  { value: 'D/o.', label: 'D/o.' },
  { value: 'C/o.', label: 'C/o.' },
] as const;

function question(
  id: MortgageCanonicalFieldId,
  label: string,
  controlType: MortgageControlType,
  validation: readonly MortgageValidationRule[] = ['required'],
  options?: MortgageQuestion['options'],
  helpText?: string,
): MortgageQuestion {
  return {
    id,
    statePath: MORTGAGE_FIELD_STATE_PATHS[id],
    label,
    sourceType: sourceTypes[id],
    controlType,
    required: true,
    validation,
    ...(options ? { options } : {}),
    ...(helpText ? { helpText } : {}),
  };
}

function witnessQuestion(id: 'witnesses.witness1_name' | 'witnesses.witness2_name', label: string): MortgageQuestion {
  return {
    id,
    statePath: MORTGAGE_WITNESS_FIELD_STATE_PATHS[id],
    label,
    sourceType: 'text',
    controlType: 'text',
    required: true,
    validation: ['required'],
  };
}

export const MORTGAGE_WIZARD_SECTIONS: readonly MortgageWizardSection[] = [
  {
    id: 'execution',
    label: 'Execution Details',
    questions: [
      question('execution.day', 'Execution date', 'date', ['required']),
    ],
  },
  {
    id: 'mortgagor',
    label: 'Mortgagor Details',
    questions: [
      question('mortgagor.title', 'Salutation', 'select', ['required'], titleOptions),
      question('mortgagor.full_name', 'Full name', 'text'),
      question('mortgagor.relation_type', 'Relation type', 'select', ['required'], relationOptions),
      question('mortgagor.relation_name', "Relative's name", 'text'),
      question('mortgagor.occupation', 'Mortgagor occupation', 'text'),
      question('mortgagor.age_years', 'Mortgagor age (years)', 'number', ['required', 'positive_integer']),
      question('mortgagor.address', 'Mortgagor address', 'textarea'),
    ],
  },
  {
    id: 'mortgagee',
    label: 'Mortgagee Details',
    questions: [
      question('mortgagee.title', 'Salutation', 'select', ['required'], titleOptions),
      question('mortgagee.full_name', 'Full name', 'text'),
      question('mortgagee.relation_type', 'Relation type', 'select', ['required'], relationOptions),
      question('mortgagee.relation_name', "Relative's name", 'text'),
      question('mortgagee.occupation', 'Mortgagee occupation', 'text'),
      question('mortgagee.age_years', 'Mortgagee age (years)', 'number', ['required', 'positive_integer']),
      question('mortgagee.address', 'Mortgagee address', 'textarea'),
    ],
  },
  {
    id: 'propertyOwnership',
    label: 'Property & Ownership',
    questions: [
      question('property.number', 'Property number', 'text', ['required'], undefined, 'This value is reused in the recital and Schedule.'),
      question('property.name', 'Property name / known as', 'text'),
      question('property.location', 'Property location', 'text'),
      question('property.acquisition_mode', 'How the property was acquired', 'text'),
    ],
  },
  {
    id: 'loanRepayment',
    label: 'Loan & Repayment',
    questions: [
      question('loan.purpose', 'Purpose of borrowing', 'text'),
      question('loan.amount_numeric', 'Loan / mortgage amount (numeric)', 'currency', ['required', 'positive_number'], undefined, 'Enter the amount once; repeated principal amounts use this value.'),
      question('loan.amount_words', 'Loan / mortgage amount (in words)', 'text', ['required'], undefined, 'Enter the written amount separately. It is not generated from the numeric amount.'),
      question('repayment.due_date', 'Repayment due date', 'date', ['required', 'calendar_date']),
      question('interest.rate', 'Interest rate', 'text', ['required', 'positive_decimal'], undefined, 'Enter a positive rate, such as 12 or 12.5%. The source field is text; the value will be validated as numeric.'),
      question('interest.day', 'Interest day', 'text'),
      question('interest.month', 'Interest month', 'text'),
      question('repayment.installment_day', 'Monthly installment day', 'text'),
      question('insurance.cover_amount', 'Insurance cover amount', 'currency', ['required', 'positive_number']),
    ],
  },
  {
    id: 'propertySchedule',
    label: 'Property Schedule',
    questions: [
      question('property.measurement', 'Property measurement', 'text'),
      question('property.boundary_east', 'East boundary', 'text'),
      question('property.boundary_west', 'West boundary', 'text'),
      question('property.boundary_south', 'South boundary', 'text'),
      question('property.boundary_north', 'North boundary', 'text'),
      question('property.market_value_numeric', 'Market value (numeric)', 'currency', ['required', 'positive_number']),
      question('property.market_value_words', 'Market value (in words)', 'text'),
    ],
  },
  {
    id: 'witnesses',
    label: 'Witnesses',
    questions: [
      witnessQuestion('witnesses.witness1_name', 'Witness 1 name'),
      witnessQuestion('witnesses.witness2_name', 'Witness 2 name'),
      {
        id: 'witnesses.stamp_paper_space', statePath: MORTGAGE_WITNESS_FIELD_STATE_PATHS['witnesses.stamp_paper_space'],
        label: 'Is there stamp paper space needed for execution?', sourceType: 'text', controlType: 'yesno',
        required: false, validation: [], helpText: 'When Yes, reserves a blank stamp-paper space at the top of Page 1.',
      },
    ],
  },
  {
    id: 'review',
    label: 'Review / Preview',
    questions: [],
    informational: true,
  },
];

const monthNumbers: Record<string, number> = {
  january: 1, jan: 1,
  february: 2, feb: 2,
  march: 3, mar: 3,
  april: 4, apr: 4,
  may: 5,
  june: 6, jun: 6,
  july: 7, jul: 7,
  august: 8, aug: 8,
  september: 9, sep: 9,
  october: 10, oct: 10,
  november: 11, nov: 11,
  december: 12, dec: 12,
};

function parseExecutionMonth(value: string): number | null {
  const normalized = value.trim().toLowerCase().replace(/\.$/, '');
  if (/^\d{1,2}$/.test(normalized)) {
    const numeric = Number(normalized);
    return numeric >= 1 && numeric <= 12 ? numeric : null;
  }
  return monthNumbers[normalized] ?? null;
}

function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= daysInMonth[month - 1];
}

function readStatePath(state: MortgageWizardState, path: MortgageWizardStatePath): unknown {
  return path.split('.').reduce<unknown>((current, key) => {
    if (current === null || typeof current !== 'object') return undefined;
    return (current as Record<string, unknown>)[key];
  }, state);
}

function fieldValue(state: MortgageWizardState, field: MortgageWizardFieldId): unknown {
  const path = field in MORTGAGE_FIELD_STATE_PATHS
    ? MORTGAGE_FIELD_STATE_PATHS[field as MortgageCanonicalFieldId]
    : MORTGAGE_WITNESS_FIELD_STATE_PATHS[field as keyof typeof MORTGAGE_WITNESS_FIELD_STATE_PATHS];
  return readStatePath(state, path);
}

function isEmpty(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
}

function issue(field: MortgageWizardFieldId, code: MortgageValidationIssueCode, message: string): MortgageValidationIssue {
  return { field, code, message };
}

/** Pure semantic validation; values are inspected but never normalized or mutated. */
export function validateMortgageWizardState(state: MortgageWizardState): MortgageValidationIssue[] {
  const issues: MortgageValidationIssue[] = [];

  for (const questionItem of MORTGAGE_WIZARD_SECTIONS.flatMap(section => section.questions)) {
    const value = fieldValue(state, questionItem.id);
    if (questionItem.required && isEmpty(value)) {
      issues.push(issue(questionItem.id, 'required', `${questionItem.label} is required.`));
      continue;
    }

    if (isEmpty(value)) continue;
    for (const rule of questionItem.validation) {
      if (rule === 'required') continue;
      if (rule === 'positive_integer') {
        if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
          issues.push(issue(questionItem.id, 'invalid_age', `${questionItem.label} must be a whole number greater than zero.`));
        }
      } else if (rule === 'positive_number') {
        if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
          issues.push(issue(questionItem.id, 'invalid_amount', `${questionItem.label} must be a finite number greater than zero.`));
        }
      } else if (rule === 'positive_decimal') {
        const text = String(value).trim().replace(/\s*%$/, '');
        const numeric = /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(text) ? Number(text) : NaN;
        if (!Number.isFinite(numeric) || numeric <= 0) {
          issues.push(issue(questionItem.id, 'invalid_interest_rate', `${questionItem.label} must be a positive numeric rate.`));
        }
      } else if (rule === 'calendar_date' && (typeof value !== 'string' || !isValidCalendarDate(value))) {
        issues.push(issue(questionItem.id, 'invalid_date', `${questionItem.label} must be a valid date.`));
      } else if (rule === 'execution_day' && !/^\d{1,2}$/.test(String(value).trim())) {
        issues.push(issue(questionItem.id, 'invalid_execution_day', 'Execution day must be a number from 1 to 31.'));
      } else if (rule === 'execution_month' && parseExecutionMonth(String(value)) === null) {
        issues.push(issue(questionItem.id, 'invalid_execution_month', 'Enter a month number, full English month name, or common English month abbreviation.'));
      } else if (rule === 'execution_year' && !/^\d{4}$/.test(String(value).trim())) {
        issues.push(issue(questionItem.id, 'invalid_execution_year', 'Execution year must contain four digits.'));
      } else if (rule === 'execution_year' && Number(String(value).trim()) < 1) {
        issues.push(issue(questionItem.id, 'invalid_execution_year', 'Execution year must be greater than zero.'));
      }
    }
  }

  const dayText = state.execution.day.trim();
  const monthNumber = parseExecutionMonth(state.execution.month);
  const yearText = state.execution.year.trim();
  if (!state.execution.month.trim()) issues.push(issue('execution.month', 'required', 'Execution month is required.'));
  else if (monthNumber === null) issues.push(issue('execution.month', 'invalid_execution_month', 'Enter a month number, full English month name, or common English month abbreviation.'));
  if (!yearText) issues.push(issue('execution.year', 'required', 'Execution year is required.'));
  else if (!/^\d{4}$/.test(yearText) || Number(yearText) < 1) issues.push(issue('execution.year', 'invalid_execution_year', 'Execution year must contain four digits and be greater than zero.'));
  if (dayText && (!/^\d{1,2}$/.test(dayText) || Number(dayText) < 1 || Number(dayText) > 31)) {
    issues.push(issue('execution.day', 'invalid_execution_day', 'Execution date must form a valid calendar date.'));
  }
  if (dayText && monthNumber !== null && yearText && /^\d{4}$/.test(yearText) && /^\d{1,2}$/.test(dayText)) {
    const day = Number(dayText);
    const year = Number(yearText);
    const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const lastDay = daysInMonth[monthNumber - 1];
    if (day < 1 || day > lastDay) {
      issues.push(issue('execution.day', 'invalid_execution_date', 'Execution day, month, and year must form a valid calendar date.'));
    }
  }

  return issues;
}

/** Returns only validation issues for one section; review has no editable fields. */
export function validateMortgageSection(
  state: MortgageWizardState,
  sectionId: MortgageWizardSection['id'],
): MortgageValidationIssue[] {
  const section = MORTGAGE_WIZARD_SECTIONS.find(item => item.id === sectionId);
  if (!section || section.questions.length === 0) return [];
  const sectionFields = new Set(section.questions.map(item => item.id));
  return validateMortgageWizardState(state).filter(item => sectionFields.has(item.field));
}
