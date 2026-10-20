import type { IntakeAnswers } from '../../../shared/clientIntake/submission';
import type { IntakeFormField } from './IntakeFormFields';
import { reviewIntakeAnswers } from './intakeFormPolicy';
export function IntakeAnswerReview({ fields, answers, previous }: { fields: IntakeFormField[]; answers: IntakeAnswers; previous?: IntakeAnswers }) {
  const rows = reviewIntakeAnswers(fields, answers, previous);
  return <dl className="divide-y divide-slate-200 dark:divide-slate-700">{rows.map((r, i) => <div key={`${r.path}-${i}`} className="grid gap-1 py-3 text-sm sm:grid-cols-2"><dt className="text-slate-500 dark:text-slate-400">{r.label}{r.required ? ' *' : ' (optional)'}{r.changed && <span className="ml-2 font-semibold text-sky-700 dark:text-sky-300">Changed</span>}</dt><dd className={`whitespace-pre-wrap break-words ${r.missing ? 'italic text-slate-500' : 'font-medium'}`}>{r.value}</dd></div>)}</dl>;
}
