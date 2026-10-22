import type { WillTabId } from '../config/agreements/willConfig';
import type { WillWizardState } from '../types/willWizardTypes';
import { validateAgreementInputs } from '../../shared/clientIntake/agreementInputValidation';
import { WILL_WIZARD_TABS } from '../config/agreements/willConfig';

export interface WillValidationIssue {
  path: string;
  tabId: WillTabId;
  message: string;
}

const isBlank = (value: string): boolean => !value.trim();

const isValidIsoDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

const validateAge = (value: string): boolean => /^\d+$/.test(value.trim()) && Number.isSafeInteger(Number(value)) && Number(value) > 0;

/** Pure validation for the Will wizard. It does not infer legal facts or mutate state. */
export function validateWillState(state: WillWizardState): WillValidationIssue[] {
  const issues: WillValidationIssue[] = [];
  const required = (path: string, tabId: WillTabId, label: string, value: string) => {
    if (isBlank(value)) issues.push({ path, tabId, message: `${label} is required.` });
  };

  if (isBlank(state.execution.date)) {
    issues.push({ path: 'execution.date', tabId: 'execution', message: 'Execution date is required.' });
  } else if (!isValidIsoDate(state.execution.date)) {
    issues.push({ path: 'execution.date', tabId: 'execution', message: 'Enter a valid execution date.' });
  }
  required('execution.place', 'execution', 'Place of execution', state.execution.place);

  required('testator.title', 'testator', 'Testator title', state.testator.title);
  required('testator.fullName', 'testator', 'Testator full name', state.testator.fullName);
  required('testator.relationshipType', 'testator', 'Testator relationship type', state.testator.relationshipType);
  required('testator.relationshipName', 'testator', 'Testator relationship name', state.testator.relationshipName);
  if (!validateAge(state.testator.ageYears)) {
    issues.push({ path: 'testator.ageYears', tabId: 'testator', message: 'Enter the testator’s age as a whole number greater than zero.' });
  }
  required('testator.address', 'testator', 'Testator address', state.testator.address);
  if (state.beneficiaries.length === 0) {
    issues.push({ path: 'beneficiaries', tabId: 'beneficiaries', message: 'Add at least one beneficiary.' });
  }
  state.beneficiaries.forEach((beneficiary) => {
    const base = `beneficiaries.${beneficiary.id}`;
    required(`${base}.fullName`, 'beneficiaries', 'Beneficiary full name', beneficiary.fullName);
    required(`${base}.relationshipLine`, 'beneficiaries', 'Beneficiary relationship', beneficiary.relationshipLine);
    if (!validateAge(beneficiary.ageYears)) {
      issues.push({ path: `${base}.ageYears`, tabId: 'beneficiaries', message: 'Enter the beneficiary’s age as a whole number greater than zero.' });
    }
  });

  required('recitals.childBackground', 'recitals', 'Child / background recital', state.recitals.childBackground);
  required('recitals.propertyAcquisition', 'recitals', 'Property acquisition recital', state.recitals.propertyAcquisition);
  required('recitals.childEnjoyment', 'recitals', 'Beneficiary enjoyment recital', state.recitals.childEnjoyment);

  required('schedule.propertyDescription', 'schedule', 'Property description', state.schedule.propertyDescription);
  required('schedule.boundaryEast', 'schedule', 'East boundary', state.schedule.boundaryEast);
  required('schedule.boundaryWest', 'schedule', 'West boundary', state.schedule.boundaryWest);
  required('schedule.boundaryNorth', 'schedule', 'North boundary', state.schedule.boundaryNorth);
  required('schedule.boundarySouth', 'schedule', 'South boundary', state.schedule.boundarySouth);

  for (const issue of validateAgreementInputs('will', state)) {
    const tab = WILL_WIZARD_TABS.find(t => t.label === issue.section);
    let path = issue.path;
    path = path.replace(/^beneficiaries\.(\d+)\./, (_, index: string) => `beneficiaries.${state.beneficiaries[Number(index)]?.id ?? index}.`);
    if (tab) issues.push({ path, tabId: tab.id, message: issue.message });
  }
  return issues;
}

export function validateWillThroughTab(state: WillWizardState, tabIndex: number): WillValidationIssue[] {
  const tabOrder: WillTabId[] = ['execution', 'testator', 'beneficiaries', 'recitals', 'schedule', 'witnesses'];
  const lastIndex = Math.max(0, Math.min(tabIndex, tabOrder.length - 1));
  const allowed = new Set(tabOrder.slice(0, lastIndex + 1));
  return validateWillState(state).filter((issue) => allowed.has(issue.tabId));
}
