import React from 'react';
import { GuidedIntakeEntries } from './GuidedIntakeEntries';
import { isIntakeFieldActive } from './intakeFormPolicy';
import type { FieldConstraints, FieldControl, Scalar } from '../../../shared/clientIntake/types';
import type { AnswerValue, IntakeAnswers } from '../../../shared/clientIntake/submission';
import { validateInputValue } from '../../../shared/clientIntake/mapping';
import type { IntakeField } from '../../../shared/clientIntake/types';

export type FormCondition = { op: 'constant'; value: boolean }
  | { op: 'all' | 'any'; conditions: FormCondition[] }
  | { op: 'some'; fieldId: string; condition: FormCondition }
  | { op: 'truthy' | 'equals' | 'notEquals'; fieldId: string; scope: 'root' | 'row'; value?: Scalar };
export interface IntakeFormField {
  id: string; label: string; section: string; group: string; type: FieldControl; required: boolean;
  options: { value: string; label: string }[]; constraints: FieldConstraints;
  collection?: { kind: 'scalar' | 'object'; scalarControl?: 'text' }; condition?: FormCondition;
  helpText?: string; children: IntakeFormField[];
}
export interface IntakePartyUploadTarget { containerFieldId: string; instanceId: string; rowIndex?: number; onManual?: () => void }
const stableRowId = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const input = 'mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-sky-700 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100';
/** Shared client-safe renderer. Preview values remain local and are never submitted by the builder. */
export function IntakeFormFields({ fields, answers, onChange, root = answers, row = answers, compact = false, errors = [], labelPrefix = '', renderPartyUpload }: {
  fields: IntakeFormField[]; answers: IntakeAnswers; onChange: (answers: IntakeAnswers) => void; root?: IntakeAnswers; row?: IntakeAnswers; compact?: boolean; errors?: string[]; labelPrefix?: string;
  renderPartyUpload?: (target: IntakePartyUploadTarget) => React.ReactNode;
}) {
  const prefix = React.useId();
  const [touched, setTouched] = React.useState<Record<string, boolean>>({});
  return <div className={compact ? "grid min-w-0 gap-4 sm:grid-cols-2" : "space-y-4"}>{fields.map((f, index) => {
    if (f.condition && !isIntakeFieldActive(f.condition, root, row)) return null;
    const id = `${prefix}-${index}`;
    const value = answers[f.id];
    const path = labelPrefix + f.label;
    const fieldError = errors.find(error => error.startsWith(path + ' is required.') || error.startsWith(path + ':'))
      ?? (touched[f.id] ? (f.required && (value === undefined || value === null || typeof value === 'string' && !value.trim()) ? `${path} is required.` : validateInputValue({ ...f, control: f.type } as unknown as IntakeField, value)[0]) : undefined);
    const describedBy = [f.helpText ? id + '-help' : '', fieldError ? id + '-error' : ''].filter(Boolean).join(' ') || undefined;
    const accessibility = { 'aria-invalid': fieldError ? true : undefined, 'aria-describedby': describedBy };
    const set = (v: AnswerValue) => onChange({ ...answers, [f.id]: v });
    const title = <>{f.label}{f.required ? <><span aria-hidden="true" className="ml-1 text-rose-700 dark:text-rose-300">*</span><span className="sr-only"> (required)</span></> : <span className="ml-2 text-xs font-normal text-slate-500">Optional</span>}</>;
    if (f.type === 'group') {
      const nested = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
      return <fieldset key={f.id} className={`min-w-0 rounded-lg border border-slate-200 p-4 dark:border-slate-700 ${compact ? 'sm:col-span-2' : ''}`}><legend className="px-1 text-sm font-semibold">{title}</legend>{f.helpText && <p className="mb-3 text-xs text-slate-500">{f.helpText}</p>}{fieldError && <p className="mb-3 text-sm text-rose-700 dark:text-rose-300">{fieldError}</p>}<IntakeFormFields fields={f.children} answers={nested} root={root} row={row} compact={compact} errors={errors} labelPrefix={`${path} / `} onChange={set} renderPartyUpload={renderPartyUpload} /></fieldset>;
    }
    if (f.type === 'repeater') {
      const rows = Array.isArray(value) ? value : [];
      const max = f.constraints.maxItems ?? 100;
      if (compact) return <div key={f.id} className="min-w-0 sm:col-span-2">
        {fieldError && <p className="mb-2 text-sm text-rose-700 dark:text-rose-300">{fieldError}</p>}
        <GuidedIntakeEntries field={f} rows={rows} root={root} onChange={set} showErrors={errors.length > 0} renderRowAction={(entry, i, onManual) => { const rowAnswers = entry && typeof entry === 'object' && !Array.isArray(entry) ? entry : {}; return f.collection?.kind === 'scalar' ? renderPartyUpload?.({ containerFieldId: f.id, instanceId: `scalar-${i}`, rowIndex: i, onManual }) : stableRowId(rowAnswers._rowId) ? renderPartyUpload?.({ containerFieldId: f.id, instanceId: rowAnswers._rowId, rowIndex: i, onManual }) : null; }}>{(entry, i, entryErrors) => f.collection?.kind === 'scalar'
          ? <label className="block text-sm font-medium">{f.label} {i + 1}<input className={input} maxLength={2000} value={typeof entry === 'string' ? entry : ''} onChange={event => set(rows.map((old, n) => n === i ? event.target.value : old))} /></label>
          : <IntakeFormFields fields={f.children} answers={entry && typeof entry === 'object' && !Array.isArray(entry) ? entry : {}} root={root} row={entry && typeof entry === 'object' && !Array.isArray(entry) ? entry : {}} compact errors={entryErrors.map(message => labelPrefix + message)} labelPrefix={`${path} ${i + 1} / `} onChange={values => set(rows.map((old, n) => n === i ? values : old))} renderPartyUpload={renderPartyUpload} />}
        </GuidedIntakeEntries>
      </div>;
      return <fieldset key={f.id} id={`${id}-group`} className={`min-w-0 space-y-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700 ${compact ? 'sm:col-span-2' : ''}`}><legend className="px-1 text-sm font-semibold">{title}</legend>
        {fieldError && <p className="text-sm text-rose-700 dark:text-rose-300">{fieldError}</p>}
        {f.helpText && <p className="text-xs text-slate-500">{f.helpText}</p>}
        <p className="text-xs text-slate-500">Up to {max} entries{f.constraints.minItems ? ` · Minimum ${f.constraints.minItems} when supplied` : ''}</p>
        {rows.map((r, i) => {
          const rowAnswers = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
          const rowKey = typeof rowAnswers._rowId === 'string' ? rowAnswers._rowId : i;
          const nameField = f.children.find(child => child.type === 'text' && /name/i.test(child.label));
          const summary = typeof r === 'string' ? r : nameField && typeof rowAnswers[nameField.id] === 'string' && rowAnswers[nameField.id] ? rowAnswers[nameField.id] : Object.entries(rowAnswers).find(([key, value]) => key !== '_rowId' && typeof value === 'string' && value.trim())?.[1];
          const invalid = errors.some(error => error.startsWith(path + ' ' + (i + 1) + ' / '));
          const content = <div className="space-y-3 p-3">
            {stableRowId(rowAnswers._rowId) && renderPartyUpload?.({ containerFieldId: f.id, instanceId: rowAnswers._rowId })}
            <div className="flex justify-end"><button type="button" aria-label={`Remove ${f.label} entry ${i + 1}`} onClick={() => { if (!compact || !(typeof r === 'string' ? r.trim() : Object.keys(rowAnswers).some(key => key !== '_rowId')) || window.confirm('Remove this entry and its answers?')) { set(rows.filter((_, n) => n !== i)); if (compact) requestAnimationFrame(() => document.getElementById(id + '-add')?.focus()); } }} className="min-h-11 px-2 text-sm text-rose-700 dark:text-rose-300">Remove entry</button></div>
            {f.collection?.kind === 'scalar' ? <label className="block text-sm">{f.label} {i + 1}<input className={input} maxLength={2000} value={typeof r === 'string' ? r : ''} onChange={e => set(rows.map((v, n) => n === i ? e.target.value : v))} /></label>
              : <IntakeFormFields fields={f.children} answers={rowAnswers} root={root} row={rowAnswers} compact={compact} errors={errors} labelPrefix={`${path} ${i + 1} / `} onChange={v => set(rows.map((old, n) => n === i ? v : old))} renderPartyUpload={renderPartyUpload} />}
          </div>;
          return compact ? <details key={rowKey} className="group min-w-0 rounded-lg border border-slate-200 bg-slate-50 open:bg-white dark:border-slate-700 dark:bg-slate-800/50 dark:open:bg-slate-950" ref={node => { if (node) { if (invalid || !node.dataset.initialized && !summary) node.open = true; node.dataset.initialized = 'true'; } }}>
            <summary className="min-h-11 cursor-pointer break-words px-3 py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-sky-700">Entry {i + 1}{summary ? ' · ' + String(summary).slice(0, 70) : ' · Add details'}{invalid && <span className="ml-2 text-xs text-rose-700 dark:text-rose-300">Needs attention</span>}</summary>{content}
          </details> : <div key={rowKey} className="rounded-lg bg-slate-50 dark:bg-slate-800/50"><p className="px-3 pt-3 text-xs font-medium">Entry {i + 1}</p>{content}</div>;
        })}
        <button id={`${id}-add`} type="button" disabled={rows.length >= max} onClick={() => { set([...rows, f.collection?.kind === 'scalar' ? '' : { _rowId: crypto.randomUUID() }]); if (compact) requestAnimationFrame(() => { const entries = document.getElementById(id + '-group')?.querySelectorAll<HTMLDetailsElement>(':scope > details'); const last = entries?.[entries.length - 1]; last?.querySelector<HTMLElement>('input, select, textarea, summary')?.focus(); }); }} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm disabled:opacity-50 dark:border-slate-600">+ Add {f.label.toLowerCase()}</button>
      </fieldset>;
    }
    return <div key={f.id} onBlur={() => setTouched(previous => ({ ...previous, [f.id]: true }))} className={compact && f.type === 'multiline' ? 'min-w-0 sm:col-span-2' : compact && /\bage\b/i.test(f.label) ? 'min-w-0 sm:max-w-36' : 'min-w-0'}><div className="flex flex-wrap items-center justify-between gap-2"><label htmlFor={id} className="block text-sm font-medium">{title}</label>{renderPartyUpload?.({ containerFieldId: f.id, instanceId: 'singleton' })}</div>
      {f.type === 'boolean' ? <select {...accessibility} aria-required={f.required} id={id} className={input} value={value === true ? 'true' : value === false ? 'false' : ''} onChange={e => set(e.target.value === '' ? null : e.target.value === 'true')}><option value="">Choose an answer</option><option value="true">Yes</option><option value="false">No</option></select>
        : f.type === 'select' ? <select {...accessibility} aria-required={f.required} id={id} className={input} value={typeof value === 'string' ? value : ''} onChange={e => set(e.target.value)}><option value="">Select an option</option>{f.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
          : f.type === 'multiline' ? <textarea {...accessibility} aria-required={f.required} id={id} className={input} maxLength={f.constraints.maxLength ?? 2000} value={typeof value === 'string' ? value : ''} onChange={e => set(e.target.value)} />
            : <input {...accessibility} aria-required={f.required} id={id} className={input} type={f.type === 'date' ? 'date' : 'text'} inputMode={['number', 'currency'].includes(f.type) ? f.constraints.integer ? 'numeric' : 'decimal' : undefined} maxLength={f.constraints.maxLength ?? 2000} value={typeof value === 'string' || typeof value === 'number' ? value : ''} onChange={e => set(['number', 'currency'].includes(f.type) ? e.target.value === '' ? null : /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(e.target.value) && Number.isFinite(Number(e.target.value)) ? Number(e.target.value) : e.target.value : e.target.value)} />}
      {fieldError && <p id={`${id}-error`} className="mt-1 text-xs text-rose-700 dark:text-rose-300">{fieldError}</p>}
      {f.helpText && <p id={`${id}-help`} className="mt-1 text-xs text-slate-500">{f.helpText}</p>}
    </div>;
  })}</div>;
}
