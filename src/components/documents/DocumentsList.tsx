import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  FileText,
  Search,
  Trash2,
  PlusCircle,
  Edit3,
  ChevronLeft,
  RefreshCw
} from 'lucide-react';
import { DocumentStatus } from '../../types';
import { LegalDocumentEditor } from '../editor/LegalDocumentEditor';
import { PageHeader } from '../common/PageHeader';

export const DocumentsList: React.FC = () => {
  const {
    documents,
    selectedDocumentId,
    setSelectedDocumentId,
    setActiveTab,
    deleteDocument,
    theme,
    clients,
    currentUser,
    renewDocument,
    matters
  } = useApp();

  const isDark = theme === 'dark';
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [selectedClientId, setSelectedClientId] = useState<string>('All');
  const [selectedMatterId, setSelectedMatterId] = useState<string>('All');
  const [searchFilter, setSearchFilter] = useState<string>('');

  const activeDoc = documents.find(d => d.id === selectedDocumentId);

  const statuses = ['All', 'draft', 'under_review', 'approved', 'rejected'];

  const filteredDocs = documents.filter(doc => {
    const matchesStatus = statusFilter === 'All' || doc.status === statusFilter;
    const matchesClient = selectedClientId === 'All' || doc.clientId === selectedClientId;
    const matchesMatter = selectedMatterId === 'All' || doc.matterId === selectedMatterId;
    const clientName = clients.find(c => c.id === doc.clientId)?.name || '';
    const matchesSearch = doc.title.toLowerCase().includes(searchFilter.toLowerCase()) || clientName.toLowerCase().includes(searchFilter.toLowerCase());
    return matchesStatus && matchesClient && matchesMatter && matchesSearch;
  });

  const getStatusBadge = (status: DocumentStatus) => {
    switch (status) {
      case 'approved':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide" style={{ backgroundColor: '#d1fae5', color: '#15803d', border: '1px solid #a7f3d0' }}>Sealed</span>;
      case 'under_review':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide" style={{ backgroundColor: '#ffedd5', color: '#c2410c', border: '1px solid #fed7aa' }}>In Review</span>;
      case 'rejected':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide" style={{ backgroundColor: '#ede9fe', color: '#6d28d9', border: '1px solid #ddd6fe' }}>Revisions</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide" style={{ backgroundColor: 'var(--color-paper-mist)', color: 'var(--color-warm-gray)', border: '1px solid var(--color-stone-border)' }}>Draft</span>;
    }
  };

  const getDeliveryBadge = (status?: string | null) => {
    if (!status) return <span className="text-xs text-slate-400">Not requested</span>;
    const label = status.replace(/_/g, ' ');
    const color = status === 'DELIVERED' ? '#15803d' : status === 'CANCELLED' ? '#b91c1c' : '#1d4ed8';
    return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide" style={{ backgroundColor: `${color}18`, color, border: `1px solid ${color}40` }}>{label}</span>;
  };

  // If a document is selected, render the Editor
  if (activeDoc) {
    return (
      <div className="flex flex-col h-full animate-page-fade">
        <div
          className="h-10 px-5 flex items-center justify-between border-b shrink-0"
          style={{ backgroundColor: 'var(--color-pure-white)', borderColor: 'var(--color-stone-border)' }}
        >
          <button
            onClick={() => setSelectedDocumentId(null)}
            className="btn-ghost text-xs cursor-pointer"
            style={{ padding: '4px 12px' }}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Document Vault</span>
          </button>

        <span className="text-xs" style={{ color: 'var(--color-ash-gray)' }}>
            {currentUser.role === 'employee' ? 'Review and update your assigned draft' : 'Rich Legal Editor · Version Snapshot Control'}
          </span>
        </div>

        <LegalDocumentEditor />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 w-full animate-page-fade">
      <PageHeader
        eyebrow={currentUser.role === 'employee' ? 'YOUR WORKSPACE' : 'FIRM ARCHIVES · SECURE VAULT'}
        title={currentUser.role === 'employee' ? 'My Documents' : 'Document Vault'}
        subtitle={currentUser.role === 'employee' ? 'Find and continue drafts you have prepared, including documents awaiting Partner review.' : 'Version history, line diff comparisons, and partner approval sign-off.'}
      />

      {/* Filters Toolbar */}
      <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 overflow-x-auto w-full lg:w-auto pb-1 lg:pb-0">
          {/* Status selector using raw text underlines for active */}
          <div className="flex items-center space-x-4">
            {statuses.map(st => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                aria-pressed={statusFilter === st}
                type="button"
                className={`text-sm tracking-wider transition-colors cursor-pointer font-sohne uppercase ${
                  statusFilter === st
                    ? 'text-ink-black dark:text-white font-semibold underline underline-offset-4'
                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                {currentUser.role === 'employee'
                  ? ({ All: 'All documents', draft: 'Drafts', under_review: 'In review', approved: 'Approved', rejected: 'Changes requested' } as Record<string, string>)[st]
                  : st === 'All' ? 'All Status' : st.replace('_', ' ')}
              </button>
            ))}
          </div>

          <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 hidden sm:block" />

          {/* Client Filter Selector */}
          <select
            value={selectedClientId}
            aria-label="Filter documents by client"
            onChange={(e) => {
              setSelectedClientId(e.target.value);
              setSelectedMatterId('All');
            }}
            className="input-composer text-sm py-1.5 px-3"
          >
            <option value="All">All Clients</option>
            {clients.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          {/* Matter Filter Selector */}
          <select
            value={selectedMatterId}
            aria-label="Filter documents by matter"
            onChange={(e) => setSelectedMatterId(e.target.value)}
            className="input-composer text-sm py-1.5 px-3"
          >
            <option value="All">All Matters</option>
            {matters.filter(m => selectedClientId === 'All' || m.clientId === selectedClientId).map(m => (
              <option key={m.id} value={m.id}>{m.title}</option>
            ))}
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            aria-label="Search documents by title or client"
            placeholder="Search documents..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="w-full input-composer text-sm pl-10 pr-3 py-2"
          />
        </div>
      </div>

      {/* Document Catalog Artifact */}
      <div className="floating-artifact p-0 overflow-hidden">
        {filteredDocs.length === 0 ? (
          <div className="p-12 text-center text-sm" style={{ color: 'var(--color-ash-gray)' }}>No documents found matching your filters.</div>
        ) : (
          <div className="overflow-x-auto" role="region" aria-label="Document list. Scroll horizontally to view all columns." tabIndex={0}>
            <table className="w-full text-left text-sm border-collapse">
          <thead
              className="text-xs font-semibold border-b uppercase tracking-wider"
              style={{ backgroundColor: 'var(--color-paper-mist)', color: 'var(--color-warm-gray)', borderColor: 'var(--color-stone-border)' }}
            >
                <tr>
                  <th className="p-4 pl-6">Document Title & Client</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Version</th>
                  {currentUser.role === 'boss' && <th className="p-4">Lawyer</th>}
                  <th className="p-4">Status</th>
                  <th className="p-4">Delivery</th>
                  <th className="p-4">Last Updated</th>
                  <th className="p-4 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                {filteredDocs.map((doc) => (
                  <tr key={doc.id} className={`transition-colors ${isDark ? 'hover:bg-slate-900/40' : 'hover:bg-mist-gray/10'}`}>
                    <td className="p-4 pl-6">
                      <div className="space-y-0.5">
                        <p 
                          className={`font-semibold text-sm ${
                            isDark ? 'text-slate-200 hover:text-white' : 'text-ink-black hover:text-slate-700'
                          }`} 
                        >
                          <button type="button" onClick={() => setSelectedDocumentId(doc.id)} className="text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600">{doc.title}</button>
                        </p>
                        <p className="text-xs text-slate-400 font-light">
                          Client: <span className="text-slate-500 font-normal">{clients.find(c => c.id === doc.clientId)?.name || 'Unknown'}</span>
                        </p>
                      </div>
                    </td>
                    <td className="p-4 text-sm text-slate-400">{doc.category}</td>
                    <td className="p-4 font-mono font-medium text-sm text-slate-550">v{doc.currentVersion}</td>
                    {currentUser.role === 'boss' && <td className="p-4 text-sm text-slate-500 font-medium">{doc.authorName}</td>}
                    <td className="p-4">{getStatusBadge(doc.status)}</td>
                    <td className="p-4">{getDeliveryBadge(doc.delivery?.status)}</td>
                    <td className="p-4 text-slate-400 font-mono text-xs">
                      {new Date(doc.updatedAt).toLocaleDateString()}
                    </td>
                    <td className="p-4 pr-6 text-right space-x-2">
                      <button
                        onClick={() => setSelectedDocumentId(doc.id)}
                        className="px-3.5 py-1 bg-ink-black hover:opacity-90 dark:bg-paper-white text-paper-white dark:text-ink-black rounded-full text-xs font-semibold transition-transform active:scale-95 inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>{doc.status === 'under_review' ? 'Review' : doc.status === 'approved' && currentUser.role === 'employee' ? 'View' : doc.status === 'rejected' ? 'Revise' : 'Continue draft'}</span>
                      </button>

                      {doc.status === 'approved' && currentUser.role === 'boss' && (
                        <button
                          onClick={() => renewDocument(doc.id)}
                          className="px-3.5 py-1 bg-blush-peach text-sienna-brown dark:bg-sienna-brown dark:text-blush-peach border border-sienna-brown/10 rounded-full text-xs font-semibold transition-transform active:scale-95 inline-flex items-center space-x-1 cursor-pointer"
                          title="Renew Document"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Renew</span>
                        </button>
                      )}

                      {currentUser.role === 'boss' && <button
                        onClick={() => deleteDocument(doc.id)}
                        className="p-1.5 rounded-full hover:bg-rose-500/10 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer inline-flex"
                        title="Delete Document"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
