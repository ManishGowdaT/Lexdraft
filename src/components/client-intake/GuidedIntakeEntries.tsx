import React from 'react';
import { Plus, ChevronLeft, ChevronRight, Pencil, Trash2 } from 'lucide-react';
import type { AnswerValue, IntakeAnswers } from '../../../shared/clientIntake/submission';
import type { IntakeFormField } from './IntakeFormFields';
import { entryMessages } from './intakePresentation';

const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-sky-700 disabled:opacity-50 dark:border-slate-600';
export function GuidedIntakeEntries({ field, rows, root, onChange, children, showErrors, renderRowAction }: {
  field: IntakeFormField; rows: AnswerValue[]; root: IntakeAnswers; onChange: (rows: AnswerValue[]) => void;
  children: (row: AnswerValue, index: number, errors: string[]) => React.ReactNode; showErrors: boolean;
  renderRowAction?: (row: AnswerValue, index: number, fillManually: () => void) => React.ReactNode;
}) {
  const [selected, setSelected] = React.useState<string | number | null>(null);
  const [checked, setChecked] = React.useState(false);
  const [announcement, setAnnouncement] = React.useState('');
  const editor = React.useRef<HTMLDivElement>(null);
  const addButton = React.useRef<HTMLButtonElement>(null);
  const headingId = React.useId();
  const previousValidation = React.useRef(false);
  const manualRequested = React.useRef(false);
  const identity = (row: AnswerValue, index: number) => row && typeof row === 'object' && !Array.isArray(row) && typeof row._rowId === 'string' ? row._rowId : index;
  const index = rows.findIndex((row, i) => identity(row, i) === selected);
  const messages = entryMessages(field, rows, root);
  const unfinished = messages.filter(values => values.length).length;
  const nameField = field.children.find(child => child.type === 'text' && /name/i.test(child.label));
  const summary = (row: AnswerValue, i: number) => typeof row === 'string' ? row.trim() || `Entry ${i + 1}` : row && typeof row === 'object' && !Array.isArray(row) && nameField && typeof row[nameField.id] === 'string' ? String(row[nameField.id]) || `Entry ${i + 1}` : `Entry ${i + 1}`;
  const open = (i: number) => { setSelected(identity(rows[i], i)); setChecked(false); setAnnouncement(`Editing ${field.label}, entry ${i + 1} of ${rows.length}.`); };
  React.useEffect(() => {
    if (index < 0) return;
    const node = editor.current;
    node?.querySelector<HTMLElement>(manualRequested.current ? 'input, select, textarea' : 'h4')?.focus({ preventScroll: true });
    manualRequested.current = false;
    node?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [selected, index]);
  const fillManually = (i: number) => {
    if (i === index) { editor.current?.querySelector<HTMLElement>('input, select, textarea')?.focus(); return; }
    manualRequested.current = true; open(i);
  };
  const findMissing = () => {
    const next = messages.findIndex(values => values.length);
    if (next >= 0) { open(next); setChecked(true); requestAnimationFrame(() => editor.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); }
  };
  React.useEffect(() => {
    const requested = showErrors && !previousValidation.current;
    previousValidation.current = showErrors;
    if (!requested || selected !== null) return;
    const next = messages.findIndex(values => values.length);
    if (next >= 0) {
      setSelected(identity(rows[next], next)); setChecked(true);
      requestAnimationFrame(() => editor.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    }
    // Only respond to a new validation request, not to each keystroke/close.
  }, [showErrors, messages, rows, selected]);
  const max = field.constraints.maxItems ?? 100;
  const minimum = Math.max(field.required ? 1 : 0, field.constraints.minItems ?? 0);
  return <fieldset className="min-w-0 space-y-4 rounded-xl border border-slate-200 p-3 sm:p-4 dark:border-slate-700">
    <legend className="px-1 text-sm font-semibold">{field.label}{field.required && <><span aria-hidden="true"> *</span><span className="sr-only"> (required)</span></>}</legend>
    {field.helpText && <p className="text-sm text-slate-500">{field.helpText}</p>}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-sm font-semibold">{rows.length} {rows.length === 1 ? 'entry' : 'entries'} added · {unfinished} unfinished</p><p className="mt-1 text-xs text-slate-500">Edit one entry at a time. Up to {max} entries{minimum ? field.required ? ` · At least ${minimum} required` : ` · If added, include at least ${minimum}` : ''}.</p></div>
      <button ref={addButton} type="button" disabled={rows.length >= max} className={button} onClick={() => {
        const value: AnswerValue = field.collection?.kind === 'scalar' ? '' : { _rowId: crypto.randomUUID() };
        onChange([...rows, value]); setSelected(identity(value, rows.length)); setChecked(false); setAnnouncement(`Added entry ${rows.length + 1}. Fill its details below.`);
      }}><Plus size={15} aria-hidden="true" />Add {field.label.toLowerCase()}</button>
    </div>
    {rows.length < minimum && (field.required || rows.length > 0) && <p className="text-sm text-slate-600 dark:text-slate-300">Add {minimum - rows.length} more {minimum - rows.length === 1 ? 'entry' : 'entries'} to complete this section.</p>}
    {unfinished > 0 && <button type="button" className="min-h-11 text-left text-sm font-semibold text-sky-800 underline dark:text-sky-200" onClick={findMissing}>Find an unfinished entry</button>}
    {!rows.length ? <p className="rounded-lg bg-slate-50 p-4 text-sm dark:bg-slate-800">No entries yet. Choose “Add {field.label.toLowerCase()}” to begin. You can save a draft at any time.</p> : <ol aria-label={`${field.label} entries`} className="max-h-60 space-y-2 overflow-y-auto overscroll-contain rounded-lg border border-slate-200 p-2 dark:border-slate-700">{rows.map((row, i) => <li key={identity(row, i)} className={`flex min-w-0 items-center gap-2 rounded-lg px-3 py-2 ${i === index ? 'bg-sky-50 dark:bg-sky-950' : 'bg-slate-50 dark:bg-slate-800/50'}`}>
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{i + 1}. {summary(row, i)}</span><span className={`block text-xs ${messages[i].length ? 'text-amber-800 dark:text-amber-200' : 'text-emerald-800 dark:text-emerald-200'}`}>{messages[i].length ? `${messages[i].length} detail${messages[i].length === 1 ? '' : 's'} to check` : 'Ready for review'}</span></span>
      {i !== index && renderRowAction?.(row, i, () => fillManually(i))}
      <button type="button" aria-label={`Edit ${field.label} entry ${i + 1}`} aria-current={i === index ? 'true' : undefined} className={button} onClick={() => open(i)}><Pencil size={14} aria-hidden="true" /><span>Edit</span></button>
      <button type="button" aria-label={`Remove ${field.label} entry ${i + 1}`} className={`${button} text-rose-700 dark:text-rose-300`} onClick={() => {
        const populated = typeof row === 'string' ? row.trim() : row && typeof row === 'object' && Object.keys(row).some(key => key !== '_rowId');
        if (populated && !window.confirm('Remove this entry and its answers?')) return;
        onChange(rows.filter((_, n) => n !== i)); setSelected(null); setChecked(false); setAnnouncement(`Entry ${i + 1} removed. Other entries are unchanged.`); requestAnimationFrame(() => addButton.current?.focus());
      }}><Trash2 size={15} aria-hidden="true" /></button>
    </li>)}</ol>}
    <p role="status" aria-live="polite" className="sr-only">{announcement}</p>
    {index >= 0 && <div ref={editor} role="region" aria-labelledby={headingId} className="intake-entry-editor min-w-0 space-y-4 rounded-lg border border-slate-200 p-3 sm:p-4 dark:border-slate-700">
      <div className="flex flex-wrap items-center justify-between gap-2"><h4 id={headingId} tabIndex={-1} className="font-semibold outline-none">Editing entry {index + 1} of {rows.length}</h4><span className="text-xs text-slate-500">{summary(rows[index], index)}</span>{renderRowAction?.(rows[index], index, () => fillManually(index))}</div>
      <div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={index === 0} onClick={() => open(index - 1)}><ChevronLeft size={15} aria-hidden="true" />Previous entry</button><button type="button" className={button} disabled={index === rows.length - 1} onClick={() => open(index + 1)}>Next entry<ChevronRight size={15} aria-hidden="true" /></button></div>
      {children(rows[index], index, checked || showErrors ? messages[index] : [])}
      <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700"><p className="text-xs text-slate-500">Changes stay in this form. Use Save draft to keep them for later.</p><button type="button" className={button} onClick={() => {
        if (messages[index].length && !checked) { setChecked(true); setAnnouncement('Some details still need attention. You may fix them or close and return later.'); requestAnimationFrame(() => editor.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); return; }
        setSelected(null); setChecked(false); setAnnouncement('Entry closed. Your answers remain in this form.'); requestAnimationFrame(() => addButton.current?.focus());
      }}>{checked && messages[index].length ? 'Close and finish later' : 'Done with entry'}</button></div>
    </div>}
  </fieldset>;
}
