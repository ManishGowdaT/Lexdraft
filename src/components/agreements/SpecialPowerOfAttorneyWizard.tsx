import { agreementBlurValidation } from '../../utils/agreementBlurValidation';
import { agreementInputErrors } from '../../utils/agreementInputErrors';
import { useClientSubmissionPrefill } from '../../hooks/useClientSubmissionPrefill';
import { StaffPartyAutofillProvider, PartyUploadButton } from '../document-autofill/PartnerPartyAutofill';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Eye, FileText, Plus, Save, Send, Trash2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AssignedTaskClientMatterSummary } from './AssignedTaskClientMatterSummary';
import { CreateClientModal } from '../common/CreateClientModal';
import { canInviteClients } from '../../utils/permissions';
import {
  DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE,
  composeSpecialPowerOfAttorneyValues,
  validateSpecialPowerOfAttorneyState,
  type SpecialPowerParty as LegacySpecialPowerParty,
  type SpecialPowerWitness,
  type SpecialPowerOfAttorneyFormState,
} from '../../../shared/specialPowerOfAttorney';
import { compileSpecialPowerOfAttorney, getSpecialPowerOfAttorneyClauseOrder } from '../../utils/SpecialPowerOfAttorneyCompiler';
import { reducePreviewClauseLayout } from '../../utils/previewClauseState';

const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100';
type SpecialPowerParty = LegacySpecialPowerParty & { id?: string };
type FormKey = Exclude<keyof SpecialPowerOfAttorneyFormState, 'clauseLayout' | 'principalEntries' | 'attorneyEntries' | 'witnessEntries'>;
type Field = { key: FormKey; label: string; required?: boolean; type?: 'textarea' | 'date' | 'select' | 'number' | 'yesno'; options?: string[]; hint?: string; maxLength?: number };
type StepId = 'execution' | 'principal' | 'attorney' | 'case' | 'property' | 'witnesses';
type PartyRole = 'principal' | 'attorney';
const createParty = (): SpecialPowerParty => ({ id: `spa-party-${crypto.randomUUID()}`, title: '', name: '', relationType: 'S/o', relationName: '', age: '', addressLine1: '', addressLine2: '' });
const flatParty = (state: SpecialPowerOfAttorneyFormState, role: PartyRole): SpecialPowerParty => role === 'principal'
  ? { title: state.principalTitle, name: state.principalName, relationType: state.principalRelationType, relationName: state.principalRelationName, age: state.principalAge, addressLine1: state.principalAddressLine1, addressLine2: state.principalAddressLine2 }
  : { title: state.attorneyTitle, name: state.attorneyName, relationType: state.attorneyRelationType, relationName: state.attorneyRelationName, age: state.attorneyAge, addressLine1: state.attorneyAddressLine1, addressLine2: state.attorneyAddressLine2 };
const partyEntries = (state: SpecialPowerOfAttorneyFormState, role: PartyRole): SpecialPowerParty[] => {
  const entries = role === 'principal' ? state.principalEntries : state.attorneyEntries;
  return (entries?.length ? entries : [flatParty(state, role)]).map((row, index) => ({ ...row, id: (row as SpecialPowerParty).id || `${role}-${index + 1}` }));
};
const witnessEntries = (state: SpecialPowerOfAttorneyFormState): SpecialPowerWitness[] => state.witnessEntries?.length
  ? state.witnessEntries
  : [{ id: 'legacy-witness-1', name: state.witness1Name }, { id: 'legacy-witness-2', name: state.witness2Name }];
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
    { key: 'principalTitle', label: 'Salutation', type: 'select', options: ['Sri.', 'Smt.', 'Mr.', 'Mrs.', 'Ms.'] },
    { key: 'principalName', label: 'Full name', required: true },
    { key: 'principalRelationType', label: 'Relation type', required: true, type: 'select', options: ['S/o', 'D/o', 'W/o', 'C/o'] },
    { key: 'principalRelationName', label: "Relative's name", required: true },
    { key: 'principalAge', label: 'Age', required: true, type: 'number' },
    { key: 'principalAddressLine1', label: 'Address — line 1', required: true, hint: 'Enter the address in the same line order in which it should appear in the deed.' },
    { key: 'principalAddressLine2', label: 'Address — line 2' },
  ],
  attorney: [
    { key: 'attorneyTitle', label: 'Salutation', type: 'select', options: ['Sri.', 'Smt.', 'Mr.', 'Mrs.', 'Ms.'] },
    { key: 'attorneyName', label: 'Full name', required: true },
    { key: 'attorneyRelationType', label: 'Relation type', required: true, type: 'select', options: ['S/o', 'D/o', 'W/o', 'C/o'] },
    { key: 'attorneyRelationName', label: "Relative's name", required: true },
    { key: 'attorneyAge', label: 'Age', required: true, type: 'number' },
    { key: 'attorneyAddressLine1', label: 'Address — line 1', required: true, hint: 'Enter the address in the same line order in which it should appear in the deed.' },
    { key: 'attorneyAddressLine2', label: 'Address — line 2' },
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
    { key: 'stampPaperSpace', label: 'Is there stamp paper space needed for execution?', type: 'yesno', hint: 'When Yes, reserves a blank stamp-paper space at the top of Page 1.' },
  ],
};
const pairedFields: Partial<Record<FormKey, FormKey>> = {
  principalTitle: 'principalName',
  principalRelationType: 'principalRelationName',
  attorneyTitle: 'attorneyName',
  attorneyRelationType: 'attorneyRelationName',
};
const previewFieldKeys: Record<FormKey, string> = {
  executionDate: 'execution.date', executionPlace: 'execution.place',
  principalTitle: 'principal.title', principalName: 'principal.full_name', principalRelationType: 'principal.relation_type', principalRelationName: 'principal.relation_name', principalAge: 'principal.age_years', principalAddressLine1: 'principal.address_line_1', principalAddressLine2: 'principal.address_line_2',
  attorneyTitle: 'attorney.title', attorneyName: 'attorney.full_name', attorneyRelationType: 'attorney.relation_type', attorneyRelationName: 'attorney.relation_name', attorneyAge: 'attorney.age_years', attorneyAddressLine1: 'attorney.address_line_1', attorneyAddressLine2: 'attorney.address_line_2',
  appellantName: 'case_context.appellant_name', appealNumber: 'case_context.appeal_number', authorityName: 'case_context.authority_name', authorityShortName: 'case_context.authority_short_name', authorityLocation: 'case_context.authority_location', respondentOrdinal: 'case_context.respondent_number', absenceReason: 'case_context.absence_reason',
  propertyNumber: 'schedule.property_number', measurement: 'schedule.measurement', boundaryEast: 'schedule.boundary_east', boundaryWest: 'schedule.boundary_west', boundarySouth: 'schedule.boundary_south', boundaryNorth: 'schedule.boundary_north',
  witness1Name: 'witnesses.witness_1_name', witness2Name: 'witnesses.witness_2_name',
  stampPaperSpace: 'stampPaperSpace',
};

export const SpecialPowerOfAttorneyWizard: React.FC = () => {
  const {
    templates, clients, matters, tasks, selectedTaskId, setSelectedTaskId, currentUser, theme,
    setActiveTab, generateDocument: generateBaseDocument, submitDocumentForReview, setSelectedDocumentId, showToast,
  } = useApp();
  const assignedTask = selectedTaskId ? tasks.find(task => task.id === selectedTaskId) : undefined;
  const template = templates.find(item => (!assignedTask || item.id === assignedTask.templateId) && item.documentType === 'special_power_of_attorney' && item.status === 'active' && item.processingStatus === 'active');
  const [state, setState] = useState<SpecialPowerOfAttorneyFormState>({ ...DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE });
  const stateRef = useRef(state);
  const clientPrefill = useClientSubmissionPrefill({ state, getState: () => stateRef.current, onApply: next => { stateRef.current = next; setState(next); setErrors({}); }, templateId: (tasks.find(item => item.id === selectedTaskId)?.templateId || template?.id || ''), taskId: selectedTaskId, generateBaseDocument });
  const generateDocument = clientPrefill.generateDocument;

  const pendingClauseFocus = useRef<string | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [clientId, setClientId] = useState(assignedTask?.clientId || clients[0]?.id || '');
  const [matterId, setMatterId] = useState(assignedTask?.matterId || '');
  const [createClientOpen, setCreateClientOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const formScrollRef = useRef<HTMLElement>(null);
  const pendingPreviewField = useRef('');
  const previewScrollY = useRef(0);
  const lastPreviewField = useRef('');
  const availableMatters = useMemo(() => matters.filter(matter => matter.clientId === clientId && matter.status === 'active'), [matters, clientId]);
  const step = steps[stepIndex];
  const isDark = theme === 'dark';
  const isAssigned = Boolean(selectedTaskId);
  const assignedClientId = assignedTask?.clientId;
  const assignedMatterId = assignedTask?.matterId;
  const html = useMemo(() => compileSpecialPowerOfAttorney({ ...state, clauseLayout: stateRef.current.clauseLayout ?? state.clauseLayout }, { interactive: true }), [state]);
  stateRef.current = state.clauseLayout === stateRef.current.clauseLayout
    ? state
    : { ...state, clauseLayout: stateRef.current.clauseLayout ?? state.clauseLayout };

  useEffect(() => {
    if (assignedClientId && assignedMatterId) { setClientId(assignedClientId); setMatterId(assignedMatterId); }
  }, [assignedClientId, assignedMatterId]);
  useEffect(() => { if (!clientId && clients[0]) setClientId(clients[0].id); }, [clientId, clients]);
  useEffect(() => {
    if (!assignedTask && !availableMatters.some(matter => matter.id === matterId)) setMatterId(availableMatters[0]?.id || '');
  }, [assignedTask, availableMatters, matterId]);
  useEffect(() => {
    const listener = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (event.data?.type === 'lexdraft-preview-scroll-position' && Number.isFinite(event.data.scrollY)) {
        previewScrollY.current = Math.max(0, Number(event.data.scrollY));
        lastPreviewField.current = '';
        return;
      }
      const action = event.data?.type === 'preview-clause-action' ? event.data.action : event.data?.type === 'preview-clause-edit' ? 'edit' : null;
      const clauseId = event.data?.clauseId;
      if (!['insert', 'delete', 'edit'].includes(action) || typeof clauseId !== 'string') return;
      const current = stateRef.current;
      const order = getSpecialPowerOfAttorneyClauseOrder(current.clauseLayout);
      if (!order.includes(clauseId)) return;
      const base = { ...(current.clauseLayout || { inserted: [], deleted: [] }), order };
      let clauseLayout = base;
      if (action === 'insert') {
        const newId = `spa-inserted-${typeof globalThis.crypto?.randomUUID === 'function' ? globalThis.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
        pendingClauseFocus.current = newId;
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
  useEffect(() => {
    pendingPreviewField.current = previewFieldKeys[fields[step.id][0].key];
    const fieldKey = pendingPreviewField.current;
    formScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => {
      if (pendingPreviewField.current !== fieldKey) return;
      lastPreviewField.current = fieldKey;
      iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', fieldKey }, '*');
      pendingPreviewField.current = '';
    }, 0);
  }, [stepIndex, step.id]);

  const update = (key: FormKey, value: string) => {
    pendingPreviewField.current = previewFieldKeys[key];
    const next = { ...stateRef.current, [key]: value };
    const partyMapping: Partial<Record<FormKey, [PartyRole, keyof SpecialPowerParty]>> = {
      principalTitle: ['principal', 'title'], principalName: ['principal', 'name'], principalRelationType: ['principal', 'relationType'], principalRelationName: ['principal', 'relationName'], principalAge: ['principal', 'age'], principalAddressLine1: ['principal', 'addressLine1'], principalAddressLine2: ['principal', 'addressLine2'],
      attorneyTitle: ['attorney', 'title'], attorneyName: ['attorney', 'name'], attorneyRelationType: ['attorney', 'relationType'], attorneyRelationName: ['attorney', 'relationName'], attorneyAge: ['attorney', 'age'], attorneyAddressLine1: ['attorney', 'addressLine1'], attorneyAddressLine2: ['attorney', 'addressLine2'],
    };
    const mapping = partyMapping[key];
    if (mapping) {
      const [role, property] = mapping;
      const currentEntries = role === 'principal' ? next.principalEntries : next.attorneyEntries;
      if (currentEntries?.length) {
        const updated = currentEntries.map((party, index) => index === 0 ? { ...party, [property]: value } : party);
        if (role === 'principal') next.principalEntries = updated;
        else next.attorneyEntries = updated;
      }
    }
    if (key === 'witness1Name' || key === 'witness2Name') {
      const entries = witnessEntries(stateRef.current).map((row, index) => index === (key === 'witness1Name' ? 0 : 1) ? { ...row, name: value } : row);
      next.witnessEntries = entries;
    }
    stateRef.current = next;
    setState(next);
    setErrors(previous => { const next = { ...previous }; delete next[key]; return next; });
  };
  const updateParty = (role: PartyRole, index: number, key: keyof SpecialPowerParty, value: string) => {
    const entries = partyEntries(stateRef.current, role).map((party, row) => row === index ? { ...party, [key]: value } : party);
    const first = entries[0];
    const prefix = role === 'principal' ? 'principal' : 'attorney';
    const next = {
      ...stateRef.current,
      [role === 'principal' ? 'principalEntries' : 'attorneyEntries']: entries,
      [`${prefix}Title`]: first.title,
      [`${prefix}Name`]: first.name,
      [`${prefix}RelationType`]: first.relationType,
      [`${prefix}RelationName`]: first.relationName,
      [`${prefix}Age`]: first.age,
      [`${prefix}AddressLine1`]: first.addressLine1,
      [`${prefix}AddressLine2`]: first.addressLine2,
    } as SpecialPowerOfAttorneyFormState;
    stateRef.current = next;
    setState(next);
    setErrors(previous => { const updated = { ...previous }; delete updated[`${role}Entries.${index}.${key}`]; delete updated[`${role}${index === 0 ? '' : `Entries.${index}.`}${key}`]; return updated; });
  };
  const removeParty = (role: PartyRole, index: number) => {
    const entries = partyEntries(stateRef.current, role).filter((_, row) => row !== index);
    if (!entries.length) return;
    const current = stateRef.current;
    const next = { ...current, [role === 'principal' ? 'principalEntries' : 'attorneyEntries']: entries } as SpecialPowerOfAttorneyFormState;
    const first = entries[0];
    if (role === 'principal') Object.assign(next, { principalTitle: first.title, principalName: first.name, principalRelationType: first.relationType, principalRelationName: first.relationName, principalAge: first.age, principalAddressLine1: first.addressLine1, principalAddressLine2: first.addressLine2 });
    else Object.assign(next, { attorneyTitle: first.title, attorneyName: first.name, attorneyRelationType: first.relationType, attorneyRelationName: first.relationName, attorneyAge: first.age, attorneyAddressLine1: first.addressLine1, attorneyAddressLine2: first.addressLine2 });
    stateRef.current = next;
    setState(next);
    setErrors(previous => Object.fromEntries(Object.entries(previous).filter(([key]) => !key.startsWith(`${role}Entries.${index}.`))));
  };
  const addParty = (role: PartyRole) => {
    const entries = [...partyEntries(stateRef.current, role), createParty()];
    const next = { ...stateRef.current, [role === 'principal' ? 'principalEntries' : 'attorneyEntries']: entries };
    stateRef.current = next;
    setState(next);
  };
  const updateWitness = (index: number, name: string) => {
    const entries = witnessEntries(stateRef.current).map((witness, row) => row === index ? { ...witness, name } : witness);
    const next = { ...stateRef.current, witnessEntries: entries, witness1Name: entries[0]?.name || '', witness2Name: entries[1]?.name || '' };
    stateRef.current = next;
    setState(next);
    setErrors(previous => { const updated = { ...previous }; delete updated[`witnessEntries.${index}.name`]; delete updated[index === 0 ? 'witness1Name' : 'witness2Name']; return updated; });
  };
  const addWitness = () => {
    const entries = [...witnessEntries(stateRef.current), { id: `witness-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`, name: '' }];
    const next = { ...stateRef.current, witnessEntries: entries };
    stateRef.current = next;
    setState(next);
  };
  const removeWitness = (index: number) => {
    const entries = witnessEntries(stateRef.current).filter((_, row) => row !== index);
    if (entries.length < 2) return;
    const next = { ...stateRef.current, witnessEntries: entries, witness1Name: entries[0]?.name || '', witness2Name: entries[1]?.name || '' };
    stateRef.current = next;
    setState(next);
  };
  const validateThrough = (lastIndex: number) => {
    const keys = new Set(steps.slice(0, lastIndex + 1).flatMap(item => fields[item.id].map(field => field.key)));
    const all = { ...validateSpecialPowerOfAttorneyState(state), ...agreementInputErrors('spa', state) };
    const includesDynamic = (key: string) => (lastIndex >= 1 && key.startsWith('principalEntries.'))
      || (lastIndex >= 2 && key.startsWith('attorneyEntries.'))
      || (lastIndex >= 5 && key.startsWith('witnessEntries.'));
    const current = Object.fromEntries(Object.entries(all).filter(([key]) => keys.has(key as FormKey) || includesDynamic(key)));
    setErrors(current);
    return current;
  };
  const issueStepIndex = (invalid: Record<string, string>): number => {
    const ordinary = steps.findIndex(item => fields[item.id].some(field => invalid[field.key]));
    if (ordinary >= 0) return ordinary;
    const dynamic = Object.keys(invalid).find(key => /^(principalEntries|attorneyEntries|witnessEntries)\./.test(key));
    return dynamic?.startsWith('principalEntries.') ? 1 : dynamic?.startsWith('attorneyEntries.') ? 2 : dynamic?.startsWith('witnessEntries.') ? 5 : 0;
  };
  const focusFirstIssue = (invalid: Record<string, string>) => {
    const issueKey = Object.keys(invalid)[0];
    if (!issueKey) return;
    const input = formScrollRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    input?.focus({ preventScroll: true });
    input?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    let previewKey = issueKey;
    const fieldName = issueKey.split('.').at(-1);
    const mapped: Record<string, string> = { name: 'full_name', relationType: 'relation_type', relationName: 'relation_name', age: 'age_years', addressLine1: 'address_line_1', addressLine2: 'address_line_2' };
    if (issueKey.startsWith('principalEntries.')) previewKey = issueKey.replace(/\.(title|name|relationType|relationName|age|addressLine1|addressLine2)$/, `.${mapped[fieldName || ''] || fieldName}`);
    else if (issueKey.startsWith('attorneyEntries.')) previewKey = issueKey.replace(/\.(title|name|relationType|relationName|age|addressLine1|addressLine2)$/, `.${mapped[fieldName || ''] || fieldName}`);
    else if (issueKey.startsWith('witnessEntries.')) previewKey = issueKey;
    else if (issueKey === 'witness1Name') previewKey = 'witnesses.witness_1_name';
    else if (issueKey === 'witness2Name') previewKey = 'witnesses.witness_2_name';
    else {
      const field = issueKey as FormKey;
      if (previewFieldKeys[field]) previewKey = previewFieldKeys[field];
    }
    scrollToPreviewKey(previewKey);
  };
  const goTo = (index: number) => {
    if (index <= stepIndex) {
      if (stateRef.current !== state) setState(stateRef.current);
      setStepIndex(index);
      return;
    }
    const invalid = validateThrough(index - 1);
    if (!Object.keys(invalid).length) {
      if (stateRef.current !== state) setState(stateRef.current);
      setStepIndex(index);
    } else {
      setStepIndex(issueStepIndex(invalid));
      window.setTimeout(() => focusFirstIssue(invalid), 80);
    }
  };
  const handlePreviewLoad = () => {
    const clauseId = pendingClauseFocus.current;
    if (clauseId) {
      iframeRef.current?.contentWindow?.postMessage({ type: 'preview-clause-focus', clauseId }, '*');
      pendingClauseFocus.current = null;
      pendingPreviewField.current = '';
      return;
    }
    if (pendingPreviewField.current) {
      lastPreviewField.current = pendingPreviewField.current;
      iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', fieldKey: pendingPreviewField.current, smooth: false, flash: false }, '*');
      pendingPreviewField.current = '';
    } else if (lastPreviewField.current) {
      iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', fieldKey: lastPreviewField.current, smooth: false, flash: false }, '*');
    } else {
      iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-restore-scroll', scrollY: previewScrollY.current }, '*');
    }
  };
  const scrollToPreviewField = (key: FormKey) => {
    scrollToPreviewKey(previewFieldKeys[key]);
  };
  const scrollToPreviewKey = (fieldKey: string) => {
    pendingPreviewField.current = fieldKey;
    lastPreviewField.current = fieldKey;
    window.setTimeout(() => {
      if (pendingPreviewField.current !== fieldKey) return;
      iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', fieldKey }, '*');
      pendingPreviewField.current = '';
    }, 0);
  };
  const saveDocument = async (submitForReview: boolean) => {
    const invalid = validateThrough(steps.length - 1);
    if (Object.keys(invalid).length) {
      setStepIndex(issueStepIndex(invalid));
      window.setTimeout(() => focusFirstIssue(invalid), 80);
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
      const saveState = stateRef.current;
      const saveValues = composeSpecialPowerOfAttorneyValues(saveState);
      const exportHtml = compileSpecialPowerOfAttorney(saveState);
      const { clauseLayout: _savedClauseLayout, ...formState } = saveState;
      const variables = Object.fromEntries(Object.entries({ ...formState, ...saveValues, __content__: exportHtml, special_power_of_attorney_state: JSON.stringify(saveState) }).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]));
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
  return <div onBlurCapture={agreementBlurValidation('spa', state, setErrors)} className={`flex h-full max-h-full flex-col overflow-hidden ${isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      {clientPrefill.control}
      <StaffPartyAutofillProvider agreement="spa" templateId={selectedTaskId ? tasks.find(item => item.id === selectedTaskId)?.templateId || template?.id || '' : template?.id || ''}
        state={{ ...state, principalEntries: partyEntries(state, 'principal'), attorneyEntries: partyEntries(state, 'attorney'), witnessEntries: witnessEntries(state) }} getState={() => ({ ...stateRef.current, principalEntries: partyEntries(stateRef.current, 'principal'), attorneyEntries: partyEntries(stateRef.current, 'attorney'), witnessEntries: witnessEntries(stateRef.current) })} onApply={next => { stateRef.current = next; setState(next); setErrors({}); }} >
    <header className="shrink-0 border-b border-slate-200 bg-[#F7F5F2] dark:border-slate-800 dark:bg-slate-950">
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2"><FileText size={16} className="text-blue-600"/><span className="text-xs font-bold uppercase tracking-widest text-blue-700">Special Power of Attorney</span></div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setShowPreview(value => !value)} aria-pressed={showPreview} className="hidden items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 lg:flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"><Eye size={13}/>{showPreview ? 'Hide Preview' : 'Show Preview'}</button>
          <button type="button" onClick={() => { setSelectedTaskId(null); setActiveTab('document_generator'); }} className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"><X size={13}/>Exit Wizard</button>
        </div>
      </div>
      <nav aria-label="Document sections" className="flex items-stretch overflow-x-auto px-6">
        {steps.map((item, index) => <button key={item.id} type="button" onClick={() => goTo(index)} aria-current={index === stepIndex ? 'step' : undefined} className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-5 py-3 text-sm font-semibold ${index === stepIndex ? 'border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-400' : index < stepIndex ? 'border-transparent text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>{index < stepIndex && <Check size={14}/>}<span>{index < stepIndex ? '' : `${index + 1}. `}{item.label}</span></button>)}
      </nav>
      <div className="h-1 bg-slate-200 dark:bg-slate-900"><div className="h-full bg-blue-600 transition-all" style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }}/></div>
    </header>

    <div className="flex shrink-0 gap-2 border-b border-slate-200 bg-white p-2 lg:hidden dark:border-slate-800 dark:bg-slate-950"><button type="button" onClick={() => setShowMobilePreview(false)} aria-pressed={!showMobilePreview} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${!showMobilePreview ? 'bg-blue-700 text-white' : 'border border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-300'}`}>Form</button><button type="button" onClick={() => setShowMobilePreview(true)} aria-pressed={showMobilePreview} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${showMobilePreview ? 'bg-blue-700 text-white' : 'border border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-300'}`}>Preview</button></div>
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
      <section ref={formScrollRef} className={`${showMobilePreview ? 'hidden lg:block' : 'block'} min-h-0 w-full overflow-y-auto ${showPreview ? 'lg:w-[540px] lg:shrink-0 xl:w-[580px]' : 'lg:mx-auto lg:max-w-3xl'}`}>
        <div className="px-8 py-8">
          <div className="mb-6"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">Step {stepIndex + 1} of {steps.length}</span><span className="text-xs font-medium text-slate-500 dark:text-slate-400">{Math.round(((stepIndex + 1) / steps.length) * 100)}% Complete</span></div><div className="mb-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-hidden="true">{steps.map((item, index) => <div key={item.id} className={`h-1.5 rounded-full transition-all duration-300 ${index < stepIndex ? 'bg-emerald-500 dark:bg-emerald-400' : index === stepIndex ? 'bg-blue-600 shadow-sm dark:bg-blue-400' : 'bg-slate-200 dark:bg-slate-800'}`} title={`${index + 1}. ${item.label}`}/>)}</div><h2 className="text-xl font-bold">{step.label}</h2><p className="mt-1 text-sm text-slate-500">{step.description}</p></div>
          <div className="mb-8">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-800"><h3 className="text-base font-bold text-slate-700 dark:text-slate-200">{step.label}</h3></div>
            {step.id === 'witnesses' && <div className="mb-6 space-y-3">
              {witnessEntries(state).map((witness, index) => {
                const issueKey = state.witnessEntries?.length ? `witnessEntries.${index}.name` : index === 0 ? 'witness1Name' : 'witness2Name';
                const previewKey = state.witnessEntries?.length ? `witnessEntries.${index}.name` : index === 0 ? 'witnesses.witness_1_name' : 'witnesses.witness_2_name';
                const control = `spa-witness-${index}`;
                return <fieldset key={witness.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <legend className="flex w-full items-center justify-between gap-2 px-2 text-sm font-bold"><span>Witness {index + 1}</span><PartyUploadButton scopeId="witnesses" instanceId={witness.id} label={`Witness ${index + 1}`} /></legend>
                  <label htmlFor={control} className="mb-1 block text-sm font-semibold">Witness {index + 1} name <span className="text-rose-500">*</span></label>
                  <input data-input-path={issueKey} id={control} maxLength={70} value={witness.name} onFocus={() => scrollToPreviewKey(previewKey)} onChange={event => updateWitness(index, event.target.value)} className={`${inputClass} ${errors[issueKey] ? 'border-rose-500' : ''}`} aria-invalid={Boolean(errors[issueKey])} />
                  {errors[issueKey] && <p role="alert" className="mt-1 text-xs text-rose-500">{errors[issueKey]}</p>}
                  {index >= 2 && <button type="button" onClick={() => removeWitness(index)} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline"><Trash2 size={13} /> Remove witness {index + 1}</button>}
                </fieldset>;
              })}
              <p className="text-xs text-slate-500">At least two witnesses are required by this agreement. You can add more witness name lines as needed.</p>
              <button type="button" onClick={addWitness} className="inline-flex items-center gap-2 rounded-lg border border-blue-300 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-200"><Plus size={15}/>Add witness</button>
            </div>}
            {(step.id === 'principal' || step.id === 'attorney') && <div className="mb-4 flex items-center justify-between gap-2"><span className="font-semibold">{step.id === 'principal' ? 'Principal 1' : 'Attorney Holder 1'}</span><PartyUploadButton scopeId={step.id === 'principal' ? 'principals' : 'attorneys'} instanceId={partyEntries(state, step.id)[0].id || `${step.id}-1`} label={step.id === 'principal' ? 'Principal 1' : 'Attorney Holder 1'} /></div>}{activeFields.map(field => {
              if (step.id === 'witnesses' && (field.key === 'witness1Name' || field.key === 'witness2Name')) return null;
              if (Object.values(pairedFields).includes(field.key)) return null;
              const pairedKey = pairedFields[field.key];
              const pairedField = pairedKey ? activeFields.find(candidate => candidate.key === pairedKey) : undefined;
              const renderField = (item: Field) => <div key={item.key} className={`${pairedField ? 'min-w-0' : 'mb-5'} ${item.key.toLowerCase().includes('age') ? 'max-w-36' : ''}`}>
              <label htmlFor={`spa-${item.key}`} className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">{item.label}{item.required && <span className="ml-1 text-rose-500">*</span>}</label>
              {item.hint && <p className="mb-2 text-xs leading-relaxed text-slate-500">{item.hint}</p>}
              {item.type === 'yesno' ? <div className="flex gap-2" role="group" aria-label={item.label}>{(['yes', 'no'] as const).map(choice => <button key={choice} type="button" aria-pressed={state[item.key] === choice} onFocus={() => scrollToPreviewField(item.key)} onClick={() => update(item.key, choice)} className={`min-h-11 rounded-lg border px-4 text-sm font-semibold ${state[item.key] === choice ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100'}`}>{choice === 'yes' ? 'Yes' : 'No'}</button>)}</div>
                : item.type === 'select' ? <select id={`spa-${item.key}`} value={state[item.key]} onFocus={() => scrollToPreviewField(item.key)} onChange={event => update(item.key, event.target.value)} className={`${inputClass} ${errors[item.key] ? 'border-rose-500' : ''}`} aria-invalid={Boolean(errors[item.key])}>{item.options?.map(option => <option key={option} value={option}>{option}</option>)}</select>
                : item.type === 'textarea' ? <textarea id={`spa-${item.key}`} rows={3} value={state[item.key]} onFocus={() => scrollToPreviewField(item.key)} onChange={event => update(item.key, event.target.value)} className={`${inputClass} resize-y ${errors[item.key] ? 'border-rose-500' : ''}`} aria-invalid={Boolean(errors[item.key])}/>
                  : <input id={`spa-${item.key}`} type={item.type || 'text'} min={item.type === 'number' ? 1 : undefined} max={item.type === 'number' ? 120 : undefined} maxLength={item.maxLength} value={state[item.key]} onFocus={() => scrollToPreviewField(item.key)} onChange={event => update(item.key, event.target.value)} className={`${inputClass} ${errors[item.key] ? 'border-rose-500' : ''}`} aria-invalid={Boolean(errors[item.key])}/>}
              {errors[item.key] && <p role="alert" className="mt-1 text-xs text-rose-500">{errors[item.key]}</p>}
            </div>;
              return pairedField
                ? <div key={`${field.key}-${pairedField.key}`} className="mb-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">{renderField(field)}{renderField(pairedField)}</div>
                : renderField(field);
            })}
          </div>
          {(step.id === 'principal' || step.id === 'attorney') && (() => {
            const role: PartyRole = step.id;
            const roleLabel = role === 'principal' ? 'Principal' : 'Attorney Holder';
            const entries = partyEntries(state, role);
            const defs: Array<{ key: keyof SpecialPowerParty; label: string; preview: string; type?: 'select' | 'number'; options?: string[] }> = [
              { key: 'title', label: 'Salutation', preview: 'title', type: 'select', options: ['Sri.', 'Smt.', 'Mr.', 'Mrs.', 'Ms.'] },
              { key: 'name', label: 'Full name', preview: 'full_name' },
              { key: 'relationType', label: 'Relation type', preview: 'relation_type', type: 'select', options: ['S/o', 'D/o', 'W/o', 'C/o'] },
              { key: 'relationName', label: "Relative's name", preview: 'relation_name' },
              { key: 'age', label: 'Age', preview: 'age_years', type: 'number' },
              { key: 'addressLine1', label: 'Address — line 1', preview: 'address_line_1' },
              { key: 'addressLine2', label: 'Address — line 2', preview: 'address_line_2' },
            ];
            const pathRole = role === 'principal' ? 'principalEntries' : 'attorneyEntries';
            return <div className="mb-6 space-y-3">
              {entries.slice(1).map((party, offset) => {
                const index = offset + 1;
                return <fieldset key={`${role}-${index}`} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <legend className="flex w-full items-center justify-between gap-2 px-2 text-sm font-bold"><span>{roleLabel} {index + 1}</span><PartyUploadButton scopeId={role === 'principal' ? 'principals' : 'attorneys'} instanceId={party.id || `${role}-${index + 1}`} label={`${roleLabel} ${index + 1}`} /></legend>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {defs.map(def => {
                      const errorKey = `${pathRole}.${index}.${def.key}`;
                      const previewKey = `${pathRole}.${index}.${def.preview}`;
                      const id = `spa-repeat-${role}-${index}-${def.key}`;
                      return <div key={def.key} className={`${def.key.startsWith('address') ? 'sm:col-span-2' : ''} ${def.key === 'age' ? 'sm:max-w-36' : ''}`}>
                        <label htmlFor={id} className="mb-1 block text-sm font-semibold">{def.label}{def.key !== 'title' && def.key !== 'addressLine2' && <span className="ml-1 text-rose-500">*</span>}</label>
                        {def.type === 'select' ? <select id={id} value={party[def.key]} onFocus={() => scrollToPreviewKey(previewKey)} onChange={event => updateParty(role, index, def.key, event.target.value)} className={`${inputClass} ${errors[errorKey] ? 'border-rose-500' : ''}`}><option value="">Select...</option>{def.options?.map(option => <option key={option} value={option}>{option}</option>)}</select>
                          : <input id={id} type={def.type === 'number' ? 'number' : 'text'} min={def.type === 'number' ? 1 : undefined} max={def.type === 'number' ? 120 : undefined} maxLength={160} value={party[def.key]} onFocus={() => scrollToPreviewKey(previewKey)} onChange={event => updateParty(role, index, def.key, event.target.value)} className={`${inputClass} ${errors[errorKey] ? 'border-rose-500' : ''}`} aria-invalid={Boolean(errors[errorKey])}/>}
                        {errors[errorKey] && <p role="alert" className="mt-1 text-xs text-rose-500">{errors[errorKey]}</p>}
                      </div>;
                    })}
                  </div>
                  <button type="button" onClick={() => removeParty(role, index)} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline"><Trash2 size={13}/>Remove {roleLabel.toLowerCase()} {index + 1}</button>
                </fieldset>;
              })}
              {entries.length > 1 && <button type="button" onClick={() => removeParty(role, 0)} className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline"><Trash2 size={13}/>Remove first {roleLabel.toLowerCase()} (the next entry becomes first)</button>}
              <button type="button" onClick={() => addParty(role)} className="inline-flex items-center gap-2 rounded-lg border border-blue-300 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-200"><Plus size={15}/>Add {roleLabel.toLowerCase()}</button>
            </div>;
          })()}
          {stepIndex === steps.length - 1 && <div aria-label="Save to Document Vault" className="rounded-2xl border-2 border-blue-200 bg-blue-50/70 p-6 dark:border-blue-900/50 dark:bg-slate-900/80">
            <h3 className="mb-4 flex items-center gap-2 text-base font-bold"><FileText size={16} className="text-blue-600"/>Save to Document Vault</h3>
            {isAssigned ? <AssignedTaskClientMatterSummary taskId={selectedTaskId} task={assignedTask} clients={clients} matters={matters} className="mb-4" /> : <label className="mb-4 block text-sm font-semibold text-slate-700 dark:text-slate-300">Client<select aria-label="Document client" value={clientId} onChange={event => { setClientId(event.target.value); setMatterId(''); }} className={`${inputClass} mt-1`}><option value="">Select a client…</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>}
            {!isAssigned && <div className="mb-4 flex justify-end"><button type="button" onClick={() => setCreateClientOpen(true)} disabled={!canInviteClients(currentUser)} className="text-xs font-bold text-blue-700 disabled:opacity-40 dark:text-blue-300">+ Create New Client</button></div>}
            {!isAssigned && <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Matter<select aria-label="Document matter" value={matterId || availableMatters[0]?.id || ''} onChange={event => setMatterId(event.target.value)} className={`${inputClass} mt-1`}><option value="">Select an active matter…</option>{availableMatters.map(matter => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}</select></label>}
            <div className="mt-5 flex flex-wrap gap-3"><button type="button" disabled={saving} onClick={() => void saveDocument(false)} className="inline-flex items-center gap-2 rounded-xl bg-slate-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Save size={14}/>{saving ? 'Saving…' : 'Save Draft to Vault'}</button><button type="button" disabled={saving} onClick={() => void saveDocument(true)} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Send size={14}/>{saving ? 'Saving…' : 'Save & Submit for Partner Review'}</button></div>
          </div>}
          <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-6 dark:border-slate-800">
            <button type="button" disabled={stepIndex === 0} onClick={() => goTo(stepIndex - 1)} className="flex items-center gap-2 rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold disabled:opacity-40 dark:border-slate-800"><ArrowLeft size={16}/>Back</button>
            {stepIndex < steps.length - 1 && <button type="button" onClick={() => goTo(stepIndex + 1)} className="flex items-center gap-2 rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white"><span>Save and Continue</span><ArrowRight size={16}/></button>}
          </div>
        </div>
      </section>
      <aside className={`${showMobilePreview ? 'flex' : 'hidden'} ${showPreview ? 'lg:flex' : 'lg:hidden'} min-h-0 min-w-0 flex-1 flex-col border-t border-slate-200 bg-[#e8e6e3] dark:border-slate-800 dark:bg-[#121316] lg:min-w-[500px] lg:border-l lg:border-t-0`}>
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-[#F7F5F2] px-4 py-3 dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center gap-2"><span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Live Special Power of Attorney Preview</span><span className="rounded-full bg-[#dbeaff] px-2.5 py-0.5 text-[11px] font-medium text-[#1e40af] dark:bg-blue-950 dark:text-blue-300">Auto-scroll Sync</span></div><span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-600 dark:bg-emerald-400"/>Real-time</span></div>
        <div className="flex min-h-0 flex-1 justify-center overflow-y-auto p-3 sm:p-6"><div className="flex min-h-full w-full max-w-[850px] flex-col overflow-hidden rounded-sm border border-slate-200/80 bg-white shadow-[0_10px_15px_-3px_rgba(0,0,0,0.1),0_4px_6px_-4px_rgba(0,0,0,0.1)] dark:border-slate-800 dark:bg-slate-900"><iframe ref={iframeRef} onLoad={handlePreviewLoad} srcDoc={html} title="Live Special Power of Attorney Preview" sandbox="allow-scripts" className="h-full min-h-0 w-full flex-1 border-0 bg-white dark:bg-slate-900" /></div></div>
      </aside>
    </div>
    <CreateClientModal isOpen={createClientOpen && !selectedTaskId} onClose={() => setCreateClientOpen(false)} onCreated={(client, matter) => { setClientId(client.id); setMatterId(matter.id); }}/>
  </StaffPartyAutofillProvider>
    </div>;
};
