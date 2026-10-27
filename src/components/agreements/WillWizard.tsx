import { agreementBlurValidation } from '../../utils/agreementBlurValidation';
import { useClientSubmissionPrefill } from '../../hooks/useClientSubmissionPrefill';
import { StaffPartyAutofillProvider, PartyUploadButton } from '../document-autofill/PartnerPartyAutofill';
import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  type WillWitnessEntry,
  type WillWizardState,
} from '../../types/willWizardTypes';
import { compileWill, getWillClauseOrder } from '../../utils/WillCompiler';
import { reducePreviewClauseLayout } from '../../utils/previewClauseState';
import { validateWillThroughTab, validateWillState } from '../../utils/willValidation';

const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-900';
const WILL_TESTATOR_IDENTITY_PAIRS: Record<string, string> = {
  'testator.title': 'testator.fullName',
  'testator.relationshipType': 'testator.relationshipName',
};
const WILL_GUARDIAN_IDENTITY_PAIRS: Record<string, string> = {
  'guardian-title': 'guardian-name',
  'guardian-relationship-type': 'guardian-relationship-name',
};
const blankGuardian = (): WillGuardian => ({
  title: '', fullName: '', relationshipType: '', relationshipName: '', address: '', relationshipToTestator: '',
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

const createWillWitness = (): WillWitnessEntry => ({
  id: `will-witness-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`}`,
  name: '',
});

const getWillWitnessRows = (state: WillWizardState): WillWitnessEntry[] => state.witnessEntries?.length
  ? state.witnessEntries
  : [
    { id: 'legacy-witness-1', name: state.witnesses.witness1Name },
    { id: 'legacy-witness-2', name: state.witnesses.witness2Name },
  ];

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

const willFieldPreviewTarget = (path: string, fallbackFieldKey?: string, rowIndex = 0): { fieldKey?: string; targetText?: string } => {
  if (path === 'testator.pronounProfile') return { fieldKey: 'derived.testator_pronoun_1', targetText: 'ATTESTING WITNESSES' };
  if (path.startsWith('testator.')) return { fieldKey: path, targetText: 'Aged about' };
  if (path.startsWith('beneficiaries.')) {
    const rowField = path.split('.').slice(2).join('.');
    const fieldKey = rowField === 'isMinor' ? `beneficiary.${rowIndex}.name`
      : fallbackFieldKey?.replace('beneficiary.0.', `beneficiary.${rowIndex}.`);
    return { fieldKey, targetText: 'SCHEDULE' };
  }
  return { fieldKey: path };
};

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
    generateDocument: generateBaseDocument, submitDocumentForReview, sendAgreementToClient, setSelectedDocumentId, setActiveTab, showToast,
  } = useApp();
  const [state, setState] = useState<WillWizardState>(createInitialState);
  const stateRef = useRef(state);
  const clientPrefill = useClientSubmissionPrefill({ state, getState: () => stateRef.current, onApply: next => { if (generatedDocumentId) throw new Error('Use the editor to revise the saved document.'); stateRef.current = next; setState(next); setErrors({}); }, templateId: "tpl_will", taskId: selectedTaskId, generateBaseDocument });
  const generateDocument = clientPrefill.generateDocument;

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const formScrollRef = useRef<HTMLDivElement>(null);
  const pendingClauseFocusRef = useRef<string | null>(null);
  const lastPreviewTargetRef = useRef<{ fieldKey?: string; targetText?: string } | null>(null);
  const previewScrollYRef = useRef(0);
  const [activeTabIndex, setActiveTabIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [focusPath, setFocusPath] = useState('');
  const [showPreviewOnMobile, setShowPreviewOnMobile] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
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
  const compiledHtml = useMemo(() => compileWill({ ...state, clauseLayout: stateRef.current.clauseLayout ?? state.clauseLayout }, { interactive: true }), [state]);
  stateRef.current = state.clauseLayout === stateRef.current.clauseLayout
    ? state
    : { ...state, clauseLayout: stateRef.current.clauseLayout ?? state.clauseLayout };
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
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (event.data?.type === 'lexdraft-preview-scroll-position' && Number.isFinite(event.data.scrollY)) {
        previewScrollYRef.current = Math.max(0, Number(event.data.scrollY));
        lastPreviewTargetRef.current = null;
        return;
      }
      const action = event.data?.type === 'preview-clause-action' ? event.data.action : event.data?.type === 'preview-clause-edit' ? 'edit' : null;
      const clauseId = event.data?.clauseId;
      if (!['insert', 'delete', 'edit'].includes(action) || typeof clauseId !== 'string') return;
      const current = stateRef.current;
      const order = getWillClauseOrder(current.clauseLayout);
      if (!order.includes(clauseId)) return;
      const layout = { ...(current.clauseLayout || { inserted: [], deleted: [] }), order };
      let clauseLayout = layout;
      if (action === 'insert') {
        const newId = `will-inserted-${typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
        pendingClauseFocusRef.current = newId;
        clauseLayout = reducePreviewClauseLayout(layout, { type: 'insert-after', clauseId, newId });
      } else if (action === 'delete') {
        clauseLayout = reducePreviewClauseLayout(layout, { type: 'delete', clauseId });
      } else if (layout.inserted.some(clause => clause.id === clauseId) && typeof event.data?.text === 'string') {
        clauseLayout = reducePreviewClauseLayout(layout, { type: 'edit', clauseId, text: event.data.text });
      } else return;
      const next = { ...current, clauseLayout };
      stateRef.current = next;
      if (action !== 'edit' || event.data?.commit === true) setState(next);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const scrollPreviewTo = (target: { fieldKey?: string; targetText?: string; smooth?: boolean; flash?: boolean }) => {
    lastPreviewTargetRef.current = target;
    iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', ...target }, '*');
  };

  useEffect(() => {
    const firstQuestion = activeTab.groups.flatMap((group) => group.questions)[0];
    const target = firstQuestion?.kind === 'field' ? willFieldPreviewTarget(firstQuestion.path, firstQuestion.sourceFields[0])
      : firstQuestion?.kind === 'repeater' ? { fieldKey: firstQuestion.sourceFields[0] } : undefined;
    const timer = target ? window.setTimeout(() => scrollPreviewTo({ ...target, smooth: true, flash: true }), 80) : undefined;
    if (!Object.keys(errors).length) formScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    return () => { if (timer !== undefined) window.clearTimeout(timer); };
  }, [activeTabIndex]);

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
    const next = setNestedValue(stateRef.current, path, value);
    stateRef.current = next;
    setState(next);
    setErrors((current) => {
      if (!current[path]) return current;
      const next = { ...current };
      delete next[path];
      return next;
    });
  };

  const updateBeneficiary = (id: string, update: (beneficiary: WillBeneficiary) => WillBeneficiary) => {
    const next = {
      ...stateRef.current,
      beneficiaries: stateRef.current.beneficiaries.map((beneficiary) => beneficiary.id === id ? update(beneficiary) : beneficiary),
    };
    stateRef.current = next;
    setState(next);
  };

  const updateWitnessRows = (rows: WillWitnessEntry[]) => {
    const next: WillWizardState = {
      ...stateRef.current,
      witnessEntries: rows,
      witnesses: {
        ...stateRef.current.witnesses,
        witness1Name: rows[0]?.name ?? '',
        witness2Name: rows[1]?.name ?? '',
      },
    };
    stateRef.current = next;
    setState(next);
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
    if (stateRef.current !== state) setState(stateRef.current);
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
    const saveState = stateRef.current;
    const issues = validateWillState(saveState);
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
    const partnerOwnTask = isPartner && assignedTask?.assigneeId === currentUser.id;
    if (submitForReview && isPartner && !partnerOwnTask) {
      showToast('A Partner can send directly to the client only for a task assigned to themself.', 'error');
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
          { __content__: compileWill(saveState), will_state: JSON.stringify(saveState) },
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
        if (partnerOwnTask && assignedTask) {
          await sendAgreementToClient(assignedTask.id, documentId);
        } else {
          const submitted = await submitDocumentForReview(documentId);
          if (!submitted) {
            // A draft was already persisted and linked to the task. Keep this
            // wizard state and document ID so retrying cannot create duplicates.
            return;
          }
        }
      }

      setSelectedDocumentId(documentId);
      setSelectedTaskId(null);
      setActiveTab('document_editor');
      showToast(
        submitForReview ? (partnerOwnTask ? 'Will sent to the client for review.' : 'Will saved and submitted for Partner review.') : 'Will draft saved to the Document Vault.',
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

  const renderField = (question: WillFieldQuestion, paired = false) => {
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
      onFocus: () => scrollPreviewTo({ ...willFieldPreviewTarget(question.path, question.sourceFields[0]), smooth: true, flash: true }),
    };

    return <div key={question.id} data-will-input={question.path} className={`${paired ? 'min-w-0' : 'mb-5'} ${/\bage\b/i.test(question.label) ? 'max-w-36' : ''}`}>
      {question.control === 'checkbox' ? (
        <label className="flex cursor-pointer items-start gap-3 text-sm font-medium">
          <input {...common} type="checkbox" checked={Boolean(value)} onChange={(event) => updateField(question.path, event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-500" />
          <span>{question.label}{question.required && <span className="text-rose-600"> *</span>}</span>
        </label>
      ) : <>
        <label htmlFor={question.id} className="mb-1 block text-sm font-semibold">{question.label}{question.required && <span className="text-rose-600"> *</span>}</label>
        {question.helpText && <p className="mb-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{question.helpText}</p>}
        {question.control === 'yesno' ? (
          <div className="flex gap-2" role="group" aria-label={question.label}>
            {(['yes', 'no'] as const).map(choice => <button key={choice} type="button" disabled={saving || Boolean(generatedDocumentId)} aria-pressed={value === choice} onClick={() => updateField(question.path, choice)} className={`rounded-lg border px-4 py-2 text-sm font-semibold ${value === choice ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}>{choice === 'yes' ? 'Yes' : 'No'}</button>)}
          </div>
        ) : question.control === 'textarea' ? (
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

  const renderRowField = (beneficiary: WillBeneficiary, question: WillBeneficiaryRowField, paired = false) => {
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
      onFocus: () => scrollPreviewTo({ ...willFieldPreviewTarget(path, question.sourceFields[0], state.beneficiaries.findIndex((item) => item.id === beneficiary.id)), smooth: true, flash: true }),
    };

    return <div key={question.id} data-will-input={path} className={`${paired ? 'min-w-0' : 'mb-4'} ${/\bage\b/i.test(question.label) ? 'max-w-36' : ''}`}>
      {question.control === 'checkbox' ? (
        <label className="flex cursor-pointer items-start gap-3 text-sm font-medium">
          <input {...common} type="checkbox" checked={Boolean(value)} onChange={(event) => updateRowField(beneficiary, question, event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-500" />
          <span>{question.label}{question.required && <span className="text-rose-600"> *</span>}</span>
        </label>
      ) : <>
        <label htmlFor={inputId} className="mb-1 block text-sm font-semibold">{question.label}{question.required && <span className="text-rose-600"> *</span>}</label>
        {question.helpText && <p className="mb-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{question.helpText}</p>}
        {question.control === 'textarea' ? (
          <textarea {...common} rows={3} value={String(value)} onChange={(event) => updateRowField(beneficiary, question, event.target.value)} />
        ) : question.control === 'select' ? (
          <select {...common} value={String(value)} onChange={(event) => updateRowField(beneficiary, question, event.target.value)}>
            <option value="">Choose an option...</option>
            {question.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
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
          <h4 className="font-semibold">Beneficiary {index + 1}</h4><PartyUploadButton scopeId="beneficiaries" instanceId={beneficiary.id} label={`Beneficiary ${index + 1}`} />
          <button type="button" disabled={saving || Boolean(generatedDocumentId) || state.beneficiaries.length <= question.minItems} onClick={() => {
            const next = { ...stateRef.current, beneficiaries: stateRef.current.beneficiaries.filter((entry) => entry.id !== beneficiary.id) };
            stateRef.current = next;
            setState(next);
          }} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-rose-300 dark:hover:bg-rose-950" aria-label={`Remove beneficiary ${index + 1}`}>
            <Trash2 size={14} /> Remove
          </button>
        </div>
        {question.rowFields.map((rowQuestion) => {
          if (Object.values(WILL_GUARDIAN_IDENTITY_PAIRS).includes(rowQuestion.id)) return null;
          const pairedNameId = WILL_GUARDIAN_IDENTITY_PAIRS[rowQuestion.id];
          const pairedQuestion = pairedNameId
            ? question.rowFields.find(candidate => candidate.id === pairedNameId)
            : undefined;
          if (pairedQuestion) {
            if (rowQuestion.showWhen === 'rowIsMinor' && !beneficiary.isMinor) return null;
            return <div key={`identity-pair-${rowQuestion.id}`} className="mb-4 grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
              {renderRowField(beneficiary, rowQuestion, true)}
              {renderRowField(beneficiary, pairedQuestion, true)}
            </div>;
          }
          return renderRowField(beneficiary, rowQuestion);
        })}
      </section>)}
      {error && <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-300">{error}</p>}
      <button type="button" disabled={saving || Boolean(generatedDocumentId)} onClick={() => {
        const next = { ...stateRef.current, beneficiaries: [...stateRef.current.beneficiaries, createBeneficiary()] };
        stateRef.current = next;
        setState(next);
      }} className="inline-flex items-center gap-2 rounded-lg border border-blue-300 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50 disabled:opacity-50 dark:border-blue-800 dark:text-blue-200 dark:hover:bg-blue-950">
        <Plus size={15} /> Add beneficiary
      </button>
    </div>;
  };

  const renderQuestion = (question: WillQuestion) => question.kind === 'field' ? renderField(question) : renderRepeater(question);

  const renderWitnessRepeater = () => <div className="mb-5 space-y-3" data-will-input="witnesses">
    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">The two witness lines in the Will are retained. Add more witnesses when the matter requires them.</p>
    {getWillWitnessRows(state).map((witness, index) => {
      const repeatedField = `witnessEntries.${index}.name`;
      const legacyField = index === 0 ? 'witnesses.witness1Name' : 'witnesses.witness2Name';
      return <div key={witness.id} className="flex items-end gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
        <label htmlFor={`will-witness-${witness.id}`} className="min-w-0 flex-1 text-sm font-semibold">Witness {index + 1} name<input data-input-path={repeatedField} aria-invalid={!!errors[repeatedField]} aria-describedby={errors[repeatedField] ? `will-witness-${witness.id}-error` : undefined} id={`will-witness-${witness.id}`} value={witness.name} disabled={saving || Boolean(generatedDocumentId)} onFocus={() => scrollPreviewTo({ fieldKey: state.witnessEntries?.length ? repeatedField : legacyField, smooth: true, flash: true })} onChange={event => updateWitnessRows(getWillWitnessRows(stateRef.current).map((row, rowIndex) => rowIndex === index ? { ...row, name: event.target.value } : row))} className={`${inputClass} mt-1`} />{errors[repeatedField] && <span id={`will-witness-${witness.id}-error`} className="mt-1 block text-xs text-rose-700" role="alert">{errors[repeatedField]}</span>}</label>
        <PartyUploadButton scopeId="witnesses" instanceId={witness.id} label={`Witness ${index + 1}`} />{index >= 2 && <button type="button" disabled={saving || Boolean(generatedDocumentId)} aria-label={`Remove witness ${index + 1}`} onClick={() => { if (witness.name.trim() && !window.confirm(`Remove witness ${index + 1} and its name?`)) return; updateWitnessRows(getWillWitnessRows(stateRef.current).filter((_, rowIndex) => rowIndex !== index)); }} className="mb-0.5 rounded-md p-2 text-slate-500 hover:text-rose-600 disabled:opacity-50"><Trash2 size={16} /></button>}
      </div>;
    })}
    <button type="button" disabled={saving || Boolean(generatedDocumentId)} onClick={() => updateWitnessRows([...getWillWitnessRows(stateRef.current), createWillWitness()])} className="inline-flex items-center gap-2 rounded-lg border border-blue-300 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50 disabled:opacity-50 dark:border-blue-800 dark:text-blue-200 dark:hover:bg-blue-950"><Plus size={15} /> Add witness</button>
  </div>;
  return <div onBlurCapture={agreementBlurValidation('will', state, setErrors)} className="flex h-full max-h-full flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {clientPrefill.control}
      <StaffPartyAutofillProvider agreement="will" templateId="tpl_will" state={{ ...state, witnessEntries: getWillWitnessRows(state) }} getState={() => ({ ...stateRef.current, witnessEntries: getWillWitnessRows(stateRef.current) })}
        onApply={next => { stateRef.current = next; setState(next); setErrors({}); }} >
    <header className="shrink-0 border-b border-slate-200 bg-[#F7F5F2] dark:border-slate-800 dark:bg-slate-950">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3 sm:px-6 dark:border-slate-800">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-blue-700 dark:text-blue-300">Guided Legal Template</p>
          <h1 className="text-xl font-bold">Will</h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Complete the details, including both attesting witnesses, and review the live draft.</p>
        </div>
        <button type="button" onClick={() => setShowPreviewOnMobile((shown) => !shown)} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold lg:hidden dark:border-slate-700 dark:bg-slate-900">
          <Eye size={16} /> {showPreviewOnMobile ? 'Back to form' : 'Show live preview'}
        </button>
        <button type="button" onClick={() => setShowPreview((shown) => !shown)} aria-pressed={showPreview} className="hidden items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 lg:flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"><Eye size={13} />{showPreview ? 'Hide Preview' : 'Show Preview'}</button>
      </div>
      <nav aria-label="Will steps" className="flex overflow-x-auto px-3 dark:border-slate-800">
        {WILL_WIZARD_TABS.map((tab, index) => <button key={tab.id} type="button" aria-current={index === activeTabIndex ? 'step' : undefined} onClick={() => attemptNavigation(index)} className={`shrink-0 border-b-2 px-3 py-3 text-sm font-semibold sm:px-4 ${index === activeTabIndex ? 'border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-400' : index < activeTabIndex ? 'border-transparent text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}>
          <span className="mr-1.5 text-xs opacity-70">{index + 1}.</span>{tab.label}
        </button>)}
      </nav>
      <div className="h-1 bg-slate-200 dark:bg-slate-900"><div className="h-full bg-blue-600 transition-all" style={{ width: `${((activeTabIndex + 1) / WILL_WIZARD_TABS.length) * 100}%` }} /></div>
    </header>

    <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <section className={`${showPreviewOnMobile ? 'hidden' : 'flex'} min-h-0 w-full flex-col lg:flex ${showPreview ? 'lg:w-[540px] lg:flex-none xl:w-[580px]' : 'lg:mx-auto lg:max-w-3xl'}`} aria-labelledby="will-step-title">
        <div ref={formScrollRef} className="min-h-0 flex-1 overflow-y-auto px-8 py-8">
          <div className="mb-6"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">Step {activeTabIndex + 1} of {WILL_WIZARD_TABS.length}</span><span className="text-xs font-medium text-slate-500 dark:text-slate-400">{Math.round(((activeTabIndex + 1) / WILL_WIZARD_TABS.length) * 100)}% Complete</span></div><div className="mb-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${WILL_WIZARD_TABS.length}, minmax(0, 1fr))` }} aria-hidden="true">{WILL_WIZARD_TABS.map((tab, index) => <div key={tab.id} className={`h-1.5 rounded-full transition-all duration-300 ${index < activeTabIndex ? 'bg-emerald-500 dark:bg-emerald-400' : index === activeTabIndex ? 'bg-blue-600 shadow-sm dark:bg-blue-400' : 'bg-slate-200 dark:bg-slate-800'}`} title={`${index + 1}. ${tab.label}`} />)}</div><h2 id="will-step-title" className="text-xl font-bold">{activeTab.label}</h2></div>
          {hasVisibleStepErrors && <div role="alert" className="mb-5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200">
            Please complete the highlighted information before continuing.
          </div>}
          {activeTab.groups.map((group) => {
            if (activeTab.id === 'witnesses' && group.id === 'attesting-witnesses') {
              const stampQuestion = group.questions.find((question): question is WillFieldQuestion => question.kind === 'field' && question.path === 'witnesses.stampPaperSpace');
              return <section key={group.id} className="mb-8">
                <h3 className="mb-4 flex items-center justify-between gap-2 border-b border-slate-200 pb-2 font-bold dark:border-slate-800"><span>{group.title}</span>{group.questions.some(question => question.kind === 'field' && question.path === 'testator.fullName') && <PartyUploadButton scopeId="testator" label="Testator" />}</h3>
                {renderWitnessRepeater()}
                {stampQuestion && renderField(stampQuestion)}
              </section>;
            }
            return <section key={group.id} className="mb-8">
            <h3 className="mb-4 flex items-center justify-between gap-2 border-b border-slate-200 pb-2 font-bold dark:border-slate-800"><span>{group.title}</span>{group.questions.some(question => question.kind === 'field' && question.path === 'testator.fullName') && <PartyUploadButton scopeId="testator" label="Testator" />}</h3>
            {group.questions.map((question) => {
              if (question.kind !== 'field') return renderQuestion(question);
              if (Object.values(WILL_TESTATOR_IDENTITY_PAIRS).includes(question.path)) return null;
              const pairedPath = WILL_TESTATOR_IDENTITY_PAIRS[question.path];
              const pairedQuestion = pairedPath
                ? group.questions.find((candidate): candidate is WillFieldQuestion => candidate.kind === 'field' && candidate.path === pairedPath)
                : undefined;
              if (pairedQuestion) return <div key={`identity-pair-${question.id}`} className="mb-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
                {renderField(question, true)}
                {renderField(pairedQuestion, true)}
              </div>;
              return renderField(question);
            })}
            </section>;
          })}
          {activeTabIndex === WILL_WIZARD_TABS.length - 1 && <section aria-label="Save Will to Document Vault" className="mb-6 rounded-2xl border-2 border-blue-200 bg-blue-50/70 p-6 dark:border-blue-900/50 dark:bg-slate-900/80">
            <h3 className="mb-4 flex items-center gap-2 text-base font-bold"><FileText size={16} className="text-blue-700 dark:text-blue-300" /> Save to Document Vault</h3>
            {isAssigned ? (
              <div className="mb-4 rounded-lg border border-blue-100 bg-white/70 p-3 text-sm dark:border-slate-700 dark:bg-slate-950/60">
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
          {activeTabIndex < WILL_WIZARD_TABS.length - 1 && <button type="button" onClick={() => attemptNavigation(activeTabIndex + 1)} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">
            Continue <ChevronRight size={16} />
          </button>}
          {activeTabIndex === WILL_WIZARD_TABS.length - 1 && <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
            {generatedDocumentId ? <>
              {!isPartner && <button type="button" disabled={saving} onClick={() => void saveDocument(true)} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"><Send size={14} />{saving ? 'Submitting…' : 'Retry Partner Review Submission'}</button>}
              <button type="button" disabled={saving} onClick={openSavedDraft} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-60 dark:border-slate-700"><FileText size={14} /> Open Saved Draft</button>
            </> : <>
              <button type="button" disabled={saving || Boolean(selectedTaskId && !assignedTask)} onClick={() => void saveDocument(false)} className="inline-flex items-center gap-2 rounded-lg bg-slate-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"><Save size={14} />{saving ? 'Saving…' : 'Save Draft to Vault'}</button>
              {!isPartner && <button type="button" disabled={saving || Boolean(selectedTaskId && !assignedTask)} onClick={() => void saveDocument(true)} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"><Send size={14} />{saving ? 'Saving…' : 'Save & Submit for Partner Review'}</button>}
              {isPartner && assignedTask?.assigneeId === currentUser.id && <button type="button" disabled={saving} onClick={() => void saveDocument(true)} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"><Send size={14} />{saving ? 'Saving…' : 'Save & Send to Client'}</button>}
            </>}
          </div>}
        </footer>
      </section>

      <aside className={`${showPreviewOnMobile ? 'flex' : 'hidden'} ${showPreview ? 'lg:flex' : 'lg:hidden'} min-h-0 min-w-0 flex-1 flex-col border-t border-slate-200 bg-[#e8e6e3] lg:min-w-[500px] lg:border-l lg:border-t-0`} aria-label="Live Will preview">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-[#F7F5F2] px-4 py-3 dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center gap-2"><span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Live Will HTML Preview</span><span className="rounded-full bg-[#dbeaff] px-2.5 py-0.5 text-[11px] font-medium text-[#1e40af] dark:bg-blue-950 dark:text-blue-300">Auto-scroll Sync</span></div><span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-600 dark:bg-emerald-400"/>Real-time</span></div>
        <div className="flex min-h-0 flex-1 justify-center overflow-y-auto p-3 sm:p-6">
          <div className="flex min-h-full w-full max-w-[850px] flex-col overflow-hidden rounded-sm border border-slate-200/80 bg-white shadow-[0_10px_15px_-3px_rgba(0,0,0,0.1),0_4px_6px_-4px_rgba(0,0,0,0.1)] dark:border-slate-800 dark:bg-slate-900"><iframe ref={iframeRef} srcDoc={compiledHtml} title="Live Will HTML Preview" sandbox="allow-scripts" onLoad={() => {
            const clauseId = pendingClauseFocusRef.current;
            if (clauseId) {
              iframeRef.current?.contentWindow?.postMessage({ type: 'preview-clause-focus', clauseId }, '*');
              pendingClauseFocusRef.current = null;
              return;
            }
            const target = lastPreviewTargetRef.current;
            if (target) iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', ...target, smooth: false, flash: false }, '*');
            else iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-restore-scroll', scrollY: previewScrollYRef.current }, '*');
          }} className="h-full min-h-0 w-full flex-1 border-0 bg-white dark:bg-slate-900" /></div>
        </div>
      </aside>
    </main>
  </StaffPartyAutofillProvider>
    </div>;
};

export default WillWizard;
