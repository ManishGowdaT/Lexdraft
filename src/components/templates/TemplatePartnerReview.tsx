import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, ChevronLeft, ChevronRight, Edit3, FileText, GitBranch, GitMerge, Loader2, ShieldAlert, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { API_BASE_URL, api, getAccessToken } from '../../services/api';
import { VariableType } from '../../types';

type ReviewOccurrence = {
  id: string; page: number; x: number; y: number; width: number; height: number; sourceText: string;
  riskType: string | null; requiresManualReview: boolean; reviewedByPartner: boolean;
  safeReplacementConfirmed: boolean; hasNonWhiteBackground: boolean; isComplexBackground: boolean;
};
type ReviewVariable = {
  id: string; key: string; label: string; type: VariableType; required: boolean; section: string; stepOrder: number;
  confidence: number; candidateId: string | null; occurrences: ReviewOccurrence[];
};
type ReviewCandidate = { candidateId: string; sourceText: string; requiresManualMapping: boolean; classified: boolean };
type ReviewTemplate = {
  id: string; name: string; originalFileName: string; status: string; processingStatus: string | null; processingError: string | null;
  masterPdfUrl: string | null; maskedPdfUrl: string | null; variables: ReviewVariable[]; candidates: ReviewCandidate[];
};
type PageMeta = {
  page: number; width: number; height: number; scale: number;
  pdfHeight: number; transform: [number, number, number, number, number, number];
};

export function mapOccurrenceToViewport(occurrence: ReviewOccurrence, meta: PageMeta) {
  const [a, b, c, d, e, f] = meta.transform;
  const bottom = meta.pdfHeight - occurrence.y - occurrence.height;
  const points = [[occurrence.x, bottom], [occurrence.x + occurrence.width, bottom], [occurrence.x, bottom + occurrence.height], [occurrence.x + occurrence.width, bottom + occurrence.height]];
  const viewportPoints = points.map(([x, y]) => [a * x + c * y + e, b * x + d * y + f]);
  const xs = viewportPoints.map(([x]) => x);
  const ys = viewportPoints.map(([, y]) => y);
  return { left: Math.min(...xs), top: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
}

function maskedPreviewUrl(template: ReviewTemplate): string {
  const storedUrl = template.maskedPdfUrl || '';
  const filenameMatch = /(?:^|[/\\])([^/\\?]+\.pdf)(?:\?.*)?$/i.exec(storedUrl);
  const filename = filenameMatch?.[1] || `template_${template.id}_masked.pdf`;
  // API_BASE_URL already ends in /api. Normalize legacy /exports URLs and
  // older /api-prefixed asset URLs to the authenticated template route.
  return `${API_BASE_URL}/templates/${template.id}/pdf-asset?filename=${encodeURIComponent(filename)}`;
}

const statusText: Record<string, string> = {
  pending: 'PDF received. Waiting for processing…',
  processing: 'Extracting regions and classifying candidates…',
  review_ready: 'Review ready.',
  manual_mapping_required: 'Partner action is required before activation.',
  failed: 'Processing failed. Review the error and retry from the upload flow.',
  active: 'Template is active.',
};

export const TemplatePartnerReview: React.FC = () => {
  const { selectedTemplateId, setActiveTab, theme, showToast, refreshTemplates } = useApp();
  const [template, setTemplate] = useState<ReviewTemplate | null>(null);
  const [activeSection, setActiveSection] = useState('');
  const [activeOccurrence, setActiveOccurrence] = useState<string | null>(null);
  const [selectedVariables, setSelectedVariables] = useState<string[]>([]);
  const [pageMeta, setPageMeta] = useState<PageMeta[]>([]);
  const [pdfDocument, setPdfDocument] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activating, setActivating] = useState(false);
  const canvasRefs = useRef<Record<number, HTMLCanvasElement | null>>({});
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const pdfLoadGeneration = useRef(0);
  const canvasRenderGeneration = useRef(0);
  const renderTasks = useRef<any[]>([]);
  const showToastRef = useRef(showToast);
  const previousProcessingStatus = useRef<string | null>(null);
  showToastRef.current = showToast;

  const loadReview = useCallback(async () => {
    if (!selectedTemplateId) return;
    const response = await api.get(`/templates/${selectedTemplateId}/review`);
    const next = (response.data?.template || response.template) as ReviewTemplate;
    setTemplate(next);
    setActiveSection((current) => current || next.variables[0]?.section || '');
    setLoading(false);
    const previous = previousProcessingStatus.current;
    if (previous && ['pending', 'processing'].includes(previous)) {
      if (['review_ready', 'manual_mapping_required'].includes(next.processingStatus || '')) {
        showToastRef.current('PDF processed successfully. Partner Review is ready.', 'success');
      } else if (next.processingStatus === 'failed') {
        showToastRef.current(next.processingError || 'PDF processing failed. See the error details for more information.', 'error');
      }
    }
    previousProcessingStatus.current = next.processingStatus;
    return next;
  }, [selectedTemplateId]);

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const next = await loadReview();
        if (!cancelled && next && ['pending', 'processing'].includes(next.processingStatus || '')) {
          window.setTimeout(poll, 3000);
        }
      } catch (error) {
        if (!cancelled) {
          setLoading(false);
          showToast(error instanceof Error ? error.message : 'Unable to load Partner Review.', 'error');
        }
      }
    };
    void poll();
    return () => { cancelled = true; };
  }, [loadReview, showToast]);

  const previewAssetKey = template?.maskedPdfUrl ? `${template.id}|${template.maskedPdfUrl}` : '';

  useEffect(() => {
    let cancelled = false;
    let loadingTask: any;
    let loadedPdf: any;
    const generation = ++pdfLoadGeneration.current;
    setPdfDocument(null);
    setPageMeta([]);
    const loadPdfOnce = async () => {
      if (!template?.maskedPdfUrl || !previewAssetKey) return;
      const pdfjs: any = await import('pdfjs-dist/legacy/build/pdf.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
      const response = await fetch(`${maskedPreviewUrl(template)}`, {
        credentials: 'include',
        headers: getAccessToken() ? { Authorization: `Bearer ${getAccessToken()}` } : undefined,
      });
      if (!response.ok) throw new Error(`Masked preview request failed (${response.status}).`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (cancelled || generation !== pdfLoadGeneration.current) return;
      loadingTask = pdfjs.getDocument({ data: bytes });
      loadedPdf = await loadingTask.promise;
      if (cancelled || generation !== pdfLoadGeneration.current) {
        await loadedPdf.destroy();
        return;
      }
      const metas: PageMeta[] = [];
      for (let page = 1; page <= loadedPdf.numPages; page += 1) {
        const pageRef = await loadedPdf.getPage(page);
        const viewport = pageRef.getViewport({ scale: 1.25, rotation: pageRef.rotate, dontFlip: false });
        metas.push({ page, width: viewport.width, height: viewport.height, scale: 1.25, pdfHeight: pageRef.view[3] - pageRef.view[1], transform: viewport.transform });
      }
      if (!cancelled && generation === pdfLoadGeneration.current) {
        setPdfDocument(loadedPdf);
        setPageMeta(metas);
      } else {
        await loadedPdf.destroy();
      }
    };
    void loadPdfOnce().catch(() => {
      if (!cancelled && generation === pdfLoadGeneration.current) showToastRef.current('Unable to render the masked PDF preview.', 'error');
    });
    return () => {
      cancelled = true;
      loadingTask?.destroy();
      if (loadedPdf) void loadedPdf.destroy();
    };
  }, [previewAssetKey]);

  useEffect(() => {
    if (!pdfDocument || !pageMeta.length || pdfDocument.numPages !== pageMeta.length) return;
    let cancelled = false;
    const generation = ++canvasRenderGeneration.current;
    renderTasks.current.forEach((task) => task.cancel?.());
    renderTasks.current = [];
    const draw = async () => {
      for (const meta of pageMeta) {
        if (cancelled || generation !== canvasRenderGeneration.current) return;
        const canvas = canvasRefs.current[meta.page];
        if (!canvas) continue;
        const page = await pdfDocument.getPage(meta.page);
        const deviceScale = window.devicePixelRatio || 1;
        const viewport = page.getViewport({ scale: meta.scale * deviceScale, rotation: page.rotate, dontFlip: false });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        canvas.style.width = `${meta.width}px`;
        canvas.style.height = `${meta.height}px`;
        const task = page.render({ canvasContext: canvas.getContext('2d'), viewport });
        renderTasks.current.push(task);
        try { await task.promise; } catch (error: any) {
          if (error?.name !== 'RenderingCancelledException') throw error;
        }
      }
    };
    void draw().catch(() => {
      if (!cancelled && generation === canvasRenderGeneration.current) showToastRef.current('Unable to render the masked PDF preview.', 'error');
    });
    return () => {
      cancelled = true;
      renderTasks.current.forEach((task) => task.cancel?.());
      renderTasks.current = [];
    };
  }, [pdfDocument, pageMeta]);

  const sections = useMemo(() => {
    const map = new Map<string, ReviewVariable[]>();
    for (const variable of [...(template?.variables || [])].sort((a, b) => a.stepOrder - b.stepOrder)) {
      map.set(variable.section, [...(map.get(variable.section) || []), variable]);
    }
    return [...map.entries()].map(([title, variables]) => ({ title, variables }));
  }, [template?.variables]);
  const currentSection = sections.find((section) => section.title === activeSection) || sections[0];
  const currentSectionIndex = Math.max(0, sections.findIndex((section) => section.title === currentSection?.title));
  const unresolved = template?.candidates.filter((candidate) => candidate.requiresManualMapping) || [];
  const reviewBlocked = Boolean(template && (unresolved.length || template.variables.some((variable) => variable.occurrences.some((occurrence) => occurrence.requiresManualReview || !occurrence.reviewedByPartner))));

  const focusOccurrence = (occurrence: ReviewOccurrence) => {
    setActiveOccurrence(occurrence.id);
    pageRefs.current[occurrence.page]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const saveVariable = async (variable: ReviewVariable) => {
    setSaving(true);
    try {
      const response = await api.patch(`/templates/${template!.id}/review/variables/${variable.id}`, {
        key: variable.key, label: variable.label, type: variable.type, required: variable.required,
        section: variable.section, stepOrder: variable.stepOrder,
      });
      const saved = response.data?.variable || response.variable;
      setTemplate((current) => current ? { ...current, variables: current.variables.map((item) => item.id === variable.id ? saved : item) } : current);
      showToast('Field review changes saved.', 'success');
    } catch (error) { showToast(error instanceof Error ? error.message : 'Unable to save field.', 'error'); }
    finally { setSaving(false); }
  };

  const saveProgress = async () => {
    if (!template) return;
    setSaving(true);
    try {
      const response = await api.patch(`/templates/${template.id}/review/save-progress`, {
        variables: template.variables.map((variable) => ({
          id: variable.id, key: variable.key, label: variable.label, type: variable.type,
          required: variable.required, section: variable.section, stepOrder: variable.stepOrder,
        })),
      });
      const saved = response.data?.template || response.template;
      setTemplate((current) => current ? { ...current, ...saved } : current);
      showToast('Review progress saved.', 'success');
    } catch (error) { showToast(error instanceof Error ? error.message : 'Unable to save review progress.', 'error'); }
    finally { setSaving(false); }
  };

  const updateVariable = (id: string, patch: Partial<ReviewVariable>) => {
    setTemplate((current) => current ? { ...current, variables: current.variables.map((item) => item.id === id ? { ...item, ...patch } : item) } : current);
  };

  const confirmOccurrence = async (variable: ReviewVariable, occurrence: ReviewOccurrence) => {
    try {
      const response = await api.patch(`/templates/${template!.id}/review/occurrences/${occurrence.id}`, {
        page: occurrence.page, x: occurrence.x, y: occurrence.y, width: occurrence.width, height: occurrence.height,
        sourceText: occurrence.sourceText, reviewedByPartner: true,
        safeReplacementConfirmed: occurrence.riskType ? true : occurrence.safeReplacementConfirmed,
      });
      const saved = response.data?.occurrence || response.occurrence;
      setTemplate((current) => current ? { ...current, variables: current.variables.map((item) => item.id === variable.id ? { ...item, occurrences: item.occurrences.map((entry) => entry.id === saved.id ? saved : entry) } : item) } : current);
    } catch (error) { showToast(error instanceof Error ? error.message : 'Unable to confirm mapping.', 'error'); }
  };

  const editOccurrence = async (variable: ReviewVariable, occurrence: ReviewOccurrence) => {
    const values = ['page', 'x', 'y', 'width', 'height'].map((name) => window.prompt(`Partner-confirmed ${name}`, String(occurrence[name as keyof ReviewOccurrence])));
    if (values.some((value) => value === null)) return;
    const [page, x, y, width, height] = values.map(Number);
    if (![page, x, y, width, height].every(Number.isFinite) || page < 1 || x < 0 || y < 0 || width <= 0 || height <= 0) {
      showToast('Enter valid page and positive coordinates.', 'warning');
      return;
    }
    try {
      const response = await api.patch(`/templates/${template!.id}/review/occurrences/${occurrence.id}`, {
        page, x, y, width, height, sourceText: occurrence.sourceText,
        reviewedByPartner: false, safeReplacementConfirmed: false,
      });
      const saved = response.data?.occurrence || response.occurrence;
      setTemplate((current) => current ? { ...current, variables: current.variables.map((item) => item.id === variable.id ? { ...item, occurrences: item.occurrences.map((entry) => entry.id === saved.id ? saved : entry) } : item) } : current);
      showToast('Coordinates updated. Confirm the mapping again.', 'info');
    } catch (error) { showToast(error instanceof Error ? error.message : 'Unable to edit mapping.', 'error'); }
  };

  const manualMapCandidate = async (candidate: ReviewCandidate) => {
    if (!template) return;
    const key = window.prompt('Manual field key', candidate.sourceText.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'mapped_field');
    const label = window.prompt('Manual field label', candidate.sourceText);
    if (!key || !label) return;
    try {
      await api.post(`/templates/${template.id}/review/candidates/${candidate.candidateId}/map`, {
        key, label, type: 'text', required: true, section: activeSection || 'General', stepOrder: currentSectionIndex,
      });
      await loadReview();
      showToast('Candidate mapped. Review its occurrence before activation.', 'info');
    } catch (error) { showToast(error instanceof Error ? error.message : 'Unable to map candidate.', 'error'); }
  };

  const mergeSelected = async () => {
    if (!template || selectedVariables.length < 2) return;
    const first = template.variables.find((variable) => variable.id === selectedVariables[0]);
    if (!first) return;
    const key = window.prompt('Merged field key', first.key);
    const label = window.prompt('Merged field label', first.label);
    if (!key || !label) return;
    try {
      await api.post(`/templates/${template.id}/review/merge`, { variableIds: selectedVariables, key, label, type: 'multiline', required: first.required, section: first.section, stepOrder: first.stepOrder });
      setSelectedVariables([]);
      await loadReview();
      showToast('Fields merged. Confirm the new occurrence before activation.', 'info');
    } catch (error) { showToast(error instanceof Error ? error.message : 'Unable to merge fields.', 'error'); }
  };

  const splitVariable = async (variable: ReviewVariable) => {
    if (!template) return;
    const occurrence = variable.occurrences[0];
    const lines = occurrence?.sourceText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean) || [];
    if (!occurrence || lines.length < 2) { showToast('This field has no preserved multiline boundary to split.', 'warning'); return; }
    const lineHeight = occurrence.height / lines.length;
    try {
      await api.post(`/templates/${template.id}/review/variables/${variable.id}/split`, {
        splits: lines.map((sourceText, index) => ({
          key: `${variable.key}Part${index + 1}`, label: `${variable.label} — Part ${index + 1}`, type: 'text', required: variable.required,
          section: variable.section, stepOrder: variable.stepOrder, page: occurrence.page, x: occurrence.x,
          y: occurrence.y + lineHeight * index, width: occurrence.width, height: lineHeight, sourceText,
        })),
      });
      await loadReview();
      showToast('Field split. Confirm each new occurrence before activation.', 'info');
    } catch (error) { showToast(error instanceof Error ? error.message : 'Unable to split field.', 'error'); }
  };

  const activate = async () => {
    if (!template || reviewBlocked || activating) return;
    setActivating(true);
    try {
      const response = await api.post(`/templates/${template.id}/activate`);
      const activated = response.data?.template || response.template;
      if (activated?.status !== 'active' || activated?.processingStatus !== 'active') {
        throw new Error('Activation did not complete on the server. Please refresh and try again.');
      }
      showToast('Template activated.', 'success');
      // Refresh global templates state BEFORE navigating so DocumentGenerator
      // receives the activated record and does not show a blank page.
      await refreshTemplates();
      setActiveTab('document_generator');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Activation was blocked.', 'error');
    } finally {
      setActivating(false);
    }
  };

  if (!selectedTemplateId) return <div className="p-8">Select a PDF template to review.</div>;
  if (loading || !template) return <div className="h-full flex items-center justify-center gap-3"><Loader2 className="animate-spin" /> Loading Partner Review…</div>;
  if (template.processingStatus === 'pending' || template.processingStatus === 'processing') {
    return <div className={`h-full flex items-center justify-center p-8 ${theme === 'dark' ? 'bg-slate-950' : 'bg-[#F4F6F8]'}`}>
      <div className="w-full max-w-xl rounded-2xl border border-blue-200 dark:border-blue-900/50 bg-white dark:bg-slate-900 shadow-xl p-8 text-center">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-950/40"><Loader2 className="h-8 w-8 animate-spin text-blue-600 dark:text-blue-400" /></div>
        <p className="text-[10px] uppercase tracking-[0.18em] font-bold text-blue-600 dark:text-blue-400">PDF template processing</p>
        <h1 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">Preparing your template</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{statusText[template.processingStatus] || 'Processing your PDF…'}</p>
        <div className="mt-7 grid grid-cols-3 gap-2 text-[11px] text-slate-500 dark:text-slate-400"><div className="rounded-lg bg-blue-50 dark:bg-blue-950/30 px-2 py-3 text-blue-700 dark:text-blue-300">1. PDF received</div><div className="rounded-lg bg-blue-50 dark:bg-blue-950/30 px-2 py-3 text-blue-700 dark:text-blue-300">2. Extracting text</div><div className="rounded-lg bg-slate-50 dark:bg-slate-800 px-2 py-3">3. Review ready</div></div>
        <p className="mt-6 text-xs text-slate-400">This page updates automatically. Please keep it open while processing completes.</p>
      </div>
    </div>;
  }
  if (template.processingStatus === 'failed') {
    return <div className={`h-full flex items-center justify-center p-8 ${theme === 'dark' ? 'bg-slate-950' : 'bg-[#F4F6F8]'}`}>
      <div className="w-full max-w-xl rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-white dark:bg-slate-900 shadow-xl p-8">
        <div className="flex items-start gap-4"><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-50 dark:bg-rose-950/40"><AlertCircle className="h-6 w-6 text-rose-600" /></div><div><p className="text-[10px] uppercase tracking-[0.18em] font-bold text-rose-600">PDF processing failed</p><h1 className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">We could not prepare this template</h1></div></div>
        <div className="mt-6 rounded-xl border border-rose-100 dark:border-rose-900/40 bg-rose-50/70 dark:bg-rose-950/20 p-4"><p className="text-xs font-semibold text-rose-800 dark:text-rose-300">Error details</p><p className="mt-2 whitespace-pre-wrap break-words text-xs text-rose-700 dark:text-rose-400">{template.processingError || 'The processing service did not return a detailed error.'}</p></div>
        <button type="button" onClick={() => setActiveTab('template_studio')} className="mt-6 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200">Back to Template Studio</button>
      </div>
    </div>;
  }
  if (!currentSection && template.processingStatus !== 'review_ready' && template.processingStatus !== 'manual_mapping_required') return <div className="p-8">{statusText[template.processingStatus || 'pending'] || 'Processing…'}</div>;

  return (
    <div className={`h-full flex flex-col ${theme === 'dark' ? 'bg-slate-950 text-white' : 'bg-[#F4F6F8] text-[#171717]'}`}>
      <div className="shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="px-6 py-4 flex items-center justify-between">
          <div><p className="text-[10px] uppercase tracking-widest text-blue-600 font-bold">Partner Review · PDF Template</p><h1 className="text-xl font-bold">{template.name}</h1><p className="text-xs text-slate-500">{statusText[template.processingStatus || 'pending']}</p></div>
          <div className="flex gap-2"><button onClick={() => setActiveTab('template_studio')} className="px-3 py-2 border rounded-lg text-xs"><X size={14} className="inline mr-1" />Exit</button><button onClick={() => void saveProgress()} disabled={saving || template.processingStatus === 'active'} className="px-3 py-2 border rounded-lg text-xs disabled:opacity-40">Save Progress</button><button onClick={() => void activate()} disabled={reviewBlocked || template.processingStatus === 'active' || activating} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold disabled:opacity-40 flex items-center gap-1.5">{activating ? <><Loader2 size={13} className="animate-spin" />Activating…</> : 'Confirm & Activate'}</button></div>
        </div>
        <div className="px-6 flex overflow-x-auto">{sections.map((section, index) => <button key={section.title} onClick={() => setActiveSection(section.title)} className={`px-5 py-3 text-sm font-semibold border-b-2 ${section.title === currentSection?.title ? 'border-blue-600 text-blue-600' : index < currentSectionIndex ? 'text-emerald-600 border-transparent' : 'text-slate-500 border-transparent'}`}>{index < currentSectionIndex && <CheckCircle2 size={14} className="inline mr-1" />}{section.title}</button>)}</div>
        <div className="h-1 bg-slate-100"><div className="h-full bg-blue-600 transition-all" style={{ width: `${sections.length ? ((currentSectionIndex + 1) / sections.length) * 100 : 0}%` }} /></div>
      </div>

      <div className="flex-1 flex min-h-0">
        <div className="w-[480px] shrink-0 overflow-y-auto bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 p-6">
          <div className="flex justify-between items-center mb-5"><div><span className="text-xs text-blue-600 font-bold uppercase">Step {currentSectionIndex + 1} of {sections.length}</span><h2 className="text-xl font-bold">{currentSection?.title || 'Review'}</h2></div><span className="text-xs text-slate-500">{Math.round(((currentSectionIndex + 1) / Math.max(1, sections.length)) * 100)}% Complete</span></div>
          {unresolved.length > 0 && <div className="mb-5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs"><ShieldAlert size={15} className="inline mr-1" />{unresolved.length} unresolved candidate(s) require manual mapping.{unresolved.map((candidate) => <div key={candidate.candidateId} className="mt-2 flex items-center justify-between gap-2"><span className="truncate" title={candidate.sourceText}>{candidate.sourceText}</span><button onClick={() => void manualMapCandidate(candidate)} className="shrink-0 px-2 py-1 rounded bg-amber-700 text-white font-bold">Map candidate</button></div>)}</div>}
          <div className="space-y-5">{currentSection?.variables.map((variable) => <div key={variable.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-center gap-2"><input type="checkbox" checked={selectedVariables.includes(variable.id)} onChange={(event) => setSelectedVariables((current) => event.target.checked ? [...current, variable.id] : current.filter((id) => id !== variable.id))} /><span className="text-[10px] uppercase tracking-wider text-slate-400">Detected field</span><span className="ml-auto text-[10px] text-blue-600">AI {Math.round(variable.confidence * 100)}%</span></div>
            <input value={variable.label} onChange={(event) => updateVariable(variable.id, { label: event.target.value })} className="w-full px-3 py-2 rounded-lg border bg-transparent text-sm font-semibold" aria-label="Field label" />
            <div className="grid grid-cols-2 gap-2"><input value={variable.key} onChange={(event) => updateVariable(variable.id, { key: event.target.value })} className="px-3 py-2 rounded-lg border bg-transparent text-xs font-mono" aria-label="Field key" /><select value={variable.type} onChange={(event) => updateVariable(variable.id, { type: event.target.value as VariableType })} className="px-2 py-2 rounded-lg border bg-transparent text-xs"><option value="text">Text</option><option value="multiline">Multiline</option><option value="address">Address</option><option value="date">Date</option><option value="number">Number</option><option value="currency">Currency</option></select></div>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={variable.required} onChange={(event) => updateVariable(variable.id, { required: event.target.checked })} /> Required</label>
            <div className="flex gap-2"><button onClick={() => void saveVariable(variable)} disabled={saving} className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs"><Edit3 size={13} className="inline mr-1" />Save</button>{!(variable.candidateId || variable.type === 'multiline' || variable.occurrences.some((occurrence) => occurrence.sourceText.includes('\n'))) && <button onClick={() => void splitVariable(variable)} className="px-3 py-2 rounded-lg border text-xs"><GitBranch size={13} className="inline mr-1" />Split</button>}</div>
            {variable.occurrences.map((occurrence) => <div key={occurrence.id} className={`p-3 rounded-lg text-xs ${occurrence.reviewedByPartner ? 'bg-emerald-50 border border-emerald-200' : 'bg-amber-50 border border-amber-200'}`}><button onClick={() => focusOccurrence(occurrence)} className="text-left w-full"><strong>Occurrence · page {occurrence.page}</strong><p className="mt-1 whitespace-pre-wrap">{occurrence.sourceText}</p></button><div className="mt-2 flex gap-3"><button onClick={() => void editOccurrence(variable, occurrence)} className="text-xs font-bold text-blue-700"><Edit3 size={13} className="inline mr-1" />Edit mapping</button><button onClick={() => void confirmOccurrence(variable, occurrence)} className="text-xs font-bold text-emerald-700"><Check size={13} className="inline mr-1" />{occurrence.reviewedByPartner ? 'Reviewed' : 'Confirm mapping'}</button></div></div>)}
          </div>)}</div>
          {selectedVariables.length >= 2 && <button onClick={() => void mergeSelected()} className="mt-5 w-full px-4 py-3 rounded-lg bg-indigo-600 text-white text-xs font-bold"><GitMerge size={14} className="inline mr-1" />Merge selected fields</button>}
          <div className="flex justify-between mt-8 pt-5 border-t"><button disabled={currentSectionIndex <= 0} onClick={() => setActiveSection(sections[currentSectionIndex - 1]?.title || '')} className="px-3 py-2 border rounded-lg text-xs disabled:opacity-30"><ChevronLeft size={14} className="inline" />Back</button><button disabled={currentSectionIndex >= sections.length - 1} onClick={() => setActiveSection(sections[currentSectionIndex + 1]?.title || '')} className="px-3 py-2 bg-slate-900 text-white rounded-lg text-xs disabled:opacity-30">Next<ChevronRight size={14} className="inline" /></button></div>
        </div>

        <div className="flex-1 overflow-y-auto bg-[#e8e6e3] dark:bg-[#121316] p-6"><div className="mb-3 flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-wider">Live Agreement Preview</span><span className="text-xs px-2 py-1 rounded-full bg-emerald-100 text-emerald-700">PDF.js · Preview only</span></div>{!template.maskedPdfUrl ? <div className="h-64 flex items-center justify-center text-sm text-slate-500">Masked preview is not available yet.</div> : <div className="space-y-6">{pageMeta.map((meta) => <div key={meta.page} ref={(element) => { pageRefs.current[meta.page] = element; }} className="relative mx-auto bg-white shadow-lg" style={{ width: meta.width, height: meta.height }}><canvas ref={(element) => { canvasRefs.current[meta.page] = element; }} className="block" />{template.variables.flatMap((variable) => variable.occurrences.filter((occurrence) => occurrence.page === meta.page).map((occurrence) => <button key={occurrence.id} onClick={() => focusOccurrence(occurrence)} className={`absolute text-left overflow-hidden whitespace-pre-wrap break-words ${activeOccurrence === occurrence.id ? 'ring-2 ring-blue-600 bg-blue-100/40' : 'ring-1 ring-blue-300/60 bg-blue-50/10'}`} style={{ ...mapOccurrenceToViewport(occurrence, meta), fontSize: Math.max(7, 10 * meta.scale), color: '#1d4ed8' }}>{variable.occurrences.find((item) => item.id === occurrence.id)?.reviewedByPartner ? '' : 'Review: '}{variable.label}</button>))}</div>)}</div>}</div>
      </div>
    </div>
  );
};

export default TemplatePartnerReview;
