import React from 'react';
import { ArrowUpRight, Inbox, Library, RefreshCw, Search } from 'lucide-react';
import { RequestDetailDrawer } from '../components/common/RequestDetailDrawer';
import { PartnerIntakeReview } from '../components/client-intake/PartnerIntakeReview';
import { api, ApiError } from '../services/api';
import { useApp } from '../context/AppContext';
import { PartnerClientCatalogManager } from './PartnerClientCatalogManager';
import { PageLoading } from '../components/common/PageLoading';

type RequestRow = {
  id: string;
  intakeDefinitionId?: string | null;
  intakeRevision?: number;
  status: string;
  serviceTitleSnapshot: string;
  answers: Record<string, unknown>;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  requesterUserId: string | null;
  createdAt: string;
  requester?: { name: string; email: string } | null;
  portalCanDecide?: boolean;
  portalCanPay?: boolean;
  partnerResponse?: string | null;
};
type PortalPermissions = { canDecide: boolean; canPay: boolean };
type ReviewAction = 'needs_information' | 'reject';

const OPEN_STATUSES = new Set(['SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION']);
const fieldClass = 'mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-700 dark:border-slate-700 dark:bg-slate-950';
const neutralButtonClass = 'min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800';

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

function displayAnswer(value: unknown) {
  if (Array.isArray(value)) return value.map(item => String(item)).join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (value === null || value === undefined || value === '') return '—';
  return String(value);
}

export const PartnerClientRequestsPage: React.FC = () => {
  const { users } = useApp();
  const [rows, setRows] = React.useState<RequestRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [reviewedRevisions, setReviewedRevisions] = React.useState<Record<string, number>>({});
  const [busy, setBusy] = React.useState('');
  const [assignees, setAssignees] = React.useState<Record<string, string>>({});
  const [matterCodes, setMatterCodes] = React.useState<Record<string, string>>({});
  const [dueDates, setDueDates] = React.useState<Record<string, string>>({});
  const [permissions, setPermissions] = React.useState<Record<string, PortalPermissions>>({});
  const [handlingModes, setHandlingModes] = React.useState<Record<string, 'PARTNER' | 'LAWYER'>>({});
  const [acceptingId, setAcceptingId] = React.useState('');
  const [reviewing, setReviewing] = React.useState<{ id: string; action: ReviewAction } | null>(null);
  const [responses, setResponses] = React.useState<Record<string, string>>({});
  const actionLock = React.useRef(false);
  const errorRef = React.useRef<HTMLDivElement>(null);
  const activeFormRef = React.useRef<HTMLFormElement>(null);
  const [refreshing, setRefreshing] = React.useState(false);
  const [view, setView] = React.useState<'inbox' | 'catalogue'>('inbox');
  const [catalogueVisited, setCatalogueVisited] = React.useState(false);
  const [selectedId, setSelectedId] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('');
  const closeDetails = () => { if (!actionLock.current) { setSelectedId(''); setAcceptingId(''); setReviewing(null); } };

  React.useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);
  React.useEffect(() => {
    activeFormRef.current?.querySelector<HTMLElement>('textarea, select, input')?.focus();
  }, [acceptingId, reviewing]);

  const loadSequence = React.useRef(0);
  const reload = React.useCallback(async (signal?: AbortSignal) => {
    const sequence = ++loadSequence.current;
    const response = await api.get('/partner/client-requests', { signal });
    if (signal?.aborted || sequence !== loadSequence.current) return;
    setRows(response.data.requests || []);
    setError('');
  }, []);

  React.useEffect(() => {
    let active = true;
    let pending = false;
    const controller = new AbortController();
    const load = async (initial = false) => {
      if (pending || actionLock.current) return;
      pending = true;
      try {
        await reload(controller.signal);
      } catch (loadError) {
        if (active) {
          if (loadError instanceof ApiError && [401, 403].includes(loadError.status)) setRows([]);
          setError(getErrorMessage(loadError, 'Could not reach the Client request inbox. Try again.'));
        }
      } finally {
        pending = false;
        if (active && initial) setLoading(false);
      }
    };
    void load(true);
    const onFocus = () => { if (document.visibilityState === 'visible') void load(); };
    const timer = window.setInterval(onFocus, 45_000);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => { active = false; controller.abort(); window.clearInterval(timer); window.removeEventListener('focus', onFocus); window.removeEventListener('online', onFocus); document.removeEventListener('visibilitychange', onFocus); };
  }, [reload]);

  const refreshInbox = async () => {
    if (refreshing || actionLock.current) return;
    setRefreshing(true);
    try { await reload(); }
    catch (loadError) {
      if (loadError instanceof ApiError && [401, 403].includes(loadError.status)) setRows([]);
      setError(getErrorMessage(loadError, 'Could not refresh Client requests. Your last loaded requests may be out of date.'));
    } finally { setRefreshing(false); setLoading(false); }
  };

  const refreshAfterAction = async () => {
    try { await reload(); }
    catch (loadError) {
      if (loadError instanceof ApiError && [401, 403].includes(loadError.status)) setRows([]);
      setError('Your action was saved, but the inbox could not refresh. Reload before taking another action.');
    }
  };

  const updatePermission = (request: RequestRow, key: keyof PortalPermissions, value: boolean) => {
    const current = permissions[request.id] || { canDecide: request.portalCanDecide === true, canPay: request.portalCanPay === true };
    setPermissions(previous => ({ ...previous, [request.id]: { ...current, [key]: value } }));
  };

  const review = async (request: RequestRow) => {
    if (!reviewing || reviewing.id !== request.id || actionLock.current) return;
    if (request.intakeDefinitionId && reviewedRevisions[request.id] !== request.intakeRevision) { setError('Review the latest agreement submission before responding.'); return; }
    const response = (responses[request.id] || '').trim();
    if (response.length < 2) {
      setError(reviewing.action === 'reject' ? 'Add a short reason before declining this request.' : 'Describe the information you need from the Client.');
      return;
    }
    actionLock.current = true;
    setBusy(request.id);
    setError('');
    setNotice('');
    try {
      await api.patch(`/partner/client-requests/${request.id}`, { action: reviewing.action, response, ...(request.intakeDefinitionId ? { expectedIntakeRevision: reviewedRevisions[request.id] } : {}) });
      setRows(current => current.map(row => row.id === request.id ? { ...row, status: reviewing.action === 'reject' ? 'REJECTED' : 'NEEDS_INFORMATION', partnerResponse: response } : row));
      setReviewing(null);
      setResponses(current => ({ ...current, [request.id]: '' }));
      await refreshAfterAction();
      setNotice(reviewing.action === 'reject' ? 'The request was declined and the Client response was recorded.' : 'The information request was sent to the Client workspace.');
    } catch (actionError) {
      setError(getErrorMessage(actionError, 'The request could not be updated. Check its current status and try again.'));
    } finally {
      actionLock.current = false;
      setBusy('');
    }
  };

  const accept = async (request: RequestRow) => {
    if (actionLock.current) return;
    if (request.intakeDefinitionId && reviewedRevisions[request.id] !== request.intakeRevision) { setError('Review the latest agreement submission before assigning this request.'); return; }
    const handlingMode = handlingModes[request.id] || 'LAWYER';
    const assigneeId = handlingMode === 'LAWYER' ? assignees[request.id] : undefined;
    const matterCode = (matterCodes[request.id] || '').trim();
    const dueDate = dueDates[request.id];
    const clientName = request.contactName || request.requester?.name || '';
    const missing: string[] = [];
    if (handlingMode === 'LAWYER' && !assigneeId) missing.push('select an active Lawyer');
    if (!matterCode) missing.push('enter a matter reference');
    if (!dueDate) missing.push('choose a due date');
    if (!clientName.trim()) missing.push('confirm the Client name');
    if (missing.length) { setError(`To accept this request, ${missing.join(', ')}.`); return; }

    actionLock.current = true;
    setBusy(request.id);
    setError('');
    setNotice('');
    try {
      await api.post(`/partner/client-requests/${request.id}/convert`, {
        clientName,
        ...(request.intakeDefinitionId ? { expectedIntakeRevision: reviewedRevisions[request.id] } : {}),
        matterTitle: request.serviceTitleSnapshot,
        matterCode,
        ...(assigneeId ? { assigneeId } : {}),
        handlingMode,
        dueDate: new Date(`${dueDate}T12:00:00`).toISOString(),
        ...(permissions[request.id] || { canDecide: request.portalCanDecide === true, canPay: request.portalCanPay === true })
      });
      setRows(current => current.map(row => row.id === request.id ? { ...row, status: 'CONVERTED' } : row));
      setAcceptingId('');
      await refreshAfterAction();
      setNotice('Request accepted. The matter and selected workflow assignment were created.');
    } catch (actionError) {
      setError(getErrorMessage(actionError, 'The request could not be accepted. Check the matter reference, assignment, and request status.'));
    } finally {
      actionLock.current = false;
      setBusy('');
    }
  };

  const updatePortalPermissions = async (request: RequestRow) => {
    if (actionLock.current) return;
    const current = permissions[request.id] || { canDecide: request.portalCanDecide === true, canPay: request.portalCanPay === true };
    actionLock.current = true;
    setBusy(request.id);
    setError('');
    setNotice('');
    try {
      await api.post(`/partner/client-requests/${request.id}/${request.requesterUserId ? 'authority' : 'connection'}`, current);
      await refreshAfterAction();
      setNotice(request.requesterUserId ? 'Client permissions were updated.' : `A secure Client workspace invitation was sent to ${request.contactEmail}.`);
    } catch (actionError) {
      setError(getErrorMessage(actionError, 'Client workspace permissions could not be updated. Try again.'));
    } finally {
      actionLock.current = false;
      setBusy('');
    }
  };

  const openRequests = rows.filter(request => OPEN_STATUSES.has(request.status)).length;
  const activeLawyers = users.filter(user => user.role === 'employee');
  const visibleRows = rows.filter(row => (!statusFilter || (statusFilter === 'OPEN' ? OPEN_STATUSES.has(row.status) : row.status === statusFilter))
    && `${row.serviceTitleSnapshot} ${row.contactName} ${row.contactEmail} ${row.contactPhone} ${row.id}`.toLowerCase().includes(query.trim().toLowerCase()));
  const detailsOpen = !!selectedId && rows.some(row => row.id === selectedId);
  const statusLabel = (status: string) => status === 'CONVERTED' ? 'Accepted' : status === 'REJECTED' ? 'Declined' : status.toLowerCase().replaceAll('_', ' ');

  return <main className="w-full min-w-0 space-y-5 p-4 sm:p-6 lg:p-8">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div>
      <p className="text-xs font-semibold uppercase tracking-widest text-sky-800">Partner intake</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">Client requests</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">Review incoming requests, coordinate assignments, and manage the documents clients can request.</p>
      </div>
      <button type="button" onClick={() => void refreshInbox()} disabled={loading || refreshing || Boolean(busy)} className={`${neutralButtonClass} inline-flex items-center gap-2`}><RefreshCw size={15} aria-hidden="true" className={refreshing ? 'animate-spin motion-reduce:animate-none' : ''} />{refreshing ? 'Refreshing…' : 'Refresh inbox'}</button>
    </header>

    <nav aria-label="Client request sections" className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-700">
      {([{ id: 'inbox', label: 'Request inbox', icon: Inbox }, { id: 'catalogue', label: 'Document catalogue & intake', icon: Library }] as const).map(item => <button key={item.id} type="button" aria-current={view === item.id ? 'page' : undefined} onClick={() => { setView(item.id); if (item.id === 'catalogue') setCatalogueVisited(true); }} className={`inline-flex min-h-12 items-center gap-2 border-b-2 px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-sky-700 ${view === item.id ? 'border-sky-700 text-sky-800 dark:text-sky-300' : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'}`}><item.icon size={17} aria-hidden="true" />{item.label}{item.id === 'inbox' && <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">{openRequests}</span>}</button>)}
    </nav>

    {!detailsOpen && notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">{notice}</p>}
    {!detailsOpen && error && <div ref={errorRef} tabIndex={-1} role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-100"><span>{error}</span><button type="button" onClick={() => void refreshInbox()} disabled={refreshing || Boolean(busy)} className="font-semibold underline">Reload inbox</button></div>}

    <section hidden={view !== 'inbox'} aria-labelledby="client-requests-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div><h2 id="client-requests-heading" className="text-xl font-semibold text-slate-950 dark:text-white">Request inbox</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{openRequests} {openRequests === 1 ? 'request needs' : 'requests need'} attention</p></div>
        <p className="text-xs text-slate-500 dark:text-slate-400">Open a request to review answers and take action.</p>
      </div>
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row dark:border-slate-800 dark:bg-slate-900">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-300 px-3 focus-within:ring-2 focus-within:ring-sky-700 dark:border-slate-700"><Search size={17} className="shrink-0 text-slate-500" aria-hidden="true" /><span className="sr-only">Search requests</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search document, client, email or reference" className="min-h-11 w-full min-w-0 bg-transparent text-sm outline-none" /></label>
        <label className="sm:w-52"><span className="sr-only">Filter request status</span><select value={statusFilter} onChange={event => setStatusFilter(event.target.value)} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-sky-700 dark:border-slate-700 dark:bg-slate-900"><option value="">All statuses</option><option value="OPEN">Needs attention</option>{['SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION', 'CONVERTED', 'REJECTED', 'WITHDRAWN'].map(status => <option key={status} value={status}>{statusLabel(status)}</option>)}</select></label>
      </div>
      {!loading && <p role="status" className="text-xs text-slate-500 dark:text-slate-400">Showing {visibleRows.length} of {rows.length} requests</p>}
      {loading ? <PageLoading message="Loading Client requests…" />
        : error && rows.length === 0 ? null
        : rows.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900"><h3 className="font-semibold text-slate-900 dark:text-white">No requests yet</h3><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">New requests from the Client services page will appear here.</p></div>
        : <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {!visibleRows.length && <div className="p-8 text-center"><h3 className="font-semibold">No matching requests</h3><p className="mt-2 text-sm text-slate-500">Try another search or status.</p><button type="button" onClick={() => { setQuery(''); setStatusFilter(''); }} className={`${neutralButtonClass} mt-4`}>Clear filters</button></div>}
          {visibleRows.map(request => <button key={request.id} type="button" onClick={() => { setSelectedId(request.id); setError(''); }} className="group grid min-h-24 w-full min-w-0 grid-cols-[1fr_auto] items-center gap-3 px-4 py-4 text-left hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-700 sm:px-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_10rem_auto] dark:hover:bg-slate-800/60" aria-label={`Review ${request.serviceTitleSnapshot} for ${request.contactName || request.requester?.name || 'client'}`}>
            <div className="min-w-0"><h3 className="truncate text-sm font-semibold text-slate-950 dark:text-white">{request.serviceTitleSnapshot}</h3><p className="mt-1 truncate text-sm text-slate-600 dark:text-slate-300">{request.contactName || request.requester?.name || 'Name not provided'}</p><p className="mt-1 text-xs text-slate-500 lg:hidden"><time dateTime={request.createdAt}>{new Date(request.createdAt).toLocaleDateString()}</time></p></div>
            <p className="hidden truncate text-sm text-slate-500 lg:block">{request.contactEmail || request.requester?.email || 'Email not provided'}</p>
            <div className="flex flex-col items-end gap-2 lg:items-start"><span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${request.status === 'SUBMITTED' ? 'bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-200' : request.status === 'NEEDS_INFORMATION' ? 'bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200' : request.status === 'CONVERTED' ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}>{statusLabel(request.status)}</span><span className="hidden text-xs text-slate-500 lg:block"><time dateTime={request.createdAt}>{new Date(request.createdAt).toLocaleDateString()}</time></span></div>
            <ArrowUpRight size={17} aria-hidden="true" className="hidden text-slate-400 group-hover:text-sky-800 lg:block" />
          </button>)}
        </div>}
    </section>

    <RequestDetailDrawer open={detailsOpen} busy={!!busy} onClose={closeDetails}>
      {detailsOpen && notice && <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">{notice}</p>}
      {detailsOpen && error && <div tabIndex={-1} ref={errorRef} role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-900 dark:bg-rose-950 dark:text-rose-100">{error}<button type="button" disabled={refreshing || !!busy} onClick={() => void refreshInbox()} className="ml-2 min-h-11 underline">Reload inbox</button></div>}
      {rows.filter(row => row.id === selectedId).map(request => {
          const hasClientAccount = Boolean(request.requesterUserId);
          const isOpen = OPEN_STATUSES.has(request.status);
          const mode = handlingModes[request.id] || 'LAWYER';
          const activePermissions = permissions[request.id] || { canDecide: request.portalCanDecide === true, canPay: request.portalCanPay === true };
          const contactName = request.contactName || request.requester?.name || 'Name not provided';
          const contactEmail = request.contactEmail || request.requester?.email || 'Email not provided';
          const contactPhone = request.contactPhone || 'Phone not provided';
          const statusLabel = request.status === 'CONVERTED' ? 'Accepted' : request.status === 'REJECTED' ? 'Declined' : request.status.toLowerCase().replaceAll('_', ' ');
          return <article key={request.id} aria-labelledby={`request-${request.id}`} className="space-y-5 [overflow-wrap:anywhere]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-800">Requested document</p>
                <h3 id={`request-${request.id}`} className="mt-1 text-lg font-semibold text-slate-950 dark:text-white">{request.serviceTitleSnapshot}</h3>
                <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  <div><dt className="inline text-slate-500">Client: </dt><dd className="inline font-medium text-slate-800 dark:text-slate-100">{contactName}</dd></div>
                  <div><dt className="inline text-slate-500">Email: </dt><dd className="inline break-all font-medium text-slate-800 dark:text-slate-100">{contactEmail}</dd></div>
                  <div><dt className="inline text-slate-500">Phone: </dt><dd className="inline font-medium text-slate-800 dark:text-slate-100">{contactPhone}</dd></div>
                  <div><dt className="inline text-slate-500">Received: </dt><dd className="inline text-slate-700 dark:text-slate-200"><time dateTime={request.createdAt}>{new Date(request.createdAt).toLocaleString()}</time></dd></div>
                </dl>
              </div>
              <div className="flex flex-col items-end gap-2"><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-200">{statusLabel}</span>{request.status === 'CONVERTED' && <span className={`rounded-full px-3 py-1 text-xs font-medium ${hasClientAccount ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200' : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200'}`}>{hasClientAccount ? 'Workspace connected' : 'Workspace invitation needed'}</span>}</div>
            </div>

            {isOpen && <div className="sticky top-0 z-10 flex flex-wrap gap-2 border-y border-slate-100 bg-white py-3 dark:border-slate-800 dark:bg-slate-900">
              <button type="button" disabled={Boolean(busy) || !!request.intakeDefinitionId && (request.status === 'NEEDS_INFORMATION' || reviewedRevisions[request.id] !== request.intakeRevision)} onClick={() => { setAcceptingId(acceptingId === request.id ? '' : request.id); setReviewing(null); setError(''); }} className="min-h-10 rounded-lg bg-sky-800 px-4 text-sm font-semibold text-white hover:bg-sky-900 disabled:opacity-50">{acceptingId === request.id ? 'Cancel acceptance' : 'Accept and set up matter'}</button>
              {hasClientAccount && <button type="button" disabled={Boolean(busy)} onClick={() => { setReviewing({ id: request.id, action: 'needs_information' }); setAcceptingId(''); setError(''); }} className={neutralButtonClass}>Request information</button>}
              <button type="button" disabled={Boolean(busy)} onClick={() => { setReviewing({ id: request.id, action: 'reject' }); setAcceptingId(''); setError(''); }} className="min-h-10 rounded-lg border border-rose-200 px-4 text-sm font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:text-rose-200 dark:hover:bg-rose-950/30">Decline request</button>
            </div>}

            {!request.intakeDefinitionId && Object.keys(request.answers || {}).length > 0 && <section className="rounded-lg bg-slate-50 p-4 dark:bg-slate-950/60"><h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Information provided</h4><dl className="mt-3 grid gap-x-5 gap-y-2 text-sm sm:grid-cols-2">{Object.entries(request.answers).map(([label, value]) => <div key={label}><dt className="text-slate-500">{label}</dt><dd className="font-medium text-slate-800 dark:text-slate-100">{displayAnswer(value)}</dd></div>)}</dl></section>}
            {request.intakeDefinitionId && <PartnerIntakeReview key={`${request.id}-${request.intakeRevision}`} requestId={request.id} expectedRevision={request.intakeRevision!} onReviewed={revision => { setReviewedRevisions(previous => ({ ...previous, [request.id]: revision })); setNotice(`Submission revision ${revision} reviewed.`); }} />}
            {request.partnerResponse && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100"><span className="font-semibold">Previous response: </span>{request.partnerResponse}</p>}

            {isOpen && request.intakeDefinitionId && <p className="text-xs text-slate-500">{request.status === 'NEEDS_INFORMATION' ? 'Waiting for the client’s correction before assignment.' : reviewedRevisions[request.id] === request.intakeRevision ? `Revision ${request.intakeRevision} reviewed. Assignment will use these exact answers.` : 'Review and confirm the latest submission before responding or assigning.'}</p>}


            {reviewing?.id === request.id && <form ref={activeFormRef} aria-busy={busy === request.id} onSubmit={event => { event.preventDefault(); void review(request); }} className="space-y-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
              <div><h4 className="font-semibold text-slate-900 dark:text-white">{reviewing.action === 'reject' ? 'Decline this request' : 'Ask the Client for information'}</h4><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{reviewing.action === 'reject' ? 'The reason will be shared with the Client.' : 'Explain what is needed. The request will remain open while the Client responds.'}</p></div>
              <label htmlFor={`response-${request.id}`} className="block text-sm font-medium text-slate-800 dark:text-slate-100">{reviewing.action === 'reject' ? 'Reason' : 'Information needed'}<textarea aria-label={reviewing.action === 'reject' ? 'Reason' : 'Information needed'} disabled={Boolean(busy)} id={`response-${request.id}`} required minLength={2} maxLength={2000} value={responses[request.id] || ''} onChange={event => setResponses(current => ({ ...current, [request.id]: event.target.value }))} className="mt-1 block min-h-24 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-950" /></label>
              <div className="flex flex-wrap gap-2"><button type="submit" disabled={Boolean(busy) || (responses[request.id] || '').trim().length < 2} className={`min-h-10 rounded-lg px-4 text-sm font-semibold text-white disabled:opacity-50 ${reviewing.action === 'reject' ? 'bg-rose-800 hover:bg-rose-900' : 'bg-sky-800 hover:bg-sky-900'}`}>{busy === request.id ? 'Saving…' : reviewing.action === 'reject' ? 'Confirm decline' : 'Send information request'}</button><button type="button" disabled={Boolean(busy)} onClick={() => setReviewing(null)} className={neutralButtonClass}>Cancel</button></div>
            </form>}

            {acceptingId === request.id && <form ref={activeFormRef} aria-busy={busy === request.id} onSubmit={event => { event.preventDefault(); void accept(request); }} className="space-y-4 rounded-lg border border-sky-200 bg-sky-50/60 p-4 dark:border-sky-900 dark:bg-sky-950/20" aria-labelledby={`accept-${request.id}`}>
              <div><h4 id={`accept-${request.id}`} className="font-semibold text-slate-900 dark:text-white">Matter setup and assignment</h4><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Accepting creates a Client record and matter, then starts the existing Partner or Lawyer workflow.</p></div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label htmlFor={`handling-${request.id}`} className="text-sm font-medium">Who will handle this matter?<select disabled={Boolean(busy)} id={`handling-${request.id}`} value={mode} onChange={event => setHandlingModes(current => ({ ...current, [request.id]: event.target.value as 'PARTNER' | 'LAWYER' }))} className={fieldClass}><option value="PARTNER">I will handle it</option><option value="LAWYER">Assign it to a Lawyer</option></select></label>
                {mode === 'LAWYER' && <label htmlFor={`lawyer-${request.id}`} className="text-sm font-medium">Assign Lawyer<select disabled={Boolean(busy)} id={`lawyer-${request.id}`} required value={assignees[request.id] || ''} onChange={event => setAssignees(current => ({ ...current, [request.id]: event.target.value }))} className={fieldClass}><option value="">Select an active Lawyer</option>{activeLawyers.map(user => <option key={user.id} value={user.id}>{user.name}</option>)}</select>{activeLawyers.length === 0 && <span className="mt-1 block text-xs font-normal text-rose-700">No active Lawyers are available in this organization.</span>}</label>}
                <label htmlFor={`matter-code-${request.id}`} className="text-sm font-medium">Matter reference<input disabled={Boolean(busy)} id={`matter-code-${request.id}`} required minLength={2} maxLength={30} value={matterCodes[request.id] || ''} onChange={event => setMatterCodes(current => ({ ...current, [request.id]: event.target.value }))} className={fieldClass} autoComplete="off" /></label>
                <label htmlFor={`due-date-${request.id}`} className="text-sm font-medium">Target due date<input disabled={Boolean(busy)} id={`due-date-${request.id}`} required type="date" min={new Date().toLocaleDateString('en-CA')} value={dueDates[request.id] || ''} onChange={event => setDueDates(current => ({ ...current, [request.id]: event.target.value }))} className={fieldClass} /></label>
              </div>
              <fieldset className="space-y-2 rounded-lg border border-sky-100 bg-white p-4 dark:border-sky-900 dark:bg-slate-900"><legend className="px-1 text-sm font-semibold text-slate-900 dark:text-white">Optional Client portal permissions</legend><p className="mb-3 text-xs leading-5 text-slate-600 dark:text-slate-300">Leave these off unless the Client is authorized to take these actions. Matter access alone does not grant approval or payment authority.</p><label className="flex items-start gap-2 text-sm"><input disabled={Boolean(busy)} type="checkbox" checked={activePermissions.canDecide} onChange={event => updatePermission(request, 'canDecide', event.target.checked)} className="mt-1" /><span>Allow this Client to approve released document versions or request changes.</span></label><label className="flex items-start gap-2 text-sm"><input disabled={Boolean(busy)} type="checkbox" checked={activePermissions.canPay} onChange={event => updatePermission(request, 'canPay', event.target.checked)} className="mt-1" /><span>Allow this Client to arrange and pay for document fulfillment.</span></label></fieldset>
              <div className="flex flex-wrap gap-2"><button type="submit" disabled={Boolean(busy) || (mode === 'LAWYER' && activeLawyers.length === 0)} className="min-h-11 rounded-lg bg-sky-800 px-5 text-sm font-semibold text-white hover:bg-sky-900 disabled:cursor-not-allowed disabled:opacity-50">{busy === request.id ? 'Accepting request…' : 'Confirm acceptance and create matter'}</button><button type="button" disabled={Boolean(busy)} onClick={() => setAcceptingId('')} className={neutralButtonClass}>Cancel</button></div>
            </form>}

            {request.status === 'CONVERTED' && <fieldset className="space-y-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700"><legend className="px-1 text-sm font-semibold text-slate-900 dark:text-white">Client portal permissions</legend><p className="text-xs leading-5 text-slate-600 dark:text-slate-300">{hasClientAccount ? 'Matter access is already set. Choose whether this Client can approve released versions and pay for fulfillment.' : 'This request has no connected Client account. Send a secure invitation so the Client can sign in and access this matter with the permissions you select.'}</p><div className="grid gap-2 sm:grid-cols-2"><label className="flex items-start gap-2 text-sm"><input disabled={Boolean(busy)} type="checkbox" checked={activePermissions.canDecide} onChange={event => updatePermission(request, 'canDecide', event.target.checked)} className="mt-1" /><span>Approve released versions or request changes</span></label><label className="flex items-start gap-2 text-sm"><input disabled={Boolean(busy)} type="checkbox" checked={activePermissions.canPay} onChange={event => updatePermission(request, 'canPay', event.target.checked)} className="mt-1" /><span>Arrange and pay for fulfillment</span></label></div><button type="button" disabled={Boolean(busy)} onClick={() => void updatePortalPermissions(request)} className={neutralButtonClass}>{busy === request.id ? 'Saving permissions…' : hasClientAccount ? 'Save Client permissions' : 'Send secure workspace invitation'}</button></fieldset>}
          </article>;
        })}
    </RequestDetailDrawer>

    <div hidden={view !== 'catalogue'}>{catalogueVisited && <PartnerClientCatalogManager />}</div>
  </main>;
};
