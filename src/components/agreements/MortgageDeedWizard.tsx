import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, FileText, Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MORTGAGE_DEED_TEMPLATE_ID, MORTGAGE_WIZARD_SECTIONS, validateMortgageWizardState, type MortgageQuestion, type MortgageWizardSection } from '../../config/agreements/mortgageDeedConfig';
import type { MortgageWizardFieldId, MortgageWizardState, MortgageWizardStatePath } from '../../types/mortgageDeedWizardTypes';
import { compileMortgageDeed } from '../../utils/MortgageDeedCompiler';
import { createMortgageWizardState, readMortgageStatePath, updateMortgageStatePath } from '../../utils/mortgageDeedWizardState';

const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
const fieldDomId = (id: MortgageWizardFieldId) => `mortgage-field-${id.replaceAll('.', '-')}`;

function stateValue(state: MortgageWizardState, question: MortgageQuestion): unknown {
  return readMortgageStatePath(state, question.statePath);
}

function controlValue(question: MortgageQuestion, value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

function MortgageField({
  question,
  state,
  error,
  onChange,
}: {
  question: MortgageQuestion;
  state: MortgageWizardState;
  error?: string;
  onChange: (question: MortgageQuestion, value: string | number | null) => void;
}) {
  const id = fieldDomId(question.id);
  const errorId = `${id}-error`;
  const value = controlValue(question, stateValue(state, question));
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
  };
  const stringChange = (next: string) => onChange(question, next);

  let control: React.ReactNode;
  if (question.controlType === 'select') {
    control = <select {...common} onChange={event => stringChange(event.target.value)}>
      <option value="">Select...</option>
      {question.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>;
  } else if (question.controlType === 'textarea') {
    control = <textarea {...common} rows={4} onChange={event => stringChange(event.target.value)} className={`${className} resize-y`} />;
  } else if (question.controlType === 'date') {
    control = <input {...common} type="date" onChange={event => stringChange(event.target.value)} />;
  } else if (question.controlType === 'number' || question.controlType === 'currency') {
    control = <input
      {...common}
      type="number"
      step={question.controlType === 'number' ? '1' : 'any'}
      inputMode="decimal"
      onChange={event => {
        if (event.target.value === '') onChange(question, null);
        else {
          const numeric = Number(event.target.value);
          onChange(question, Number.isFinite(numeric) ? numeric : null);
        }
      }}
    />;
  } else {
    control = <input {...common} type="text" onChange={event => stringChange(event.target.value)} />;
  }

  return <div className="mb-5">
    <label htmlFor={id} className="mb-1 block text-sm font-semibold">{question.label}{question.required && <span aria-label="required" className="ml-1 text-rose-600">*</span>}</label>
    {question.helpText && <p id={`${id}-help`} className="mb-2 text-xs leading-relaxed text-slate-500">{question.helpText}</p>}
    {control}
    {error && <p id={errorId} role="alert" className="mt-1 text-xs text-rose-600">{error}</p>}
  </div>;
}

function reviewValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'Not entered';
  return String(value);
}

function sectionFields(section: MortgageWizardSection): readonly MortgageQuestion[] {
  return section.questions;
}

export const MortgageDeedWizard: React.FC = () => {
  const { clients, matters, tasks, selectedTaskId, theme, setActiveTab, generateDocument, showToast, setSelectedDocumentId, setSelectedTaskId } = useApp();
  const assignedTask = selectedTaskId ? tasks.find(item => item.id === selectedTaskId) : undefined;
  const [state, setState] = useState<MortgageWizardState>(createMortgageWizardState);
  const [sectionIndex, setSectionIndex] = useState(0);
  const [errors, setErrors] = useState<Partial<Record<MortgageWizardFieldId, string>>>({});
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [clientId, setClientId] = useState(assignedTask?.clientId || clients[0]?.id || '');
  const [matterId, setMatterId] = useState(assignedTask?.matterId || '');
  const [saving, setSaving] = useState(false);
  const availableMatters = useMemo(() => matters.filter(item => item.clientId === clientId && item.status === 'active'), [matters, clientId]);
  const sections = MORTGAGE_WIZARD_SECTIONS;
  const activeSection = sections[sectionIndex];
  const html = useMemo(() => compileMortgageDeed(state), [state]);

  useEffect(() => {
    if (!assignedTask) return;
    setClientId(assignedTask.clientId);
    setMatterId(assignedTask.matterId);
  }, [assignedTask?.id, assignedTask?.clientId, assignedTask?.matterId]);
  useEffect(() => { if (!clientId && clients[0]) setClientId(clients[0].id); }, [clients, clientId]);

  const validateThrough = (lastSectionIndex: number): Partial<Record<MortgageWizardFieldId, string>> => {
    const relevantFields = new Set(sections
      .slice(0, lastSectionIndex + 1)
      .flatMap(section => sectionFields(section).map(question => question.id)));
    const found: Partial<Record<MortgageWizardFieldId, string>> = {};
    for (const issue of validateMortgageWizardState(state)) {
      if (relevantFields.has(issue.field)) found[issue.field] = issue.message;
    }
    setErrors(found);
    return found;
  };

  const firstInvalidSection = (found: Partial<Record<MortgageWizardFieldId, string>>): number => {
    const invalid = sections.findIndex(section => section.questions.some(question => found[question.id]));
    return invalid < 0 ? 0 : invalid;
  };

  const goTo = (nextIndex: number) => {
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
    const found = validateThrough(sectionIndex);
    if (Object.keys(found).length === 0) setSectionIndex(index => Math.min(sections.length - 1, index + 1));
  };

  const update = (question: MortgageQuestion, value: string | number | null) => {
    setState(previous => updateMortgageStatePath(previous, question.statePath as MortgageWizardStatePath, value));
    setErrors(previous => {
      const next = { ...previous };
      delete next[question.id];
      return next;
    });
  };

  const saveDraft = async () => {
    const found = validateMortgageWizardState(state);
    const nextErrors: Partial<Record<MortgageWizardFieldId, string>> = {};
    found.forEach(issue => { nextErrors[issue.field] = issue.message; });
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
      const variables = Object.fromEntries(Object.entries({ ...state, __content__: html }).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]));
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
    if (!firstError) return;
    const element = document.getElementById(fieldDomId(firstError.id));
    element?.focus({ preventScroll: true });
    element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeSection, errors]);

  return <div className={`flex h-full min-h-0 flex-col ${theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
    <header className="shrink-0 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="flex items-center justify-between gap-4 px-5 py-4 lg:px-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-violet-600">Guided Legal Template</p>
          <h1 className="text-xl font-bold">Simple Mortgage Deed</h1>
          <p className="mt-1 text-sm text-slate-500">Enter the deed details and review the live HTML draft.</p>
        </div>
        <button type="button" onClick={() => setActiveTab('document_generator')} className="shrink-0 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-900">Back</button>
      </div>
      <nav aria-label="Mortgage Deed sections" className="flex overflow-x-auto border-t border-slate-100 dark:border-slate-800">
        {sections.map((section, index) => <button
          key={section.id}
          type="button"
          aria-current={index === sectionIndex ? 'step' : undefined}
          onClick={() => goTo(index)}
          className={`shrink-0 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 ${index === sectionIndex ? 'border-violet-600 text-violet-700 dark:text-violet-300' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
        >{index + 1}. {section.label}</button>)}
      </nav>
    </header>

    <main className="min-h-0 flex-1 overflow-y-auto lg:flex lg:overflow-hidden">
      <section aria-labelledby="mortgage-section-title" className="w-full p-5 lg:min-h-0 lg:w-[46%] lg:overflow-y-auto lg:p-6">
        <p className="mb-2 text-xs font-bold uppercase tracking-widest text-violet-600">Step {sectionIndex + 1} of {sections.length}</p>
        <h2 id="mortgage-section-title" className="mb-6 text-xl font-bold">{activeSection.label}</h2>
        {activeSection.informational ? <>
          <div className="mb-6 rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm leading-relaxed text-violet-950 dark:border-violet-900 dark:bg-slate-900 dark:text-violet-100">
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
          <div className="mt-8 rounded-xl border-2 border-violet-200 bg-violet-50 p-5 dark:border-violet-900 dark:bg-slate-900">
            <h3 className="mb-4 flex items-center gap-2 font-bold"><FileText size={16} aria-hidden="true"/>Save to Document Vault</h3>
            {assignedTask ? <div className="space-y-2 text-sm"><p><strong>Client:</strong> {clients.find(client => client.id === assignedTask.clientId)?.name || 'Assigned client'}</p><p><strong>Matter:</strong> {matters.find(matter => matter.id === assignedTask.matterId)?.title || 'Assigned matter'}</p><p className="text-xs text-slate-500">This assigned task’s client, matter, priority, and due date will be kept.</p></div> : <>
              <label className="mb-3 block text-sm font-semibold">Client<select value={clientId} onChange={event => { setClientId(event.target.value); setMatterId(''); }} className={`${inputClass} mt-1`}><option value="">Select client...</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
              <label className="block text-sm font-semibold">Matter<select value={matterId || availableMatters[0]?.id || ''} onChange={event => setMatterId(event.target.value)} className={`${inputClass} mt-1`}><option value="">Select matter...</option>{availableMatters.map(matter => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}</select></label>
            </>}
            <button type="button" disabled={saving} onClick={() => void saveDraft()} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-700 px-4 py-2 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-50"><Save size={15} aria-hidden="true"/>{saving ? 'Saving...' : 'Save Draft'}</button>
          </div>
        </> : <>
          {activeSection.questions.map(question => <MortgageField
            key={question.id}
            question={question}
            state={state}
            error={errors[question.id]}
            onChange={update}
          />)}
        </>}

        <div className="mt-8 flex justify-between border-t border-slate-200 pt-5 dark:border-slate-800">
          <button type="button" disabled={sectionIndex === 0} onClick={() => goTo(sectionIndex - 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700">
            <ChevronLeft size={16} aria-hidden="true"/>Back
          </button>
          {sectionIndex < sections.length - 1 && <button type="button" onClick={continueStep} className="inline-flex items-center gap-1 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500">
            Continue<ChevronRight size={16} aria-hidden="true"/>
          </button>}
        </div>
      </section>

      <aside aria-label="Live Mortgage Deed preview" className="flex h-[65vh] min-h-[32rem] flex-col border-t border-slate-200 bg-stone-200 dark:border-slate-800 dark:bg-slate-900 lg:h-auto lg:min-h-0 lg:flex-1 lg:border-l lg:border-t-0">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-950">
          <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider"><FileText size={15} aria-hidden="true"/>Live Simple Mortgage Deed Preview</h2>
          <button type="button" className="text-xs font-semibold text-violet-700 lg:hidden" aria-controls="mortgage-preview-frame" aria-expanded={showMobilePreview} onClick={() => setShowMobilePreview(open => !open)}>
            {showMobilePreview ? 'Hide preview' : 'Preview'}
          </button>
        </div>
        <div className={`${showMobilePreview ? 'flex' : 'hidden'} min-h-0 flex-1 p-3 lg:flex lg:p-5`}>
          <iframe
            srcDoc={html}
            id="mortgage-preview-frame"
            title="Live Simple Mortgage Deed Preview"
            sandbox=""
            className="h-full min-h-0 w-full flex-1 border-0 bg-white shadow-sm"
          />
        </div>
      </aside>
    </main>
  </div>;
};

export default MortgageDeedWizard;
