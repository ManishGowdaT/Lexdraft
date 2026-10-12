import { ArrowRight, CheckCircle2, ClipboardList, FileCheck2, PenLine } from 'lucide-react';
import { Link } from 'react-router';
import type { ClientNextStep } from './clientActionEligibility';
import { clientDate } from './clientFormatting';

export function ClientNextSteps({ steps, hasWork, stale = false, compactEmpty = false }: { steps: ClientNextStep[]; hasWork: boolean; stale?: boolean; compactEmpty?: boolean }) {
  if (!steps.length && compactEmpty) return <div className="client-step-slim" id="client-next-steps-heading"><CheckCircle2 size={16} aria-hidden="true" /><span>{stale ? 'Refresh to check your next steps.' : hasWork ? 'No review, signature, or response needed right now.' : 'Choose a document to begin; shared work will appear here.'}</span><Link to="/client/help">How it works</Link></div>;
  return <section className="client-next-steps" aria-labelledby="client-next-steps-heading">
    <div className="client-panel-heading">
      <div><h2 id="client-next-steps-heading">Needs your attention</h2></div>
      <span className="client-count">{steps.length} {steps.length === 1 ? 'action' : 'actions'}</span>
    </div>
    {steps.length ? <ul className="client-step-list">{steps.map(step => {
      const Icon = step.kind === 'information' ? ClipboardList : step.kind === 'review' ? FileCheck2 : PenLine;
      const expiry = step.expiresAt ? Date.parse(step.expiresAt) : NaN;
      const dueSoon = Number.isFinite(expiry) && expiry > Date.now() && expiry - Date.now() <= 24 * 60 * 60 * 1000;
      return <li key={step.id} className={`client-step-row client-step-${step.kind}${dueSoon ? ' client-step-due-soon' : ''}`}>
        <span className="client-step-icon"><Icon size={19} aria-hidden="true" /></span>
        <div className="client-step-copy"><h3>{step.title}</h3><p>{step.description}</p>{step.expiresAt && <p className="client-step-deadline">Available until {clientDate(step.expiresAt)}</p>}</div>
        {dueSoon && <span className="client-step-urgency">Due soon</span>}
        <Link className="client-step-action" to={step.to} state={step.requestId ? { informationRequestId: step.requestId } : undefined}>{step.action}<ArrowRight size={15} aria-hidden="true" /></Link>
      </li>;
    })}</ul> : <div className="client-step-empty">
      <CheckCircle2 size={22} aria-hidden="true" />
      <div><h3>{stale ? 'Refresh to check your next steps' : hasWork ? 'No review or response needed right now' : 'Start your legal request'}</h3><p>{stale ? 'Your last loaded information may be out of date.' : hasWork ? 'Follow the current status of your shared work below. Payment and delivery details are available within each document.' : 'Choose a service to send a request. Your legal team will share the related matter and documents when ready.'}</p></div>
      {!hasWork && <Link className="client-step-action" to="/client/services">Explore services<ArrowRight size={15} aria-hidden="true" /></Link>}
    </div>}
  </section>;
}
