import { agreementBlurValidation } from '../../utils/agreementBlurValidation';
import { agreementInputErrors } from '../../utils/agreementInputErrors';
import { useClientSubmissionPrefill } from '../../hooks/useClientSubmissionPrefill';
import { StaffPartyAutofillProvider, PartyUploadButton } from '../document-autofill/PartnerPartyAutofill';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Eye, FileText, Plus, Save, Send, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AssignedTaskClientMatterSummary } from './AssignedTaskClientMatterSummary';
import { CreateClientModal } from '../common/CreateClientModal';
import { canInviteClients } from '../../utils/permissions';
import { LEASE_AGREEMENT_TEMPLATE_ID, LEASE_AGREEMENT_WIZARD_TABS, validateLeaseAgreementState } from '../../config/agreements/leaseAgreementConfig';
import { DEFAULT_LEASE_STATE, type LeaseAdditionalClause, type LeaseParty as LegacyLeaseParty, type LeaseWizardState, type PaymentInstallment, type LeaseWitness } from '../../types/leaseAgreementWizardTypes';
import type { WizardQuestion } from '../../types/houseWizardTypes';
import { compileLeaseAgreement, getLeaseClauseOrder } from '../../utils/LeaseAgreementCompiler';
import { reducePreviewClauseLayout } from '../../utils/previewClauseState';
import { updateAmountWords } from '../../../shared/amountToWords';

const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100';
const errorClass = 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20';
type LeaseParty = LegacyLeaseParty & { id?: string };
const LEASE_PARTY_IDENTITY_PAIRS: Record<string, string> = {
  'lessor.salutation': 'lessor.fullName',
  'lessor.relationType': 'lessor.relationName',
  'lessee.salutation': 'lessee.fullName',
  'lessee.relationType': 'lessee.relationName',
};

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

type LeasePreviewTarget = { fieldKey: string } | { targetId: string };

const leaseFieldPreviewTarget = (path: string): LeasePreviewTarget => path === 'utilities.useStandardUtilitiesClause'
  ? { targetId: 'lease-terms' }
  : { fieldKey: path };

const LeaseScalarField: React.FC<{
  question: WizardQuestion<LeaseWizardState>;
  value: unknown;
  error?: string;
  onChange: (value: string | boolean) => void;
  onFocus: () => void;
}> = ({ question, value, error, onChange, onFocus }) => {
  const key = String(question.id);
  const id = controlId(key);
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const descriptionIds = [question.helpText ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined;
  const className = `${inputClass} ${error ? errorClass : ''}`;

  if (question.type === 'yesno') {
    return <>
      <label className="mb-1 block text-sm font-semibold">{question.label}</label>
      {question.helpText && <p id={hintId} className="mb-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{question.helpText}</p>}
      <div className="flex gap-2" role="group" aria-label={question.label}>
        {(['yes', 'no'] as const).map(choice => <button key={choice} type="button" aria-pressed={value === choice} onFocus={onFocus} onClick={() => onChange(choice)} className={`min-h-11 rounded-lg border px-4 text-sm font-semibold ${value === choice ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100'}`}>{choice === 'yes' ? 'Yes' : 'No'}</button>)}
      </div>
    </>;
  }

  if (question.type === 'checkbox') {
    return (
      <label className={`flex min-h-11 items-start gap-3 rounded-lg border px-3 py-3 text-sm ${error ? 'border-rose-500' : 'border-slate-200 dark:border-slate-800'}`}>
        <input
          id={id}
          type="checkbox"
          checked={Boolean(value)}
          onFocus={onFocus}
          onChange={event => onChange(event.target.checked)}
          aria-describedby={descriptionIds}
          className="mt-0.5 size-4 accent-blue-700"
        />
        <span>{question.label}{question.required && <span className="text-rose-500"> *</span>}</span>
      </label>
    );
  }

  if (question.type === 'select') {
    return <>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {question.label}{question.required && <span className="text-rose-500"> *</span>}
      </label>
      <select
        id={id}
        value={String(value ?? '')}
        onFocus={onFocus}
        onChange={event => onChange(event.target.value)}
        className={className}
        aria-invalid={Boolean(error)}
        aria-describedby={descriptionIds}
        aria-required={question.required || undefined}
      >
        <option value="">Select...</option>
        {question.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </>;
  }

  const common = {
    id,
    value: String(value ?? ''),
    onFocus,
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
    generateDocument: generateBaseDocument, submitDocumentForReview, showToast, setSelectedDocumentId, setSelectedTaskId,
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
    clauseLayout: { order: [], inserted: [], deleted: [] },
  }));
  const clientPrefill = useClientSubmissionPrefill({ state, getState: () => state, onApply: next => { setState(next); setErrors({}); }, templateId: "tpl_lease_agreement", taskId: selectedTaskId, generateBaseDocument });
  const generateDocument = clientPrefill.generateDocument;

  const [tabIndex, setTabIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [clientId, setClientId] = useState(assignedTask?.clientId || clients[0]?.id || '');
  const [matterId, setMatterId] = useState(assignedTask?.matterId || '');
  const [saving, setSaving] = useState(false);
  const [createClientOpen, setCreateClientOpen] = useState(false);
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const desktopIframeRef = useRef<HTMLIFrameElement>(null);
  const mobileIframeRef = useRef<HTMLIFrameElement>(null);
  const formScrollRef = useRef<HTMLElement>(null);
  const lastPreviewTargetRef = useRef<LeasePreviewTarget | null>(null);
  const desktopPreviewScrollYRef = useRef(0);
  const mobilePreviewScrollYRef = useRef(0);

  const tabs = LEASE_AGREEMENT_WIZARD_TABS;
  const tab = tabs[tabIndex];
  const availableMatters = useMemo(() => matters.filter(item => item.clientId === clientId && item.status === 'active'), [matters, clientId]);
  const html = useMemo(() => compileLeaseAgreement(state, { interactive: true }), [state]);
  const exportHtml = useMemo(() => compileLeaseAgreement(state), [state]);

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
      if (event.data?.type === 'lexdraft-preview-scroll-position' && Number.isFinite(event.data.scrollY)) {
        if (event.source === desktopIframeRef.current?.contentWindow) desktopPreviewScrollYRef.current = Math.max(0, Number(event.data.scrollY));
        if (event.source === mobileIframeRef.current?.contentWindow) mobilePreviewScrollYRef.current = Math.max(0, Number(event.data.scrollY));
        lastPreviewTargetRef.current = null;
        return;
      }
      const action = event.data?.type === 'preview-clause-action' ? event.data.action : event.data?.type === 'preview-clause-edit' ? 'edit' : null;
      const clauseId = event.data?.clauseId;
      if (!['insert', 'delete', 'edit'].includes(action) || typeof clauseId !== 'string') return;
      const known = getLeaseClauseOrder(state);
      if (!known.includes(clauseId)) return;
      const baseLayout = { ...(state.clauseLayout || { inserted: [], deleted: [] }), order: known };
      if (action === 'insert') {
        const newId = createId('preview-clause');
        const layout = reducePreviewClauseLayout(baseLayout, { type: 'insert-after', clauseId, newId });
        setState(previous => ({ ...previous, clauseLayout: layout }));
      } else if (action === 'delete') {
        const layout = reducePreviewClauseLayout(baseLayout, { type: 'delete', clauseId });
        setState(previous => ({
          ...previous,
          clauseLayout: layout,
          ...(clauseId.startsWith('custom-') ? { utilities: { ...previous.utilities, additionalClauses: previous.utilities.additionalClauses.filter(clause => `custom-${clause.id}` !== clauseId) } } : {}),
        }));
      } else if (baseLayout.inserted.some(clause => clause.id === clauseId) && typeof event.data?.text === 'string') {
        setState(previous => ({ ...previous, clauseLayout: reducePreviewClauseLayout(previous.clauseLayout || baseLayout, { type: 'edit', clauseId, text: event.data.text }) }));
      }
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, [state]);

  const postPreviewMessage = (frame: HTMLIFrameElement | null, data: Record<string, unknown>) => {
    frame?.contentWindow?.postMessage(data, '*');
  };

  const scrollPreviewTo = (target: LeasePreviewTarget, smooth = true) => {
    lastPreviewTargetRef.current = target;
    const message = { type: 'lexdraft-scroll-to', ...target, smooth, flash: true };
    postPreviewMessage(desktopIframeRef.current, message);
    postPreviewMessage(mobileIframeRef.current, message);
  };

  const restorePreviewPosition = (frame: HTMLIFrameElement, mobile: boolean) => {
    if (lastPreviewTargetRef.current) {
      postPreviewMessage(frame, { type: 'lexdraft-scroll-to', ...lastPreviewTargetRef.current, smooth: false, flash: false });
    } else {
      postPreviewMessage(frame, { type: 'lexdraft-restore-scroll', scrollY: mobile ? mobilePreviewScrollYRef.current : desktopPreviewScrollYRef.current });
    }
  };

  const focusInvalidField = (path: string) => {
    const nodes = Array.from(formScrollRef.current?.querySelectorAll<HTMLElement>('[data-lease-field-path]') || []);
    const wrapper = nodes.find(node => node.dataset.leaseFieldPath === path || path.startsWith(`${node.dataset.leaseFieldPath}.`));
    const control = wrapper?.querySelector<HTMLElement>('input, textarea, select, button');
    control?.focus({ preventScroll: true });
    wrapper?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    scrollPreviewTo(leaseFieldPreviewTarget(path));
  };

  useEffect(() => {
    const stepTargets: Record<string, string> = {
      executionDetails: 'execution.executionDate',
      lessorDetails: 'lessor.fullName',
      lesseeDetails: 'lessee.fullName',
      premisesAndTerms: 'premises.premisesAddress',
      financialTerms: 'financials.totalLeaseAmount',
      scheduleAndWitnesses: 'schedule.buildingDescription',
      reviewPreview: 'execution.executionDate',
    };
    formScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    const timer = window.setTimeout(() => scrollPreviewTo(leaseFieldPreviewTarget(stepTargets[tabs[tabIndex]?.id] || 'execution.executionDate')), 80);
    return () => window.clearTimeout(timer);
  }, [tabIndex]);

  const clearIssuesFor = (path: string) => setErrors(previous => {
    const next = { ...previous };
    for (const key of Object.keys(next)) if (key === path || key.startsWith(`${path}.`) || path.startsWith(`${key}.`)) delete next[key];
    return next;
  });

  const updateField = (path: string, value: string | number | boolean) => {
    setState(previous => {
      const updated = setLeaseValue(previous, path, value);
      return path === 'financials.totalLeaseAmount'
        ? setLeaseValue(updated, 'financials.totalLeaseAmountWords', updateAmountWords(previous.financials.totalLeaseAmount, previous.financials.totalLeaseAmountWords, typeof value === 'boolean' ? '' : value))
        : updated;
    });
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
    const witness: LeaseWitness = { id: createId('witness'), name: '' };
    setState(previous => ({ ...previous, witnesses: [...previous.witnesses, witness] }));
    clearIssuesFor('witnesses');
  };

  const updateWitness = (id: string, name: string) => {
    setState(previous => ({ ...previous, witnesses: previous.witnesses.map(witness => witness.id === id ? { ...witness, name } : witness) }));
    clearIssuesFor(`witnesses.${id}.name`);
  };

  const partyRows = (role: 'lessor' | 'lessee'): LeaseParty[] => {
    const rows = role === 'lessor' ? state.lessors : state.lessees;
    return (rows?.length ? rows : [role === 'lessor' ? state.lessor : state.lessee]).map((row, index) => ({ ...row, id: (row as LeaseParty).id || `${role}-${index + 1}` }));
  };

  const updatePartyRows = (role: 'lessor' | 'lessee', rows: LeaseParty[]) => {
    setState(previous => ({
      ...previous,
      [role === 'lessor' ? 'lessors' : 'lessees']: rows,
      [role]: rows[0] || previous[role],
    }));
  };

  const renderPartyRepeater = (role: 'lessor' | 'lessee', questions: WizardQuestion<LeaseWizardState>[]) => {
    const rows = partyRows(role);
    const roleLabel = role === 'lessor' ? 'Lessor' : 'Lessee';
    const valueFor = (party: LeaseParty, index: number, key: string): unknown => index === 0
      ? (party as unknown as Record<string, unknown>)[key]
      : (party as unknown as Record<string, unknown>)[key];
    const pathFor = (index: number, key: string): string => index === 0 ? `${role}.${key}` : `${role}s.${index}.${key}`;
    return <div className="space-y-4">
      {rows.map((party, index) => <fieldset key={`${role}-${index}`} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
        <legend className="flex w-full items-center justify-between gap-2 px-2 text-sm font-bold"><span>{roleLabel} {index + 1}</span><PartyUploadButton scopeId={`${role}s`} instanceId={party.id || `${role}-${index + 1}`} label={`${roleLabel} ${index + 1}`} /></legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {questions.map(question => {
            const sourcePath = String(question.id);
            const field = sourcePath.slice(role.length + 1);
            const path = pathFor(index, field);
            const issue = index === 0 ? errors[sourcePath] : errors[path];
            const id = controlId(path);
            const localQuestion = { ...question, id: path } as WizardQuestion<LeaseWizardState>;
            return <div key={path} className={`${field === 'address' ? 'sm:col-span-2' : ''} ${field === 'age' ? 'sm:max-w-36' : ''}`} data-lease-field-path={path}>
              <LeaseScalarField
                question={localQuestion}
                value={valueFor(party, index, field)}
                error={issue}
                onFocus={() => scrollPreviewTo(leaseFieldPreviewTarget(path))}
                onChange={value => {
                  const next = rows.map((row, rowIndex) => rowIndex === index ? { ...row, [field]: value } : row);
                  updatePartyRows(role, next);
                  clearIssuesFor(path);
                  if (index === 0) clearIssuesFor(sourcePath);
                }}
              />
              {issue && <p id={`${id}-error`} className="mt-1 text-xs text-rose-600">{issue}</p>}
            </div>;
          })}
        </div>
        {rows.length > 1 && <button type="button" onClick={() => updatePartyRows(role, rows.filter((_, rowIndex) => rowIndex !== index))} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline"><Trash2 size={13} /> Remove {roleLabel.toLowerCase()} {index + 1}</button>}
      </fieldset>)}
      <button type="button" onClick={() => updatePartyRows(role, [...rows, { id: `lease-party-${crypto.randomUUID()}`, salutation: '', fullName: '', relationLine: '', relationType: '', relationName: '', age: '', address: '', mobile: '' }])} className="inline-flex items-center gap-2 rounded-lg border border-blue-300 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300"><Plus size={15} /> Add {roleLabel.toLowerCase()}</button>
    </div>;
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
    for (const role of ['lessor', 'lessee'] as const) {
      const rows = partyRows(role);
      rows.slice(1).forEach((party, offset) => {
        const index = offset + 1;
        const label = role === 'lessor' ? 'Lessor' : 'Lessee';
        for (const [key, value, required, fieldLabel] of [
          ['fullName', party.fullName, true, `${label} full legal name`],
          ['age', party.age, true, `${label} age`],
          ['address', party.address, true, `${label} address`],
        ] as const) {
          const path = `${role}s.${index}.${key}`;
          if (!String(value ?? '').trim()) found[path] = `${fieldLabel} is required.`;
          else if (key === 'age' && (!/^[0-9]{1,3}$/.test(String(value).trim()) || Number(value) < 1)) found[path] = 'Age must be a whole number greater than zero.';
        }
      });
    }
    Object.assign(found, agreementInputErrors('lease', state, tabs.slice(0, end + 1).map(tab => tab.label)));
    setErrors(found);
    return found;
  };

  const goTo = (index: number) => {
    if (index <= tabIndex) {
      setTabIndex(index);
      if (index === tabs.length - 1) setShowMobilePreview(true);
      return;
    }
    const found = validateTo(index - 1);
    if (Object.keys(found).length === 0) {
      setTabIndex(index);
      if (index === tabs.length - 1) setShowMobilePreview(true);
    } else {
      setTabIndex(normalizeIssuesToTabs(found));
      const firstInvalid = Object.keys(found)[0];
      if (firstInvalid) window.setTimeout(() => focusInvalidField(firstInvalid), 80);
    }
  };

  const normalizeIssuesToTabs = (found: Record<string, string>): number => {
    const paths = Object.keys(found);
    const partyTab = paths.some(path => path === 'lessor' || path.startsWith('lessor.') || path.startsWith('lessors.'))
      ? 'lessorDetails'
      : paths.some(path => path === 'lessee' || path.startsWith('lessee.') || path.startsWith('lessees.'))
        ? 'lesseeDetails'
        : undefined;
    if (partyTab) return tabs.findIndex(item => item.id === partyTab);
    const first = tabs.findIndex(item => item.groups.some(entry => entry.questions.some(question => paths.some(field => fieldBelongsToQuestion(field, String(question.id))))));
    return Math.max(0, first);
  };

  const save = async (submit: boolean) => {
    const found = validateTo(tabs.length - 1);
    if (Object.keys(found).length) {
      const firstInvalid = Object.keys(found)[0];
      setTabIndex(normalizeIssuesToTabs(found));
      setShowMobilePreview(false);
      if (firstInvalid) window.setTimeout(() => focusInvalidField(firstInvalid), 120);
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
        Object.entries({ ...state, __content__: exportHtml }).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]),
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
                      <div key={field.key} className="mb-3 last:mb-0" data-lease-field-path={issueKey}>
                        <label htmlFor={id} className="mb-1 block text-sm font-semibold">{field.label}<span className="text-rose-500"> *</span></label>
                        <input
                          id={id}
                          type={field.type}
                          min={field.type === 'number' ? '0' : undefined}
                          step={field.type === 'number' ? '1' : undefined}
                          value={field.key === 'amount' ? (payment.amount === '' ? '' : String(payment.amount)) : payment[field.key]}
                          onFocus={() => scrollPreviewTo(leaseFieldPreviewTarget(issueKey))}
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
          <button type="button" onClick={addPayment} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-blue-300 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300"><Plus size={15} /> Add payment installment</button>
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
                <fieldset key={clause.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800" data-lease-field-path={issueKey}>
                  <legend className="px-2 text-sm font-bold">Additional clause {index + 1}</legend>
                  <label htmlFor={id} className="mb-1 block text-sm font-semibold">Clause wording</label>
                  <textarea
                    id={id}
                    value={clause.text}
                    onFocus={() => scrollPreviewTo(leaseFieldPreviewTarget(issueKey))}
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
          <button type="button" onClick={addAdditionalClause} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-blue-300 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300"><Plus size={15} /> Add a clause</button>
          {parentError && <p className="mt-2 text-xs text-rose-600">{parentError}</p>}
        </div>
      );
    }

    if (path === 'witnesses') {
      return (
        <div>
          {state.witnesses.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">Add at least one witness to continue.</p>}
          <div className="space-y-3">
            {state.witnesses.map((witness, index) => {
              const id = `lease-witness-${witness.id}-name`;
              const issueKey = `witnesses.${witness.id}.name`;
              const error = errors[issueKey];
              const warning = repeatedNameWarning(witness.name);
              return (
                <fieldset key={witness.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800" data-lease-field-path={issueKey}>
                  <legend className="flex w-full items-center justify-between gap-2 px-2 text-sm font-bold"><span>Witness {index + 1}</span><PartyUploadButton scopeId="witnesses" instanceId={witness.id} label={`Witness ${index + 1}`} /></legend>
                  <label htmlFor={id} className="mb-1 block text-sm font-semibold">Witness {index + 1} name</label>
                  <input id={id} type="text" value={witness.name} onFocus={() => scrollPreviewTo(leaseFieldPreviewTarget(issueKey))} onChange={event => updateWitness(witness.id, event.target.value)} className={`${inputClass} ${error ? errorClass : ''}`} aria-invalid={Boolean(error)} aria-describedby={[error ? `${id}-error` : '', warning ? `${id}-warning` : ''].filter(Boolean).join(' ') || undefined} />
                  {error && <p id={`${id}-error`} className="mt-1 text-xs text-rose-600">{error}</p>}
                  {warning && <p id={`${id}-warning`} role="status" className="mt-2 flex items-start gap-1.5 text-xs text-amber-800 dark:text-amber-300"><AlertTriangle size={14} className="mt-px shrink-0" />{warning} Check the witness details before continuing.</p>}
                  <button type="button" onClick={() => removeWitness(witness.id)} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline"><Trash2 size={13} /> Remove witness {index + 1}</button>
                </fieldset>
              );
            })}
          </div>
          <button type="button" onClick={addWitness} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-blue-300 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300"><Plus size={15} /> Add witness</button>
          {parentError && <p className="mt-2 text-xs text-rose-600">{parentError}</p>}
        </div>
      );
    }
    return null;
  };

  const renderQuestion = (question: WizardQuestion<LeaseWizardState>, paired = false) => {
    const key = String(question.id);
    if (question.type === 'repeater') {
      return (
        <div key={key} className="mb-6" data-lease-field-path={key}>
          <h4 className="mb-1 text-sm font-semibold">{question.label}{question.required && <span className="text-rose-500"> *</span>}</h4>
          {question.helpText && <p className="mb-2 text-xs text-slate-500">{question.helpText}</p>}
          {renderRepeater(question)}
        </div>
      );
    }
    const error = errors[key];
    return (
      <div key={key} className={`${paired ? 'min-w-0' : 'mb-6'}`} data-lease-field-path={key}>
        {question.type === 'checkbox'
          ? <LeaseScalarField question={question} value={getLeaseValue(state, key)} error={error} onChange={value => updateField(key, value)} onFocus={() => scrollPreviewTo(leaseFieldPreviewTarget(key))} />
          : <LeaseScalarField question={question} value={getLeaseValue(state, key)} error={error} onChange={value => updateField(key, question.type === 'number' && typeof value === 'string' ? (value === '' ? '' : Number(value)) : value)} onFocus={() => scrollPreviewTo(leaseFieldPreviewTarget(key))} />}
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
    <div onBlurCapture={agreementBlurValidation('lease', state, setErrors)} className={`flex h-full max-h-full flex-col overflow-hidden ${theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      {clientPrefill.control}
      <StaffPartyAutofillProvider agreement="lease" templateId="tpl_lease_agreement" state={{ ...state, lessors: partyRows('lessor'), lessees: partyRows('lessee') }}
        onApply={next => { setState(next); setErrors({}); }} >
      <header className="shrink-0 border-b border-slate-200 bg-[#F7F5F2] dark:border-slate-800 dark:bg-slate-950">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-4 py-3 sm:px-6 dark:border-slate-800">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-blue-700">Guided Legal Template</p>
            <h1 className="text-xl font-bold">Lease Agreement</h1>
            <p className="text-xs text-slate-500">Enter lease details and review the live agreement before saving.</p>
          </div>
          <div className="flex shrink-0 items-center gap-2"><button type="button" onClick={() => setShowPreview(value => !value)} aria-pressed={showPreview} className="hidden items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 lg:flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"><Eye size={13} />{showPreview ? 'Hide Preview' : 'Show Preview'}</button><button type="button" onClick={() => setActiveTab('document_generator')} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-900">Back</button></div>
        </div>
        <nav aria-label="Lease Agreement steps" className="flex overflow-x-auto dark:border-slate-800">
          {tabs.map((item, index) => (
            <button key={item.id} type="button" aria-current={index === tabIndex ? 'step' : undefined} onClick={() => goTo(index)} className={`whitespace-nowrap border-b-2 px-5 py-3 text-sm font-semibold ${index === tabIndex ? 'border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-400' : index < tabIndex ? 'border-transparent text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}>
              <span className="mr-1.5 text-xs opacity-70">{index + 1}</span>{item.label}
            </button>
          ))}
        </nav>
        <div className="h-1 bg-slate-200 dark:bg-slate-900"><div className="h-full bg-blue-600 transition-all" style={{ width: `${((tabIndex + 1) / tabs.length) * 100}%` }} /></div>
      </header>

      <div className="flex shrink-0 gap-2 border-b border-slate-200 bg-white p-2 lg:hidden dark:border-slate-800 dark:bg-slate-950"><button type="button" onClick={() => setShowMobilePreview(false)} aria-pressed={!showMobilePreview} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${!showMobilePreview ? 'bg-blue-700 text-white' : 'border border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-300'}`}>Form</button><button type="button" onClick={() => setShowMobilePreview(true)} aria-pressed={showMobilePreview} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${showMobilePreview ? 'bg-blue-700 text-white' : 'border border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-300'}`}>Preview</button></div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        <section ref={formScrollRef} className={`${showMobilePreview ? 'hidden lg:block' : 'block'} w-full overflow-y-auto px-8 py-8 ${showPreview ? 'lg:w-[540px] lg:shrink-0 xl:w-[580px]' : 'lg:mx-auto lg:max-w-3xl'}`} aria-labelledby="lease-current-step">
          <div className="mb-6"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">Step {tabIndex + 1} of {tabs.length}</span><span className="text-xs font-medium text-slate-500 dark:text-slate-400">{Math.round(((tabIndex + 1) / tabs.length) * 100)}% Complete</span></div><div className="mb-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }} aria-hidden="true">{tabs.map((item, index) => <div key={item.id} className={`h-1.5 rounded-full transition-all duration-300 ${index < tabIndex ? 'bg-emerald-500 dark:bg-emerald-400' : index === tabIndex ? 'bg-blue-600 shadow-sm dark:bg-blue-400' : 'bg-slate-200 dark:bg-slate-800'}`} title={`${index + 1}. ${item.label}`} />)}</div><h2 id="lease-current-step" className="text-xl font-bold">{tab.label}</h2></div>

          {tabIndex < tabs.length - 1 && tab.groups.map(entry => (
            <div key={entry.id} className="mb-8">
              <h3 className="mb-4 border-b border-slate-200 pb-2 font-bold dark:border-slate-800">{entry.title}</h3>
              {(entry.id === 'lessor' || entry.id === 'lessee')
                ? renderPartyRepeater(entry.id, entry.questions)
                : entry.questions.map(question => {
                const key = String(question.id);
                if (Object.values(LEASE_PARTY_IDENTITY_PAIRS).includes(key)) return null;
                const pairedNamePath = LEASE_PARTY_IDENTITY_PAIRS[key];
                const pairedQuestion = pairedNamePath
                  ? entry.questions.find(candidate => String(candidate.id) === pairedNamePath)
                  : undefined;
                if (pairedQuestion) return <div key={`identity-pair-${key}`} className="mb-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
                  {renderQuestion(question, true)}
                  {renderQuestion(pairedQuestion, true)}
                </div>;
                return renderQuestion(question);
              })}
            </div>
          ))}

          {tabIndex === tabs.length - 1 && (
            <div className="space-y-5">
              <section className={`rounded-xl border p-4 ${visibleIssues.length ? 'border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30' : 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/20'}`} aria-live="polite">
                <h3 className="font-bold">Review your information</h3>
                <p className="mt-1 text-sm">{issueSummary}</p>
                {visibleIssues.length > 0 && <ul className="mt-3 list-inside list-disc space-y-1 text-sm">{visibleIssues.map((issue, index) => <li key={`${issue.field}-${issue.code}-${index}`}>{issue.message}</li>)}</ul>}
              </section>

              <section className="rounded-2xl border-2 border-blue-200 bg-blue-50/70 p-6 dark:border-blue-900/50 dark:bg-slate-900/80">
                <h3 className="mb-4 flex items-center gap-2 font-bold"><FileText size={16} /> Save to Document Vault</h3>
                {selectedTaskId ? <AssignedTaskClientMatterSummary taskId={selectedTaskId} task={assignedTask} clients={clients} matters={matters} /> : <><label htmlFor="lease-client" className="mb-1 block text-sm font-semibold">Client<select id="lease-client" value={clientId} onChange={event => { setClientId(event.target.value); setMatterId(''); }} className={`${inputClass} mt-1`}><option value="">Select client...</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
                <div className="mb-3 flex justify-end"><button type="button" disabled={!canInviteClients(currentUser)} onClick={() => setCreateClientOpen(true)} className="text-xs font-bold text-blue-700 disabled:opacity-50">+ Create New Client</button></div>
                <label htmlFor="lease-matter" className="block text-sm font-semibold">Matter<select id="lease-matter" value={matterId || availableMatters[0]?.id || ''} onChange={event => setMatterId(event.target.value)} className={`${inputClass} mt-1`}><option value="">Select matter...</option>{availableMatters.map(matter => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}</select></label></>}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" disabled={saving} onClick={() => void save(false)} className="inline-flex items-center gap-2 rounded-lg bg-slate-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"><Save size={15} /> Save Draft</button>
                  <button type="button" disabled={saving} onClick={() => void save(true)} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"><Send size={15} />{saving ? 'Saving...' : 'Save & Submit for Review'}</button>
                </div>
                {!clients.length && <p className="mt-3 text-xs text-amber-800 dark:text-amber-300">No client data is available in this preview environment. Select a client after connecting to your workspace.</p>}
              </section>
            </div>
          )}

          <div className="mt-8 flex justify-between border-t border-slate-200 pt-5 dark:border-slate-800">
            <button type="button" disabled={tabIndex === 0} onClick={() => goTo(Math.max(0, tabIndex - 1))} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-40 dark:border-slate-700"><ChevronLeft size={16} /> Back</button>
            {tabIndex < tabs.length - 1 && <button type="button" onClick={() => goTo(tabIndex + 1)} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white">Continue <ChevronRight size={16} /></button>}
          </div>

        </section>

        <aside className={`${showMobilePreview ? 'flex' : 'hidden'} ${showPreview ? 'lg:flex' : 'lg:hidden'} min-h-0 min-w-0 flex-1 flex-col border-t border-slate-200 bg-[#e8e6e3] dark:border-slate-800 dark:bg-[#121316] lg:min-w-[500px] lg:border-l lg:border-t-0`}>
          <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-[#F7F5F2] px-4 py-3 dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center gap-2"><span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Live Lease Agreement Preview</span><span className="rounded-full bg-[#dbeaff] px-2.5 py-0.5 text-[11px] font-medium text-[#1e40af] dark:bg-blue-950 dark:text-blue-300">Auto-scroll Sync</span></div><span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-600 dark:bg-emerald-400"/>Real-time</span></div>
          <div className={`${showMobilePreview ? 'flex' : 'hidden'} min-h-0 flex-1 justify-center overflow-y-auto p-3 lg:hidden`}><div className="flex min-h-full w-full max-w-[850px] flex-col overflow-hidden rounded-sm border border-slate-200/80 bg-white shadow-[0_10px_15px_-3px_rgba(0,0,0,0.1),0_4px_6px_-4px_rgba(0,0,0,0.1)]"><iframe ref={mobileIframeRef} srcDoc={html} title="Live Lease Agreement Preview" onLoad={event => restorePreviewPosition(event.currentTarget, true)} className="h-full min-h-0 w-full flex-1 border-0 bg-white" /></div></div>
          {showPreview && <div className="hidden min-h-0 flex-1 justify-center overflow-y-auto p-6 lg:flex"><div className="flex min-h-full w-full max-w-[850px] flex-col overflow-hidden rounded-sm border border-slate-200/80 bg-white shadow-[0_10px_15px_-3px_rgba(0,0,0,0.1),0_4px_6px_-4px_rgba(0,0,0,0.1)]"><iframe ref={desktopIframeRef} srcDoc={html} title="Live Lease Agreement Preview" onLoad={event => restorePreviewPosition(event.currentTarget, false)} className="h-full min-h-0 w-full flex-1 border-0 bg-white" /></div></div>}
        </aside>
      </div>
      <CreateClientModal isOpen={createClientOpen && !selectedTaskId} onClose={() => setCreateClientOpen(false)} onCreated={(client, matter) => { setClientId(client.id); setMatterId(matter.id); }} />
    </StaffPartyAutofillProvider>
    </div>
  );
};

export default LeaseAgreementWizard;
