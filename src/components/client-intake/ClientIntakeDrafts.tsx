import React from 'react';
import { api, ApiError } from '../../services/api';
type Draft = { id: string; updatedAt: string; definition: { templateId: string; version: number; template?: { clientTitle: string | null } } };
export function ClientIntakeDrafts({ onResume }: { onResume: (id: string) => void }) {
  const [rows, setRows] = React.useState<Draft[]>([]);
  const [error, setError] = React.useState('');
  const [refresh, setRefresh] = React.useState(0);
  React.useEffect(() => {
    const controller = new AbortController();
    api.get('/client/intake-drafts', { signal: controller.signal }).then(response => { if (!controller.signal.aborted) { setRows(response.data); setError(''); } }).catch(e => {
      if (!controller.signal.aborted && !(e instanceof ApiError && e.status === 503)) setError('Saved drafts could not be loaded.');
    });
    return () => controller.abort();
  }, [refresh]);
  if (!rows.length && !error) return null;
  return <section className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"><h2 className="font-semibold">Your private drafts</h2><p className="text-sm text-slate-500">These have not been sent to your legal team.</p>{error && <p role="alert" className="text-sm">{error}<button type="button" onClick={() => setRefresh(n => n + 1)} className="min-h-11 px-3 underline">Retry</button></p>}<ul className="space-y-2">{rows.map(d => <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2 text-sm dark:border-slate-700"><span>{d.definition.template?.clientTitle || 'Agreement draft'} · Form v{d.definition.version}<span className="ml-2 text-slate-500">Saved {new Date(d.updatedAt).toLocaleString()}</span></span><button type="button" onClick={() => onResume(d.id)} className="min-h-11 rounded-lg border border-slate-300 px-3 dark:border-slate-700">Resume draft</button></li>)}</ul></section>;
}
