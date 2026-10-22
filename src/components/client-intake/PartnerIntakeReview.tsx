import React from 'react';
import { api, ApiError } from '../../services/api';
import type { IntakeAnswers } from '../../../shared/clientIntake/submission';
import type { IntakeFormField } from './IntakeFormFields';
import { IntakeAnswerReview } from './IntakeAnswerReview';
import { reviewIntakeAnswers, validatePublicIntake } from './intakeFormPolicy';
type Review = { revision: number; version: number; definitionId: string; fields: IntakeFormField[]; submissions: { id: string; revision: number; answers: IntakeAnswers; createdAt: string }[] };
export function PartnerIntakeReview({ requestId, expectedRevision, onReviewed }: { requestId: string; expectedRevision: number; onReviewed: (revision: number) => void }) {
  const [data, setData] = React.useState<Review | null>(null);
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [revision, setRevision] = React.useState(0);
  const [opened, setOpened] = React.useState(false);
  const load = async () => {
    setBusy(true); setError('');
    try { const response = await api.get(`/partner/client-requests/${encodeURIComponent(requestId)}/intake`); setData(response.data); setRevision(response.data.revision); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Submitted answers could not be loaded.'); }
    finally { setBusy(false); }
  };
  const submission = data?.submissions.find(s => s.revision === revision);
  const previous = data?.submissions.find(s => s.revision === revision - 1);
  const rows = data && submission ? reviewIntakeAnswers(data.fields, submission.answers, previous?.answers) : [];
  return <section className="space-y-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold">Client agreement submission</h4><button type="button" disabled={busy} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-600" onClick={() => { setOpened(true); void load(); }}>{busy ? 'Loading…' : opened ? 'Reload latest submission' : 'Review submitted answers'}</button></div>
    {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p>}
    {opened && data && submission && <><p className="text-xs text-slate-500">Published form version {data.version} · Submission revision {revision} · {new Date(submission.createdAt).toLocaleString()}</p>
      <label className="block text-sm">Submission history<select className="ml-2 min-h-11 rounded-lg border border-slate-300 bg-transparent px-3 dark:border-slate-600" value={revision} onChange={e => setRevision(Number(e.target.value))}>{data.submissions.map(s => <option key={s.id} value={s.revision}>Revision {s.revision}{s.revision === data.revision ? ' (latest)' : ''}</option>)}</select></label>
      <p className="text-sm text-slate-500">{rows.filter(r => !r.missing).length} of {rows.length} visible answers provided · {rows.filter(r => r.missing && !r.required).length} optional answers not provided. {previous ? 'Changed answers are marked relative to the preceding revision.' : 'Original submission.'}</p>
      <IntakeAnswerReview fields={data.fields} answers={submission.answers} previous={previous?.answers} />
      {data.revision !== expectedRevision && <p role="alert" className="text-sm text-amber-800 dark:text-amber-200">A newer submission is available. Reload the inbox before deciding or assigning.</p>}
      {validatePublicIntake(data.fields, submission.answers).length > 0 && <p role="alert" className="text-sm text-amber-800 dark:text-amber-200">This submission needs validation review before assignment.</p>}
      <button type="button" disabled={busy || revision !== data.revision || data.revision !== expectedRevision || !!validatePublicIntake(data.fields, submission.answers).length} onClick={() => onReviewed(data.revision)} className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900">I have reviewed revision {data.revision}</button>
    </>}
  </section>;
}
