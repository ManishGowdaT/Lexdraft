import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { History, Search } from 'lucide-react';

export const ActivityLogView: React.FC = () => {
  const { activityLogs, theme, currentUser } = useApp();
  const isDark = theme === 'dark';
  const [filterQuery, setFilterQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const ownLogs = activityLogs.filter(l =>
    currentUser.role === 'boss' ? true : l.userId === currentUser.id
  );

  const filteredLogs = ownLogs.filter(l =>
    l.userName.toLowerCase().includes(filterQuery.toLowerCase()) ||
    l.action.toLowerCase().includes(filterQuery.toLowerCase()) ||
    l.entityName.toLowerCase().includes(filterQuery.toLowerCase())
  );

  const LOGS_PER_PAGE = 7;
  const totalPages = Math.ceil(filteredLogs.length / LOGS_PER_PAGE) || 1;
  const activePage = Math.min(currentPage, totalPages);

  const currentLogs = filteredLogs.slice(
    (activePage - 1) * LOGS_PER_PAGE,
    activePage * LOGS_PER_PAGE
  );

  return (
    <div className="p-6 space-y-6 w-full animate-page-fade">
      {/* Page header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--color-stone-border)' }}>
        <div className="space-y-1">
          <p className="text-[11px] uppercase tracking-[0.09em] font-semibold" style={{ color: 'var(--color-ash-gray)' }}>Audit History · Workspace Logs</p>
          <h1 className="text-[28px] font-semibold tracking-tight leading-tight" style={{ color: 'var(--color-ink-black)', fontFamily: 'Inter, system-ui, sans-serif' }}>
            Activity Logs
          </h1>
          <p className="text-sm" style={{ color: 'var(--color-warm-gray)' }}>
            Granular event logs recording document creation, reviews, modifications, and version updates.
          </p>
        </div>

        <div className="relative w-full sm:w-64 shrink-0">
          <Search className="w-3.5 h-3.5 absolute left-3.5 top-2.5" style={{ color: 'var(--color-ash-gray)' }} />
          <input
            type="text"
            placeholder="Filter logs…"
            value={filterQuery}
            onChange={(e) => {
              setFilterQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="input-composer pl-9 pr-3 py-2"
          />
        </div>
      </div>

      {/* Logs Catalog */}
      <div className="floating-artifact p-6 space-y-4">
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {currentLogs.length === 0 ? (
            <div className="p-6 text-center text-[var(--color-fog)] text-xs font-light">
              No activity logs found.
            </div>
          ) : (
            currentLogs.map((log) => (
              <div key={log.id} className="py-4.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-semibold" style={{ color: 'var(--color-ink-black)' }}>{log.userName}</span>
                    <span className="px-2 py-0.5 text-xs font-semibold rounded-full uppercase tracking-wide" style={{ backgroundColor: 'var(--color-paper-mist)', color: 'var(--color-warm-gray)', border: '1px solid var(--color-stone-border)' }}>
                      {log.userRole}
                    </span>
                    <span style={{ color: 'var(--color-stone-muted)' }}>·</span>
                    <span className="text-sm font-semibold" style={{ color: 'var(--color-cyan-signal)' }}>{log.action}</span>
                  </div>
                  <p className="text-[15px] font-medium" style={{ color: 'var(--color-ink-black)' }}>{log.entityName}</p>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--color-warm-gray)' }}>{log.details}</p>
                </div>

                <span className="text-xs font-mono text-slate-400 shrink-0 font-light pt-0.5">
                  {new Date(log.timestamp).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>

        {/* Pagination Controls */}
        {filteredLogs.length > LOGS_PER_PAGE && (
          <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800 text-xs mt-2">
            <button
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={activePage === 1}
              aria-label="Previous page"
              className="px-3.5 py-1.5 btn-action-outlined text-sm font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-[var(--color-pure-white)] dark:disabled:hover:bg-transparent flex items-center gap-1"
            >
              ← Previous
            </button>
            <span className="text-[var(--color-steel)] font-medium text-sm">
              Page {activePage} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={activePage === totalPages}
              aria-label="Next page"
              className="px-3.5 py-1.5 btn-action-outlined text-sm font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-[var(--color-pure-white)] dark:disabled:hover:bg-transparent flex items-center gap-1"
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
