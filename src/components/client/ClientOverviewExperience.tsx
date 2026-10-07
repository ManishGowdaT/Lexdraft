import React from 'react';
import { Link } from 'react-router';
import { ArrowRight, ClipboardList, FileText, FolderOpen } from 'lucide-react';

type OverviewSummary = { requests: number; matters: number; documents: number };

/** A compact client summary that uses the same dashboard cards as staff workspaces. */
export const ClientOverviewExperience: React.FC<{ summary?: OverviewSummary }> = ({ summary }) => {
  if (!summary) return null;

  const metrics = [
    { to: '/client/requests', title: 'Requests', value: summary.requests, description: 'View request progress', icon: ClipboardList },
    { to: '/client/matters', title: 'Shared matters', value: summary.matters, description: 'Follow active legal work', icon: FolderOpen },
    { to: '/client/documents', title: 'Released documents', value: summary.documents, description: 'Review shared versions', icon: FileText },
  ];

  return <section aria-label="Workspace summary" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
    {metrics.map(({ to, title, value, description, icon: Icon }) => <Link key={to} to={to} className="client-overview-metric group">
      <span className="client-overview-metric-icon"><Icon size={18} strokeWidth={1.8} aria-hidden="true" /></span>
      <span className="client-overview-metric-copy">
        <span className="client-overview-metric-title">{title}</span>
        <span className="client-overview-metric-value">{value}</span>
        <span className="client-overview-metric-action">{description}<ArrowRight size={14} aria-hidden="true" /></span>
      </span>
    </Link>)}
  </section>;
};
