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

import { PageHeader } from '../common/PageHeader';
import { StatCard } from '../common/StatCard';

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
      <PageHeader
        eyebrow="PARTNER DASHBOARD"
        title="Rajesh Varma"
        subtitle={`${pendingReviews.length} pending reviews and ${pendingCustomizationsCount} customization requests awaiting attention.`}
        actions={
          <button
            onClick={() => setActiveTab('workflow')}
            aria-label="Open Workflow Kanban"
            className="flex items-center gap-2 px-4 py-2 bg-[#171717] hover:bg-[#262626] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer"
          >
            <Kanban className="w-3.5 h-3.5" />
            <span>Workflow Kanban</span>
          </button>
        }
      />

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
        <StatCard
          title="Total Documents"
          value={documents.length}
          subtitle="+18% this month"
          icon={FileText}
          onClick={() => setActiveTab('documents')}
        />
        <StatCard
          title="Pending Reviews"
          value={pendingReviews.length}
          subtitle="Requires partner sign-off"
          icon={AlertCircle}
          iconColor="text-rose-500"
          attentionNeeded={pendingReviews.length > 0}
          onClick={() => setActiveTab('workflow')}
        />
        <StatCard
          title="Active Lawyers"
          value={activeEmployees.length}
          subtitle="All online"
          icon={Users}
          onClick={() => setActiveTab('lawyer_workbench')}
        />
        <StatCard
          title="Legal Templates"
          value={templates.length}
          subtitle="Reused 170+ times"
          icon={Wand2}
          onClick={() => setActiveTab('template_studio')}
        />
        <StatCard
          title="Pending Requests"
          value={pendingCustomizationsCount}
          subtitle="Customization queue"
          icon={Sparkles}
          attentionNeeded={pendingCustomizationsCount > 0}
          iconColor={pendingCustomizationsCount > 0 ? 'text-amber-500' : 'text-[#737373]'}
          onClick={() => setActiveTab('template_studio')}
        />
        <StatCard
          title="Approval Rate"
          value="94.2%"
          subtitle="First-pass velocity"
          icon={TrendingUp}
          onClick={() => setActiveTab('analytics')}
        />
      </div>


      {/* Main Grid: Pending Reviews & Live Updates */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-8">
          {/* Pending Reviews floating artifact */}
          <div className="floating-artifact space-y-6">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-xl serif-heading font-normal text-ink-black dark:text-paper-white flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 text-slate-400" />
                  <span>Awaiting Sign-off & Review ({pendingReviews.length})</span>
                </h2>
                <p className="text-xs text-slate-400 mt-1 font-light">Draft agreements prepared by associates requiring your formal review</p>
              </div>
              <button
                onClick={() => setActiveTab('documents')}
                className="text-xs text-slate-500 hover:text-ink-black dark:hover:text-white font-medium flex items-center space-x-1"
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
                {pendingReviews.map(doc => {
                  const template = templates.find(t => t.id === doc.templateId);
                  const isStale = template ? doc.templateVersionAtGeneration !== template.version : false;
                  const isResubmitted = doc.currentVersion > 1;

                  return (
                    <div
                      key={doc.id}
                      className="py-4 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                          <span className="text-sm font-semibold text-ink-black dark:text-paper-white">{doc.title}</span>
                          {isResubmitted ? (
                            <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-800 rounded-full">
                              Updated {doc.currentVersion - 1}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 text-xs font-medium bg-mist-gray dark:bg-slate-800 text-slate-500 rounded-full capitalize">
                              {doc.priority}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 font-light">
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
                        <span>{isResubmitted ? 'Review Updated Version' : 'Review'}</span>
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
                <h2 className="text-xl serif-heading font-normal text-ink-black dark:text-paper-white flex items-center space-x-2">
                  <Kanban className="w-4 h-4 text-slate-400" />
                  <span>Pipeline Live Tracker</span>
                </h2>
                <p className="text-xs text-slate-400 mt-1 font-light">Recent task transitions across employee workflow lanes</p>
              </div>
              <button
                onClick={() => setActiveTab('workflow')}
                className="text-xs text-slate-500 hover:text-ink-black dark:hover:text-white font-medium"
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
                          <span className="text-sm font-semibold text-ink-black dark:text-paper-white">{t.title}</span>
                          <span className="px-2 py-0.5 text-xs font-medium bg-mist-gray dark:bg-slate-800 text-slate-500 rounded-full capitalize">
                            {t.priority}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 font-light">
                          Matter: <span className="font-normal text-slate-650 dark:text-slate-300">{t.title}</span> • Assigned: <span className="font-normal text-slate-650 dark:text-slate-300">{t.assigneeName}</span>
                        </p>
                        {isProgress && (
                          <p className="text-xs text-blue-600 dark:text-blue-400 font-semibold">
                            {sigReq.signers.filter((s: any) => s.status === 'SIGNED').length} / {sigReq.signers.length} SIGNED
                          </p>
                        )}
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        {isCompleted ? (
                          <div className="flex flex-col items-end space-y-1">
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 uppercase tracking-wider">
                              FINAL SIGNED AGREEMENT
                            </span>
                            <button
                              onClick={() => {
                                selectDocument(t.documentId);
                                setActiveTab('documents');
                              }}
                              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full text-xs font-semibold transition-transform active:scale-95 cursor-pointer shadow-xs"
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
              <span className="text-xs text-slate-400 font-light">{activeEmployees.length} Associates</span>
            </div>

            <div className="space-y-4">
              {activeEmployees.map((emp) => (
                <div key={emp.id} className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="relative">
                      <img src={emp.avatar} alt={emp.name} className="w-8 h-8 rounded-full object-cover" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-ink-black dark:text-paper-white">{emp.name}</p>
                      <p className="text-xs text-slate-405 font-light">{emp.title}</p>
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
                    <span className="font-semibold text-xs">{log.userName}</span>
                    <span className="text-xs font-mono font-light">
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="font-medium text-sm text-slate-700 dark:text-slate-300 leading-tight">
                    {log.action} <span className="font-light italic">{log.entityName}</span>
                  </p>
                  <p className="text-xs text-slate-450 dark:text-slate-500 font-light">{log.details}</p>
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
