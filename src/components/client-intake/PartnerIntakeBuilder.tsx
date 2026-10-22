import React from 'react';
import { ArrowDown, ArrowUp, Check, LockKeyhole, Plus, Search, Trash2, X } from 'lucide-react';
import { api, ApiError } from '../../services/api';
import type { Condition, FieldSelection, IntakeDiscovery, IntakeField, IntakeSelection } from '../../../shared/clientIntake/types';
import { canCollectField, needsPartnerReview } from '../../../shared/clientIntake/collectionPolicy';
import { planFieldAddition, planFieldRemoval } from '../../../shared/clientIntake/builderSelection';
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
  const [filter, setFilter] = React.useState('all');
  const [sectionFilter, setSectionFilter] = React.useState('all');
  const [dialog, setDialog] = React.useState<{ title: string; description: string; labels: string[]; confirm?: string; action?: () => void } | null>(null);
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
  const context = (f: IntakeField) => {
    const labels = [f.label]; let parent = parents.get(f.id);
    while (parent) { const node = byId.get(parent); if (!node) break; labels.unshift(node.label); parent = parents.get(parent); }
    return labels.join(' › ');
  };
  const conditionDescription = (condition: Condition, rowBase = ''): string => {
    if (condition.op === 'constant') return condition.value ? 'Always available' : 'Not rendered by this agreement';
    if ('conditions' in condition) return condition.conditions.map(c => '(' + conditionDescription(c, rowBase) + ')').join(condition.op === 'all' ? ' and ' : ' or ');
    const path = condition.op !== 'some' && condition.scope === 'row' ? rowBase + condition.path : condition.path;
    const controller = all.find(f => f.mapping.statePath === path), label = controller ? context(controller) : 'Agreement controller';
    if (condition.op === 'some') return label + ' has an entry where ' + conditionDescription(condition.condition, condition.path + '.*.');
    if (condition.op === 'truthy') return label + ' is selected';
    const value = controller?.options.find(o => o.value === String(condition.value))?.label ?? String(condition.value);
    return label + (condition.op === 'equals' ? ' is ' : ' is not ') + value;
  };
  const add = (field: IntakeField) => {
    const plan = planFieldAddition(discovery!.fields, fields, field.id);
    if (plan.blocked.length) { setDialog({ title: 'Selection needs a supported dependency', description: 'Nothing was added. These required controls cannot be collected from clients.', labels: plan.blocked }); return; }
    const apply = () => { edit(plan.next); setMessage('Added ' + plan.added.length + ' field(s). Included containers and controlling fields: ' + plan.added.map(context).join('; ')); };
    if (plan.review.length) setDialog({ title: 'Authorize client collection', description: 'These answers may contain contractual preferences or legal narratives. Clients can supply them, but the assigned legal team must verify them before use. Required containers and controllers are included automatically.', labels: plan.review.map(context), confirm: 'Authorize & add fields', action: apply });
    else apply();
  };
  const remove = (id: string) => {
    const plan = planFieldRemoval(discovery!.fields, fields, id);
    const apply = () => { edit(plan.next); setMessage('Removed ' + plan.removed.length + ' selected field(s), including dependencies.'); requestAnimationFrame(() => selectedPanel.current?.focus()); };
    if (plan.removed.length > 1) setDialog({ title: 'Remove dependent fields?', description: 'Removing this field also removes these selected children or fields that rely on it. Published forms remain unchanged until you publish.', labels: plan.removed.map(s => byId.get(s.fieldId)).filter((f): f is IntakeField => !!f).map(context), confirm: 'Remove selected fields', action: apply });
    else apply();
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
  const sections = [...new Set(all.map(f => f.section || 'Agreement details'))];
  const counts = { standard: all.filter(f => canCollectField(f) && !needsPartnerReview(f)).length, review: all.filter(needsPartnerReview).length, protected: all.filter(f => !canCollectField(f)).length };
  for (const f of all.filter(f => (sectionFilter === 'all' || (f.section || 'Agreement details') === sectionFilter)
    && (filter === 'all' || filter === 'standard' && canCollectField(f) && !needsPartnerReview(f) || filter === 'review' && needsPartnerReview(f) || filter === 'protected' && !canCollectField(f))
    && (context(f) + ' ' + f.section + ' ' + f.group + ' ' + f.sourceId).toLowerCase().includes(search.toLowerCase().trim()))) {
    const key = f.section || 'Agreement details'; groups.set(key, [...(groups.get(key) ?? []), f]);
  }
  const rows = (items: IntakeField[], depth = 0): React.ReactNode => items.filter(f => fields.some(s => s.fieldId === f.id)).sort((a, b) => fields.findIndex(s => s.fieldId === a.id) - fields.findIndex(s => s.fieldId === b.id)).map(f => {
    const selected = fields.find(s => s.fieldId === f.id)!;
    const siblings = fields.filter(s => parents.get(s.fieldId) === parents.get(f.id)); const position = siblings.findIndex(s => s.fieldId === f.id);
    return <li key={f.id} className={depth ? 'ml-3 border-l border-slate-200 pl-3 dark:border-slate-700' : ''}><div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700"><div className="flex items-start justify-between gap-2"><div><p className="text-sm font-medium">{f.label}</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{f.control} · {f.group || f.section}{f.condition ? ' · Conditional' : ''}</p>{needsPartnerReview(f) && <p className="mt-1 text-xs font-medium text-amber-800 dark:text-amber-200">Legal review required · Collection authorized</p>}{f.dependencies.length > 0 && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Depends on: {f.dependencies.map(id => byId.get(id)?.label ?? id).join(', ')}</p>}</div><button type="button" className={button} aria-label={`Remove ${f.label}`} onClick={() => remove(f.id)}><Trash2 size={16} /></button></div><details className="mt-2 text-xs text-slate-600 dark:text-slate-300"><summary className="min-h-11 cursor-pointer py-3">Field configuration</summary><div className="space-y-2 pb-2">{f.helpText && <p>{f.helpText}</p>}{f.condition && <p>Shown when: {conditionDescription(f.condition, f.mapping.statePath.includes('.*.') ? f.mapping.statePath.split('.*.')[0] + '.*.' : '')}.</p>}{f.options.length > 0 && <p>Choices: {f.options.map(o => o.label).join(', ')}.</p>}{Object.keys(f.constraints).length > 0 && <p>Limits: {Object.entries(f.constraints).map(([key, value]) => ({ maxLength: 'Maximum characters', min: 'Minimum value', max: 'Maximum value', integer: 'Whole numbers only', minItems: 'Minimum entries', maxItems: 'Maximum entries' }[key] ?? key) + ': ' + value).join(' · ')}.</p>}<p>Original input: <span className="break-all">{f.sourceId}</span></p></div></details><div className="mt-2 flex flex-wrap items-center justify-between gap-2"><label className="flex min-h-11 items-center gap-2 text-xs"><input type="checkbox" checked={selected.required} disabled={f.requiredPolicy !== 'configurable'} onChange={e => edit(fields.map(s => s.fieldId === f.id ? { ...s, required: e.target.checked } : s))} />{f.condition ? 'Required when shown' : 'Required'}{f.requiredPolicy !== 'configurable' && ' (agreement rule)'}</label><div className="flex gap-1"><button type="button" className={button} aria-label={`Move ${f.label} up`} disabled={position === 0} onClick={() => move(f.id, -1)}><ArrowUp size={16} /></button><button type="button" className={button} aria-label={`Move ${f.label} down`} disabled={position === siblings.length - 1} onClick={() => move(f.id, 1)}><ArrowDown size={16} /></button></div></div></div>{f.children.length > 0 && <details open className="mt-2"><summary className="min-h-11 cursor-pointer py-3 text-xs font-medium">Included inputs ({f.children.filter(c => fields.some(s => s.fieldId === c.id)).length})</summary><ol className="space-y-2">{rows(f.children, depth + 1)}</ol></details>}</li>;
  });
  return <section className="space-y-4 border-t border-slate-200 pt-6 text-slate-900 dark:border-slate-700 dark:text-slate-100">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-semibold">Build the client intake</h3><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{templateName} · Source version {discovery?.templateVersion} · {loaded.draft?.publishedDefinitionId ? 'Published form available' : 'No form published'}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs dark:bg-slate-800">{dirty ? 'Unsaved changes' : 'Draft up to date'}</span></header>
    <p className="text-sm text-slate-600 dark:text-slate-300">Choose inputs from this agreement. Containers, required child inputs and conditional controllers are included automatically. Legal-review inputs need your authorization; internal controls remain protected.</p>
    {stale && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">The agreement source changed. Review this selection and save it against the current fields before publishing.</p>}
    {error && <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900 dark:bg-rose-950 dark:text-rose-100">{error} <button type="button" className="min-h-11 px-2 underline" disabled={busy} onClick={() => { if (!dirty || window.confirm('Discard unsaved field changes and reload the latest draft?')) void load(); }}>Reload latest draft</button></div>}
    <p role="status" aria-live="polite" className="text-sm text-sky-800 dark:text-sky-200">{message}</p>
    <div className="flex flex-wrap gap-2 text-xs" aria-label="Field inventory"><span className="rounded-full bg-slate-100 px-3 py-2 dark:bg-slate-800">{counts.standard} standard inputs</span><span className="rounded-full bg-amber-50 px-3 py-2 text-amber-900 dark:bg-amber-950 dark:text-amber-100">{counts.review} legal-review inputs</span><span className="rounded-full bg-slate-100 px-3 py-2 dark:bg-slate-800">{counts.protected} protected controls</span></div>
    <nav aria-label="Intake field lists" className="flex gap-2 lg:hidden">{(['available', 'selected'] as const).map(panel => <button type="button" key={panel} aria-current={mobilePanel === panel ? 'page' : undefined} onClick={() => setMobilePanel(panel)} className={`${button} flex-1 ${mobilePanel === panel ? 'bg-slate-100 font-semibold dark:bg-slate-800' : ''}`}>{panel === 'available' ? `Available (${all.length})` : `Selected (${fields.length})`}</button>)}</nav>
    <fieldset disabled={busy || listingBusy} className="min-w-0 space-y-4"><legend className="sr-only">Intake field configuration</legend><div className="grid gap-4 lg:grid-cols-2">
      <div className={`${mobilePanel === 'available' ? 'block' : 'hidden'} min-w-0 rounded-xl border border-slate-200 lg:block dark:border-slate-700`}><div className="border-b border-slate-200 p-4 dark:border-slate-700"><h4 className="font-semibold">Available fields <span className="text-sm font-normal text-slate-500 dark:text-slate-400">({all.length})</span></h4><label className="mt-3 flex items-center gap-2 rounded-lg border border-slate-300 px-3 dark:border-slate-600"><Search size={16} /><input aria-label="Search agreement fields" placeholder="Search names, groups or original field IDs" value={search} onChange={e => setSearch(e.target.value)} className="min-h-11 w-full bg-transparent text-sm outline-none" /></label><div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2"><label className="text-xs">Section<select aria-label="Filter agreement section" value={sectionFilter} onChange={e => setSectionFilter(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm dark:border-slate-600 dark:bg-slate-900"><option value="all">All sections</option>{sections.map(s => <option key={s} value={s}>{s}</option>)}</select></label><label className="text-xs">Collection policy<select aria-label="Filter collection policy" value={filter} onChange={e => setFilter(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm dark:border-slate-600 dark:bg-slate-900"><option value="all">All fields & controls</option><option value="standard">Standard inputs</option><option value="review">Legal review required</option><option value="protected">Protected controls</option></select></label></div></div>
        <div className="max-h-[min(65dvh,42rem)] space-y-4 overflow-y-auto p-4">{!groups.size && <p className="text-sm text-slate-500 dark:text-slate-400">No fields match your search.</p>}{[...groups].map(([section, items]) => <details key={section} open><summary className="mb-2 min-h-11 cursor-pointer py-3 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">{section} · {items.length}</summary><ul className="space-y-2">{items.map(f => {
          const included = fields.some(s => s.fieldId === f.id), locked = !canCollectField(f), review = needsPartnerReview(f);
          return <li key={f.id} data-field-id={f.id} className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50"><div className="min-w-0"><p className="text-sm font-medium">{f.label}</p><p className="mt-1 break-words text-xs text-slate-500 dark:text-slate-400">{context(f)} · {f.control}{f.condition ? ' · Conditional' : ''}</p><p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{locked ? f.lockedReason || 'For internal use only.' : review ? 'Client may supply · Legal review required' : 'Client-collectable input'}</p>{f.dependencies.length > 0 && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Includes controllers: {f.dependencies.map(id => byId.get(id)?.label ?? id).join(', ')}</p>}</div><button type="button" disabled={included && !locked} aria-label={(locked ? 'Why unavailable: ' : included ? 'Added ' : 'Add ') + f.label} className={button + ' shrink-0'} onClick={() => locked ? setDialog({ title: 'Protected agreement control', description: f.lockedReason || 'This control is managed internally and cannot be published to clients.', labels: [context(f), 'Original field: ' + f.sourceId, 'Control: ' + f.control] }) : add(f)}>{locked ? <LockKeyhole size={16} /> : included ? <Check size={16} /> : <Plus size={16} />}</button></li>;
        })}</ul></details>)}</div>
      </div>
      <div ref={selectedPanel} tabIndex={-1} className={`${mobilePanel === 'selected' ? 'block' : 'hidden'} min-w-0 rounded-xl border border-slate-200 lg:block dark:border-slate-700`}><div className="border-b border-slate-200 p-4 dark:border-slate-700"><h4 className="font-semibold">Selected fields <span className="text-sm font-normal text-slate-500 dark:text-slate-400">({fields.length})</span></h4><p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Move fields within their original group. Removing a container also removes its children and dependent fields.</p></div><div className="max-h-[min(65dvh,42rem)] overflow-y-auto p-4">{!fields.length ? <p className="rounded-lg border border-dashed border-slate-300 p-6 text-sm text-slate-500 dark:text-slate-400">Use + to add fields from this agreement.</p> : <ol className="space-y-3">{rows(discovery!.fields)}{fields.filter(f => !byId.has(f.fieldId)).map(f => <li key={f.fieldId} className="text-sm text-rose-700">Field no longer available<button type="button" className={`${button} ml-2`} onClick={() => remove(f.fieldId)}>Remove unavailable field</button></li>)}</ol>}</div></div>
    </div>
    {(issues.length > 0 || projectionError) && <div className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"><h4 className="font-semibold">Before publishing</h4><ul className="mt-2 list-disc space-y-1 pl-5">{issues.map((i, n) => <li key={n}>{i.fieldId && byId.get(i.fieldId)?.label ? `${byId.get(i.fieldId)!.label}: ` : ''}{i.message}</li>)}{projectionError && <li>{projectionError}</li>}</ul></div>}
    <button type="button" className={button} disabled={issues.length > 0 || !!projectionError} onClick={() => setPreview(v => !v)}>{preview ? 'Hide client form preview' : 'Preview client form'}</button>
    {!listingPublished && <p className="text-sm text-amber-800 dark:text-amber-200">Approve and publish the document listing above before publishing its intake.</p>}
    <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={approved} onChange={e => setApproved(e.target.checked)} /><span>I reviewed these fields and approve this form for clients.</span></label>
    </fieldset><footer className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 border-t border-slate-200 bg-white py-3 dark:border-slate-700 dark:bg-slate-900"><button type="button" className={button} disabled={busy || listingBusy || !dirty && revision > 0 && !stale} onClick={() => void persist(false)}>{busy ? 'Saving…' : 'Save draft'}</button><button type="button" disabled={busy || listingBusy || !approved || !listingPublished || !!issues.length || !!projectionError} onClick={() => void persist(true)} className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900">{busy ? 'Saving…' : 'Save & Publish'}</button><span className="text-xs text-slate-500 dark:text-slate-400">Saving a draft keeps the current published form live.</span></footer>
    {dialog && <BuilderDialog title={dialog.title} onClose={() => setDialog(null)}><p className="text-sm leading-relaxed">{dialog.description}</p><ul className="my-4 list-disc space-y-2 pl-5 text-sm">{dialog.labels.map((label, i) => <li key={i}>{label}</li>)}</ul><div className="flex flex-wrap justify-end gap-2"><button type="button" className={button} onClick={() => setDialog(null)}>{dialog.action ? 'Cancel' : 'Close'}</button>{dialog.action && <button type="button" className={button + ' bg-slate-100 dark:bg-slate-800'} onClick={() => { dialog.action?.(); setDialog(null); }}>{dialog.confirm}</button>}</div></BuilderDialog>}
    {preview && !issues.length && !projectionError && <BuilderDialog title="Client form preview" onClose={() => setPreview(false)}><p className="mb-5 text-sm text-slate-600 dark:text-slate-300">Try conditional fields and repeating entries. Sample answers stay in this preview and are not saved.</p><IntakeFormFields fields={schema} answers={answers} onChange={setAnswers} /></BuilderDialog>}
  </section>;
}

function BuilderDialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDialogElement>(null), titleId = React.useId();
  React.useEffect(() => { const opener = document.activeElement as HTMLElement | null; const node = ref.current; node?.showModal(); return () => { node?.close(); if (opener?.isConnected) opener.focus(); }; }, []);
  const trapFocus = (event: React.KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== 'Tab') return;
    const controls = [...event.currentTarget.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href], summary, [tabindex]')]
      .filter(el => !el.matches(':disabled, [tabindex="-1"]') && el.getClientRects().length > 0);
    const first = controls[0], last = controls.at(-1);
    if (!first) { event.preventDefault(); return; }
    if (event.shiftKey && (document.activeElement === first || !event.currentTarget.contains(document.activeElement))) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || !event.currentTarget.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
  };
  return <dialog ref={ref} aria-labelledby={titleId} onKeyDown={trapFocus} onCancel={e => { e.preventDefault(); onClose(); }} className="m-auto max-h-[85dvh] w-[min(50rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-slate-300 bg-white p-5 text-slate-900 shadow-2xl backdrop:bg-slate-950/60 sm:p-7 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"><header className="mb-5 flex items-start justify-between gap-4"><h4 id={titleId} className="text-lg font-semibold">{title}</h4><button type="button" className={button + ' shrink-0'} aria-label={'Close ' + title} onClick={onClose}><X size={18} /></button></header>{children}</dialog>;
}
