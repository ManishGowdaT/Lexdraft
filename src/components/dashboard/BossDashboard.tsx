import React from 'react';
import { useApp } from '../../context/AppContext';
import {
  FileText,
  Clock,
  Users,
  Wand2,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  ArrowUpRight,
  Activity,
  ShieldCheck,
  ChevronRight,
  Sparkles,
  Kanban,
  RefreshCw
} from 'lucide-react';
import { SignatureConfigModal } from '../signatures/SignatureConfigModal';
import { SignatureStatusBadge } from '../signatures/SignatureStatusBadge';
import { dataRepository } from '../../services/dataRepository';

export const BossDashboard: React.FC = () => {
  const {
    documents,
    templates,
    tasks,
    users,
    activityLogs,
    setActiveTab,
    selectDocument,
    theme,
    clients,
    renewDocument,
    showToast
  } = useApp();

  const [signingTaskId, setSigningTaskId] = React.useState<string | null>(null);
  const [signingDocumentId, setSigningDocumentId] = React.useState<string | null>(null);
  const [signingDocumentTitle, setSigningDocumentTitle] = React.useState<string>('');
  const [signingClientId, setSigningClientId] = React.useState<string | null>(null);
  const [signatureMap, setSignatureMap] = React.useState<Record<string, any>>({});
  const [expandedStatusTaskId, setExpandedStatusTaskId] = React.useState<string | null>(null);

  const isDark = theme === 'dark';
  const expiringDocs = documents.filter(d => {
    if (d.status !== 'approved' || !d.expiryDate) return false;
    const diffTime = new Date(d.expiryDate).getTime() - new Date().getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays <= 30 && diffDays > 0;
  });
  const pendingReviews = documents.filter(d => d.status === 'under_review');
  const activeEmployees = users.filter(u => u.role === 'employee');

  const pendingCustomizationsCount = templates.reduce((acc, t) => {
    return acc + (t.pendingCustomizations?.filter(c => c.status === 'pending').length || 0);
  }, 0);

  const recentKanbanUpdates = tasks.slice(0, 4);

  React.useEffect(() => {
    const fetchSignatures = async () => {
      for (const t of recentKanbanUpdates) {
        if (t.documentId) {
          try {
            const req = await dataRepository.getSignatureRequestForDocument(t.documentId);
            setSignatureMap((prev) => ({ ...prev, [t.id]: req }));
          } catch (e) {
            console.error(e);
          }
        }
      }
    };
    fetchSignatures();
  }, [tasks]);

  const weeklyData = [
    { day: 'Mon', count: 8 },
    { day: 'Tue', count: 14 },
    { day: 'Wed', count: 11 },
    { day: 'Thu', count: 19 },
    { day: 'Fri', count: 22 },
    { day: 'Sat', count: 6 },
    { day: 'Sun', count: 4 }
  ];

  const maxWeeklyCount = Math.max(...weeklyData.map(d => d.count));

  return (
    <div className="p-6 space-y-6 w-full animate-page-fade">
      {/* Page header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--color-stone-border)] pb-5">
        <div className="space-y-1">
          <p className="text-[11px] uppercase tracking-[0.09em] font-semibold" style={{ color: 'var(--color-ash-gray)' }}>Partner Dashboard</p>
          <h1 className="text-[28px] font-semibold tracking-tight leading-tight" style={{ color: 'var(--color-ink-black)', fontFamily: 'Inter, system-ui, sans-serif' }}>
            Rajesh Varma
          </h1>
          <p className="text-sm" style={{ color: 'var(--color-warm-gray)' }}>
            <span className="font-medium" style={{ color: 'var(--color-ink-black)' }}>{pendingReviews.length} pending reviews</span>
            {' '}and{' '}
            <span className="font-medium" style={{ color: 'var(--color-ink-black)' }}>{pendingCustomizationsCount} customization requests</span>
            {' '}awaiting attention.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={() => setActiveTab('template_studio')}
            aria-label={`Templates Checker, ${pendingCustomizationsCount} pending`}
            className="btn-ghost text-sm cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Templates ({pendingCustomizationsCount})</span>
          </button>

          <button
            onClick={() => setActiveTab('workflow')}
            aria-label="Open Workflow Kanban"
            className="btn-filled text-sm cursor-pointer"
          >
            <Kanban className="w-3.5 h-3.5" />
            <span>Workflow Kanban</span>
          </button>
        </div>
      </div>

      {/* Expiring Agreements Alert */}
      {expiringDocs.length > 0 && (
        <div
          className="rounded-xl border p-4 space-y-3"
          style={{ backgroundColor: '#fffbeb', borderColor: '#fde68a' }}
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4" style={{ color: '#b45309' }} />
            <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#b45309' }}>
              Agreements Expiring Soon ({expiringDocs.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {expiringDocs.map(doc => {
              const client = clients.find(c => c.id === doc.clientId);
              const diffTime = new Date(doc.expiryDate!).getTime() - new Date().getTime();
              const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
              return (
                <div
                  key={doc.id}
                  className="bg-white rounded-lg border p-3.5 flex items-center justify-between text-xs"
                  style={{ borderColor: '#fde68a' }}
                >
                  <div className="space-y-1">
                    <p className="font-semibold" style={{ color: '#b45309' }}>{doc.title}</p>
                    <p className="text-[11px]" style={{ color: 'var(--color-warm-gray)' }}>
                      {client?.name || 'Unknown'} · Expires in{' '}
                      <span className="font-semibold" style={{ color: '#b45309' }}>{diffDays} days</span>
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      renewDocument(doc.id);
                      setActiveTab('documents');
                    }}
                    className="btn-ghost text-xs cursor-pointer ml-3 shrink-0"
                    style={{ borderColor: '#fde68a', color: '#b45309' }}
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Renew</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Total Documents', val: documents.length, desc: '+18% this month', icon: FileText },
          { label: 'Pending Reviews', val: pendingReviews.length, desc: 'Requires partner sign-off', icon: AlertCircle, alert: true },
          { label: 'Active Lawyers', val: activeEmployees.length, desc: 'All online', icon: Users },
          { label: 'Legal Templates', val: templates.length, desc: 'Reused 170+ times', icon: Wand2 },
          { label: 'Pending Requests', val: pendingCustomizationsCount, desc: 'Customization queue', icon: Sparkles },
          { label: 'Approval Rate', val: '94.2%', desc: 'First-pass velocity', icon: TrendingUp }
        ].map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div
              key={idx}
              onClick={() => {
                if (kpi.label === 'Total Documents' || kpi.label === 'Pending Reviews') {
                  setActiveTab('documents');
                } else if (kpi.label === 'Active Lawyers') {
                  setActiveTab('settings');
                } else if (kpi.label === 'Legal Templates' || kpi.label === 'Pending Requests') {
                  setActiveTab('template_studio');
                } else if (kpi.label === 'Approval Rate') {
                  setActiveTab('analytics');
                }
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') e.currentTarget.click(); }}
              className="p-4 rounded-xl border cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-cyan-signal)] focus-visible:outline-offset-2"
              style={{
                backgroundColor: 'var(--color-pure-white)',
                borderColor: (kpi as any).alert ? '#fca5a5' : 'var(--color-stone-border)',
                boxShadow: 'var(--shadow-card)',
              }}
              onMouseEnter={e => (e.currentTarget.style.borderColor = (kpi as any).alert ? '#f87171' : 'var(--color-stone-muted)')}
              onMouseLeave={e => (e.currentTarget.style.borderColor = (kpi as any).alert ? '#fca5a5' : 'var(--color-stone-border)')}
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-medium" style={{ color: 'var(--color-warm-gray)' }}>{kpi.label}</span>
                <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: (kpi as any).alert ? '#ef4444' : 'var(--color-ash-gray)' }} />
              </div>
              <p className="text-2xl font-bold leading-none" style={{ color: (kpi as any).alert && (kpi.val as number) > 0 ? '#dc2626' : 'var(--color-ink-black)' }}>{kpi.val}</p>
              <p className="text-xs mt-2" style={{ color: 'var(--color-warm-gray)' }}>{kpi.desc}</p>
            </div>
          );
        })}
      </div>

      {/* Main Grid: Pending Reviews & Live Updates */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-8">
          {/* Pending Reviews floating artifact */}
          <div className="floating-artifact space-y-6">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-lg serif-heading font-normal text-ink-black dark:text-paper-white flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 text-slate-400" />
                  <span>Awaiting Sign-off & Review ({pendingReviews.length})</span>
                </h2>
                <p className="text-[11px] text-slate-400 mt-1 font-light">Draft agreements prepared by associates requiring your formal review</p>
              </div>
              <button
                onClick={() => setActiveTab('documents')}
                className="text-[11px] text-slate-500 hover:text-ink-black dark:hover:text-white font-medium flex items-center space-x-1"
              >
                <span>View Vault</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>

            {pendingReviews.length === 0 ? (
              <div className="p-12 text-center rounded-2xl bg-mist-gray dark:bg-slate-900/30">
                <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">All reviews cleared</p>
                <p className="text-[10px] text-slate-400 mt-1 font-light">You are fully up to date.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {pendingReviews.map((doc) => {
                  const template = templates.find(t => t.id === doc.templateId);
                  const isStale = template ? doc.templateVersionAtGeneration !== template.version : false;
                  return (
                    <div
                      key={doc.id}
                      className="py-4 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                          <span className="text-xs font-semibold text-ink-black dark:text-paper-white">{doc.title}</span>
                          <span className="px-2 py-0.5 text-[9px] font-medium bg-mist-gray dark:bg-slate-800 text-slate-500 rounded-full capitalize">
                            {doc.priority}
                          </span>
                          {isStale && (
                            <span className="px-2 py-0.5 text-[9px] bg-blush-peach dark:bg-sienna-brown text-sienna-brown dark:text-blush-peach rounded-full">
                              Outdated Version
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 font-light">
                          Client: <span className="font-normal text-slate-600 dark:text-slate-300">{clients.find(c => c.id === doc.clientId)?.name || 'Unknown'}</span> • Associate: <span className="font-normal text-slate-600 dark:text-slate-300">{doc.authorName}</span>
                        </p>
                      </div>

                      <button
                        onClick={() => {
                          selectDocument(doc.id);
                          setActiveTab('documents');
                        }}
                        className="px-4 py-2 bg-ink-black hover:opacity-90 dark:bg-paper-white text-paper-white dark:text-ink-black rounded-full text-xs font-medium transition-transform active:scale-95 shrink-0 flex items-center space-x-1"
                      >
                        <span>Review</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Kanban Updates floating artifact */}
          <div className="floating-artifact space-y-6">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-lg serif-heading font-normal text-ink-black dark:text-paper-white flex items-center space-x-2">
                  <Kanban className="w-4 h-4 text-slate-400" />
                  <span>Pipeline Live Tracker</span>
                </h2>
                <p className="text-[11px] text-slate-400 mt-1 font-light">Recent task transitions across employee workflow lanes</p>
              </div>
              <button
                onClick={() => setActiveTab('workflow')}
                className="text-[11px] text-slate-500 hover:text-ink-black dark:hover:text-white font-medium"
              >
                Workflow Kanban
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentKanbanUpdates.map((t) => {
                const sigReq = signatureMap[t.id];
                const isCompleted = sigReq?.status === 'COMPLETED' || t.status === 'completed';
                const isProgress = sigReq && sigReq.status !== 'CANCELLED' && sigReq.status !== 'COMPLETED';

                return (
                  <div key={t.id} className="py-4 first:pt-0 last:pb-0 border-b border-slate-100 dark:border-slate-800 last:border-0">
                    <div className="flex items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                          <span className="text-xs font-semibold text-ink-black dark:text-paper-white">{t.title}</span>
                          <span className="px-2 py-0.5 text-[9px] font-medium bg-mist-gray dark:bg-slate-800 text-slate-500 rounded-full capitalize">
                            {t.priority}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 font-light">
                          Matter: <span className="font-normal text-slate-650 dark:text-slate-300">{t.title}</span> • Assigned: <span className="font-normal text-slate-650 dark:text-slate-300">{t.assigneeName}</span>
                        </p>
                        {isProgress && (
                          <p className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold">
                            {sigReq.signers.filter((s: any) => s.status === 'SIGNED').length} / {sigReq.signers.length} SIGNED
                          </p>
                        )}
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        {isCompleted ? (
                          <div className="flex flex-col items-end space-y-1">
                            <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 uppercase tracking-wider">
                              FINAL SIGNED AGREEMENT
                            </span>
                            <button
                              onClick={() => {
                                selectDocument(t.documentId);
                                setActiveTab('documents');
                              }}
                              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full text-[10px] font-semibold transition-transform active:scale-95 cursor-pointer shadow-xs"
                            >
                              View Document
                            </button>
                          </div>
                        ) : isProgress ? (
                          <div className="flex flex-col items-end space-y-1">
                            <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-blue-500/10 text-blue-600 border border-blue-500/20 uppercase tracking-wider">
                              SIGNING IN PROGRESS
                            </span>
                            <button
                              onClick={() => setExpandedStatusTaskId(expandedStatusTaskId === t.id ? null : t.id)}
                              className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-[10px] font-semibold transition-transform active:scale-95 cursor-pointer shadow-xs"
                            >
                              Check Status
                            </button>
                          </div>
                        ) : (t.status === 'approved' || t.latestClientApproval?.status === 'ACCEPTED') && t.documentId ? (
                          <div className="flex flex-col items-end space-y-1">
                            <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20 uppercase tracking-wider">
                              APPROVED
                            </span>
                            <button
                              onClick={() => {
                                setSigningTaskId(t.id);
                                setSigningDocumentId(t.documentId);
                                setSigningDocumentTitle(t.title);
                                setSigningClientId(t.clientId);
                              }}
                              className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full text-[10px] font-semibold transition-transform active:scale-95 cursor-pointer shadow-xs"
                            >
                              Start Signing Process
                            </button>
                          </div>
                        ) : (
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-mist-gray text-slate-500 border border-slate-200`}>
                            {t.status.replace('_', ' ')}
                          </span>
                        )}
                      </div>
                    </div>

                    {expandedStatusTaskId === t.id && sigReq && (
                      <div className="mt-3 p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-100 dark:border-slate-800 animate-slide-down">
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">SIGNATURE STATUS</div>
                        <SignatureStatusBadge signatureRequest={sigReq} compact={false} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-8">
          {/* Workload Neutral Card */}
          <div className="card-neutral space-y-6">
            <div className="flex items-end justify-between">
              <h2 className="text-base font-semibold text-ink-black dark:text-paper-white flex items-center space-x-2">
                <Users className="w-4 h-4 text-slate-400" />
                <span>Team Directory</span>
              </h2>
              <span className="text-[11px] text-slate-400 font-light">{activeEmployees.length} Associates</span>
            </div>

            <div className="space-y-4">
              {activeEmployees.map((emp) => (
                <div key={emp.id} className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="relative">
                      <img src={emp.avatar} alt={emp.name} className="w-8 h-8 rounded-full object-cover" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink-black dark:text-paper-white">{emp.name}</p>
                      <p className="text-[10px] text-slate-405 font-light">{emp.title}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Activity feed neutral card */}
          <div className="card-neutral space-y-6">
            <h2 className="text-base font-semibold text-ink-black dark:text-paper-white flex items-center space-x-2">
              <Activity className="w-4 h-4 text-slate-400" />
              <span>Real-Time Audits</span>
            </h2>

            <div className="space-y-3.5 max-h-72 overflow-y-auto pr-1">
              {activityLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="text-xs space-y-1">
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="font-semibold text-[11px]">{log.userName}</span>
                    <span className="text-[9px] font-mono font-light">
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="font-medium text-slate-700 dark:text-slate-300 leading-tight">
                    {log.action} <span className="font-light italic">{log.entityName}</span>
                  </p>
                  <p className="text-[10px] text-slate-450 dark:text-slate-500 font-light">{log.details}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      {/* Signature Config Modal */}
      {signingTaskId && signingDocumentId && (
        <SignatureConfigModal
          taskId={signingTaskId}
          documentId={signingDocumentId}
          documentTitle={signingDocumentTitle}
          users={users}
          client={clients.find((c) => c.id === signingClientId) || null}
          onClose={() => { setSigningTaskId(null); setSigningDocumentId(null); }}
          onSuccess={(tid?: string, did?: string) => {
            const targetTaskId = tid || signingTaskId;
            const targetDocId = did || signingDocumentId;
            if (targetDocId && targetTaskId) {
              dataRepository.getSignatureRequestForDocument(targetDocId).then((req) => {
                if (req) {
                  setSignatureMap((prev) => ({ ...prev, [targetTaskId]: req }));
                }
              });
            }
          }}
          showToast={showToast}
        />
      )}
      </div>
    </div>
  );
};
