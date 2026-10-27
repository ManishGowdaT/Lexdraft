import './client-intake.css';
import React from 'react';
import { api, ApiError } from '../../services/api';
import { PageLoading } from '../common/PageLoading';
import { type IntakeFormField } from './IntakeFormFields';
import { IntakeAnswerReview } from './IntakeAnswerReview';
import { activeIntakeAnswers, validatePublicIntake } from './intakeFormPolicy';
import { IntakeActionBar } from './IntakeActionBar';
import { ClientIntakeWorkspace } from './ClientIntakeWorkspace';
import { intakeSections } from './intakePresentation';
import type { IntakeAnswers } from '../../../shared/clientIntake/submission';
import { updateIntakeAmountWords } from './intakeAmountWords';
import { ClientIntakeDocumentUpload } from './ClientIntakeDocumentUpload';
import { getPartyRegistration } from '../../../shared/documentAutofill/registry';
import type { AgreementKey } from '../../../shared/clientIntake/types';
import type { IntakePartyUploadTarget } from './IntakeFormFields';

type FormData = { definitionId: string; version: number; agreement?: AgreementKey | 'studio'; fields: IntakeFormField[]; id?: string; revision?: number; answers?: IntakeAnswers; contactPhone?: string; status?: string; partnerResponse?: string; submittedRequestId?: string | null; submissions?: { revision: number; answers: IntakeAnswers; createdAt: string }[] };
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
  const [jump, setJump] = React.useState<{ id: string }>();
  const [validationShown, setValidationShown] = React.useState(false);
  const [saved, setSaved] = React.useState('');
  const [attempt, setAttempt] = React.useState<{ id: string; revision: number; key: string } | null>(null);
  const draft = React.useRef<{ id: string; revision: number } | null>(null);
  const lock = React.useRef(false);
  const panel = React.useRef<HTMLElement>(null);
  const errorFeedback = React.useRef<HTMLDivElement>(null);
  const validationFeedback = React.useRef<HTMLDivElement>(null);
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
      setSaved(JSON.stringify({ answers: value.answers ?? {}, phone: value.contactPhone ?? '' })); setAttempt(null); setReview(false); setIssues([]); setValidationShown(false); setJump(undefined);
    } catch (e) {
      if (signal.aborted) return;
      if (!requestId && !savedId && e instanceof ApiError && [404, 503].includes(e.status) && onUnavailable) { onUnavailable(); return; }
      setError(e instanceof ApiError ? e.message : 'The agreement form could not be loaded. Please try again.');
    } finally { if (!signal.aborted) setLoading(false); }
  }, [requestId, draftId, templateId, onUnavailable]);
  React.useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort(); }, [load]);
  React.useEffect(() => {
    if (!error && !issues.length && !review) return;
    const target = error ? errorFeedback.current : issues.length ? validationFeedback.current : panel.current;
    target?.focus({ preventScroll: true }); target?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [error, issues, review]);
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
  const prepareDocumentDraft = async () => {
    if (!data || lock.current) throw new Error('Please wait for the current save to finish.');
    lock.current = true; setBusy(true); setError('');
    try { const savedDraft = await save(answers, phone); return savedDraft.id; }
    finally { lock.current = false; setBusy(false); }
  };
  const reviewAnswers = () => {
    if (!data) return;
    const clean = activeIntakeAnswers(data.fields, answers);
    const errors = validatePublicIntake(data.fields, clean);
    if (!requestId && !/^\+?[0-9]{7,15}$/.test(phone.replace(/[\s()-]/g, ''))) errors.push('Phone number: enter 7 to 15 digits, including the country code if needed.');
    setValidationShown(true); setIssues(errors); setError(''); if (!errors.length) setReview(true);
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
  React.useEffect(() => { if (!loading) { panel.current?.focus({ preventScroll: true }); panel.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); } }, [loading]);
  const sections = data ? intakeSections(data.fields, answers) : [];
  const selectedIds = React.useMemo(() => {
    const found = new Set<string>();
    const visit = (fields: IntakeFormField[]) => fields.forEach(field => { found.add(field.id); visit(field.children); });
    visit(data?.fields ?? []); return found;
  }, [data?.fields]);
  const partyRegistration = data?.agreement && data.agreement !== 'studio' ? getPartyRegistration(data.agreement) : undefined;
  const renderPartyUpload = (target: IntakePartyUploadTarget) => {
    const scope = partyRegistration?.scopes.find(item => target.instanceId === 'singleton'
      ? item.cardinality === 'single' && item.fieldIds?.find(id => selectedIds.has(id)) === target.containerFieldId
      : item.containerFieldId === target.containerFieldId);
    if (!scope || scope.unsupportedReason && !scope.clientSupported || !selectedIds.has(target.containerFieldId)) return null;
    return <ClientIntakeDocumentUpload key={`${scope.id}-${target.instanceId}`} answers={answers} fields={data?.fields ?? []} disabled={busy || !!attempt}
      prepareDraft={prepareDocumentDraft} requestId={requestId} compact onManual={target.onManual}
      target={{ scopeId: scope.id, instanceId: target.instanceId, containerFieldId: scope.containerFieldId,
        scalarIndex: target.instanceId.startsWith('scalar-') ? target.rowIndex : undefined,
        label: `${scope.label}${target.rowIndex !== undefined ? ` ${target.rowIndex + 1}` : ''}` }}
      onApply={v => { if (data) { setAnswers(previous => updateIntakeAmountWords(data.fields, previous, v)); setNotice('Review extracted answers, then save your draft or continue when ready.'); setIssues([]); } }} />;
  };
  const applyExtractedAnswers = (value: IntakeAnswers) => { if (data) { setAnswers(previous => updateIntakeAmountWords(data.fields, previous, value)); setNotice('Review extracted answers, then save your draft or continue when ready.'); setIssues([]); } };
  const editable = data && !data.submittedRequestId && (!requestId || data.status === 'NEEDS_INFORMATION');
  if (loading) return <PageLoading message="Loading your agreement form…" />;
  return <section ref={panel} tabIndex={-1} className="client-agreement-form min-w-0 space-y-5 rounded-xl border border-slate-200 bg-white p-4 outline-none sm:p-6 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" aria-busy={busy}>
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-700"><div><p className="text-xs font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">{requestId ? 'Requested information' : 'Your agreement details'}</p><h2 className="mt-2 text-xl font-semibold">{title}</h2>{data && <p className="mt-1 text-xs text-slate-500">Form version {data.version}{requestId ? ` · Submission revision ${data.revision}` : ''}</p>}</div><button type="button" disabled={busy || !!attempt} onClick={close} className={button}>{requestId ? 'Close' : 'Back to documents'}</button></header>
    {error && <div ref={errorFeedback} tabIndex={-1} role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900 dark:bg-rose-950 dark:text-rose-100">{error}<button type="button" disabled={busy} className={`${button} ml-2`} onClick={() => { if (!dirty || window.confirm('Reload saved answers? Unsaved changes on this page will be lost.')) { const controller = new AbortController(); void load(controller.signal); } }}>Reload saved answers</button></div>}
    {issues.length > 0 && <div ref={validationFeedback} tabIndex={-1} role="alert" className="rounded-lg bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100"><p className="font-semibold">Please check these fields ({issues.length})</p><p className="mt-1">Your answers are kept. Open a section below to make corrections.</p><div className="mt-2 flex flex-wrap gap-2">{sections.filter(section => validatePublicIntake(section.fields, answers).length > 0).map(section => <button key={section.id} type="button" onClick={() => { setReview(false); setJump({ id: section.id }); }} className={button}>{section.title}</button>)}{!requestId && issues.some(issue => issue.startsWith('Phone number:')) && <button type="button" onClick={() => { setReview(false); setJump({ id: '__contact' }); }} className={button}>Contact details</button>}</div><details className="mt-3"><summary className="min-h-11 cursor-pointer py-2 font-medium">Show all validation messages</summary><ul className="list-disc space-y-1 pl-5">{issues.map((issue, i) => <li key={i}>{issue}</li>)}</ul></details></div>}
    {notice && <p role="status" className="text-sm text-emerald-800 dark:text-emerald-200">{notice}</p>}
    {data?.partnerResponse && <p className="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800">Your legal team: {data.partnerResponse}</p>}
    {data && (data.submittedRequestId || requestId && data.status !== 'NEEDS_INFORMATION') ? <div><p className="text-sm">This submission is already with your legal team.</p><IntakeAnswerReview fields={data.fields} answers={data.answers ?? {}} />{data.submissions && <details className="mt-4"><summary className="min-h-11 cursor-pointer text-sm font-semibold">Original answers and correction history</summary>{data.submissions.map(s => <section key={s.revision} className="mt-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700"><h3 className="text-sm font-semibold">Revision {s.revision} · {new Date(s.createdAt).toLocaleString()}</h3><IntakeAnswerReview fields={data.fields} answers={s.answers} /></section>)}</details>}</div> : data && <>
      {review ? <div className="space-y-4"><div><h3 className="text-lg font-semibold">Review before sending</h3><p className="mt-1 text-sm text-slate-500">Only answers for currently visible fields will be sent. Hidden answers remain in this form until you leave it. Expand each section below to check its answers; use Edit to make a correction.</p></div>{sections.map((section, sectionIndex) => <details key={section.id} open={sectionIndex === 0} className="rounded-lg border border-slate-200 p-4 dark:border-slate-700"><summary className="min-h-11 cursor-pointer py-2 font-semibold">{section.title}</summary><IntakeAnswerReview fields={section.fields} answers={activeIntakeAnswers(data.fields, answers)} previous={requestId ? data.answers : undefined} /><button type="button" disabled={busy || !!attempt} onClick={() => { setReview(false); setJump({ id: section.id }); }} className={button}>Edit {section.title}</button></details>)}{!requestId && <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-700"><p className="text-sm">Contact phone: {phone}</p><button type="button" disabled={busy || !!attempt} onClick={() => { setReview(false); setJump({ id: '__contact' }); }} className={button + ' mt-3'}>Edit contact details</button></div>}</div>
        : <div className="space-y-4"><ClientIntakeDocumentUpload answers={answers} fields={data.fields} disabled={busy || !!attempt} prepareDraft={prepareDocumentDraft} requestId={requestId} onApply={applyExtractedAnswers} /><ClientIntakeWorkspace fields={data.fields} answers={answers} onChange={v => { setAnswers(previous => updateIntakeAmountWords(data.fields, previous, v)); setNotice(''); setIssues([]); }} phone={phone} onPhone={v => { setPhone(v); setNotice(''); setIssues([]); }} request={!!requestId} disabled={busy || !!attempt} showErrors={validationShown} onReview={reviewAnswers} onSave={() => void saveDraft()} saveDisabled={busy || !!attempt} dirty={dirty} jump={jump} renderPartyUpload={renderPartyUpload} /></div>}
      <p className="text-xs text-slate-500">{dirty ? 'You have unsaved changes.' : draft.current || requestId ? 'Your last saved answers are up to date.' : 'No draft saved yet.'} {requestId ? 'Corrections append a new revision; your original answers are retained.' : 'Drafts stay private until you send the request.'}</p>
      {review && <IntakeActionBar><button type="button" disabled={busy} onClick={() => void send()} className={`${button} client-action-primary`}>{busy ? 'Sending…' : attempt ? 'Retry same submission' : requestId ? 'Send correction' : 'Send request'}</button><button type="button" disabled={busy || !!attempt} onClick={() => setReview(false)} className={button}>Edit answers</button></IntakeActionBar>}
    </>}
    {!editable && !data && <p className="text-sm text-slate-500">Reload the form to try again.</p>}
  </section>;
}
