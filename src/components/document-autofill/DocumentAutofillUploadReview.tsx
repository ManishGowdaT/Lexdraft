import React from 'react';
import { FileUp, FileText, LoaderCircle, PencilLine, ShieldCheck, X, Check } from 'lucide-react';

export interface DocumentAutofillSuggestion {
  path: (string | number)[];
  fieldId: string;
  label: string;
  value: string | number | boolean;
  sourceExcerpt: string;
  confidence: number;
  partyTarget?: { scopeId: string; instanceId: string };
}
export interface DocumentAutofillFieldDescriptor {
  id: string;
  label: string;
  required?: boolean;
  children?: DocumentAutofillFieldDescriptor[];
}
export interface DocumentAutofillExtractionResult {
  suggestions: DocumentAutofillSuggestion[];
  message?: string;
}

const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-smoke bg-canvas-white px-4 text-sm font-semibold text-charcoal transition-colors hover:bg-paper-mist focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-charcoal disabled:cursor-not-allowed disabled:opacity-50';
const isEmpty = (value: unknown) => value === undefined || value === null || typeof value === 'string' && !value.trim();
function getField(fields: DocumentAutofillFieldDescriptor[], id: string): DocumentAutofillFieldDescriptor | undefined {
  for (const field of fields) {
    if (field.id === id) return field;
    const child = getField(field.children ?? [], id);
    if (child) return child;
  }
  return undefined;
}

/** Shared accessible upload/review UI. Workflow-specific authorization and API calls stay with its caller. */
export function DocumentAutofillUploadReview({
  fields, disabled, getCurrentValue, onExtract, onApply,
  title = 'Fill from a document', uploadLabel = 'Upload document', compact = false, onManual,
}: {
  fields: DocumentAutofillFieldDescriptor[];
  disabled: boolean;
  getCurrentValue: (suggestion: DocumentAutofillSuggestion) => unknown;
  onExtract: (file: File, signal: AbortSignal) => Promise<DocumentAutofillExtractionResult>;
  onApply: (suggestions: DocumentAutofillSuggestion[]) => void | Promise<void>;
  title?: string;
  uploadLabel?: string;
  compact?: boolean;
  iconOnly?: boolean;
  onManual?: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [applying, setApplying] = React.useState(false);
  const [error, setError] = React.useState('');
  const [message, setMessage] = React.useState('');
  const [suggestions, setSuggestions] = React.useState<DocumentAutofillSuggestion[]>([]);
  const [selected, setSelected] = React.useState<Set<number>>(new Set());
  const [appliedCount, setAppliedCount] = React.useState(0);
  const [confirmReplacing, setConfirmReplacing] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const browseRef = React.useRef<HTMLButtonElement>(null);
  const dialogRef = React.useRef<HTMLElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const applyingRef = React.useRef(false);

  React.useEffect(() => {
    if (!open) return;
    const triggerElement = triggerRef.current;
    browseRef.current?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); if (!controllerRef.current && !applyingRef.current) setOpen(false); return; }
      if (event.key !== 'Tab') return;
      const focusable = [...(dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled):not([type="file"]), summary, [tabindex]:not([tabindex="-1"])') ?? [])].filter(node => node.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0]; const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', keydown);
    return () => { document.removeEventListener('keydown', keydown); triggerElement?.focus(); };
  }, [open]);

  const extract = async () => {
    if (!file) { setError('Choose a document first.'); return; }
    if (!/\.(pdf|docx|png|jpe?g|webp|txt)$/i.test(file.name)) { setError('Choose a PDF, DOCX, PNG, JPG, WEBP or TXT file. DOC and DOCM files are not supported.'); return; }
    if (file.size > 12 * 1024 * 1024) { setError('This file is larger than 12 MB. Choose a smaller file.'); return; }
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await onExtract(file, controller.signal);
      if (controller.signal.aborted) return;
      setSuggestions(result.suggestions);
      setSelected(new Set(result.suggestions.flatMap((item, index) => isEmpty(getCurrentValue(item)) ? [index] : [])));
      setMessage(result.message ?? `${result.suggestions.length} possible ${result.suggestions.length === 1 ? 'answer' : 'answers'} found. Review every answer before applying.`);
    } catch (cause) {
      if (controller.signal.aborted || cause instanceof DOMException && cause.name === 'AbortError') return;
      setError(cause instanceof Error ? cause.message : 'We could not read this document. Your answers have not changed.');
    } finally {
      if (controllerRef.current === controller) { controllerRef.current = null; setBusy(false); }
    }
  };
  const cancelRead = () => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setBusy(false);
    setOpen(false);
  };
  const close = () => { if (busy || applying) return; setOpen(false); setError(''); setConfirmReplacing(false); };
  const apply = async () => {
    const chosen = [...selected].sort((a, b) => a - b).map(index => suggestions[index]).filter(Boolean);
    const replacing = chosen.filter(item => !isEmpty(getCurrentValue(item)));
    if (replacing.length && !confirmReplacing) { setConfirmReplacing(true); return; }
    applyingRef.current = true; setApplying(true); setError('');
    try {
      await onApply(chosen);
      setOpen(false); setFile(null); setSuggestions([]); setMessage(''); setAppliedCount(chosen.length); setConfirmReplacing(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The form changed. Reload it and review the document again.');
    } finally { applyingRef.current = false; setApplying(false); }
  };

  const fillManually = () => {
    if (onManual) { onManual(); return; }
    // Find the closest party/input region, never another person's fields or the preview.
    let region = triggerRef.current?.parentElement;
    while (region && region !== document.body) {
      const input = region.querySelector<HTMLElement>('input:not([type="file"]):not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled)');
      if (input) { input.focus({ preventScroll: true }); input.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
      region = region.parentElement;
    }
  };
  const chooseFile = (next: File | null) => {
    if (busy || applying) return;
    setFile(next); setSuggestions([]); setSelected(new Set()); setMessage(''); setError(''); setAppliedCount(0); setConfirmReplacing(false);
    if (next && !/\.(pdf|docx|png|jpe?g|webp|txt)$/i.test(next.name)) setError('Choose a PDF, DOCX, PNG, JPG, WEBP or TXT file. DOC and DOCM files are not supported.');
    else if (next && next.size > 12 * 1024 * 1024) setError('This file is larger than 12 MB. Choose a smaller file.');
  };
  const primaryButton = `${button} !border-charcoal !bg-charcoal !text-canvas-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-charcoal disabled:cursor-not-allowed`;
  const choices = <div role="group" aria-label={`Choose how to enter details — ${title}`} className="inline-flex max-w-full flex-wrap items-center gap-2 normal-case tracking-normal">
    <button ref={triggerRef} type="button" disabled={disabled} aria-label={`${uploadLabel} — ${title}`} onClick={() => { setAppliedCount(0); setOpen(true); }} className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-charcoal bg-charcoal px-3 text-xs font-semibold text-white shadow-sm transition-colors hover:border-[#34312e] hover:bg-[#34312e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-charcoal disabled:cursor-not-allowed disabled:opacity-50"><FileUp size={14} aria-hidden="true" />Upload</button>
    <span aria-hidden="true" className="text-xs text-steel dark:text-slate-400">or</span>
    <button type="button" disabled={disabled} aria-label={`Fill manually — ${title}`} onClick={fillManually} className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-smoke bg-canvas-white px-3 text-xs font-semibold text-charcoal hover:bg-paper-mist focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-charcoal disabled:opacity-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"><PencilLine size={14} aria-hidden="true" />Fill manually</button>
  </div>;
  const validFile = Boolean(file && /\.(pdf|docx|png|jpe?g|webp|txt)$/i.test(file.name) && file.size <= 12 * 1024 * 1024);
  return <>
    {compact ? <div className="flex flex-col items-start gap-1.5">{choices}{appliedCount > 0 && <span role="status" className="inline-flex items-center gap-1.5 rounded bg-green-50 px-2 py-1 text-xs font-medium text-green-800"><Check size={13} aria-hidden="true" />{appliedCount} {appliedCount === 1 ? 'detail' : 'details'} added.</span>}</div>
      : <div className="flex flex-col gap-3 rounded-xl border border-smoke bg-paper-mist/50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700 dark:bg-slate-800/40">
        <div className="flex gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-smoke bg-white text-charcoal dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"><FileUp size={19} aria-hidden="true" /></span><div><p className="font-semibold">{title}</p><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">We’ll suggest answers you can review before they’re added.</p></div></div>
        {choices}
      </div>}
    {open && <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4" onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
      <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="document-autofill-title" className="flex h-auto max-h-[100dvh] w-full flex-col self-end overflow-hidden rounded-t-xl border-t border-ash bg-canvas-white text-charcoal shadow-2xl sm:max-h-[min(48rem,calc(100dvh-2rem))] sm:max-w-3xl sm:self-auto sm:rounded-xl sm:border">
        <header className="flex shrink-0 items-start justify-between gap-5 border-b border-ash px-5 py-4 sm:px-7 sm:py-5">
          <div className="min-w-0"><h3 id="document-autofill-title" className="text-lg font-semibold tracking-tight sm:text-xl">{title.replace(/^Fill /, 'Autofill ')}</h3></div>
          <button type="button" disabled={applying} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-steel transition hover:bg-paper-mist hover:text-charcoal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-charcoal disabled:opacity-50" aria-label="Close upload dialog" onClick={close}><X size={18} aria-hidden="true" /></button>
        </header>
        <div className="shrink-0 px-5 py-3 sm:px-7">
          <ol aria-label="Autofill steps" className="flex items-center text-xs font-medium">
            {['Upload', 'Review', 'Apply'].map((step, index) => {
              const current = applying ? 2 : suggestions.length ? 1 : 0;
              const label = busy && index === 0 ? 'Reading' : step;
              return <React.Fragment key={step}>{index > 0 && <li aria-hidden="true" className="mx-3 h-px flex-1 bg-ash sm:mx-5" />}<li aria-current={index === current ? 'step' : undefined} aria-label={index === current ? `Current step: ${label}` : label} className={`flex items-center gap-2 ${index === current ? 'text-charcoal' : index < current ? 'text-steel' : 'text-steel/70'}`}><span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] ${index === current ? 'bg-charcoal text-canvas-white' : index < current ? 'bg-paper-mist text-charcoal' : 'border border-ash'}`}>{busy && index === 0 ? <LoaderCircle size={13} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : index < current ? <Check size={12} aria-hidden="true" /> : index + 1}</span><span>{label}</span></li></React.Fragment>;
            })}
          </ol>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 pt-2 sm:px-7 sm:pb-6">
          <div onDragOver={event => { event.preventDefault(); if (!busy && !applying) setDragging(true); }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }} onDrop={event => { event.preventDefault(); setDragging(false); chooseFile(event.dataTransfer.files[0] ?? null); }} className={`transition-colors ${file ? 'mb-4' : `mb-4 flex min-h-[168px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-5 py-6 text-center ${dragging ? 'border-charcoal bg-paper-mist ring-2 ring-charcoal/10' : 'border-smoke bg-paper-mist/25 hover:bg-paper-mist/50'}`}`}>
            <label className="sr-only">Choose a file<input ref={fileRef} type="file" accept=".pdf,.docx,.png,.jpg,.jpeg,.webp,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg,image/webp,text/plain" disabled={busy || applying} onChange={event => chooseFile(event.target.files?.[0] ?? null)} /></label>
            {file ? <div className="flex min-w-0 items-center gap-3 border-y border-ash py-3 text-left"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-paper-mist text-charcoal"><FileText size={18} aria-hidden="true" /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-charcoal">{file.name}</p><p className="mt-0.5 text-xs text-steel">{file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / (1024 * 1024)).toFixed(1)} MB`}</p></div><button ref={browseRef} type="button" disabled={busy || applying} onClick={() => fileRef.current?.click()} className={`${button} min-h-9 shrink-0 px-3`}>Change file</button></div> : <><span className="mb-1 flex h-9 w-9 items-center justify-center rounded-md bg-canvas-white text-charcoal"><FileUp size={20} aria-hidden="true" /></span><button ref={browseRef} type="button" disabled={busy || applying} onClick={() => fileRef.current?.click()} className={`${primaryButton} min-h-9 px-4`}>Browse files</button><p className="pt-1 text-[11px] text-steel">PDF, DOCX, images or TXT · 12 MB max · DOC/DOCM unsupported</p></>}
          </div>
          {!suggestions.length && <details className="text-xs leading-relaxed text-steel"><summary className="flex cursor-pointer items-center gap-2 py-1 font-medium text-charcoal"><ShieldCheck size={15} aria-hidden="true" />Privacy</summary><p className="mt-2 pl-6">Files are processed in memory and aren’t attached to your request. OCR provider retention applies to images and scanned PDFs.</p></details>}
          {error && <p role="alert" className="border-l-2 border-rose-700 bg-rose-50/60 px-4 py-3 text-sm leading-relaxed text-rose-900">{error}</p>}
          {busy && <p role="status" className="flex items-center gap-3 border-y border-ash py-3 text-sm text-charcoal"><LoaderCircle size={17} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /><span><strong className="font-semibold">Reading document</strong><span className="ml-2 text-steel">Extracting details for this section…</span></span></p>}
          {message && !suggestions.length && !busy && <div role="status" className="border-y border-ash py-4"><p className="text-sm font-semibold">No details found</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" className={button} onClick={() => fileRef.current?.click()}>Choose another file</button><button type="button" className={button} onClick={() => { close(); fillManually(); }}>Fill manually</button></div></div>}
          {suggestions.length > 0 && <div className="mt-5"><div className="flex flex-wrap items-end justify-between gap-3 border-b border-ash pb-3"><h4 className="text-base font-semibold tracking-tight">Suggested answers</h4><div className="flex items-center gap-1 text-xs"><button type="button" onClick={() => { setSelected(new Set(suggestions.map((_, i) => i))); setConfirmReplacing(false); }} className="min-h-8 rounded px-2 font-medium text-charcoal hover:bg-paper-mist focus-visible:outline-2 focus-visible:outline-charcoal">Select all</button><span className="text-ash">/</span><button type="button" onClick={() => { setSelected(new Set()); setConfirmReplacing(false); }} className="min-h-8 rounded px-2 font-medium text-steel hover:bg-paper-mist focus-visible:outline-2 focus-visible:outline-charcoal">Clear</button></div></div>{suggestions.map((item, index) => {
            const existing = getCurrentValue(item); const field = getField(fields, item.fieldId);
            const updateValue = (value: string) => { setSuggestions(current => current.map((suggestion, suggestionIndex) => suggestionIndex !== index ? suggestion : { ...suggestion, value: typeof suggestion.value === 'number' ? (value === '' ? '' : Number(value)) : value })); setConfirmReplacing(false); };
            return <div key={`${item.fieldId}-${item.path.join('.')}-${index}`} className={`grid grid-cols-[20px_minmax(0,1fr)] gap-3 border-b border-ash px-1 py-4 sm:grid-cols-[20px_minmax(0,1fr)_auto] sm:gap-4 ${selected.has(index) ? 'bg-paper-mist/25' : ''}`}>
              <input type="checkbox" aria-label={`Include ${field?.label ?? item.label}`} checked={selected.has(index)} onChange={event => { setSelected(previous => { const next = new Set(previous); if (event.target.checked) next.add(index); else next.delete(index); return next; }); setConfirmReplacing(false); }} className="mt-1 h-4 w-4 accent-charcoal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-charcoal" />
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="text-sm font-medium text-charcoal">{field?.label ?? item.label.split(' / ').at(-1)}</span>{field?.required && <span className="font-mono text-[10px] uppercase tracking-wide text-steel">Required</span>}{!isEmpty(existing) && <span className={`font-mono text-[10px] uppercase tracking-wide ${selected.has(index) ? 'text-amber-800' : 'text-steel'}`}>{selected.has(index) ? 'Will replace' : 'Has answer'}</span>}</div>
                {typeof item.value === 'boolean' ? <label className="mt-2 inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={item.value} onChange={event => setSuggestions(current => current.map((suggestion, suggestionIndex) => suggestionIndex === index ? { ...suggestion, value: event.target.checked } : suggestion))} className="h-4 w-4 accent-charcoal focus-visible:outline-2" />Suggested value</label> : <div className="mt-2 flex min-w-0 items-baseline gap-2"><label htmlFor={`autofill-suggestion-${index}`} className="shrink-0 text-xs text-steel">Suggested</label><input id={`autofill-suggestion-${index}`} aria-label={`Suggested value for ${field?.label ?? item.label.split(' / ').at(-1)}`} type={typeof item.value === 'number' ? 'number' : 'text'} value={String(item.value)} onChange={event => updateValue(event.target.value)} className="min-w-0 flex-1 border-0 border-b border-ash bg-transparent px-0 py-1 text-sm font-medium text-charcoal outline-none transition-colors placeholder:text-steel focus:border-charcoal focus:ring-0" /></div>}
                {!isEmpty(existing) && <p className="mt-2 flex flex-wrap items-baseline gap-x-1.5 text-xs leading-relaxed"><span className="font-medium text-amber-800">Current answer</span><span className="text-amber-900">{String(existing)}</span><span className="text-amber-800">· select to replace</span></p>}
              </div>
            </div>;
          })}</div>}
        </div>
        <footer className="shrink-0 border-t border-ash bg-canvas-white px-5 py-3 sm:px-7 sm:py-4">
          {confirmReplacing && <div role="alert" className="mb-3 flex flex-col gap-2 border-l-2 border-amber-700 bg-amber-50/70 px-3 py-2.5 text-xs leading-relaxed text-amber-950 sm:flex-row sm:items-center sm:justify-between"><span>Selected answers will replace existing entries. Confirm only if these document values are correct.</span><button type="button" className="min-h-8 self-start rounded px-2 font-semibold underline underline-offset-2 sm:self-auto" onClick={() => setConfirmReplacing(false)}>Keep current answers</button></div>}
          <div className="flex flex-row items-center justify-end gap-2">{busy ? <button type="button" className={button} onClick={cancelRead}>Cancel reading</button> : suggestions.length ? <><button type="button" className={button} disabled={applying} onClick={close}>Cancel</button><button type="button" className={primaryButton} disabled={selected.size === 0 || applying} onClick={() => void apply()}>{applying ? 'Applying…' : confirmReplacing ? 'Confirm replacement' : `Apply ${selected.size} ${selected.size === 1 ? 'answer' : 'answers'}`}</button></> : <><button type="button" className={button} onClick={close}>Cancel</button><button type="button" className={primaryButton} disabled={!validFile} onClick={() => void extract()}>Read document</button></>}</div>
        </footer>
      </section>
    </div>}
  </>;
}
