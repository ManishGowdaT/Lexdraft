import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Eye, FileText, Save, Send, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CreateClientModal } from '../common/CreateClientModal';
import { canInviteClients } from '../../utils/permissions';
import {
  DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE,
  composeSpecialPowerOfAttorneyValues,
  validateSpecialPowerOfAttorneyState,
  type SpecialPowerOfAttorneyFormState,
} from '../../../shared/specialPowerOfAttorney';
import { compileSpecialPowerOfAttorney } from '../../utils/SpecialPowerOfAttorneyCompiler';

const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100';
type FormKey = keyof SpecialPowerOfAttorneyFormState;
type Field = { key: FormKey; label: string; required?: boolean; type?: 'textarea' | 'date' | 'select' | 'number'; options?: string[]; hint?: string; maxLength?: number };
type StepId = 'execution' | 'principal' | 'attorney' | 'case' | 'property' | 'witnesses';
const steps: Array<{ id: StepId; label: string; description: string }> = [
  { id: 'execution', label: 'Execution Details', description: 'Set when and where the power of attorney is executed.' },
  { id: 'principal', label: 'Principal Details', description: 'Enter the person granting this authority.' },
  { id: 'attorney', label: 'Attorney Holder', description: 'Enter the appointed attorney-holder’s details.' },
  { id: 'case', label: 'Case & Authority', description: 'Provide the approved case and authority particulars.' },
  { id: 'property', label: 'Property Schedule', description: 'Complete the property identifiers and boundaries.' },
  { id: 'witnesses', label: 'Witnesses', description: 'Enter the names of both witnesses.' },
];
const fields: Record<StepId, Field[]> = {
  execution: [
    { key: 'executionDate', label: 'Execution date', required: true, type: 'date' },
    { key: 'executionPlace', label: 'Place of execution', required: true },
  ],
  principal: [
    { key: 'principalTitle', label: 'Title or honorific' },
    { key: 'principalName', label: 'Full legal name', required: true },
    { key: 'principalRelationType', label: 'Relationship to', required: true, type: 'select', options: ['S/o', 'D/o', 'W/o', 'C/o'] },
    { key: 'principalRelationName', label: 'Parent, spouse, or guardian name', required: true },
    { key: 'principalAge', label: 'Age', required: true, type: 'number' },
    { key: 'principalAddressLine1', label: 'Address — line 1', required: true, hint: 'Enter the address in the same line order in which it should appear in the deed.' },
    { key: 'principalAddressLine2', label: 'Address — line 2', required: true },
  ],
  attorney: [
    { key: 'attorneyTitle', label: 'Title or honorific' },
    { key: 'attorneyName', label: 'Full legal name', required: true },
    { key: 'attorneyRelationType', label: 'Relationship to', required: true, type: 'select', options: ['S/o', 'D/o', 'W/o', 'C/o'] },
    { key: 'attorneyRelationName', label: 'Parent, spouse, or guardian name', required: true },
    { key: 'attorneyAge', label: 'Age', required: true, type: 'number' },
    { key: 'attorneyAddressLine1', label: 'Address — line 1', required: true, hint: 'Enter the address in the same line order in which it should appear in the deed.' },
    { key: 'attorneyAddressLine2', label: 'Address — line 2', required: true },
  ],
  case: [
    { key: 'appellantName', label: 'Appellant name', required: true },
    { key: 'appealNumber', label: 'Appeal number', required: true },
    { key: 'authorityName', label: 'Full authority name', required: true },
    { key: 'authorityShortName', label: 'Approved short authority name', required: true, hint: 'Enter the exact short name approved for use in clause 9; it is not inferred from the full name.' },
    { key: 'authorityLocation', label: 'Authority location', required: true, hint: 'Enter the location exactly as approved for clause 9.' },
    { key: 'respondentOrdinal', label: 'Respondent number', required: true, hint: 'For example: 1st or 2nd.' },
    { key: 'absenceReason', label: 'Reason the principal cannot attend', required: true, type: 'textarea' },
  ],
  property: [
    { key: 'propertyNumber', label: 'Property number or identifier', required: true },
    { key: 'measurement', label: 'Property measurement', required: true },
    { key: 'boundaryEast', label: 'East boundary', required: true },
    { key: 'boundaryWest', label: 'West boundary', required: true },
    { key: 'boundarySouth', label: 'South boundary', required: true },
    { key: 'boundaryNorth', label: 'North boundary', required: true },
  ],
  witnesses: [
    { key: 'witness1Name', label: 'Witness 1 Name', required: true, maxLength: 70 },
    { key: 'witness2Name', label: 'Witness 2 Name', required: true, maxLength: 70 },
  ],
};
const previewFieldKeys: Record<FormKey, string> = {
  executionDate: 'execution.date', executionPlace: 'execution.place',
  principalTitle: 'principal.title', principalName: 'principal.full_name', principalRelationType: 'principal.relation_type', principalRelationName: 'principal.relation_name', principalAge: 'principal.age_years', principalAddressLine1: 'principal.address_line_1', principalAddressLine2: 'principal.address_line_2',
  attorneyTitle: 'attorney.title', attorneyName: 'attorney.full_name', attorneyRelationType: 'attorney.relation_type', attorneyRelationName: 'attorney.relation_name', attorneyAge: 'attorney.age_years', attorneyAddressLine1: 'attorney.address_line_1', attorneyAddressLine2: 'attorney.address_line_2',
  appellantName: 'case_context.appellant_name', appealNumber: 'case_context.appeal_number', authorityName: 'case_context.authority_name', authorityShortName: 'case_context.authority_short_name', authorityLocation: 'case_context.authority_location', respondentOrdinal: 'case_context.respondent_number', absenceReason: 'case_context.absence_reason',
  propertyNumber: 'schedule.property_number', measurement: 'schedule.measurement', boundaryEast: 'schedule.boundary_east', boundaryWest: 'schedule.boundary_west', boundarySouth: 'schedule.boundary_south', boundaryNorth: 'schedule.boundary_north',
  witness1Name: 'witnesses.witness_1_name', witness2Name: 'witnesses.witness_2_name',
};

export const SpecialPowerOfAttorneyWizard: React.FC = () => {
  const {
    templates, clients, matters, tasks, selectedTaskId, setSelectedTaskId, currentUser, theme,
    setActiveTab, generateDocument, submitDocumentForReview, setSelectedDocumentId, showToast,
  } = useApp();
  const assignedTask = selectedTaskId ? tasks.find(task => task.id === selectedTaskId) : undefined;
  const template = templates.find(item => item.documentType === 'special_power_of_attorney' && item.status === 'active' && item.processingStatus === 'active');
  const [state, setState] = useState<SpecialPowerOfAttorneyFormState>({ ...DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE });
  const [stepIndex, setStepIndex] = useState(0);
  const [errors, setErrors] = useState<Partial<Record<FormKey, string>>>({});
  const [clientId, setClientId] = useState(assignedTask?.clientId || clients[0]?.id || '');
  const [matterId, setMatterId] = useState(assignedTask?.matterId || '');
  const [createClientOpen, setCreateClientOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const [previewHeight, setPreviewHeight] = useState(1100);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const pendingPreviewField = useRef('');
  const availableMatters = useMemo(() => matters.filter(matter => matter.clientId === clientId && matter.status === 'active'), [matters, clientId]);
  const step = steps[stepIndex];
  const isDark = theme === 'dark';
  const isAssigned = Boolean(assignedTask);
  const assignedClientId = assignedTask?.clientId;
  const assignedMatterId = assignedTask?.matterId;
  const values = useMemo(() => composeSpecialPowerOfAttorneyValues(state), [state]);
  const html = useMemo(() => compileSpecialPowerOfAttorney(state), [state]);

  useEffect(() => {
    if (assignedClientId && assignedMatterId) { setClientId(assignedClientId); setMatterId(assignedMatterId); }
  }, [assignedClientId, assignedMatterId]);
  useEffect(() => { if (!clientId && clients[0]) setClientId(clients[0].id); }, [clientId, clients]);
  useEffect(() => {
    if (!assignedTask && !availableMatters.some(matter => matter.id === matterId)) setMatterId(availableMatters[0]?.id || '');
  }, [assignedTask, availableMatters, matterId]);
  useEffect(() => {
    const listener = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow || event.data?.type !== 'lexdraft-iframe-height' || !Number.isFinite(event.data.height)) return;
      setPreviewHeight(Math.max(700, event.data.height));
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, []);
  useEffect(() => {
    pendingPreviewField.current = previewFieldKeys[fields[step.id][0].key];
    window.setTimeout(() => {
      iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', fieldKey: pendingPreviewField.current }, '*');
    }, 0);
  }, [stepIndex, step.id]);

  const update = (key: FormKey, value: string) => {
    pendingPreviewField.current = previewFieldKeys[key];
    setState(previous => ({ ...previous, [key]: value }));
    setErrors(previous => { const next = { ...previous }; delete next[key]; return next; });
  };
  const validateThrough = (lastIndex: number) => {
    const keys = new Set(steps.slice(0, lastIndex + 1).flatMap(item => fields[item.id].map(field => field.key)));
    const all = validateSpecialPowerOfAttorneyState(state);
    const current = Object.fromEntries(Object.entries(all).filter(([key]) => keys.has(key as FormKey))) as typeof all;
    setErrors(current);
    return current;
  };
  const goTo = (index: number) => {
    if (index <= stepIndex || Object.keys(validateThrough(index - 1)).length === 0) setStepIndex(index);
  };
  const handlePreviewLoad = () => {
    if (!pendingPreviewField.current) pendingPreviewField.current = previewFieldKeys[fields[step.id][0].key];
    if (pendingPreviewField.current) iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', fieldKey: pendingPreviewField.current }, '*');
  };
  const scrollToPreviewField = (key: FormKey) => {
    pendingPreviewField.current = previewFieldKeys[key];
    window.setTimeout(() => {
      iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', fieldKey: pendingPreviewField.current }, '*');
    }, 0);
  };
  const saveDocument = async (submitForReview: boolean) => {
    const invalid = validateThrough(steps.length - 1);
    if (Object.keys(invalid).length) {
      const firstInvalidStep = steps.findIndex(item => fields[item.id].some(field => invalid[field.key]));
      setStepIndex(Math.max(0, firstInvalidStep));
      showToast('Please complete the highlighted required fields before saving.', 'error');
      return;
    }
    const matter = matterId || availableMatters[0]?.id;
    if (!template) return showToast('The Special Power of Attorney template is unavailable. Refresh the template list and try again.', 'warning');
    if (!clientId || !matter) return showToast('Select a client and active matter before saving.', 'error');
    if (selectedTaskId && !assignedTask) return showToast('The assigned task could not be loaded. Refresh tasks and try again.', 'error');
    if (assignedTask && (clientId !== assignedTask.clientId || matter !== assignedTask.matterId)) return showToast('This document must use the client and matter on its assigned task.', 'error');
    setSaving(true);
    try {
      const variables = Object.fromEntries(Object.entries({ ...state, ...values, __content__: html }).map(([key, value]) => [key, String(value)]));
      const doc = await generateDocument(template.id, clientId, matter, variables, assignedTask?.priority || 'high', assignedTask?.dueDate || '', assignedTask?.id, template.version, 'en');
      if (!doc?.id) return;
      if (submitForReview) await submitDocumentForReview(doc.id);
      setSelectedDocumentId(doc.id);
      setSelectedTaskId(null);
      setActiveTab('document_editor');
      showToast(submitForReview ? 'Special Power of Attorney saved and submitted for partner review.' : 'Special Power of Attorney draft saved to Document Vault.', 'success');
    } catch (error) {
      console.error('Special Power of Attorney save failed:', error);
      showToast('Could not save the Special Power of Attorney. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const activeFields = fields[step.id];
  return <div className={`flex h-full max-h-full flex-col overflow-hidden ${isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
    <header className="shrink-0 border-b border-slate-200 bg-[#F7F5F2] dark:border-slate-800 dark:bg-slate-950">
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2"><FileText size={16} className="text-emerald-600"/><span className="text-xs font-bold uppercase tracking-widest text-emerald-700">Special Power of Attorney</span></div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setShowPreview(value => !value)} className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"><Eye size={13}/>{showPreview ? 'Hide Preview' : 'Show Preview'}</button>
          <button type="button" onClick={() => { setSelectedTaskId(null); setActiveTab('document_generator'); }} className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"><X size={13}/>Exit Wizard</button>
        </div>
      </div>
      <nav aria-label="Document sections" className="flex items-stretch overflow-x-auto px-6">
        {steps.map((item, index) => <button key={item.id} type="button" onClick={() => goTo(index)} aria-current={index === stepIndex ? 'step' : undefined} className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-5 py-3 text-sm font-semibold ${index === stepIndex ? 'border-emerald-600 text-emerald-700 dark:border-emerald-400 dark:text-emerald-400' : index < stepIndex ? 'border-transparent text-emerald-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>{index < stepIndex && <Check size={14}/>}<span>{index < stepIndex ? '' : `${index + 1}. `}{item.label}</span></button>)}
      </nav>
      <div className="h-1 bg-slate-200 dark:bg-slate-900"><div className="h-full bg-emerald-600 transition-all" style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }}/></div>
    </header>

    <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
      <section className={`${showPreview ? 'w-full flex-1 lg:w-[540px] lg:flex-none xl:w-[580px]' : 'mx-auto w-full max-w-3xl flex-1'} min-h-0 overflow-y-auto`}>
        <div className="px-8 py-8">
          <div className="mb-8"><p className="mb-2 text-xs font-bold uppercase tracking-widest text-emerald-600">Step {stepIndex + 1} of {steps.length}</p><h2 className="text-xl font-bold">{step.label}</h2><p className="mt-1 text-sm text-slate-500">{step.description}</p></div>
          <div className="mb-8">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-800"><h3 className="text-base font-bold text-slate-700 dark:text-slate-200">{step.label}</h3></div>
            {activeFields.map(field => <div key={field.key} className="mb-5">
              <label htmlFor={`spa-${field.key}`} className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">{field.label}{field.required && <span className="ml-1 text-rose-500">*</span>}</label>
              {field.hint && <p className="mb-2 text-xs leading-relaxed text-slate-500">{field.hint}</p>}
              {field.type === 'select' ? <select id={`spa-${field.key}`} value={state[field.key]} onFocus={() => scrollToPreviewField(field.key)} onChange={event => update(field.key, event.target.value)} className={`${inputClass} ${errors[field.key] ? 'border-rose-500' : ''}`} aria-invalid={Boolean(errors[field.key])}>{field.options?.map(option => <option key={option} value={option}>{option}</option>)}</select>
                : field.type === 'textarea' ? <textarea id={`spa-${field.key}`} rows={3} value={state[field.key]} onFocus={() => scrollToPreviewField(field.key)} onChange={event => update(field.key, event.target.value)} className={`${inputClass} resize-y ${errors[field.key] ? 'border-rose-500' : ''}`} aria-invalid={Boolean(errors[field.key])}/>
                  : <input id={`spa-${field.key}`} type={field.type || 'text'} min={field.type === 'number' ? 1 : undefined} max={field.type === 'number' ? 120 : undefined} maxLength={field.maxLength} value={state[field.key]} onFocus={() => scrollToPreviewField(field.key)} onChange={event => update(field.key, event.target.value)} className={`${inputClass} ${errors[field.key] ? 'border-rose-500' : ''}`} aria-invalid={Boolean(errors[field.key])}/>}
              {errors[field.key] && <p role="alert" className="mt-1 text-xs text-rose-500">{errors[field.key]}</p>}
            </div>)}
          </div>
          {stepIndex === steps.length - 1 && <div aria-label="Save to Document Vault" className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-6 dark:border-emerald-900/50 dark:bg-slate-900/80">
            <h3 className="mb-4 flex items-center gap-2 text-base font-bold"><FileText size={16} className="text-emerald-600"/>Save to Document Vault</h3>
            <label className="mb-4 block text-sm font-semibold text-slate-700 dark:text-slate-300">Client<select aria-label="Document client" disabled={isAssigned} value={clientId} onChange={event => { setClientId(event.target.value); setMatterId(''); }} className={`${inputClass} mt-1 disabled:opacity-70`}><option value="">Select a client…</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
            {!isAssigned && <div className="mb-4 flex justify-end"><button type="button" onClick={() => setCreateClientOpen(true)} disabled={!canInviteClients(currentUser)} className="text-xs font-bold text-emerald-700 disabled:opacity-40 dark:text-emerald-300">+ Create New Client</button></div>}
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Matter<select aria-label="Document matter" disabled={isAssigned} value={matterId || availableMatters[0]?.id || ''} onChange={event => setMatterId(event.target.value)} className={`${inputClass} mt-1 disabled:opacity-70`}><option value="">Select an active matter…</option>{availableMatters.map(matter => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}</select></label>
            <div className="mt-5 flex flex-wrap gap-3"><button type="button" disabled={saving} onClick={() => void saveDocument(false)} className="inline-flex items-center gap-2 rounded-xl bg-slate-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Save size={14}/>{saving ? 'Saving…' : 'Save Draft to Vault'}</button><button type="button" disabled={saving} onClick={() => void saveDocument(true)} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Send size={14}/>{saving ? 'Saving…' : 'Save & Submit for Partner Review'}</button></div>
          </div>}
          <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-6 dark:border-slate-800">
            <button type="button" disabled={stepIndex === 0} onClick={() => setStepIndex(index => Math.max(0, index - 1))} className="flex items-center gap-2 rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold disabled:opacity-40 dark:border-slate-800"><ArrowLeft size={16}/>Back</button>
            {stepIndex < steps.length - 1 && <button type="button" onClick={() => { if (!Object.keys(validateThrough(stepIndex)).length) setStepIndex(index => index + 1); }} className="flex items-center gap-2 rounded-lg bg-emerald-700 px-6 py-2.5 text-sm font-semibold text-white"><span>Save and Continue</span><ArrowRight size={16}/></button>}
          </div>
        </div>
      </section>
      {showPreview && <aside className="flex h-[55vh] min-h-0 w-full shrink-0 flex-col overflow-hidden border-t border-slate-200 dark:border-slate-800 lg:h-auto lg:flex-1 lg:border-l lg:border-t-0"><div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-[#F7F5F2] px-4 py-3 dark:border-slate-800 dark:bg-slate-900"><span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Live Special Power of Attorney Preview</span><button type="button" onClick={() => setShowPreview(false)} className="flex items-center gap-1 text-xs text-slate-500"><Eye size={14}/>Hide</button></div><div className="min-h-0 flex-1 overflow-y-auto bg-[#e8e6e3] p-6 dark:bg-[#121316]"><iframe ref={iframeRef} onLoad={handlePreviewLoad} srcDoc={html} title="Live Special Power of Attorney Preview" className="w-full border-0 bg-white" style={{ height: `${previewHeight}px`, minHeight: 700 }}/></div></aside>}
    </div>
    <CreateClientModal isOpen={createClientOpen} onClose={() => setCreateClientOpen(false)} onCreated={(client, matter) => { setClientId(client.id); setMatterId(matter.id); }}/>
  </div>;
};
