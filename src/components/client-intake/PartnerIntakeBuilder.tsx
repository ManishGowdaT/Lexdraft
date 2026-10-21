import React from 'react';
import { ArrowDown, ArrowUp, Check, LockKeyhole, Plus, Search, Trash2 } from 'lucide-react';
import { api, ApiError } from '../../services/api';
import type { FieldSelection, IntakeDiscovery, IntakeField, IntakeSelection } from '../../../shared/clientIntake/types';
import { flattenFields, validateSelection } from '../../../shared/clientIntake/selection';
import { publicIntakeFields, type IntakeAnswers } from '../../../shared/clientIntake/submission';
import { IntakeFormFields, type IntakeFormField } from './IntakeFormFields';

const button = 'min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-medium hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-sky-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:hover:bg-slate-800';
const errorMessage = (e: unknown) => e instanceof ApiError ? e.message : 'Unable to update the intake. Please try again.';
interface BuilderResponse { discovery: IntakeDiscovery; draft: { revision: number; selection: IntakeSelection; publishedDefinitionId: string | null } | null }

export function PartnerIntakeBuilder({ templateId, templateName, listingPublished, listingBusy, onDirtyChange, onBusyChange }: {
  templateId: string; templateName: string; listingPublished: boolean; listingBusy: boolean;
  onDirtyChange: (dirty: boolean) => void; onBusyChange: (busy: boolean) => void;
}) {
  const [loaded, setLoaded] = React.useState<BuilderResponse | null>(null);
  const [fields, setFields] = React.useState<FieldSelection[]>([]);
  const [saved, setSaved] = React.useState('[]');
  const [revision, setRevision] = React.useState(0);
  const [search, setSearch] = React.useState('');
  const [mobilePanel, setMobilePanel] = React.useState<'available' | 'selected'>('available');
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [disabled, setDisabled] = React.useState(false);
  const [message, setMessage] = React.useState('');
  const [approved, setApproved] = React.useState(false);
  const [preview, setPreview] = React.useState(false);
  const [answers, setAnswers] = React.useState<IntakeAnswers>({});
  const pending = React.useRef(false);
  const generation = React.useRef(0);
  const selectedPanel = React.useRef<HTMLDivElement>(null);
  const dirty = JSON.stringify(fields) !== saved;
  React.useEffect(() => { onDirtyChange(dirty); return () => onDirtyChange(false); }, [dirty, onDirtyChange]);
  React.useEffect(() => { onBusyChange(busy); return () => onBusyChange(false); }, [busy, onBusyChange]);
  const load = React.useCallback(async () => {
    const request = ++generation.current;
    setLoading(true); setError(''); setDisabled(false);
    try {
      const response = await api.get(`/partner/client-intake/${encodeURIComponent(templateId)}`);
      if (generation.current !== request) return;
      const data = response.data as BuilderResponse;
      if (data.discovery.templateId !== templateId) throw new Error('Wrong agreement response.');
      setLoaded(data); setFields(data.draft?.selection.fields ?? []); setSaved(JSON.stringify(data.draft?.selection.fields ?? [])); setRevision(data.draft?.revision ?? 0);
      setAnswers({}); setApproved(false); setMessage('');
    } catch (e) { if (generation.current === request) { setDisabled(e instanceof ApiError && e.status === 503); setError(errorMessage(e)); } }
    finally { if (generation.current === request) setLoading(false); }
  }, [templateId]);
  const cancelLoad = React.useCallback(() => { generation.current++; }, []);
  React.useEffect(() => { void load(); return cancelLoad; }, [load, cancelLoad]);
  const discovery = loaded?.discovery;
  const all = React.useMemo(() => discovery ? flattenFields(discovery.fields) : [], [discovery]);
  const byId = React.useMemo(() => new Map(all.map(f => [f.id, f])), [all]);
  const parents = React.useMemo(() => {
    const result = new Map<string, string>();
    const visit = (items: IntakeField[], parent?: string) => items.forEach(f => { if (parent) result.set(f.id, parent); visit(f.children, f.id); });
    if (discovery) visit(discovery.fields); return result;
  }, [discovery]);
  const selection: IntakeSelection | null = discovery ? { organizationId: discovery.organizationId, templateId, templateVersion: discovery.templateVersion, sourceHash: discovery.sourceHash, fields } : null;
  const issues = discovery && selection ? validateSelection(discovery, selection) : [];
  let schema: IntakeFormField[] = [];
  let projectionError = '';
  if (discovery && selection && !issues.length) {
    try { schema = publicIntakeFields(discovery, selection) as IntakeFormField[]; }
    catch { projectionError = 'A condition cannot be shown safely in the client form. Revise the selection before publishing.'; }
  }
  const stale = Boolean(loaded?.draft && loaded.draft.selection.sourceHash !== discovery?.sourceHash);
  const edit = (next: FieldSelection[]) => { setFields(next); setApproved(false); setAnswers({}); setMessage('Selection updated.'); };
  const add = (field: IntakeField) => {
    const next = [...fields]; const seen = new Set(next.map(f => f.fieldId)); const blocked: string[] = []; const visiting = new Set<string>();
    const include = (id: string) => {
      if (seen.has(id) || visiting.has(id)) return;
      visiting.add(id);
      const f = byId.get(id);
      if (!f?.publishable || f.owner !== 'client') { blocked.push(f?.label ?? 'Unavailable field'); return; }
      const parent = parents.get(id); if (parent) include(parent);
      for (const dependency of f.dependencies) include(dependency);
      if (!seen.has(id)) { seen.add(id); next.push({ fieldId: id, required: f.requiredPolicy === 'required' || f.requiredPolicy === 'configurable' && f.documentRequired }); }
      f.children.filter(c => c.documentRequired && c.publishable).forEach(c => include(c.id));
    };
    include(field.id); edit(next);
    setMessage(`Added ${next.length - fields.length} field(s), including required containers and dependencies.${blocked.length ? ` Restricted dependencies need review: ${blocked.join(', ')}.` : ''}`);
  };
  const remove = (id: string) => {
    const removed = new Set([id]); let changed = true;
    while (changed) { changed = false; for (const f of all) if (!removed.has(f.id) && (removed.has(parents.get(f.id) ?? '') || f.dependencies.some(d => removed.has(d)))) { removed.add(f.id); changed = true; } }
    edit(fields.filter(f => !removed.has(f.fieldId))); setMessage(`Removed ${removed.size} field(s), including dependent fields where needed.`);
    requestAnimationFrame(() => selectedPanel.current?.focus());
  };
  const move = (id: string, direction: number) => {
    const siblings = fields.filter(f => parents.get(f.fieldId) === parents.get(id)); const position = siblings.findIndex(f => f.fieldId === id); const target = siblings[position + direction]; if (!target) return;
    const next = [...fields]; const a = next.findIndex(f => f.fieldId === id); const b = next.findIndex(f => f.fieldId === target.fieldId); [next[a], next[b]] = [next[b], next[a]]; edit(next);
    setMessage(`${byId.get(id)?.label} moved to position ${position + direction + 1} in its group.`);
  };
  const persist = async (publish: boolean) => {
    if (!discovery || pending.current || listingBusy) return;
    pending.current = true; setBusy(true); setError(''); setMessage('');
    try {
      let currentRevision = revision;
      if (dirty || revision === 0 || stale) {
        const response = await api.put(`/partner/client-intake/${encodeURIComponent(templateId)}/draft`, { expectedRevision: revision, sourceHash: discovery.sourceHash, fields });
        currentRevision = response.data.draft.revision; setRevision(currentRevision); setSaved(JSON.stringify(fields));
        setLoaded(old => old ? { ...old, draft: response.data.draft } : old);
      }
      if (publish) {
        const response = await api.post(`/partner/client-intake/${encodeURIComponent(templateId)}/publish`, { expectedRevision: currentRevision, confirmPublicRelease: true });
        setRevision(response.data.revision); setLoaded(old => old?.draft ? { ...old, draft: { ...old.draft, revision: response.data.revision, publishedDefinitionId: response.data.definitionId } } : old);
        setApproved(false); setMessage(`Published intake version ${response.data.version}. Earlier submissions retain their original form.`);
      } else setMessage('Draft saved. The published client form has not changed.');
    } catch (e) { setError(errorMessage(e)); }
    finally { pending.current = false; setBusy(false); }
  };
  if (loading) return <section aria-busy="true" className="border-t border-slate-200 pt-5 text-sm dark:border-slate-700">Loading agreement fields…</section>;
  if (!loaded) return <section className="rounded-lg bg-slate-50 p-4 text-sm dark:bg-slate-950/50"><h3 className="font-semibold">Client intake builder</h3><p className="mt-2" role={disabled ? 'status' : 'alert'}>{disabled ? 'The intake builder is not enabled yet. Existing catalogue settings remain available.' : error}</p><button type="button" className={`${button} mt-3`} onClick={() => void load()}>Retry loading fields</button></section>;
  const groups = new Map<string, IntakeField[]>();
  for (const f of all.filter(f => `${f.label} ${f.section} ${f.group}`.toLowerCase().includes(search.toLowerCase()))) { const key = f.section || 'Agreement details'; groups.set(key, [...(groups.get(key) ?? []), f]); }
  const rows = (items: IntakeField[], depth = 0): React.ReactNode => items.filter(f => fields.some(s => s.fieldId === f.id)).sort((a, b) => fields.findIndex(s => s.fieldId === a.id) - fields.findIndex(s => s.fieldId === b.id)).map(f => {
    const selected = fields.find(s => s.fieldId === f.id)!;
    const siblings = fields.filter(s => parents.get(s.fieldId) === parents.get(f.id)); const position = siblings.findIndex(s => s.fieldId === f.id);
    return <li key={f.id} className={depth ? 'ml-3 border-l border-slate-200 pl-3 dark:border-slate-700' : ''}><div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700"><div className="flex items-start justify-between gap-2"><div><p className="text-sm font-medium">{f.label}</p><p className="mt-1 text-xs text-slate-500">{f.control} · {f.group || f.section}{f.condition ? ' · Conditional' : ''}</p></div><button type="button" className={button} aria-label={`Remove ${f.label}`} onClick={() => remove(f.id)}><Trash2 size={16} /></button></div><div className="mt-2 flex flex-wrap items-center justify-between gap-2"><label className="flex min-h-11 items-center gap-2 text-xs"><input type="checkbox" checked={selected.required} disabled={f.requiredPolicy !== 'configurable'} onChange={e => edit(fields.map(s => s.fieldId === f.id ? { ...s, required: e.target.checked } : s))} />Required{f.requiredPolicy !== 'configurable' && ' (agreement rule)'}</label><div className="flex gap-1"><button type="button" className={button} aria-label={`Move ${f.label} up`} disabled={position === 0} onClick={() => move(f.id, -1)}><ArrowUp size={16} /></button><button type="button" className={button} aria-label={`Move ${f.label} down`} disabled={position === siblings.length - 1} onClick={() => move(f.id, 1)}><ArrowDown size={16} /></button></div></div></div>{f.children.length > 0 && <ol className="mt-2 space-y-2">{rows(f.children, depth + 1)}</ol>}</li>;
  });
  return <section className="space-y-4 border-t border-slate-200 pt-6 text-slate-900 dark:border-slate-700 dark:text-slate-100">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-semibold">Build the client intake</h3><p className="mt-1 text-sm text-slate-500">{templateName} · Source version {discovery?.templateVersion} · {loaded.draft?.publishedDefinitionId ? 'Published form available' : 'No form published'}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs dark:bg-slate-800">{dirty ? 'Unsaved changes' : 'Draft up to date'}</span></header>
    <p className="text-sm text-slate-600 dark:text-slate-300">Add the information clients should supply. Required containers and permitted dependencies are included automatically. Internal fields stay locked.</p>
    {stale && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">The agreement source changed. Review this selection and save it against the current fields before publishing.</p>}
    {error && <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900 dark:bg-rose-950 dark:text-rose-100">{error} <button type="button" className="min-h-11 px-2 underline" disabled={busy} onClick={() => { if (!dirty || window.confirm('Discard unsaved field changes and reload the latest draft?')) void load(); }}>Reload latest draft</button></div>}
    <p role="status" aria-live="polite" className="text-sm text-sky-800 dark:text-sky-200">{message}</p>
    <nav aria-label="Intake field lists" className="flex gap-2 lg:hidden">{(['available', 'selected'] as const).map(panel => <button type="button" key={panel} aria-current={mobilePanel === panel ? 'page' : undefined} onClick={() => setMobilePanel(panel)} className={`${button} flex-1 ${mobilePanel === panel ? 'bg-slate-100 font-semibold dark:bg-slate-800' : ''}`}>{panel === 'available' ? `Available (${all.length})` : `Selected (${fields.length})`}</button>)}</nav>
    <fieldset disabled={busy || listingBusy} className="min-w-0 space-y-4"><legend className="sr-only">Intake field configuration</legend><div className="grid gap-4 lg:grid-cols-2">
      <div className={`${mobilePanel === 'available' ? 'block' : 'hidden'} min-w-0 rounded-xl border border-slate-200 lg:block dark:border-slate-700`}><div className="border-b border-slate-200 p-4 dark:border-slate-700"><h4 className="font-semibold">Available fields <span className="text-sm font-normal text-slate-500">({all.length})</span></h4><label className="mt-3 flex items-center gap-2 rounded-lg border border-slate-300 px-3 dark:border-slate-600"><Search size={16} /><input aria-label="Search agreement fields" placeholder="Search fields or sections" value={search} onChange={e => setSearch(e.target.value)} className="min-h-11 w-full bg-transparent text-sm outline-none" /></label></div>
        <div className="max-h-[min(45dvh,26rem)] space-y-4 overflow-y-auto p-4">{!groups.size && <p className="text-sm text-slate-500">No fields match your search.</p>}{[...groups].map(([section, items]) => <section key={section}><h5 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{section}</h5><ul className="space-y-2">{items.map(f => { const included = fields.some(s => s.fieldId === f.id); const locked = !f.publishable || f.owner !== 'client'; return <li key={f.id} className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50"><div className="min-w-0"><p className="text-sm font-medium">{f.label}</p><p className="mt-1 text-xs text-slate-500">{f.group} · {f.control}{f.condition ? ' · Conditional' : ''}</p>{locked && <p className="mt-1 text-xs text-slate-500">{f.lockedReason || 'For internal use only.'}</p>}</div><button type="button" disabled={locked || included} aria-label={`${locked ? 'Locked' : included ? 'Added' : 'Add'} ${f.label}`} className={`${button} shrink-0`} onClick={() => add(f)}>{locked ? <LockKeyhole size={16} /> : included ? <Check size={16} /> : <Plus size={16} />}</button></li>; })}</ul></section>)}</div>
      </div>
      <div ref={selectedPanel} tabIndex={-1} className={`${mobilePanel === 'selected' ? 'block' : 'hidden'} min-w-0 rounded-xl border border-slate-200 lg:block dark:border-slate-700`}><div className="border-b border-slate-200 p-4 dark:border-slate-700"><h4 className="font-semibold">Selected fields <span className="text-sm font-normal text-slate-500">({fields.length})</span></h4><p className="mt-2 text-xs text-slate-500">Move fields within their original group. Removing a container also removes its children and dependent fields.</p></div><div className="max-h-[min(45dvh,26rem)] overflow-y-auto p-4">{!fields.length ? <p className="rounded-lg border border-dashed border-slate-300 p-6 text-sm text-slate-500">Use + to add fields from this agreement.</p> : <ol className="space-y-3">{rows(discovery!.fields)}{fields.filter(f => !byId.has(f.fieldId)).map(f => <li key={f.fieldId} className="text-sm text-rose-700">Field no longer available<button type="button" className={`${button} ml-2`} onClick={() => remove(f.fieldId)}>Remove unavailable field</button></li>)}</ol>}</div></div>
    </div>
    {(issues.length > 0 || projectionError) && <div className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"><h4 className="font-semibold">Before publishing</h4><ul className="mt-2 list-disc space-y-1 pl-5">{issues.map((i, n) => <li key={n}>{i.fieldId && byId.get(i.fieldId)?.label ? `${byId.get(i.fieldId)!.label}: ` : ''}{i.message}</li>)}{projectionError && <li>{projectionError}</li>}</ul></div>}
    <button type="button" className={button} disabled={issues.length > 0 || !!projectionError} onClick={() => setPreview(v => !v)}>{preview ? 'Hide client form preview' : 'Preview client form'}</button>
    {preview && !issues.length && !projectionError && <section className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-950/40"><h4 className="font-semibold">Client form preview</h4><p className="mb-4 mt-1 text-xs text-slate-500">Try conditional fields and add repeating entries. Sample answers stay in this preview and are not saved.</p><IntakeFormFields fields={schema} answers={answers} onChange={setAnswers} /></section>}
    {!listingPublished && <p className="text-sm text-amber-800 dark:text-amber-200">Approve and publish the document listing above before publishing its intake.</p>}
    <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={approved} onChange={e => setApproved(e.target.checked)} /><span>I reviewed these fields and approve this form for clients.</span></label>
    </fieldset><footer className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 border-t border-slate-200 bg-white py-3 dark:border-slate-700 dark:bg-slate-900"><button type="button" className={button} disabled={busy || !dirty && revision > 0 && !stale} onClick={() => void persist(false)}>{busy ? 'Saving…' : 'Save draft'}</button><button type="button" disabled={busy || !approved || !listingPublished || !!issues.length || !!projectionError} onClick={() => void persist(true)} className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900">{busy ? 'Saving…' : 'Save & Publish'}</button><span className="text-xs text-slate-500">Saving a draft keeps the current published form live.</span></footer>
  </section>;
}
