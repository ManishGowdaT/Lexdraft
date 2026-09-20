import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, FileText, Plus, Save, Send, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CreateClientModal } from '../common/CreateClientModal';
import { canInviteClients } from '../../utils/permissions';
import { LEASE_AGREEMENT_TEMPLATE_ID, LEASE_AGREEMENT_WIZARD_TABS, validateLeaseAgreementState } from '../../config/agreements/leaseAgreementConfig';
import { DEFAULT_LEASE_STATE, type LeaseAdditionalClause, type LeaseWizardState, type PaymentInstallment, type LeaseWitness } from '../../types/leaseAgreementWizardTypes';
import type { WizardQuestion } from '../../types/houseWizardTypes';
import { compileLeaseAgreement } from '../../utils/LeaseAgreementCompiler';

const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100';
const errorClass = 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20';

function getLeaseValue(state: LeaseWizardState, path: string): unknown {
  return path.split('.').reduce<unknown>((value, segment) => {
    if (value === null || typeof value !== 'object') return undefined;
    return (value as Record<string, unknown>)[segment];
  }, state);
}

function setLeaseValue(state: LeaseWizardState, path: string, nextValue: unknown): LeaseWizardState {
  const [head, ...tail] = path.split('.');
  if (!head) return state;
  if (!tail.length) return { ...state, [head]: nextValue } as LeaseWizardState;
  const current = (state as unknown as Record<string, unknown>)[head];
  if (!current || typeof current !== 'object' || Array.isArray(current)) return state;
  const updateNested = (value: Record<string, unknown>, segments: string[]): Record<string, unknown> => {
    const [key, ...rest] = segments;
    if (!key) return value;
    if (!rest.length) return { ...value, [key]: nextValue };
    const nested = value[key];
    if (!nested || typeof nested !== 'object' || Array.isArray(nested)) return value;
    return { ...value, [key]: updateNested(nested as Record<string, unknown>, rest) };
  };
  return { ...state, [head]: updateNested(current as Record<string, unknown>, tail) } as LeaseWizardState;
}

const controlId = (path: string): string => `lease-field-${path.replace(/[^a-zA-Z0-9_-]+/g, '-')}`;
const createId = (kind: string): string => `${kind}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
const normalizeName = (value: string): string => value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();

const LeaseScalarField: React.FC<{
  question: WizardQuestion<LeaseWizardState>;
  value: unknown;
  error?: string;
  onChange: (value: string | boolean) => void;
}> = ({ question, value, error, onChange }) => {
  const key = String(question.id);
  const id = controlId(key);
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const descriptionIds = [question.helpText ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined;
  const className = `${inputClass} ${error ? errorClass : ''}`;

  if (question.type === 'checkbox') {
    return (
      <label className={`flex min-h-11 items-start gap-3 rounded-lg border px-3 py-3 text-sm ${error ? 'border-rose-500' : 'border-slate-200 dark:border-slate-800'}`}>
        <input
          id={id}
          type="checkbox"
          checked={Boolean(value)}
          onChange={event => onChange(event.target.checked)}
          aria-describedby={descriptionIds}
          className="mt-0.5 size-4 accent-violet-700"
        />
        <span>{question.label}{question.required && <span className="text-rose-500"> *</span>}</span>
      </label>
    );
  }

  const common = {
    id,
    value: String(value ?? ''),
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value),
    placeholder: question.placeholder,
    className: `${className} ${question.type === 'textarea' ? 'resize-y' : ''}`,
    'aria-invalid': Boolean(error),
    'aria-describedby': descriptionIds,
    'aria-required': question.required || undefined,
  };

  return (
    <>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {question.label}{question.required && <span className="text-rose-500"> *</span>}
      </label>
      {question.type === 'textarea'
        ? <textarea {...common} rows={4} />
        : <input {...common} type={question.type === 'date' ? 'date' : question.type === 'number' ? 'number' : key.endsWith('.mobile') ? 'tel' : 'text'} step={question.type === 'number' ? '1' : undefined} min={question.type === 'number' ? '0' : undefined} inputMode={key.endsWith('.mobile') ? 'tel' : undefined} />}
    </>
  );
};

export const LeaseAgreementWizard: React.FC = () => {
  const {
    clients, matters, tasks, selectedTaskId, currentUser, theme, setActiveTab,
    generateDocument, submitDocumentForReview, showToast, setSelectedDocumentId, setSelectedTaskId,
  } = useApp();
  const assignedTask = selectedTaskId ? tasks.find(item => item.id === selectedTaskId) : undefined;
  const [state, setState] = useState<LeaseWizardState>(() => ({
    ...DEFAULT_LEASE_STATE,
    execution: { ...DEFAULT_LEASE_STATE.execution },
    lessor: { ...DEFAULT_LEASE_STATE.lessor },
    lessee: { ...DEFAULT_LEASE_STATE.lessee },
    premises: { ...DEFAULT_LEASE_STATE.premises },
    term: { ...DEFAULT_LEASE_STATE.term },
    financials: { ...DEFAULT_LEASE_STATE.financials, payments: [] },
    utilities: { ...DEFAULT_LEASE_STATE.utilities },
    schedule: { ...DEFAULT_LEASE_STATE.schedule },
    witnesses: [],
  }));
  const [tabIndex, setTabIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [clientId, setClientId] = useState(assignedTask?.clientId || clients[0]?.id || '');
  const [matterId, setMatterId] = useState(assignedTask?.matterId || '');
  const [saving, setSaving] = useState(false);
  const [createClientOpen, setCreateClientOpen] = useState(false);
  const [previewHeight, setPreviewHeight] = useState(1100);
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const desktopIframeRef = useRef<HTMLIFrameElement>(null);
  const mobileIframeRef = useRef<HTMLIFrameElement>(null);

  const tabs = LEASE_AGREEMENT_WIZARD_TABS;
  const tab = tabs[tabIndex];
  const availableMatters = useMemo(() => matters.filter(item => item.clientId === clientId && item.status === 'active'), [matters, clientId]);
  const html = useMemo(() => compileLeaseAgreement(state), [state]);

  useEffect(() => {
    if (!assignedTask) return;
    setClientId(assignedTask.clientId);
    setMatterId(assignedTask.matterId);
  }, [assignedTask?.id, assignedTask?.clientId, assignedTask?.matterId]);

  useEffect(() => {
    if (!clientId && clients[0]) setClientId(clients[0].id);
  }, [clients, clientId]);

  useEffect(() => {
    const listener = (event: MessageEvent) => {
      if (event.source !== desktopIframeRef.current?.contentWindow && event.source !== mobileIframeRef.current?.contentWindow) return;
      if (event.data?.type === 'lexdraft-iframe-height' && Number.isFinite(event.data.height)) {
        setPreviewHeight(Math.max(700, Number(event.data.height)));
      }
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, []);

  const clearIssuesFor = (path: string) => setErrors(previous => {
    const next = { ...previous };
    for (const key of Object.keys(next)) if (key === path || key.startsWith(`${path}.`) || path.startsWith(`${key}.`)) delete next[key];
    return next;
  });

  const updateField = (path: string, value: string | number | boolean) => {
    setState(previous => setLeaseValue(previous, path, value));
    clearIssuesFor(path);
  };

  const updatePayment = (id: string, key: keyof Omit<PaymentInstallment, 'id'>, value: string | number) => {
    setState(previous => ({
      ...previous,
      financials: {
        ...previous.financials,
        payments: previous.financials.payments.map(payment => payment.id === id ? { ...payment, [key]: value } : payment),
      },
    }));
    clearIssuesFor(`financials.payments.${id}.${key}`);
  };

  const addPayment = () => {
    const payment: PaymentInstallment = { id: createId('payment'), amount: '', method: '', date: '' };
    setState(previous => ({ ...previous, financials: { ...previous.financials, payments: [...previous.financials.payments, payment] } }));
    clearIssuesFor('financials.payments');
  };

  const removePayment = (id: string) => {
    setState(previous => ({ ...previous, financials: { ...previous.financials, payments: previous.financials.payments.filter(payment => payment.id !== id) } }));
    clearIssuesFor(`financials.payments.${id}`);
    clearIssuesFor('financials.payments');
  };

  const addAdditionalClause = () => {
    const clause: LeaseAdditionalClause = { id: createId('clause'), text: '' };
    setState(previous => ({
      ...previous,
      utilities: { ...previous.utilities, additionalClauses: [...previous.utilities.additionalClauses, clause] },
    }));
  };

  const updateAdditionalClause = (id: string, text: string) => {
    setState(previous => ({
      ...previous,
      utilities: {
        ...previous.utilities,
        additionalClauses: previous.utilities.additionalClauses.map(clause => clause.id === id ? { ...clause, text } : clause),
      },
    }));
    clearIssuesFor(`utilities.additionalClauses.${id}.text`);
  };

  const removeAdditionalClause = (id: string) => {
    setState(previous => ({
      ...previous,
      utilities: {
        ...previous.utilities,
        additionalClauses: previous.utilities.additionalClauses.filter(clause => clause.id !== id),
      },
    }));
    clearIssuesFor(`utilities.additionalClauses.${id}`);
  };

  const addWitness = () => {
    if (state.witnesses.length >= 2) return;
    const witness: LeaseWitness = { id: createId('witness'), name: '' };
    setState(previous => ({ ...previous, witnesses: [...previous.witnesses, witness] }));
    clearIssuesFor('witnesses');
  };

  const updateWitness = (id: string, name: string) => {
    setState(previous => ({ ...previous, witnesses: previous.witnesses.map(witness => witness.id === id ? { ...witness, name } : witness) }));
    clearIssuesFor(`witnesses.${id}.name`);
  };

  const removeWitness = (id: string) => {
    setState(previous => ({ ...previous, witnesses: previous.witnesses.filter(witness => witness.id !== id) }));
    clearIssuesFor(`witnesses.${id}`);
    clearIssuesFor('witnesses');
  };

  const fieldBelongsToQuestion = (field: string, questionId: string): boolean => field === questionId || field.startsWith(`${questionId}.`);

  const validateTo = (end: number): Record<string, string> => {
    const visibleQuestions = tabs.slice(0, Math.max(-1, end) + 1).flatMap(item => item.groups.flatMap(entry => entry.questions));
    const issues = validateLeaseAgreementState(state);
    const found: Record<string, string> = {};
    for (const issue of issues) {
      if (visibleQuestions.some(question => fieldBelongsToQuestion(issue.field, String(question.id)))) found[issue.field] = issue.message;
    }
    setErrors(found);
    return found;
  };

  const goTo = (index: number) => {
    if (index <= tabIndex || Object.keys(validateTo(index - 1)).length === 0) {
      setTabIndex(index);
      if (index === tabs.length - 1) setShowMobilePreview(true);
    }
  };

  const normalizeIssuesToTabs = (found: Record<string, string>): number => {
    const first = tabs.findIndex(item => item.groups.some(entry => entry.questions.some(question => Object.keys(found).some(field => fieldBelongsToQuestion(field, String(question.id))))));
    return Math.max(0, first);
  };

  const save = async (submit: boolean) => {
    const found = validateTo(tabs.length - 1);
    if (Object.keys(found).length) {
      setTabIndex(normalizeIssuesToTabs(found));
      setShowMobilePreview(false);
      showToast('Please complete all required fields before saving.', 'error');
      return;
    }
    if (!clientId) return showToast('Please select a client before saving.', 'error');
    const matter = matterId || availableMatters[0]?.id;
    if (!matter) return showToast('Please select a matter before saving.', 'error');
    if (selectedTaskId && !assignedTask) return showToast('The assigned task could not be loaded. Refresh the task list and try again.', 'error');
    if (assignedTask && (clientId !== assignedTask.clientId || matter !== assignedTask.matterId)) {
      return showToast('This draft must use the client and matter on its assigned task.', 'error');
    }

    setSaving(true);
    try {
      const variables = Object.fromEntries(
        Object.entries({ ...state, __content__: html }).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]),
      );
      const task = assignedTask;
      const doc = await generateDocument(LEASE_AGREEMENT_TEMPLATE_ID, clientId, matter, variables, task?.priority || 'high', task?.dueDate, task?.id, '1.0', 'en');
      if (!doc) return;
      if (submit) await submitDocumentForReview(doc.id);
      setSelectedDocumentId(doc.id);
      setSelectedTaskId(null);
      setActiveTab('document_editor');
      showToast(submit ? 'Lease Agreement saved and submitted for Partner review.' : 'Lease Agreement draft saved to Document Vault.', 'success');
    } catch (error) {
      console.error('Lease Agreement save failed:', error);
      showToast('Could not save the Lease Agreement. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const repeatedNameWarning = (name: string): string => {
    const normalized = normalizeName(name);
    if (!normalized) return '';
    if (normalized === normalizeName(state.lessor.fullName)) return 'This witness name matches the Lessor.';
    if (normalized === normalizeName(state.lessee.fullName)) return 'This witness name matches the Lessee.';
    return '';
  };

  const renderRepeater = (question: WizardQuestion<LeaseWizardState>) => {
    const path = String(question.id);
    const parentError = errors[path];
    if (path === 'financials.payments') {
      const payments = state.financials.payments;
      return (
        <div>
          {payments.length === 0 && <p className={`rounded-lg border border-dashed p-4 text-sm ${parentError ? 'border-rose-400 text-rose-700' : 'border-slate-300 text-slate-500'}`}>No payment installments added yet.</p>}
          <div className="space-y-4">
            {payments.map((payment, index) => {
              const rowId = `lease-payment-${payment.id}`;
              const fields = [
                { key: 'amount' as const, label: 'Amount', type: 'number' },
                { key: 'method' as const, label: 'Payment method', type: 'text' },
                { key: 'date' as const, label: 'Payment date', type: 'date' },
              ];
              return (
                <fieldset key={payment.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <legend className="px-2 text-sm font-bold">Installment {index + 1}</legend>
                  {fields.map(field => {
                    const issueKey = `${path}.${payment.id}.${field.key}`;
                    const error = errors[issueKey];
                    const id = `${rowId}-${field.key}`;
                    return (
                      <div key={field.key} className="mb-3 last:mb-0">
                        <label htmlFor={id} className="mb-1 block text-sm font-semibold">{field.label}<span className="text-rose-500"> *</span></label>
                        <input
                          id={id}
                          type={field.type}
                          min={field.type === 'number' ? '0' : undefined}
                          step={field.type === 'number' ? '1' : undefined}
                          value={field.key === 'amount' ? (payment.amount === '' ? '' : String(payment.amount)) : payment[field.key]}
                          onChange={event => updatePayment(payment.id, field.key, field.key === 'amount' ? (event.target.value === '' ? '' : Number(event.target.value)) : event.target.value)}
                          className={`${inputClass} ${error ? errorClass : ''}`}
                          aria-invalid={Boolean(error)}
                          aria-describedby={error ? `${id}-error` : undefined}
                          aria-required="true"
                        />
                        {error && <p id={`${id}-error`} className="mt-1 text-xs text-rose-600">{error}</p>}
                      </div>
                    );
                  })}
                  <button type="button" onClick={() => removePayment(payment.id)} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline"><Trash2 size={13} /> Remove installment {index + 1}</button>
                </fieldset>
              );
            })}
          </div>
          <button type="button" onClick={addPayment} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-violet-300 px-3 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-900 dark:text-violet-300"><Plus size={15} /> Add payment installment</button>
          {parentError && <p className="mt-2 text-xs text-rose-600">{parentError}</p>}
        </div>
      );
    }

    if (path === 'utilities.additionalClauses') {
      const clauses = state.utilities.additionalClauses;
      return (
        <div>
          {clauses.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">No additional clauses added.</p>}
          <div className="space-y-3">
            {clauses.map((clause, index) => {
              const id = `lease-additional-clause-${clause.id}`;
              const issueKey = `utilities.additionalClauses.${clause.id}.text`;
              const error = errors[issueKey];
              return (
                <fieldset key={clause.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <legend className="px-2 text-sm font-bold">Additional clause {index + 1}</legend>
                  <label htmlFor={id} className="mb-1 block text-sm font-semibold">Clause wording</label>
                  <textarea
                    id={id}
                    value={clause.text}
                    onChange={event => updateAdditionalClause(clause.id, event.target.value)}
                    rows={4}
                    maxLength={3000}
                    placeholder="Enter the additional clause agreed by the parties"
                    className={`${inputClass} resize-y ${error ? errorClass : ''}`}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? `${id}-error` : undefined}
                  />
                  <p className="mt-1 text-xs text-slate-500">This clause will be numbered automatically in the agreement.</p>
                  {error && <p id={`${id}-error`} className="mt-1 text-xs text-rose-600">{error}</p>}
                  <button type="button" onClick={() => removeAdditionalClause(clause.id)} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline"><Trash2 size={13} /> Remove clause {index + 1}</button>
                </fieldset>
              );
            })}
          </div>
          <button type="button" onClick={addAdditionalClause} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-violet-300 px-3 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-900 dark:text-violet-300"><Plus size={15} /> Add a clause</button>
          {parentError && <p className="mt-2 text-xs text-rose-600">{parentError}</p>}
        </div>
      );
    }

    if (path === 'witnesses') {
      return (
        <div>
          {state.witnesses.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">No witnesses added. Witnesses are optional.</p>}
          <div className="space-y-3">
            {state.witnesses.map((witness, index) => {
              const id = `lease-witness-${witness.id}-name`;
              const issueKey = `witnesses.${witness.id}.name`;
              const error = errors[issueKey];
              const warning = repeatedNameWarning(witness.name);
              return (
                <fieldset key={witness.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <legend className="px-2 text-sm font-bold">Witness {index + 1}</legend>
                  <label htmlFor={id} className="mb-1 block text-sm font-semibold">Witness {index + 1} name</label>
                  <input id={id} type="text" value={witness.name} onChange={event => updateWitness(witness.id, event.target.value)} className={`${inputClass} ${error ? errorClass : ''}`} aria-invalid={Boolean(error)} aria-describedby={[error ? `${id}-error` : '', warning ? `${id}-warning` : ''].filter(Boolean).join(' ') || undefined} />
                  {error && <p id={`${id}-error`} className="mt-1 text-xs text-rose-600">{error}</p>}
                  {warning && <p id={`${id}-warning`} role="status" className="mt-2 flex items-start gap-1.5 text-xs text-amber-800 dark:text-amber-300"><AlertTriangle size={14} className="mt-px shrink-0" />{warning} Check the witness details before continuing.</p>}
                  <button type="button" onClick={() => removeWitness(witness.id)} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline"><Trash2 size={13} /> Remove witness {index + 1}</button>
                </fieldset>
              );
            })}
          </div>
          {state.witnesses.length < 2 && <button type="button" onClick={addWitness} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-violet-300 px-3 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-900 dark:text-violet-300"><Plus size={15} /> Add witness</button>}
          {parentError && <p className="mt-2 text-xs text-rose-600">{parentError}</p>}
        </div>
      );
    }
    return null;
  };

  const renderQuestion = (question: WizardQuestion<LeaseWizardState>) => {
    const key = String(question.id);
    if (question.type === 'repeater') {
      return (
        <div key={key} className="mb-6">
          <h4 className="mb-1 text-sm font-semibold">{question.label}{question.required && <span className="text-rose-500"> *</span>}</h4>
          {question.helpText && <p className="mb-2 text-xs text-slate-500">{question.helpText}</p>}
          {renderRepeater(question)}
        </div>
      );
    }
    const error = errors[key];
    return (
      <div key={key} className="mb-6">
        {question.type === 'checkbox'
          ? <LeaseScalarField question={question} value={getLeaseValue(state, key)} error={error} onChange={value => updateField(key, value)} />
          : <LeaseScalarField question={question} value={getLeaseValue(state, key)} error={error} onChange={value => updateField(key, question.type === 'number' && typeof value === 'string' ? (value === '' ? '' : Number(value)) : value)} />}
        {question.helpText && <p id={`${controlId(key)}-hint`} className="mt-1 text-xs text-slate-500">{question.helpText}</p>}
        {error && <p id={`${controlId(key)}-error`} className="mt-1 text-xs text-rose-600">{error}</p>}
      </div>
    );
  };

  const visibleIssues = validateLeaseAgreementState(state);
  const issueSummary = visibleIssues.length
    ? `${visibleIssues.length} item${visibleIssues.length === 1 ? '' : 's'} need attention before saving.`
    : 'All required information is complete.';

  return (
    <div className={`flex h-full min-h-0 flex-col ${theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      <header className="shrink-0 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-violet-600">Guided Legal Template</p>
            <h1 className="text-xl font-bold">Lease Agreement</h1>
            <p className="text-xs text-slate-500">Enter lease details and review the live agreement before saving.</p>
          </div>
          <button type="button" onClick={() => setActiveTab('document_generator')} className="shrink-0 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-900">Back</button>
        </div>
        <nav aria-label="Lease Agreement steps" className="flex overflow-x-auto border-t border-slate-100 dark:border-slate-800">
          {tabs.map((item, index) => (
            <button key={item.id} type="button" aria-current={index === tabIndex ? 'step' : undefined} onClick={() => goTo(index)} className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold ${index === tabIndex ? 'border-violet-600 text-violet-700' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}>
              <span className="mr-1.5 text-xs opacity-70">{index + 1}</span>{item.label}
            </button>
          ))}
        </nav>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section className="min-h-0 w-full overflow-y-auto p-4 sm:p-6 lg:w-[46%]" aria-labelledby="lease-current-step">
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-violet-600">Step {tabIndex + 1} of {tabs.length}</p>
          <h2 id="lease-current-step" className="mb-6 text-xl font-bold">{tab.label}</h2>

          {tabIndex < tabs.length - 1 && tab.groups.map(entry => (
            <div key={entry.id} className="mb-8">
              <h3 className="mb-4 border-b border-slate-200 pb-2 font-bold dark:border-slate-800">{entry.title}</h3>
              {entry.questions.map(renderQuestion)}
            </div>
          ))}

          {tabIndex === tabs.length - 1 && (
            <div className="space-y-5">
              <section className={`rounded-xl border p-4 ${visibleIssues.length ? 'border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30' : 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/20'}`} aria-live="polite">
                <h3 className="font-bold">Review your information</h3>
                <p className="mt-1 text-sm">{issueSummary}</p>
                {visibleIssues.length > 0 && <ul className="mt-3 list-inside list-disc space-y-1 text-sm">{visibleIssues.map((issue, index) => <li key={`${issue.field}-${issue.code}-${index}`}>{issue.message}</li>)}</ul>}
              </section>

              <section className="rounded-xl border-2 border-violet-200 bg-violet-50 p-5 dark:border-violet-900/60 dark:bg-slate-900">
                <h3 className="mb-4 flex items-center gap-2 font-bold"><FileText size={16} /> Save to Document Vault</h3>
                <label htmlFor="lease-client" className="mb-1 block text-sm font-semibold">Client<select id="lease-client" value={clientId} onChange={event => { setClientId(event.target.value); setMatterId(''); }} disabled={Boolean(assignedTask)} className={`${inputClass} mt-1 disabled:opacity-60`}><option value="">Select client...</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
                <div className="mb-3 flex justify-end"><button type="button" disabled={!canInviteClients(currentUser) || Boolean(assignedTask)} onClick={() => setCreateClientOpen(true)} className="text-xs font-bold text-violet-700 disabled:opacity-50">+ Create New Client</button></div>
                <label htmlFor="lease-matter" className="block text-sm font-semibold">Matter<select id="lease-matter" value={matterId || availableMatters[0]?.id || ''} onChange={event => setMatterId(event.target.value)} disabled={Boolean(assignedTask)} className={`${inputClass} mt-1 disabled:opacity-60`}><option value="">Select matter...</option>{availableMatters.map(matter => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}</select></label>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" disabled={saving} onClick={() => void save(false)} className="inline-flex items-center gap-2 rounded-lg bg-slate-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"><Save size={15} /> Save Draft</button>
                  <button type="button" disabled={saving} onClick={() => void save(true)} className="inline-flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"><Send size={15} />{saving ? 'Saving...' : 'Save & Submit for Review'}</button>
                </div>
                {!clients.length && <p className="mt-3 text-xs text-amber-800 dark:text-amber-300">No client data is available in this preview environment. Select a client after connecting to your workspace.</p>}
              </section>
            </div>
          )}

          <div className="mt-8 flex justify-between border-t border-slate-200 pt-5 dark:border-slate-800">
            <button type="button" disabled={tabIndex === 0} onClick={() => setTabIndex(index => Math.max(0, index - 1))} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-40 dark:border-slate-700"><ChevronLeft size={16} /> Back</button>
            {tabIndex < tabs.length - 1 && <button type="button" onClick={() => { if (Object.keys(validateTo(tabIndex)).length === 0) { const next = tabIndex + 1; setTabIndex(next); if (next === tabs.length - 1) setShowMobilePreview(true); } }} className="inline-flex items-center gap-1 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white">Continue <ChevronRight size={16} /></button>}
          </div>

          <div className="mt-5 lg:hidden">
            <button type="button" onClick={() => setShowMobilePreview(value => !value)} aria-expanded={showMobilePreview} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-left text-sm font-semibold dark:border-slate-700 dark:bg-slate-900">{showMobilePreview ? 'Hide live preview' : 'Show live preview'}</button>
            {showMobilePreview && <div className="mt-3 overflow-hidden rounded-lg border border-slate-300 bg-white"><iframe ref={mobileIframeRef} srcDoc={html} title="Live Lease Agreement Preview" className="w-full border-0 bg-white" style={{ height: `${previewHeight}px`, minHeight: 700 }} /></div>}
          </div>
        </section>

        <aside className="hidden min-h-0 min-w-0 flex-1 flex-col border-l border-slate-200 bg-stone-200 lg:flex dark:border-slate-800">
          <div className="border-b border-slate-200 bg-white px-4 py-3 text-xs font-bold uppercase tracking-wider dark:border-slate-800 dark:bg-slate-950">Live Lease Agreement Preview</div>
          <div className="min-h-0 flex-1 overflow-y-auto p-5"><iframe ref={desktopIframeRef} srcDoc={html} title="Live Lease Agreement Preview" className="w-full border-0 bg-white" style={{ height: `${previewHeight}px`, minHeight: 700 }} /></div>
        </aside>
      </div>
      <CreateClientModal isOpen={createClientOpen} onClose={() => setCreateClientOpen(false)} onCreated={(client, matter) => { setClientId(client.id); setMatterId(matter.id); }} />
    </div>
  );
};

export default LeaseAgreementWizard;
