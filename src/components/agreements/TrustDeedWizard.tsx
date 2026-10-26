import { NumericInput } from '../common/NumericInput';
import { agreementBlurValidation } from '../../utils/agreementBlurValidation';
import { agreementInputErrors } from '../../utils/agreementInputErrors';
import { useClientSubmissionPrefill } from '../../hooks/useClientSubmissionPrefill';
import { StaffPartyAutofillProvider, PartyUploadButton } from '../document-autofill/PartnerPartyAutofill';
import React, { useMemo, useRef, useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Eye, FileText, Plus, Save, Send, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TRUST_DEED_TEMPLATE_ID, TRUST_DEED_WIZARD_TABS, type TrustFieldPath, type TrustQuestion, type TrustTabId } from '../../config/agreements/trustDeedConfig';
import { DEFAULT_TRUST_STATE, type TrustAuthor, type TrustNamedSigner, type TrustWizardState } from '../../types/trustDeedWizardTypes';
import { compileTrustDeed, getTrustDeedClauseOrder, getTrustDeedCompileIssues } from '../../utils/TrustDeedCompiler';
import { reducePreviewClauseLayout } from '../../utils/previewClauseState';
import { updateAmountWords } from '../../../shared/amountToWords';

const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20';
const TRUST_AUTHOR_IDENTITY_PAIRS: Record<string, string> = {
  'author1.title': 'author1.fullName',
  'author1.relationType': 'author1.relationName',
  'author2.title': 'author2.fullName',
  'author2.relationType': 'author2.relationName',
};

const trustFieldPreviewTarget = (path: TrustFieldPath): { fieldKey?: string; targetText?: string } => {
  const direct: Partial<Record<TrustFieldPath, string>> = {
    stampPaperSpace: 'stampPaperSpace',
    'execution.executionDate': 'execution.date',
    'author1.title': 'author_1.title', 'author1.fullName': 'author_1.full_name', 'author1.relationType': 'author_1.relation_type', 'author1.relationName': 'author_1.relation_name', 'author1.address': 'author_1.address',
    'author2.title': 'author_2.title', 'author2.fullName': 'author_2.full_name', 'author2.relationType': 'author_2.relation_type', 'author2.relationName': 'author_2.relation_name', 'author2.address': 'author_2.address',
    'corpus.amountNumeric': 'corpus.amount_numeric', 'corpus.amountWords': 'corpus.amount_words',
    'trust.name': 'trust.name', 'trust.officeAddress': 'trust.office_address',
    'governance.minTrustees': 'trustees.minimum_count', 'governance.maxTrustees': 'trustees.maximum_count',
    'governance.meetingIntervalMonths': 'meetings.interval_months', 'governance.noticeDays': 'meetings.notice_days', 'governance.quorumNumber': 'meetings.quorum_number',
    'trusteeSignatures.1.name': 'trustee_1.name_for_signature', 'trusteeSignatures.2.name': 'trustee_2.name_for_signature', 'trusteeSignatures.3.name': 'trustee_3.name_for_signature', 'trusteeSignatures.4.name': 'trustee_4.name_for_signature', 'trusteeSignatures.5.name': 'trustee_5.name_for_signature',
    'witnesses.1.name': 'witness_1.name', 'witnesses.2.name': 'witness_2.name',
  };
  if (path === 'accountingPeriod.useStandardPeriod') return { fieldKey: 'accounting.period' };
  return { fieldKey: direct[path] ?? path };
};

const cloneDefaultState = (): TrustWizardState => structuredClone(DEFAULT_TRUST_STATE);

const trustAuthorRows = (state: TrustWizardState): TrustAuthor[] => (state.authors?.length ? state.authors : [state.author1, state.author2]).map((row, index) => ({ ...row, id: row.id || `author-${index + 1}` }));
const trustTrusteeRows = (state: TrustWizardState): TrustNamedSigner[] => state.trustees ?? [1, 2, 3, 4, 5].map(slot => ({ id: `trustee-${slot}`, name: state.trusteeSignatures.find(item => item.slot === slot)?.name ?? '' }));
const trustWitnessRows = (state: TrustWizardState): TrustNamedSigner[] => state.witnessEntries ?? [1, 2].map(slot => ({ id: `witness-${slot}`, name: state.witnesses.find(item => item.slot === slot)?.name ?? '' }));

const TrustAuthorsRepeater: React.FC<{
  values: TrustAuthor[];
  errors: Record<string, string>;
  onChange: (rows: TrustAuthor[]) => void;
  onFocusField: (fieldKey: string) => void;
}> = ({ values, errors, onChange, onFocusField }) => {
  const update = (index: number, changes: Partial<TrustAuthor>) => onChange(values.map((row, rowIndex) => rowIndex === index ? { ...row, ...changes } : row));
  const remove = (index: number) => {
    const row = values[index];
    if (Object.entries(row).some(([key, value]) => key !== 'id' && String(value ?? '').trim()) && !window.confirm(`Remove Author ${index + 1} and their details?`)) return;
    if (values.length > 1) onChange(values.filter((_, rowIndex) => rowIndex !== index));
  };
  return <div className="space-y-4">
    <p className="text-sm text-slate-600">Add every Author of the Trust. Names, relationship details, addresses, and signature lines stay synchronized with the deed.</p>
    {values.map((author, index) => {
      const root = `authors.${index}`;
      const field = (name: string) => `${root}.${({ fullName: 'full_name', relationName: 'relation_name', relationType: 'relation_type' } as Record<string, string>)[name] || name}`;
      const text = (key: 'fullName' | 'relationName' | 'address', title: string, textarea = false) => <label className="block text-sm font-semibold">{title} *{textarea
        ? <textarea data-trust-path={field(key)} rows={3} value={author[key]} onFocus={() => onFocusField(field(key === 'fullName' ? 'full_name' : key === 'relationName' ? 'relation_name' : 'address'))} onChange={event => update(index, { [key]: event.target.value })} className={`${inputClass} mt-1 resize-y`} />
        : <input data-trust-path={field(key)} value={author[key]} onFocus={() => onFocusField(field(key === 'fullName' ? 'full_name' : 'relation_name'))} onChange={event => update(index, { [key]: event.target.value })} className={`${inputClass} mt-1`} />}</label>;
      return <fieldset key={author.id || `author-${index}`} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <legend className="sr-only">Author {index + 1}</legend>
        <div className="flex items-center justify-between"><h4 className="font-semibold">Author {index + 1}</h4><PartyUploadButton scopeId="authors" instanceId={author.id || `author-${index + 1}`} label={`Author ${index + 1}`} />{values.length > 1 && <button type="button" aria-label={`Remove Author ${index + 1}`} onClick={() => remove(index)} className="rounded-md p-2 text-slate-500 hover:text-rose-600"><Trash2 size={16} /></button>}</div>
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
          <label className="block text-sm font-semibold">Salutation *<select data-trust-path={field('title')} value={author.title} onFocus={() => onFocusField(field('title'))} onChange={event => update(index, { title: event.target.value })} className={`${inputClass} mt-1`}><option value="">Select...</option>{['Sri.', 'Smt.', 'Mr.', 'Mrs.', 'Ms.'].map(title => <option key={title}>{title}</option>)}</select></label>
          {text('fullName', 'Full name')}
        </div>
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
          <label className="block text-sm font-semibold">Relation type *<select data-trust-path={field('relation_type')} value={author.relationType} onFocus={() => onFocusField(field('relation_type'))} onChange={event => update(index, { relationType: event.target.value })} className={`${inputClass} mt-1`}><option value="">Select...</option>{['S/o.', 'W/o.', 'D/o.', 'C/o.'].map(relation => <option key={relation}>{relation}</option>)}</select></label>
          {text('relationName', "Relative's name")}
        </div>
        {text('address', 'Full residential address', true)}
        {Object.entries(errors).filter(([key]) => key.startsWith(`${root}.`)).map(([key, error]) => <p key={key} className="text-xs text-rose-700" role="alert">{error}</p>)}
      </fieldset>;
    })}
    <button type="button" onClick={() => onChange([...values, { id: `author-${crypto.randomUUID?.() ?? Date.now()}`, title: '', fullName: '', relationType: '', relationName: '', address: '' }])} className="inline-flex items-center gap-2 rounded-lg border border-emerald-600 px-3 py-2 text-sm font-semibold text-emerald-700"><Plus size={15} /> Add Author</button>
  </div>;
};

const TrustNamesRepeater: React.FC<{
  title: string;
  noun: 'Trustee' | 'Witness';
  values: TrustNamedSigner[];
  errors: Record<string, string>;
  minRows: number;
  maxRows?: number;
  onChange: (rows: TrustNamedSigner[]) => void;
  onFocusField: (fieldKey: string) => void;
}> = ({ title, noun, values, errors, minRows, maxRows, onChange, onFocusField }) => {
  const root = noun === 'Trustee' ? 'trustees' : 'witnessEntries';
  return <section className="mb-7 space-y-3" aria-label={title}>
    <h3 className="border-b border-slate-200 pb-2 font-bold">{title}</h3>
    {noun === 'Trustee' && <p className="text-sm text-slate-600">The source deed provides up to five trustee signature positions.</p>}
    {values.map((row, index) => {
      const path = `${root}.${index}.name`;
      return <div key={row.id} className="flex items-end gap-2 rounded-xl border border-slate-200 bg-white p-3">
        <label className="min-w-0 flex-1 text-sm font-semibold">{noun} {index + 1} name{noun === 'Witness' && index < 2 ? ' *' : ''}<input data-trust-path={path} value={row.name} onFocus={() => onFocusField(noun === 'Trustee' ? `trustees.${index}.name` : index < 2 ? `witness_${index + 1}.name` : path)} onChange={event => onChange(values.map((item, rowIndex) => rowIndex === index ? { ...item, name: event.target.value } : item))} className={`${inputClass} mt-1`} />{errors[path] && <span role="alert" className="mt-1 block text-xs text-rose-700">{errors[path]}</span>}{noun === 'Witness' && index < 2 && errors[`witnesses.${index + 1}.name`] && <span role="alert" className="mt-1 block text-xs text-rose-700">{errors[`witnesses.${index + 1}.name`]}</span>}</label>
        <PartyUploadButton scopeId={noun === 'Trustee' ? 'trustees' : 'witnesses'} instanceId={row.id} label={`${noun} ${index + 1}`} />{values.length > minRows && <button type="button" aria-label={`Remove ${noun.toLowerCase()} ${index + 1}`} onClick={() => { if (row.name.trim() && !window.confirm(`Remove ${noun.toLowerCase()} ${index + 1} and its name?`)) return; onChange(values.filter((_, rowIndex) => rowIndex !== index)); }} className="rounded-md p-2 text-slate-500 hover:text-rose-600"><Trash2 size={16} /></button>}
      </div>;
    })}
    {(!maxRows || values.length < maxRows) && <button type="button" onClick={() => onChange([...values, { id: `${noun.toLowerCase()}-${crypto.randomUUID?.() ?? Date.now()}`, name: '' }])} className="inline-flex items-center gap-2 rounded-lg border border-emerald-600 px-3 py-2 text-sm font-semibold text-emerald-700"><Plus size={15} /> Add {noun}</button>}
  </section>;
};

const readValue = (state: TrustWizardState, path: TrustFieldPath): string | number | boolean => {
  if (path === 'stampPaperSpace') return state.stampPaperSpace;
  const [root, field, leaf] = path.split('.');
  if (root === 'trusteeSignatures') {
    const slot = Number(field);
    return state.trusteeSignatures.find(item => item.slot === slot)?.name ?? '';
  }
  if (root === 'witnesses') {
    const slot = Number(field);
    return state.witnesses.find(item => item.slot === slot)?.name ?? '';
  }
  if (root === 'execution' && field === 'executionDate') return state.execution.executionDate;
  if (root === 'author1' || root === 'author2') {
    const author = state[root];
    if (field === 'title') return author.title;
    if (field === 'fullName') return author.fullName;
    if (field === 'relationType') return author.relationType;
    if (field === 'relationName') return author.relationName;
    if (field === 'address') return author.address;
  }
  if (root === 'corpus') {
    if (field === 'amountNumeric') return state.corpus.amountNumeric;
    if (field === 'amountWords') return state.corpus.amountWords;
  }
  if (root === 'trust') {
    if (field === 'name') return state.trust.name;
    if (field === 'officeAddress') return state.trust.officeAddress;
  }
  if (root === 'governance') {
    if (field === 'minTrustees') return state.governance.minTrustees;
    if (field === 'maxTrustees') return state.governance.maxTrustees;
    if (field === 'meetingIntervalMonths') return state.governance.meetingIntervalMonths;
    if (field === 'noticeDays') return state.governance.noticeDays;
    if (field === 'quorumNumber') return state.governance.quorumNumber;
  }
  if (root === 'accountingPeriod' && field === 'useStandardPeriod') return state.accountingPeriod.useStandardPeriod;
  void leaf;
  return '';
};

const updateValue = (state: TrustWizardState, path: TrustFieldPath, value: string | number): TrustWizardState => {
  if (path === 'stampPaperSpace') return { ...state, stampPaperSpace: String(value) === 'yes' ? 'yes' : 'no' };
  const [root, field] = path.split('.');
  if (root === 'execution' && field === 'executionDate') {
    return { ...state, execution: { ...state.execution, executionDate: String(value) } };
  }
  if (root === 'author1' || root === 'author2') {
    const author = state[root];
    const updated = {
      ...author,
      ...(field === 'title' ? { title: String(value) } : {}),
      ...(field === 'fullName' ? { fullName: String(value) } : {}),
      ...(field === 'relationType' ? { relationType: String(value) } : {}),
      ...(field === 'relationName' ? { relationName: String(value) } : {}),
      ...(field === 'address' ? { address: String(value) } : {}),
    };
    return { ...state, [root]: updated };
  }
  if (root === 'corpus') {
    return {
      ...state,
      corpus: field === 'amountNumeric'
        ? { ...state.corpus, amountNumeric: Number(value), amountWords: updateAmountWords(state.corpus.amountNumeric, state.corpus.amountWords, value) }
        : { ...state.corpus, amountWords: String(value) },
    };
  }
  if (root === 'trust') {
    return {
      ...state,
      trust: field === 'name'
        ? { ...state.trust, name: String(value) }
        : { ...state.trust, officeAddress: String(value) },
    };
  }
  if (root === 'governance') {
    const parsed = Number(value);
    const number = parsed;
    return {
      ...state,
      governance: {
        ...state.governance,
        ...(field === 'minTrustees' ? { minTrustees: number } : {}),
        ...(field === 'maxTrustees' ? { maxTrustees: number } : {}),
        ...(field === 'meetingIntervalMonths' ? { meetingIntervalMonths: number } : {}),
        ...(field === 'noticeDays' ? { noticeDays: number } : {}),
        ...(field === 'quorumNumber' ? { quorumNumber: number } : {}),
      },
    };
  }
  if (root === 'trusteeSignatures' || root === 'witnesses') {
    const slot = Number(field);
    const name = String(value);
    if (root === 'trusteeSignatures') {
      const entries = state.trusteeSignatures.filter(item => item.slot !== slot);
      if (name.trim()) entries.push({ slot: slot as 1 | 2 | 3 | 4 | 5, name });
      entries.sort((a, b) => a.slot - b.slot);
      return { ...state, trusteeSignatures: entries };
    }
    const entries = [1, 2].map(witnessSlot => ({
      slot: witnessSlot as 1 | 2,
      name: witnessSlot === slot ? name : state.witnesses.find(item => item.slot === witnessSlot)?.name ?? '',
    }));
    return { ...state, witnesses: entries };
  }
  return state;
};

const QuestionControl: React.FC<{
  question: TrustQuestion;
  id: string;
  state: TrustWizardState;
  onChange: (path: TrustFieldPath, value: string | number) => void;
  onFocusField: (path: TrustFieldPath) => void;
}> = ({ question, id, state, onChange, onFocusField }) => {
  const value = readValue(state, question.id);
  if (question.type === 'readonly' || question.readOnly) {
    return <div id={id} tabIndex={0} onFocus={() => onFocusField(question.id)} className="rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-700" aria-readonly="true">{question.staticText ?? question.helpText ?? String(value ?? '')}</div>;
  }

  if (question.type === 'yesno') {
    return <div id={id} className="flex gap-2" role="group" aria-label={question.label}>
      {(['yes', 'no'] as const).map(choice => <button key={choice} type="button" aria-pressed={value === choice} onFocus={() => onFocusField(question.id)} onClick={() => onChange(question.id, choice)} className={`min-h-11 rounded-lg border px-4 text-sm font-semibold ${value === choice ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100'}`}>{choice === 'yes' ? 'Yes' : 'No'}</button>)}
    </div>;
  }

  const controlClass = `${inputClass} ${question.type === 'textarea' ? 'resize-y' : ''}`;
  const onTextChange = (next: string) => onChange(question.id, next);
  if (question.type === 'textarea') {
    return <textarea id={id} rows={3} value={String(value ?? '')} onFocus={() => onFocusField(question.id)} onChange={event => onTextChange(event.target.value)} placeholder={question.placeholder} className={controlClass} />;
  }
  if (question.type === 'select') {
    return <select id={id} value={String(value ?? '')} onFocus={() => onFocusField(question.id)} onChange={event => onTextChange(event.target.value)} className={controlClass}>
      <option value="">Select...</option>
      {question.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>;
  }
  if (question.type === 'number') {
    return <NumericInput id={id} min={0} value={value === 0 ? '' : typeof value === 'boolean' ? '' : value} onFocus={() => onFocusField(question.id)} onChange={next => onChange(question.id, next === '' ? 0 : next)} placeholder={question.placeholder} className={controlClass} />;
  }
  if (question.type === 'date') {
    return <input id={id} type="date" value={String(value ?? '')} onFocus={() => onFocusField(question.id)} onChange={event => onTextChange(event.target.value)} className={controlClass} />;
  }
  return <input id={id} type="text" value={String(value ?? '')} onFocus={() => onFocusField(question.id)} onChange={event => onTextChange(event.target.value)} placeholder={question.placeholder} className={controlClass} />;
};

export const TrustDeedWizard: React.FC = () => {
  const {
    clients, matters, tasks, templates, currentUser, selectedTaskId, setSelectedTaskId,
    generateDocument: generateBaseDocument, saveDocumentDraft, submitDocumentForReview, sendAgreementToClient, setSelectedDocumentId,
    setActiveTab, showToast,
  } = useApp();
  const [state, setState] = useState<TrustWizardState>(cloneDefaultState);
  const [activeStep, setActiveStep] = useState(0);
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const [clientId, setClientId] = useState('');
  const [matterId, setMatterId] = useState('');
  const [saving, setSaving] = useState(false);
  const [generatedDocumentId, setGeneratedDocumentId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const formScrollRef = useRef<HTMLDivElement>(null);
  const lastPreviewTargetRef = useRef<{ fieldKey?: string; targetText?: string; smooth?: boolean; flash?: boolean } | null>(null);
  const stateRef = useRef(state);
  const clientPrefill = useClientSubmissionPrefill({ state, getState: () => stateRef.current, onApply: next => { if (generatedDocumentId) throw new Error('Use the editor to revise the saved document.'); stateRef.current = next; setState(next); setErrors({}); }, templateId: "tpl_trust_deed", taskId: selectedTaskId, generateBaseDocument });
  const generateDocument = clientPrefill.generateDocument;

  const pendingClauseFocusRef = useRef<string | null>(null);
  const tabs = TRUST_DEED_WIZARD_TABS;
  const activeTab = tabs[activeStep];
  const assignedTask = selectedTaskId ? tasks.find(task => task.id === selectedTaskId) : undefined;
  const isAssigned = Boolean(selectedTaskId);
  const isPartner = currentUser.role === 'boss';
  const template = templates.find(item => item.id === TRUST_DEED_TEMPLATE_ID);
  const availableMatters = useMemo(
    () => matters.filter(matter => matter.clientId === clientId && matter.status === 'active'),
    [matters, clientId],
  );
  const html = useMemo(() => {
    try {
      return compileTrustDeed({ ...state, clauseLayout: stateRef.current.clauseLayout ?? state.clauseLayout }, { interactive: true });
    } catch {
      return '';
    }
  }, [state]);
  stateRef.current = state.clauseLayout === stateRef.current.clauseLayout
    ? state
    : { ...state, clauseLayout: stateRef.current.clauseLayout ?? state.clauseLayout };
  const compileIssues = useMemo(() => getTrustDeedCompileIssues(state), [state]);

  useEffect(() => {
    if (assignedTask) {
      setClientId(assignedTask.clientId);
      setMatterId(assignedTask.matterId);
      if (assignedTask.documentId) {
        setSelectedDocumentId(assignedTask.documentId);
        setSelectedTaskId(null);
        setActiveTab('document_editor');
      }
    }
  }, [assignedTask?.id, assignedTask?.clientId, assignedTask?.matterId, assignedTask?.documentId]);

  useEffect(() => {
    if (!isAssigned && !clientId && clients[0]) setClientId(clients[0].id);
  }, [isAssigned, clientId, clients]);

  useEffect(() => {
    if (!isAssigned && !availableMatters.some(matter => matter.id === matterId)) {
      setMatterId(availableMatters[0]?.id || '');
    }
  }, [isAssigned, availableMatters, matterId]);

  useEffect(() => {
    const listener = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (event.data?.type === 'lexdraft-iframe-height') return;
      const action = event.data?.type === 'preview-clause-action' ? event.data.action : event.data?.type === 'preview-clause-edit' ? 'edit' : null;
      const clauseId = event.data?.clauseId;
      if (!['insert', 'delete', 'edit'].includes(action) || typeof clauseId !== 'string') return;
      const current = stateRef.current;
      const order = getTrustDeedClauseOrder(current.clauseLayout);
      if (!order.includes(clauseId)) return;
      const base = { ...(current.clauseLayout || { inserted: [], deleted: [] }), order };
      let clauseLayout = base;
      if (action === 'insert') {
        const newId = `trust-deed-clause-${typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
        pendingClauseFocusRef.current = newId;
        clauseLayout = reducePreviewClauseLayout(base, { type: 'insert-after', clauseId, newId });
      } else if (action === 'delete') {
        clauseLayout = reducePreviewClauseLayout(base, { type: 'delete', clauseId });
      } else if (base.inserted.some(clause => clause.id === clauseId) && typeof event.data?.text === 'string') {
        clauseLayout = reducePreviewClauseLayout(base, { type: 'edit', clauseId, text: event.data.text });
      } else return;
      const next = { ...current, clauseLayout };
      stateRef.current = next;
      if (action !== 'edit' || event.data?.commit === true) setState(next);
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, []);

  const scrollPreviewTo = (target: { fieldKey?: string; targetText?: string; smooth?: boolean; flash?: boolean }) => {
    lastPreviewTargetRef.current = target;
    iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', ...target }, '*');
  };
  useEffect(() => {
    const targets: Partial<Record<TrustTabId, { fieldKey?: string; targetText?: string }>> = {
      executionDetails: { fieldKey: 'execution.date' },
      authors: { fieldKey: 'author_1.full_name' },
      corpusTrustSetup: { fieldKey: 'corpus.amount_numeric' },
      governance: { fieldKey: 'trustees.minimum_count' },
      accountingPeriod: { fieldKey: 'accounting.period' },
      trusteesWitnesses: { fieldKey: 'witness_1.name', targetText: 'WITNESS:' },
      reviewPreview: { fieldKey: 'execution.date' },
    };
    const target = targets[activeTab.id];
    const timer = target ? window.setTimeout(() => scrollPreviewTo({ ...target, smooth: true, flash: true }), 80) : undefined;
    if (!Object.keys(errors).length) {
      formScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return () => { if (timer !== undefined) window.clearTimeout(timer); };
  }, [activeStep]);
  useEffect(() => {
    const invalidPath = Object.keys(errors).find(path => tabs[activeStep]?.groups.some(group => group.questions.some(question => question.id === path))
      || (tabs[activeStep]?.id === 'authors' && path.startsWith('authors.'))
      || (tabs[activeStep]?.id === 'trusteesWitnesses' && path.startsWith('witnessEntries.')));
    if (!invalidPath) return;
    const field = document.getElementById(`trust-${invalidPath}`)
      || formScrollRef.current?.querySelector<HTMLElement>(`[data-trust-path="${CSS.escape(invalidPath)}"]`);
    field?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    field?.focus({ preventScroll: true });
  }, [activeStep, errors, tabs]);

  const onChange = (path: TrustFieldPath, value: string | number) => {
    const next = updateValue(stateRef.current, path, value);
    stateRef.current = next;
    setState(next);
    setErrors(previous => {
      if (!previous[path]) return previous;
      const next = { ...previous };
      delete next[path];
      return next;
    });
  };

  const updateAuthors = (rows: TrustAuthor[]) => {
    const next: TrustWizardState = {
      ...stateRef.current,
      authors: rows,
      author1: { ...rows[0] },
      author2: rows[1] ? { ...rows[1] } : { title: '', fullName: '', relationType: '', relationName: '', address: '' },
    };
    stateRef.current = next;
    setState(next);
    setErrors(previous => Object.fromEntries(Object.entries(previous).filter(([key]) => !key.startsWith('authors.') && !key.startsWith('author1.') && !key.startsWith('author2.'))));
  };

  const updateTrustees = (rows: TrustNamedSigner[]) => {
    const next: TrustWizardState = {
      ...stateRef.current,
      trustees: rows,
      trusteeSignatures: rows.map((row, index) => ({ slot: (index + 1) as 1 | 2 | 3 | 4 | 5, name: row.name })),
    };
    stateRef.current = next;
    setState(next);
    setErrors(previous => Object.fromEntries(Object.entries(previous).filter(([key]) => !key.startsWith('trustees.'))));
  };

  const updateWitnesses = (rows: TrustNamedSigner[]) => {
    const next: TrustWizardState = {
      ...stateRef.current,
      witnessEntries: rows,
      witnesses: rows.map((row, index) => ({ slot: index + 1, name: row.name })),
    };
    stateRef.current = next;
    setState(next);
    setErrors(previous => Object.fromEntries(Object.entries(previous).filter(([key]) => !key.startsWith('witnessEntries.') && !key.startsWith('witnesses.'))));
  };

  const flushClauseEdits = () => { if (stateRef.current !== state) setState(stateRef.current); };
  const goToStep = (index: number) => { flushClauseEdits(); setActiveStep(Math.min(tabs.length - 1, Math.max(0, index))); };

  const validate = (): boolean => {
    const current = stateRef.current;
    const nextErrors: Record<string, string> = {};
    for (const tab of tabs) {
      for (const group of tab.groups) {
        for (const question of group.questions) {
          if (current.authors && (question.id.startsWith('author1.') || question.id.startsWith('author2.'))) continue;
          if (current.witnessEntries && question.id.startsWith('witnesses.')) continue;
          if (!question.required) continue;
          const value = readValue(current, question.id);
          if (typeof value === 'boolean' ? !value : String(value ?? '').trim() === '' || (typeof value === 'number' && value === 0)) {
            nextErrors[question.id] = `${question.label} is required.`;
          }
        }
      }
    }
    if (current.authors) {
      current.authors.forEach((author, index) => {
        const fields: Array<[string, string]> = [['title', author.title], ['full_name', author.fullName], ['relation_type', author.relationType], ['relation_name', author.relationName], ['address', author.address]];
        fields.forEach(([fieldName, value]) => { if (!value.trim()) nextErrors[`authors.${index}.${fieldName}`] = `Author ${index + 1} ${fieldName.replaceAll('_', ' ')} is required.`; });
      });
    }
    if (current.witnessEntries) current.witnessEntries.forEach((witness, index) => {
      if (!witness.name.trim()) nextErrors[`witnessEntries.${index}.name`] = `Witness ${index + 1} name is required.`;
    });
    if (compileIssues.length) nextErrors[compileIssues[0].field] = compileIssues[0].message;
    Object.assign(nextErrors, agreementInputErrors('trust', current));
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      const firstPath = Object.keys(nextErrors)[0] as TrustFieldPath;
      const firstStep = firstPath.startsWith('authors.') ? tabs.findIndex(tab => tab.id === 'authors')
        : firstPath.startsWith('witnessEntries.') ? tabs.findIndex(tab => tab.id === 'trusteesWitnesses')
          : tabs.findIndex(tab => tab.groups.some(group => group.questions.some(question => question.id === firstPath)));
      setActiveStep(Math.max(0, firstStep));
      showToast('Please complete the required Trust Deed fields before saving.', 'error');
      return false;
    }
    return true;
  };

  const save = async (submit: boolean) => {
    if (!validate()) return;
    if (isAssigned && !assignedTask) {
      showToast('The assigned task could not be loaded. Refresh the task list and try again.', 'error');
      return;
    }
    if (assignedTask && assignedTask.templateId !== TRUST_DEED_TEMPLATE_ID) {
      showToast('The selected task is not assigned to the Trust Deed template.', 'error');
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
      showToast('This Trust Deed must use the client and matter on its assigned task.', 'error');
      return;
    }
    if (!template) {
      showToast('The Trust Deed template is unavailable. Refresh templates and try again.', 'error');
      return;
    }
    const partnerOwnTask = isPartner && assignedTask?.assigneeId === currentUser.id;
    if (submit && isPartner && !partnerOwnTask) {
      showToast('A Partner can send directly to the client only for a task assigned to themself.', 'error');
      return;
    }

    setSaving(true);
    try {
      const saveState = stateRef.current;
      const exportHtml = compileTrustDeed(saveState);
      const variables = { __content__: exportHtml, trust_deed_state: JSON.stringify(saveState) };
      let documentId = generatedDocumentId;
      if (documentId) {
        const saved = await saveDocumentDraft(documentId, exportHtml, variables, 'Trust Deed wizard draft saved.');
        if (!saved) return;
      } else {
        const document = await generateDocument(
          TRUST_DEED_TEMPLATE_ID,
          clientId,
          matterId,
          variables,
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

      if (submit) {
        if (partnerOwnTask && assignedTask) await sendAgreementToClient(assignedTask.id, documentId);
        else if (!(await submitDocumentForReview(documentId))) return;
      }
      setSelectedDocumentId(documentId);
      setSelectedTaskId(null);
      setActiveTab('document_editor');
      showToast(submit ? (partnerOwnTask ? 'Trust Deed sent to the client for review.' : 'Trust Deed saved and submitted for Partner review.') : 'Trust Deed draft saved to the Document Vault.', 'success');
    } catch (error) {
      console.error('Trust Deed save failed:', error);
      showToast('Could not save the Trust Deed. Your entered details are still available; please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return <div onBlurCapture={agreementBlurValidation('trust', state, setErrors)} className="flex h-full max-h-full flex-col overflow-hidden bg-slate-50 text-slate-900">
      {clientPrefill.control}
      <StaffPartyAutofillProvider agreement="trust" templateId="tpl_trust_deed" state={{ ...state, authors: trustAuthorRows(state), trustees: trustTrusteeRows(state), witnessEntries: trustWitnessRows(state) }} getState={() => ({ ...stateRef.current, authors: trustAuthorRows(stateRef.current), trustees: trustTrusteeRows(stateRef.current), witnessEntries: trustWitnessRows(stateRef.current) })}
        onApply={next => { stateRef.current = next; setState(next); setErrors({}); }} >
    <header className="shrink-0 border-b border-slate-200 bg-[#F7F5F2]">
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3 sm:px-6">
        <div><p className="text-xs font-bold uppercase tracking-widest text-blue-700">Guided Legal Template</p><h1 className="text-xl font-bold">Trust Deed</h1><p className="mt-1 text-sm text-slate-600">Enter the trust details and review the live deed as you work.</p></div>
        <div className="flex shrink-0 items-center gap-2"><button type="button" onClick={() => setShowPreview(value => !value)} aria-pressed={showPreview} className="hidden items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 lg:flex"><Eye size={13} />{showPreview ? 'Hide Preview' : 'Show Preview'}</button><button type="button" onClick={() => setActiveTab('document_generator')} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium">Back</button></div>
      </div>
      <nav aria-label="Trust Deed steps" className="flex overflow-x-auto px-2">
        {tabs.map((tab, index) => <button
          key={tab.id}
          type="button"
          aria-current={index === activeStep ? 'step' : undefined}
          onClick={() => goToStep(index)}
          className={`shrink-0 border-b-2 px-5 py-3 text-sm font-semibold transition-colors ${index === activeStep ? 'border-blue-600 text-blue-700' : index < activeStep ? 'border-transparent text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >{index + 1}. {tab.label}</button>)}
      </nav>
      <div className="h-1 bg-slate-200"><div className="h-full bg-blue-600 transition-all" style={{ width: `${((activeStep + 1) / tabs.length) * 100}%` }} /></div>
    </header>

    <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
      <div className="flex shrink-0 gap-2 border-b border-slate-200 bg-white p-2 lg:hidden"><button type="button" onClick={() => setShowMobilePreview(false)} aria-pressed={!showMobilePreview} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${!showMobilePreview ? 'bg-blue-700 text-white' : 'border border-slate-200 text-slate-600'}`}>Form</button><button type="button" onClick={() => setShowMobilePreview(true)} aria-pressed={showMobilePreview} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${showMobilePreview ? 'bg-blue-700 text-white' : 'border border-slate-200 text-slate-600'}`}>Preview</button></div>
      <section className={`${showMobilePreview ? 'hidden lg:flex' : 'flex'} min-h-0 w-full flex-col overflow-hidden ${showPreview ? 'lg:w-[540px] lg:flex-none xl:w-[580px]' : 'lg:mx-auto lg:max-w-3xl'}`}>
        <div ref={formScrollRef} className="min-h-0 flex-1 overflow-y-auto px-8 py-8">
          <div className="mb-6"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wider text-blue-600">Step {activeStep + 1} of {tabs.length}</span><span className="text-xs font-medium text-slate-500">{Math.round(((activeStep + 1) / tabs.length) * 100)}% Complete</span></div><div className="mb-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }} aria-hidden="true">{tabs.map((tab, index) => <div key={tab.id} className={`h-1.5 rounded-full transition-all duration-300 ${index < activeStep ? 'bg-emerald-500' : index === activeStep ? 'bg-blue-600 shadow-sm' : 'bg-slate-200'}`} title={`${index + 1}. ${tab.label}`} />)}</div><h2 className="text-xl font-bold">{activeTab.label}</h2></div>
          {activeTab.id === 'reviewPreview' && <div className="mb-6 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950">
            <p className="flex items-center gap-2 font-semibold"><FileText size={16} /> Review the complete Trust Deed</p>
            <p className="mt-2 leading-relaxed">The live preview beside this panel reflects your current entries. Go back to any step to make changes; the preview updates as you type.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {isAssigned ? <div className="rounded-lg border border-blue-200 bg-white p-3"><p className="text-xs font-semibold uppercase text-slate-500">Assigned client and matter</p><p className="mt-1 font-semibold">{clients.find(client => client.id === clientId)?.name || 'Client unavailable'}</p><p className="text-xs text-slate-600">{matters.find(matter => matter.id === matterId)?.title || 'Matter unavailable'}</p></div> : <>
                <label className="text-xs font-semibold text-slate-700">Client<select value={clientId} onChange={event => { setClientId(event.target.value); setMatterId(''); }} className={`${inputClass} mt-1`}><option value="">Select client...</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
                <label className="text-xs font-semibold text-slate-700">Matter<select value={matterId} onChange={event => setMatterId(event.target.value)} className={`${inputClass} mt-1`}><option value="">Select active matter...</option>{availableMatters.map(matter => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}</select></label>
              </>}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" disabled={saving || (isPartner && assignedTask?.assigneeId !== currentUser.id)} onClick={() => void save(false)} className="inline-flex items-center gap-2 rounded-lg bg-slate-700 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"><Save size={15} />{saving ? 'Saving...' : 'Save Draft'}</button>
              <button type="button" disabled={saving || Boolean(isPartner && assignedTask?.assigneeId !== currentUser.id) || Boolean(isPartner && !assignedTask)} onClick={() => void save(true)} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"><Send size={15} />{isPartner ? 'Save & Send to Client' : 'Save & Submit for Review'}</button>
              {isPartner && <p className="w-full text-xs text-slate-600">A Partner can save and send this Trust Deed directly to the client when the task is assigned to themself.</p>}
            </div>
          </div>}
          {activeTab.groups.map(group => {
            if (activeTab.id === 'authors') {
              if (group.id !== 'author1') return null;
              return <div key="trust-authors-repeater" className="mb-8"><h3 className="mb-4 border-b border-slate-200 pb-2 font-bold">Authors of the Trust</h3><TrustAuthorsRepeater values={trustAuthorRows(state)} errors={errors} onChange={updateAuthors} onFocusField={fieldKey => scrollPreviewTo({ fieldKey: state.authors ? fieldKey : fieldKey.replace(/^authors\.(\d+)\.(.+)$/, (_match, index, name) => `author_${Number(index) + 1}.${name}`), smooth: true, flash: true })} /></div>;
            }
            if (activeTab.id === 'trusteesWitnesses' && group.id === 'trusteeSignatures') return <TrustNamesRepeater key={group.id} title="Trustee signatures" noun="Trustee" values={trustTrusteeRows(state)} errors={errors} minRows={0} maxRows={5} onChange={updateTrustees} onFocusField={fieldKey => scrollPreviewTo({ fieldKey: state.trustees ? fieldKey : fieldKey.replace(/^trustees\.(\d+)\.name$/, (_match, index) => `trustee_${Number(index) + 1}.name_for_signature`), smooth: true, flash: true })} />;
            if (activeTab.id === 'trusteesWitnesses' && group.id === 'witnesses') return <TrustNamesRepeater key={group.id} title="Attesting witnesses" noun="Witness" values={trustWitnessRows(state)} errors={errors} minRows={2} onChange={updateWitnesses} onFocusField={fieldKey => scrollPreviewTo({ fieldKey, smooth: true, flash: true })} />;
            if (activeTab.id === 'trusteesWitnesses' && group.id !== 'stampPaper') return null;
            return <div key={group.id} className="mb-8">
            <h3 className="mb-4 border-b border-slate-200 pb-2 font-bold">{group.title}</h3>
            <div className={group.id === 'trusteeSignatures' || group.id === 'witnesses' ? 'grid gap-4 sm:grid-cols-2' : ''}>
              {group.questions.map(question => {
                const questionKey = String(question.id);
                if (Object.values(TRUST_AUTHOR_IDENTITY_PAIRS).includes(questionKey)) return null;
                const pairedNameId = TRUST_AUTHOR_IDENTITY_PAIRS[questionKey];
                const pairedQuestion = pairedNameId ? group.questions.find(candidate => candidate.id === pairedNameId) : undefined;
                if (pairedQuestion) {
                  return <div key={`identity-pair-${questionKey}`} className="mb-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
                    {[question, pairedQuestion].map(pairedField => <div key={pairedField.id} data-question-id={pairedField.id} className="min-w-0">
                      <label htmlFor={`trust-${pairedField.id}`} className="mb-1 block text-sm font-semibold">
                        {pairedField.label}{pairedField.required && <span className="text-rose-600"> *</span>}
                      </label>
                      <QuestionControl question={pairedField} id={`trust-${pairedField.id}`} state={state} onChange={onChange} onFocusField={path => scrollPreviewTo({ ...trustFieldPreviewTarget(path), smooth: true, flash: true })} />
                      {errors[pairedField.id] && <p className="mt-1 text-xs text-rose-700" role="alert">{errors[pairedField.id]}</p>}
                    </div>)}
                  </div>;
                }
                return <div key={questionKey} data-question-id={question.id} className="mb-5">
                  <label htmlFor={`trust-${question.id}`} className="mb-1 block text-sm font-semibold">
                    {question.label}{question.required && <span className="text-rose-600"> *</span>}
                  </label>
                  {question.helpText && <p id={`trust-${question.id}-help`} className="mb-2 text-xs leading-relaxed text-slate-500">{question.helpText}</p>}
                  <QuestionControl question={question} id={`trust-${question.id}`} state={state} onChange={onChange} onFocusField={path => scrollPreviewTo({ ...trustFieldPreviewTarget(path), smooth: true, flash: true })} />
                  {errors[question.id] && <p className="mt-1 text-xs text-rose-700" role="alert">{errors[question.id]}</p>}
                </div>;
              })}
            </div>
          </div>;
          })}
          {compileIssues.map(issue => <p key={issue.code} role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{issue.message}</p>)}
        </div>
        <footer className="flex shrink-0 items-center justify-between border-t border-slate-200 bg-white px-5 py-4 sm:px-6">
          <button type="button" disabled={activeStep === 0} onClick={() => goToStep(activeStep - 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft size={16} /> Back</button>
          <span className="text-xs text-slate-500">{activeTab.label}</span>
          {activeStep < tabs.length - 1
            ? <button type="button" onClick={() => goToStep(activeStep + 1)} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">Continue <ChevronRight size={16} /></button>
            : <span className="w-[91px]" aria-hidden="true" />}
        </footer>
      </section>

      <aside className={`${showMobilePreview ? 'flex' : 'hidden'} ${showPreview ? 'lg:flex' : 'lg:hidden'} min-h-0 min-w-0 flex-1 flex-col border-t border-slate-200 bg-[#e8e6e3] lg:min-w-[500px] lg:border-l lg:border-t-0`}>
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-[#F7F5F2] px-4 py-3"><div className="flex items-center gap-2"><span className="text-xs font-bold uppercase tracking-wider text-slate-700">Live Trust Deed Preview</span><span className="rounded-full bg-[#dbeaff] px-2.5 py-0.5 text-[11px] font-medium text-[#1e40af]">Auto-scroll Sync</span></div><span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-600"/>Real-time</span></div>
        {compileIssues.length ? <div className="m-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800" role="alert">The preview is paused because the accounting-period wording is not configured.</div> : <div className="flex min-h-0 flex-1 justify-center overflow-y-auto p-3 sm:p-6">
          <div className="flex min-h-full w-full max-w-[850px] flex-col overflow-hidden rounded-sm border border-slate-200/80 bg-white shadow-[0_10px_15px_-3px_rgba(0,0,0,0.1),0_4px_6px_-4px_rgba(0,0,0,0.1)]"><iframe ref={iframeRef} srcDoc={html} title="Live Trust Deed Preview" sandbox="allow-scripts" onLoad={() => {
            const clauseId = pendingClauseFocusRef.current;
            if (clauseId) {
              iframeRef.current?.contentWindow?.postMessage({ type: 'preview-clause-focus', clauseId }, '*');
              pendingClauseFocusRef.current = null;
              return;
            }
            const target = lastPreviewTargetRef.current;
            if (target) window.setTimeout(() => iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', ...target, smooth: false, flash: false }, '*'), 0);
          }} className="h-full min-h-0 w-full flex-1 border-0 bg-white" /></div>
        </div>}
      </aside>
    </div>
  </StaffPartyAutofillProvider>
    </div>;
};

export default TrustDeedWizard;
