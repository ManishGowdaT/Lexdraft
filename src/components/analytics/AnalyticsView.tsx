import React from 'react';
import { useApp } from '../../context/AppContext';
import { BarChart3, TrendingUp, Award, Zap } from 'lucide-react';
import { PageHeader } from '../common/PageHeader';
import { StatCard } from '../common/StatCard';

export const AnalyticsView: React.FC = () => {
  const { templates, users, theme, setActiveTab } = useApp();
  const isDark = theme === 'dark';
  const activeLawyers = users.filter(u => u.role === 'employee');

  return (
    <div className="p-6 space-y-6 w-full animate-page-fade">
      {/* Page header */}
      <PageHeader
        eyebrow="FIRM PERFORMANCE · TURNAROUND BENCHMARKS"
        title="Firm Analytics"
        subtitle="Document velocity, template reuse rates, turnaround benchmarks, and lawyer performance."
      />

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <StatCard
          title="Avg Drafting Speed"
          value="4.2 mins"
          subtitle="72% faster than manual word docs"
          icon={Zap}
          onClick={() => setActiveTab('documents')}
        />
        <StatCard
          title="Template Reuse Rate"
          value="96.8%"
          subtitle="Zero duplicate agreement work"
          icon={BarChart3}
          onClick={() => setActiveTab('template_studio')}
        />
        <StatCard
          title="First Pass Approval Rate"
          value="94.2%"
          subtitle="Minimal revision cycles"
          icon={TrendingUp}
          onClick={() => setActiveTab('workflow')}
        />
        <StatCard
          title="Hours Saved This Month"
          value="184 hrs"
          subtitle="Firm billable time preserved"
          icon={Award}
          onClick={() => setActiveTab('documents')}
        />
      </div>

      {/* Visual Lists Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Top Templates floating-artifact */}
        <div className="floating-artifact space-y-6">
          <h3 className="text-xl serif-heading font-normal text-ink-black dark:text-paper-white flex items-center space-x-2">
            <Award className="w-4 h-4 text-slate-450" />
            <span>Top Performing Legal Templates</span>
          </h3>

          <div className="space-y-4">
            {templates.map((tpl) => (
              <div key={tpl.id} className="space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{tpl.name}</span>
                  <span className="font-mono text-slate-400 font-medium">{tpl.usageCount} uses</span>
                </div>
                {/* Clean gestural line chart representation */}
            <div className="w-full h-1 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--color-stone-border)' }}>
                  <div
                    style={{ width: `${Math.min((tpl.usageCount / 100) * 100, 100)}%`, backgroundColor: 'var(--color-cyan-signal)' }}
                    className="h-full rounded-full"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Lawyer Performance floating-artifact */}
        <div className="floating-artifact space-y-6">
          <h3 className="text-xl serif-heading font-normal text-ink-black dark:text-paper-white flex items-center space-x-2">
            <Zap className="w-4 h-4 text-slate-450" />
            <span>Associate Lawyer Output & Speed</span>
          </h3>

          <div className="space-y-4.5">
            {activeLawyers.map((lawyer) => (
              <div key={lawyer.id} className="p-4 rounded-2xl border border-slate-100 dark:border-slate-800 bg-mist-gray/30 dark:bg-slate-900/30 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <img src={lawyer.avatar} alt={lawyer.name} className="w-8 h-8 rounded-full object-cover" />
                    <div>
                      <p className="font-semibold text-sm text-ink-black dark:text-paper-white">{lawyer.name}</p>
                      <p className="text-xs text-slate-400 font-light">{lawyer.title}</p>
                    </div>
                  </div>

                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 font-semibold uppercase tracking-wider">
                    High Efficiency
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-450 dark:text-slate-400 font-light">
                  <div>Drafts Completed: <strong className="font-medium text-slate-700 dark:text-slate-200">14</strong></div>
                  <div>Avg Turnaround: <strong className="font-mono text-sienna-brown dark:text-blush-peach">3.8 mins</strong></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
