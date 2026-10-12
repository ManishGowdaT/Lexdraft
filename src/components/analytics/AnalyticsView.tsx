import React, { useEffect, useState } from 'react';
import { AlertCircle, BarChart3, BriefcaseBusiness, CheckCircle2, ClipboardList, FileText, RefreshCw, Users } from 'lucide-react';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { PageHeader } from '../common/PageHeader';
import { StatCard } from '../common/StatCard';
import styles from './AnalyticsView.module.css';

interface FirmAnalytics {
  overview: {
    totalDocuments: number;
    activeDrafts: number;
    approvedDocuments: number;
    rejectedDocuments: number;
    expiringDocumentsCount: number;
    totalClients: number;
    totalMatters: number;
    activeMatters: number;
    closedMatters: number;
    totalTasks: number;
    completedTasks: number;
    firstPassApprovalRate: string;
    templateReuseRate: string;
  };
  tasksBreakdown: {
    assigned: number;
    inProgress: number;
    draftReady: number;
    underReview: number;
    approved: number;
    completed: number;
  };
  topTemplates: Array<{
    id: string;
    name: string;
    category: string;
    usageCount: number;
    documentsGenerated: number;
    version: string;
  }>;
  lawyerPerformance: Array<{
    id: string;
    name: string;
    title: string | null;
    avatarUrl: string | null;
    documentsAuthored: number;
    tasksAssigned: number;
    tasksCompleted: number;
  }>;
  reviewMetrics: {
    totalReviewCycles: number;
    approvedCycles: number;
    rejectedCycles: number;
    firstPassApprovals: number;
    approvalRate: string;
  };
}

const taskStages: Array<{ key: keyof FirmAnalytics['tasksBreakdown']; label: string; color: string }> = [
  { key: 'assigned', label: 'Assigned', color: '#9ca3af' },
  { key: 'inProgress', label: 'In progress', color: '#7f9ab5' },
  { key: 'draftReady', label: 'Draft ready', color: '#a79ac4' },
  { key: 'underReview', label: 'Under review', color: '#c39956' },
  { key: 'approved', label: 'Approved', color: '#6e9b89' },
  { key: 'completed', label: 'Completed', color: '#344b5e' },
];

export const AnalyticsView: React.FC = () => {
  const { setActiveTab } = useApp();
  const [analytics, setAnalytics] = useState<FirmAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setLoadError(false);

    api.get('/analytics', { cache: 'no-store', signal: controller.signal })
      .then((response) => {
        const report = response?.data?.analytics as FirmAnalytics | undefined;
        if (!report?.overview || !report?.tasksBreakdown || !Array.isArray(report.topTemplates) || !Array.isArray(report.lawyerPerformance) || !report.reviewMetrics) {
          throw new Error('Unexpected analytics response.');
        }
        setAnalytics(report);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [reloadKey]);

  const overview = analytics?.overview;
  const tasks = analytics?.tasksBreakdown;
  const reviews = analytics?.reviewMetrics;
  const openTasks = overview ? Math.max(overview.totalTasks - overview.completedTasks, 0) : 0;
  const reviewRate = reviews && reviews.totalReviewCycles > 0 ? reviews.approvalRate : '—';
  const reviewSummary = reviews && reviews.totalReviewCycles > 0
    ? `${reviews.approvedCycles} approved of ${reviews.totalReviewCycles} review decisions`
    : 'No review decisions recorded yet';
  const hasActivity = Boolean(overview && (
    overview.totalDocuments > 0 || overview.totalMatters > 0 || overview.totalTasks > 0 || overview.totalClients > 0
  ));
  const maxTemplateUses = Math.max(...(analytics?.topTemplates.map((template) => template.usageCount) ?? [0]), 0);
  const workflowTotal = taskStages.reduce((total, stage) => total + (tasks?.[stage.key] ?? 0), 0);
  let segmentEnd = 0;
  const workflowSegments = taskStages.flatMap((stage) => {
    const count = tasks?.[stage.key] ?? 0;
    if (count === 0 || workflowTotal === 0) return [];
    const start = segmentEnd;
    segmentEnd += (count / workflowTotal) * 100;
    return [`${stage.color} ${start}% ${segmentEnd}%`];
  });

  return (
    <div className={`${styles.page} animate-page-fade space-y-6`}>
      <PageHeader
        eyebrow="FIRM OPERATIONS"
        title="Firm Analytics"
        subtitle="A clear view of your documents, matters, workflow, and team activity. Figures cover all records in this organization."
        actions={(
          <button
            type="button"
            onClick={() => setReloadKey((value) => value + 1)}
            disabled={isLoading}
            aria-label="Refresh firm analytics"
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-wait disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw aria-hidden="true" className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isLoading ? 'Refreshing…' : 'Refresh data'}</span>
          </button>
        )}
      />

      {isLoading && !analytics && (
        <div role="status" className="rounded-2xl border border-slate-200 bg-white px-5 py-10 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <RefreshCw aria-hidden="true" className="mx-auto mb-3 h-5 w-5 animate-spin text-blue-600" />
          Loading organization analytics…
        </div>
      )}

      {loadError && (
        <div role="alert" className="flex flex-col items-start justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center dark:border-rose-900 dark:bg-rose-950/30">
          <div className="flex items-start gap-3">
            <AlertCircle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-rose-700 dark:text-rose-300" />
            <div>
              <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">Analytics could not be loaded</p>
              <p className="mt-1 text-sm text-rose-800 dark:text-rose-300">Your firm data is unchanged. Try again in a moment.</p>
            </div>
          </div>
          <button type="button" onClick={() => setReloadKey((value) => value + 1)} disabled={isLoading} className="min-h-10 rounded-lg border border-rose-300 px-4 text-sm font-semibold text-rose-900 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-800 dark:text-rose-200 dark:hover:bg-rose-950/60">
            Try again
          </button>
        </div>
      )}

      {analytics && (
        <>
          {isLoading && <p role="status" className="text-xs text-slate-500">Refreshing organization figures…</p>}

          <section aria-label="Firm overview" className={styles.summaryGrid}>
            <StatCard
              title="Documents"
              value={overview!.totalDocuments}
              subtitle={`${overview!.approvedDocuments} approved · ${overview!.activeDrafts} in drafting or review`}
              icon={FileText}
              onClick={() => setActiveTab('documents')}
            />
            <StatCard
              title="Active matters"
              value={overview!.activeMatters}
              subtitle={`${overview!.totalMatters} matters across ${overview!.totalClients} clients`}
              icon={BriefcaseBusiness}
              onClick={() => setActiveTab('workflow')}
            />
            <StatCard
              title="Open tasks"
              value={openTasks}
              subtitle={`${overview!.completedTasks} completed of ${overview!.totalTasks} tracked`}
              icon={ClipboardList}
              onClick={() => setActiveTab('workflow')}
            />
            <StatCard
              title="Review approval rate"
              value={reviewRate}
              subtitle={reviewSummary}
              icon={CheckCircle2}
              onClick={() => setActiveTab('workflow')}
            />
          </section>

          {!hasActivity && (
            <section className="rounded-2xl border border-blue-100 bg-blue-50/70 p-5 sm:p-6 dark:border-blue-900/50 dark:bg-blue-950/20">
              <div className="flex items-start gap-3">
                <BarChart3 aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-blue-700 dark:text-blue-300" />
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Your analytics will build as work moves through the firm</h2>
                  <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">Create or assign work in the usual workflow. This page will then show recorded document, matter, task, and review activity. No performance estimates are shown before there is data.</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" onClick={() => setActiveTab('document_generator')} className="min-h-10 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white">Create a document</button>
                    <button type="button" onClick={() => setActiveTab('workflow')} className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800">Open workflow</button>
                  </div>
                </div>
              </div>
            </section>
          )}

          <section aria-labelledby="workflow-heading" className={styles.workflowPanel}>
            <div className={styles.workflowHeader}>
              <div>
                <div className="flex items-center gap-2">
                  <ClipboardList aria-hidden="true" className="h-4 w-4 text-slate-500" />
                  <h2 id="workflow-heading" className="text-lg font-semibold text-slate-900 dark:text-slate-100">Workflow overview</h2>
                </div>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Current task distribution across the firm.</p>
              </div>
              <button type="button" onClick={() => setActiveTab('workflow')} className="min-h-9 self-start rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:self-auto dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Open workflow</button>
            </div>

            {workflowTotal === 0 ? (
              <p className="py-6 text-sm text-slate-500 dark:text-slate-400">No tasks yet. Stages will appear here after work is assigned to the team.</p>
            ) : (
              <div className={styles.workflowBody}>
                <div className={styles.distribution}>
                  <div className={styles.donut} aria-hidden="true" style={{ background: `conic-gradient(${workflowSegments.join(', ')})` }}>
                    <div className={styles.donutCenter}>
                      <strong>{workflowTotal}</strong>
                      <span>Total tasks</span>
                    </div>
                  </div>
                  <dl className={styles.distributionSummary}>
                    <div><dt>Open</dt><dd>{workflowTotal - (tasks?.completed ?? 0)}</dd></div>
                    <div><dt>Completed</dt><dd>{tasks?.completed ?? 0}</dd></div>
                  </dl>
                </div>
                <table className={styles.stageTable}>
                  <caption className={styles.srOnly}>Current workflow tasks by stage: {workflowTotal} total</caption>
                  <thead><tr><th scope="col">Stage</th><th scope="col">Tasks</th><th scope="col">Share</th></tr></thead>
                  <tbody>
                    {taskStages.map((stage) => {
                      const count = tasks?.[stage.key] ?? 0;
                      const percentage = Math.round((count / workflowTotal) * 100);
                      return <tr key={stage.key} className={count === 0 ? styles.emptyStage : undefined}>
                        <th scope="row"><span className={styles.stageName}><span aria-hidden="true" className={styles.stageDot} style={{ background: stage.color }} />{stage.label}</span></th>
                        <td>{count}</td><td>{percentage}%</td>
                      </tr>;
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className={styles.detailsGrid}>
            <section aria-labelledby="templates-heading" className="floating-artifact space-y-5">
              <div>
                <div className="flex items-center gap-2">
                  <BarChart3 aria-hidden="true" className="h-4 w-4 text-slate-500" />
                  <h2 id="templates-heading" className="text-lg font-semibold text-slate-900 dark:text-slate-100">Most-used templates</h2>
                </div>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Ranked by recorded template uses across your organization.</p>
              </div>

              {analytics.topTemplates.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center dark:border-slate-700">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">No template usage to show yet</p>
                  <p className="mt-1 text-sm text-slate-500">Template activity will appear after documents are created.</p>
                  <button type="button" onClick={() => setActiveTab('template_studio')} className="mt-3 text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300">View templates</button>
                </div>
              ) : (
                <ol className="space-y-4">
                  {analytics.topTemplates.map((template, index) => {
                    const relativeUse = maxTemplateUses > 0 ? Math.round((template.usageCount / maxTemplateUses) * 100) : 0;
                    return (
                      <li key={template.id} className="space-y-2">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-200"><span className="mr-2 text-xs font-medium text-slate-400">{index + 1}.</span>{template.name}</p>
                            <p className="mt-0.5 text-xs text-slate-500">{template.category} · {template.documentsGenerated} document{template.documentsGenerated === 1 ? '' : 's'} generated</p>
                          </div>
                          <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-200">{template.usageCount} <span className="text-xs font-normal text-slate-500">uses</span></span>
                        </div>
                        <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div className="h-full rounded-full bg-blue-600 transition-[width] dark:bg-blue-400" style={{ width: `${relativeUse}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            <section aria-labelledby="lawyers-heading" className="floating-artifact space-y-5">
              <div>
                <div className="flex items-center gap-2">
                  <Users aria-hidden="true" className="h-4 w-4 text-slate-500" />
                  <h2 id="lawyers-heading" className="text-lg font-semibold text-slate-900 dark:text-slate-100">Lawyer activity</h2>
                </div>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Tasks completed and documents authored by each Lawyer.</p>
              </div>

              {analytics.lawyerPerformance.length === 0 ? (
                <div className="py-7 text-center">
                  <p className="text-sm text-slate-600 dark:text-slate-300">No Lawyer activity has been recorded yet.</p>
                  <button type="button" onClick={() => setActiveTab('lawyer_workbench')} className="mt-2 text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300">View Lawyer workbench</button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full table-fixed border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700 dark:text-slate-400">
                        <th scope="col" className="w-[48%] pb-3 pr-3">Lawyer</th>
                        <th scope="col" className="w-[27%] px-2 pb-3 text-right">Tasks completed</th>
                        <th scope="col" className="w-[25%] pl-2 pb-3 text-right">Documents authored</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {analytics.lawyerPerformance.map((lawyer) => (
                        <tr key={lawyer.id}>
                          <th scope="row" className="py-4 pr-3 text-left font-normal">
                            <span className="block truncate text-sm font-semibold text-slate-800 dark:text-slate-200">{lawyer.name}</span>
                            {lawyer.title && <span className="mt-0.5 block truncate text-xs text-slate-500">{lawyer.title}</span>}
                          </th>
                          <td className="px-2 py-4 text-right text-sm tabular-nums text-slate-700 dark:text-slate-300">
                            <span className="font-semibold">{lawyer.tasksCompleted}</span><span className="text-slate-500"> of {lawyer.tasksAssigned}</span>
                          </td>
                          <td className="pl-2 py-4 text-right text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-300">{lawyer.documentsAuthored}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>


        </>
      )}
    </div>
  );
};
