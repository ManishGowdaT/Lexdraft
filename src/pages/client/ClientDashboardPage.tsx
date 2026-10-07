import React from 'react';
import { Link } from 'react-router';
import { AlertCircle, ArrowRight, RefreshCw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useWorkspace, WorkspaceState, card } from './ClientWorkspacePages';
import { ClientOverviewExperience } from '../../components/client/ClientOverviewExperience';
import { ClientRequestStatus } from '../../components/client/ClientRequestStatus';
import { PageHeader } from '../../components/common/PageHeader';

export const ClientDashboardPage: React.FC = () => {
  const { currentUser } = useApp();
  const state = useWorkspace('/client/overview');
  const data = state.data;
  const notifications = data
    ? data.cases.flatMap((item: any) => item.notifications.map((notification: any) => ({ ...notification, matterId: item.matter.id })))
      .sort((left: any, right: any) => right.createdAt.localeCompare(left.createdAt))
      .slice(0, 20)
    : [];

  return <div className="client-overview w-full space-y-6">
    <PageHeader
      eyebrow="CLIENT WORKSPACE"
      title={`Welcome, ${currentUser.name.split(' ')[0]}`}
      subtitle="Track requests, shared matters, documents, and updates from your legal team."
      actions={<>
        <Link to="/client/services" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2">Browse services <ArrowRight size={15} aria-hidden="true" /></Link>
        <button type="button" aria-label="Refresh updates" onClick={state.refresh} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--color-stone-border)] bg-white px-4 text-sm font-medium transition-colors hover:bg-[var(--color-paper-mist)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2">
          <RefreshCw size={15} aria-hidden="true" />
          Refresh
        </button>
      </>}
    />

    <ClientOverviewExperience summary={data ? { requests: data.requests.length, matters: data.cases.length, documents: data.cases.reduce((total: number, item: any) => total + item.documents.length, 0) } : undefined} />
    {data?.requests.some((request: any) => request.status === 'NEEDS_INFORMATION') && <div className="client-attention-callout" role="status">
      <span className="client-attention-icon"><AlertCircle size={18} aria-hidden="true" /></span>
      <div className="min-w-0"><p className="font-semibold">A response is needed from you</p><p className="mt-1 text-sm">Your legal team requested information for a service request.</p></div>
      <Link to="/client/requests" className="client-attention-action">Review request <ArrowRight size={15} aria-hidden="true" /></Link>
    </div>}
    <WorkspaceState {...state} />

    {data && <>
      <section aria-labelledby="client-requests-heading">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-warm-gray)]">Your activity</p>
            <h2 id="client-requests-heading" className="mt-1 text-xl font-semibold">Your requests</h2>
          </div>
          <Link to="/client/requests" className="text-sm font-semibold text-[var(--color-cyan-edge)] hover:underline">All requests <ArrowRight size={15} className="ml-1 inline" aria-hidden="true" /></Link>
        </div>
        <div className={`${card} overflow-hidden p-0`}>
          {data.requests.length ? <div className="divide-y divide-[var(--color-stone-border)]">
            {data.requests.map((request: any) => <article key={request.id} className="client-activity-row">
              <div className="client-activity-row-main">
                <div className="client-activity-row-heading">
                  <h3 className="font-semibold">{request.serviceTitleSnapshot}</h3>
                  <ClientRequestStatus status={request.status} compact />
                </div>
                {request.partnerResponse && <p className="client-activity-row-response">{request.partnerResponse}</p>}
              </div>
              {request.convertedMatterId && data.cases.some((item: any) => item.matter.id === request.convertedMatterId) && <Link className="client-activity-row-action" to={`/client/matters/${request.convertedMatterId}`}>Track matter <ArrowRight size={15} aria-hidden="true" /></Link>}
            </article>)}
          </div> : <div className="py-2">
            <p className="font-medium">No requests connected yet</p>
            <p className="mt-2 text-sm leading-6 text-[var(--color-warm-gray)]">For a previous public request, open the secure connection link from your Partner.</p>
          </div>}
        </div>
      </section>

      <section aria-labelledby="client-cases-heading">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-warm-gray)]">Work in progress</p>
            <h2 id="client-cases-heading" className="mt-1 text-xl font-semibold">Your cases and next actions</h2>
          </div>
          <Link to="/client/matters" className="text-sm font-semibold text-[var(--color-cyan-edge)] hover:underline">All matters <ArrowRight size={15} className="ml-1 inline" aria-hidden="true" /></Link>
        </div>
        {data.cases.length ? <div className="grid gap-4 md:grid-cols-2">
          {data.cases.map((item: any) => <Link key={item.matter.id} to={`/client/matters/${item.matter.id}`} className={`${card} group block transition-colors hover:border-[var(--color-cyan-edge)]`}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-lg font-semibold tracking-tight group-hover:text-[var(--color-deep-sapphire)]">{item.matter.title}</h3>
                <p className="mt-2 text-sm font-medium">{item.progress[0]?.label || 'Partner review'}</p>
                {item.progress[0] && <p className="mt-1 text-sm text-[var(--color-warm-gray)]">{item.progress[0].handlerRole}: {item.progress[0].handler}</p>}
              </div>
              <ArrowRight size={17} className="mt-1 shrink-0 text-[var(--color-cyan-edge)] transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[var(--color-stone-border)] pt-4 text-sm">
              <p><span className="block text-xs text-[var(--color-warm-gray)]">Released versions</span><span className="mt-1 block font-semibold">{item.documents.length}</span></p>
              <p><span className="block text-xs text-[var(--color-warm-gray)]">Signing invitations</span><span className="mt-1 block font-semibold">{item.signers.filter((signer: any) => signer.status === 'PENDING').length}</span></p>
            </div>
            {item.quotes.length > 0 && <div className="mt-4 space-y-2 border-t border-[var(--color-stone-border)] pt-4">
              {item.quotes.map((quote: any) => <p key={quote.id} className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm"><span className="text-[var(--color-warm-gray)]">Quote and payment</span><span className="font-medium">{quote.currency} {(quote.totalPaise / 100).toFixed(2)} · {quote.orders.map((order: any) => order.status).join(', ') || 'Not paid'}</span></p>)}
            </div>}
            {item.deliveries.length > 0 && <div className="mt-4 space-y-2 border-t border-[var(--color-stone-border)] pt-4">
              {item.deliveries.map((delivery: any, index: number) => <p key={`${item.matter.id}-delivery-${index}`} className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm"><span className="text-[var(--color-warm-gray)]">Delivery</span><span className="font-medium">{delivery.status.replaceAll('_', ' ')}{delivery.isMock ? ' (simulated)' : ''}</span></p>)}
            </div>}
            <span className="mt-5 block border-t border-[var(--color-stone-border)] pt-4 text-sm font-semibold text-[var(--color-cyan-edge)]">View complete updates</span>
          </Link>)}
        </div> : <div className={card}>
          <h3 className="font-semibold">No cases to show yet</h3>
          <p className="mt-2 text-sm leading-6 text-[var(--color-warm-gray)]">Accepted signed-in requests appear automatically. Public requests require the secure connection invitation.</p>
        </div>}
      </section>

      <section aria-labelledby="client-updates-heading">
        <div className="mb-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-warm-gray)]">Latest from your legal team</p>
          <h2 id="client-updates-heading" className="mt-1 text-xl font-semibold">Recent updates</h2>
        </div>
        <div className={card}>
          {notifications.length ? <div className="divide-y divide-[var(--color-stone-border)]">
            {notifications.map((notification: any) => <Link key={notification.id} className="block py-4 first:pt-0 last:pb-0 hover:bg-[var(--color-paper-mist)]" to={`/client/matters/${notification.matterId}`}>
                <p className="font-semibold">{notification.title}</p>
                <p className="mt-1 text-sm leading-6 text-[var(--color-warm-gray)]">{notification.message}</p>
              </Link>)}
          </div> : <p className="text-sm leading-6 text-[var(--color-warm-gray)]">No recent updates. Current request and case status are shown above.</p>}
          <p className="mt-5 border-t border-[var(--color-stone-border)] pt-4 text-xs leading-5 text-[var(--color-warm-gray)]">Updated {new Date(data.updatedAt).toLocaleString()} · Automatically refreshes every 45 seconds while visible</p>
        </div>
      </section>

      <div className="flex flex-col items-start justify-between gap-3 border-t border-[var(--color-stone-border)] pt-6 sm:flex-row sm:items-center">
        <p className="text-sm text-[var(--color-warm-gray)]">Need help choosing a document?</p>
        <Link className="inline-flex min-h-11 items-center gap-2 rounded-full client-action-primary px-5 text-sm font-semibold text-white" to="/client/services">Browse legal services <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
    </>}
  </div>;
};
