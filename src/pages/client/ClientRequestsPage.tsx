import React from 'react';
import { ClientAgreementIntakeForm } from '../../components/client-intake/ClientAgreementIntakeForm';
import { ArrowRight, ClipboardList } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { api, ApiError } from '../../services/api';
import { ClientRequestStatus } from '../../components/client/ClientRequestStatus';
import { PageLoading } from '../../components/common/PageLoading';
import { card } from './ClientWorkspacePages';
import { ClientListTools, ClientNoMatches } from '../../components/client/ClientListTools';
import { ClientPageHeader } from '../../components/client/ClientPrimitives';
import { clientDate } from '../../components/client/clientFormatting';
import { ClientCollectionNavigation } from '../../components/client/ClientCollectionNavigation';
import { legacyIntakeError } from '../../../shared/legacyIntakeValidation';

type ClientRequest = {
  id: string;
  intakeDefinitionId?: string | null;
  status: string;
  serviceTitle: string;
  convertedMatterId?: string | null;
  fields: { id: string; label: string; type: string; required: boolean; options: string[] }[];
  answers: Record<string, unknown>;
  answersByField: Record<string, unknown>;
  partnerResponse?: string | null;
  createdAt: string;
};

const fieldClass = 'mt-2 block min-h-11 w-full rounded-md border border-[var(--color-stone-border)] bg-[var(--color-pure-white)] px-3 py-2 text-sm text-[var(--color-ink-black)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-cyan-edge)]';

export const ClientRequestsPage: React.FC = () => {
  const [rows, setRows] = React.useState<ClientRequest[]>([]);
  const [query, setQuery] = React.useState('');
  const [status, setStatus] = React.useState('');
  const statusNames: Record<string, string> = { SUBMITTED: 'Submitted', UNDER_REVIEW: 'Under review', NEEDS_INFORMATION: 'Your response needed', CONVERTED: 'Accepted', ACCEPTED: 'Accepted', REJECTED: 'Closed', WITHDRAWN: 'Withdrawn', CANCELLED: 'Cancelled' };
  const visibleRows = rows.filter(row => (!status || row.status === status) && `${row.serviceTitle} ${row.partnerResponse || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [editing, setEditing] = React.useState<ClientRequest | null>(null);
  const [answers, setAnswers] = React.useState<Record<string, unknown>>({});
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const savingRef = React.useRef(false);
  const responseFormRef = React.useRef<HTMLFormElement>(null);
  const errorRef = React.useRef<HTMLDivElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const pendingLoadRef = React.useRef<Promise<void> | null>(null);
  const location = useLocation();
  const openedRequestRef = React.useRef('');
  React.useEffect(() => {
    const requestId = location.state?.informationRequestId;
    if (!requestId || openedRequestRef.current === requestId || editing) return;
    const request = rows.find(row => row.id === requestId && row.status === 'NEEDS_INFORMATION');
    if (request) {
      openedRequestRef.current = requestId;
      setEditing(request);
      setAnswers(request.answersByField || {});
    }
  }, [rows, editing, location.state]);
  React.useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);

  const reload = React.useCallback((signal?: AbortSignal) => {
    if (pendingLoadRef.current) return pendingLoadRef.current;
    const pending = api.get('/client/requests', { signal }).then(response => {
      if (signal?.aborted) return;
      setRows(response.data.requests);
      setError('');
    }).finally(() => { if (pendingLoadRef.current === pending) pendingLoadRef.current = null; });
    pendingLoadRef.current = pending;
    return pending;
  }, []);

  React.useEffect(() => {
    if (!editing) return;
    setFieldErrors({});
    responseFormRef.current?.scrollIntoView({ block: 'center', behavior: 'instant' });
    responseFormRef.current?.querySelector<HTMLElement>('input, select, button')?.focus({ preventScroll: true });
  }, [editing]);

  const hasUnsentAnswers = editing && JSON.stringify(answers) !== JSON.stringify(editing.answersByField || {});
  React.useEffect(() => {
    if (!hasUnsentAnswers) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasUnsentAnswers]);

  const handleLoadError = React.useCallback((loadError: unknown) => {
    if (loadError instanceof ApiError && [401, 403, 404, 410].includes(loadError.status)) { setRows([]); setEditing(null); }
    setError(loadErrorMessage(loadError));
  }, []);

  const loadErrorMessage = (loadError: unknown) => loadError instanceof ApiError
    ? loadError.message
    : 'Could not reach the LexDraft API. Check that the backend is running, then try again.';

  React.useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    let busy = false;
    const load = () => {
      if (busy || controller.signal.aborted || document.visibilityState !== 'visible') return;
      busy = true;
      reload(controller.signal)
        .catch(loadError => { if (!controller.signal.aborted) handleLoadError(loadError); })
        .finally(() => { busy = false; if (!controller.signal.aborted) setLoading(false); });
    };
    load();
    const timer = window.setInterval(load, 45000);
    window.addEventListener('focus', load);
    window.addEventListener('online', load);
    document.addEventListener('visibilitychange', load);
    return () => {
      controller.abort();
      if (controllerRef.current === controller) controllerRef.current = null;
      pendingLoadRef.current = null;
      window.clearInterval(timer);
      window.removeEventListener('focus', load);
      window.removeEventListener('online', load);
      document.removeEventListener('visibilitychange', load);
    };
  }, [reload, handleLoadError]);

  const retryLoad = () => {
    setLoading(rows.length === 0);
    setError('');
    const signal = controllerRef.current?.signal;
    void reload(signal).catch(loadError => { if (!signal?.aborted) handleLoadError(loadError); }).finally(() => { if (!signal?.aborted) setLoading(false); });
  };

  const submitAnswers = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing || savingRef.current) return;
    const invalid = Object.fromEntries(editing.fields.flatMap(field => { const message = legacyIntakeError(field, answers[field.id]); return message ? [[field.id, message]] : []; }));
    setFieldErrors(invalid);
    if (Object.keys(invalid).length) { requestAnimationFrame(() => responseFormRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); return; }
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      await api.patch(`/client/requests/${editing.id}/answers`, { answers });
      setEditing(null);
      const signal = controllerRef.current?.signal;
      await pendingLoadRef.current?.catch(() => undefined);
      await reload(signal).catch(loadError => { if (!signal?.aborted) handleLoadError(loadError); });
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Your response could not be saved. Check required fields and try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return <div className="client-requests-page mx-auto w-full space-y-6" aria-busy={loading || saving}>
    <ClientPageHeader eyebrow="Your legal service" title={editing ? editing.serviceTitle : 'My requests'} subtitle={editing ? 'Your submitted details and your legal team’s response, together.' : 'Every request, with a clear next step.'} actions={!editing && <Link to="/client/services" className="client-button client-action-primary">Browse services <ArrowRight size={15} aria-hidden="true" /></Link>} />
    {!editing && <ClientCollectionNavigation />}

    {location.state?.submitted && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">Your request was submitted for Partner review.</p>}

    {error && <div ref={errorRef} tabIndex={-1} role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm leading-6 text-rose-900">
      <p>{error}{rows.length > 0 && !editing && ' Showing your last loaded requests; they may be out of date.'}</p>
      <button type="button" onClick={retryLoad} className="client-action-quiet mt-2 min-h-9 border-0 bg-transparent px-0 text-sm font-semibold text-rose-900 underline underline-offset-2">Try again</button>
    </div>}

    {loading && <PageLoading message="Loading your requests…" />}

    {!editing && !loading && (!error || rows.length > 0) && (rows.length ? <section aria-label="Requests submitted from your account">
      <ClientListTools query={query} onQuery={setQuery} filter={status} onFilter={setStatus} label="requests" count={visibleRows.length} total={rows.length} options={[{ value: '', label: 'All statuses' }, ...[...new Set(rows.map(row => row.status))].sort().map(value => ({ value, label: statusNames[value] || value.replaceAll('_', ' ').toLowerCase() }))]} />
      {!visibleRows.length ? <ClientNoMatches /> : <div className={`${card} client-request-list mt-4 overflow-hidden p-0`}>
      {visibleRows.map(request => <article key={request.id} className="client-request-list-row">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight">{request.serviceTitle}</h2>
            <p className="mt-1 text-xs text-[var(--color-warm-gray)]">Submitted {clientDate(request.createdAt)}</p>
          </div>
          <ClientRequestStatus status={request.status} />
        </div>

        {request.partnerResponse && <details className="client-request-message">
          <summary>Message from your legal team</summary>
          <p className="mt-1 text-sm leading-6">{request.partnerResponse}</p>
        </details>}

        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 border-t border-[var(--color-stone-border)] pt-4">
          {request.convertedMatterId && <Link to={`/client/matters/${request.convertedMatterId}`} className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--color-cyan-edge)] hover:underline">Track your case and progress <ArrowRight size={15} aria-hidden="true" /></Link>}
          {request.intakeDefinitionId && request.status !== 'NEEDS_INFORMATION' && <button type="button" onClick={() => { setEditing(request); }} className="min-h-10 px-3 text-sm font-semibold underline">View submitted answers</button>}
          {request.status === 'NEEDS_INFORMATION' && <button type="button" onClick={() => { setEditing(request); setAnswers(request.answersByField || {}); }} className="min-h-10 client-action-primary px-4 text-sm font-semibold">Provide information</button>}
        </div>
      </article>)}
      </div>}
    </section> : !error && <section className={`${card} px-6 py-10 text-center sm:px-10`}>
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-[var(--color-paper-mist)] text-[var(--color-warm-gray)]"><ClipboardList size={21} aria-hidden="true" /></span>
      <h2 className="mt-4 text-xl font-semibold">No account-linked requests found</h2>
      <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-[var(--color-warm-gray)]">Requests sent while signed in appear here. If you submitted the request without signing in, it will appear after you open the secure connection link from the Partner’s email and connect it to this verified account. Matching email addresses alone never grants access.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/client/services" className="inline-flex min-h-11 items-center rounded-full client-action-primary px-5 text-sm font-semibold">Browse services</Link>
        <Link to="/client/help" className="inline-flex min-h-11 items-center rounded-full border border-[var(--color-stone-border)] px-5 text-sm font-semibold text-[var(--color-ink-black)] hover:bg-[var(--color-paper-mist)]">Need help?</Link>
      </div>
    </section>)}

    {editing?.intakeDefinitionId && <ClientAgreementIntakeForm key={editing.id} requestId={editing.id} title={editing.serviceTitle} onClose={() => setEditing(null)} onDone={() => { setEditing(null); retryLoad(); }} />}
    {editing?.partnerResponse && <aside className="client-folio-notice" aria-label="Message from your legal team"><p className="font-semibold">Message from your legal team</p><p>{editing.partnerResponse}</p></aside>}
    {editing && !editing.intakeDefinitionId && <form ref={responseFormRef} onSubmit={submitAnswers} aria-busy={saving} className={`${card} client-response-form space-y-5 p-5 sm:p-7`}>
      <div className="border-b border-[var(--color-stone-border)] pb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-cyan-edge)]">Additional information requested</p>
        <h2 className="mt-2 text-xl font-semibold">Update {editing.serviceTitle}</h2>
      </div>
      {editing.fields.map(field => <label key={field.id} onBlur={() => { const message = legacyIntakeError(field, answers[field.id]); setFieldErrors(previous => { const next = { ...previous }; if (message) next[field.id] = message; else delete next[field.id]; return next; }); }} className="block text-sm font-medium">
        {field.label}{field.required && <span aria-hidden="true"> *</span>}{field.required && <span className="sr-only"> (required)</span>}
        {field.type === 'boolean' ? <input disabled={saving} type="checkbox" checked={Boolean(answers[field.id])} onChange={event => setAnswers(current => ({ ...current, [field.id]: event.target.checked }))} className="ml-3 size-4 align-middle" />
          : field.type === 'multiselect' ? <>
            <select disabled={saving} multiple value={Array.isArray(answers[field.id]) ? answers[field.id] as string[] : []} onChange={event => setAnswers(current => ({ ...current, [field.id]: Array.from(event.target.selectedOptions, option => option.value) }))} className={`${fieldClass} min-h-24`}>
              {field.options.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
            <span className="mt-1 block text-xs font-normal text-[var(--color-warm-gray)]">Select all that apply. Use Ctrl or Command to select more than one.</span>
          </>
            : field.type === 'select' ? <select disabled={saving} required={field.required} value={String(answers[field.id] ?? '')} onChange={event => setAnswers(current => ({ ...current, [field.id]: event.target.value }))} className={fieldClass}>
              <option value="">Choose…</option>{field.options.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
              : <input aria-invalid={!!fieldErrors[field.id]} aria-describedby={fieldErrors[field.id] ? `legacy-intake-${field.id}-error` : undefined} disabled={saving} required={field.required} type={field.type === 'date' ? 'date' : field.type === 'number' ? 'number' : field.type === 'email' ? 'email' : 'text'} value={String(answers[field.id] ?? '')} onChange={event => setAnswers(current => ({ ...current, [field.id]: event.target.value }))} className={fieldClass} />}
        {fieldErrors[field.id] && <span id={`legacy-intake-${field.id}-error`} role="alert" className="mt-1 block text-xs text-rose-700 dark:text-rose-300">{fieldErrors[field.id]}</span>}
      </label>)}
      <div className="flex flex-wrap gap-3 border-t border-[var(--color-stone-border)] pt-4">
        <button disabled={saving} className="min-h-11 client-action-primary px-5 text-sm font-semibold">{saving ? 'Saving…' : 'Send response'}</button>
        <button type="button" disabled={saving} onClick={() => { if (!hasUnsentAnswers || window.confirm('Discard your unsent response?')) setEditing(null); }} className="min-h-11 border border-[var(--color-stone-border)] px-5 text-sm font-medium">Cancel</button>
      </div>
    </form>}
  </div>;
};
