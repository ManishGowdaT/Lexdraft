import React from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, FileInput, LoaderCircle, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { applyPrefill, buildPrefillChanges, type PrefillSource } from '../../shared/clientIntake/prefill';
import type { IntakePrefillReceipt } from '../../shared/clientIntake/types';
import { readPath } from '../../shared/clientIntake/conditions';

type Source = PrefillSource & { clientId: string; matterId: string; templateId: string };
type Generator = ReturnType<typeof useApp>['generateDocument'];
const describe = (v: unknown) => v === undefined || v === null || v === '' ? 'Empty' : typeof v === 'boolean' ? v ? 'Yes' : 'No' : typeof v === 'object' ? JSON.stringify(v) : String(v);
const button = 'min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-medium disabled:opacity-50 dark:border-slate-600';

/** Explicit, task-bound prefill. Never persists answers in browser storage or edits compiled HTML. */
export function useClientSubmissionPrefill<T extends object>({ state, getState, onApply, templateId, taskId, generateBaseDocument, generic = false, blocked = false }: {
  state: T; getState: () => T; onApply: (next: T) => void; templateId: string; taskId?: string | null;
  generateBaseDocument: Generator; generic?: boolean; blocked?: boolean;
}) {
  const { tasks, currentUser } = useApp();
  const identity = `${currentUser.id}:${taskId ?? ''}:${templateId}`;
  const defaults = React.useRef({ value: structuredClone(generic ? {} : state) });
  const [source, setSource] = React.useState<Source | null>(null);
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [appliedIdentity, setAppliedIdentity] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<string[]>([]);
  const [confirmed, setConfirmed] = React.useState(false);
  const [previewState, setPreviewState] = React.useState<T | null>(null);
  const receipt = React.useRef<{ identity: string; source: Source; fields: string[]; paths: string[] } | null>(null);
  const sequence = React.useRef(0);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const dialog = React.useRef<HTMLDialogElement>(null);
  const task = tasks.find(t => t.id === taskId);
  const locked = blocked || !!task?.documentId;
  const valuesApplied = appliedIdentity === identity;
  React.useEffect(() => {
    receipt.current = null; setSource(null); setOpen(false); setError(''); setNotice(''); setAppliedIdentity(null); sequence.current++;
  }, [identity]);
  React.useEffect(() => {
    if (open) { dialog.current?.showModal(); dialog.current?.querySelector<HTMLElement>('button, input')?.focus(); }
    else { dialog.current?.close(); }
  }, [open]);
  const load = async () => {
    const request = ++sequence.current; setBusy(true); setError(''); setNotice('');
    try {
      const response = await api.get(`/tasks/${encodeURIComponent(taskId!)}/client-intake`);
      if (request !== sequence.current) return;
      const s = response.data as Source;
      if (s.taskId !== taskId || s.templateId !== templateId || s.discovery.templateId !== templateId || generic && s.discovery.agreement !== 'studio') throw new Error('Open the matching guided agreement wizard for this submission.');
      const current = structuredClone(getState());
      const changes = buildPrefillChanges(s, current);
      setSource(s); setPreviewState(current); setSelected(changes.filter(c => !c.conflict && !c.unchanged).map(c => c.id)); setConfirmed(false); setOpen(true);
    } catch (e) { if (request === sequence.current) setError(e instanceof Error ? e.message : 'Unable to load the accepted client submission.'); }
    finally { if (request === sequence.current) setBusy(false); }
  };
  let changes: ReturnType<typeof buildPrefillChanges> = [];
  if (source && previewState) {
    try { changes = buildPrefillChanges(source, previewState); } catch { /* The explicit load reports incompatible schemas. */ }
  }
  const close = () => { setOpen(false); trigger.current?.focus(); };
  const apply = () => {
    if (!source || !previewState || locked) return;
    setError(''); setNotice('');
    try {
      if (JSON.stringify(getState()) !== JSON.stringify(previewState)) throw new Error('The draft changed after preview. Close and reload the client submission before applying.');
      const result = applyPrefill(source, getState(), defaults.current.value, selected, confirmed);
      if (!result.fieldIds.length) { if (changes.length > 0 && changes.every(c => c.unchanged)) setAppliedIdentity(identity); setNotice('These values are already present. No draft changes were needed.'); close(); return; }
      onApply(result.state as T);
      const prior = receipt.current?.identity === identity && receipt.current.source.submissionId === source.submissionId ? receipt.current.fields : [];
      const priorPaths = receipt.current?.identity === identity && receipt.current.source.submissionId === source.submissionId ? receipt.current.paths : [];
      receipt.current = { identity, source, fields: [...new Set([...prior, ...result.fieldIds])], paths: [...new Set([...priorPaths, ...result.paths])] };
      setAppliedIdentity(identity);
      setNotice('Client values applied. Verify all fields and complete the remaining details before saving.'); close();
    } catch (e) { setError((e as Error).message); }
  };
  const generateDocument: Generator = async (...args) => {
    const applied = receipt.current;
    if (!applied || applied.identity !== identity) return generateBaseDocument(...args);
    if (locked || args[0] !== templateId || args[6] !== taskId || args[1] !== applied.source.clientId || args[2] !== applied.source.matterId) throw new Error('Autofill is bound to the original assigned task, client and matter. Reload the correct task.');
    // Authorization/source compatibility are checked again here and atomically during persistence.
    const fresh = (await api.get(`/tasks/${encodeURIComponent(taskId!)}/client-intake`)).data as Source;
    if (fresh.submissionId !== applied.source.submissionId || fresh.sourceHash !== applied.source.sourceHash) throw new Error('The accepted intake changed. Reload and review its values before saving.');
    const payload: IntakePrefillReceipt = { taskId: taskId!, submissionId: fresh.submissionId, sourceHash: fresh.sourceHash, appliedFieldIds: applied.fields, appliedPaths: applied.paths, expectedDocumentVersion: 0, confirmOverwrite: true };
    if (!args[7] || args[7] === 'latest') args[7] = fresh.discovery.templateVersion;
    if (args[7] !== fresh.discovery.templateVersion) throw new Error('Choose the template version matching the client submission before saving.');
    args[10] = payload;
    const doc = await generateBaseDocument(...args);
    if (doc) receipt.current = null;
    return doc;
  };
  const hasConflicts = changes.some(c => selected.includes(c.id) && c.conflict);
  const control = !taskId || !task?.acceptedIntakeSubmissionId ? null : createPortal(<section aria-label="Client submission autofill" className="fixed right-3 z-30 w-[min(21rem,calc(100vw-1.5rem))] rounded-2xl border border-blue-200 bg-white p-3 text-slate-900 shadow-[0_12px_40px_-12px_rgba(15,23,42,0.35)] sm:right-6 sm:p-4 dark:border-blue-800 dark:bg-slate-900 dark:text-slate-100" style={{ bottom: 'calc(6rem + env(safe-area-inset-bottom, 0px))' }}>
    <div className="mb-3 hidden items-start gap-3 sm:flex"><span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"><FileInput size={20} /></span><div><p className="text-sm font-semibold">{locked ? 'Client submission linked' : valuesApplied ? 'Client values applied' : 'Client submission ready'}</p><p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{locked ? 'Continue revisions in the saved document editor.' : valuesApplied ? 'Review the filled details and complete any remaining fields.' : 'Bring the client’s answers into this agreement.'}</p></div></div>
    <button ref={trigger} type="button" disabled={busy || locked} onClick={() => void load()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-3 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-600 disabled:shadow-none motion-reduce:transition-none dark:bg-blue-600 dark:hover:bg-blue-500 dark:focus-visible:outline-blue-300 dark:disabled:bg-slate-800 dark:disabled:text-slate-400">{busy ? <LoaderCircle size={17} aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <FileInput size={17} aria-hidden="true" className="shrink-0 sm:hidden" />}<span>{busy ? 'Loading client submission…' : valuesApplied ? 'Review client answers' : 'Autofill from Client Submission'}</span>{!busy && <ArrowRight size={16} aria-hidden="true" className="shrink-0" />}</button>
    <p className="mt-2 flex items-center justify-center gap-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300"><ShieldCheck size={14} aria-hidden="true" className="shrink-0" />{locked ? 'Saved document protected' : valuesApplied ? 'Applied to this draft · Review before saving' : 'Review before applying · Existing values protected'}</p>
    {error && <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-300">{error}</p>}{notice && <p role="status" className="mt-2 text-sm text-sky-800 dark:text-sky-200">{notice}</p>}
    <dialog ref={dialog} onCancel={e => { e.preventDefault(); close(); }} onClose={() => setOpen(false)} aria-labelledby="client-prefill-heading" className="m-auto max-h-[85vh] w-[min(94vw,60rem)] overflow-auto rounded-xl border border-slate-300 bg-white p-5 text-slate-900 backdrop:bg-slate-950/50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
      <header className="flex items-start justify-between gap-4"><div><h2 id="client-prefill-heading" className="text-lg font-semibold">Review client autofill</h2><p className="mt-1 text-sm text-slate-500">Accepted submission revision {source?.revision}. Empty fields are selected; existing values require deliberate selection.</p></div><button type="button" className={button} onClick={close}>Close</button></header>
      <p className="mt-3 text-xs text-slate-500">Rows map by position within the same party role. Extra lawyer rows are retained. Review every row before applying. Missing optional client answers do not clear lawyer entries.</p>
      {error && <p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
      {!changes.length && <p className="mt-4 text-sm">No supported values were supplied for autofill.</p>}
      <ul className="my-4 divide-y divide-slate-200 dark:divide-slate-700">{changes.map(c => <li key={c.id} className="py-3"><label className="flex items-start gap-3"><input type="checkbox" className="mt-1" disabled={c.unchanged} checked={selected.includes(c.id)} onChange={e => { setSelected(previous => e.target.checked ? [...previous, c.id] : previous.filter(id => id !== c.id)); setConfirmed(false); }} /><span className="min-w-0 text-sm"><span className="font-semibold">{c.label}</span><span className="ml-2 text-xs text-slate-500">{c.unchanged ? 'Already matches' : c.conflict ? 'Existing value — review replacement' : 'Empty field'}</span><span className="mt-1 block break-words">Current: {describe(c.current)}</span><span className="mt-1 block break-words text-sky-800 dark:text-sky-200">Client: {describe(c.value)}</span></span></label>{c.writes.length > 1 && <details className="ml-7 mt-2 text-xs text-slate-500"><summary className="min-h-8 cursor-pointer">Review linked values ({c.writes.length - 1})</summary>{c.writes.slice(1).map(w => <p key={w.path} className="mt-1 break-words">{w.path.replace(/([A-Z])/g, ' $1').replaceAll('.', ' / ')}: {describe(readPath(previewState, w.path))} → {describe(w.value)}</p>)}</details>}</li>)}</ul>
      {hasConflicts && <label className="mb-4 flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /><span>Replace only the existing values I explicitly selected, including their linked legacy fields.</span></label>}
      <button type="button" disabled={!selected.length || hasConflicts && !confirmed} onClick={apply} className={`${button} bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900`}>Apply selected client values</button>
    </dialog>
  </section>, document.body);
  return { control, generateDocument };
}
