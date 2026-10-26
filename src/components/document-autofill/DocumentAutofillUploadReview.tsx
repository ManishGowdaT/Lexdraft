import React from 'react';
import { FileUp, ShieldCheck, X } from 'lucide-react';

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

const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 text-sm font-semibold disabled:opacity-50 dark:border-slate-600';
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
  title = 'Fill from a document', uploadLabel = 'Upload document', compact = false, iconOnly = false,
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
}) {
  const [open, setOpen] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [applying, setApplying] = React.useState(false);
  const [error, setError] = React.useState('');
  const [message, setMessage] = React.useState('');
  const [suggestions, setSuggestions] = React.useState<DocumentAutofillSuggestion[]>([]);
  const [selected, setSelected] = React.useState<Set<number>>(new Set());
  const fileRef = React.useRef<HTMLInputElement>(null);
  const dialogRef = React.useRef<HTMLElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const applyingRef = React.useRef(false);

  React.useEffect(() => {
    if (!open) return;
    const triggerElement = triggerRef.current;
    fileRef.current?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); if (!controllerRef.current && !applyingRef.current) setOpen(false); return; }
      if (event.key !== 'Tab') return;
      const focusable = [...(dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])') ?? [])].filter(node => node.offsetParent !== null);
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
  const close = () => { if (busy || applying) return; setOpen(false); setError(''); };
  const apply = async () => {
    const chosen = [...selected].sort((a, b) => a - b).map(index => suggestions[index]).filter(Boolean);
    const replacing = chosen.filter(item => !isEmpty(getCurrentValue(item)));
    if (replacing.length && !window.confirm(`Replace ${replacing.length} existing answer${replacing.length === 1 ? '' : 's'}? This will change those answers in the form.`)) return;
    applyingRef.current = true; setApplying(true); setError('');
    try {
      await onApply(chosen);
      setOpen(false); setFile(null); setSuggestions([]); setMessage('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The form changed. Reload it and review the document again.');
    } finally { applyingRef.current = false; setApplying(false); }
  };

  return <>
    {compact ? <button ref={triggerRef} type="button" disabled={disabled} aria-label={`${uploadLabel} — ${title}`} title={disabled ? 'Open an authorized, editable form to enable upload.' : title} onClick={() => setOpen(true)} className={iconOnly ? 'inline-flex h-8 w-8 min-h-8 shrink-0 items-center justify-center rounded-md border border-sky-200 bg-white text-sky-800 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-sky-800 dark:bg-slate-900 dark:text-sky-200 dark:hover:bg-slate-800' : 'inline-flex h-8 min-h-8 shrink-0 items-center justify-center gap-1.5 rounded-md border border-sky-200 bg-white px-2.5 text-xs font-semibold text-sky-900 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-sky-800 dark:bg-slate-900 dark:text-sky-100 dark:hover:bg-slate-800'}><FileUp size={iconOnly ? 14 : 13} aria-hidden="true" />{!iconOnly && uploadLabel}</button>
      : <div className="flex flex-col gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-sky-900 dark:bg-sky-950/40">
        <div className="flex gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-sky-800 dark:bg-slate-900 dark:text-sky-200"><FileUp size={19} aria-hidden="true" /></span><div><p className="font-semibold">{title}</p><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">We’ll suggest answers you can review before they’re added.</p></div></div>
        <button ref={triggerRef} type="button" disabled={disabled} onClick={() => setOpen(true)} className={`${button} bg-white dark:bg-slate-900`}>{uploadLabel}</button>
      </div>}
    {open && <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4" onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
      <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="document-autofill-title" aria-describedby="document-autofill-description" className="max-h-[92dvh] w-full max-w-2xl overflow-hidden rounded-t-2xl bg-white shadow-2xl dark:bg-slate-900">
        <header className="flex items-start justify-between gap-3 border-b border-slate-200 p-5 dark:border-slate-700"><div><h3 id="document-autofill-title" className="text-lg font-semibold">{title}</h3><p id="document-autofill-description" className="mt-1 text-sm text-slate-500">LexDraft does not attach the uploaded file to your request.</p></div><button type="button" disabled={applying} className={button} aria-label="Close upload dialog" onClick={close}><X size={17} aria-hidden="true" /></button></header>
        <div className="max-h-[calc(92dvh-150px)] space-y-4 overflow-y-auto p-5">
          <label className="block text-sm font-medium">Choose a file<input ref={fileRef} type="file" accept=".pdf,.docx,.png,.jpg,.jpeg,.webp,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg,image/webp,text/plain" disabled={busy} onChange={event => { setFile(event.target.files?.[0] ?? null); setSuggestions([]); setMessage(''); setError(''); }} className="mt-2 block min-h-11 w-full rounded-lg border border-slate-300 p-2 text-sm dark:border-slate-600" /></label>
          <p className="text-xs text-slate-500">PDF, Word (.docx), PNG, JPG, WEBP, or TXT · up to 12 MB. Scanned files need readable text. Word macro files (.doc/.docm) aren’t supported.</p>
          <div className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300"><ShieldCheck size={16} className="mt-0.5 shrink-0" aria-hidden="true" /><p>LexDraft processes the upload in memory and does not store a document copy. Images and scanned PDF pages are sent to your organization’s configured OCR service; its retention follows that service’s policy. Suggestions are never applied automatically.</p></div>
          {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
          {busy && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">Reading the document securely in memory…</p>}
          {message && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{message}</p>}
          {suggestions.length > 0 && <div className="space-y-2"><h4 className="font-semibold">Review suggested answers</h4><p className="text-xs text-slate-500">Select the values you want to use. Existing answers are unchecked and need an additional confirmation to replace.</p>{suggestions.map((item, index) => {
            const existing = getCurrentValue(item); const field = getField(fields, item.fieldId);
            return <label key={`${item.fieldId}-${item.path.join('.')}-${index}`} className="flex cursor-pointer gap-3 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700"><input type="checkbox" checked={selected.has(index)} onChange={event => setSelected(previous => { const next = new Set(previous); if (event.target.checked) next.add(index); else next.delete(index); return next; })} className="mt-1 h-4 w-4" /><span className="min-w-0"><span className="block font-medium">{item.label}{field?.required ? ' · Required' : ''}</span><span className="mt-1 block break-words">Suggested: <strong>{String(item.value)}</strong></span>{!isEmpty(existing) && <span className="mt-1 block text-amber-800 dark:text-amber-300">Current answer: {String(existing)}</span>}<span className="mt-1 block text-xs text-slate-500">From: {item.sourceExcerpt}</span></span></label>;
          })}</div>}
        </div>
        <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-200 p-4 dark:border-slate-700">{busy ? <button type="button" className={button} onClick={cancelRead}>Cancel reading</button> : suggestions.length ? <><button type="button" className={button} disabled={applying} onClick={close}>Cancel</button><button type="button" className={`${button} bg-sky-700 text-white`} disabled={selected.size === 0 || applying} onClick={() => void apply()}>{applying ? 'Verifying access…' : `Apply selected answers (${selected.size})`}</button></> : <><button type="button" className={button} onClick={close}>Cancel</button><button type="button" className={`${button} bg-sky-700 text-white`} disabled={!file} onClick={() => void extract()}>Read document</button></>}</footer>
      </section>
    </div>}
  </>;
}
