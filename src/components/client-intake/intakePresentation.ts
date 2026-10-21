import type { IntakeFormField } from './IntakeFormFields';
import type { IntakeAnswers } from '../../../shared/clientIntake/submission';
import { isIntakeFieldActive, reviewIntakeAnswers } from './intakeFormPolicy';

export interface IntakeSection { id: string; title: string; fields: IntakeFormField[] }
/** Contiguous runs preserve the exact partner-published order. Presentation only. */
export function intakeSections(fields: IntakeFormField[], answers: IntakeAnswers): IntakeSection[] {
  const sections: IntakeSection[] = [];
  for (const field of fields) {
    if (field.condition && !isIntakeFieldActive(field.condition, answers, answers)) continue;
    const title = field.section.trim() || 'Agreement details';
    const last = sections.at(-1);
    if (last?.title === title) last.fields.push(field);
    else sections.push({ id: field.id, title, fields: [field] });
  }
  return sections;
}
export function sectionProgress(fields: IntakeFormField[], answers: IntakeAnswers) {
  const rows = reviewIntakeAnswers(fields, answers);
  return { answered: rows.filter(row => !row.missing).length, total: rows.length };
}
