import { agreementBlurValidation } from '../../utils/agreementBlurValidation';
import { agreementInputErrors } from '../../utils/agreementInputErrors';
import { useClientSubmissionPrefill } from '../../hooks/useClientSubmissionPrefill';
import { StaffPartyAutofillProvider, PartyUploadButton } from '../document-autofill/PartnerPartyAutofill';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FileText, Plus, Save, Send, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AssignedTaskClientMatterSummary } from './AssignedTaskClientMatterSummary';
import { CreateClientModal } from '../common/CreateClientModal';
import { canInviteClients } from '../../utils/permissions';
import { GIFT_DEED_WIZARD_TABS, validateGiftDeedState } from '../../config/agreements/giftDeedConfig';
import { DEFAULT_GIFT_DEED_WIZARD_STATE, type GiftDeedPartyMember, type GiftDeedWitness, type GiftDeedWizardState } from '../../types/giftDeedWizardTypes';
import type { WizardQuestion } from '../../types/houseWizardTypes';
import { compileGiftDeed, getGiftDeedClauseOrder } from '../../utils/GiftDeedCompiler';
import { reducePreviewClauseLayout } from '../../utils/previewClauseState';

const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100';
const createClauseId = (): string => `gift-deed-clause-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
const GIFT_DEED_IDENTITY_PAIRS: Record<string, string> = {
  donorSalutation: 'donorName',
  donorParentRelation: 'donorParentName',
  doneeSalutation: 'doneeName',
  doneeRelationPrefix: 'doneeRelationPersonName',
};
const HONORIFICS = ['Sri.', 'Smt.', 'Mr.', 'Mrs.', 'Ms.'];
const DONOR_RELATIONS = ['S/o', 'D/o', 'W/o', 'C/o'];
const DONEE_RELATIONS = ['S/o', 'D/o', 'W/o', 'C/o', 'H/o'];

const partyFromLegacy = (state: GiftDeedWizardState, role: 'donor' | 'donee'): GiftDeedPartyMember => role === 'donor'
  ? { id: 'donor-1', salutation: state.donorSalutation, name: state.donorName, gender: state.donorGender, relationPrefix: state.donorParentRelation, relativeName: state.donorParentName, age: state.donorAge, address: state.donorAddress }
  : { id: 'donee-1', salutation: state.doneeSalutation, name: state.doneeName, gender: state.doneeGender, relationPrefix: state.doneeRelationPrefix, relativeName: state.doneeRelationPersonName, age: state.doneeAge, address: state.doneeAddress };

const giftWitnessRows = (state: GiftDeedWizardState): GiftDeedWitness[] => state.witnesses ?? Array.from(
  { length: Number(state.witnessCount) },
  (_, index) => ({
    id: `legacy-witness-${index + 1}`,
    name: index === 0 ? state.witness1Name : index === 1 ? state.witness2Name : '',
    address: index === 0 ? state.witness1Address : index === 1 ? state.witness2Address : '',
  }),
);

const GiftPartyRepeater: React.FC<{
  role: 'donor' | 'donee';
  values: GiftDeedPartyMember[];
  errors: Record<string, string>;
  onChange: (values: GiftDeedPartyMember[]) => void;
  onFocusField: (field: string) => void;
}> = ({ role, values, errors, onChange, onFocusField }) => {
  const title = role === 'donor' ? 'Donor' : 'Donee';
  const relations = role === 'donor' ? DONOR_RELATIONS : DONEE_RELATIONS;
  const updateRow = (index: number, changes: Partial<GiftDeedPartyMember>) => onChange(values.map((row, rowIndex) => rowIndex === index ? { ...row, ...changes } : row));
  const removeRow = (index: number) => {
    const row = values[index];
    if (Object.entries(row).some(([key, value]) => key !== 'id' && String(value).trim()) && !window.confirm(`Remove ${title.toLowerCase()} ${index + 1} and their saved details?`)) return;
    if (values.length > 1) onChange(values.filter((_, rowIndex) => rowIndex !== index));
  };
  return <div className="space-y-4 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
    {values.map((row, index) => {
      const path = `${role}s.${index}`;
      const field = (name: string) => `${path}.${name}`;
      return <div key={row.id} className="space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-900/70">
        <div className="flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-wide text-slate-500">{title} {index + 1}</span><PartyUploadButton scopeId={`${role}s`} instanceId={row.id} label={`${title} ${index + 1}`} />{values.length > 1 && <button type="button" aria-label={`Remove ${title.toLowerCase()} ${index + 1}`} onClick={() => removeRow(index)} className="text-slate-400 hover:text-rose-500"><Trash2 size={16} /></button>}</div>
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
          <label className="min-w-0 text-xs font-semibold">Salutation *<select value={row.salutation} onFocus={() => onFocusField(field('salutation'))} onChange={event => updateRow(index, { salutation: event.target.value })} className={`${inputClass} mt-1 ${errors[field('salutation')] ? 'border-rose-500' : ''}`}><option value="">Select...</option>{HONORIFICS.map(option => <option key={option} value={option}>{option}</option>)}</select></label>
          <label className="min-w-0 text-xs font-semibold">{title} full name *<input data-input-path={field('name')} value={row.name} onFocus={() => onFocusField(field('name'))} onChange={event => updateRow(index, { name: event.target.value })} className={`${inputClass} mt-1 ${errors[field('name')] ? 'border-rose-500' : ''}`} /></label>
        </div>
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
          <label className="min-w-0 text-xs font-semibold">Relation type{role === 'donor' ? ' *' : ''}<select value={row.relationPrefix} onFocus={() => onFocusField(field('relationPrefix'))} onChange={event => updateRow(index, { relationPrefix: event.target.value })} className={`${inputClass} mt-1 ${errors[field('relationPrefix')] ? 'border-rose-500' : ''}`}><option value="">Select...</option>{relations.map(option => <option key={option} value={option}>{option}</option>)}</select></label>
          <label className="min-w-0 text-xs font-semibold">{role === 'donor' ? 'Donor parent / relation-person name *' : 'Donee relation-person name'}<input data-input-path={field('relativeName')} value={row.relativeName} onFocus={() => onFocusField(field('relativeName'))} onChange={event => updateRow(index, { relativeName: event.target.value })} className={`${inputClass} mt-1 ${errors[field('relativeName')] ? 'border-rose-500' : ''}`} /></label>
        </div>
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(6rem,0.65fr)_minmax(0,1.35fr)]"><label className="min-w-0 text-xs font-semibold">{title} age *<input data-input-path={field('age')} value={row.age} onFocus={() => onFocusField(field('age'))} onChange={event => updateRow(index, { age: event.target.value })} className={`${inputClass} mt-1 ${errors[field('age')] ? 'border-rose-500' : ''}`} /></label><label className="min-w-0 text-xs font-semibold">{title} full address *<textarea data-input-path={field('address')} rows={3} value={row.address} onFocus={() => onFocusField(field('address'))} onChange={event => updateRow(index, { address: event.target.value })} className={`${inputClass} mt-1 resize-y ${errors[field('address')] ? 'border-rose-500' : ''}`} /></label></div>
        {Object.entries(errors).filter(([key]) => key.startsWith(`${path}.`)).map(([key, message]) => <p key={key} className="text-xs text-rose-600">{message}</p>)}
      </div>;
    })}
    <button type="button" onClick={() => onChange([...values, { ...values[0], id: `${role}-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`, salutation: '', name: '', gender: '', relationPrefix: '', relativeName: '', age: '', address: '' }])} className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400"><Plus size={15} /> Add {role}</button>
  </div>;
};

const GiftField: React.FC<{ question: WizardQuestion<GiftDeedWizardState>; state: GiftDeedWizardState; error?: string; onChange: (key: keyof GiftDeedWizardState, value: string | boolean) => void; onFocusField: (field: string) => void }> = ({ question, state, error, onChange, onFocusField }) => {
  const key = question.id as keyof GiftDeedWizardState;
  const value = state[key];
  const cls = `${inputClass} ${error ? 'border-rose-500' : ''}`;
  if (question.type === 'checkbox') return <div className="space-y-1.5">
    <label htmlFor={`gift-deed-${String(key)}-include`} className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
      <input id={`gift-deed-${String(key)}-include`} type="checkbox" checked={Boolean(value)} onFocus={() => onFocusField(String(key))} onChange={event => onChange(key, event.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-blue-600 focus:ring-2 focus:ring-blue-500/30" />
      Include this recital in the deed
    </label>
    <p className="text-xs text-slate-500 dark:text-slate-400">{Boolean(value) ? 'This recital will appear in the deed.' : 'This recital is currently excluded.'}</p>
  </div>;
  if (question.type === 'select' || question.type === 'yesno') return <select id={`gift-deed-${String(key)}`} value={String(value ?? '')} onFocus={() => onFocusField(String(key))} onChange={e => onChange(key, e.target.value)} className={cls}><option value="">Select...</option>{question.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>;
  if (question.type === 'textarea') return <textarea id={`gift-deed-${String(key)}`} rows={3} value={String(value ?? '')} onFocus={() => onFocusField(String(key))} onChange={e => onChange(key, e.target.value)} placeholder={question.placeholder} className={`${cls} resize-y`} />;
  return <input id={`gift-deed-${String(key)}`} type={question.type === 'date' ? 'date' : 'text'} value={String(value ?? '')} onFocus={() => onFocusField(String(key))} onChange={e => onChange(key, e.target.value)} placeholder={question.placeholder} className={cls} />;
};

const GiftWitnessRepeater: React.FC<{
  values: GiftDeedWitness[];
  onChange: (values: GiftDeedWitness[]) => void;
  onFocusField: (field: string) => void;
}> = ({ values, onChange, onFocusField }) => <div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
  <p className="text-xs text-slate-500 dark:text-slate-400">Witnesses are optional. Add as many witnesses as required for this deed.</p>
  {values.map((witness, index) => <fieldset key={witness.id} className="space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-900/70">
    <legend className="flex w-full items-center justify-between gap-2 px-1 text-xs font-bold uppercase tracking-wide text-slate-500"><span>Witness {index + 1}</span><PartyUploadButton scopeId="witnesses" instanceId={witness.id} label={`Witness ${index + 1}`} /></legend>
    <label className="block text-sm font-semibold">Full name<input value={witness.name} onFocus={() => onFocusField(index === 0 ? 'witness1Name' : index === 1 ? 'witness2Name' : `witnesses.${index}.name`)} onChange={event => onChange(values.map((row, rowIndex) => rowIndex === index ? { ...row, name: event.target.value } : row))} className={`${inputClass} mt-1`} /></label>
    <label className="block text-sm font-semibold">Full residential address<textarea rows={2} value={witness.address} onFocus={() => onFocusField(index === 0 ? 'witness1Address' : index === 1 ? 'witness2Address' : `witnesses.${index}.address`)} onChange={event => onChange(values.map((row, rowIndex) => rowIndex === index ? { ...row, address: event.target.value } : row))} className={`${inputClass} mt-1 resize-y`} /></label>
    <button type="button" aria-label={`Remove witness ${index + 1}`} onClick={() => onChange(values.filter((_, rowIndex) => rowIndex !== index))} className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:underline dark:text-rose-300"><Trash2 size={13} /> Remove witness {index + 1}</button>
  </fieldset>)}
  <button type="button" onClick={() => onChange([...values, { id: `gift-witness-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`}`, name: '', address: '' }])} className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400"><Plus size={15} /> Add witness</button>
</div>;

const tabPreviewTarget = (tabIndex: number): { fieldKey: string; targetText?: string } => {
  if (tabIndex === 0) return { fieldKey: 'executionDate' };
  if (tabIndex === 1) return { fieldKey: 'priorSaleDeedDate' };
  if (tabIndex === 2) return { fieldKey: 'possessionHandedOver', targetText: 'NOW THIS DEED OF GIFT' };
  if (tabIndex === 3) return { fieldKey: 'eastWestMeasurement', targetText: 'SCHEDULE PROPRETY' };
  return { fieldKey: 'witnesses.0.name', targetText: 'WITNESSES:' };
};

/** Guided Gift Deed follows the Release Deed authoring and save/review workflow. */
export const GiftDeedWizard: React.FC = () => {
  const { clients, matters, tasks, selectedTaskId, currentUser, theme, setActiveTab, generateDocument: generateBaseDocument, submitDocumentForReview, showToast, setSelectedDocumentId, setSelectedTaskId } = useApp();
  const assignedTask = selectedTaskId ? tasks.find(item => item.id === selectedTaskId) : undefined;
  const [state, setState] = useState<GiftDeedWizardState>({ ...DEFAULT_GIFT_DEED_WIZARD_STATE, clauseLayout: { order: [], inserted: [], deleted: [] } });
  const stateRef = useRef(state);
  const clientPrefill = useClientSubmissionPrefill({ state, getState: () => stateRef.current, onApply: next => { stateRef.current = next; setState(next); setErrors({}); }, templateId: "tpl_gift_deed", taskId: selectedTaskId, generateBaseDocument });
  const generateDocument = clientPrefill.generateDocument;

  const pendingClauseFocusRef = useRef<string | null>(null);
  const [tabIndex, setTabIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [clientId, setClientId] = useState(assignedTask?.clientId || clients[0]?.id || '');
  const [matterId, setMatterId] = useState(assignedTask?.matterId || '');
  const [saving, setSaving] = useState(false);
  const [createClientOpen, setCreateClientOpen] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const formScrollRef = useRef<HTMLElement>(null);
  const lastPreviewTargetRef = useRef<{ fieldKey: string; targetText?: string; smooth?: boolean; flash?: boolean } | null>(null);
  const tabs = GIFT_DEED_WIZARD_TABS;
  const tab = tabs[tabIndex];
  const availableMatters = useMemo(() => matters.filter(item => item.clientId === clientId && item.status === 'active'), [matters, clientId]);
  const html = useMemo(() => compileGiftDeed({ ...state, clauseLayout: stateRef.current.clauseLayout ?? state.clauseLayout }, { interactive: true }), [state, stateRef.current.clauseLayout]);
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
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (event.data?.type === 'lexdraft-iframe-height') return;
      const action = event.data?.type === 'preview-clause-action' ? event.data.action : event.data?.type === 'preview-clause-edit' ? 'edit' : null;
      const clauseId = event.data?.clauseId;
      if (!['insert', 'delete', 'edit'].includes(action) || typeof clauseId !== 'string') return;
      const current = stateRef.current;
      const order = getGiftDeedClauseOrder(current);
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
    window.addEventListener('message', listener); return () => window.removeEventListener('message', listener);
  }, []);
  const scrollPreviewTo = (target: { fieldKey: string; targetText?: string; smooth?: boolean; flash?: boolean }) => {
    lastPreviewTargetRef.current = target;
    iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', ...target }, '*');
  };
  useEffect(() => {
    const target = tabPreviewTarget(tabIndex);
    const timer = window.setTimeout(() => scrollPreviewTo({ ...target, smooth: true, flash: true }), 80);
    if (!Object.keys(errors).length) formScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    return () => window.clearTimeout(timer);
  }, [tabIndex]);
  const focusInvalidField = (field: string) => {
    const node = formScrollRef.current?.querySelector<HTMLElement>(`[data-question-id="${CSS.escape(field)}"]`);
    node?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    node?.querySelector<HTMLElement>('input,select,textarea,button')?.focus({ preventScroll: true });
  };
  const update = (key: keyof GiftDeedWizardState, value: string | boolean) => { const next = { ...stateRef.current, [key]: value }; stateRef.current = next; setState(next); setErrors(previous => { const next = { ...previous }; delete next[String(key)]; return next; }); };
  const updateParties = (role: 'donor' | 'donee', values: GiftDeedPartyMember[]) => {
    const first = values[0];
    const next: GiftDeedWizardState = role === 'donor'
      ? { ...stateRef.current, donors: values, donorSalutation: first.salutation, donorName: first.name, donorGender: first.gender, donorParentRelation: first.relationPrefix, donorParentName: first.relativeName, donorAge: first.age, donorAddress: first.address }
      : { ...stateRef.current, donees: values, doneeSalutation: first.salutation, doneeName: first.name, doneeGender: first.gender, doneeRelationPrefix: first.relationPrefix, doneeRelationPersonName: first.relativeName, doneeAge: first.age, doneeAddress: first.address };
    stateRef.current = next;
    setState(next);
    setErrors(previous => Object.fromEntries(Object.entries(previous).filter(([key]) => !key.startsWith(`${role}s.`) && key !== `${role}Name`)));
  };
  const updateWitnessRows = (rows: GiftDeedWitness[]) => {
    const previous = giftWitnessRows(stateRef.current);
    const retainedIds = new Set(rows.map(row => row.id));
    const removedPopulatedWitness = previous.some(row => !retainedIds.has(row.id) && (row.name.trim() || row.address.trim()));
    if (removedPopulatedWitness && !window.confirm('Remove this witness and their saved name and address?')) return;
    const next: GiftDeedWizardState = {
      ...stateRef.current,
      witnesses: rows,
      witnessCount: rows.length === 0 ? '0' : rows.length === 1 ? '1' : '2',
      witness1Name: rows[0]?.name ?? '',
      witness1Address: rows[0]?.address ?? '',
      witness2Name: rows[1]?.name ?? '',
      witness2Address: rows[1]?.address ?? '',
    };
    stateRef.current = next;
    setState(next);
  };
  const flushClauseEdits = () => { if (stateRef.current !== state) setState(stateRef.current); };
  const validateTo = (end: number) => {
    const relevant = new Set(tabs.slice(0, end + 1).flatMap(item => item.groups.flatMap(group => group.questions.map(question => String(question.id)))));
    const found: Record<string, string> = {};
    validateGiftDeedState(state).forEach(issue => { if (relevant.has(String(issue.field))) found[String(issue.field)] = issue.message; });
    (['donor', 'donee'] as const).forEach(role => {
      const rows = role === 'donor' ? (state.donors?.length ? state.donors : [partyFromLegacy(state, role)]) : (state.donees?.length ? state.donees : [partyFromLegacy(state, role)]);
      rows.forEach((row, rowIndex) => {
        const prefix = `${role}s.${rowIndex}`;
        const requiredFields: Array<keyof GiftDeedPartyMember> = role === 'donor'
          ? ['salutation', 'name', 'relationPrefix', 'relativeName', 'age', 'address']
          : ['salutation', 'name', 'age', 'address'];
        requiredFields.forEach(field => {
          if (!String(row[field] ?? '').trim()) {
            const label = field === 'relativeName' ? 'Donor parent / relation-person name' : field === 'relationPrefix' ? 'Relation type' : field === 'salutation' ? 'Salutation' : field === 'name' ? `${role === 'donor' ? 'Donor' : 'Donee'} full name` : field === 'age' ? `${role === 'donor' ? 'Donor' : 'Donee'} age` : `${role === 'donor' ? 'Donor' : 'Donee'} full address`;
            found[`${prefix}.${field}`] = `${label} is required.`;
            found[`${role}Name`] ||= `${label} is required.`;
          }
        });
        if (row.age && (!/^\d{1,3}$/.test(row.age) || Number(row.age) < 1)) {
          found[`${prefix}.age`] = 'Age must be a whole number greater than zero.';
          found[`${role}Name`] ||= found[`${prefix}.age`];
        }
      });
    });
    Object.assign(found, agreementInputErrors('gift', state, tabs.slice(0, end + 1).map(tab => tab.label)));
    setErrors(found); return found;
  };
  const goTo = (index: number) => { flushClauseEdits(); if (index <= tabIndex || Object.keys(validateTo(index - 1)).length === 0) setTabIndex(index); else { const found = validateTo(index - 1); const first = tabs.slice(0, index).flatMap(item => item.groups.flatMap(group => group.questions)).find(question => found[String(question.id)]); if (first) focusInvalidField(String(first.id)); } };
  const save = async (submit: boolean) => {
    const found = validateTo(tabs.length - 1);
    if (Object.keys(found).length) { const first = tabs.findIndex(item => item.groups.some(group => group.questions.some(q => found[String(q.id)]))); const field = tabs.flatMap(item => item.groups.flatMap(group => group.questions)).find(question => found[String(question.id)]); setTabIndex(Math.max(first, 0)); if (field && first === tabIndex) focusInvalidField(String(field.id)); else if (field) window.setTimeout(() => focusInvalidField(String(field.id)), 100); return showToast('Please complete all required fields before saving.', 'error'); }
    if (!clientId) return showToast('Please select a client before saving.', 'error');
    const matter = matterId || availableMatters[0]?.id;
    if (!matter) return showToast('Please select a matter before saving.', 'error');
    if (selectedTaskId && !assignedTask) return showToast('The assigned task could not be loaded. Refresh the task list and try again.', 'error');
    if (assignedTask && (clientId !== assignedTask.clientId || matter !== assignedTask.matterId)) return showToast('This draft must use the client and matter on its assigned task.', 'error');
    setSaving(true);
    try {
      const saveState = stateRef.current;
      const exportHtml = compileGiftDeed(saveState);
      const variables = Object.fromEntries(Object.entries({ ...saveState, __content__: exportHtml }).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]));
      const task = assignedTask;
      const doc = await generateDocument('tpl_gift_deed', clientId, matter, variables, task?.priority || 'high', task?.dueDate, task?.id, '1.0', 'en');
      if (!doc) return;
      if (submit) await submitDocumentForReview(doc.id);
      setSelectedDocumentId(doc.id); setSelectedTaskId(null); setActiveTab('document_editor');
      showToast(submit ? 'Gift Deed saved and submitted for partner review.' : 'Gift Deed draft saved to Document Vault.', 'success');
    } catch (error) { console.error('Gift Deed save failed:', error); showToast('Could not save the Gift Deed. Please try again.', 'error'); }
    finally { setSaving(false); }
  };

  return <div onBlurCapture={agreementBlurValidation('gift', state, setErrors)} className={`flex h-full max-h-full flex-col overflow-hidden ${theme === 'dark' ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      {clientPrefill.control}
      <StaffPartyAutofillProvider agreement="gift" templateId="tpl_gift_deed" state={{ ...state, donors: state.donors?.length ? state.donors : [partyFromLegacy(state, 'donor')], donees: state.donees?.length ? state.donees : [partyFromLegacy(state, 'donee')], witnesses: giftWitnessRows(state) }} getState={() => ({ ...stateRef.current, donors: stateRef.current.donors?.length ? stateRef.current.donors : [partyFromLegacy(stateRef.current, 'donor')], donees: stateRef.current.donees?.length ? stateRef.current.donees : [partyFromLegacy(stateRef.current, 'donee')], witnesses: giftWitnessRows(stateRef.current) })}
        onApply={next => { stateRef.current = next; setState(next); setErrors({}); }} >
    <header className="shrink-0 border-b border-slate-200 bg-[#F7F5F2] dark:border-slate-800 dark:bg-slate-950">
      <div className="flex items-center justify-between border-b border-slate-200 px-6 py-3 dark:border-slate-800">
        <div><p className="text-xs font-bold uppercase tracking-widest text-blue-700">Guided Legal Template</p><h1 className="text-xl font-bold">Gift Deed</h1><p className="text-xs text-slate-500">Complete transaction facts; review the live deed before saving.</p></div>
        <button type="button" onClick={() => setActiveTab('document_generator')} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium dark:border-slate-800 dark:bg-slate-900">Back</button>
      </div>
      <nav className="flex items-stretch overflow-x-auto px-6">{tabs.map((item, index) => <button key={item.id} type="button" onClick={() => goTo(index)} className={`whitespace-nowrap border-b-2 px-5 py-3 text-sm font-semibold ${index === tabIndex ? 'border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-400' : index < tabIndex ? 'border-transparent text-blue-600' : 'border-transparent text-slate-500'}`}>{item.label}</button>)}</nav>
      <div className="flex border-b border-slate-200 px-4 py-2 lg:hidden dark:border-slate-800"><button type="button" onClick={() => setShowPreview(false)} aria-pressed={!showPreview} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${!showPreview ? 'bg-blue-700 text-white' : 'text-slate-600 dark:text-slate-300'}`}>Form</button><button type="button" onClick={() => setShowPreview(true)} aria-pressed={showPreview} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${showPreview ? 'bg-blue-700 text-white' : 'text-slate-600 dark:text-slate-300'}`}>Preview</button></div>
      <div className="h-1 bg-slate-200 dark:bg-slate-900"><div className="h-full bg-blue-600 transition-all" style={{ width: `${((tabIndex + 1) / tabs.length) * 100}%` }} /></div>
    </header>
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <section ref={formScrollRef} className={`${showPreview ? 'hidden w-[480px] shrink-0 lg:block lg:w-[540px] xl:w-[580px]' : 'mx-auto block w-full max-w-3xl'} overflow-y-auto`}><div className="px-8 py-8">
        <div className="mb-6"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">Step {tabIndex + 1} of {tabs.length}</span><span className="text-xs font-medium text-slate-500 dark:text-slate-400">{Math.round(((tabIndex + 1) / tabs.length) * 100)}% Complete</span></div><div className="mb-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }} aria-hidden="true">{tabs.map((item, index) => <div key={item.id} className={`h-1.5 rounded-full transition-all duration-300 ${index < tabIndex ? 'bg-emerald-500 dark:bg-emerald-400' : index === tabIndex ? 'bg-blue-600 shadow-sm dark:bg-blue-400' : 'bg-slate-200 dark:bg-slate-800'}`} title={`${index + 1}. ${item.label}`} />)}</div><h2 className="text-xl font-bold">{tab.label}</h2></div>
        {tab.groups.map(group => <div key={group.id} className="mb-8"><h3 className="mb-4 border-b border-slate-200 pb-2 text-base font-bold dark:border-slate-800">{group.title}</h3>{group.id === 'donor' || group.id === 'donee' ? <><div data-question-id={`${group.id}Name`}><GiftPartyRepeater role={group.id} values={group.id === 'donor' ? (state.donors?.length ? state.donors : [partyFromLegacy(state, 'donor')]) : (state.donees?.length ? state.donees : [partyFromLegacy(state, 'donee')])} errors={errors} onChange={values => updateParties(group.id as 'donor' | 'donee', values)} onFocusField={field => scrollPreviewTo({ fieldKey: field, smooth: true, flash: true })} />{errors[`${group.id}Name`] && <p className="mt-1 text-xs text-rose-500">{errors[`${group.id}Name`]}</p>}</div></> : group.questions.map(question => {
          if (question.showIf && !question.showIf(state)) return null;
          const key = String(question.id);
          if (['donorName', 'donorParentName', 'doneeName', 'doneeRelationPersonName'].includes(key)) return null;
          const pairedNameId = GIFT_DEED_IDENTITY_PAIRS[key];
          const pairedQuestion = pairedNameId ? group.questions.find(candidate => String(candidate.id) === pairedNameId) : undefined;
          if (pairedQuestion) {
            const pairedKey = String(pairedQuestion.id);
            return <div key={`identity-pair-${key}`} data-question-id={key} className="mb-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
              {[question, pairedQuestion].map(pairedField => {
                const pairedFieldKey = String(pairedField.id);
                return <div key={pairedFieldKey} data-question-id={pairedFieldKey} className="min-w-0">
                  <label htmlFor={`gift-deed-${pairedFieldKey}`} className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">{pairedField.label}{pairedField.required && <span className="ml-1 text-rose-500">*</span>}</label>
                  <GiftField question={pairedField} state={state} error={errors[pairedFieldKey]} onChange={update} onFocusField={field => scrollPreviewTo({ fieldKey: field, smooth: true, flash: true })} />
                  {errors[pairedFieldKey] && <p className="mt-1 text-xs text-rose-500">{errors[pairedFieldKey]}</p>}
                </div>;
              })}
            </div>;
          }
          return <div key={key} data-question-id={key} className="mb-5"><label htmlFor={`gift-deed-${key}`} className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">{question.label}{question.required && <span className="ml-1 text-rose-500">*</span>}</label>{question.helpText && <p className="mb-2 text-xs text-slate-500">{question.helpText}</p>}<GiftField question={question} state={state} error={errors[key]} onChange={update} onFocusField={field => scrollPreviewTo({ fieldKey: field, smooth: true, flash: true })} />{errors[key] && <p className="mt-1 text-xs text-rose-500">{errors[key]}</p>}</div>;
        })}{group.id === 'witnesses' && <GiftWitnessRepeater values={giftWitnessRows(state)} onChange={updateWitnessRows} onFocusField={field => scrollPreviewTo({ fieldKey: field, smooth: true, flash: true })} />}</div>)}
        {tabIndex === tabs.length - 1 && <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/70 p-6 dark:border-blue-900/50 dark:bg-slate-900/80"><h3 className="mb-4 flex items-center gap-2 text-base font-bold"><FileText size={16} className="text-blue-600"/> Save to Document Vault</h3>{selectedTaskId ? <AssignedTaskClientMatterSummary taskId={selectedTaskId} task={assignedTask} clients={clients} matters={matters} className="mb-4" /> : <><label className="mb-4 block text-sm font-semibold">Client<select value={clientId} onChange={e => { setClientId(e.target.value); setMatterId(''); }} className={`${inputClass} mt-1`}><option value="">Select client...</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label><div className="mb-4 flex justify-end"><button type="button" disabled={!canInviteClients(currentUser)} onClick={() => setCreateClientOpen(true)} className="text-xs font-bold text-blue-600 disabled:opacity-50">+ Create New Client</button></div><label className="block text-sm font-semibold">Matter<select value={matterId || availableMatters[0]?.id || ''} onChange={e => setMatterId(e.target.value)} className={`${inputClass} mt-1`}><option value="">Select matter...</option>{availableMatters.map(matter => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}</select></label></>}<div className="mt-5 flex flex-wrap gap-3"><button type="button" disabled={saving || Boolean(selectedTaskId && !assignedTask)} onClick={() => void save(false)} className="inline-flex items-center gap-2 rounded-lg bg-slate-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><Save size={15}/> Save Draft</button><button type="button" disabled={saving || Boolean(selectedTaskId && !assignedTask)} onClick={() => void save(true)} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><Send size={15}/>{saving ? 'Saving...' : 'Save & Submit for Review'}</button></div></div>}
        <div className="mt-8 flex justify-between border-t border-slate-200 pt-6 dark:border-slate-800"><button type="button" disabled={tabIndex === 0} onClick={() => { flushClauseEdits(); setTabIndex(index => Math.max(0, index - 1)); }} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold disabled:opacity-40 dark:border-slate-800"><ChevronLeft size={16}/>Back</button>{tabIndex < tabs.length - 1 && <button type="button" onClick={() => goTo(tabIndex + 1)} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-6 py-2.5 font-semibold text-white">Continue<ChevronRight size={16}/></button>}</div>
      </div></section>
      {showPreview && <aside className="flex min-w-0 flex-1 flex-col overflow-hidden border-l border-slate-200 dark:border-slate-800 lg:min-w-[500px]">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-[#F7F5F2] px-4 py-3 dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center gap-2"><span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Live Gift Deed Preview</span><span className="rounded-full bg-[#dbeaff] px-2.5 py-0.5 text-[11px] font-medium text-[#1e40af] dark:bg-blue-950 dark:text-blue-300">Auto-scroll Sync</span></div><span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-600 dark:bg-emerald-400"/>Real-time</span></div>
        <div className="flex flex-1 justify-center overflow-y-auto bg-[#e8e6e3] p-6 dark:bg-[#121316]"><div className="flex min-h-full w-full max-w-[850px] flex-col overflow-hidden rounded-sm border border-slate-200/80 bg-white shadow-[0_10px_15px_-3px_rgba(0,0,0,0.1),0_4px_6px_-4px_rgba(0,0,0,0.1)] dark:border-slate-800 dark:bg-slate-900"><iframe ref={iframeRef} srcDoc={html} title="Live Gift Deed Preview" className="h-full min-h-0 w-full flex-1 border-0 bg-white dark:bg-slate-900" onLoad={() => { if (pendingClauseFocusRef.current) { iframeRef.current?.contentWindow?.postMessage({ type: 'preview-clause-focus', clauseId: pendingClauseFocusRef.current }, '*'); pendingClauseFocusRef.current = null; } const target = lastPreviewTargetRef.current; if (target) window.setTimeout(() => iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', ...target, smooth: false, flash: false }, '*'), 0); }} /></div></div>
      </aside>}
    </div>
    <CreateClientModal isOpen={createClientOpen && !selectedTaskId} onClose={() => setCreateClientOpen(false)} onCreated={(client, matter) => { setClientId(client.id); setMatterId(matter.id); }}/>
  </StaffPartyAutofillProvider>
    </div>;
};

export default GiftDeedWizard;
