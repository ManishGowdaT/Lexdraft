import React from 'react';
import { api, ApiError } from '../../services/api';
import { PageLoading } from '../common/PageLoading';
import { IntakeFormFields, type IntakeFormField } from './IntakeFormFields';
import { IntakeAnswerReview } from './IntakeAnswerReview';
import { activeIntakeAnswers, validatePublicIntake } from './intakeFormPolicy';
import type { IntakeAnswers } from '../../../shared/clientIntake/submission';

type FormData = { definitionId: string; version: number; fields: IntakeFormField[]; id?: string; revision?: number; answers?: IntakeAnswers; contactPhone?: string; status?: string; partnerResponse?: string; submittedRequestId?: string | null; submissions?: { revision: number; answers: IntakeAnswers; createdAt: string }[] };
const button = 'min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold disabled:opacity-50 dark:border-slate-700';
export function ClientAgreementIntakeForm({ templateId, draftId, requestId, title, onUnavailable, onDone, onClose }: {
  templateId?: string; draftId?: string; requestId?: string; title: string;
  onUnavailable?: () => void; onDone: (id: string) => void; onClose: () => void;
}) {
  const [data, setData] = React.useState<FormData | null>(null);
  const [answers, setAnswers] = React.useState<IntakeAnswers>({});
  const [phone, setPhone] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [issues, setIssues] = React.useState<string[]>([]);
  const [notice, setNotice] = React.useState('');
  const [review, setReview] = React.useState(false);
  const [saved, setSaved] = React.useState('');
  const [attempt, setAttempt] = React.useState<{ id: string; revision: number; key: string } | null>(null);
  const draft = React.useRef<{ id: string; revision: number } | null>(null);
  const lock = React.useRef(false);
  const panel = React.useRef<HTMLElement>(null);
  const payload = JSON.stringify({ answers, phone });
  const dirty = !!data && payload !== saved;
  const load = React.useCallback(async (signal: AbortSignal) => {
    setLoading(true); setError('');
    const savedId = draftId || draft.current?.id;
    try {
      const path = requestId ? `/client/requests/${encodeURIComponent(requestId)}/intake` : savedId ? `/client/intake-drafts/${encodeURIComponent(savedId)}` : `/client/intake/${encodeURIComponent(templateId ?? '')}`;
      const response = await api.get(path, { signal }); if (signal.aborted) return;
      const value: FormData = response.data;
      setData(value); setAnswers(value.answers ?? {}); setPhone(value.contactPhone ?? '');
      draft.current = savedId ? { id: savedId, revision: value.revision! } : null;
      setSaved(JSON.stringify({ answers: value.answers ?? {}, phone: value.contactPhone ?? '' })); setAttempt(null); setReview(false); setIssues([]);
    } catch (e) {
      if (signal.aborted) return;
      if (!requestId && !savedId && e instanceof ApiError && [404, 503].includes(e.status) && onUnavailable) { onUnavailable(); return; }
      setError(e instanceof ApiError ? e.message : 'The agreement form could not be loaded. Please try again.');
    } finally { if (!signal.aborted) setLoading(false); }
  }, [requestId, draftId, templateId, onUnavailable]);
  React.useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort(); }, [load]);
  React.useEffect(() => { if (error || issues.length || review) panel.current?.focus(); }, [error, issues, review]);
  React.useEffect(() => {
    if (!dirty && !busy && !attempt) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    const guard = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!link || e.defaultPrevented || link.getAttribute('href')?.startsWith('#')) return;
      if (busy || attempt || !window.confirm('Leave this form? Changes not saved as a draft will be lost.')) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener('beforeunload', warn); document.addEventListener('click', guard, true);
    return () => { window.removeEventListener('beforeunload', warn); document.removeEventListener('click', guard, true); };
  }, [dirty, busy, attempt]);
  const save = async (values: IntakeAnswers, cleanPhone: string) => {
    if (!data) throw new Error('Form unavailable.');
    if (!draft.current) {
      const created = await api.post('/client/intake-drafts', { definitionId: data.definitionId });
      draft.current = { id: created.data.id, revision: created.data.revision };
    }
    if (JSON.stringify({ answers: values, phone: cleanPhone }) !== saved || draft.current.revision === 1) {
      const response = await api.put(`/client/intake-drafts/${encodeURIComponent(draft.current.id)}`, { expectedRevision: draft.current.revision, answers: values, contactPhone: cleanPhone });
      draft.current = { id: draft.current.id, revision: response.data.revision };
      setSaved(JSON.stringify({ answers: values, phone: cleanPhone }));
    }
    return draft.current;
  };
  const saveDraft = async () => {
    if (lock.current || !data) return; lock.current = true; setBusy(true); setError('');
    try { await save(answers, phone); setNotice('Draft saved privately. Your legal team has not been notified.'); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Draft could not be saved. Your answers are still on this page.'); }
    finally { lock.current = false; setBusy(false); }
  };
  const reviewAnswers = () => {
    if (!data) return;
    const clean = activeIntakeAnswers(data.fields, answers);
    const errors = validatePublicIntake(data.fields, clean);
    if (!requestId && !/^\+?[0-9]{7,15}$/.test(phone.replace(/[\s()-]/g, ''))) errors.push('Phone number: enter 7 to 15 digits, including the country code if needed.');
    setIssues(errors); setError(''); if (!errors.length) setReview(true);
  };
  const send = async () => {
    if (!data || lock.current) return; lock.current = true; setBusy(true); setError('');
    try {
      const clean = activeIntakeAnswers(data.fields, answers);
      let id: string;
      if (requestId) {
        await api.patch(`/client/requests/${encodeURIComponent(requestId)}/intake-answers`, { expectedRevision: data.revision, answers: clean }); id = requestId;
      } else {
        let submission = attempt;
        if (!submission) {
          const savedDraft = await save(clean, phone);
          submission = { ...savedDraft, key: crypto.randomUUID() }; setAttempt(submission);
        }
        const response = await api.post(`/client/intake-drafts/${encodeURIComponent(submission.id)}/submit`, { expectedRevision: submission.revision, idempotencyKey: submission.key });
        id = response.data.requestId;
      }
      setSaved(payload); setAttempt(null); setNotice('Your answers were sent to your legal team.'); onDone(id);
    } catch (e) {
      if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 408) setAttempt(null);
      setError(e instanceof ApiError ? e.message : 'We could not confirm delivery. Your answers remain here. Retry sending to check the same submission.');
    }
    finally { lock.current = false; setBusy(false); }
  };
  const close = () => { if (busy || attempt) return; if (!dirty || window.confirm('Close this form? Unsaved changes will be lost.')) onClose(); };
  if (loading) return <PageLoading message="Loading your agreement form…" />;
  return <section ref={panel} tabIndex={-1} className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" aria-busy={busy}>
    <header><p className="text-xs font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">{requestId ? 'Requested information' : 'Your agreement details'}</p><h2 className="mt-2 text-xl font-semibold">{title}</h2>{data && <p className="mt-1 text-xs text-slate-500">Form version {data.version}{requestId ? ` · Submission revision ${data.revision}` : ''}</p>}</header>
    {error && <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900 dark:bg-rose-950 dark:text-rose-100">{error}<button type="button" disabled={busy} className={`${button} ml-2`} onClick={() => { if (!dirty || window.confirm('Reload saved answers? Unsaved changes on this page will be lost.')) { const controller = new AbortController(); void load(controller.signal); } }}>Reload saved answers</button></div>}
    {issues.length > 0 && <div role="alert" className="rounded-lg bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100"><p className="font-semibold">Please check these fields</p><ul className="mt-2 list-disc pl-5">{issues.map((issue, i) => <li key={i}>{issue}</li>)}</ul></div>}
    {notice && <p role="status" className="text-sm text-emerald-800 dark:text-emerald-200">{notice}</p>}
    {data?.partnerResponse && <p className="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800">Your legal team: {data.partnerResponse}</p>}
    {data && (data.submittedRequestId || requestId && data.status !== 'NEEDS_INFORMATION') ? <div><p className="text-sm">This submission is already with your legal team.</p><IntakeAnswerReview fields={data.fields} answers={data.answers ?? {}} />{data.submissions && <details className="mt-4"><summary className="min-h-11 cursor-pointer text-sm font-semibold">Original answers and correction history</summary>{data.submissions.map(s => <section key={s.revision} className="mt-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700"><h3 className="text-sm font-semibold">Revision {s.revision} · {new Date(s.createdAt).toLocaleString()}</h3><IntakeAnswerReview fields={data.fields} answers={s.answers} /></section>)}</details>}</div> : data && <>
      {review ? <div><h3 className="font-semibold">Review before sending</h3><p className="mt-1 text-sm text-slate-500">Only answers for currently visible fields will be sent. Hidden answers remain in this form until you leave it.</p><IntakeAnswerReview fields={data.fields} answers={activeIntakeAnswers(data.fields, answers)} previous={requestId ? data.answers : undefined} />{!requestId && <p className="mt-3 text-sm">Contact phone: {phone}</p>}</div>
        : <fieldset disabled={busy || !!attempt} className="space-y-5"><legend className="sr-only">Agreement details</legend><IntakeFormFields fields={data.fields} answers={answers} onChange={v => { setAnswers(v); setNotice(''); setIssues([]); }} />{!requestId && <label className="block text-sm font-medium">Contact phone *<input type="tel" autoComplete="tel" maxLength={30} value={phone} onChange={e => setPhone(e.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-transparent px-3 dark:border-slate-600" /></label>}</fieldset>}
      <p className="text-xs text-slate-500">{dirty ? 'You have unsaved changes.' : 'Your last saved answers are up to date.'} {requestId ? 'Corrections append a new revision; your original answers are retained.' : 'Drafts stay private until you send the request.'}</p>
      <div className="flex flex-wrap gap-3">{!review ? <><button type="button" disabled={busy} onClick={reviewAnswers} className={`${button} bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900`}>Review answers</button>{!requestId && <button type="button" disabled={busy || !!attempt} onClick={() => void saveDraft()} className={button}>{busy ? 'Saving…' : 'Save draft'}</button>}</>
        : <><button type="button" disabled={busy} onClick={() => void send()} className={`${button} bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900`}>{busy ? 'Sending…' : attempt ? 'Retry same submission' : requestId ? 'Send correction' : 'Send request'}</button><button type="button" disabled={busy || !!attempt} onClick={() => setReview(false)} className={button}>Edit answers</button></>}
      </div>
    </>}
    <button type="button" disabled={busy || !!attempt} onClick={close} className={button}>{requestId ? 'Close' : 'Back to documents'}</button>
  </section>;
}
