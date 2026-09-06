import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, FileText, Loader2 } from 'lucide-react';
import { api, API_BASE_URL, getAccessToken } from '../../services/api';
import { mapOccurrenceToViewport } from '../templates/TemplatePartnerReview';
import { LegalTemplate, Matter, Client, TaskPriority } from '../../types';
import { formatPdfDate } from '../../../shared/legalDate';

type Occurrence = { id: string; page: number; x: number; y: number; width: number; height: number; sourceText: string; reviewedByPartner: boolean; riskType: string | null; requiresManualReview: boolean; safeReplacementConfirmed: boolean; fillColor?: string | null; fontName?: string | null; fontSize?: number | null; baselineY?: number | null };
type Variable = { id: string; key: string; label: string; type: string; required: boolean; section: string; stepOrder: number; occurrences: Occurrence[] };
type PageMeta = { page: number; width: number; height: number; pdfHeight: number; scale: number; transform: [number, number, number, number, number, number] };

function assetUrl(templateId: string, storedUrl: string | null | undefined, suffix: string, version: string) {
  const match = storedUrl && /(?:^|[/\\])([^/\\?]+\.pdf)(?:\?.*)?$/i.exec(storedUrl);
  const filename = match?.[1] || `template_${templateId}_${suffix}.pdf`;
  return `${API_BASE_URL}/templates/${templateId}/pdf-asset?filename=${encodeURIComponent(filename)}&v=${encodeURIComponent(version)}`;
}

function previewFont(fontName?: string | null): string {
  const name = String(fontName || '').toLowerCase();
  if (name.includes('courier')) return 'Courier New, monospace';
  if (name.includes('times') || name.includes('serif')) return 'Times New Roman, serif';
  return 'Arial, Helvetica, sans-serif';
}

function measuredPreviewSize(occurrence: Occurrence, value: string, scale: number): number {
  const preferred = occurrence.fontSize || 12;
  let size = occurrence.sourceText.includes('\n')
    ? Math.min(preferred, Math.max(5.5, occurrence.height * 0.78))
    : preferred;
  if (occurrence.sourceText.includes('\n') || typeof document === 'undefined' || !value) return size * scale;
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return size * scale;
  const family = previewFont(occurrence.fontName);
  const weight = /bold/i.test(occurrence.fontName || '') ? 700 : 400;
  const style = /italic|oblique/i.test(occurrence.fontName || '') ? 'italic' : 'normal';
  const availableWidth = occurrence.width * scale;
  while (size >= 5.5) {
    const renderedSize = size * scale;
    context.font = `${style} ${weight} ${renderedSize}px ${family}`;
    if (context.measureText(value.replace(/[\r\n]+/g, ' ')).width <= availableWidth) return renderedSize;
    size -= 0.5;
  }
  return 5.5 * scale;
}

function displayValue(variable: Variable, occurrence: Occurrence, values: Record<string, string>): string {
  const value = values[variable.key] || '';
  return variable.type.toLowerCase() === 'date' ? formatPdfDate(value, occurrence.sourceText) : value;
}

export const PdfTemplateGenerator: React.FC<{
  template: LegalTemplate;
  clients: Client[];
  matters: Matter[];
  priority: TaskPriority;
  dueDate: string;
  generateDocument: (templateId: string, clientId: string, matterId: string, variables: Record<string, string>, priority?: TaskPriority, dueDate?: string, taskId?: string, templateVersion?: string) => Promise<any>;
  setActiveTab: (tab: any) => void;
  setSelectedDocumentId: (id: string | null) => void;
  showToast: (message: string, type: 'success' | 'info' | 'warning' | 'error') => void;
}> = ({ template, clients, matters, priority, dueDate, generateDocument, setActiveTab, setSelectedDocumentId, showToast }) => {
  const [variables, setVariables] = useState<Variable[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [clientId, setClientId] = useState(clients[0]?.id || '');
  const [matterId, setMatterId] = useState('');
  const [pdf, setPdf] = useState<any>(null);
  const [pages, setPages] = useState<PageMeta[]>([]);
  const [activeSectionIndex, setActiveSectionIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const canvases = useRef<Record<number, HTMLCanvasElement | null>>({});
  const pageContainers = useRef<Record<number, HTMLDivElement | null>>({});
  const renderGeneration = useRef(0);
  const showToastRef = useRef(showToast);

  useEffect(() => {
    showToastRef.current = showToast;
  }, [showToast]);

  useEffect(() => {
    const firstMatter = matters.find((matter) => matter.clientId === clientId && matter.status === 'active');
    setMatterId(firstMatter?.id || '');
  }, [clientId, matters]);

  useEffect(() => {
    let cancelled = false;
    void api.get(`/templates/${template.id}/review`).then((response) => {
      if (cancelled) return;
      const loaded = (response.data?.template || response.template) as { variables: Variable[] };
      setVariables(loaded.variables || []);
      const initial: Record<string, string> = {};
      (loaded.variables || []).forEach((variable) => { initial[variable.key] = ''; });
      setValues(initial);
      setActiveSectionIndex(0);
    }).catch(() => { if (!cancelled) showToastRef.current('Unable to load the activated PDF template definition.', 'error'); });
    return () => { cancelled = true; };
  }, [template.id]);

  useEffect(() => {
    let cancelled = false;
    let task: any;
    let loaded: any;
    setLoading(true);
    void (async () => {
      const pdfjs: any = await import('pdfjs-dist/legacy/build/pdf.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
      // The masked asset is preview-only: it clears only persisted occurrence
      // regions. Final generation continues to use the immutable master URL.
      const previewAsset = template.maskedPdfUrl || template.masterPdfUrl;
      const previewSuffix = template.maskedPdfUrl ? 'masked' : 'master';
      const response = await fetch(assetUrl(template.id, previewAsset, previewSuffix, template.updatedAt), { credentials: 'include', headers: getAccessToken() ? { Authorization: `Bearer ${getAccessToken()}` } : undefined });
      if (!response.ok) throw new Error(`PDF request failed (${response.status})`);
      task = pdfjs.getDocument({ data: new Uint8Array(await response.arrayBuffer()) });
      loaded = await task.promise;
      const next: PageMeta[] = [];
      for (let page = 1; page <= loaded.numPages; page += 1) {
        const pageRef = await loaded.getPage(page);
        const scale = 1.25;
        const viewport = pageRef.getViewport({ scale, rotation: pageRef.rotate, dontFlip: false });
        next.push({ page, width: viewport.width, height: viewport.height, pdfHeight: pageRef.view[3] - pageRef.view[1], scale, transform: viewport.transform });
      }
      if (!cancelled) { setPdf(loaded); setPages(next); setLoading(false); }
    })().catch(() => { if (!cancelled) { setLoading(false); showToastRef.current('Unable to render the immutable master PDF preview.', 'error'); } });
    return () => { cancelled = true; task?.destroy?.(); loaded?.destroy?.(); };
  }, [template.id, template.masterPdfUrl, template.maskedPdfUrl, template.updatedAt]);

  useEffect(() => {
    if (!pdf || !pages.length) return;
    let cancelled = false;
    const generation = ++renderGeneration.current;
    const renderTasks: any[] = [];
    void (async () => {
      for (const meta of pages) {
        if (cancelled || generation !== renderGeneration.current) return;
        const page = await pdf.getPage(meta.page);
        const dpr = window.devicePixelRatio || 1;
        const viewport = page.getViewport({ scale: meta.scale * dpr, rotation: page.rotate, dontFlip: false });
        const canvas = canvases.current[meta.page];
        if (!canvas) continue;
        canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
        canvas.style.width = `${meta.width}px`; canvas.style.height = `${meta.height}px`;
        const task = page.render({ canvasContext: canvas.getContext('2d'), viewport });
        renderTasks.push(task);
        await task.promise;
      }
    })().catch(() => { if (!cancelled) showToastRef.current('Unable to render the PDF preview.', 'error'); });
    return () => { cancelled = true; renderTasks.forEach((task) => task.cancel?.()); };
  }, [pdf, pages]);

  const activeMatters = useMemo(() => matters.filter((matter) => matter.clientId === clientId && matter.status === 'active'), [matters, clientId]);
  const sections = useMemo(() => [...new Set(variables.map((variable) => variable.section || 'General'))], [variables]);
  const activeSection = sections[activeSectionIndex] || sections[0] || 'General';
  const activeVariables = variables.filter((variable) => (variable.section || 'General') === activeSection);
  const progress = sections.length ? Math.round(((activeSectionIndex + 1) / sections.length) * 100) : 0;
  const focusVariable = (variable: Variable) => {
    const occurrence = variable.occurrences[0];
    if (!occurrence) return;
    pageContainers.current[occurrence.page]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const submit = async () => {
    if (!clientId || !matterId) { showToast('Select a Client and Matter before generating.', 'warning'); return; }
    const missing = variables.filter((variable) => variable.required && !String(values[variable.key] || '').trim());
    if (missing.length) { showToast(`Fill all required fields: ${missing.map((variable) => variable.label).join(', ')}`, 'warning'); return; }
    const document = await generateDocument(template.id, clientId, matterId, values, priority, dueDate, undefined, template.version);
    if (document?.id) { setSelectedDocumentId(document.id); setActiveTab('document_editor'); }
  };

  if (loading) return <div className="h-full flex items-center justify-center gap-2"><Loader2 className="animate-spin" /> Loading PDF template…</div>;
  return <div className="p-6 w-full h-full overflow-auto space-y-5">
    <div className="flex items-center justify-between"><div><p className="text-[10px] uppercase tracking-widest text-blue-600 font-bold">PDF Template Generator</p><h1 className="text-xl font-bold">{template.name}</h1><p className="text-xs text-slate-500">Reusable definition · v{template.version}</p></div><button onClick={() => setActiveTab('template_studio')} className="px-3 py-2 border rounded-lg text-xs"><ArrowLeft size={14} className="inline mr-1" />Back</button></div>
    <div className="flex gap-1 overflow-x-auto border-b pb-1">{sections.map((section, index) => <button key={section} onClick={() => setActiveSectionIndex(index)} className={`whitespace-nowrap px-3 py-2 text-sm font-medium border-b-2 ${index === activeSectionIndex ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'}`}>{section}</button>)}</div>
    <div className="grid grid-cols-1 xl:grid-cols-[420px_minmax(0,1fr)] gap-6">
      <div className="space-y-4"><div className="p-4 rounded-xl border bg-white dark:bg-slate-900"><h2 className="font-semibold text-sm mb-3">Client + Matter</h2><select value={clientId} onChange={(event) => setClientId(event.target.value)} className="w-full border rounded p-2 text-xs mb-2">{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select><select value={matterId} onChange={(event) => setMatterId(event.target.value)} className="w-full border rounded p-2 text-xs">{activeMatters.map((matter) => <option key={matter.id} value={matter.id}>{matter.title}</option>)}</select></div>
        <div className="p-4 rounded-xl border bg-white dark:bg-slate-900"><div className="flex items-center justify-between mb-3"><h2 className="font-semibold text-sm">{activeSection}</h2><span className="text-xs text-slate-500">{progress}% complete</span></div>{activeVariables.map((variable) => {
          const normalizedType = String(variable.type || 'text').toLowerCase();
          const multiline = normalizedType.includes('multi') || normalizedType.includes('textarea');
          const inputType = normalizedType.includes('date') ? 'date' : normalizedType.includes('number') || normalizedType.includes('currency') ? 'number' : 'text';
          const commonProps = { value: values[variable.key] || '', onFocus: () => focusVariable(variable), onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues((current) => ({ ...current, [variable.key]: event.target.value })), className: 'w-full border rounded p-2 mt-1' };
          return <label key={variable.id} className="block text-xs mb-3"><span className="font-semibold">{variable.label}{variable.required && <span className="text-rose-500"> *</span>}</span>{multiline ? <textarea {...commonProps} rows={4} /> : <input {...commonProps} type={inputType} />}</label>;
        })}<div className="flex justify-between border-t pt-3 mt-4"><button disabled={activeSectionIndex === 0} onClick={() => setActiveSectionIndex((index) => Math.max(0, index - 1))} className="px-3 py-2 border rounded text-xs disabled:opacity-40"><ChevronLeft size={14} className="inline" /> Back</button><button disabled={activeSectionIndex >= sections.length - 1} onClick={() => setActiveSectionIndex((index) => Math.min(sections.length - 1, index + 1))} className="px-3 py-2 border rounded text-xs disabled:opacity-40">Next <ChevronRight size={14} className="inline" /></button></div></div>
        <button onClick={() => void submit()} className="w-full px-4 py-3 rounded-lg bg-blue-600 text-white text-sm font-bold"><FileText size={15} className="inline mr-1" />Generate Final PDF</button>
      </div>
      <div className="bg-[#e8e6e3] p-5 rounded-xl space-y-5"><div className="text-xs font-bold uppercase tracking-wider">Live PDF Preview · clean mapped fields</div>{pages.map((meta) => <div key={meta.page} ref={(element) => { pageContainers.current[meta.page] = element; }} className="relative mx-auto bg-white shadow-lg" style={{ width: meta.width, height: meta.height }}><canvas ref={(element) => { canvases.current[meta.page] = element; }} className="block" />{variables.flatMap((variable) => variable.occurrences.filter((occurrence) => occurrence.page === meta.page).map((occurrence) => { const mapped = mapOccurrenceToViewport(occurrence as any, meta as any); const text = displayValue(variable, occurrence, values); const size = measuredPreviewSize(occurrence, text, meta.scale); const baselineDistance = occurrence.baselineY == null ? size / meta.scale * 0.8 : occurrence.baselineY - occurrence.y; const top = mapped.top + baselineDistance * meta.scale - size * 0.8; return <div key={occurrence.id} aria-label={`${variable.label} occurrence`} className="absolute overflow-hidden whitespace-pre-wrap break-words bg-transparent p-0" style={{ ...mapped, top, height: Math.max(mapped.height, size * 1.15), fontFamily: previewFont(occurrence.fontName), fontWeight: /bold/i.test(occurrence.fontName || '') ? 700 : 400, fontStyle: /italic|oblique/i.test(occurrence.fontName || '') ? 'italic' : 'normal', fontSize: `${size}px`, lineHeight: `${size * 1.15}px`, color: occurrence.fillColor || '#111827' }}><span style={{ display: 'block', whiteSpace: 'pre-wrap' }}>{text}</span></div>; }))}</div>)}</div>
    </div>
  </div>;
};
