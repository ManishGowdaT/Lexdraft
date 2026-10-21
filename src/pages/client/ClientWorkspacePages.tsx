import React from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Check, Clock3, FileText, RefreshCw } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, ApiError } from '../../services/api';
import { SignatureCanvas } from '../../components/signatures/SignatureCanvas';
import { PageLoading } from '../../components/common/PageLoading';
import { canSignNow, clientNextSteps } from '../../components/client/clientActionEligibility';
import { ClientNextSteps } from '../../components/client/ClientNextSteps';
import { ClientPageHeader } from '../../components/client/ClientPrimitives';
import { ClientDetailNavigation } from '../../components/client/ClientDetailNavigation';
import { clientDate, clientDateTime, clientMatterReference, clientStatusLabel } from '../../components/client/clientFormatting';

export const card = 'rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-pure-white)] p-5';

export function useWorkspace(path: string) {
  const [snapshot, setSnapshot] = React.useState<{ path: string; data: any; error: string }>({ path, data: null, error: '' });
  const loadRef = React.useRef<(() => Promise<void>) | null>(null);
  const refresh = React.useCallback(() => { void loadRef.current?.(); }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    let busy = false;
    setSnapshot({ path, data: null, error: '' });

    const load = async () => {
      if (busy || controller.signal.aborted) return;
      busy = true;
      try {
        const response = await api.get(path, { signal: controller.signal });
        if (!controller.signal.aborted) {
          setSnapshot({ path, data: response.data, error: '' });
        }
      } catch (loadError) {
        if (!controller.signal.aborted) {
          const clearData = loadError instanceof ApiError && [401, 403, 404, 410].includes(loadError.status);
          setSnapshot(previous => ({ path, data: clearData ? null : previous.path === path ? previous.data : null, error: loadError instanceof Error ? loadError.message : 'Unable to load updates.' }));
        }
      } finally {
        busy = false;
      }
    };

    const visible = () => { if (document.visibilityState === 'visible') void load(); };
    loadRef.current = load;
    void load();
    const timer = window.setInterval(visible, 45000);
    window.addEventListener('focus', visible);
    window.addEventListener('online', visible);
    document.addEventListener('visibilitychange', visible);
    return () => {
      controller.abort();
      if (loadRef.current === load) loadRef.current = null;
      window.clearInterval(timer);
      window.removeEventListener('focus', visible);
      window.removeEventListener('online', visible);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [path]);

  return { data: snapshot.path === path ? snapshot.data : null, error: snapshot.path === path ? snapshot.error : '', refresh };
}

export function WorkspaceState({ data, error, refresh }: ReturnType<typeof useWorkspace>) {
  if (!data && !error) return <PageLoading message="Loading your updates…" />;
  if (error) return <div role="alert" className={card}>
    <p className="text-sm text-[var(--color-warm-gray)]">{error}{data && ' Showing your last loaded updates; they may be out of date.'}</p>
    <button type="button" className="mt-3 inline-flex items-center gap-2 border border-[var(--color-stone-border)] px-4 text-sm" onClick={refresh}><RefreshCw size={15} aria-hidden="true" />Try again</button>
  </div>;
  return null;
}

export function ClientCasePage() {
  const { matterId = '' } = useParams();
  const state = useWorkspace(`/client/matters/${matterId}/lifecycle`);
  const data = state.data;

  return <section className="client-case-page mx-auto w-full space-y-6">
    <Link to="/client" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-cyan-edge)] hover:underline"><ArrowLeft size={16} aria-hidden="true" />Workspace</Link>
    <WorkspaceState {...state} />
    {data && <>
      <ClientPageHeader eyebrow="Matter overview" title={data.matter.title} subtitle={clientMatterReference(data.matter.matterCode)} actions={<button type="button" className="client-button client-button-secondary inline-flex items-center gap-2" onClick={state.refresh}><RefreshCw size={15} aria-hidden="true" />Refresh updates</button>} />
      <ClientNextSteps steps={clientNextSteps([], [data])} hasWork stale={!!state.error} />
      <ClientDetailNavigation links={[{ id: 'case-documents', label: 'Documents & signing' }, { id: 'case-tasks', label: 'Legal team' }, { id: 'case-fulfillment', label: 'Costs & delivery' }, { id: 'case-updates', label: 'Updates' }]} />

      <section id="case-tasks" tabIndex={-1} className={`${card} client-case-section`} aria-labelledby="case-tasks-heading">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--color-paper-mist)] text-[var(--color-cyan-edge)]"><Clock3 size={18} aria-hidden="true" /></span>
          <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-warm-gray)]">Current snapshot</p><h2 id="case-tasks-heading" className="mt-1 text-lg font-semibold">Current legal team tasks</h2></div>
        </div>
        <p className="mt-4 text-sm leading-6 text-[var(--color-warm-gray)]">Live status from the case’s assigned workflow tasks. This is the current snapshot; it is not an event-by-event activity history.</p>
        {data.progress.length ? <details className="client-team-task-details"><summary>View assigned tasks ({data.progress.length})</summary><ol className="mt-5 space-y-4">
          {data.progress.map((task: any, index: number) => <li key={`${task.label}-${index}`} className="relative border-l border-[var(--color-stone-muted)] pb-2 pl-5 last:pb-0">
            <span aria-hidden="true" className="absolute -left-[5px] top-1 size-2.5 rounded-full bg-[var(--color-cyan-edge)] ring-4 ring-[var(--color-pure-white)]" />
            <h3 className="font-semibold">{task.label}</h3>
            <p className="mt-1 text-sm text-[var(--color-warm-gray)]">{task.handlerRole}: {task.handler}</p>
            <p className="mt-1 text-xs text-[var(--color-warm-gray)]">Updated {clientDateTime(task.updatedAt)}{task.dueDate ? ` · Due ${clientDate(task.dueDate)}` : ''}</p>
          </li>)}
        </ol></details> : <p className="mt-5 border-t border-[var(--color-stone-border)] pt-4 text-sm text-[var(--color-warm-gray)]">Your Partner has not created a workflow task for this case yet.</p>}
      </section>

      <section id="case-documents" tabIndex={-1} className={`${card} client-case-section`} aria-labelledby="case-documents-heading">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--color-paper-mist)] text-[var(--color-cyan-edge)]"><FileText size={18} aria-hidden="true" /></span>
          <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-warm-gray)]">Released content</p><h2 id="case-documents-heading" className="mt-1 text-lg font-semibold">Documents and signing</h2></div>
        </div>
        <p className="mt-4 text-sm leading-6 text-[var(--color-warm-gray)]">Only document versions your legal team released to this account appear here. Private drafts stay with the legal team.</p>
        {data.documents.length ? <div className="mt-4 divide-y divide-[var(--color-stone-border)] border-y border-[var(--color-stone-border)]">
          {data.documents.map((release: any) => <Link key={release.id} to={`/client/documents/${release.id}`} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
            <span><span className="block font-semibold">{release.document.title}</span><span className="mt-1 block text-sm text-[var(--color-warm-gray)]">Version {release.documentVersion.versionNumber}</span></span>
            <span className="inline-flex items-center gap-2 text-sm font-medium text-[var(--color-cyan-edge)]">{release.approval?.status || 'Released'} <ArrowRight size={15} aria-hidden="true" /></span>
          </Link>)}
        </div> : <p className="mt-4 border-t border-[var(--color-stone-border)] pt-4 text-sm text-[var(--color-warm-gray)]">No version has been released yet. Once released, you can open it here to read, approve, or request changes when authorized.</p>}
        {data.signers.length > 0 && <div className="mt-5 border-t border-[var(--color-stone-border)] pt-5">
          <h3 className="font-semibold">Signing invitations</h3>
          <ul className="mt-2 space-y-3">
            {data.signers.map((signer: any) => <li key={signer.id} className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="text-[var(--color-warm-gray)]">Signing status: <span className="font-medium capitalize text-[var(--color-ink-black)]">{signer.status.toLowerCase()}</span></span>
              {canSignNow(signer) && <Link to={`/client/signatures/${signer.id}`} className="inline-flex items-center gap-1 font-semibold text-[var(--color-cyan-edge)] hover:underline">Review and sign <ArrowRight size={15} aria-hidden="true" /></Link>}
            </li>)}
          </ul>
        </div>}
      </section>

      <section id="case-fulfillment" tabIndex={-1} className={`${card} client-case-section client-case-fulfillment`} aria-labelledby="case-fulfillment-heading">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-warm-gray)]">Case costs and delivery</p>
        <h2 id="case-fulfillment-heading" className="mt-1 text-lg font-semibold">Payments and fulfillment</h2>
        {data.quotes.length || data.deliveries.length ? <div className="mt-4 space-y-4">
          {data.quotes.map((quote: any) => <div key={quote.id} className="border-t border-[var(--color-stone-border)] pt-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-warm-gray)]">Quote and payment</p>
            <p className="mt-1 font-semibold">{quote.currency} {(quote.totalPaise / 100).toFixed(2)}</p>
            <p className="mt-1 text-sm text-[var(--color-warm-gray)]">{quote.orders.length ? quote.orders.map((order: any) => `${clientStatusLabel(order.status)} (${order.provider})`).join(', ') : 'Not paid'}</p>
          </div>)}
          {data.deliveries.map((delivery: any, index: number) => <div key={`delivery-${index}`} className="border-t border-[var(--color-stone-border)] pt-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-warm-gray)]">Delivery</p>
            <p className="mt-1 font-medium">{clientStatusLabel(delivery.option)} · {clientStatusLabel(delivery.status)}{delivery.isMock ? ' · Simulated delivery' : ''}</p>
            {delivery.pickupAddress && <p className="mt-1 text-sm text-[var(--color-warm-gray)]">Pickup: {delivery.pickupAddress}</p>}
            {delivery.events.length > 0 && <ul className="mt-3 space-y-2 border-l border-[var(--color-stone-muted)] pl-4">
              {delivery.events.map((event: any, eventIndex: number) => <li key={`delivery-event-${eventIndex}`} className="text-sm"><span className="font-medium">{clientStatusLabel(event.toStatus)}</span><time className="ml-2 text-xs text-[var(--color-warm-gray)]">{clientDateTime(event.createdAt)}</time></li>)}
            </ul>}
          </div>)}
        </div> : <p className="mt-3 text-sm text-[var(--color-warm-gray)]">Payment and fulfillment records appear here after your legal team starts that step.</p>}
      </section>

      <section id="case-updates" tabIndex={-1} className={`${card} client-case-section`} aria-labelledby="case-updates-heading">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-warm-gray)]">Case activity</p>
        <h2 id="case-updates-heading" className="mt-1 text-lg font-semibold">Updates</h2>
        {data.notifications.length ? <ul className="mt-4 divide-y divide-[var(--color-stone-border)] border-t border-[var(--color-stone-border)]">
          {data.notifications.map((notification: any) => <li key={notification.id} className="py-4 first:pt-4">
            <h3 className="font-semibold">{notification.title}</h3>
            <p className="mt-1 text-sm leading-6 text-[var(--color-warm-gray)]">{notification.message}</p>
            <time className="mt-2 block text-xs text-[var(--color-warm-gray)]">{clientDateTime(notification.createdAt)}</time>
          </li>)}
        </ul> : <p className="mt-3 text-sm leading-6 text-[var(--color-warm-gray)]">No case notifications yet. Current task and document status are shown above.</p>}
      </section>
    </>}
  </section>;
}

export function ClientClaimPage() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const claim = async () => {
    setBusy(true);
    try {
      const response = await api.post('/client/claim', { token });
      navigate(`/client/matters/${response.data.matterId}`, { replace: true });
    } catch (claimError) {
      setError(claimError instanceof Error ? claimError.message : 'Unable to connect request.');
    } finally {
      setBusy(false);
    }
  };
  return <section className={`${card} client-claim-page mx-auto max-w-3xl`}>
    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-cyan-edge)]">Secure connection</p>
    <h1 className="mt-2 text-2xl font-semibold">Connect your accepted request</h1>
    <p className="mt-3 text-sm leading-6 text-[var(--color-warm-gray)]">Sign in with the verified email that received this invitation. Connecting makes this case and its released updates available in your workspace.</p>
    {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    <button type="button" disabled={busy || !/^[a-f0-9]{64}$/.test(token)} onClick={() => void claim()} className="mt-5 client-action-primary px-5 text-sm font-semibold disabled:opacity-50">{busy ? 'Connecting…' : 'Connect request'}</button>
  </section>;
}

export function ClientSigningPage() {
  const { signerId = '' } = useParams();
  const state = useWorkspace(`/client/signatures/${signerId}`);
  const [signature, setSignature] = React.useState<string | null>(null);
  const [consent, setConsent] = React.useState(false);
  const [reason, setReason] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState('');
  const responseRecorded = message === 'Your response was recorded.';

  const act = async (action: 'sign' | 'decline') => {
    setBusy(true);
    try {
      await api.post(`/client/signatures/${signerId}/${action}`, action === 'sign' ? { signatureData: signature, consent } : { declineReason: reason });
      setMessage('Your response was recorded.');
      state.refresh();
    } catch (actionError) {
      setMessage(actionError instanceof Error ? actionError.message : 'Unable to record response.');
    } finally {
      setBusy(false);
    }
  };

  return <section className="client-signing-page mx-auto w-full space-y-6">
    <Link to="/client" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-cyan-edge)] hover:underline"><ArrowLeft size={16} aria-hidden="true" />Workspace</Link>
    {message && <p role={responseRecorded ? 'status' : 'alert'} className={`${card} flex items-center gap-2 text-sm`}>
      {responseRecorded ? <Check size={16} className="shrink-0 text-[var(--color-vivid-green)]" aria-hidden="true" /> : <AlertCircle size={16} className="shrink-0 text-rose-700" aria-hidden="true" />}
      {message}
    </p>}
    <WorkspaceState {...state} />
    {state.data && <>
      <ClientPageHeader eyebrow="Secure signing invitation" title={`Sign ${state.data.title}`} subtitle={`Version ${state.data.version} · Prepared for ${state.data.signerName}`} />
      <ClientDetailNavigation links={[{ id: 'signing-reader', label: 'Read your document' }, { id: 'signing-response', label: 'Your signature & response' }]} />
      <div className="client-signing-layout">

      <section id="signing-reader" tabIndex={-1} className={`${card} client-signing-document`} aria-labelledby="signature-document-heading">
        <div className="mb-4 flex items-center gap-3 border-b border-[var(--color-stone-border)] pb-4">
          <span className="grid size-10 place-items-center rounded-full bg-[var(--color-paper-mist)] text-[var(--color-cyan-edge)]"><FileText size={18} aria-hidden="true" /></span>
          <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-warm-gray)]">Review before signing</p><h2 id="signature-document-heading" className="mt-1 font-semibold">Document content</h2></div>
        </div>
        <article className="prose prose-slate max-w-none dark:prose-invert" dangerouslySetInnerHTML={{ __html: state.data.contentHtml }} />
      </section>

      <section id="signing-response" tabIndex={-1} className={`${card} client-signing-actions space-y-5`} aria-labelledby="signature-action-heading">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-cyan-edge)]">Your response</p>
          <h2 id="signature-action-heading" className="mt-1 text-xl font-semibold">Electronic signature</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--color-warm-gray)]">Draw your signature, review the consent statement, then choose whether to sign or decline.</p>
        </div>

        <div className="client-signature-pad rounded-lg border border-[var(--color-stone-border)] bg-[var(--color-paper-mist)] p-3 sm:p-4">
          <SignatureCanvas onSignatureChange={setSignature} clientPalette />
        </div>

        <label className="flex items-start gap-3 rounded-lg border border-[var(--color-stone-border)] p-4 text-sm leading-6">
          <input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} className="mt-1 size-4 shrink-0" />
          <span>I reviewed this version and consent to sign electronically.</span>
        </label>

        <button type="button" disabled={busy || !signature || !consent} onClick={() => void act('sign')} className="min-h-11 client-action-primary px-5 text-sm font-semibold disabled:opacity-50">{busy ? 'Recording signature…' : 'Sign this version'}</button>

        <details className="client-signing-decline border-t border-[var(--color-stone-border)] pt-5"><summary>Prefer not to sign? Decline with a reason</summary>
          <label className="block text-sm font-medium">Reason for declining
            <textarea className="mt-2 block w-full rounded-md border border-[var(--color-stone-border)] p-3 text-sm" maxLength={2000} rows={3} value={reason} onChange={event => setReason(event.target.value)} aria-describedby="decline-reason-help" />
          </label>
          <p id="decline-reason-help" className="mt-1 text-xs text-[var(--color-warm-gray)]">Enter at least two characters to enable decline.</p>
          <button type="button" disabled={busy || reason.trim().length < 2} onClick={() => void act('decline')} className="client-action-danger mt-3 min-h-11 border border-[var(--color-stone-border)] px-5 text-sm font-semibold disabled:opacity-50">{busy ? 'Recording response…' : 'Decline signing'}</button>
        </details>
      </section>
      </div>
    </>}
  </section>;
}
