import { NumericInput } from '../common/NumericInput';
import { agreementBlurValidation } from '../../utils/agreementBlurValidation';
import { agreementInputErrors } from '../../utils/agreementInputErrors';
import { useClientSubmissionPrefill } from '../../hooks/useClientSubmissionPrefill';
import { StaffPartyAutofillProvider, PartyUploadButton } from '../document-autofill/PartnerPartyAutofill';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, FileText, Plus, Save, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AssignedTaskClientMatterSummary } from './AssignedTaskClientMatterSummary';
import { MORTGAGE_DEED_TEMPLATE_ID, MORTGAGE_WIZARD_SECTIONS, validateMortgageWizardState, type MortgageQuestion, type MortgageWizardSection } from '../../config/agreements/mortgageDeedConfig';
import type { MortgageParty, MortgageWitness, MortgageWizardFieldId, MortgageWizardState, MortgageWizardStatePath } from '../../types/mortgageDeedWizardTypes';
import { compileMortgageDeed, getMortgageDeedClauseOrder } from '../../utils/MortgageDeedCompiler';
import { reducePreviewClauseLayout } from '../../utils/previewClauseState';
import { createMortgageWizardState, readMortgageStatePath, updateMortgageStatePath } from '../../utils/mortgageDeedWizardState';
import { updateAmountWords } from '../../../shared/amountToWords';
import { formatLongLegalDate } from '../../../shared/legalDate';

const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100';
const fieldDomId = (id: MortgageWizardFieldId) => `mortgage-field-${id.replaceAll('.', '-')}`;
const createClauseId = (): string => `mortgage-deed-clause-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
const MORTGAGE_IDENTITY_PAIRS: Record<string, string> = {
  'mortgagor.title': 'mortgagor.full_name',
  'mortgagor.relation_type': 'mortgagor.relation_name',
  'mortgagee.title': 'mortgagee.full_name',
  'mortgagee.relation_type': 'mortgagee.relation_name',
};

function stateValue(state: MortgageWizardState, question: MortgageQuestion): unknown {
  return readMortgageStatePath(state, question.statePath);
}

function controlValue(question: MortgageQuestion, value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function executionDateValue(state: MortgageWizardState): string {
  const month = /^\d{1,2}$/.test(state.execution.month)
    ? Number(state.execution.month)
    : MONTH_NAMES.findIndex(name => name.toLowerCase() === state.execution.month.trim().toLowerCase()) + 1;
  if (!state.execution.day || !state.execution.year || month < 1 || month > 12) return '';
  const iso = `${state.execution.year}-${String(month).padStart(2, '0')}-${String(state.execution.day).padStart(2, '0')}`;
  return formatLongLegalDate(iso) ? iso : '';
}

function MortgageField({
  question,
  state,
  error,
  onChange,
  onFocusField,
  paired = false,
}: {
  question: MortgageQuestion;
  state: MortgageWizardState;
  error?: string;
  onChange: (question: MortgageQuestion, value: string | number | null) => void;
  onFocusField: (field: MortgageWizardFieldId) => void;
  paired?: boolean;
}) {
  const id = fieldDomId(question.id);
  const errorId = `${id}-error`;
  const value = question.id === 'execution.day' ? executionDateValue(state) : controlValue(question, stateValue(state, question));
  const className = `${inputClass}${error ? ' border-rose-500 focus:border-rose-500 focus:ring-rose-500/20' : ''}`;
  const describedBy = [question.helpText ? `${id}-help` : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined;
  const common = {
    id,
    name: question.id,
    value,
    'aria-invalid': Boolean(error),
    'aria-required': question.required,
    'aria-describedby': describedBy,
    required: question.required,
    className,
    onFocus: () => onFocusField(question.id),
  };
  const stringChange = (next: string) => onChange(question, next);

  let control: React.ReactNode;
  if (question.controlType === 'yesno') {
    control = <div className="flex gap-2" role="group" aria-label={question.label}>
      {(['yes', 'no'] as const).map(choice => <button key={choice} type="button" aria-pressed={value === choice} onClick={() => stringChange(choice)} className={`rounded-lg border px-4 py-2 text-sm font-semibold ${value === choice ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}>{choice === 'yes' ? 'Yes' : 'No'}</button>)}
    </div>;
  } else if (question.controlType === 'select') {
    control = <select {...common} onChange={event => stringChange(event.target.value)}>
      <option value="">Select...</option>
      {question.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>;
  } else if (question.controlType === 'textarea') {
    control = <textarea {...common} rows={4} onChange={event => stringChange(event.target.value)} className={`${className} resize-y`} />;
  } else if (question.controlType === 'date') {
    control = <input {...common} type="date" onChange={event => stringChange(event.target.value)} />;
  } else if (question.controlType === 'number' || question.controlType === 'currency') {
    control = <NumericInput id={id} value={(stateValue(state, question) as number | string | null) ?? ''} className={className} onFocus={() => onFocusField(question.id)} onChange={next => onChange(question, next === '' ? null : next)} />;
  } else {
    control = <input {...common} type="text" onChange={event => stringChange(event.target.value)} />;
  }

  return <div data-question-id={question.id} className={`${paired ? 'min-w-0' : 'mb-5'}`}>
    <label htmlFor={id} className="mb-1 block text-sm font-semibold">{question.label}{question.required && <span aria-label="required" className="ml-1 text-rose-600">*</span>}</label>
    {question.helpText && <p id={`${id}-help`} className="mb-2 text-xs leading-relaxed text-slate-500">{question.helpText}</p>}
    {control}
    {error && <p id={errorId} role="alert" className="mt-1 text-xs text-rose-600">{error}</p>}
  </div>;
}

const MORTGAGE_TITLES = ['Sri.', 'Smt.', 'Mr.', 'Mrs.', 'Ms.'];
const MORTGAGE_RELATIONS = ['S/o.', 'W/o.', 'D/o.', 'C/o.'];

function mortgagePartyRows(state: MortgageWizardState, role: 'mortgagor' | 'mortgagee'): MortgageParty[] {
  const rows = role === 'mortgagor' ? state.mortgagors : state.mortgagees;
  if (rows?.length) return rows;
  return [{ ...(role === 'mortgagor' ? state.mortgagor : state.mortgagee), id: `${role}-1` }];
}

function mortgageValidationErrors(state: MortgageWizardState): Record<string, string> {
  const errors: Record<string, string> = {};
  validateMortgageWizardState(state).forEach(issue => { errors[issue.field] = issue.message; });
  (['mortgagor', 'mortgagee'] as const).forEach(role => {
    const rows = mortgagePartyRows(state, role);
    rows.slice(1).forEach((party, index) => {
      const rowIndex = index + 1;
      const root = `${role}s.${rowIndex}`;
      const fields: Array<[string, unknown, string]> = [
        ['title', party.title, 'Salutation'], ['full_name', party.fullName, 'Full name'],
        ['relation_type', party.relationType, 'Relation type'], ['relation_name', party.relationName, "Relative's name"],
        ['occupation', party.occupation, 'Occupation'], ['age_years', party.ageYears, 'Age'], ['address', party.address, 'Address'],
      ];
      fields.forEach(([name, value, label]) => {
        const key = `${root}.${name}`;
        if (value === null || value === undefined || String(value).trim() === '') errors[key] = `${label} is required.`;
      });
      if (party.ageYears !== null && (!Number.isInteger(party.ageYears) || party.ageYears <= 0)) errors[`${root}.age_years`] = 'Age must be a whole number greater than zero.';
    });
  });
  const witnesses = state.witnessEntries || [];
  witnesses.slice(2).forEach((witness, index) => {
    if (!witness.name.trim()) errors[`witnessEntries.${index + 2}.name`] = `Witness ${index + 3} name is required.`;
  });
  Object.assign(errors, agreementInputErrors('mortgage', state));
  return errors;
}

function MortgagePartyRepeater({
  role,
  values,
  errors,
  onChange,
  onFocusField,
}: {
  role: 'mortgagor' | 'mortgagee';
  values: MortgageParty[];
  errors: Record<string, string>;
  onChange: (values: MortgageParty[]) => void;
  onFocusField: (field: string) => void;
}) {
  const label = role === 'mortgagor' ? 'Mortgagor' : 'Mortgagee';
  const update = (index: number, changes: Partial<MortgageParty>) => onChange(values.map((party, rowIndex) => rowIndex === index ? { ...party, ...changes } : party));
  const remove = (index: number) => {
    const populated = Object.entries(values[index]).some(([key, value]) => key !== 'id' && value !== null && String(value).trim());
    if (populated && !window.confirm(`Remove ${label.toLowerCase()} ${index + 1} and their saved details?`)) return;
    if (values.length > 1) onChange(values.filter((_, rowIndex) => rowIndex !== index));
  };
  return <div className="space-y-4 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
    {values.map((party, index) => {
      const root = `${role}s.${index}`;
      const field = (name: string) => `${root}.${({ fullName: 'full_name', relationType: 'relation_type', relationName: 'relation_name', ageYears: 'age_years' } as Record<string, string>)[name] || name}`;
      const canonicalRoot = role;
      const errorFor = (key: keyof MortgageParty) => errors[field(String(key))] || (index === 0 ? errors[`${canonicalRoot}.${({ fullName: 'full_name', relationType: 'relation_type', relationName: 'relation_name', ageYears: 'age_years' } as Record<string, string>)[String(key)] || String(key)}`] : undefined);
      const text = (key: keyof MortgageParty, title: string, multiline = false) => <label className="block text-xs font-semibold">{title} *{multiline
        ? <textarea data-input-path={field(String(key))} rows={3} value={String(party[key] ?? '')} onFocus={() => onFocusField(field(String(key)))} onChange={event => update(index, { [key]: event.target.value })} className={`${inputClass} mt-1 resize-y ${errorFor(key) ? 'border-rose-500' : ''}`} aria-invalid={Boolean(errorFor(key))} />
        : <input data-input-path={field(String(key))} value={String(party[key] ?? '')} onFocus={() => onFocusField(field(String(key)))} onChange={event => update(index, { [key]: event.target.value })} className={`${inputClass} mt-1 ${errorFor(key) ? 'border-rose-500' : ''}`} aria-invalid={Boolean(errorFor(key))} />}{errorFor(key) && <span role="alert" className="mt-1 block text-xs font-normal text-rose-600">{errorFor(key)}</span>}</label>;
      return <fieldset key={party.id || `${role}-${index}`} className="space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-900/70">
        <legend className="sr-only">{label} {index + 1}</legend>
        <div className="flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-wide text-slate-500">{label} {index + 1}</span><PartyUploadButton scopeId={`${role}s`} instanceId={party.id} label={`${label} ${index + 1}`} />{values.length > 1 && <button type="button" aria-label={`Remove ${label.toLowerCase()} ${index + 1}`} onClick={() => remove(index)} className="text-slate-400 hover:text-rose-500"><Trash2 size={16} /></button>}</div>
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
          <label className="min-w-0 text-xs font-semibold">Salutation *<select value={party.title} onFocus={() => onFocusField(field('title'))} onChange={event => update(index, { title: event.target.value })} className={`${inputClass} mt-1 ${errorFor('title') ? 'border-rose-500' : ''}`}><option value="">Select...</option>{MORTGAGE_TITLES.map(title => <option key={title} value={title}>{title}</option>)}</select>{errorFor('title') && <span role="alert" className="mt-1 block text-xs font-normal text-rose-600">{errorFor('title')}</span>}</label>
          <div>{text('fullName', 'Full name')}</div>
        </div>
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
          <label className="min-w-0 text-xs font-semibold">Relation type *<select value={party.relationType} onFocus={() => onFocusField(field('relationType'))} onChange={event => update(index, { relationType: event.target.value })} className={`${inputClass} mt-1 ${errorFor('relationType') ? 'border-rose-500' : ''}`}><option value="">Select...</option>{MORTGAGE_RELATIONS.map(relation => <option key={relation} value={relation}>{relation}</option>)}</select>{errorFor('relationType') && <span role="alert" className="mt-1 block text-xs font-normal text-rose-600">{errorFor('relationType')}</span>}</label>
          <div>{text('relationName', "Relative's name")}</div>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(6rem,0.45fr)]"><label className="block text-xs font-semibold">{label} occupation *<input value={party.occupation} onFocus={() => onFocusField(field('occupation'))} onChange={event => update(index, { occupation: event.target.value })} className={`${inputClass} mt-1 ${errorFor('occupation') ? 'border-rose-500' : ''}`} />{errorFor('occupation') && <span role="alert" className="mt-1 block text-xs font-normal text-rose-600">{errorFor('occupation')}</span>}</label><label className="block min-w-0 text-xs font-semibold">{label} age (years) *<input type="number" min="1" step="1" value={party.ageYears ?? ''} onFocus={() => onFocusField(field('ageYears'))} onChange={event => update(index, { ageYears: event.target.value === '' ? null : Number(event.target.value) })} className={`${inputClass} mt-1 ${errorFor('ageYears') ? 'border-rose-500' : ''}`} />{errorFor('ageYears') && <span role="alert" className="mt-1 block text-xs font-normal text-rose-600">{errorFor('ageYears')}</span>}</label></div>
        <div>{text('address', `${label} address`, true)}</div>
      </fieldset>;
    })}
    <button type="button" onClick={() => onChange([...values, { id: `${role}-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`, title: '', fullName: '', relationType: '', relationName: '', occupation: '', ageYears: null, address: '' }])} className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400"><Plus size={15} /> Add {role}</button>
  </div>;
}

function MortgageWitnessRepeater({
  values,
  errors,
  onChange,
  onFocusField,
}: {
  values: MortgageWitness[];
  errors: Record<string, string>;
  onChange: (values: MortgageWitness[]) => void;
  onFocusField: (field: string) => void;
}) {
  return <div className="mb-5 space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
    <p className="text-xs text-slate-500">The two witness lines in the source deed are retained. You can add more witnesses if required.</p>
    {values.map((witness, index) => <div key={witness.id} className="flex items-end gap-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-900/70">
      <label className="min-w-0 flex-1 text-xs font-semibold">Witness {index + 1} name *<input value={witness.name} onFocus={() => onFocusField(`witnessEntries.${index}.name`)} onChange={event => onChange(values.map((row, rowIndex) => rowIndex === index ? { ...row, name: event.target.value } : row))} className={`${inputClass} mt-1 ${errors[`witnessEntries.${index}.name`] || (index === 0 && errors['witnesses.witness1_name']) || (index === 1 && errors['witnesses.witness2_name']) ? 'border-rose-500' : ''}`} aria-invalid={Boolean(errors[`witnessEntries.${index}.name`] || (index === 0 && errors['witnesses.witness1_name']) || (index === 1 && errors['witnesses.witness2_name']))} />{(errors[`witnessEntries.${index}.name`] || (index === 0 && errors['witnesses.witness1_name']) || (index === 1 && errors['witnesses.witness2_name'])) && <span role="alert" className="mt-1 block text-xs font-normal text-rose-600">{errors[`witnessEntries.${index}.name`] || errors[index === 0 ? 'witnesses.witness1_name' : 'witnesses.witness2_name']}</span>}</label>
      <PartyUploadButton scopeId="witnesses" instanceId={witness.id} label={`Witness ${index + 1}`} />{values.length > 2 && <button type="button" aria-label={`Remove witness ${index + 1}`} onClick={() => { if (witness.name.trim() && !window.confirm(`Remove witness ${index + 1} and their saved name?`)) return; onChange(values.filter((_, rowIndex) => rowIndex !== index)); }} className="mb-0.5 rounded-lg border border-slate-200 p-2 text-slate-500 hover:text-rose-600"><Trash2 size={16} /></button>}
    </div>)}
    <button type="button" onClick={() => onChange([...values, { id: `mortgage-witness-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`, name: '' }])} className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400"><Plus size={15} /> Add witness</button>
  </div>;
}

function reviewValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'Not entered';
  return String(value);
}

function sectionFields(section: MortgageWizardSection): readonly MortgageQuestion[] {
  return section.questions;
}

function sectionPreviewTarget(sectionId: MortgageWizardSection['id']): { fieldKey: string; targetText?: string } {
  switch (sectionId) {
    case 'execution': return { fieldKey: 'execution.day' };
    case 'mortgagor': return { fieldKey: 'mortgagor.full_name' };
    case 'mortgagee': return { fieldKey: 'mortgagee.full_name' };
    case 'propertyOwnership': return { fieldKey: 'property.acquisition_mode' };
    case 'loanRepayment': return { fieldKey: 'loan.purpose' };
    case 'propertySchedule': return { fieldKey: 'property.measurement', targetText: 'SCHEDULE' };
    case 'witnesses': return { fieldKey: 'witnesses.witness1_name', targetText: 'WITNESSES:' };
    case 'review': return { fieldKey: 'execution.day' };
  }
}

export const MortgageDeedWizard: React.FC = () => {
  const { clients, matters, tasks, selectedTaskId, theme, setActiveTab, generateDocument: generateBaseDocument, showToast, setSelectedDocumentId, setSelectedTaskId } = useApp();
  const assignedTask = selectedTaskId ? tasks.find(item => item.id === selectedTaskId) : undefined;
  const [state, setState] = useState<MortgageWizardState>(createMortgageWizardState);
  const stateRef = useRef(state);
  const clientPrefill = useClientSubmissionPrefill({ state, getState: () => stateRef.current, onApply: next => { stateRef.current = next; setState(next); setErrors({}); }, templateId: "tpl_simple_mortgage_deed", taskId: selectedTaskId, generateBaseDocument });
  const generateDocument = clientPrefill.generateDocument;

  const previewFrameRef = useRef<HTMLIFrameElement>(null);
  const formScrollRef = useRef<HTMLElement>(null);
  const mainScrollRef = useRef<HTMLElement>(null);
  const lastPreviewTargetRef = useRef<{ fieldKey: string; targetText?: string; smooth?: boolean; flash?: boolean } | null>(null);
  const pendingClauseFocusRef = useRef<string | null>(null);
  const [sectionIndex, setSectionIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [showMobileForm, setShowMobileForm] = useState(true);
  const [showPreview, setShowPreview] = useState(true);
  const [clientId, setClientId] = useState(assignedTask?.clientId || clients[0]?.id || '');
  const [matterId, setMatterId] = useState(assignedTask?.matterId || '');
  const [saving, setSaving] = useState(false);
  const availableMatters = useMemo(() => matters.filter(item => item.clientId === clientId && item.status === 'active'), [matters, clientId]);
  const sections = MORTGAGE_WIZARD_SECTIONS;
  const activeSection = sections[sectionIndex];
  const html = useMemo(() => compileMortgageDeed({ ...state, clauseLayout: stateRef.current.clauseLayout ?? state.clauseLayout }, { interactive: true }), [state, stateRef.current.clauseLayout]);
  stateRef.current = state.clauseLayout === stateRef.current.clauseLayout
    ? state
    : { ...state, clauseLayout: stateRef.current.clauseLayout ?? state.clauseLayout };

  useEffect(() => {
    if (!assignedTask) return;
    setClientId(assignedTask.clientId);
    setMatterId(assignedTask.matterId);
  }, [assignedTask?.id, assignedTask?.clientId, assignedTask?.matterId]);
  useEffect(() => { if (!clientId && clients[0]) setClientId(clients[0].id); }, [clients, clientId]);

  useEffect(() => {
    const listener = (event: MessageEvent) => {
      if (event.source !== previewFrameRef.current?.contentWindow) return;
      const action = event.data?.type === 'preview-clause-action' ? event.data.action : event.data?.type === 'preview-clause-edit' ? 'edit' : null;
      const clauseId = event.data?.clauseId;
      if (!['insert', 'delete', 'edit'].includes(action) || typeof clauseId !== 'string') return;
      const current = stateRef.current;
      const order = getMortgageDeedClauseOrder(current.clauseLayout);
      if (!order.includes(clauseId)) return;
      const baseLayout = { ...(current.clauseLayout || { inserted: [], deleted: [] }), order };
      let clauseLayout = baseLayout;
      if (action === 'insert') {
        const newId = createClauseId();
        pendingClauseFocusRef.current = newId;
        clauseLayout = reducePreviewClauseLayout(baseLayout, { type: 'insert-after', clauseId, newId });
      } else if (action === 'delete') {
        clauseLayout = reducePreviewClauseLayout(baseLayout, { type: 'delete', clauseId });
      } else if (baseLayout.inserted.some(clause => clause.id === clauseId) && typeof event.data?.text === 'string') {
        clauseLayout = reducePreviewClauseLayout(baseLayout, { type: 'edit', clauseId, text: event.data.text });
      } else return;
      const next = { ...current, clauseLayout };
      stateRef.current = next;
      if (action !== 'edit' || event.data?.commit === true) setState(next);
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, []);

  const scrollPreviewTo = (target: { fieldKey: string; targetText?: string; smooth?: boolean; flash?: boolean }) => {
    lastPreviewTargetRef.current = target;
    previewFrameRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', ...target }, '*');
  };

  useEffect(() => {
    const target = sectionPreviewTarget(activeSection.id);
    const timer = window.setTimeout(() => scrollPreviewTo({ ...target, smooth: true, flash: true }), 80);
    if (!Object.keys(errors).length && showMobileForm) {
      formScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return () => window.clearTimeout(timer);
  }, [sectionIndex]);

  const validateThrough = (lastSectionIndex: number): Record<string, string> => {
    const relevantFields = new Set(sections
      .slice(0, lastSectionIndex + 1)
      .flatMap(section => sectionFields(section).map(question => question.id)));
    const found: Record<string, string> = {};
    const allErrors = mortgageValidationErrors(stateRef.current);
    for (const [key, message] of Object.entries(allErrors)) {
      if (relevantFields.has(key as MortgageWizardFieldId)
        || (key.startsWith('mortgagors.') && lastSectionIndex >= sections.findIndex(section => section.id === 'mortgagor'))
        || (key.startsWith('mortgagees.') && lastSectionIndex >= sections.findIndex(section => section.id === 'mortgagee'))
        || (key.startsWith('witnessEntries.') && lastSectionIndex >= sections.findIndex(section => section.id === 'witnesses'))) found[key] = message;
    }
    setErrors(found);
    return found;
  };

  const firstInvalidSection = (found: Record<string, string>): number => {
    const invalid = sections.findIndex(section => section.questions.some(question => found[question.id])
      || (section.id === 'mortgagor' && Object.keys(found).some(key => key.startsWith('mortgagors.')))
      || (section.id === 'mortgagee' && Object.keys(found).some(key => key.startsWith('mortgagees.')))
      || (section.id === 'witnesses' && Object.keys(found).some(key => key.startsWith('witnessEntries.'))));
    return invalid < 0 ? 0 : invalid;
  };

  const goTo = (nextIndex: number) => {
    flushClauseEdits();
    if (nextIndex <= sectionIndex) {
      setErrors({});
      setSectionIndex(nextIndex);
      return;
    }
    const found = validateThrough(nextIndex - 1);
    if (Object.keys(found).length === 0) setSectionIndex(nextIndex);
    else setSectionIndex(firstInvalidSection(found));
  };

  const continueStep = () => {
    flushClauseEdits();
    const found = validateThrough(sectionIndex);
    if (Object.keys(found).length === 0) setSectionIndex(index => Math.min(sections.length - 1, index + 1));
  };

  const update = (question: MortgageQuestion, value: string | number | null) => {
    if (question.id === 'execution.day' && typeof value === 'string') {
      const [year, month, day] = value ? value.split('-') : ['', '', ''];
      const monthName = month ? MONTH_NAMES[Number(month) - 1] || '' : '';
      const next = {
        ...stateRef.current,
        execution: { day: day ? String(Number(day)) : '', month: monthName, year },
      };
      stateRef.current = next;
      setState(next);
      setErrors(previous => { const next = { ...previous }; delete next['execution.day']; return next; });
      return;
    }
    let next = updateMortgageStatePath(stateRef.current, question.statePath as MortgageWizardStatePath, value);
    if (question.statePath === 'loan.amountNumeric') next = updateMortgageStatePath(next, 'loan.amountWords', updateAmountWords(stateRef.current.loan.amountNumeric, stateRef.current.loan.amountWords, value));
    if (question.statePath === 'property.marketValueNumeric') next = updateMortgageStatePath(next, 'property.marketValueWords', updateAmountWords(stateRef.current.property.marketValueNumeric, stateRef.current.property.marketValueWords, value));
    stateRef.current = next;
    setState(next);
    setErrors(previous => {
      const next = { ...previous };
      delete next[question.id];
      return next;
    });
  };

  const updatePartyRows = (role: 'mortgagor' | 'mortgagee', rows: MortgageParty[]) => {
    const first = rows[0];
    const next: MortgageWizardState = role === 'mortgagor'
      ? { ...stateRef.current, mortgagors: rows, mortgagor: { ...first } }
      : { ...stateRef.current, mortgagees: rows, mortgagee: { ...first } };
    stateRef.current = next;
    setState(next);
    setErrors(previous => Object.fromEntries(Object.entries(previous).filter(([key]) => !key.startsWith(`${role}s.`) && !key.startsWith(`${role}.`))));
  };

  const updateWitnessRows = (rows: MortgageWitness[]) => {
    const next: MortgageWizardState = {
      ...stateRef.current,
      witnessEntries: rows,
      witnesses: { ...stateRef.current.witnesses, witness1Name: rows[0]?.name || '', witness2Name: rows[1]?.name || '' },
    };
    stateRef.current = next;
    setState(next);
    setErrors(previous => Object.fromEntries(Object.entries(previous).filter(([key]) => !key.startsWith('witnessEntries.') && key !== 'witnesses.witness1_name' && key !== 'witnesses.witness2_name')));
  };

  const flushClauseEdits = () => {
    if (stateRef.current !== state) setState(stateRef.current);
  };

  const saveDraft = async () => {
    const saveState = stateRef.current;
    const nextErrors = mortgageValidationErrors(saveState);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setSectionIndex(firstInvalidSection(nextErrors));
      showToast('Please complete all required Mortgage Deed fields before saving.', 'error');
      return;
    }
    if (selectedTaskId && !assignedTask) {
      showToast('The assigned task could not be loaded. Refresh the task list and try again.', 'error');
      return;
    }
    const selectedClient = assignedTask?.clientId || clientId;
    const selectedMatter = assignedTask?.matterId || matterId || availableMatters[0]?.id || '';
    if (!selectedClient || !clients.some(client => client.id === selectedClient)) {
      showToast('Please select a valid client before saving.', 'error');
      return;
    }
    const validMatter = assignedTask
      ? selectedMatter === assignedTask.matterId && matters.some(matter => matter.id === assignedTask.matterId && matter.clientId === assignedTask.clientId)
      : availableMatters.some(matter => matter.id === selectedMatter);
    if (!selectedMatter || !validMatter) {
      showToast('Please select an active matter for this client before saving.', 'error');
      return;
    }
    if (assignedTask && (selectedClient !== assignedTask.clientId || selectedMatter !== assignedTask.matterId)) {
      showToast('This draft must use the client and matter on its assigned task.', 'error');
      return;
    }

    setSaving(true);
    try {
      const exportHtml = compileMortgageDeed(saveState);
      const variables = Object.fromEntries(Object.entries({ ...saveState, __content__: exportHtml }).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]));
      const document = await generateDocument(MORTGAGE_DEED_TEMPLATE_ID, selectedClient, selectedMatter, variables, assignedTask?.priority || 'high', assignedTask?.dueDate, assignedTask?.id, '1.0', 'en');
      if (!document) return;
      setSelectedDocumentId(document.id);
      setSelectedTaskId(null);
      setActiveTab('document_editor');
      showToast('Mortgage Deed draft saved to Document Vault.', 'success');
    } catch (error) {
      console.error('Mortgage Deed draft save failed:', error);
      showToast('Could not save the Mortgage Deed. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    const firstError = activeSection.questions.find(question => errors[question.id]);
    const element = firstError
      ? document.getElementById(fieldDomId(firstError.id))
        || formScrollRef.current?.querySelector<HTMLElement>(`[data-question-id="${CSS.escape(firstError.id)}"] input, [data-question-id="${CSS.escape(firstError.id)}"] select, [data-question-id="${CSS.escape(firstError.id)}"] textarea`)
      : formScrollRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (!element) return;
    element?.focus({ preventScroll: true });
    element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeSection, errors]);

  return <div onBlurCapture={agreementBlurValidation('mortgage', state, setErrors)} className={`flex h-full max-h-full flex-col overflow-hidden ${theme === 'dark' ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      {clientPrefill.control}
      <StaffPartyAutofillProvider agreement="mortgage" templateId={MORTGAGE_DEED_TEMPLATE_ID} state={{ ...state, mortgagors: mortgagePartyRows(state, 'mortgagor'), mortgagees: mortgagePartyRows(state, 'mortgagee'), witnessEntries: state.witnessEntries?.length ? state.witnessEntries : [{ id: 'witness-1', name: state.witnesses.witness1Name }, { id: 'witness-2', name: state.witnesses.witness2Name }] }} getState={() => ({ ...stateRef.current, mortgagors: mortgagePartyRows(stateRef.current, 'mortgagor'), mortgagees: mortgagePartyRows(stateRef.current, 'mortgagee'), witnessEntries: stateRef.current.witnessEntries?.length ? stateRef.current.witnessEntries : [{ id: 'witness-1', name: stateRef.current.witnesses.witness1Name }, { id: 'witness-2', name: stateRef.current.witnesses.witness2Name }] })}
        onApply={next => { stateRef.current = next; setState(next); setErrors({}); }} >
    <header className="shrink-0 border-b border-slate-200 bg-[#F7F5F2] dark:border-slate-800 dark:bg-slate-950">
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3 dark:border-slate-800 lg:px-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-blue-700">Guided Legal Template</p>
          <h1 className="text-xl font-bold">Simple Mortgage Deed</h1>
          <p className="mt-1 text-sm text-slate-500">Enter the deed details and review the live HTML draft.</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" onClick={() => setShowPreview(value => !value)} aria-pressed={showPreview} className="hidden items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 lg:flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"><Eye size={13} />{showPreview ? 'Hide Preview' : 'Show Preview'}</button>
          <button type="button" onClick={() => setActiveTab('document_generator')} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-900">Back</button>
        </div>
      </div>
      <nav aria-label="Mortgage Deed sections" className="flex overflow-x-auto px-2 dark:border-slate-800">
        {sections.map((section, index) => <button
          key={section.id}
          type="button"
          aria-current={index === sectionIndex ? 'step' : undefined}
          onClick={() => goTo(index)}
          className={`shrink-0 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 ${index === sectionIndex ? 'border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-400' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
        >{index + 1}. {section.label}</button>)}
      </nav>
      <div className="h-1 bg-slate-200 dark:bg-slate-900"><div className="h-full bg-blue-600 transition-all" style={{ width: `${((sectionIndex + 1) / sections.length) * 100}%` }} /></div>
    </header>

    <div className="flex shrink-0 gap-2 border-b border-slate-200 bg-white p-2 lg:hidden dark:border-slate-800 dark:bg-slate-950"><button type="button" onClick={() => { setShowMobileForm(true); setShowMobilePreview(false); }} aria-pressed={showMobileForm} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${showMobileForm ? 'bg-blue-700 text-white' : 'border border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-300'}`}>Form</button><button type="button" onClick={() => { setShowMobileForm(false); setShowMobilePreview(true); }} aria-pressed={showMobilePreview} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${showMobilePreview ? 'bg-blue-700 text-white' : 'border border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-300'}`}>Preview</button></div>
    <main ref={mainScrollRef} className="flex min-h-0 flex-1 overflow-y-auto lg:overflow-hidden">
      <section ref={formScrollRef} aria-labelledby="mortgage-section-title" className={`${showMobileForm ? 'block' : 'hidden'} w-full px-8 py-8 lg:block lg:overflow-y-auto ${showPreview ? 'lg:w-[540px] xl:w-[580px] lg:shrink-0' : 'lg:mx-auto lg:max-w-3xl'}`}>
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">Step {sectionIndex + 1} of {sections.length}</span><span className="text-xs font-medium text-slate-500 dark:text-slate-400">{Math.round(((sectionIndex + 1) / sections.length) * 100)}% Complete</span></div>
          <div className="mb-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))` }} aria-hidden="true">{sections.map((section, index) => <div key={section.id} className={`h-1.5 rounded-full transition-all duration-300 ${index < sectionIndex ? 'bg-emerald-500 dark:bg-emerald-400' : index === sectionIndex ? 'bg-blue-600 shadow-sm dark:bg-blue-400' : 'bg-slate-200 dark:bg-slate-800'}`} title={`${index + 1}. ${section.label}`} />)}</div>
          <h2 id="mortgage-section-title" className="text-xl font-bold">{activeSection.label}</h2>
        </div>
        {activeSection.informational ? <>
          <div className="mb-6 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm leading-relaxed text-blue-950 dark:border-blue-900 dark:bg-slate-900 dark:text-blue-100">
            The values below are a read-only summary. The live HTML draft appears alongside this form and reflects your latest entries.
          </div>
          <dl className="space-y-4">
            {sections.filter(section => !section.informational).flatMap(section => section.questions.map(question => ({ section, question }))).map(({ section, question }) => (
              <div key={question.id} className="grid gap-1 border-b border-slate-200 pb-3 dark:border-slate-800 sm:grid-cols-[minmax(9rem,1fr)_2fr]">
                <dt className="text-sm font-semibold text-slate-600 dark:text-slate-300">{question.label}</dt>
                <dd className="whitespace-pre-wrap break-words text-sm">{reviewValue(stateValue(state, question))}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 space-y-4">
            {(['mortgagor', 'mortgagee'] as const).map(role => <section key={role} aria-label={`${role} party summary`}>
              <h3 className="mb-2 text-sm font-bold capitalize">{role === 'mortgagor' ? 'Mortgagors' : 'Mortgagees'}</h3>
              <ul className="space-y-2">{mortgagePartyRows(state, role).map((party, index) => <li key={party.id || `${role}-${index}`} className="rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800"><strong>{index + 1}. {party.title} {party.fullName || 'Name not entered'}</strong><div>{party.relationType} {party.relationName} · {party.occupation} · {party.ageYears ?? '—'} years</div><div className="whitespace-pre-wrap">{party.address || 'Address not entered'}</div></li>)}</ul>
            </section>)}
            <section aria-label="Witness summary"><h3 className="mb-2 text-sm font-bold">Witnesses</h3><ul className="list-inside list-decimal">{(state.witnessEntries?.length ? state.witnessEntries : [{ id: 'witness-1', name: state.witnesses.witness1Name }, { id: 'witness-2', name: state.witnesses.witness2Name }]).map((witness, index) => <li key={witness.id}>{witness.name || `Witness ${index + 1} name not entered`}</li>)}</ul></section>
          </div>
          <div className="mt-8 rounded-2xl border-2 border-blue-200 bg-blue-50/70 p-6 dark:border-blue-900/50 dark:bg-slate-900/80">
            <h3 className="mb-4 flex items-center gap-2 font-bold"><FileText size={16} aria-hidden="true"/>Save to Document Vault</h3>
            {selectedTaskId ? <AssignedTaskClientMatterSummary taskId={selectedTaskId} task={assignedTask} clients={clients} matters={matters} /> : <>
              <label className="mb-3 block text-sm font-semibold">Client<select value={clientId} onChange={event => { setClientId(event.target.value); setMatterId(''); }} className={`${inputClass} mt-1`}><option value="">Select client...</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
              <label className="block text-sm font-semibold">Matter<select value={matterId || availableMatters[0]?.id || ''} onChange={event => setMatterId(event.target.value)} className={`${inputClass} mt-1`}><option value="">Select matter...</option>{availableMatters.map(matter => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}</select></label>
            </>}
            <button type="button" disabled={saving} onClick={() => void saveDraft()} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-700 px-4 py-2 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-50"><Save size={15} aria-hidden="true"/>{saving ? 'Saving...' : 'Save Draft'}</button>
          </div>
        </> : <>
          {activeSection.id === 'mortgagor' || activeSection.id === 'mortgagee' ? <div data-question-id={`${activeSection.id}.full_name`}><MortgagePartyRepeater role={activeSection.id} values={mortgagePartyRows(state, activeSection.id)} errors={errors} onChange={rows => updatePartyRows(activeSection.id as 'mortgagor' | 'mortgagee', rows)} onFocusField={field => scrollPreviewTo({ fieldKey: field, smooth: true, flash: true })} />{errors[`${activeSection.id}.full_name`] && <p className="mt-1 text-xs text-rose-600">{errors[`${activeSection.id}.full_name`]}</p>}</div> : activeSection.id === 'witnesses' ? <>
            <MortgageWitnessRepeater values={state.witnessEntries?.length ? state.witnessEntries : [{ id: 'witness-1', name: state.witnesses.witness1Name }, { id: 'witness-2', name: state.witnesses.witness2Name }]} errors={errors} onChange={updateWitnessRows} onFocusField={field => scrollPreviewTo({ fieldKey: field, smooth: true, flash: true })} />
            {activeSection.questions.filter(question => question.id === 'witnesses.stamp_paper_space').map(question => <MortgageField key={question.id} question={question} state={state} error={errors[question.id]} onChange={update} onFocusField={field => scrollPreviewTo({ fieldKey: field, smooth: true, flash: true })} />)}
          </> : activeSection.questions.map(question => {
            const pairedNameId = MORTGAGE_IDENTITY_PAIRS[question.id];
            const pairedQuestion = pairedNameId
              ? activeSection.questions.find(candidate => candidate.id === pairedNameId)
              : undefined;
            if (pairedQuestion) {
              return <div key={`identity-pair-${question.id}`} className="mb-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
                {[question, pairedQuestion].map(pairedField => <MortgageField
                  key={pairedField.id}
                  question={pairedField}
                  state={state}
                  error={errors[pairedField.id]}
                  onChange={update}
                  onFocusField={field => scrollPreviewTo({ fieldKey: field, smooth: true, flash: true })}
                  paired
                />)}
              </div>;
            }
            if (Object.values(MORTGAGE_IDENTITY_PAIRS).includes(question.id)) return null;
            return <MortgageField
              key={question.id}
              question={question}
              state={state}
              error={errors[question.id]}
              onChange={update}
              onFocusField={field => scrollPreviewTo({ fieldKey: field, smooth: true, flash: true })}
            />;
          })}
        </>}

        <div className="mt-8 flex justify-between border-t border-slate-200 pt-5 dark:border-slate-800">
          <button type="button" disabled={sectionIndex === 0} onClick={() => goTo(sectionIndex - 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700">
            <ChevronLeft size={16} aria-hidden="true"/>Back
          </button>
          {sectionIndex < sections.length - 1 && <button type="button" onClick={continueStep} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500">
            Continue<ChevronRight size={16} aria-hidden="true"/>
          </button>}
        </div>
      </section>

      <aside aria-label="Live Mortgage Deed preview" className={`${showMobilePreview ? 'flex' : 'hidden'} ${showPreview ? 'lg:flex' : 'lg:hidden'} min-w-0 flex-1 flex-col border-t border-slate-200 bg-[#e8e6e3] dark:border-slate-800 dark:bg-[#121316] lg:min-w-[500px] lg:border-l lg:border-t-0`}>
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-[#F7F5F2] px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2"><h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"><FileText size={15} aria-hidden="true"/>Live Simple Mortgage Deed Preview</h2><span className="rounded-full bg-[#dbeaff] px-2.5 py-0.5 text-[11px] font-medium text-[#1e40af] dark:bg-blue-950 dark:text-blue-300">Auto-scroll Sync</span></div>
          <span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-600 dark:bg-emerald-400"/>Real-time</span>
        </div>
        <div className={`${showMobilePreview ? 'flex' : 'hidden'} min-h-0 flex-1 justify-center overflow-y-auto p-3 lg:flex lg:p-6`}>
          <div className="flex min-h-full w-full max-w-[850px] flex-col overflow-hidden rounded-sm border border-slate-200/80 bg-white shadow-[0_10px_15px_-3px_rgba(0,0,0,0.1),0_4px_6px_-4px_rgba(0,0,0,0.1)] dark:border-slate-800 dark:bg-slate-900">
          <iframe
            ref={previewFrameRef}
            srcDoc={html}
            id="mortgage-preview-frame"
            title="Live Simple Mortgage Deed Preview"
            sandbox="allow-scripts"
            className="h-full min-h-0 w-full flex-1 border-0 bg-white dark:bg-slate-900"
            onLoad={() => {
              if (pendingClauseFocusRef.current) {
                previewFrameRef.current?.contentWindow?.postMessage({ type: 'preview-clause-focus', clauseId: pendingClauseFocusRef.current }, '*');
                pendingClauseFocusRef.current = null;
                return;
              }
              const target = lastPreviewTargetRef.current;
              if (target) window.setTimeout(() => previewFrameRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', ...target, smooth: false, flash: false }, '*'), 0);
            }}
          />
          </div>
        </div>
      </aside>
    </main>
  </StaffPartyAutofillProvider>
    </div>;
};

export default MortgageDeedWizard;
