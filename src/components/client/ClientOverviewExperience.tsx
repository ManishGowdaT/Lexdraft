import React from 'react';
import { Link } from 'react-router';
import { ClipboardCheck, ClipboardList, FileText, FolderOpen } from 'lucide-react';

type OverviewSummary = { requests: number; matters: number; documents: number; awaiting?: number; activeMatters?: number; openRequests?: number };

/** A compact client summary that uses the same dashboard cards as staff workspaces. */
export const ClientOverviewExperience: React.FC<{ summary?: OverviewSummary }> = ({ summary }) => {
  if (!summary) return null;

  const metrics = [
    { to: '/client/matters', title: summary.activeMatters === undefined ? 'Shared matters' : 'Active matters', value: summary.activeMatters ?? summary.matters, description: `${summary.matters} shared in this view`, icon: FolderOpen },
    ...(summary.awaiting === undefined ? [] : [{ to: '/client', title: 'Awaiting you', value: summary.awaiting, description: 'Reviews, signatures, and responses', icon: ClipboardCheck }]),
    { to: '/client/documents', title: 'Documents ready', value: summary.documents, description: 'Released document versions', icon: FileText },
    { to: '/client/requests', title: summary.openRequests === undefined ? 'Requests' : 'Open requests', value: summary.openRequests ?? summary.requests, description: `${summary.requests} total account-linked requests`, icon: ClipboardList },
  ];

  return <section aria-label="Workspace summary" className={`grid grid-cols-2 gap-4 ${summary.awaiting === undefined ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
    {metrics.map(({ to, title, value, description, icon: Icon }) => <Link key={to} to={title === 'Awaiting you' ? '/client#client-next-steps-heading' : to} onClick={event => { if (title === 'Awaiting you') { event.preventDefault(); document.getElementById('client-next-steps-heading')?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); } }} className={`client-overview-metric group ${title === 'Awaiting you' && value > 0 ? 'client-overview-metric-attention' : ''}`}>
      <span className="client-overview-metric-icon"><Icon size={18} strokeWidth={1.8} aria-hidden="true" /></span>
      <span className="client-overview-metric-copy">
        <span className="client-overview-metric-title">{title}</span>
        <span className="client-overview-metric-value">{value}</span>
        <span className="client-overview-metric-action">{description}</span>
      </span>
    </Link>)}
  </section>;
};
