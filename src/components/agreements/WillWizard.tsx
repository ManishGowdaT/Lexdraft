import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, FileText, Plus, Save, Send, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  hasMinorBeneficiary,
  WILL_WIZARD_TABS,
  type WillBeneficiaryRepeater,
  type WillBeneficiaryRowField,
  type WillFieldQuestion,
  type WillQuestion,
  type WillTabId,
} from '../../config/agreements/willConfig';
import {
  DEFAULT_WILL_STATE,
  type WillBeneficiary,
  type WillGuardian,
  type WillWizardState,
} from '../../types/willWizardTypes';
import { compileWill } from '../../utils/WillCompiler';
import { validateWillThroughTab, validateWillState } from '../../utils/willValidation';

const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-violet-900';
const blankGuardian = (): WillGuardian => ({
  title: '', fullName: '', relationshipType: '', address: '', relationshipToTestator: '',
});

const createBeneficiaryId = (): string => {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return `will-beneficiary-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
};

const createBeneficiary = (): WillBeneficiary => ({
  id: createBeneficiaryId(),
  fullName: '',
  relationshipLine: '',
  ageYears: '',
  isMinor: false,
});

const createInitialState = (): WillWizardState => ({
  ...DEFAULT_WILL_STATE,
  execution: { ...DEFAULT_WILL_STATE.execution },
  testator: { ...DEFAULT_WILL_STATE.testator },
  beneficiaries: [createBeneficiary()],
  recitals: { ...DEFAULT_WILL_STATE.recitals },
  schedule: { ...DEFAULT_WILL_STATE.schedule },
  witnesses: { ...DEFAULT_WILL_STATE.witnesses },
});

const getNestedValue = (state: WillWizardState, path: string): string | boolean => {
  const [section, key] = path.split('.');
  const sectionValue = state[section as keyof WillWizardState] as unknown as Record<string, unknown>;
  const value = sectionValue?.[key];
  return typeof value === 'boolean' ? value : String(value ?? '');
};

const setNestedValue = (state: WillWizardState, path: string, value: string | boolean): WillWizardState => {
  const [section, key] = path.split('.');
  const current = state[section as keyof WillWizardState] as unknown as Record<string, unknown>;
  return {
    ...state,
    [section]: { ...current, [key]: value },
  } as WillWizardState;
};

const rowPath = (beneficiary: WillBeneficiary, path: WillBeneficiaryRowField['path']): string =>
  `beneficiaries.${beneficiary.id}.${path}`;

const getRowValue = (beneficiary: WillBeneficiary, path: WillBeneficiaryRowField['path']): string | boolean => {
  if (path.startsWith('guardian.')) {
    const key = path.slice('guardian.'.length) as keyof WillGuardian;
    return beneficiary.guardian?.[key] ?? '';
  }
  return beneficiary[path as keyof Omit<WillBeneficiary, 'id' | 'guardian'>] as string | boolean;
};

export const WillWizard: React.FC = () => {
  const {
    clients, matters, tasks, templates, currentUser, selectedTaskId, setSelectedTaskId,
    generateDocument, submitDocumentForReview, setSelectedDocumentId, setActiveTab, showToast,
  } = useApp();
  const [state, setState] = useState<WillWizardState>(createInitialState);
  const [activeTabIndex, setActiveTabIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [focusPath, setFocusPath] = useState('');
  const [showPreviewOnMobile, setShowPreviewOnMobile] = useState(false);
  const [clientId, setClientId] = useState('');
  const [matterId, setMatterId] = useState('');
  const [saving, setSaving] = useState(false);
  const [generatedDocumentId, setGeneratedDocumentId] = useState<string | null>(null);
  const assignedTask = selectedTaskId ? tasks.find((task) => task.id === selectedTaskId) : undefined;
  const selectedTemplateId = assignedTask?.templateId || 'tpl_will';
  const template = templates.find((item) => item.id === selectedTemplateId);
  const isAssigned = Boolean(selectedTaskId);
  const isPartner = currentUser.role === 'boss';
  const availableMatters = useMemo(
    () => matters.filter((matter) => matter.clientId === clientId && matter.status === 'active'),
    [matters, clientId],
  );
  const activeTab = WILL_WIZARD_TABS[activeTabIndex];
  const compiledHtml = useMemo(() => compileWill(state), [state]);
  const allIssues = useMemo(() => validateWillState(state), [state]);
  const errorsForActiveTab = allIssues.filter((issue) => issue.tabId === activeTab.id);
  const hasVisibleStepErrors = errorsForActiveTab.some((issue) => Boolean(errors[issue.path]));

  useEffect(() => {
    if (assignedTask) {
      setClientId(assignedTask.clientId);
      setMatterId(assignedTask.matterId);
    }
  }, [assignedTask?.id, assignedTask?.clientId, assignedTask?.matterId]);

  useEffect(() => {
    if (isAssigned) return;
    if (!clientId && clients[0]) setClientId(clients[0].id);
  }, [isAssigned, clientId, clients]);

  useEffect(() => {
    if (isAssigned) return;
    if (!availableMatters.some((matter) => matter.id === matterId)) {
      setMatterId(availableMatters[0]?.id || '');
    }
  }, [isAssigned, availableMatters, matterId]);

  useEffect(() => {
    if (!focusPath) return;
    const wrapper = Array.from(document.querySelectorAll<HTMLElement>('[data-will-input]'))
      .find((element) => element.dataset.willInput === focusPath);
    const input = wrapper?.querySelector<HTMLElement>('input, textarea, select');
    input?.focus();
    wrapper?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setFocusPath('');
  }, [focusPath, activeTabIndex, errors]);

  const updateField = (path: string, value: string | boolean) => {
    setState((current) => setNestedValue(current, path, value));
    setErrors((current) => {
      if (!current[path]) return current;
      const next = { ...current };
      delete next[path];
      return next;
    });
  };

  const updateBeneficiary = (id: string, update: (beneficiary: WillBeneficiary) => WillBeneficiary) => {
    setState((current) => ({
      ...current,
      beneficiaries: current.beneficiaries.map((beneficiary) => beneficiary.id === id ? update(beneficiary) : beneficiary),
    }));
  };

  const updateRowField = (beneficiary: WillBeneficiary, field: WillBeneficiaryRowField, value: string | boolean) => {
    const path = rowPath(beneficiary, field.path);
    updateBeneficiary(beneficiary.id, (current) => {
      if (field.path.startsWith('guardian.')) {
        const key = field.path.slice('guardian.'.length) as keyof WillGuardian;
        return { ...current, guardian: { ...(current.guardian ?? blankGuardian()), [key]: value } };
      }
      const key = field.path as keyof Omit<WillBeneficiary, 'id' | 'guardian'>;
      return { ...current, [key]: value } as WillBeneficiary;
    });
    setErrors((current) => {
      if (!current[path]) return current;
      const next = { ...current };
      delete next[path];
      return next;
    });
  };

  const attemptNavigation = (targetIndex: number) => {
    if (targetIndex > activeTabIndex) {
      const issues = validateWillThroughTab(state, targetIndex - 1);
      if (issues.length) {
        const nextErrors = Object.fromEntries(issues.map((issue) => [issue.path, issue.message]));
        const first = issues[0];
        const firstTabIndex = WILL_WIZARD_TABS.findIndex((tab) => tab.id === first.tabId);
        setErrors(nextErrors);
        setActiveTabIndex(Math.max(firstTabIndex, 0));
        setFocusPath(first.path);
        setShowPreviewOnMobile(false);
        return;
      }
    }
    setErrors({});
    setActiveTabIndex(Math.max(0, Math.min(targetIndex, WILL_WIZARD_TABS.length - 1)));
    setShowPreviewOnMobile(false);
  };

  const saveDocument = async (submitForReview: boolean) => {
    const issues = validateWillState(state);
    if (issues.length) {
      setErrors(Object.fromEntries(issues.map((issue) => [issue.path, issue.message])));
      const firstIssue = issues[0];
      const firstTabIndex = WILL_WIZARD_TABS.findIndex((tab) => tab.id === firstIssue.tabId);
      setActiveTabIndex(Math.max(firstTabIndex, 0));
      setFocusPath(firstIssue.path);
      setShowPreviewOnMobile(false);
      showToast('Please complete the highlighted Will fields before saving.', 'error');
      return;
    }

    if (isAssigned && !assignedTask) {
      showToast('The assigned task could not be loaded. Refresh tasks and try again.', 'error');
      return;
    }
    if (assignedTask && assignedTask.templateId !== 'tpl_will') {
      showToast('The selected task is not assigned to the Will template.', 'error');
      return;
    }
    if (assignedTask?.documentId && !generatedDocumentId) {
      setSelectedDocumentId(assignedTask.documentId);
      setSelectedTaskId(null);
      setActiveTab('document_editor');
      return;
    }
    if (!clientId || !matterId) {
      showToast('Select a client and active matter before saving.', 'error');
      return;
    }
    if (assignedTask && (clientId !== assignedTask.clientId || matterId !== assignedTask.matterId)) {
      showToast('This Will must use the client and matter on its assigned task.', 'error');
      return;
    }
    if (!template) {
      showToast('The Will template is unavailable. Refresh templates and try again.', 'error');
      return;
    }
    if (submitForReview && isPartner) {
      showToast('Only the assigned lawyer can submit this Will for Partner review.', 'error');
      return;
    }

    setSaving(true);
    try {
      let documentId = generatedDocumentId;
      if (!documentId) {
        const document = await generateDocument(
          'tpl_will',
          clientId,
          matterId,
          { __content__: compiledHtml, will_state: JSON.stringify(state) },
          assignedTask?.priority || 'high',
          assignedTask?.dueDate || undefined,
          assignedTask?.id,
          template.version || '1.0',
          'en',
        );
        if (!document?.id) return;
        documentId = document.id;
        setGeneratedDocumentId(documentId);
      }

      if (submitForReview) {
        const submitted = await submitDocumentForReview(documentId);
        if (!submitted) {
          // A draft was already persisted and linked to the task. Keep this
          // wizard state and document ID so retrying cannot create duplicates.
          return;
        }
      }

      setSelectedDocumentId(documentId);
      setSelectedTaskId(null);
      setActiveTab('document_editor');
      showToast(
        submitForReview ? 'Will saved and submitted for Partner review.' : 'Will draft saved to the Document Vault.',
        'success',
      );
    } catch (error) {
      console.error('Will save failed:', error);
      showToast('Could not save the Will. Your entered details are still available; please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openSavedDraft = () => {
    if (!generatedDocumentId) return;
    setSelectedDocumentId(generatedDocumentId);
    setSelectedTaskId(null);
    setActiveTab('document_editor');
  };

  const renderField = (question: WillFieldQuestion) => {
    if (question.showWhen === 'hasMinorBeneficiary' && !hasMinorBeneficiary(state)) return null;
    const value = getNestedValue(state, question.path);
    const error = errors[question.path];
    const common = {
      id: question.id,
      className: inputClass,
      disabled: saving || Boolean(generatedDocumentId),
      'aria-invalid': Boolean(error),
      'aria-describedby': error ? `${question.id}-error` : undefined,
      'data-will-input': question.path,
    };

    return <div key={question.id} data-will-input={question.path} className="mb-5">
      {question.control === 'checkbox' ? (
        <label className="flex cursor-pointer items-start gap-3 text-sm font-medium">
          <input {...common} type="checkbox" checked={Boolean(value)} onChange={(event) => updateField(question.path, event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-700 focus:ring-violet-500" />
          <span>{question.label}{question.required && <span className="text-rose-600"> *</span>}</span>
        </label>
      ) : <>
        <label htmlFor={question.id} className="mb-1 block text-sm font-semibold">{question.label}{question.required && <span className="text-rose-600"> *</span>}</label>
        {question.helpText && <p className="mb-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{question.helpText}</p>}
        {question.control === 'textarea' ? (
          <textarea {...common} rows={4} value={String(value)} onChange={(event) => updateField(question.path, event.target.value)} />
        ) : question.control === 'select' ? (
          <select {...common} value={String(value)} onChange={(event) => updateField(question.path, event.target.value)}>
            <option value="">Choose an option...</option>
            {question.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        ) : (
          <input {...common} type={question.control === 'date' ? 'date' : 'text'} value={String(value)} onChange={(event) => updateField(question.path, event.target.value)} />
        )}
      </>}
      {error && <p id={`${question.id}-error`} role="alert" className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">{error}</p>}
    </div>;
  };

  const renderRowField = (beneficiary: WillBeneficiary, question: WillBeneficiaryRowField) => {
    if (question.showWhen === 'rowIsMinor' && !beneficiary.isMinor) return null;
    const path = rowPath(beneficiary, question.path);
    const value = getRowValue(beneficiary, question.path);
    const error = errors[path];
    const inputId = `${question.id}-${beneficiary.id}`;
    const common = {
      id: inputId,
      className: inputClass,
      disabled: saving || Boolean(generatedDocumentId),
      'aria-invalid': Boolean(error),
      'aria-describedby': error ? `${inputId}-error` : undefined,
      'data-will-input': path,
    };

    return <div key={question.id} data-will-input={path} className="mb-4">
      {question.control === 'checkbox' ? (
        <label className="flex cursor-pointer items-start gap-3 text-sm font-medium">
          <input {...common} type="checkbox" checked={Boolean(value)} onChange={(event) => updateRowField(beneficiary, question, event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-700 focus:ring-violet-500" />
          <span>{question.label}{question.required && <span className="text-rose-600"> *</span>}</span>
        </label>
      ) : <>
        <label htmlFor={inputId} className="mb-1 block text-sm font-semibold">{question.label}{question.required && <span className="text-rose-600"> *</span>}</label>
        {question.helpText && <p className="mb-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{question.helpText}</p>}
        {question.control === 'textarea' ? (
          <textarea {...common} rows={3} value={String(value)} onChange={(event) => updateRowField(beneficiary, question, event.target.value)} />
        ) : <input {...common} type="text" value={String(value)} onChange={(event) => updateRowField(beneficiary, question, event.target.value)} />}
      </>}
      {error && <p id={`${inputId}-error`} role="alert" className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">{error}</p>}
    </div>;
  };

  const renderRepeater = (question: WillBeneficiaryRepeater) => {
    const error = errors[question.path];
    return <div key={question.id} data-will-input={question.path} className="space-y-4">
      {question.helpText && <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{question.helpText}</p>}
      {state.beneficiaries.map((beneficiary, index) => <section key={beneficiary.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
          <h4 className="font-semibold">Beneficiary {index + 1}</h4>
          <button type="button" disabled={saving || Boolean(generatedDocumentId) || state.beneficiaries.length <= question.minItems} onClick={() => setState((current) => ({ ...current, beneficiaries: current.beneficiaries.filter((entry) => entry.id !== beneficiary.id) }))} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-rose-300 dark:hover:bg-rose-950" aria-label={`Remove beneficiary ${index + 1}`}>
            <Trash2 size={14} /> Remove
          </button>
        </div>
        {question.rowFields.map((rowQuestion) => renderRowField(beneficiary, rowQuestion))}
      </section>)}
      {error && <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-300">{error}</p>}
      <button type="button" disabled={saving || Boolean(generatedDocumentId)} onClick={() => setState((current) => ({ ...current, beneficiaries: [...current.beneficiaries, createBeneficiary()] }))} className="inline-flex items-center gap-2 rounded-lg border border-violet-300 px-3 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50 disabled:opacity-50 dark:border-violet-800 dark:text-violet-200 dark:hover:bg-violet-950">
        <Plus size={15} /> Add beneficiary
      </button>
    </div>;
  };

  const renderQuestion = (question: WillQuestion) => question.kind === 'field' ? renderField(question) : renderRepeater(question);
  return <div className="flex h-full min-h-0 flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
    <header className="shrink-0 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-violet-700 dark:text-violet-300">Guided Legal Template</p>
          <h1 className="text-xl font-bold">Will</h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Complete the details, including both attesting witnesses, and review the live draft.</p>
        </div>
        <button type="button" onClick={() => setShowPreviewOnMobile((shown) => !shown)} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold lg:hidden dark:border-slate-700">
          <Eye size={16} /> {showPreviewOnMobile ? 'Back to form' : 'Show live preview'}
        </button>
      </div>
      <nav aria-label="Will steps" className="flex overflow-x-auto border-t border-slate-100 px-3 dark:border-slate-800">
        {WILL_WIZARD_TABS.map((tab, index) => <button key={tab.id} type="button" aria-current={index === activeTabIndex ? 'step' : undefined} onClick={() => attemptNavigation(index)} className={`shrink-0 border-b-2 px-3 py-3 text-sm font-semibold sm:px-4 ${index === activeTabIndex ? 'border-violet-700 text-violet-800 dark:text-violet-300' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}>
          <span className="mr-1.5 text-xs opacity-70">{index + 1}.</span>{tab.label}
        </button>)}
      </nav>
    </header>

    <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <section className={`${showPreviewOnMobile ? 'hidden' : 'flex'} min-h-0 w-full flex-col lg:flex lg:w-[46%]`} aria-labelledby="will-step-title">
        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-violet-700 dark:text-violet-300">Step {activeTabIndex + 1} of {WILL_WIZARD_TABS.length}</p>
          <h2 id="will-step-title" className="mb-6 text-xl font-bold">{activeTab.label}</h2>
          {hasVisibleStepErrors && <div role="alert" className="mb-5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200">
            Please complete the highlighted information before continuing.
          </div>}
          {activeTab.groups.map((group) => <section key={group.id} className="mb-8">
            <h3 className="mb-4 border-b border-slate-200 pb-2 font-bold dark:border-slate-800">{group.title}</h3>
            {group.questions.map(renderQuestion)}
          </section>)}
          {activeTabIndex === WILL_WIZARD_TABS.length - 1 && <section aria-label="Save Will to Document Vault" className="mb-6 rounded-2xl border-2 border-violet-200 bg-violet-50/70 p-5 dark:border-violet-900/50 dark:bg-slate-900/80">
            <h3 className="mb-4 flex items-center gap-2 text-base font-bold"><FileText size={16} className="text-violet-700 dark:text-violet-300" /> Save to Document Vault</h3>
            {isAssigned ? (
              <div className="mb-4 rounded-lg border border-violet-100 bg-white/70 p-3 text-sm dark:border-slate-700 dark:bg-slate-950/60">
                <p><span className="font-semibold">Client:</span> {clients.find((client) => client.id === assignedTask?.clientId)?.name || 'Loading assigned client…'}</p>
                <p className="mt-1"><span className="font-semibold">Matter:</span> {matters.find((matter) => matter.id === assignedTask?.matterId)?.title || 'Loading assigned matter…'}</p>
                {assignedTask && <p className="mt-1 text-xs text-slate-500">This Will will be linked to task: {assignedTask.title}</p>}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-semibold">Client
                  <select disabled={saving || Boolean(generatedDocumentId)} value={clientId} onChange={(event) => { setClientId(event.target.value); setMatterId(''); }} className={`${inputClass} mt-1`}>
                    <option value="">Select a client…</option>
                    {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-semibold">Active matter
                  <select disabled={saving || Boolean(generatedDocumentId)} value={matterId} onChange={(event) => setMatterId(event.target.value)} className={`${inputClass} mt-1`}>
                    <option value="">Select an active matter…</option>
                    {availableMatters.map((matter) => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}
                  </select>
                </label>
              </div>
            )}
            {selectedTaskId && !assignedTask && <p role="alert" className="mb-4 text-xs font-medium text-rose-700 dark:text-rose-300">Loading the assigned task… If it does not appear, refresh tasks before saving.</p>}
            {generatedDocumentId ? (
              <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                <p className="font-semibold">The Will draft was saved, but Partner review submission did not complete.</p>
                <p className="mt-1 text-xs">Your entered details are saved. Retry submission or open the saved draft using the actions below.</p>
              </div>
            ) : null}
          </section>}
        </div>
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-950">
          <button type="button" disabled={activeTabIndex === 0} onClick={() => attemptNavigation(activeTabIndex - 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-40 dark:border-slate-700">
            <ChevronLeft size={16} /> Back
          </button>
          {activeTabIndex < WILL_WIZARD_TABS.length - 1 && <button type="button" onClick={() => attemptNavigation(activeTabIndex + 1)} className="inline-flex items-center gap-1 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800">
            Continue <ChevronRight size={16} />
          </button>}
          {activeTabIndex === WILL_WIZARD_TABS.length - 1 && <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
            {generatedDocumentId ? <>
              {!isPartner && <button type="button" disabled={saving} onClick={() => void saveDocument(true)} className="inline-flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"><Send size={14} />{saving ? 'Submitting…' : 'Retry Partner Review Submission'}</button>}
              <button type="button" disabled={saving} onClick={openSavedDraft} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-60 dark:border-slate-700"><FileText size={14} /> Open Saved Draft</button>
            </> : <>
              <button type="button" disabled={saving || Boolean(selectedTaskId && !assignedTask)} onClick={() => void saveDocument(false)} className="inline-flex items-center gap-2 rounded-lg bg-slate-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"><Save size={14} />{saving ? 'Saving…' : 'Save Draft to Vault'}</button>
              {!isPartner && <button type="button" disabled={saving || Boolean(selectedTaskId && !assignedTask)} onClick={() => void saveDocument(true)} className="inline-flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"><Send size={14} />{saving ? 'Saving…' : 'Save & Submit for Partner Review'}</button>}
            </>}
          </div>}
        </footer>
      </section>

      <aside className={`${showPreviewOnMobile ? 'flex' : 'hidden'} min-h-0 w-full flex-col border-l border-slate-200 bg-stone-200 lg:flex lg:flex-1`} aria-label="Live Will preview">
        <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-3 text-xs font-bold uppercase tracking-wider dark:border-slate-800 dark:bg-slate-950">Live Will HTML Preview</div>
        <div className="min-h-0 flex-1 overflow-auto p-3 sm:p-5">
          <iframe srcDoc={compiledHtml} title="Live Will HTML Preview" sandbox="" className="h-[calc(100vh-220px)] min-h-[620px] w-full border-0 bg-white shadow-sm" />
        </div>
      </aside>
    </main>
  </div>;
};

export default WillWizard;
