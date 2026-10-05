import React from 'react';
import { ArrowRight, ClipboardList, RefreshCw } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { api, ApiError } from '../../services/api';
import { card } from './ClientWorkspacePages';

type ClientRequest = {
  id: string;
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

const requestStatusText = (status: string) => status.toLowerCase().replaceAll('_', ' ');
const requestStatusClass = (status: string) => {
  if (status === 'NEEDS_INFORMATION') return 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100';
  if (status === 'CONVERTED' || status === 'ACCEPTED') return 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100';
  if (status === 'REJECTED') return 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-100';
  return 'border-[var(--color-stone-border)] bg-[var(--color-paper-mist)] text-[var(--color-ink-black)]';
};

export const ClientRequestsPage: React.FC = () => {
  const [rows, setRows] = React.useState<ClientRequest[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [editing, setEditing] = React.useState<ClientRequest | null>(null);
  const [answers, setAnswers] = React.useState<Record<string, unknown>>({});
  const [saving, setSaving] = React.useState(false);
  const location = useLocation();

  const reload = React.useCallback(async () => {
    const response = await api.get('/client/requests');
    setRows(response.data.requests);
    setError('');
  }, []);

  const loadErrorMessage = (loadError: unknown) => loadError instanceof ApiError
    ? loadError.message
    : 'Could not reach the LexDraft API. Check that the backend is running, then try again.';

  React.useEffect(() => {
    let busy = false;
    const load = () => {
      if (busy || document.visibilityState !== 'visible') return;
      busy = true;
      reload()
        .catch(loadError => setError(loadErrorMessage(loadError)))
        .finally(() => { busy = false; setLoading(false); });
    };
    load();
    const timer = window.setInterval(load, 45000);
    window.addEventListener('focus', load);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', load);
    };
  }, [reload]);

  const retryLoad = () => {
    setLoading(true);
    setError('');
    void reload().catch(loadError => setError(loadErrorMessage(loadError))).finally(() => setLoading(false));
  };

  const submitAnswers = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError('');
    try {
      await api.patch(`/client/requests/${editing.id}/answers`, { answers });
      setEditing(null);
      await reload();
    } catch {
      setError('Your response could not be saved. Check required fields and try again.');
    } finally {
      setSaving(false);
    }
  };

  return <div className="mx-auto max-w-5xl space-y-7" aria-busy={loading || saving}>
    <header className="flex flex-col gap-5 border-b border-[var(--color-stone-border)] pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--color-cyan-edge)]">Your activity</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Service requests</h1>
        <p className="mt-3 text-base leading-7 text-[var(--color-warm-gray)]">Track requests submitted from your account. Status refreshes automatically while this page is open.</p>
      </div>
      <Link to="/client/services" className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-full client-action-primary px-5 text-sm font-semibold text-white sm:self-auto">Browse services <ArrowRight size={16} aria-hidden="true" /></Link>
    </header>

    {location.state?.submitted && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">Your request was submitted for Partner review.</p>}

    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm leading-6 text-rose-900">
      <p>{error}</p>
      <button type="button" onClick={retryLoad} className="client-action-quiet mt-2 min-h-9 border-0 bg-transparent px-0 text-sm font-semibold text-rose-900 underline underline-offset-2">Try again</button>
    </div>}

    {loading && <div role="status" className={`${card} flex items-center gap-3 text-sm text-[var(--color-warm-gray)]`}><RefreshCw size={16} className="animate-spin" aria-hidden="true" />Loading your requests…</div>}

    {!loading && !error && (rows.length ? <section aria-label="Requests submitted from your account" className="space-y-4">
      {rows.map(request => <article key={request.id} className={`${card} p-5 sm:p-6`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-warm-gray)]">Submitted {new Date(request.createdAt).toLocaleDateString()}</p>
            <h2 className="mt-2 text-xl font-semibold tracking-tight">{request.serviceTitle}</h2>
          </div>
          <span className={`inline-flex w-fit items-center rounded-full border px-3 py-1.5 text-xs font-semibold capitalize ${requestStatusClass(request.status)}`}>{requestStatusText(request.status)}</span>
        </div>

        {request.partnerResponse && <div className="mt-5 border-l-2 border-[var(--color-cyan-edge)] bg-[var(--color-paper-mist)] px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-warm-gray)]">Partner message</p>
          <p className="mt-1 text-sm leading-6">{request.partnerResponse}</p>
        </div>}

        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 border-t border-[var(--color-stone-border)] pt-4">
          {request.convertedMatterId && <Link to={`/client/matters/${request.convertedMatterId}`} className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--color-cyan-edge)] hover:underline">Track your case and progress <ArrowRight size={15} aria-hidden="true" /></Link>}
          {request.status === 'NEEDS_INFORMATION' && <button type="button" onClick={() => { setEditing(request); setAnswers(request.answersByField || {}); }} className="min-h-10 client-action-primary px-4 text-sm font-semibold text-white">Provide information</button>}
        </div>
      </article>)}
    </section> : !error && <section className={`${card} px-6 py-10 text-center sm:px-10`}>
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-[var(--color-paper-mist)] text-[var(--color-warm-gray)]"><ClipboardList size={21} aria-hidden="true" /></span>
      <h2 className="mt-4 text-xl font-semibold">No account-linked requests found</h2>
      <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-[var(--color-warm-gray)]">Requests sent while signed in appear here. If you submitted the request without signing in, it will appear after you open the secure connection link from the Partner’s email and connect it to this verified account. Matching email addresses alone never grants access.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/client/services" className="inline-flex min-h-11 items-center rounded-full client-action-primary px-5 text-sm font-semibold text-white">Browse services</Link>
        <Link to="/client/help" className="inline-flex min-h-11 items-center rounded-full border border-[var(--color-stone-border)] px-5 text-sm font-semibold text-[var(--color-ink-black)] hover:bg-[var(--color-paper-mist)]">Need help?</Link>
      </div>
    </section>)}

    {editing && <form onSubmit={submitAnswers} className={`${card} space-y-5 p-5 sm:p-7`}>
      <div className="border-b border-[var(--color-stone-border)] pb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-cyan-edge)]">Additional information requested</p>
        <h2 className="mt-2 text-xl font-semibold">Update {editing.serviceTitle}</h2>
      </div>
      {editing.fields.map(field => <label key={field.id} className="block text-sm font-medium">
        {field.label}{field.required && <span aria-hidden="true"> *</span>}{field.required && <span className="sr-only"> (required)</span>}
        {field.type === 'boolean' ? <input type="checkbox" checked={Boolean(answers[field.id])} onChange={event => setAnswers(current => ({ ...current, [field.id]: event.target.checked }))} className="ml-3 size-4 align-middle" />
          : field.type === 'multiselect' ? <>
            <select multiple value={Array.isArray(answers[field.id]) ? answers[field.id] as string[] : []} onChange={event => setAnswers(current => ({ ...current, [field.id]: Array.from(event.target.selectedOptions, option => option.value) }))} className={`${fieldClass} min-h-24`}>
              {field.options.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
            <span className="mt-1 block text-xs font-normal text-[var(--color-warm-gray)]">Select all that apply. Use Ctrl or Command to select more than one.</span>
          </>
            : field.type === 'select' ? <select required={field.required} value={String(answers[field.id] ?? '')} onChange={event => setAnswers(current => ({ ...current, [field.id]: event.target.value }))} className={fieldClass}>
              <option value="">Choose…</option>{field.options.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
              : <input required={field.required} type={field.type === 'date' ? 'date' : field.type === 'number' ? 'number' : field.type === 'email' ? 'email' : 'text'} value={String(answers[field.id] ?? '')} onChange={event => setAnswers(current => ({ ...current, [field.id]: event.target.value }))} className={fieldClass} />}
      </label>)}
      <div className="flex flex-wrap gap-3 border-t border-[var(--color-stone-border)] pt-4">
        <button disabled={saving} className="min-h-11 client-action-primary px-5 text-sm font-semibold text-white">{saving ? 'Saving…' : 'Send response'}</button>
        <button type="button" onClick={() => setEditing(null)} className="min-h-11 border border-[var(--color-stone-border)] px-5 text-sm font-medium">Cancel</button>
      </div>
    </form>}
  </div>;
};
