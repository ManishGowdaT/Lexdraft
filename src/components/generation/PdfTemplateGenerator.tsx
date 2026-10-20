import { useClientSubmissionPrefill } from '../../hooks/useClientSubmissionPrefill';
import type { IntakePrefillReceipt } from '../../../shared/clientIntake/types';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, FileText, Save, Send } from 'lucide-react';
import { PageLoading } from '../common/PageLoading';
import { api, API_BASE_URL, getAccessToken } from '../../services/api';
import { mapOccurrenceToViewport } from '../templates/TemplatePartnerReview';
import { LegalTemplate, Matter, Client, TaskPriority } from '../../types';
import { formatPdfDate } from '../../../shared/legalDate';
import { afterFlowMetrics, sourceLineCount, sourceLineHeight, splitValueLinesAcrossOccurrences, wrapTextLines } from '../../../shared/pdfPlacement';

type Occurrence = { id: string; page: number; x: number; y: number; width: number; height: number; sourceText: string; reviewedByPartner: boolean; riskType: string | null; requiresManualReview: boolean; safeReplacementConfirmed: boolean; fillColor?: string | null; fontName?: string | null; fontFamily?: string | null; fontWeight?: number | null; fontStyle?: string | null; fontSize?: number | null; baselineY?: number | null; lineHeight?: number | null; lineMetrics?: Array<Record<string, any>> | null; flowMetrics?: Array<Record<string, any>> | null; pageHeight?: number };
type Variable = { id: string; key: string; label: string; type: string; required: boolean; section: string; stepOrder: number; occurrences: Occurrence[] };
type PageMeta = { page: number; width: number; height: number; pdfHeight: number; scale: number; transform: [number, number, number, number, number, number] };

function occurrenceWithMetricStyle(occurrence: Occurrence, metric?: Record<string, any>): Occurrence {
  if (!metric) return occurrence;
  return {
    ...occurrence,
    fontName: metric.fontName ?? occurrence.fontName,
    fontFamily: metric.fontFamily ?? occurrence.fontFamily,
    fontWeight: metric.fontWeight ?? occurrence.fontWeight,
    fontStyle: metric.fontStyle ?? occurrence.fontStyle,
    fontSize: metric.fontSize ?? occurrence.fontSize,
    baselineY: metric.baselineY ?? occurrence.baselineY,
    fillColor: metric.fillColor ?? occurrence.fillColor,
  };
}

function assetUrl(templateId: string, storedUrl: string | null | undefined, suffix: string, version: string) {
  const match = storedUrl && /(?:^|[/\\])([^/\\?]+\.pdf)(?:\?.*)?$/i.exec(storedUrl);
  const filename = match?.[1] || `template_${templateId}_${suffix}.pdf`;
  return `${API_BASE_URL}/templates/${templateId}/pdf-asset?filename=${encodeURIComponent(filename)}&v=${encodeURIComponent(version)}`;
}

/**
 * Returns true when the CSS font-family should be bold.
 * PDF.js fontName values are internal resource identifiers, e.g.
 * "g_d0_f1", "ABCDEF+TimesNewRomanPS-BoldMT", "TimesNewRoman,Bold".
 * We must check for every known bold suffix/keyword used in PDF naming.
 */
function isBoldFont(fontName: string | null | undefined, fontWeight?: number | null): boolean {
  if (fontWeight === 700) return true;
  if (!fontName) return false;
  const n = fontName.toLowerCase();
  return (
    /[-+,_]bold/i.test(n) ||
    /bold[-+,_]|boldmt|bolditalic|boldoblique/i.test(n) ||
    /\bbd\b/i.test(n) ||
    n.endsWith('b') && !/[aeiou]b$/.test(n)   // Adobe short names like "TimesB"
  );
}

function previewFont(fontName?: string | null, fontFamily?: string | null): string {
  const name = `${String(fontFamily || '')} ${String(fontName || '')}`.toLowerCase();
  if (name.includes('courier')) return 'Courier New, monospace';
  if (name.includes('times') || name.includes('bookman') || name.includes('serif')) return 'Bookman Old Style, Times New Roman, serif';
  return 'Arial, Helvetica, sans-serif';
}

/**
 * Returns the CSS font-size (in screen px) to use for the overlay.
 *
 * ROOT CAUSE FIX: occurrence.fontSize is the per-line font size as extracted
 * from the PDF text item (item.height from PDF.js = the font em-square in
 * user-space units). This is already the correct per-line size for BOTH
 * single-line and multiline occurrences.
 *
 * The previous code used Math.min(preferred, height/lineCount*0.78) which
 * ALWAYS underestimates because PDF line slots include ~20-25% leading:
 *   totalHeight/lineCount * 0.78 ≈ fontSize * 1.2 * 0.78 ≈ fontSize * 0.94
 * So Math.min always picked the smaller, wrong value.
 *
 * Fix: use occurrence.fontSize directly. Fall back to height-heuristic only
 * when fontSize is absent (very rare for native PDFs).
 */
function measuredPreviewSize(occurrence: Occurrence, value: string, scale: number): number {
  const isMultiline = occurrence.sourceText.includes('\n');

  // Determine the per-line font size in PDF user-space units.
  const preferred: number = occurrence.fontSize
    ? occurrence.fontSize
    : isMultiline
      ? (() => {
          // Fallback only: no fontSize metadata. Estimate from line slots.
          const lineCount = Math.max(1, occurrence.sourceText.split('\n').filter((l) => l.trim()).length);
          return Math.max(5.5, (occurrence.height / lineCount) * 0.78);
        })()
      : 12;

  if (isMultiline) {
    // Use the PDF's own per-line fontSize scaled to screen px.
    // Do NOT cap by height/lineCount — that formula always undershoots.
    return Math.max(5.5, preferred) * scale;
  }

  // Single-line: start at preferred size and shrink until text fits the
  // occurrence width (prevents overflow on short/constrained boxes).
  if (typeof document === 'undefined' || !value) return Math.max(5.5, preferred) * scale;
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return Math.max(5.5, preferred) * scale;
  const family = previewFont(occurrence.fontName, occurrence.fontFamily);
  const weight = isBoldFont(occurrence.fontName, occurrence.fontWeight) ? 700 : 400;
  const style = occurrence.fontStyle || (/italic|oblique/i.test(occurrence.fontName || '') ? 'italic' : 'normal');
  const availableWidth = occurrence.width * scale;
  let size = preferred;
  while (size >= 5.5) {
    const renderedSize = size * scale;
    context.font = `${style} ${weight} ${renderedSize}px ${family}`;
    if (context.measureText(value.replace(/[\r\n]+/g, ' ')).width <= availableWidth) return renderedSize;
    size -= 0.5;
  }
  return 5.5 * scale;
}

function previewAscent(occurrence: Occurrence, size: number): number {
  if (typeof document === 'undefined') return size * 0.8;
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return size * 0.8;
  const family = previewFont(occurrence.fontName, occurrence.fontFamily);
  const weight = isBoldFont(occurrence.fontName, occurrence.fontWeight) ? 700 : 400;
  const style = occurrence.fontStyle || (/italic|oblique/i.test(occurrence.fontName || '') ? 'italic' : 'normal');
  context.font = `${style} ${weight} ${size}px ${family}`;
  const metrics = context.measureText('Hg');
  return metrics.actualBoundingBoxAscent || size * 0.8;
}

function previewFitScale(occurrence: Occurrence, value: string, scale: number): number {
  if (typeof document === 'undefined' || !value || !occurrence.width) return 1;
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return 1;
  const sourceLines = Array.isArray(occurrence.lineMetrics) ? occurrence.lineMetrics : [];
  const lines = value.split(/\r?\n/);
  let fit = 1;
  for (const [index, line] of lines.entries()) {
    const metric = occurrenceWithMetricStyle(occurrence, sourceLines[index] || sourceLines[sourceLines.length - 1]) as Occurrence;
    const sourceSize = metric.fontSize || occurrence.fontSize || 12;
    const family = previewFont(metric.fontName, metric.fontFamily);
    const weight = isBoldFont(metric.fontName, metric.fontWeight) ? 700 : 400;
    const style = metric.fontStyle || (/italic|oblique/i.test(metric.fontName || '') ? 'italic' : 'normal');
    context.font = `${style} ${weight} ${sourceSize * scale}px ${family}`;
    const width = context.measureText(line).width;
    if (width > occurrence.width * scale && width > 0) fit = Math.min(fit, (occurrence.width * scale) / width);
  }
  return Math.max(5.5 / (occurrence.fontSize || 12), Math.min(1, fit));
}

function previewWrappedLines(occurrence: Occurrence, value: string, scale: number): string[] {
  if (typeof document === 'undefined') return value.split(/\r?\n/);
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return value.split(/\r?\n/);
  const metric = occurrenceWithMetricStyle(occurrence, occurrence.lineMetrics?.[0]);
  const family = previewFont(metric.fontName, metric.fontFamily);
  const weight = isBoldFont(metric.fontName, metric.fontWeight) ? 700 : 400;
  const style = metric.fontStyle || (/italic|oblique/i.test(metric.fontName || '') ? 'italic' : 'normal');
  context.font = `${style} ${weight} ${(metric.fontSize || occurrence.fontSize || 12) * scale}px ${family}`;
  return wrapTextLines(value, occurrence.width * scale, (text) => context.measureText(text).width);
}

function previewLinesByOccurrence(variable: Variable, value: string, pages: PageMeta[]): Map<string, string[]> {
  const segments = variable.occurrences.map((occurrence) => ({
    ...occurrence,
    pageHeight: pages.find((page) => page.page === occurrence.page)?.pdfHeight,
  }));
  const allocated = splitValueLinesAcrossOccurrences(value, segments, (occurrence, remaining) => {
    const page = pages.find((meta) => meta.page === occurrence.page);
    return previewWrappedLines(occurrence, remaining, page?.scale || 1);
  });
  return new Map([...allocated.entries()].map(([occurrence, lines]) => [occurrence.id, lines]));
}

function mapPdfPointToViewport(x: number, y: number, meta: PageMeta): [number, number] {
  const [a, b, c, d, e, f] = meta.transform;
  return [a * x + c * y + e, b * x + d * y + f];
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
  generateDocument: (templateId: string, clientId: string, matterId: string, variables: Record<string, string>, priority?: TaskPriority, dueDate?: string, taskId?: string, templateVersion?: string, language?: string, translationSnapshot?: any, intakePrefill?: IntakePrefillReceipt) => Promise<any>;
  setActiveTab: (tab: any) => void;
  setSelectedDocumentId: (id: string | null) => void;
  showToast: (message: string, type: 'success' | 'info' | 'warning' | 'error') => void;
  initialClientId?: string;
  initialMatterId?: string;
  lockClientMatter?: boolean;
  taskId?: string;
  initialValues?: Record<string, string>;
  onBack?: () => void;
  /** Optional isolated read-only PDF review and save lifecycle for guided templates. */
  hideVariableEditor?: boolean;
  /** Render only the existing master-PDF canvas/overlay viewer for an embedding wizard. */
  previewOnly?: boolean;
  /** Keep the approved backdrop static while mapped overlay text updates. */
  fixedLayoutPreview?: boolean;
  /** Continuously updated values from a parent wizard; used only in preview-only mode. */
  liveValues?: Record<string, string>;
  /** Mapped variable keys whose first occurrence should be brought into view. */
  focusKeys?: string[];
  saveActions?: { saveDraft: (values: Record<string, string>) => Promise<void>; submitForReview: (values: Record<string, string>) => Promise<void> };
  saving?: boolean;
}> = ({ template, clients, matters, priority, dueDate, generateDocument: generateBaseDocument, setActiveTab, setSelectedDocumentId, showToast, initialClientId, initialMatterId, lockClientMatter, taskId, initialValues, onBack, hideVariableEditor, previewOnly, fixedLayoutPreview, liveValues, focusKeys = [], saveActions, saving }) => {
  const [variables, setVariables] = useState<Variable[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const clientPrefill = useClientSubmissionPrefill({ state: values, getState: () => values, onApply: setValues, templateId: template.id, taskId, generateBaseDocument, generic: true, blocked: !!previewOnly || !!saveActions });
  const generateDocument = clientPrefill.generateDocument;
  const [clientId, setClientId] = useState(initialClientId || clients[0]?.id || '');
  const [matterId, setMatterId] = useState(initialMatterId || '');
  const [pdf, setPdf] = useState<any>(null);
  const [pages, setPages] = useState<PageMeta[]>([]);
  const [activeSectionIndex, setActiveSectionIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const canvases = useRef<Record<number, HTMLCanvasElement | null>>({});
  const pageContainers = useRef<Record<number, HTMLDivElement | null>>({});
  const renderGeneration = useRef(0);
  const showToastRef = useRef(showToast);
  const initialValuesRef = useRef(initialValues);
  const liveValuesRef = useRef(liveValues);

  useEffect(() => {
    if (initialClientId) setClientId(initialClientId);
    if (initialMatterId) setMatterId(initialMatterId);
  }, [initialClientId, initialMatterId]);

  useEffect(() => {
    showToastRef.current = showToast;
  }, [showToast]);

  useEffect(() => {
    initialValuesRef.current = initialValues;
    liveValuesRef.current = liveValues;
  }, [initialValues, liveValues]);

  useEffect(() => {
    if (lockClientMatter) return;
    const firstMatter = matters.find((matter) => matter.clientId === clientId && matter.status === 'active');
    setMatterId(firstMatter?.id || '');
  }, [clientId, matters, lockClientMatter]);

  useEffect(() => {
    let cancelled = false;
    void api.get(`/templates/${template.id}/review`).then((response) => {
      if (cancelled) return;
      const loaded = (response.data?.template || response.template) as { variables: Variable[] };
      setVariables(loaded.variables || []);
      const initial: Record<string, string> = {};
      (loaded.variables || []).forEach((variable) => { initial[variable.key] = ''; });
      setValues((current) => ({ ...initial, ...(initialValuesRef.current || {}), ...current, ...(liveValuesRef.current || {}) }));
      setActiveSectionIndex(0);
    }).catch(() => { if (!cancelled) showToastRef.current('Unable to load the activated PDF template definition.', 'error'); });
    return () => { cancelled = true; };
  }, [template.id]);

  useEffect(() => {
    if (previewOnly && liveValues) setValues(liveValues);
  }, [previewOnly, liveValues]);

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

  const pageExtra = useMemo<Record<number, number>>(() => {
    const result: Record<number, number> = {};
    if (fixedLayoutPreview) return result;
    for (const meta of pages) {
      result[meta.page] = variables.filter((variable) => variable.type.toLowerCase() !== 'date')
        .flatMap((variable) => variable.occurrences.filter((occurrence) => occurrence.page === meta.page).map((occurrence) => {
          const text = values[variable.key] || '';
          const lines = previewLinesByOccurrence(variable, text, pages).get(occurrence.id) || previewWrappedLines(occurrence, text, meta.scale);
          return Math.max(0, lines.length - sourceLineCount(occurrence)) * (occurrence.lineHeight || sourceLineHeight(occurrence));
        })).reduce((sum, value) => sum + value, 0) * meta.scale;
    }
    return result;
  }, [pages, variables, values, fixedLayoutPreview]);

  const layoutVariables = fixedLayoutPreview ? null : variables;
  const layoutValues = fixedLayoutPreview ? null : values;
  const renderVariables = layoutVariables;
  const renderPageExtra = fixedLayoutPreview ? null : pageExtra;
  const shiftBefore = useCallback((page: number, sourceY: number): number => (layoutVariables || [])
    .flatMap((variable) => variable.occurrences.filter((occurrence) => occurrence.page === page && occurrence.y + occurrence.height <= sourceY + 0.001)
      .map((occurrence) => {
        if (variable.type.toLowerCase() === 'date') return 0;
        const meta = pages.find((candidate) => candidate.page === page);
        if (!meta) return 0;
        return Math.max(0, previewWrappedLines(occurrence, layoutValues?.[variable.key] || '', meta.scale).length - sourceLineCount(occurrence)) * (occurrence.lineHeight || sourceLineHeight(occurrence));
      }))
    .reduce((sum, value) => sum + value, 0), [layoutVariables, pages, layoutValues]);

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
        const sourceCanvas = document.createElement('canvas');
        sourceCanvas.width = Math.ceil(viewport.width); sourceCanvas.height = Math.ceil(viewport.height);
        const task = page.render({ canvasContext: sourceCanvas.getContext('2d'), viewport });
        renderTasks.push(task);
        await task.promise;
        if (fixedLayoutPreview) {
          canvas.width = sourceCanvas.width;
          canvas.height = sourceCanvas.height;
          canvas.style.width = `${meta.width}px`;
          canvas.style.height = `${meta.height}px`;
          const target = canvas.getContext('2d');
          target?.drawImage(sourceCanvas, 0, 0);
          continue;
        }
        const extra = renderPageExtra?.[meta.page] || 0;
        canvas.width = sourceCanvas.width;
        canvas.height = Math.ceil(viewport.height + extra * dpr);
        canvas.style.width = `${meta.width}px`;
        canvas.style.height = `${meta.height + extra}px`;
        const target = canvas.getContext('2d');
        if (!target) continue;
        target.fillStyle = '#fff';
        target.fillRect(0, 0, canvas.width, canvas.height);
        const boundaries = [...new Set([0, ...(renderVariables || []).flatMap((variable) => variable.occurrences.filter((occurrence) => occurrence.page === meta.page).map((occurrence) => occurrence.y + occurrence.height)), meta.pdfHeight])].sort((a, b) => a - b);
        for (let index = 0; index < boundaries.length - 1; index += 1) {
          const top = boundaries[index];
          const bottom = boundaries[index + 1];
          const shift = shiftBefore(meta.page, top);
          target.drawImage(sourceCanvas, 0, top * meta.scale * dpr, sourceCanvas.width, (bottom - top) * meta.scale * dpr, 0, (top + shift) * meta.scale * dpr, sourceCanvas.width, (bottom - top) * meta.scale * dpr);
        }
      }
    })().catch(() => { if (!cancelled) showToastRef.current('Unable to render the PDF preview.', 'error'); });
    return () => { cancelled = true; renderTasks.forEach((task) => task.cancel?.()); };
  }, [pdf, pages, renderVariables, renderPageExtra, shiftBefore, fixedLayoutPreview]);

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
    const document = await generateDocument(template.id, clientId, matterId, values, priority, dueDate, taskId, template.version);
    if (document?.id) { setSelectedDocumentId(document.id); setActiveTab('document_editor'); }
  };
  const focusSignature = focusKeys.join('|');
  const focusKeySet = useMemo(() => new Set(focusSignature ? focusSignature.split('|') : []), [focusSignature]);
  useEffect(() => {
    if (!previewOnly || !focusKeySet.size || !variables.length || !pages.length) return;
    const firstOccurrence = variables.find((variable) => focusKeySet.has(variable.key))?.occurrences?.[0];
    if (!firstOccurrence) return;
    pageContainers.current[firstOccurrence.page]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [previewOnly, focusKeySet, variables, pages]);
  const saveGuided = async (action: 'saveDraft' | 'submitForReview') => {
    if (!saveActions || saving) return;
    try { await saveActions[action](values); }
    catch (error) { showToast(error instanceof Error ? error.message : 'Could not save this document. Please try again.', 'error'); }
  };

  const pdfPreviewPanel = <div className={`bg-[#e8e6e3] dark:bg-[#121316] rounded-xl overflow-hidden border border-slate-300/40 dark:border-slate-800 flex flex-col ${previewOnly ? 'h-full min-h-0' : 'max-h-[calc(100vh-210px)] xl:sticky xl:top-0'} shadow-sm`}>
    <div className="shrink-0 px-5 py-3 border-b border-slate-300/50 dark:border-slate-800 bg-[#e0deda] dark:bg-[#18191c] flex items-center justify-between">
      <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">{previewOnly ? 'Special Power of Attorney · Live Preview' : 'Live PDF Preview · clean mapped fields'}</span>
      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 bg-black/5 dark:bg-white/10 px-2 py-0.5 rounded-full">{pages.length} page{pages.length !== 1 ? 's' : ''}</span>
    </div>
    <div className="min-h-0 flex-1 overflow-auto p-4 md:p-5 space-y-5">
      {pages.map((meta) => <div key={meta.page} ref={(element) => { pageContainers.current[meta.page] = element; }} className="relative mx-auto bg-white shadow-lg" style={{ width: meta.width, height: meta.height + (pageExtra[meta.page] || 0) }}><canvas ref={(element) => { canvases.current[meta.page] = element; }} className="block" />{variables.flatMap((variable) => variable.occurrences.filter((occurrence) => occurrence.page === meta.page).map((occurrence) => {
        const mapped = mapOccurrenceToViewport(occurrence as any, meta as any);
        const text = displayValue(variable, occurrence, values);
        const dateField = variable.type.toLowerCase() === 'date';
        const isMultiline = !dateField && (occurrence.sourceText.includes('\n') || text.includes('\n'));
        const sourceLines = Array.isArray(occurrence.lineMetrics) ? occurrence.lineMetrics : [];
        const firstMetric = occurrenceWithMetricStyle(occurrence, sourceLines[0]) as Occurrence;
        const sourceSizePx = (firstMetric.fontSize || occurrence.fontSize || 12) * meta.scale;
        const measuredSize = measuredPreviewSize(firstMetric, text, meta.scale);
        const fitScale = dateField ? Math.min(1, measuredSize / sourceSizePx, previewFitScale(occurrence, text, meta.scale)) : 1;
        const size = sourceSizePx * fitScale;
        const ascent = previewAscent(firstMetric, size);
        const baselinePdfY = meta.pdfHeight - ((firstMetric.baselineY ?? occurrence.baselineY ?? occurrence.y + occurrence.height) + shiftBefore(meta.page, occurrence.y));
        const [baselineX, baselineY] = mapPdfPointToViewport(occurrence.x, baselinePdfY, meta);
        const lineHeightPx = (occurrence.lineHeight || (isMultiline ? sourceLineHeight(occurrence) : size / meta.scale * 1.15)) * meta.scale;
        const valueLines = dateField ? [text] : (previewLinesByOccurrence(variable, text, pages).get(occurrence.id) || previewWrappedLines(occurrence, text, meta.scale));
        const overlayHeight = Math.max(mapped.height, lineHeightPx * Math.max(sourceLineCount(occurrence), valueLines.length));
        const flowMetrics = Array.isArray(occurrence.flowMetrics) ? occurrence.flowMetrics : [];
        const sourceBaseline = firstMetric.baselineY ?? occurrence.baselineY ?? occurrence.y + occurrence.height;
        const afterRuns = afterFlowMetrics(flowMetrics as any, occurrence, sourceBaseline) as any[];
        const extraHeight = Math.max(0, valueLines.length - sourceLineCount(occurrence)) * (occurrence.lineHeight || sourceLineHeight(occurrence));
        const lineTop = afterRuns.length ? Math.min(occurrence.y, ...afterRuns.map((metric) => Number(metric.y))) + shiftBefore(meta.page, occurrence.y) : 0;
        const lineBottom = afterRuns.length ? Math.max(occurrence.y + occurrence.height, ...afterRuns.map((metric) => Number(metric.y) + Number(metric.height))) + shiftBefore(meta.page, occurrence.y) : 0;
        const lineRight = afterRuns.length ? Math.max(...afterRuns.map((metric) => Number(metric.x) + Number(metric.width))) : 0;
        const suffixStart = occurrence.x + occurrence.width;
        const suffixWidth = lineRight - suffixStart;
        const mask = afterRuns.length && extraHeight > 0 && suffixWidth > 0 ? mapOccurrenceToViewport({ ...occurrence, x: suffixStart, y: lineTop, width: suffixWidth, height: lineBottom - lineTop } as any, meta as any) : null;
        const highlight = previewOnly && focusKeySet.has(variable.key) && Boolean(text.trim());
        return <React.Fragment key={occurrence.id}><div aria-label={previewOnly ? 'Entered document value' : `${variable.label} occurrence`} className={`absolute overflow-visible whitespace-pre-wrap break-words bg-transparent p-0 ${highlight ? 'rounded-sm outline outline-2 outline-violet-400 outline-offset-1' : ''}`} style={{ ...mapped, left: baselineX, top: baselineY - ascent, height: overlayHeight, fontFamily: previewFont(firstMetric.fontName, firstMetric.fontFamily), fontWeight: isBoldFont(firstMetric.fontName, firstMetric.fontWeight) ? 700 : 400, fontStyle: firstMetric.fontStyle || (/italic|oblique/i.test(firstMetric.fontName || '') ? 'italic' : 'normal'), fontSize: `${size}px`, lineHeight: `${lineHeightPx}px`, color: firstMetric.fillColor || occurrence.fillColor || '#111827' }}>{valueLines.map((line, index) => { const metric = occurrenceWithMetricStyle(occurrence, sourceLines[index] || sourceLines[sourceLines.length - 1]) as Occurrence; const lineSize = (metric.fontSize || firstMetric.fontSize || occurrence.fontSize || 12) * meta.scale * fitScale; return <span key={`${occurrence.id}-${index}`} style={{ display: 'block', whiteSpace: 'pre', fontFamily: previewFont(metric.fontName, metric.fontFamily), fontWeight: isBoldFont(metric.fontName, metric.fontWeight) ? 700 : 400, fontStyle: metric.fontStyle || (/italic|oblique/i.test(metric.fontName || '') ? 'italic' : 'normal'), fontSize: `${lineSize}px`, lineHeight: `${lineHeightPx}px`, color: metric.fillColor || occurrence.fillColor || '#111827' }}>{line}</span>; })}</div>{mask && <div className="absolute bg-white z-[1]" style={mask} />}{afterRuns.length > 0 && extraHeight > 0 && afterRuns.map((metric, index) => { const point = mapPdfPointToViewport(Number(metric.x), meta.pdfHeight - (Number(metric.baselineY ?? metric.y + metric.height) + shiftBefore(meta.page, occurrence.y) + extraHeight), meta); const afterSize = Number(metric.fontSize || occurrence.fontSize || 12) * meta.scale; const afterAscent = previewAscent({ ...occurrence, fontName: metric.fontName, fontFamily: metric.fontFamily, fontWeight: metric.fontWeight, fontStyle: metric.fontStyle } as Occurrence, afterSize); return <span key={`${occurrence.id}-flow-${index}`} className="absolute z-[2] whitespace-pre" style={{ left: point[0], top: point[1] - afterAscent, fontFamily: previewFont(metric.fontName, metric.fontFamily), fontWeight: isBoldFont(metric.fontName, metric.fontWeight) ? 700 : 400, fontStyle: metric.fontStyle || 'normal', fontSize: `${afterSize}px`, lineHeight: `${afterSize}px`, color: metric.fillColor || '#111827' }}>{String(metric.text || '')}</span>; })}</React.Fragment>;
      }))}</div>)}
    </div>
  </div>;

  if (loading) return <PageLoading message="Loading PDF template…" className="h-full" />;
  if (previewOnly) return <div className="flex h-full min-h-0 flex-col">{pdfPreviewPanel}</div>;
  return <div className="p-6 w-full h-full overflow-auto space-y-5">
    {clientPrefill.control}
    <div className="flex items-center justify-between"><div><p className="text-[10px] uppercase tracking-widest text-blue-600 font-bold">PDF Template Generator</p><h1 className="text-xl font-bold">{template.name}</h1><p className="text-xs text-slate-500">Reusable definition · v{template.version}</p></div><button onClick={() => { if (onBack) onBack(); else setActiveTab('template_studio'); }} className="px-3 py-2 border rounded-lg text-xs"><ArrowLeft size={14} className="inline mr-1" />Back</button></div>
    {!hideVariableEditor && <div className="flex gap-1 overflow-x-auto border-b pb-1">{sections.map((section, index) => <button key={section} onClick={() => setActiveSectionIndex(index)} className={`whitespace-nowrap px-3 py-2 text-sm font-medium border-b-2 ${index === activeSectionIndex ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'}`}>{section}</button>)}</div>}
    <div className={`grid grid-cols-1 ${hideVariableEditor ? 'xl:grid-cols-[320px_minmax(0,1fr)]' : 'xl:grid-cols-[420px_minmax(0,1fr)]'} gap-6 items-start`}>
      <div className="space-y-4">{!hideVariableEditor && <><div className="p-4 rounded-xl border bg-white dark:bg-slate-900"><h2 className="font-semibold text-sm mb-3">Client and matter</h2>{lockClientMatter ? <div className="w-full space-y-1 border rounded p-2 text-xs text-slate-700 dark:text-slate-200"><p><span className="font-semibold">Client:</span> {clients.find((client) => client.id === clientId)?.name || 'Loading assigned client…'}</p><p><span className="font-semibold">Matter:</span> {matters.find((matter) => matter.id === matterId)?.title || 'Loading assigned matter…'}</p><p className="pt-1 text-slate-500">Set by the Partner for this assigned task.</p></div> : <><select aria-label="Document client" value={clientId} onChange={(event) => setClientId(event.target.value)} className="w-full border rounded p-2 text-xs">{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select><select aria-label="Document matter" value={matterId} onChange={(event) => setMatterId(event.target.value)} className="w-full border rounded p-2 text-xs mt-2">{activeMatters.map((matter) => <option key={matter.id} value={matter.id}>{matter.title}</option>)}</select></>}</div>
        <div className="p-4 rounded-xl border bg-white dark:bg-slate-900"><div className="flex items-center justify-between mb-3"><h2 className="font-semibold text-sm">{activeSection}</h2><span className="text-xs text-slate-500">{progress}% complete</span></div>{activeVariables.map((variable) => {
          const normalizedType = String(variable.type || 'text').toLowerCase();
          const multiline = normalizedType.includes('multi') || normalizedType.includes('textarea');
          const inputType = normalizedType.includes('date') ? 'date' : normalizedType.includes('number') || normalizedType.includes('currency') ? 'number' : 'text';
          const commonProps = { value: values[variable.key] || '', onFocus: () => focusVariable(variable), onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues((current) => ({ ...current, [variable.key]: event.target.value })), className: 'w-full border rounded p-2 mt-1' };
          return <label key={variable.id} className="block text-xs mb-3"><span className="font-semibold">{variable.label}{variable.required && <span className="text-rose-500"> *</span>}</span>{multiline ? <textarea {...commonProps} rows={4} /> : <input {...commonProps} type={inputType} />}</label>;
        })}<div className="flex justify-between border-t pt-3 mt-4"><button disabled={activeSectionIndex === 0} onClick={() => setActiveSectionIndex((index) => Math.max(0, index - 1))} className="px-3 py-2 border rounded text-xs disabled:opacity-40"><ChevronLeft size={14} className="inline" /> Back</button><button disabled={activeSectionIndex >= sections.length - 1} onClick={() => setActiveSectionIndex((index) => Math.min(sections.length - 1, index + 1))} className="px-3 py-2 border rounded text-xs disabled:opacity-40">Next <ChevronRight size={14} className="inline" /></button></div></div>
        <button onClick={() => void submit()} className="w-full px-4 py-3 rounded-lg bg-blue-600 text-white text-sm font-bold"><FileText size={15} className="inline mr-1" />Generate Final PDF</button></>}
        {hideVariableEditor && <div className="space-y-4"><section className="rounded-xl border bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><p className="text-xs font-bold uppercase tracking-wider text-violet-700">Document destination</p><p className="mt-2 text-sm font-semibold">{clients.find((client) => client.id === clientId)?.name || 'Selected client'}</p><p className="mt-1 text-xs text-slate-500">{matters.find((matter) => matter.id === matterId)?.title || 'Selected matter'}</p></section><section className="rounded-xl border-2 border-violet-200 bg-violet-50 p-4 dark:border-violet-900 dark:bg-slate-900"><h2 className="font-bold">Save this document</h2><p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">The preview above is generated from the approved PDF master with the same values that will be saved.</p><button type="button" disabled={saving} onClick={() => void saveGuided('saveDraft')} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-700 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"><Save size={15}/>{saving ? 'Saving…' : 'Save Draft'}</button><button type="button" disabled={saving} onClick={() => void saveGuided('submitForReview')} className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-violet-800 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"><Send size={15}/>{saving ? 'Saving…' : 'Save & Submit for Review'}</button></section></div>}
      </div>
      {pdfPreviewPanel}
    </div>
  </div>;
};
