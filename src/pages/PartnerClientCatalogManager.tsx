import React from 'react';
import { ApiError, api } from '../services/api';
import { PageLoading } from '../components/common/PageLoading';
import { PartnerIntakeBuilder } from '../components/client-intake/PartnerIntakeBuilder';

type CatalogTemplate = {
  id: string;
  name: string;
  visibility: 'HIDDEN' | 'PUBLIC';
  title: string;
  description: string;
  category: string;
};

const inputClass = 'mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-700 dark:border-slate-700 dark:bg-slate-950';

export const PartnerClientCatalogManager: React.FC = () => {
  const [panel, setPanel] = React.useState<'listing' | 'intake'>('listing');
  const [templates, setTemplates] = React.useState<CatalogTemplate[]>([]);
  const [selectedId, setSelectedId] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [category, setCategory] = React.useState('');
  const [confirmPublish, setConfirmPublish] = React.useState(false);
  const [confirmRemove, setConfirmRemove] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [loadError, setLoadError] = React.useState('');
  const [message, setMessage] = React.useState('');
  const savingRef = React.useRef(false);
  const [intakeDirty, setIntakeDirty] = React.useState(false);
  const [intakeBusy, setIntakeBusy] = React.useState(false);
  const listingDirty = Boolean(selectedId && templates.find(item => item.id === selectedId)?.visibility === 'HIDDEN' && (() => {
    const item = templates.find(t => t.id === selectedId)!;
    return title !== (item.title || item.name) || description !== (item.description || '') || category !== (item.category || 'General');
  })());
  const unsaved = intakeDirty || listingDirty;
  React.useEffect(() => {
    if (!unsaved && !intakeBusy) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    const guard = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const link = target?.closest('a[href], nav[aria-label="Primary navigation"] button');
      if (!link || event.defaultPrevented || link.getAttribute('href')?.startsWith('#')) return;
      if (intakeBusy || !window.confirm('Leave this page and discard unsaved catalogue or intake changes?')) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener('beforeunload', warn); document.addEventListener('click', guard, true);
    return () => { window.removeEventListener('beforeunload', warn); document.removeEventListener('click', guard, true); };
  }, [unsaved, intakeBusy]);

  const load = React.useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setLoadError('');
    try {
      const response = await api.get('/partner/client-catalog');
      const entries: CatalogTemplate[] = response.data.templates || [];
      setTemplates(entries);
      setSelectedId(current => entries.some(item => item.id === current) ? current : entries[0]?.id || '');
    } catch (error) {
      setLoadError(error instanceof ApiError ? error.message : 'Could not reach the Client document catalogue. Try again.');
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  React.useEffect(() => { void load(); }, [load]);
  const selected = templates.find(item => item.id === selectedId);

  React.useEffect(() => {
    if (!selected) return;
    setTitle(selected.title || selected.name);
    setDescription(selected.description || '');
    setCategory(selected.category || 'General');
    setConfirmPublish(false);
    setConfirmRemove(false);
  }, [selected]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || savingRef.current || intakeBusy) return;
    if (intakeDirty && selected.visibility === 'PUBLIC' && !window.confirm('Remove the public listing while keeping your unsaved intake changes on this page?')) return;
    if (selected.visibility === 'PUBLIC' && !confirmRemove) {
      setConfirmRemove(true);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setMessage('');
    setLoadError('');
    const visibility = selected.visibility === 'PUBLIC' ? 'HIDDEN' : 'PUBLIC';
    try {
      // Only public listing metadata is edited here. Existing intake snapshots
      // remain unchanged because this page does not manage the intake schema.
      await api.patch(`/partner/client-catalog/${selected.id}`, {
        visibility,
        title: title.trim(),
        description: description.trim(),
        category: category.trim(),
        confirmPublicRelease: visibility === 'PUBLIC' && confirmPublish
      });
      setMessage(visibility === 'PUBLIC' ? 'Document published on the Client services page.' : 'Document removed from the Client services page. Existing requests are unchanged.');
      setConfirmRemove(false);
      await load(false);
    } catch (error) {
      setLoadError(error instanceof ApiError ? error.message : 'The catalogue could not be updated. Check the details and try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (loading) return <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" aria-busy="true"><PageLoading message="Loading supported documents…" /></section>;

  return <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
    <div><h2 className="font-semibold text-slate-950 dark:text-white">Client document catalogue</h2><p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">Publish supported documents for Clients to request. The public listing shows only the document name, category, and description. Requests include the Client’s contact details; private template content stays internal.</p></div>
    {message && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">{message}</p>}
    {loadError && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-100">{loadError}<button type="button" onClick={() => void load()} className="ml-3 font-semibold underline">Try again</button></div>}
    {templates.length > 0 && <div className="grid items-end gap-4 border-b border-slate-200 pb-4 lg:grid-cols-[minmax(0,1fr)_auto] dark:border-slate-700">
      <label htmlFor="client-catalog-template" className="block text-sm font-medium text-slate-800 dark:text-slate-100">Supported document<select disabled={saving || intakeBusy} id="client-catalog-template" value={selectedId} onChange={event => { if (unsaved && !window.confirm('Discard unsaved changes and switch agreements?')) return; setSelectedId(event.target.value); setMessage(''); setLoadError(''); }} className={inputClass}>{templates.map(item => <option key={item.id} value={item.id}>{item.name} · {item.visibility === 'PUBLIC' ? 'Published' : 'Not published'}</option>)}</select></label>
      <nav aria-label="Agreement configuration" className="flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">{([{ id: 'listing', label: 'Listing details' }, { id: 'intake', label: 'Client intake fields' }] as const).map(item => <button key={item.id} type="button" aria-label={item.label} aria-current={panel === item.id ? 'page' : undefined} onClick={() => setPanel(item.id)} className={`min-h-11 flex-1 rounded-md px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-sky-700 ${panel === item.id ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-700 dark:text-white' : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'}`}>{item.label}{item.id === 'intake' && intakeDirty && <span className="ml-1 text-xs" aria-label="Unsaved changes">•</span>}</button>)}</nav>
    </div>}
    {!loadError && templates.length === 0 ? <p className="rounded-lg border border-dashed border-slate-300 p-5 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">No active documents are available to publish. Activate a supported template first.</p> : templates.length > 0 && <form hidden={panel !== 'listing'} aria-busy={saving} onSubmit={event => void save(event)} className="space-y-4">

      {selected && <>
        {selected.visibility === 'PUBLIC' && <p className="text-sm text-slate-600 dark:text-slate-300">Published details are read-only. To revise them, remove the listing, edit the details, then approve and publish it again. Existing requests are unaffected.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label htmlFor="client-catalog-title" className="text-sm font-medium text-slate-800 dark:text-slate-100">Client-facing document name<input readOnly={selected.visibility === 'PUBLIC'} disabled={saving} id="client-catalog-title" required minLength={3} maxLength={120} value={title} onChange={event => setTitle(event.target.value)} className={inputClass} /></label>
          <label htmlFor="client-catalog-category" className="text-sm font-medium text-slate-800 dark:text-slate-100">Category<input readOnly={selected.visibility === 'PUBLIC'} disabled={saving} id="client-catalog-category" required minLength={2} maxLength={80} value={category} onChange={event => setCategory(event.target.value)} className={inputClass} /></label>
          <label htmlFor="client-catalog-description" className="text-sm font-medium text-slate-800 dark:text-slate-100 sm:col-span-2">Short public description<textarea readOnly={selected.visibility === 'PUBLIC'} disabled={saving} id="client-catalog-description" required minLength={10} maxLength={1000} value={description} onChange={event => setDescription(event.target.value)} className={`${inputClass} min-h-24 py-3`} /><span className="mt-1 block text-xs font-normal text-slate-500">Describe the service in plain language. Do not include confidential or case-specific details.</span></label>
        </div>
        {selected.visibility === 'HIDDEN' ? <label className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-700 dark:bg-slate-950/60 dark:text-slate-200"><input disabled={saving} type="checkbox" checked={confirmPublish} onChange={event => setConfirmPublish(event.target.checked)} className="mt-1" /><span>I reviewed and approve this name and description for public display.</span></label> : confirmRemove && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100"><p className="font-semibold">Remove this document from the public catalogue?</p><p className="mt-1">Clients will no longer be able to start new requests for it. Existing requests and matters will remain unchanged.</p></div>}
        <div className="flex flex-wrap gap-2"><button type="submit" disabled={saving || (selected.visibility === 'HIDDEN' && !confirmPublish)} className={`min-h-11 rounded-lg px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${selected.visibility === 'PUBLIC' ? 'bg-rose-800 hover:bg-rose-900' : 'bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white'}`}>{saving ? 'Saving…' : selected.visibility === 'PUBLIC' ? confirmRemove ? 'Confirm removal' : 'Remove from Client catalogue' : 'Approve and publish document'}</button>{confirmRemove && <button disabled={saving} type="button" onClick={() => setConfirmRemove(false)} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">Keep published</button>}</div>
      </>}
    </form>}
    {selected && <div hidden={panel !== 'intake'}><PartnerIntakeBuilder key={selected.id} templateId={selected.id} templateName={selected.name} listingPublished={selected.visibility === 'PUBLIC'} listingBusy={saving} onDirtyChange={setIntakeDirty} onBusyChange={setIntakeBusy} /></div>}
  </section>;
};
