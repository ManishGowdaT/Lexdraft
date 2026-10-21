import React from 'react';
import { Link } from 'react-router';
import { ArrowRight, RefreshCw, ArrowUpRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { api, ApiError } from '../../services/api';
import { useWorkspace, WorkspaceState } from './ClientWorkspacePages';
import { ClientRequestStatus } from '../../components/client/ClientRequestStatus';
import { clientNextSteps } from '../../components/client/clientActionEligibility';
import { clientDate, clientMatterReference } from '../../components/client/clientFormatting';
import { ClientStageTracker } from '../../components/client/ClientStageTracker';
import { ClientChromeContext } from '../../components/client/ClientChromeContext';
import { clientHomeAction, unlinkedHomeRequests, type HomeDraft } from '../../components/client/clientHomePresentation';
import { ClientServiceDiscovery } from '../../components/client/ClientServiceDiscovery';

export const ClientDashboardPage: React.FC = () => {
  const { currentUser } = useApp();
  const state = useWorkspace('/client/overview');
  const data = state.data;
  const { publish } = React.useContext(ClientChromeContext);
  const [drafts, setDrafts] = React.useState<HomeDraft[]>([]);
  const [draftLoading, setDraftLoading] = React.useState(true);
  const [draftError, setDraftError] = React.useState(false);
  const [retry, setRetry] = React.useState(0);
  React.useEffect(() => { publish(data); }, [data, publish]);
  React.useEffect(() => {
    const controller = new AbortController();
    setDraftLoading(true);
    api.get('/client/intake-drafts', { signal: controller.signal }).then(response => {
      if (!controller.signal.aborted) { setDrafts(Array.isArray(response.data) ? response.data : []); setDraftError(false); }
    }).catch(error => {
      if (!controller.signal.aborted) { setDrafts([]); setDraftError(!(error instanceof ApiError && error.status === 503)); }
    }).finally(() => { if (!controller.signal.aborted) setDraftLoading(false); });
    return () => controller.abort();
  }, [retry]);
  const steps = data ? clientNextSteps(data.requests, data.cases) : [];
  const action = data ? clientHomeAction(data, drafts) : null;
  const pendingDrafts = (draftLoading || draftError) && !steps.length;
  const requests = data ? unlinkedHomeRequests(data) : [];
  const releases = data ? (data.documents || data.cases.flatMap((item: any) => item.documents)) : [];
  const updates: any[] = data ? [...new Map<string, any>(data.cases.flatMap((item: any) => (item.notifications || []).map((notice: any) => [notice.id, { ...notice, matterId: item.matter.id }]))).values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3) : [];
  const hasWork = data && (data.requests.length || data.cases.length || releases.length || drafts.length);
  return <div className="client-folio-home client-desk-home">
    <header className="client-desk-introduction">
      <div><p className="client-page-eyebrow">Welcome, {currentUser.name.split(' ')[0]} · Your personal legal desk</p><h1>{!data || draftLoading ? 'Your legal documents.' : hasWork ? <>Your legal work, <em>made clear.</em></> : <>Life moves forward. <em>Make it official.</em></>}</h1><p>{!data ? 'Your agreements and next steps, in one place.' : hasWork ? 'The details, the decisions and the next step. All right here.' : 'Find your agreement, share the details and move forward with your legal team.'}</p></div>
      <div className="client-folio-primary" aria-label="Your primary next action">
        {action && !pendingDrafts ? <><span>{action.context}</span><Link to={action.to} state={action.state} className="client-button client-action-primary">{action.label}<ArrowRight size={17} aria-hidden="true" /></Link></> : <p role="status">{state.error ? 'Refresh to check your next step.' : draftError ? 'Check your saved drafts to continue.' : 'Finding your next step…'}</p>}
      </div>
    </header>
    <div className="client-folio-utility client-compact-status"><span>{data ? `Last refreshed ${clientDate(data.updatedAt)}` : 'Loading your shared work'}</span><button type="button" aria-label="Refresh updates" onClick={state.refresh}><RefreshCw size={14} aria-hidden="true" />Refresh</button><Link to="/client/services">Browse services <ArrowUpRight size={14} aria-hidden="true" /></Link></div>
    <WorkspaceState {...state} />
    {draftError && <p role="alert" className="client-folio-notice">Saved drafts could not be checked. <button type="button" onClick={() => setRetry(n => n + 1)}>Retry draft check</button> · <Link to="/client/services">View drafts in Services</Link></p>}
    {data && <>
      {steps.length > 0 && <section className="client-folio-attention" aria-labelledby="folio-actions"><div><p className="client-page-eyebrow">Your next steps</p><h2 id="folio-actions">A moment of your attention.</h2></div><ul>{steps.map(step => <li key={step.id}><div><h3>{step.title}</h3><p>{step.description}</p>{step.expiresAt && <p>Available until {clientDate(step.expiresAt)}</p>}</div><Link to={step.to} state={step.requestId ? { informationRequestId: step.requestId } : undefined}>{step.action}<ArrowRight size={15} aria-hidden="true" /></Link></li>)}</ul></section>}
      {!hasWork && !draftLoading && <ClientServiceDiscovery />}
      {!hasWork && !draftLoading && <section className="client-folio-onboarding desk-how-it-works" aria-labelledby="folio-start"><h2 id="folio-start">From a first detail to a finished document.</h2><ol><li><span>01</span><h3>Choose your document</h3><p>Find the agreement you need from the available services.</p></li><li><span>02</span><h3>Share the details</h3><p>Complete your form at your own pace. Save a private draft whenever you need.</p></li><li><span>03</span><h3>Your team takes it forward</h3><p>A Partner reviews your request and shares the work when it is ready.</p></li></ol><Link to="/client/help">How requests and sharing work <ArrowRight size={15} aria-hidden="true" /></Link></section>}
      {(data.cases.length > 0 || requests.length > 0) && <section aria-labelledby="folio-agreements" className="client-folio-work"><div className="client-folio-section-title"><div><p className="client-page-eyebrow">Your personal folio</p><h2 id="folio-agreements">Agreements in focus</h2></div><Link to="/client/matters">All agreements <ArrowRight size={15} aria-hidden="true" /></Link></div>
        <div className={`client-showcase-grid${data.cases.length + requests.length === 1 ? ' is-single' : ''}`}>{data.cases.slice(0, 3).map((item: any) => <article key={item.matter.id} className="client-folio-record"><div className="client-showcase-copy"><p className="client-page-eyebrow">{clientMatterReference(item.matter.matterCode)}</p><h3>{item.matter.title}</h3>{item.progress?.[0]?.handler && <p className="client-folio-record-note">{item.progress[0].handlerRole}: {item.progress[0].handler}</p>}<ClientStageTracker item={item} /></div><Link to={`/client/matters/${item.matter.id}`}>View progress <ArrowRight size={17} aria-hidden="true" /></Link></article>)}
        {requests.slice(0, 3).map((request: any) => <article key={request.id} className="client-folio-record"><div className="client-showcase-copy"><p className="client-page-eyebrow">Request · {clientDate(request.createdAt)}</p><h3>{request.serviceTitleSnapshot}</h3><p>{request.partnerResponse || 'Your request has been sent to your legal team.'}</p></div><div className="client-folio-record-end"><ClientRequestStatus status={request.status} /><Link to="/client/requests">View request <ArrowRight size={15} aria-hidden="true" /></Link></div></article>)}
        </div><Link to="/client/requests" className="client-folio-text-link">View all requests <ArrowRight size={15} aria-hidden="true" /></Link>
      </section>}
      {drafts.length > 0 && <section className="client-folio-saved" aria-labelledby="folio-drafts"><div><p className="client-page-eyebrow">Private, until you send</p><h2 id="folio-drafts">Pick up where you left off.</h2></div><ul>{drafts.slice(0, 3).map(draft => <li key={draft.id}><span>{draft.definition.template?.clientTitle || 'Agreement draft'}<small>Saved {clientDate(draft.updatedAt)}</small></span><Link to="/client/services" state={{ resumeDraftId: draft.id }}>Continue draft <ArrowRight size={15} aria-hidden="true" /></Link></li>)}</ul><Link to="/client/services">All private drafts</Link></section>}
      {releases.length > 0 && <section className="client-folio-work" aria-labelledby="folio-documents"><div className="client-folio-section-title"><h2 id="folio-documents">Shared with you</h2><Link to="/client/documents">All documents <ArrowRight size={15} aria-hidden="true" /></Link></div>{releases.slice(0, 3).map((release: any) => <Link key={release.id} to={`/client/documents/${release.id}`} className="client-folio-document"><span>{release.document.title}<small>Version {release.documentVersion.versionNumber}</small></span><span>Open document <ArrowUpRight size={15} aria-hidden="true" /></span></Link>)}</section>}
      {hasWork && <ClientServiceDiscovery />}<div className="client-folio-closing">{updates.length > 0 && <section aria-labelledby="folio-updates"><p className="client-page-eyebrow">From your legal team</p><h2 id="folio-updates">Latest shared updates</h2>{updates.map(notice => <Link key={notice.id} to={`/client/matters/${notice.matterId}`}><strong>{notice.title}</strong><p>{notice.message}</p><small>{clientDate(notice.createdAt)}</small></Link>)}</section>}<section><p className="client-page-eyebrow">Here to help</p><h2>A little clarity goes a long way.</h2><p>Questions about shared access, reviewing a document or what happens next?</p><Link to="/client/help">Help & guidance <ArrowRight size={15} aria-hidden="true" /></Link></section></div>
    </>}
  </div>;
};
