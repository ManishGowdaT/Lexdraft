import React from 'react';
import { isIntakeFieldActive } from './intakeFormPolicy';
import type { FieldConstraints, FieldControl, Scalar } from '../../../shared/clientIntake/types';
import type { AnswerValue, IntakeAnswers } from '../../../shared/clientIntake/submission';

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
const input = 'mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-sky-700 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100';
/** Shared client-safe renderer. Preview values remain local and are never submitted by the builder. */
export function IntakeFormFields({ fields, answers, onChange, root = answers, row = answers }: {
  fields: IntakeFormField[]; answers: IntakeAnswers; onChange: (answers: IntakeAnswers) => void; root?: IntakeAnswers; row?: IntakeAnswers;
}) {
  const prefix = React.useId();
  return <div className="space-y-4">{fields.map((f, index) => {
    if (f.condition && !isIntakeFieldActive(f.condition, root, row)) return null;
    const id = `${prefix}-${index}`;
    const value = answers[f.id];
    const set = (v: AnswerValue) => onChange({ ...answers, [f.id]: v });
    const title = <>{f.label}{f.required ? <span className="ml-1 text-rose-700 dark:text-rose-300">*</span> : <span className="ml-2 text-xs font-normal text-slate-500">Optional</span>}</>;
    if (f.type === 'group') {
      const nested = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
      return <fieldset key={f.id} className="rounded-lg border border-slate-200 p-4 dark:border-slate-700"><legend className="px-1 text-sm font-semibold">{title}</legend><IntakeFormFields fields={f.children} answers={nested} root={root} row={row} onChange={set} /></fieldset>;
    }
    if (f.type === 'repeater') {
      const rows = Array.isArray(value) ? value : [];
      const max = f.constraints.maxItems ?? 100;
      return <fieldset key={f.id} className="space-y-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700"><legend className="px-1 text-sm font-semibold">{title}</legend>
        <p className="text-xs text-slate-500">Up to {max} entries{f.constraints.minItems ? ` · Minimum ${f.constraints.minItems} when supplied` : ''}</p>
        {rows.map((r, i) => <div key={r && typeof r === 'object' && !Array.isArray(r) && typeof r._rowId === 'string' ? r._rowId : i} className="space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50"><div className="flex items-center justify-between"><span className="text-xs font-medium">Entry {i + 1}</span><button type="button" aria-label={`Remove ${f.label} entry ${i + 1}`} onClick={() => set(rows.filter((_, n) => n !== i))} className="min-h-11 px-2 text-sm text-rose-700 dark:text-rose-300">Remove</button></div>
          {f.collection?.kind === 'scalar' ? <label className="block text-sm">{f.label} {i + 1}<input className={input} maxLength={2000} value={typeof r === 'string' ? r : ''} onChange={e => set(rows.map((v, n) => n === i ? e.target.value : v))} /></label>
            : <IntakeFormFields fields={f.children} answers={r && typeof r === 'object' && !Array.isArray(r) ? r : {}} root={root} row={r && typeof r === 'object' && !Array.isArray(r) ? r : {}} onChange={v => set(rows.map((old, n) => n === i ? v : old))} />}</div>)}
        <button type="button" disabled={rows.length >= max} onClick={() => set([...rows, f.collection?.kind === 'scalar' ? '' : { _rowId: crypto.randomUUID() }])} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm disabled:opacity-50 dark:border-slate-600">+ Add {f.label.toLowerCase()}</button>
      </fieldset>;
    }
    return <div key={f.id}><label htmlFor={id} className="block text-sm font-medium">{title}</label>
      {f.type === 'boolean' ? <select aria-required={f.required} id={id} className={input} value={value === true ? 'true' : value === false ? 'false' : ''} onChange={e => set(e.target.value === '' ? null : e.target.value === 'true')}><option value="">Choose an answer</option><option value="true">Yes</option><option value="false">No</option></select>
        : f.type === 'select' ? <select aria-required={f.required} id={id} className={input} value={typeof value === 'string' ? value : ''} onChange={e => set(e.target.value)}><option value="">Select an option</option>{f.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
          : f.type === 'multiline' ? <textarea aria-required={f.required} id={id} className={input} maxLength={f.constraints.maxLength ?? 2000} value={typeof value === 'string' ? value : ''} onChange={e => set(e.target.value)} />
            : <input aria-required={f.required} id={id} className={input} type={f.type === 'date' ? 'date' : ['number', 'currency'].includes(f.type) ? 'number' : 'text'} step={f.constraints.integer ? 1 : 'any'} min={f.constraints.min} max={f.constraints.max} maxLength={f.constraints.maxLength ?? 2000} value={typeof value === 'string' || typeof value === 'number' ? value : ''} onChange={e => set(['number', 'currency'].includes(f.type) ? e.target.value === '' ? null : Number(e.target.value) : e.target.value)} />}
      {f.helpText && <p className="mt-1 text-xs text-slate-500">{f.helpText}</p>}
    </div>;
  })}</div>;
}
