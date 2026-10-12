import React from 'react';
import { Link } from 'react-router';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useWorkspace, WorkspaceState, card } from './ClientWorkspacePages';
import { ClientOverviewExperience } from '../../components/client/ClientOverviewExperience';
import { ClientNextSteps } from '../../components/client/ClientNextSteps';
import { canSignNow, clientNextSteps } from '../../components/client/clientActionEligibility';
import { ClientRequestStatus } from '../../components/client/ClientRequestStatus';
import { ClientPageHeader, ClientButton } from '../../components/client/ClientPrimitives';
import { clientDate } from '../../components/client/clientFormatting';
import { ClientChromeContext } from '../../components/client/ClientChromeContext';
import { ClientStageTracker } from '../../components/client/ClientStageTracker';

export const ClientDashboardPage: React.FC = () => {
  const { currentUser } = useApp();
  const state = useWorkspace('/client/overview');
  const data = state.data;
  const { publish } = React.useContext(ClientChromeContext);
  React.useEffect(() => { publish(data); }, [data, publish]);
  const steps = data ? clientNextSteps(data.requests, data.cases) : [];
  const notifications = data ? [...new Map<string, any>(data.cases.flatMap((item: any) =>
    item.notifications.map((notification: any) => [notification.id, { ...notification, matterId: item.matter.id }])
  )).values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5) : [];
  const team = data ? [...new Map<string, any>(data.cases.flatMap((item: any) => item.progress.map((task: any) => [`${task.handlerRole}-${task.handler}`, task]))).values()] : [];

  return <div className="client-overview w-full space-y-6">
    <section className="client-overview-banner" aria-label="Client workspace welcome">
      <div className="client-overview-banner-copy">
        <p className="client-overview-banner-kicker">LexDraft · Client workspace</p>
        <ClientPageHeader title={`Welcome back, ${currentUser.name.split(' ')[0]}`}
          subtitle={state.error ? 'Refresh to see the latest shared work.' : !data ? 'Your legal work and next steps, in one place.' : steps.length ? `${steps.length} ${steps.length === 1 ? 'item needs' : 'items need'} your attention.` : 'Follow your legal work and the latest shared updates.'}
          actions={<><span className="client-refresh-context">{data && `Updated ${clientDate(data.updatedAt)}`}<ClientButton variant="ghost" aria-label="Refresh updates" title="Refresh updates" onClick={state.refresh}><RefreshCw size={15} aria-hidden="true" /></ClientButton></span><Link to="/client/services" className="client-button client-action-primary">Request a document <ArrowRight size={15} aria-hidden="true" /></Link></>} />
      </div>
      <div className="client-overview-banner-note"><span aria-hidden="true" className="client-overview-banner-mark">LD</span><p>Shared with your legal team<br /><strong>Your work, clearly connected.</strong></p></div>
    </section>
    {!data && !state.error ? <section aria-label="Loading your workspace" role="status" className="client-overview-skeleton"><span className="sr-only">Loading your workspace…</span><div className="client-skeleton client-skeleton-wide" /><div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map(index => <div key={index} className="client-skeleton" />)}</div><div className="client-skeleton client-skeleton-wide" /></section> : <WorkspaceState {...state} />}
    {data && <>
      <ClientOverviewExperience summary={{ requests: data.requests.length, openRequests: data.requests.filter((request: any) => ['SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION'].includes(request.status)).length, matters: data.cases.length, activeMatters: data.cases.filter((item: any) => item.matter.status === 'active').length, awaiting: steps.length, documents: data.documents?.length ?? data.cases.reduce((total: number, item: any) => total + item.documents.length, 0) }} />
      <ClientNextSteps steps={steps} hasWork={!!(data.requests.length || data.cases.length)} stale={!!state.error} compactEmpty />
      <div className="client-dashboard-grid">
        <div className="min-w-0 space-y-6">
          <section aria-labelledby="client-cases-heading">
            <div className="client-panel-heading client-panel-heading-plain"><div><p className="client-kicker">Shared work</p><h2 id="client-cases-heading">Your matters</h2></div><Link to="/client/matters">View all <ArrowRight size={14} aria-hidden="true" /></Link></div>
            {data.cases.length ? <div className="grid gap-4 xl:grid-cols-2">{data.cases.slice(0, 4).map((item: any) => <Link key={item.matter.id} to={`/client/matters/${item.matter.id}`} className={`${card} client-matter-card`}>
              <p className="client-matter-code">{item.matter.matterCode || 'Shared matter'}</p><h3 className="mt-2 font-semibold">{item.matter.title}</h3>
              {item.progress[0] && <div className="client-lawyer"><span className="client-lawyer-avatar" aria-hidden="true">{item.progress[0].handler.split(/\s+/).filter(Boolean).slice(-2).map((part: string) => part[0]).join('')}</span><span>{item.progress[0].handlerRole}: {item.progress[0].handler}</span></div>}
              <ClientStageTracker item={item} />
              {item.progress[0] && <p className="client-record-meta">Updated {clientDate(item.progress[0].updatedAt)}</p>}
              <div className="client-matter-footer"><span>{item.documents.length} released {item.documents.length === 1 ? 'version' : 'versions'} · {item.signers.filter((signer: any) => canSignNow(signer)).length} ready to sign</span><ArrowRight size={15} aria-hidden="true" /></div>
            </Link>)}</div> : <div className={`${card} client-panel-empty`}><h3>No matters shared yet</h3><p>Accepted account-linked requests and securely connected guest requests appear here once your legal team shares access.</p></div>}
          </section>
          <section aria-labelledby="client-requests-heading" className="client-work-panel">
            <div className="client-panel-heading"><div><p className="client-kicker">Recent activity</p><h2 id="client-requests-heading">Your requests</h2></div><Link to="/client/requests">View all <ArrowRight size={14} aria-hidden="true" /></Link></div>
            {data.requests.length ? <div className="divide-y divide-[var(--color-stone-border)]">{data.requests.slice(0, 4).map((request: any) => <article key={request.id} className="client-activity-row">
              <div className="client-activity-row-main"><div className="client-activity-row-heading"><h3>{request.serviceTitleSnapshot}</h3><ClientRequestStatus status={request.status} compact /></div>
                <p className="client-record-meta">Submitted {clientDate(request.createdAt)}</p>
                {request.partnerResponse && <p className="client-activity-row-response">{request.partnerResponse}</p>}</div>
              {request.convertedMatterId && data.cases.some((item: any) => item.matter.id === request.convertedMatterId) && <Link className="client-activity-row-action" to={`/client/matters/${request.convertedMatterId}`}>View matter <ArrowRight size={15} aria-hidden="true" /></Link>}
            </article>)}</div> : <div className="client-panel-empty"><h3>No requests connected yet</h3><p>Requests made while signed in appear here. For an earlier guest request, open the secure connection invitation from your legal team.</p><Link to="/client/help">How sharing works <ArrowRight size={14} aria-hidden="true" /></Link></div>}
          </section>
        </div>
        <aside className="min-w-0 space-y-4">
          <section className="client-work-panel" aria-labelledby="client-team-heading"><div className="client-panel-heading"><h2 id="client-team-heading">Your legal team</h2></div><div className="client-team-list">{team.length ? team.map(task => <div key={`${task.handlerRole}-${task.handler}`} className="client-lawyer"><span className="client-lawyer-avatar" aria-hidden="true">{task.handler.split(/\s+/).filter(Boolean).slice(-2).map((part: string) => part[0]).join('')}</span><div><strong>{task.handler}</strong><p>{task.handlerRole}</p></div></div>) : <p className="client-record-meta">Team details appear when assigned work is shared.</p>}</div></section>
          <section className="client-work-panel" aria-labelledby="client-updates-heading">
            <div className="client-panel-heading"><div><p className="client-kicker">From your legal team</p><h2 id="client-updates-heading">Latest updates</h2></div></div>
            {notifications.length ? <div className="client-update-list">{notifications.map((notification: any) => <Link key={notification.id} to={`/client/matters/${notification.matterId}`}>
              <span className="client-update-dot" aria-hidden="true" /><div><h3>{notification.title}</h3><p>{notification.message}</p><time dateTime={notification.createdAt}>{clientDate(notification.createdAt)}</time></div>
            </Link>)}</div> : <div className="client-panel-empty"><p>No recorded updates yet. Current request and matter statuses are shown alongside.</p></div>}
            <p className="client-freshness">Last refreshed {new Date(data.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · Updates every 45 seconds while visible</p>
          </section>
          <section className="client-help-panel"><p className="client-kicker">Here to help</p><h2>Understand your next step</h2><p>Find guidance on shared documents, secure invitations, signing, and payments.</p><Link to="/client/help">Open help <ArrowRight size={15} aria-hidden="true" /></Link></section>
        </aside>
      </div>
    </>}
  </div>;
};
