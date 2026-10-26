import React from 'react';
import { createPortal } from 'react-dom';
import { ShieldCheck, X, Search, Check } from 'lucide-react';
import { api } from '../../services/api';

type Scope = { mode: 'ALL' | 'SELECTED' | 'NONE'; categoryKeys: string[]; revision: number; categories: { key: string; label: string; count: number }[] };
const control = 'min-h-9 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100';

/** Compact, settings-only permission editor. Never changes invitation/download flags. */
export function LawyerAgreementAccess({ userId, name }: { userId: string; name: string }) {
  const [saved, setSaved] = React.useState<Scope | null>(null);
  const [draft, setDraft] = React.useState<Scope | null>(null);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [open, setOpen] = React.useState(false);
  const dialog = React.useRef<HTMLDialogElement>(null);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const titleId = React.useId();
  React.useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);
  const pending = React.useRef(false);
  const alive = React.useRef(true);
  React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const load = async () => {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError('');
    try { const response = await api.get(`/auth/users/${encodeURIComponent(userId)}/template-access`); if (alive.current) { setSaved(response.data); setDraft(response.data); } }
    catch (e) { if (alive.current) setError(e instanceof Error ? e.message : 'Agreement access could not be loaded.'); }
    finally { pending.current = false; if (alive.current) setBusy(false); }
  };
  const keys = draft?.mode === 'SELECTED' ? draft.categoryKeys : [];
  const dirty = !!saved && !!draft && (saved.mode !== draft.mode || [...saved.categoryKeys].sort().join('|') !== [...keys].sort().join('|'));
  const save = async () => {
    if (!draft || !dirty || pending.current) return;
    const before = saved?.mode === 'ALL' ? draft.categories.map(c => c.key) : saved?.mode === 'SELECTED' ? saved.categoryKeys : [];
    const after = draft.mode === 'ALL' ? draft.categories.map(c => c.key) : keys;
    if (before.some(key => !after.includes(key)) && !window.confirm('Restrict agreement access for ' + name + '? New drafting in removed categories, including unsaved assigned work, will be blocked. Saved documents keep their existing permissions.')) return;
    pending.current = true; setBusy(true); setError(''); setNotice('');
    try {
      const response = await api.patch(`/auth/users/${encodeURIComponent(userId)}/template-access`, { mode: draft.mode, categoryKeys: keys, expectedRevision: draft.revision });
      if (alive.current) { setSaved(response.data); setDraft(response.data); setNotice('Agreement access saved.'); }
    } catch (e) { if (alive.current) setError(e instanceof Error ? e.message : 'Access could not be saved. Your selections are retained.'); }
    finally { pending.current = false; if (alive.current) setBusy(false); }
  };
  const close = () => {
    if (busy) return;
    if (dirty && !window.confirm('Discard unsaved agreement access changes?')) return;
    setDraft(saved); setError(''); setNotice(''); setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  };
  const visible = draft?.categories.filter(c => c.label.toLowerCase().includes(query.trim().toLowerCase())) ?? [];
  const trap = (event: React.KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== 'Tab') return;
    const elements = [...event.currentTarget.querySelectorAll<HTMLElement>('button, input, select')].filter(node => !node.matches(':disabled') && node.getClientRects().length);
    const first = elements[0], last = elements.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  };
  return <>
    <button type="button" ref={trigger} aria-haspopup="dialog" aria-expanded={open} aria-label={`Agreement access for ${name}`} className={control + ' inline-flex items-center gap-2 whitespace-nowrap'} onClick={() => { setOpen(true); setQuery(''); void load(); }}><ShieldCheck size={14} aria-hidden="true" />Agreement access{saved && <span className="hidden text-slate-500 xl:inline">· {saved.mode === 'ALL' ? 'All' : saved.mode === 'NONE' ? 'None' : saved.categoryKeys.length + ' categories'}</span>}</button>
    {open && createPortal(<dialog ref={dialog} aria-labelledby={titleId} aria-busy={busy} onKeyDown={trap} onCancel={e => { e.preventDefault(); close(); }} className="m-auto max-h-[90dvh] w-[min(36rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 text-left text-slate-900 shadow-2xl backdrop:bg-slate-950/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-5 sm:px-6 dark:border-slate-700"><div><p className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400"><ShieldCheck size={14} aria-hidden="true" />Lawyer permissions</p><h2 id={titleId} className="text-xl font-semibold tracking-tight">Agreement access</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{name}</p></div><button type="button" disabled={busy} aria-label="Close agreement access" onClick={close} className={control + ' min-h-11 min-w-11'}><X size={17} aria-hidden="true" /></button></header>
      <div className="max-h-[calc(90dvh-15rem)] space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
        {error && <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">{error} <button type="button" disabled={busy} className="min-h-9 underline" onClick={() => { if (!dirty || window.confirm('Discard unsaved selections and reload the latest access?')) void load(); }}>Reload access</button></div>}
        {!draft ? <p role="status" className="py-8 text-center text-sm text-slate-500">{busy ? 'Loading agreement categories…' : 'Reload access to continue.'}</p> : <fieldset disabled={busy} className="min-w-0 space-y-4">
          <label className="block text-sm font-semibold">Access level<select aria-label={`Agreement access level for ${name}`} className={control + ' mt-2 block min-h-11 w-full text-sm'} value={draft.mode} onChange={e => { setDraft({ ...draft, mode: e.target.value as Scope['mode'], categoryKeys: e.target.value === 'SELECTED' ? draft.categoryKeys : [] }); setNotice(''); }}><option value="ALL">All categories</option><option value="SELECTED">Selected categories only</option><option value="NONE">No templates</option></select></label>
          <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">{draft.mode === 'ALL' ? 'Allow current and future approved agreement categories.' : draft.mode === 'SELECTED' ? 'Only the categories you select will appear in this lawyer’s template library.' : 'Hide the template library and block new document drafting.'}</p>
          {draft.mode === 'SELECTED' && <section aria-label="Agreement categories" className="space-y-3"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Visible categories</h3><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">{keys.length} selected</span></div><label className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 dark:border-slate-600"><Search size={16} className="shrink-0 text-slate-400" aria-hidden="true" /><input type="search" aria-label={`Search agreement categories for ${name}`} placeholder="Search categories…" className="min-h-11 w-full min-w-0 bg-transparent text-sm outline-none focus-visible:ring-2 focus-visible:ring-blue-600" value={query} onChange={e => setQuery(e.target.value)} /></label><div className="space-y-2">{visible.map(c => <label key={c.key} className={'flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 transition-colors ' + (keys.includes(c.key) ? 'border-blue-300 bg-blue-50/60 dark:border-blue-800 dark:bg-blue-950/30' : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800')}><input type="checkbox" className="h-4 w-4 shrink-0 accent-blue-700" checked={keys.includes(c.key)} onChange={e => { setDraft({ ...draft, categoryKeys: e.target.checked ? [...keys, c.key] : keys.filter(k => k !== c.key) }); setNotice(''); }} /><span className="flex-1 text-sm font-medium">{c.label}</span><span className="text-xs text-slate-500 dark:text-slate-400">{c.count} {c.count === 1 ? 'template' : 'templates'}</span></label>)}</div>{!visible.length && <p className="rounded-lg border border-dashed p-5 text-center text-sm text-slate-500">No matching categories.</p>}{!keys.length && <p className="text-xs text-amber-700 dark:text-amber-300">Select a category, or choose No templates.</p>}<p className="text-xs leading-5 text-slate-500 dark:text-slate-400">New approved templates in a selected category are included automatically.</p></section>}
          <aside className="rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600 dark:bg-slate-800 dark:text-slate-300"><strong className="block font-semibold text-slate-800 dark:text-slate-100">Other permissions stay separate</strong>Saved-document access, document downloads and client invitations keep their existing settings.</aside>
        </fieldset>}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-4 sm:px-6 dark:border-slate-700 dark:bg-slate-900"><div role="status" aria-live="polite" className="text-xs text-slate-500 dark:text-slate-400">{notice ? <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-300"><Check size={14} aria-hidden="true" />{notice}</span> : dirty ? 'Unsaved changes' : 'No unsaved changes'}</div><div className="flex gap-2"><button type="button" disabled={busy} className={control + ' min-h-11 px-4'} onClick={close}>Cancel</button><button type="button" className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900" disabled={busy || !dirty || draft?.mode === 'SELECTED' && !keys.length} onClick={() => void save()}>{busy ? 'Saving…' : 'Save access'}</button></div></footer>
    </dialog>, document.body)}
  </>;
}
