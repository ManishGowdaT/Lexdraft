import { validateAgreementInputs } from '../../shared/clientIntake/agreementInputValidation';
import type { AgreementKey } from '../../shared/clientIntake/types';

/** Adapt stable mapping paths to each existing wizard's error keys; no state mutation. */
export function agreementInputErrors(agreement: AgreementKey, state: unknown, sections?: string[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of validateAgreementInputs(agreement, state)) {
    if (sections && !sections.includes(issue.section)) continue;
    let path = issue.path;
    if (agreement === 'trust') path = path.replace(/\.fullName$/, '.full_name').replace(/\.relationName$/, '.relation_name');
    if (agreement === 'mortgage') path = path.replace(/\.fullName$/, '.full_name').replace(/\.relationName$/, '.relation_name').replace(/\.ageYears$/, '.age_years');
    errors[path] = issue.message;
    if (!issue.sourceId.includes('*')) errors[issue.sourceId] = issue.message;
    issue.aliases.forEach(alias => {
      errors[alias] = issue.message;
      if (agreement === 'mortgage') errors[alias.replace(/\.fullName$/, '.full_name').replace(/\.relationName$/, '.relation_name').replace(/\.ageYears$/, '.age_years')] = issue.message;
    });
    if (agreement === 'gift' && /^(donors|donees)\./.test(path)) errors[path.startsWith('donors.') ? 'donorName' : 'doneeName'] ||= issue.message;
    if (agreement === 'release' && /^(releasors|releasees)\./.test(path)) errors[path.startsWith('releasors.') ? 'releasors' : 'releaseeName'] ||= issue.message;
    if (agreement === 'sale' && path.startsWith('paymentInstallments.')) errors.paymentInstallments ||= issue.message;
    if (agreement === 'will' && path.startsWith('beneficiaries.')) {
      const beneficiaries = (state as { beneficiaries?: { id: string }[] }).beneficiaries;
      errors[path.replace(/^beneficiaries\.(\d+)\./, (_, index: string) => `beneficiaries.${beneficiaries?.[Number(index)]?.id ?? index}.`)] = issue.message;
    }
  }
  return errors;
}
