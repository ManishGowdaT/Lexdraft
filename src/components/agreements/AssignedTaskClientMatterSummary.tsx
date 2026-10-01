import React from 'react';
import type { Matter, Client, WorkflowTask } from '../../types';

type Props = {
  taskId?: string | null;
  task?: WorkflowTask;
  clients: Client[];
  matters: Matter[];
  className?: string;
};

/** Shows immutable assignment context while a template is opened from a workflow task. */
export const AssignedTaskClientMatterSummary: React.FC<Props> = ({ taskId, task, clients, matters, className = '' }) => {
  if (!taskId) return null;
  if (!task) {
    return <div role="status" className={`rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 ${className}`}>
      Loading the assigned client and matter…
    </div>;
  }

  const clientName = clients.find(client => client.id === task.clientId)?.name || 'Assigned client';
  const matterTitle = matters.find(matter => matter.id === task.matterId)?.title || 'Assigned matter';

  return <div className={`rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-sm text-slate-800 dark:border-blue-900/60 dark:bg-slate-950/50 dark:text-slate-200 ${className}`}>
    <p><span className="font-semibold">Client:</span> {clientName}</p>
    <p className="mt-1"><span className="font-semibold">Matter:</span> {matterTitle}</p>
    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Set by the Partner for this assigned task.</p>
  </div>;
};
