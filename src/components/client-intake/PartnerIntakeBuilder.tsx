import React from 'react';
import './PartnerIntakeBuilder.css';
import { ArrowDown, ArrowUp, LockKeyhole, Minus, Plus, Search, X, Eye, ShieldCheck, FileText } from 'lucide-react';
import { api, ApiError } from '../../services/api';
import type { Condition, FieldSelection, IntakeDiscovery, IntakeField, IntakeSelection } from '../../../shared/clientIntake/types';
import { canCollectField, needsPartnerReview } from '../../../shared/clientIntake/collectionPolicy';
import { initializeExclusionBuilder, planFieldAddition, planFieldRemoval, planRestoreAll } from '../../../shared/clientIntake/builderSelection';
import { flattenFields, validateSelection } from '../../../shared/clientIntake/selection';
import { publicIntakeFields, type IntakeAnswers } from '../../../shared/clientIntake/submission';
import { IntakeFormFields, type IntakeFormField } from './IntakeFormFields';

const button = 'min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-medium hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-sky-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:hover:bg-slate-800';
const errorMessage = (e: unknown) => e instanceof ApiError ? e.message : 'Unable to update the intake. Please try again.';
interface BuilderResponse { discovery: IntakeDiscovery; draft: { revision: number; selection: IntakeSelection & { builderMode?: string }; publishedDefinitionId: string | null; publishedDefinition?: { id: string; version: number; sourceHash: string; selection: IntakeSelection } | null } | null }

function includeCollectionDecision(tree: IntakeField[], selected: FieldSelection[]): FieldSelection[] {
  const reviewIds = new Set(flattenFields(tree).filter(needsPartnerReview).map(field => field.id));
  return selected.map(field => reviewIds.has(field.fieldId) ? { ...field, reviewAuthorized: true } : field);
}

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
  const [mobilePanel, setMobilePanel] = React.useState<'excluded' | 'selected'>('selected');
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [disabled, setDisabled] = React.useState(false);
  const [message, setMessage] = React.useState('');
  const [approved, setApproved] = React.useState(false);
  const [publishedView, setPublishedView] = React.useState(false);
  const editButton = React.useRef<HTMLButtonElement>(null);
  const [preview, setPreview] = React.useState(false);
  const [answers, setAnswers] = React.useState<IntakeAnswers>({});
  const pending = React.useRef(false);
  const generation = React.useRef(0);
  const selectedPanel = React.useRef<HTMLDivElement>(null);
  const excludedSettings = React.useRef(new Map<string, FieldSelection>());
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
      if (data.draft !== null && !Array.isArray(data.draft?.selection?.fields)) throw new Error('Invalid saved selection response.');
      const initial = includeCollectionDecision(data.discovery.fields, initializeExclusionBuilder(data.discovery.fields, data.draft === null ? null : data.draft.selection));
      const published = data.draft?.publishedDefinition;
      setPublishedView(!!published && published.id === data.draft?.publishedDefinitionId && data.draft.selection.builderMode === 'exclude-v1' && JSON.stringify(initial) === JSON.stringify(data.draft.selection.fields) && JSON.stringify(data.draft.selection.fields) === JSON.stringify(published.selection.fields) && data.draft.selection.sourceHash === published.sourceHash && published.sourceHash === data.discovery.sourceHash);
      excludedSettings.current.clear();
      setLoaded(data); setFields(initial); setSaved(JSON.stringify(data.draft?.selection.fields ?? initial)); setRevision(data.draft?.revision ?? 0);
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
  const edit = (next: FieldSelection[]) => { setFields(includeCollectionDecision(discovery!.fields, next)); setApproved(false); setAnswers({}); setMessage('Selection updated.'); };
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
    const apply = () => { edit(plan.next.map(s => excludedSettings.current.has(s.fieldId) && !fields.some(f => f.fieldId === s.fieldId) ? { ...s, required: excludedSettings.current.get(s.fieldId)!.required } : s)); setMessage('Restored ' + plan.added.length + ' field(s), including required containers and controlling inputs: ' + plan.added.map(context).join('; ')); };
    apply();
  };
  const restoreAll = () => {
    const plan = planRestoreAll(discovery!.fields, fields);
    if (plan.blocked.length) { setDialog({ title: 'Restore needs supported dependencies', description: 'Nothing was changed. These required controls are unavailable.', labels: plan.blocked }); return; }
    const apply = () => { edit(plan.next.map(s => excludedSettings.current.has(s.fieldId) && !fields.some(f => f.fieldId === s.fieldId) ? { ...s, required: excludedSettings.current.get(s.fieldId)!.required } : s)); setMessage('All eligible fields restored. Existing required settings and field order were preserved.'); };
    apply();
  };
  const remove = (id: string) => {
    const plan = planFieldRemoval(discovery!.fields, fields, id);
    const apply = () => { plan.removed.forEach(s => excludedSettings.current.set(s.fieldId, s)); edit(plan.next); setMessage('Removed ' + plan.removed.length + ' selected field(s), including dependencies.'); requestAnimationFrame(() => selectedPanel.current?.focus()); };
    if (plan.removed.length > 1) setDialog({ title: 'Remove dependent fields?', description: 'These fields move to Excluded together. A required child cannot be removed while keeping its containing group, and fields need their conditional controllers. Published forms stay unchanged until you publish.', labels: plan.removed.map(s => byId.get(s.fieldId)).filter((f): f is IntakeField => !!f).map(context), confirm: 'Remove selected fields', action: apply });
    else apply();
  };
  const move = (id: string, direction: number) => {
    const siblings = fields.filter(f => parents.get(f.fieldId) === parents.get(id) && byId.get(f.fieldId)?.section === byId.get(id)?.section); const position = siblings.findIndex(f => f.fieldId === id); const target = siblings[position + direction]; if (!target) return;
    const next = [...fields]; const a = next.findIndex(f => f.fieldId === id); const b = next.findIndex(f => f.fieldId === target.fieldId); [next[a], next[b]] = [next[b], next[a]]; edit(next);
    setMessage(`${byId.get(id)?.label} moved to position ${position + direction + 1} in its group.`);
  };
  const persist = async (publish: boolean) => {
    if (!discovery || pending.current || listingBusy || publishedView) return;
    pending.current = true; setBusy(true); setError(''); setMessage('');
    try {
      let currentRevision = revision;
      if (dirty || revision === 0 || stale || loaded?.draft?.selection.builderMode !== 'exclude-v1') {
        const response = await api.put(`/partner/client-intake/${encodeURIComponent(templateId)}/draft`, { expectedRevision: revision, sourceHash: discovery.sourceHash, fields, builderMode: 'exclude-v1' });
        currentRevision = response.data.draft.revision; setRevision(currentRevision); setSaved(JSON.stringify(fields));
        setLoaded(old => old ? { ...old, draft: response.data.draft } : old);
      }
      if (publish) {
        const response = await api.post(`/partner/client-intake/${encodeURIComponent(templateId)}/publish`, { expectedRevision: currentRevision, confirmPublicRelease: true });
        setRevision(response.data.revision); setLoaded(old => old?.draft ? { ...old, draft: { ...old.draft, revision: response.data.revision, publishedDefinitionId: response.data.definitionId, publishedDefinition: { id: response.data.definitionId, version: response.data.version, sourceHash: discovery.sourceHash, selection: selection! } } } : old);
        setPublishedView(true); setPreview(false);
        requestAnimationFrame(() => { editButton.current?.focus({ preventScroll: true }); editButton.current?.scrollIntoView({ block: 'nearest' }); });
        setApproved(false); setMessage(`Published intake version ${response.data.version}. Earlier submissions retain their original form.`);
      } else setMessage('Draft saved. The published client form has not changed.');
    } catch (e) { setError(errorMessage(e)); }
    finally { pending.current = false; setBusy(false); }
  };
  if (loading) return <section aria-busy="true" className="border-t border-slate-200 pt-5 text-sm dark:border-slate-700">Loading agreement fields…</section>;
  if (!loaded) return <section className="rounded-lg bg-slate-50 p-4 text-sm dark:bg-slate-950/50"><h3 className="font-semibold">Client intake builder</h3><p className="mt-2" role={disabled ? 'status' : 'alert'}>{disabled ? 'The intake builder is not enabled yet. Existing catalogue settings remain available.' : error}</p><button type="button" className={`${button} mt-3`} onClick={() => void load()}>Retry loading fields</button></section>;
  const sections = [...new Set(all.map(f => f.section || 'Agreement details'))];
  const eligible = all.filter(canCollectField), protectedFields = all.filter(f => !canCollectField(f));
  const selectedIds = new Set(fields.map(s => s.fieldId));
  const excluded = eligible.filter(f => !selectedIds.has(f.id));
  const matches = (f: IntakeField) => (sectionFilter === 'all' || (f.section || 'Agreement details') === sectionFilter)
    && (filter === 'all' || filter === 'standard' && !needsPartnerReview(f) || filter === 'review' && needsPartnerReview(f))
    && (context(f) + ' ' + f.section + ' ' + f.group + ' ' + f.sourceId).toLowerCase().includes(search.toLowerCase().trim());
  const matchesBranch = (f: IntakeField): boolean => matches(f) || f.children.some(c => selectedIds.has(c.id) && matchesBranch(c));
  const grouped = (items: IntakeField[]) => sections.map(section => ({ section, items: items.filter(f => (f.section || 'Agreement details') === section) })).filter(g => g.items.length);
  const rows = (items: IntakeField[], depth = 0): React.ReactNode => items.filter(f => fields.some(s => s.fieldId === f.id) && matchesBranch(f)).sort((a, b) => fields.findIndex(s => s.fieldId === a.id) - fields.findIndex(s => s.fieldId === b.id)).map(f => {
    const selected = fields.find(s => s.fieldId === f.id)!;
    const siblings = fields.filter(s => parents.get(s.fieldId) === parents.get(f.id) && byId.get(s.fieldId)?.section === f.section); const position = siblings.findIndex(s => s.fieldId === f.id);
    return <li key={f.id} data-selected-field-id={f.id} className={depth ? 'pfb-nested' : ''}>
      <div className="pfb-field">
        <div className="pfb-field-main"><p className="pfb-field-name">{f.label}</p><p className="pfb-field-context">{f.group || f.section} <span aria-hidden="true">·</span> {f.control === 'repeater' ? 'Multiple entries' : f.control === 'multiline' ? 'Long answer' : f.control}{f.condition ? ' · Conditional' : ''}</p>
          {needsPartnerReview(f) && <span className={'pfb-badge ' + (selected.reviewAuthorized ? 'pfb-badge-reviewed' : 'pfb-badge-review')}>Legal team verifies answers</span>}
        </div>
        <div className="pfb-field-tools"><label className="pfb-required"><input type="checkbox" checked={selected.required} disabled={publishedView || f.requiredPolicy !== 'configurable'} onChange={e => edit(fields.map(s => s.fieldId === f.id ? { ...s, required: e.target.checked } : s))} /><span>{f.condition ? 'Required when shown' : 'Required'}{f.requiredPolicy !== 'configurable' && <span className="sr-only"> (agreement rule)</span>}</span></label><div className="pfb-row-actions"><button type="button" className={button + ' pfb-icon-action'} aria-label={`Move ${f.label} up`} disabled={publishedView || position === 0} onClick={() => move(f.id, -1)}><ArrowUp size={14} /></button><button type="button" className={button + ' pfb-icon-action'} aria-label={`Move ${f.label} down`} disabled={publishedView || position === siblings.length - 1} onClick={() => move(f.id, 1)}><ArrowDown size={14} /></button><button type="button" className={button + ' pfb-icon-action pfb-remove'} aria-label={`Remove ${f.label}`} disabled={publishedView} onClick={() => remove(f.id)}><Minus size={16} /></button></div></div>
        <details className="pfb-field-details"><summary>Field details</summary><div className="pfb-detail-content">{f.helpText && <p>{f.helpText}</p>}{f.requiredPolicy !== 'configurable' && <p>Required setting is controlled by this agreement.</p>}{f.dependencies.length > 0 && <p>Depends on: {f.dependencies.map(id => byId.get(id)?.label ?? id).join(', ')}</p>}{f.condition && <p>Shown when: {conditionDescription(f.condition, f.mapping.statePath.includes('.*.') ? f.mapping.statePath.split('.*.')[0] + '.*.' : '')}.</p>}{f.options.length > 0 && <p>Choices: {f.options.map(o => o.label).join(', ')}.</p>}{Object.keys(f.constraints).length > 0 && <p>Limits: {Object.entries(f.constraints).map(([key, value]) => ({ maxLength: 'Maximum characters', min: 'Minimum value', max: 'Maximum value', integer: 'Whole numbers only', minItems: 'Minimum entries', maxItems: 'Maximum entries' }[key] ?? key) + ': ' + value).join(' · ')}.</p>}<p>Original input: <span className="break-all">{f.sourceId}</span></p></div></details>
      </div>
      {f.children.length > 0 && <details open className="pfb-children"><summary>Included inputs <span>({f.children.filter(c => fields.some(s => s.fieldId === c.id)).length})</span></summary><ol>{rows(f.children, depth + 1)}</ol></details>}
    </li>;
  });
  return <section className="pfb-workspace space-y-4 text-slate-900 dark:text-slate-100">
    <header className="pfb-heading"><div className="pfb-heading-copy"><p className="pfb-eyebrow"><FileText size={14} aria-hidden="true" /> Client requirements · {templateName}</p><h3 className="pfb-title">Build the client intake</h3><p className="pfb-description">Keep what clients should complete. Remove the rest.</p></div><div className="pfb-version"><span className={'pfb-save-state ' + (dirty ? 'pfb-save-state-dirty' : '')}>{publishedView ? 'Published · Client form saved' : dirty ? 'Unsaved changes' : revision === 0 ? 'New configuration · Not saved' : loaded.draft?.selection.builderMode !== 'exclude-v1' ? 'Review all included fields' : 'Draft up to date'}</span><span>Version {discovery?.templateVersion} · {loaded.draft?.publishedDefinitionId ? 'Published form available' : 'Not published'}</span></div></header>
    {loaded.draft && loaded.draft.selection.builderMode !== 'exclude-v1' && <p role="note" className="pfb-note">This older configuration now includes all eligible inputs for your review. Remove unwanted fields before saving. The published client form stays unchanged until Save & Publish.</p>}
    {stale && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">The agreement source changed. Review this selection before saving or publishing.</p>}
    {error && <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900 dark:bg-rose-950 dark:text-rose-100">{error} <button type="button" className="min-h-11 px-2 underline" disabled={busy} onClick={() => { if (!dirty || window.confirm('Discard unsaved field changes and reload the latest draft?')) void load(); }}>Reload latest draft</button></div>}
    <p role="status" aria-live="polite" className="text-sm text-sky-800 dark:text-sky-200">{message}</p>
    {publishedView && <div role="note" className="pfb-note"><strong>Client intake published · Version {loaded.draft?.publishedDefinition?.version}</strong><p>Your selected fields are saved. Choose Edit fields to make changes, then publish a new version.</p></div>}
    <fieldset disabled={busy || listingBusy} className="pfb-config min-w-0 space-y-4"><legend className="sr-only">Intake field configuration</legend>
    <div className="pfb-overview" aria-label="Field inventory"><div className="flex flex-wrap gap-2 text-xs"><span className="pfb-stat pfb-stat-selected">{fields.length} selected</span><span className="pfb-stat">{excluded.length} excluded</span><span className="pfb-stat"><LockKeyhole size={12} aria-hidden="true" />{protectedFields.length} protected controls</span></div><button type="button" className={button + ' pfb-restore-all'} disabled={publishedView || !excluded.length} onClick={restoreAll}>Restore all eligible fields</button></div>
    <div className="pfb-toolbar"><label className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 sm:col-span-2 xl:col-span-1 dark:border-slate-600"><Search size={16} aria-hidden="true" /><input aria-label="Search agreement fields" placeholder="Find a field or group…" value={search} onChange={e => setSearch(e.target.value)} className="min-h-11 w-full min-w-0 bg-transparent text-sm focus-visible:outline-2 focus-visible:outline-sky-700" /></label><label className="text-xs">Section<select aria-label="Filter agreement section" value={sectionFilter} onChange={e => setSectionFilter(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm dark:border-slate-600 dark:bg-slate-900"><option value="all">All sections</option>{sections.map(section => <option key={section} value={section}>{section}</option>)}</select></label><label className="text-xs">Collection policy<select aria-label="Filter collection policy" value={filter} onChange={e => setFilter(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm dark:border-slate-600 dark:bg-slate-900"><option value="all">All eligible inputs</option><option value="standard">Standard inputs</option><option value="review">Legal review required</option></select></label></div>
    <nav aria-label="Intake field lists" className="pfb-mobile-tabs flex gap-2 lg:hidden">{(['selected', 'excluded'] as const).map(panel => <button type="button" key={panel} aria-current={mobilePanel === panel ? 'page' : undefined} onClick={() => setMobilePanel(panel)} className="pfb-tab">{panel === 'selected' ? 'Selected (' + fields.length + ')' : 'Excluded (' + excluded.length + ')'}</button>)}</nav>
    <div className="pfb-panels">
      <div ref={selectedPanel} tabIndex={-1} aria-label="Selected agreement fields" className={(mobilePanel === 'selected' ? 'block' : 'hidden') + ' pfb-panel pfb-panel-selected min-w-0 lg:block'}><div className="pfb-panel-heading"><h4 className="font-semibold">Selected fields <span className="text-sm font-normal text-slate-500 dark:text-slate-400">({fields.length})</span></h4><p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">Clients will complete these fields. Use − to exclude.</p></div><div className="pfb-panel-body">
      {!fields.length ? <p className="rounded-lg border border-dashed border-slate-300 p-5 text-sm text-slate-600 dark:text-slate-300">No fields selected. Restore inputs from Excluded or restore all eligible fields.</p> : <>{grouped(discovery!.fields.filter(f => selectedIds.has(f.id) && matchesBranch(f))).map(({ section, items }) => <details key={section} open className="pfb-section"><summary>{section}</summary><ol className="pfb-field-list">{rows(items)}</ol></details>)}{!all.some(f => selectedIds.has(f.id) && matches(f)) && <p className="text-sm text-slate-600 dark:text-slate-300">No selected fields match your filters.</p>}{fields.filter(f => !byId.has(f.fieldId)).map(f => <div key={f.fieldId} className="text-sm text-rose-700 dark:text-rose-300">Field no longer available<button type="button" className={button + ' ml-2'} disabled={publishedView} onClick={() => remove(f.fieldId)}>Remove unavailable field</button></div>)}</>}
      </div></div>
      <div aria-label="Excluded agreement fields" className={(mobilePanel === 'excluded' ? 'block' : 'hidden') + ' pfb-panel pfb-panel-excluded min-w-0 lg:block'}><div className="pfb-panel-heading"><h4 className="font-semibold">Excluded fields <span className="text-sm font-normal text-slate-500 dark:text-slate-400">({excluded.length})</span></h4><p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">Hidden from the next client form. Use + to restore.</p></div><div className="pfb-panel-body">
      {!excluded.length ? <div className="rounded-lg border border-dashed border-slate-300 p-5 text-sm text-slate-600 dark:text-slate-300"><p className="font-medium text-slate-900 dark:text-slate-100">Everything eligible is included</p><p className="mt-2">Remove a selected field to move it here. Internal controls stay protected.</p></div> : !excluded.some(matches) ? <p className="text-sm text-slate-600 dark:text-slate-300">No excluded fields match your filters.</p> : grouped(excluded.filter(matches)).map(({ section, items }) => <details key={section} open className="pfb-section"><summary>{section} · {items.length}</summary><ul className="space-y-2">{items.map(f => <li key={f.id} data-excluded-field-id={f.id} className="pfb-excluded-row"><div className="min-w-0"><p className="text-sm font-medium">{f.label}</p><p className="mt-1 break-words text-xs text-slate-600 dark:text-slate-300">{context(f)} · {f.control}{f.condition ? ' · Conditional' : ''}</p>{needsPartnerReview(f) && <p className="mt-1 text-xs text-amber-800 dark:text-amber-200">Legal team verifies answers</p>}</div><button type="button" className={button + ' shrink-0'} aria-label={'Restore ' + f.label} disabled={publishedView} onClick={() => add(f)}><Plus size={16} /></button></li>)}</ul></details>)}
      </div></div>
    </div>
    {protectedFields.length > 0 && <details className="pfb-protected"><summary><ShieldCheck size={16} aria-hidden="true" />Protected agreement controls ({protectedFields.length})</summary><p className="mb-3 text-xs text-slate-600 dark:text-slate-300">These controls are managed internally and are never included or restored to a client form.</p><ul className="grid gap-2 sm:grid-cols-2">{protectedFields.map(f => <li key={f.id} data-protected-field-id={f.id} className="flex min-w-0 items-center justify-between gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><span className="min-w-0 break-words text-sm">{context(f)}</span><button type="button" className={button + ' shrink-0'} aria-label={'Why unavailable: ' + f.label} onClick={() => setDialog({ title: 'Protected agreement control', description: f.lockedReason || 'This control is managed internally and cannot be published to clients.', labels: [context(f), 'Original field: ' + f.sourceId] })}><LockKeyhole size={16} /></button></li>)}</ul></details>}
    {(issues.some(i => i.code !== 'REVIEW_AUTHORIZATION_REQUIRED') || projectionError) && <div className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"><h4 className="font-semibold">Before publishing</h4><ul className="mt-2 list-disc space-y-1 pl-5">{issues.filter(i => i.code !== 'REVIEW_AUTHORIZATION_REQUIRED').map((i, n) => <li key={n}>{i.fieldId && byId.get(i.fieldId)?.label ? `${byId.get(i.fieldId)!.label}: ` : ''}{i.message}</li>)}{projectionError && <li>{projectionError}</li>}</ul></div>}

    {!listingPublished && <p className="text-sm text-amber-800 dark:text-amber-200">Approve and publish the document listing above before publishing its intake.</p>}
    {!publishedView && <label className="pfb-approval"><input type="checkbox" checked={approved} onChange={e => setApproved(e.target.checked)} /><span>I reviewed these fields and approve this form for clients.</span></label>}
    </fieldset>{publishedView ? <footer className="pfb-footer"><div className="pfb-footer-copy"><p>Published successfully</p><span>Earlier client submissions keep their original form.</span></div><div className="pfb-footer-actions"><button type="button" className={button + ' pfb-preview'} onClick={() => setPreview(true)}><Eye size={16} aria-hidden="true" />View published form</button><button type="button" className={button} disabled>Published</button><button type="button" ref={editButton} className="pfb-publish" disabled={busy || listingBusy} onClick={() => { setPublishedView(false); setApproved(false); setMessage('Editing intake fields. The published client form stays unchanged until you publish again.'); requestAnimationFrame(() => selectedPanel.current?.focus()); }}>Edit fields</button></div></footer> : <footer className="pfb-footer"><div className="pfb-footer-copy"><p>{issues.length || projectionError ? 'Next: review the highlighted fields' : !approved ? 'Next: preview and approve your form' : 'Your form is ready to publish'}</p><span>Drafts keep the published client form unchanged.</span></div><div className="pfb-footer-actions"><button type="button" className={button + ' pfb-preview'} disabled={busy || listingBusy || issues.length > 0 || !!projectionError} onClick={() => setPreview(v => !v)}><Eye size={16} aria-hidden="true" />{preview ? 'Hide client form preview' : 'Preview client form'}</button><button type="button" className={button} disabled={busy || listingBusy || !dirty && revision > 0 && !stale && loaded.draft?.selection.builderMode === 'exclude-v1'} onClick={() => void persist(false)}>{busy ? 'Saving…' : 'Save draft'}</button><button type="button" disabled={busy || listingBusy || !approved || !listingPublished || !!issues.length || !!projectionError} onClick={() => void persist(true)} className="pfb-publish">{busy ? 'Saving…' : 'Save & Publish'}</button></div></footer>}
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
