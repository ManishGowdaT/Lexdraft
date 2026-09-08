import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, FileText, Loader2, MousePointer2, X, Plus, Trash2, Undo2, ChevronUp, ChevronDown, Pencil } from 'lucide-react';
import {
  mergeSelectionRects,
  PdfSelectionLine,
  PdfTextSelection,
  screenRectToPdfSelection,
  validatePdfTextSelection,
} from '../../../shared/pdfManualSelection';

type PageState = { page: number; width: number; height: number; pdfWidth: number; pdfHeight: number; viewport: any; textItems: any[]; pageProxy: any };
type ManualFieldType = 'text' | 'date' | 'number' | 'currency' | 'address' | 'multiline' | 'select';
type ManualField = { id: string; key: string; label: string; type: ManualFieldType; section: string; actor: string; required: boolean; description: string; validation: string; options: string[]; occurrences: PdfTextSelection[] };
type FieldDraft = Omit<ManualField, 'id' | 'occurrences'>;

interface ManualPdfTemplateCreatorProps {
  onCancel: () => void;
  onSelectionCreated?: (selection: PdfTextSelection) => void;
}

const PDF_MAX_BYTES = 25 * 1024 * 1024;

export const ManualPdfTemplateCreator: React.FC<ManualPdfTemplateCreatorProps> = ({ onCancel, onSelectionCreated }) => {
  const [sourceName, setSourceName] = useState('');
  const [pages, setPages] = useState<PageState[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState<PdfTextSelection | null>(null);
  const [popupPosition, setPopupPosition] = useState<{ left: number; top: number } | null>(null);
  const [notice, setNotice] = useState('');
  const [fields, setFields] = useState<ManualField[]>([]);
  const [history, setHistory] = useState<ManualField[][]>([]);
  const [definitionSelection, setDefinitionSelection] = useState<PdfTextSelection | null>(null);
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [draft, setDraft] = useState<FieldDraft>({ key: '', label: '', type: 'text', section: 'General', actor: 'unknown', required: false, description: '', validation: '', options: [] });
  const documentRef = useRef<any>(null);
  const taskRef = useRef<any>(null);
  const bytesRef = useRef<Uint8Array | null>(null);
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const clearSelection = useCallback(() => {
    window.getSelection()?.removeAllRanges();
    setPending(null);
    setPopupPosition(null);
    setNotice('');
  }, []);

  useEffect(() => () => {
    taskRef.current?.destroy?.();
    documentRef.current?.destroy?.();
    bytesRef.current = null;
  }, []);

  const loadPdf = async (file: File) => {
    setError(''); setNotice(''); clearSelection();
    if (file.size > PDF_MAX_BYTES) { setError('PDF exceeds the 25MB limit.'); return; }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const signature = new TextDecoder().decode(bytes.subarray(0, 5));
    if (signature !== '%PDF-') { setError('The selected file is not a valid PDF.'); return; }
    setLoading(true);
    try {
      const pdfjs: any = await import('pdfjs-dist/legacy/build/pdf.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
      taskRef.current?.destroy?.(); documentRef.current?.destroy?.();
      bytesRef.current = bytes;
      const task = pdfjs.getDocument({ data: bytes });
      taskRef.current = task;
      const loaded = await task.promise;
      documentRef.current = loaded;
      const next: PageState[] = [];
      for (let page = 1; page <= loaded.numPages; page += 1) {
        const pageRef = await loaded.getPage(page);
        const viewport = pageRef.getViewport({ scale: 1.35, rotation: pageRef.rotate, dontFlip: false });
        const textContent = await pageRef.getTextContent();
        next.push({ page, width: viewport.width, height: viewport.height, pdfWidth: pageRef.view[2] - pageRef.view[0], pdfHeight: pageRef.view[3] - pageRef.view[1], viewport, textItems: textContent.items, pageProxy: pageRef });
      }
      setSourceName(file.name); setPages(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load the PDF.');
      bytesRef.current = null;
    } finally { setLoading(false); }
  };

  const captureSelection = (pageState: PageState) => {
    const selection = window.getSelection();
    const pageNode = pageRefs.current[pageState.page];
    if (!selection || !pageNode || selection.isCollapsed || !selection.toString().trim()) return;
    const anchor = selection.anchorNode instanceof Element ? selection.anchorNode : selection.anchorNode?.parentElement;
    const focus = selection.focusNode instanceof Element ? selection.focusNode : selection.focusNode?.parentElement;
    if (!anchor || !focus || !pageNode.contains(anchor) || !pageNode.contains(focus)) return;
    const pageBounds = pageNode.getBoundingClientRect();
    const domRects = Array.from(selection.getRangeAt(0).getClientRects()).map((rect) => ({ left: rect.left - pageBounds.left, top: rect.top - pageBounds.top, right: rect.right - pageBounds.left, bottom: rect.bottom - pageBounds.top }));
    const merged = mergeSelectionRects(domRects);
    if (!merged) { setNotice('Select text with usable PDF geometry.'); return; }
    const spanIds = Array.from(pageNode.querySelectorAll<HTMLElement>('[data-pdf-span-id]')).filter((span) => {
      try { return selection.getRangeAt(0).intersectsNode(span); } catch { return false; }
    }).map((span) => span.dataset.pdfSpanId || '').filter(Boolean);
    const lines: PdfSelectionLine[] = domRects.map((rect, index) => ({ x: rect.left, y: rect.top, width: rect.right - rect.left, height: rect.bottom - rect.top, text: index === 0 ? selection.toString() : '', spanId: spanIds[index] || spanIds[0] || '' }));
    const next = screenRectToPdfSelection(merged, pageState.viewport, pageState.page, pageState.pdfWidth, pageState.pdfHeight, selection.toString(), spanIds, lines);
    const validationError = validatePdfTextSelection(next);
    if (validationError) { setNotice(validationError); return; }
    setPending(next); setPopupPosition({ left: Math.max(12, pageBounds.left + merged.left), top: pageBounds.top + merged.bottom + 8 }); setNotice('');
  };

  const createField = () => {
    if (!pending) return;
    const label = pending.selectedText.trim().replace(/\s+/g, ' ').slice(0, 80);
    setDefinitionSelection(pending);
    setEditingFieldId(null);
    setDraft({ key: safeKey(label), label, type: 'text', section: 'General', actor: 'unknown', required: false, description: '', validation: '', options: [] });
    setPending(null); setPopupPosition(null); window.getSelection()?.removeAllRanges();
  };

  const safeKey = (label: string) => {
    const base = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'field';
    let key = base; let suffix = 2;
    while (fields.some((field) => field.key === key)) key = `${base}_${suffix++}`;
    return key;
  };

  const saveDefinition = () => {
    if (!definitionSelection || !draft.key.trim() || !draft.label.trim()) return;
    const key = draft.key.trim().replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
    if (!key) return;
    const duplicate = fields.some((field) => field.key === key && field.id !== editingFieldId);
    if (duplicate) { setNotice(`Field key "${key}" already exists. Choose a unique key.`); return; }
    setHistory((previous) => [...previous.slice(-19), fields]);
    if (editingFieldId) {
      setFields((previous) => previous.map((field) => field.id === editingFieldId ? { ...field, ...draft, key, label: draft.label.trim(), options: draft.options.filter(Boolean) } : field));
    } else {
      const existing = fields.find((field) => field.key === key);
      if (existing) { setNotice('Choose an existing field explicitly to attach an occurrence.'); return; }
      setFields((previous) => [...previous, { ...draft, key, label: draft.label.trim(), options: draft.options.filter(Boolean), id: `manual-field-${Date.now()}`, occurrences: [definitionSelection] }]);
      onSelectionCreated?.(definitionSelection);
    }
    setDefinitionSelection(null); setEditingFieldId(null); setNotice('Field definition saved in this manual template session.');
  };

  const attachToField = (fieldId: string) => {
    if (!definitionSelection) return;
    setHistory((previous) => [...previous.slice(-19), fields]);
    setFields((previous) => previous.map((field) => field.id === fieldId ? { ...field, occurrences: [...field.occurrences, definitionSelection] } : field));
    setDefinitionSelection(null); setNotice('Occurrence added to the existing field.'); window.getSelection()?.removeAllRanges();
  };

  const editField = (field: ManualField) => { setEditingFieldId(field.id); setDefinitionSelection(field.occurrences[0]); setDraft({ key: field.key, label: field.label, type: field.type, section: field.section, actor: field.actor, required: field.required, description: field.description, validation: field.validation, options: field.options }); };
  const deleteField = (fieldId: string) => { setHistory((previous) => [...previous.slice(-19), fields]); setFields((previous) => previous.filter((field) => field.id !== fieldId)); };
  const moveField = (index: number, delta: number) => { const next = index + delta; if (next < 0 || next >= fields.length) return; setHistory((previous) => [...previous.slice(-19), fields]); const copy = [...fields]; [copy[index], copy[next]] = [copy[next], copy[index]]; setFields(copy); };
  const undo = () => { const previous = history.at(-1); if (!previous) return; setFields(previous); setHistory((items) => items.slice(0, -1)); };

  return <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
    <div className="w-full max-w-6xl h-[min(92vh,900px)] bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
      <div className="px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
        <div className="min-w-0"><div className="text-[10px] uppercase tracking-wider text-blue-600 font-bold">Manual PDF template</div><h2 className="text-base font-semibold truncate text-ink-black dark:text-white">Select source text to create a field</h2><p className="text-[11px] text-slate-500 truncate">{sourceName || 'Upload a text-based PDF. Field definition is the next phase.'}</p></div>
        <button onClick={onCancel} className="btn-ghost text-xs flex items-center gap-1 shrink-0"><ArrowLeft className="w-3.5 h-3.5" /> Back</button>
      </div>
      <div className="px-4 sm:px-6 py-3 flex items-center gap-3 border-b border-slate-100 dark:border-slate-900">
        <label className="btn-filled text-xs cursor-pointer inline-flex items-center gap-2"><FileText className="w-3.5 h-3.5" />{sourceName ? 'Replace PDF' : 'Upload PDF'}<input type="file" accept="application/pdf,.pdf" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void loadPdf(file); event.currentTarget.value = ''; }} /></label>
        <span className="text-[11px] text-slate-500">Fields are defined locally in this session. Persistence is intentionally deferred to Phase 5.</span>
      </div>
      {(error || notice) && <div className={`mx-4 sm:mx-6 mt-3 px-3 py-2 rounded-lg text-xs ${error ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300' : 'bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300'}`}>{error || notice}</div>}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden bg-slate-100 dark:bg-slate-900">
        <aside className="lg:w-72 shrink-0 overflow-auto border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4">
          <div className="flex items-center justify-between mb-3"><div><div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Fields</div><div className="text-xs text-slate-500">{fields.length} defined</div></div><button type="button" onClick={undo} disabled={!history.length} className="btn-ghost text-[11px] disabled:opacity-40" title="Undo last field change"><Undo2 className="w-3.5 h-3.5" /></button></div>
          {fields.length === 0 ? <p className="text-xs text-slate-500 leading-relaxed">Select text on the document and choose Create Field.</p> : <div className="space-y-2">{fields.map((field, index) => <div key={field.id} className="border border-slate-200 dark:border-slate-800 rounded-lg p-2.5"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><div className="text-xs font-semibold truncate text-ink-black dark:text-white">{field.label}</div><div className="text-[10px] text-slate-500 font-mono truncate">{field.key} · {field.type}</div></div><span className="text-[10px] text-slate-400">{field.occurrences.length}×</span></div><div className="flex items-center justify-between mt-2"><button type="button" onClick={() => editField(field)} className="text-[10px] text-blue-600 flex items-center gap-1"><Pencil className="w-3 h-3" /> Edit</button><div className="flex items-center gap-1"><button type="button" onClick={() => moveField(index, -1)} disabled={index === 0} aria-label="Move field up" className="p-1 disabled:opacity-30"><ChevronUp className="w-3 h-3" /></button><button type="button" onClick={() => moveField(index, 1)} disabled={index === fields.length - 1} aria-label="Move field down" className="p-1 disabled:opacity-30"><ChevronDown className="w-3 h-3" /></button><button type="button" onClick={() => deleteField(field.id)} aria-label={`Delete ${field.label}`} className="p-1 text-rose-600"><Trash2 className="w-3 h-3" /></button></div></div></div>)}</div>}
        </aside>
        <div className="flex-1 overflow-auto p-4 sm:p-6">
        {!pages.length && !loading && <div className="h-full min-h-64 flex flex-col items-center justify-center text-center text-slate-500"><FileText className="w-10 h-10 mb-3 opacity-50" /><p className="text-sm font-medium">Upload a PDF to begin</p><p className="text-xs mt-1">The selectable PDF.js text layer will preserve page geometry.</p></div>}
        {loading && <div className="h-full flex items-center justify-center gap-2 text-sm text-slate-500"><Loader2 className="w-4 h-4 animate-spin" /> Loading PDF…</div>}
          <div className="space-y-6 max-w-4xl mx-auto">{pages.map((pageState) => <ManualPdfPage key={pageState.page} pageState={pageState} pageRef={(node) => { pageRefs.current[pageState.page] = node; }} onSelection={() => captureSelection(pageState)} />)}</div>
        </div>
      </div>
      {pending && popupPosition && <div className="fixed z-[60] flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950 text-white shadow-xl text-xs" style={{ left: popupPosition.left, top: popupPosition.top }}><MousePointer2 className="w-3.5 h-3.5 text-blue-300" /><span>Text selected</span><button onClick={createField} className="ml-2 px-2.5 py-1 rounded-md bg-blue-500 hover:bg-blue-400 flex items-center gap-1"><Check className="w-3 h-3" /> Create Field</button><button onClick={clearSelection} className="p-1 rounded hover:bg-white/10" aria-label="Cancel selection"><X className="w-3.5 h-3.5" /></button></div>}
      {definitionSelection && <FieldDefinitionDialog draft={draft} setDraft={setDraft} existingFields={fields} editingFieldId={editingFieldId} onSave={saveDefinition} onAttach={attachToField} onCancel={() => { setDefinitionSelection(null); setEditingFieldId(null); }} />}
    </div>
  </div>;
};

const FieldDefinitionDialog: React.FC<{ draft: FieldDraft; setDraft: React.Dispatch<React.SetStateAction<FieldDraft>>; existingFields: ManualField[]; editingFieldId: string | null; onSave: () => void; onAttach: (fieldId: string) => void; onCancel: () => void }> = ({ draft, setDraft, existingFields, editingFieldId, onSave, onAttach, onCancel }) => {
  const update = <K extends keyof FieldDraft>(key: K, value: FieldDraft[K]) => setDraft((previous) => ({ ...previous, [key]: value }));
  return <div className="fixed inset-0 z-[70] bg-slate-950/50 flex items-center justify-center p-4"><div className="w-full max-w-lg max-h-[90vh] overflow-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5"><div className="flex items-center justify-between mb-4"><div><div className="text-[10px] uppercase tracking-wider text-blue-600 font-bold">Field definition</div><h3 className="text-base font-semibold text-ink-black dark:text-white">{editingFieldId ? 'Edit field' : 'Create field'}</h3></div><button type="button" onClick={onCancel} aria-label="Cancel field definition"><X className="w-4 h-4" /></button></div><div className="grid gap-3"><label className="text-xs font-medium">Label<input value={draft.label} onChange={(event) => update('label', event.target.value)} className="input-composer mt-1 w-full text-sm" autoFocus /></label><label className="text-xs font-medium">Field key<input value={draft.key} onChange={(event) => update('key', event.target.value)} className="input-composer mt-1 w-full text-sm font-mono" /></label><div className="grid grid-cols-2 gap-3"><label className="text-xs font-medium">Type<select value={draft.type} onChange={(event) => update('type', event.target.value as ManualFieldType)} className="input-composer mt-1 w-full text-sm">{['text', 'date', 'number', 'currency', 'address', 'multiline', 'select'].map((type) => <option key={type} value={type}>{type}</option>)}</select></label><label className="text-xs font-medium">Section<input value={draft.section} onChange={(event) => update('section', event.target.value)} className="input-composer mt-1 w-full text-sm" /></label></div><label className="text-xs font-medium">Actor<input value={draft.actor} onChange={(event) => update('actor', event.target.value)} className="input-composer mt-1 w-full text-sm" /></label><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={draft.required} onChange={(event) => update('required', event.target.checked)} /> Required field</label><label className="text-xs font-medium">Description<textarea value={draft.description} onChange={(event) => update('description', event.target.value)} className="input-composer mt-1 w-full text-sm min-h-16" /></label><label className="text-xs font-medium">Validation<textarea value={draft.validation} onChange={(event) => update('validation', event.target.value)} placeholder="Optional validation rule" className="input-composer mt-1 w-full text-sm min-h-16" /></label>{draft.type === 'select' && <label className="text-xs font-medium">Select options<textarea value={draft.options.join('\n')} onChange={(event) => update('options', event.target.value.split(/\r?\n/))} placeholder="One option per line" className="input-composer mt-1 w-full text-sm min-h-16" /></label>}</div><div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" onClick={onCancel} className="btn-ghost text-xs">Cancel</button>{!editingFieldId && existingFields.length > 0 && <select defaultValue="" onChange={(event) => { if (event.target.value) onAttach(event.target.value); }} className="input-composer text-xs"><option value="">Attach to existing…</option>{existingFields.map((field) => <option key={field.id} value={field.id}>{field.label}</option>)}</select>}<button type="button" onClick={onSave} disabled={!draft.label.trim() || !draft.key.trim()} className="btn-filled text-xs inline-flex items-center gap-1.5 disabled:opacity-50"><Plus className="w-3.5 h-3.5" />{editingFieldId ? 'Save changes' : 'Create field'}</button></div></div></div>;
};

const ManualPdfPage: React.FC<{ pageState: PageState; pageRef: (node: HTMLDivElement | null) => void; onSelection: () => void }> = ({ pageState, pageRef, onSelection }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => { let cancelled = false; void (async () => { const canvas = canvasRef.current; if (!canvas) return; const dpr = window.devicePixelRatio || 1; canvas.width = Math.ceil(pageState.width * dpr); canvas.height = Math.ceil(pageState.height * dpr); canvas.style.width = `${pageState.width}px`; canvas.style.height = `${pageState.height}px`; const context = canvas.getContext('2d'); if (!context) return; const viewport = pageState.pageProxy.getViewport({ scale: 1.35 * dpr, rotation: pageState.pageProxy.rotate, dontFlip: false }); const renderTask = pageState.pageProxy.render({ canvasContext: context, viewport }); try { await renderTask.promise; } catch { /* page teardown cancels rendering */ } if (cancelled) renderTask.cancel?.(); })(); return () => { cancelled = true; }; }, [pageState]);
  return <div ref={pageRef} className="relative mx-auto bg-white shadow-lg select-text" style={{ width: pageState.width, height: pageState.height }} onMouseUp={onSelection} onTouchEnd={onSelection}>
    <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" aria-hidden="true" />
    <div className="absolute inset-0 textLayer select-text" aria-label={`PDF page ${pageState.page}`}>
      {pageState.textItems.map((item: any, index: number) => <PdfTextSpan key={`${pageState.page}-${index}`} item={item} index={index} viewport={pageState.viewport} page={pageState.page} />)}
    </div>
    <div className="absolute top-2 right-2 text-[10px] text-slate-400 bg-white/80 px-1.5 py-0.5 rounded">Page {pageState.page}</div>
  </div>;
};

const PdfTextSpan: React.FC<{ item: any; index: number; viewport: any; page: number }> = ({ item, index, viewport, page }) => {
  if (!item?.str) return null;
  const tx = viewport.transform;
  const transform = [tx[0] * item.transform[0] + tx[2] * item.transform[1], tx[1] * item.transform[0] + tx[3] * item.transform[1], tx[0] * item.transform[2] + tx[2] * item.transform[3], tx[1] * item.transform[2] + tx[3] * item.transform[3], tx[0] * item.transform[4] + tx[2] * item.transform[5] + tx[4], tx[1] * item.transform[4] + tx[3] * item.transform[5] + tx[5]];
  const height = Math.max(1, Math.hypot(transform[2], transform[3]));
  const angle = Math.atan2(transform[1], transform[0]);
  const width = Math.max(1, item.width * viewport.scale);
  return <span data-pdf-span-id={`pdf-${page}-${index}`} style={{ position: 'absolute', left: transform[4], top: transform[5] - height, width, height, transform: `rotate(${angle}rad)`, transformOrigin: '0 0', color: 'transparent', whiteSpace: 'pre', userSelect: 'text', cursor: 'text', fontSize: height, lineHeight: `${height}px` }}>{item.str}</span>;
};
