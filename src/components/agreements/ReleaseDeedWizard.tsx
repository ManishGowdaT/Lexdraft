import { agreementBlurValidation } from '../../utils/agreementBlurValidation';
import { agreementInputErrors } from '../../utils/agreementInputErrors';
import { useClientSubmissionPrefill } from '../../hooks/useClientSubmissionPrefill';
import { useStaffPartyAutofill } from '../document-autofill/PartnerPartyAutofill';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Eye, FileText, Plus, Save, Send, Trash2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AssignedTaskClientMatterSummary } from './AssignedTaskClientMatterSummary';
import { CreateClientModal } from '../common/CreateClientModal';
import { canInviteClients } from '../../utils/permissions';
import {
  RELEASE_DEED_HONORIFIC_OPTIONS,
  RELEASE_DEED_RELATION_PREFIX_OPTIONS,
  RELEASE_DEED_WIZARD_TABS,
} from '../../config/agreements/releaseDeedConfig';
import { DocumentLanguage, LANGUAGE_LABELS } from '../../../shared/localization/types';
import { hasApprovedReleaseDeedKannadaContent, RELEASE_DEED_STATIC_CONTENT_VERSION } from '../../../shared/localization/releaseDeed';
import { useTranslatedDocumentValues } from '../../hooks/useTranslatedDocumentValues';
import {
  DEFAULT_RELEASE_DEED_WIZARD_STATE,
  DEFAULT_RELEASE_DEED_WITNESSES,
  DEFAULT_RELEASEE,
  DEFAULT_RELEASOR,
  type ReleasorMember,
  type ReleaseDeedWitness,
  type ReleaseeMember,
  type ReleaseDeedTabId,
  type ReleaseDeedWizardState,
} from '../../types/releaseDeedWizardTypes';
import type { WizardQuestion } from '../../types/houseWizardTypes';
import { compileReleaseDeed, getReleaseDeedClauseOrder } from '../../utils/ReleaseDeedCompiler';
import { reducePreviewClauseLayout } from '../../utils/previewClauseState';

const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100';
const createClauseId = (): string => `release-deed-clause-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
const RELEASEE_IDENTITY_PAIRS: Record<string, string> = {
  releaseeSalutation: 'releaseeName',
  releaseeRelationPrefix: 'releaseeRelativeName',
};

type PreviewScrollRequest = {
  fieldKey?: string;
  targetId?: string;
  targetText?: string;
  smooth?: boolean;
  flash?: boolean;
};

const releaseDeedFieldTarget = (fieldKey: string): PreviewScrollRequest => {
  if (fieldKey.startsWith('releasors.')) return { fieldKey, targetId: 'section-releasors' };
  if (fieldKey === 'executionDate' || fieldKey === 'executionCity') return { fieldKey, targetId: 'section-parties' };
  if (fieldKey.startsWith('releasees.') || fieldKey.startsWith('releasee')) return { fieldKey, targetId: 'section-releasee' };
  if (['siteNumber', 'stageBlock', 'layoutExtension', 'scheduleCity', 'propertyDescription', 'eastWestMeasure', 'northSouthMeasure', 'totalBuiltUpArea', 'boundaryEast', 'boundaryWest', 'boundaryNorth', 'boundarySouth'].includes(fieldKey)) {
    return { fieldKey, targetId: 'section-schedule' };
  }
  if (fieldKey.startsWith('witnesses.')) return { fieldKey, targetId: 'section-signing' };
  if (['includeStampPaper', 'requiresEsign', 'esignMethod'].includes(fieldKey)) return { fieldKey, targetId: 'section-signing' };
  return { fieldKey, targetId: 'section-consideration', targetText: 'WHEREAS' };
};

const firstPreviewTargetForTab = (tab: ReleaseDeedTabId, state: ReleaseDeedWizardState): PreviewScrollRequest => {
  if (tab === 'parties') {
    return state.releasors.length > 0
      ? releaseDeedFieldTarget('releasors.0.name')
      : releaseDeedFieldTarget('executionDate');
  }
  if (tab === 'titleHistory') {
    if (state.hasPriorOwnershipChain) return releaseDeedFieldTarget('acquisitionType');
    if (state.hasOriginalOwnerDeceased) return releaseDeedFieldTarget('deceasedOwnerName');
    return { targetId: 'section-consideration', targetText: 'WHEREAS', smooth: true, flash: false };
  }
  if (tab === 'consideration') {
    if (state.hasLitigation) return releaseDeedFieldTarget('priorInstrumentChallenged');
    if (state.hasPropertyExchange) return releaseDeedFieldTarget('exchangePropertyDescription');
    if (state.hasMonetaryConsideration) return releaseDeedFieldTarget('monetaryAmount');
    return { targetId: 'section-consideration', targetText: 'WHEREAS', smooth: true, flash: false };
  }
  if (tab === 'scheduleProperty') return releaseDeedFieldTarget('propertyDescription');
  return { targetId: 'section-signing', targetText: 'WITNESS', smooth: true, flash: false };
};

const releaseDeedTranslationValues = (
  state: ReleaseDeedWizardState,
): Record<string, string | number | boolean | undefined | null> => {
  const { releasors, releasees = [], witnesses = [], clauseLayout: _clauseLayout, ...scalarState } = state;
  const values: Record<string, string | number | boolean | undefined | null> = { ...scalarState };
  releasors.forEach((member, index) => {
    Object.entries(member).forEach(([key, value]) => {
      values[`releasors__${index}__${key}`] = value;
    });
  });
  releasees.forEach((member, index) => {
    Object.entries(member).forEach(([key, value]) => {
      if (key !== 'id') values[`releasees__${index}__${key}`] = value;
    });
  });
  witnesses.forEach((witness, index) => {
    values[`witnesses__${index}__name`] = witness.name;
  });
  return values;
};

const legacyReleasee = (state: ReleaseDeedWizardState): ReleaseeMember => ({
  ...DEFAULT_RELEASEE,
  salutation: state.releaseeSalutation,
  name: state.releaseeName,
  relationPrefix: state.releaseeRelationPrefix,
  relativeName: state.releaseeRelativeName,
  age: state.releaseeAge,
  address: state.releaseeAddress,
});

const ReleaseeRepeater: React.FC<{
  values: ReleaseeMember[];
  errors: Record<string, string>;
  onChange: (values: ReleaseeMember[]) => void;
  onFocusField: (field: string) => void;
  renderPartyAction: (scopeId: string, instanceId: string, label: string) => React.ReactNode;
}> = ({ values, errors, onChange, onFocusField, renderPartyAction }) => {
  const update = (index: number, updates: Partial<ReleaseeMember>) => onChange(values.map((row, rowIndex) => rowIndex === index ? { ...row, ...updates } : row));
  return <div className="space-y-4 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
    {values.map((row, index) => <div key={row.id} className="space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-900/70">
      <div className="flex items-center justify-between gap-2"><span className="text-xs font-bold uppercase tracking-wide text-slate-500">Releasee {index + 1}</span><div className="flex items-center gap-2">{renderPartyAction('releasees', row.id, `Releasee ${index + 1}`)}{values.length > 1 && <button type="button" aria-label={`Remove releasee ${index + 1}`} onClick={() => onChange(values.filter((_, rowIndex) => rowIndex !== index))} className="text-slate-400 hover:text-rose-500"><Trash2 size={16} /></button>}</div></div>
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
        <label className="min-w-0 text-xs font-semibold">Salutation<select aria-label={`Releasee ${index + 1} salutation`} value={row.salutation} onFocus={() => onFocusField(`releasees.${index}.salutation`)} onChange={event => update(index, { salutation: event.target.value })} className={`${inputClass} mt-1`}><option value="">Select...</option>{RELEASE_DEED_HONORIFIC_OPTIONS.map(option => <option key={option} value={option}>{option}</option>)}</select></label>
        <label className="min-w-0 text-xs font-semibold">Full name *<input data-input-path={`releasees.${index}.name`} value={row.name} onFocus={() => onFocusField(`releasees.${index}.name`)} onChange={event => update(index, { name: event.target.value })} className={`${inputClass} mt-1 ${errors[`releasees.${index}.name`] ? 'border-rose-500' : ''}`} aria-invalid={Boolean(errors[`releasees.${index}.name`])} /></label>
      </div>
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
        <label className="min-w-0 text-xs font-semibold">Relation type *<select aria-label={`Releasee ${index + 1} relation type`} value={row.relationPrefix} onFocus={() => onFocusField(`releasees.${index}.relationPrefix`)} onChange={event => update(index, { relationPrefix: event.target.value })} className={`${inputClass} mt-1 ${errors[`releasees.${index}.relationPrefix`] ? 'border-rose-500' : ''}`}><option value="">Select...</option>{RELEASE_DEED_RELATION_PREFIX_OPTIONS.map(option => <option key={option} value={option}>{option}</option>)}</select></label>
        <label className="min-w-0 text-xs font-semibold">Relative's name *<input data-input-path={`releasees.${index}.relativeName`} value={row.relativeName} onFocus={() => onFocusField(`releasees.${index}.relativeName`)} onChange={event => update(index, { relativeName: event.target.value })} className={`${inputClass} mt-1 ${errors[`releasees.${index}.relativeName`] ? 'border-rose-500' : ''}`} aria-invalid={Boolean(errors[`releasees.${index}.relativeName`])} /></label>
      </div>
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(6rem,0.65fr)_minmax(0,1.35fr)]"><label className="min-w-0 text-xs font-semibold">Age *<input data-input-path={`releasees.${index}.age`} value={row.age} onFocus={() => onFocusField(`releasees.${index}.age`)} onChange={event => update(index, { age: event.target.value })} className={`${inputClass} mt-1 ${errors[`releasees.${index}.age`] ? 'border-rose-500' : ''}`} aria-invalid={Boolean(errors[`releasees.${index}.age`])} /></label><label className="min-w-0 text-xs font-semibold">Full address *<textarea value={row.address} onFocus={() => onFocusField(`releasees.${index}.address`)} onChange={event => update(index, { address: event.target.value })} rows={3} className={`${inputClass} mt-1 resize-none ${errors[`releasees.${index}.address`] ? 'border-rose-500' : ''}`} aria-invalid={Boolean(errors[`releasees.${index}.address`])} /></label></div>
      {(['name', 'relationPrefix', 'relativeName', 'age', 'address'] as const).map(field => errors[`releasees.${index}.${field}`] && <p key={field} className="text-xs text-rose-600">{errors[`releasees.${index}.${field}`]}</p>)}
    </div>)}
    <button type="button" onClick={() => onChange([...values, { ...DEFAULT_RELEASEE, id: `releasee-${globalThis.crypto?.randomUUID?.() ?? Date.now()}` }])} className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400"><Plus size={15} /> Add releasee</button>
  </div>;
};

const relationshipSummary = (members: ReleasorMember[]): string => {
  const values = members.map(member => member.relationshipToReleasee.trim()).filter(Boolean);
  if (values.length < 2) return values[0] || '';
  if (values.length === 2) return `${values[0]} and ${values[1]}`;
  return `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`;
};

const useAutoGrow = (value: string) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    ref.current.style.height = 'auto';
    ref.current.style.height = `${Math.max(ref.current.scrollHeight, 96)}px`;
  }, [value]);
  return ref;
};

const ReleasorRepeater: React.FC<{
  values: ReleasorMember[];
  onChange: (values: ReleasorMember[]) => void;
  onFocusField: (field: string) => void;
  renderPartyAction: (scopeId: string, instanceId: string, label: string) => React.ReactNode;
}> = ({ values, onChange, onFocusField, renderPartyAction }) => {
  const update = (index: number, updates: Partial<ReleasorMember>) => onChange(values.map((row, rowIndex) => rowIndex === index ? { ...row, ...updates } : row));
  return (
    <div className="space-y-4 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      {values.map((row, index) => (
        <div key={row.id} className="space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-900/70">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Releasor {index + 1}</span>
            <div className="flex items-center gap-2">{renderPartyAction('releasors', row.id, `Releasor ${index + 1}`)}{values.length > 1 && <button type="button" aria-label={`Remove releasor ${index + 1}`} onClick={() => onChange(values.filter((_, rowIndex) => rowIndex !== index))} className="text-slate-400 hover:text-rose-500"><Trash2 size={16} /></button>}</div>
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
              <label className="min-w-0 text-xs font-semibold">Salutation<select aria-label={`Releasor ${index + 1} salutation`} value={row.salutation} onFocus={() => onFocusField(`releasors.${index}.salutation`)} onChange={e => update(index, { salutation: e.target.value })} className={`${inputClass} mt-1`}><option value="">Select...</option>{RELEASE_DEED_HONORIFIC_OPTIONS.map(option => <option key={option} value={option}>{option}</option>)}</select></label>
              <label className="min-w-0 text-xs font-semibold">Full name<input value={row.name} onFocus={() => onFocusField(`releasors.${index}.name`)} onChange={e => update(index, { name: e.target.value })} className={`${inputClass} mt-1`} /></label>
            </div>
            <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
              <label className="min-w-0 text-xs font-semibold">Relation type<select aria-label={`Releasor ${index + 1} relation type`} value={row.relationPrefix} onFocus={() => onFocusField(`releasors.${index}.relationPrefix`)} onChange={e => update(index, { relationPrefix: e.target.value })} className={`${inputClass} mt-1`}><option value="">Select...</option>{RELEASE_DEED_RELATION_PREFIX_OPTIONS.map(option => <option key={option} value={option}>{option}</option>)}</select></label>
              <label className="min-w-0 text-xs font-semibold">Relative name<input value={row.relativeName} onFocus={() => onFocusField(`releasors.${index}.relativeName`)} onChange={e => update(index, { relativeName: e.target.value })} className={`${inputClass} mt-1`} /></label>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(6rem,0.55fr)_minmax(0,1.45fr)]">
            <label className="min-w-0 text-xs font-semibold">Age<input value={row.age} onFocus={() => onFocusField(`releasors.${index}.age`)} onChange={e => update(index, { age: e.target.value })} className={`${inputClass} mt-1`} /></label>
            <label className="text-xs font-semibold">Secondary relation <span className="font-normal text-slate-400">(optional)</span><input value={row.secondaryRelation} onFocus={() => onFocusField(`releasors.${index}.secondaryRelation`)} onChange={e => update(index, { secondaryRelation: e.target.value })} className={`${inputClass} mt-1`} /></label>
          </div>
          <label className="block text-xs font-semibold">Full address<textarea value={row.address} onFocus={() => onFocusField(`releasors.${index}.address`)} onChange={e => update(index, { address: e.target.value })} rows={3} className={`${inputClass} mt-1 resize-none`} /></label>
          <label className="block text-xs font-semibold">Relationship to releasee <span className="font-normal text-slate-400">(optional)</span><input value={row.relationshipToReleasee} onFocus={() => onFocusField(`releasors.${index}.relationshipToReleasee`)} onChange={e => update(index, { relationshipToReleasee: e.target.value })} className={`${inputClass} mt-1`} placeholder="e.g. mother, brother, sister" /></label>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...values, { ...DEFAULT_RELEASOR, id: `releasor-${Date.now()}` }])} className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400"><Plus size={15} /> Add releasor</button>
    </div>
  );
};

const WitnessRepeater: React.FC<{
  values: ReleaseDeedWitness[];
  onChange: (values: ReleaseDeedWitness[]) => void;
  onFocusField: (field: string) => void;
  renderPartyAction: (scopeId: string, instanceId: string, label: string) => React.ReactNode;
}> = ({ values, onChange, onFocusField, renderPartyAction }) => {
  const update = (index: number, name: string) => onChange(values.map((row, rowIndex) => rowIndex === index ? { ...row, name } : row));
  const addWitness = () => {
    const nextIndex = values.length;
    onChange([...values, { id: `witness-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${nextIndex}`}`, name: '' }]);
  };

  return <div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
    <p className="text-xs text-slate-500">Witnesses are optional. Add as many witnesses as required for this deed.</p>
    {values.map((witness, index) => <div key={witness.id} className="flex items-end gap-2">
      <label className="min-w-0 flex-1 text-xs font-semibold">Witness {index + 1} name<input aria-label={`Witness ${index + 1} name`} value={witness.name} onFocus={() => onFocusField(`witnesses.${index}.name`)} onChange={event => update(index, event.target.value)} className={`${inputClass} mt-1`} /></label>
      {renderPartyAction('witnesses', witness.id, `Witness ${index + 1}`)}
      <button type="button" aria-label={`Remove witness ${index + 1}`} onClick={() => onChange(values.filter((_, rowIndex) => rowIndex !== index))} className="mb-0.5 rounded-lg border border-slate-200 p-2 text-slate-500 hover:text-rose-600"><Trash2 size={16} /></button>
    </div>)}
    <button type="button" onClick={addWitness} className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400"><Plus size={15} /> Add witness</button>
  </div>;
};

const Field: React.FC<{
  question: WizardQuestion<ReleaseDeedWizardState>;
  state: ReleaseDeedWizardState;
  error?: string;
  onUpdate: (updates: Partial<ReleaseDeedWizardState>) => void;
  onFocusField: (field: string) => void;
  renderPartyAction: (scopeId: string, instanceId: string, label: string) => React.ReactNode;
}> = ({ question, state, error, onUpdate, onFocusField, renderPartyAction }) => {
  const key = question.id as keyof ReleaseDeedWizardState;
  const rawValue = state[key];
  const value = typeof rawValue === 'string' ? rawValue : '';
  const textareaRef = useAutoGrow(value);
  if (question.id === 'releasors') return <ReleasorRepeater values={state.releasors} onChange={releasors => onUpdate({ releasors })} onFocusField={onFocusField} renderPartyAction={renderPartyAction} />;
  if (question.type === 'checkbox') {
    const checked = rawValue === true;
    return <button type="button" role="switch" aria-checked={checked} onFocus={() => onFocusField(String(question.id))} onClick={() => onUpdate({ [key]: !checked } as Partial<ReleaseDeedWizardState>)} className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold ${checked ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-500'}`}><span className={`h-4 w-4 rounded border ${checked ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300'}`} />{checked ? 'Included in document' : 'Excluded from document'}</button>;
  }
  if (question.type === 'select') return <select id={`release-deed-${String(question.id)}`} value={value} onFocus={() => onFocusField(String(question.id))} onChange={e => onUpdate({ [key]: e.target.value } as Partial<ReleaseDeedWizardState>)} className={`${inputClass} ${error ? 'border-rose-500' : ''}`}><option value="">Select...</option>{question.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>;
  if (question.type === 'yesno') return <select value={value} onFocus={() => onFocusField(String(question.id))} onChange={e => onUpdate({ [key]: e.target.value } as Partial<ReleaseDeedWizardState>)} className={`${inputClass} ${error ? 'border-rose-500' : ''}`}><option value="no">No</option><option value="yes">Yes</option></select>;
  if (question.type === 'textarea') return <textarea ref={textareaRef} value={value} onFocus={() => onFocusField(String(question.id))} onChange={e => onUpdate({ [key]: e.target.value } as Partial<ReleaseDeedWizardState>)} placeholder={question.placeholder} rows={3} className={`${inputClass} resize-none overflow-hidden ${error ? 'border-rose-500' : ''}`} aria-invalid={Boolean(error)} />;
  if (question.type === 'date') return <input type="date" value={value} onFocus={() => onFocusField(String(question.id))} onChange={e => onUpdate({ [key]: e.target.value } as Partial<ReleaseDeedWizardState>)} className={`${inputClass} ${error ? 'border-rose-500' : ''}`} aria-invalid={Boolean(error)} />;
  return <input id={`release-deed-${String(question.id)}`} type="text" value={value} onFocus={() => onFocusField(String(question.id))} onChange={e => onUpdate({ [key]: e.target.value } as Partial<ReleaseDeedWizardState>)} placeholder={question.placeholder} className={`${inputClass} ${error ? 'border-rose-500' : ''}`} aria-invalid={Boolean(error)} />;
};

export const ReleaseDeedWizard: React.FC = () => {
  const {
    clients, matters, tasks, selectedTaskId, currentUser, theme, setActiveTab,
    setSelectedDocumentId, setSelectedTaskId, generateDocument: generateBaseDocument,
    submitDocumentForReview, showToast,
  } = useApp();
  const [state, setState] = useState<ReleaseDeedWizardState>({ ...DEFAULT_RELEASE_DEED_WIZARD_STATE, releasors: [{ ...DEFAULT_RELEASOR }], clauseLayout: { order: [], inserted: [], deleted: [] } });
  const stateRef = useRef(state);
  const clientPrefill = useClientSubmissionPrefill({ state, getState: () => stateRef.current, onApply: next => { const updates = Object.fromEntries(Object.entries(next).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify((stateRef.current as unknown as Record<string, unknown>)[key]))); updateState(updates); }, templateId: "tpl_release_deed", taskId: selectedTaskId, generateBaseDocument });
  const generateDocument = clientPrefill.generateDocument;

  const pendingClauseFocusRef = useRef<string | null>(null);
  const [currentTabIndex, setCurrentTabIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const staffAutofill = useStaffPartyAutofill({ agreement: 'release', templateId: 'tpl_release_deed',
    state: { ...state, releasees: state.releasees?.length ? state.releasees : [legacyReleasee(state)], witnesses: state.witnesses ?? DEFAULT_RELEASE_DEED_WITNESSES },
    getState: () => ({ ...stateRef.current, releasees: stateRef.current.releasees?.length ? stateRef.current.releasees : [legacyReleasee(stateRef.current)], witnesses: stateRef.current.witnesses ?? DEFAULT_RELEASE_DEED_WITNESSES }),
    onApply: next => { stateRef.current = next; setState(next); setErrors({}); } });
  const [showPreview, setShowPreview] = useState(true);
  const [language, setLanguage] = useState<DocumentLanguage>(DocumentLanguage.EN);
  const [selectedClientId, setSelectedClientId] = useState(clients[0]?.id || '');
  const [selectedMatterId, setSelectedMatterId] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const lastFocusedFieldRef = useRef<string | null>(null);
  const lastScrollRequestRef = useRef<PreviewScrollRequest | null>(null);
  const formScrollRef = useRef<HTMLDivElement>(null);
  const previousFormTabIndexRef = useRef(currentTabIndex);
  const autoRelationshipRef = useRef('');
  const currentTab = RELEASE_DEED_WIZARD_TABS[currentTabIndex];
  const assignedTask = selectedTaskId ? tasks.find(task => task.id === selectedTaskId) : undefined;
  const availableMatters = useMemo(() => matters.filter(matter => matter.clientId === selectedClientId && matter.status === 'active'), [matters, selectedClientId]);
  const translationValues = useMemo(() => releaseDeedTranslationValues(state), [state]);
  const kannadaStaticTextReady = hasApprovedReleaseDeedKannadaContent(RELEASE_DEED_STATIC_CONTENT_VERSION);
  const {
    translatedValues,
    translationStatus,
    snapshot,
    isBlockingGeneration,
    statusMessage,
    retranslate,
  } = useTranslatedDocumentValues({
    templateId: 'tpl_release_deed',
    templateVersion: RELEASE_DEED_STATIC_CONTENT_VERSION,
    language,
    fieldValues: translationValues,
    enabled: language === DocumentLanguage.KN && kannadaStaticTextReady,
  });
  const compiledHtml = useMemo(
    () => compileReleaseDeed({ ...state, clauseLayout: stateRef.current.clauseLayout ?? state.clauseLayout }, {
      language,
      translatedValues,
      staticContentVersion: RELEASE_DEED_STATIC_CONTENT_VERSION,
      interactive: true,
    }),
    [language, state, stateRef.current.clauseLayout, translatedValues],
  );
  stateRef.current = state.clauseLayout === stateRef.current.clauseLayout
    ? state
    : { ...state, clauseLayout: stateRef.current.clauseLayout ?? state.clauseLayout };
  const isKannadaGenerationBlocked = language === DocumentLanguage.KN && (
    !kannadaStaticTextReady ||
    isBlockingGeneration ||
    translationStatus !== 'ready' ||
    !snapshot ||
    snapshot.status !== 'complete'
  );

  useEffect(() => {
    if (assignedTask) {
      setSelectedClientId(assignedTask.clientId);
      setSelectedMatterId(assignedTask.matterId);
    } else if (!selectedTaskId && !selectedClientId && clients[0]?.id) setSelectedClientId(clients[0].id);
  }, [assignedTask?.id, assignedTask?.clientId, assignedTask?.matterId, selectedTaskId, clients, selectedClientId]);
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const action = event.data?.type === 'preview-clause-action' ? event.data.action : event.data?.type === 'preview-clause-edit' ? 'edit' : null;
      const clauseId = event.data?.clauseId;
      if (!['insert', 'delete', 'edit'].includes(action) || typeof clauseId !== 'string') return;
      const current = stateRef.current;
      const order = getReleaseDeedClauseOrder(current.clauseLayout);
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
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const updateState = useCallback((updates: Partial<ReleaseDeedWizardState>) => {
    const previous = stateRef.current;
    const next = { ...previous, ...updates };
    if (updates.releasees) {
      const first = updates.releasees[0] ?? { ...DEFAULT_RELEASEE, name: '', address: '' };
      next.releaseeSalutation = first.salutation;
      next.releaseeName = first.name;
      next.releaseeRelationPrefix = first.relationPrefix;
      next.releaseeRelativeName = first.relativeName;
      next.releaseeAge = first.age;
      next.releaseeAddress = first.address;
    }
    if (updates.releasors) {
        const generated = relationshipSummary(updates.releasors);
        if (!previous.familyRelationshipNote || previous.familyRelationshipNote === autoRelationshipRef.current) next.familyRelationshipNote = generated;
        autoRelationshipRef.current = generated;
    }
    stateRef.current = next;
    setState(next);
    setErrors(previous => { const next = { ...previous }; Object.keys(updates).forEach(key => delete next[key]); return next; });
  }, []);

  const flushClauseEdits = () => {
    if (stateRef.current !== state) setState(stateRef.current);
  };

  const postPreviewScrollRequest = useCallback((request: PreviewScrollRequest) => {
    const nextRequest = { ...request, smooth: request.smooth !== false, flash: request.flash !== false };
    lastScrollRequestRef.current = nextRequest;
    iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', ...nextRequest }, '*');
  }, []);

  const scrollToFieldInPreview = useCallback((field: string) => {
    lastFocusedFieldRef.current = field;
    postPreviewScrollRequest({ ...releaseDeedFieldTarget(field), smooth: true, flash: true });
  }, [postPreviewScrollRequest]);

  const handlePreviewLoad = () => {
    const pendingClauseId = pendingClauseFocusRef.current;
    if (pendingClauseId) {
      iframeRef.current?.contentWindow?.postMessage({ type: 'preview-clause-focus', clauseId: pendingClauseId }, '*');
      pendingClauseFocusRef.current = null;
      return;
    }
    const request = lastScrollRequestRef.current || (lastFocusedFieldRef.current
      ? { ...releaseDeedFieldTarget(lastFocusedFieldRef.current), smooth: false, flash: false }
      : null);
    if (request) {
      iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', ...request, smooth: false, flash: false }, '*');
    }
  };

  useEffect(() => {
    const request = firstPreviewTargetForTab(currentTab.id, state);
    const timer = window.setTimeout(() => postPreviewScrollRequest(request), 50);
    return () => window.clearTimeout(timer);
  // The tab transition is the trigger; state/currentTab are intentionally read
  // from the render that owns that transition, not every field keystroke.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTabIndex, postPreviewScrollRequest]);

  useEffect(() => {
    if (previousFormTabIndexRef.current === currentTabIndex) return;
    previousFormTabIndexRef.current = currentTabIndex;
    const invalidQuestion = currentTab.groups.flatMap(group => group.questions).find(question => errors[String(question.id)]);
    const timer = window.setTimeout(() => {
      const container = formScrollRef.current;
      const target = invalidQuestion
        ? Array.from(container?.querySelectorAll<HTMLElement>('[data-question-id]') || [])
            .find(element => element.dataset.questionId === String(invalidQuestion.id))
        : null;
      if (container && target) {
        const containerRect = container.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        container.scrollTo({ top: container.scrollTop + targetRect.top - containerRect.top - 24, behavior: 'smooth' });
      } else {
        container?.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [currentTabIndex, currentTab, errors]);

  const scrollFormToQuestion = (questionId: string) => {
    window.setTimeout(() => {
      const container = formScrollRef.current;
      const target = Array.from(container?.querySelectorAll<HTMLElement>('[data-question-id]') || [])
        .find(element => element.dataset.questionId === questionId);
      if (!container || !target) return;
      const containerRect = container.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      container.scrollTo({ top: container.scrollTop + targetRect.top - containerRect.top - 24, behavior: 'smooth' });
    }, 0);
  };

  const collectValidationErrors = (tabIndexes: typeof RELEASE_DEED_WIZARD_TABS): Record<string, string> => {
    const result: Record<string, string> = {};
    tabIndexes.forEach(tab => tab.groups.flatMap(group => group.questions).forEach(question => {
      if (question.showIf && !question.showIf(state)) return;
      if (question.id.startsWith('releasee')) return;
      const value = state[question.id as keyof ReleaseDeedWizardState];
      const empty = question.id === 'releasors' ? state.releasors.length === 0 || state.releasors.some(row => !row.name.trim()) : value === undefined || value === null || String(value).trim() === '';
      if (question.required && empty) result[String(question.id)] = `${question.label} is required.`;
    }));
    const releasees = state.releasees?.length ? state.releasees : [legacyReleasee(state)];
    releasees.forEach((releasee, index) => {
      (['name', 'relationPrefix', 'relativeName', 'age', 'address'] as const).forEach(field => {
        if (!releasee[field].trim()) result[`releasees.${index}.${field}`] = `${field === 'relativeName' ? "Releasee's relative name" : field === 'relationPrefix' ? 'Relation type' : field === 'address' ? 'Full address' : field === 'age' ? 'Age' : 'Full name'} is required.`;
      });
    });
    Object.assign(result, agreementInputErrors('release', state, tabIndexes.map(tab => tab.label)));
    return result;
  };

  const validateCurrentTab = () => { const next = collectValidationErrors([currentTab]); setErrors(next); return next; };
  const navigateToTab = (targetIndex: number) => {
    flushClauseEdits();
    if (targetIndex <= currentTabIndex) return setCurrentTabIndex(targetIndex);
    const next = collectValidationErrors(RELEASE_DEED_WIZARD_TABS.slice(0, targetIndex));
    if (Object.keys(next).length) {
      setErrors(next);
      const firstInvalidTab = RELEASE_DEED_WIZARD_TABS.findIndex(tab => tab.groups.some(group => group.questions.some(question => next[String(question.id)])));
      if (firstInvalidTab >= 0) {
        setCurrentTabIndex(firstInvalidTab);
        if (firstInvalidTab === currentTabIndex) {
          const firstInvalid = RELEASE_DEED_WIZARD_TABS[firstInvalidTab].groups.flatMap(group => group.questions).find(question => next[String(question.id)]);
          if (firstInvalid) scrollFormToQuestion(String(firstInvalid.id));
        }
      }
      return;
    }
    setCurrentTabIndex(targetIndex);
  };
  const goNext = () => {
    flushClauseEdits();
    const validationErrors = validateCurrentTab();
    if (Object.keys(validationErrors).length) {
      const firstInvalid = currentTab.groups.flatMap(group => group.questions).find(question => validationErrors[String(question.id)]);
      if (firstInvalid) scrollFormToQuestion(String(firstInvalid.id));
      return;
    }
    setCurrentTabIndex(index => Math.min(index + 1, RELEASE_DEED_WIZARD_TABS.length - 1));
  };

  const handleSaveToVault = async (submit = false) => {
    const task = selectedTaskId ? tasks.find(candidate => candidate.id === selectedTaskId) : undefined;
    if (selectedTaskId && !task) return showToast('The assigned task is still loading. Refresh the task list before saving.', 'error');
    if (isKannadaGenerationBlocked) {
      showToast('Kannada Release Deed generation is unavailable until approved static legal text and a complete translation snapshot are ready.', 'error');
      return;
    }
    const validationErrors = collectValidationErrors(RELEASE_DEED_WIZARD_TABS);
    if (Object.keys(validationErrors).length) {
      setErrors(validationErrors);
      const firstInvalidTab = RELEASE_DEED_WIZARD_TABS.findIndex(tab => tab.groups.some(group => group.questions.some(question => validationErrors[String(question.id)])));
      if (firstInvalidTab >= 0) {
        setCurrentTabIndex(firstInvalidTab);
        if (firstInvalidTab === currentTabIndex) {
          const firstInvalid = RELEASE_DEED_WIZARD_TABS[firstInvalidTab].groups.flatMap(group => group.questions).find(question => validationErrors[String(question.id)]);
          if (firstInvalid) scrollFormToQuestion(String(firstInvalid.id));
        }
      }
      showToast('Please complete all required fields before saving.', 'error');
      return;
    }
    if (!selectedClientId) return showToast('Please select a client before saving.', 'error');
    const matterId = task?.matterId || selectedMatterId || availableMatters[0]?.id;
    if (!matterId) return showToast('Please select a matter before saving.', 'error');
    if (task && selectedClientId !== task.clientId) return showToast('This Release Deed must use the client assigned to its task.', 'error');
    setIsSubmitting(true);
    try {
      const saveState = stateRef.current;
      const exportHtml = compileReleaseDeed(saveState, { language, translatedValues, staticContentVersion: RELEASE_DEED_STATIC_CONTENT_VERSION });
      const variables = Object.fromEntries(Object.entries({ ...saveState, ...releaseDeedTranslationValues(saveState), __content__: exportHtml }).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]));
      const document = await generateDocument('tpl_release_deed', task?.clientId || selectedClientId, matterId, variables, task?.priority || 'high', task?.dueDate, selectedTaskId || undefined, RELEASE_DEED_STATIC_CONTENT_VERSION, language, language === DocumentLanguage.KN ? snapshot : undefined);
      if (!document) return;
      if (submit) await submitDocumentForReview(document.id);
      setSelectedDocumentId(document.id);
      setSelectedTaskId(null);
      setActiveTab('document_editor');
      showToast(submit ? 'Release Deed saved and submitted for Partner review!' : 'Release Deed saved to Document Vault!', 'success');
    } catch (error: any) {
      showToast(error?.message || 'Failed to save Release Deed. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div onBlurCapture={agreementBlurValidation('release', state, setErrors)} className={`flex h-full max-h-full flex-col overflow-hidden ${theme === 'dark' ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      {clientPrefill.control}
      {staffAutofill.status && <div role="status" className="mx-4 my-2 rounded-lg border border-sky-100 bg-sky-50/70 px-3 py-2 text-xs text-slate-600 sm:mx-6 dark:border-sky-900/60 dark:bg-sky-950/20 dark:text-slate-300">{staffAutofill.status}</div>}
      <div className="shrink-0 border-b border-slate-200 bg-[#F7F5F2] dark:border-slate-800 dark:bg-slate-950">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-3 dark:border-slate-800"><div className="flex items-center gap-2"><FileText size={16} className="text-blue-600" /><span className="text-xs font-bold uppercase tracking-widest text-blue-700">Release Deed</span></div><div className="flex items-center gap-3"><label className="flex items-center gap-2 text-xs font-semibold text-slate-600">Language<select value={language} onChange={event => { flushClauseEdits(); setLanguage(event.target.value as DocumentLanguage); }} className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800"><option value={DocumentLanguage.EN}>{LANGUAGE_LABELS[DocumentLanguage.EN]}</option><option value={DocumentLanguage.KN}>{LANGUAGE_LABELS[DocumentLanguage.KN]}</option></select></label><button type="button" onClick={() => { flushClauseEdits(); setShowPreview(value => !value); }} className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium"><Eye size={13} />{showPreview ? 'Hide Preview' : 'Show Preview'}</button><button type="button" onClick={() => setActiveTab('document_generator')} className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium"><X size={13} /> Exit Wizard</button></div></div>
        <div className="flex items-stretch overflow-x-auto px-6">{RELEASE_DEED_WIZARD_TABS.map((tab, index) => <button type="button" key={tab.id} onClick={() => navigateToTab(index)} className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-5 py-3 text-sm font-semibold ${index === currentTabIndex ? 'border-blue-600 text-blue-700' : index < currentTabIndex ? 'border-transparent text-blue-600' : 'border-transparent text-slate-500'}`}>{index < currentTabIndex && <CheckCircle2 size={14} />}{tab.label}</button>)}</div>
        <div className="flex border-b border-slate-200 px-4 py-2 lg:hidden dark:border-slate-800"><button type="button" onClick={() => setShowPreview(false)} aria-pressed={!showPreview} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${!showPreview ? 'bg-blue-700 text-white' : 'text-slate-600 dark:text-slate-300'}`}>Form</button><button type="button" onClick={() => setShowPreview(true)} aria-pressed={showPreview} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${showPreview ? 'bg-blue-700 text-white' : 'text-slate-600 dark:text-slate-300'}`}>Preview</button></div>
        <div className="h-1 bg-slate-200"><div className="h-full bg-blue-600 transition-all" style={{ width: `${((currentTabIndex + 1) / RELEASE_DEED_WIZARD_TABS.length) * 100}%` }} /></div>
      </div>
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div ref={formScrollRef} className={`${showPreview ? 'w-[480px] lg:w-[540px] xl:w-[580px]' : 'mx-auto w-full max-w-3xl'} ${showPreview ? 'hidden lg:block' : 'block'} shrink-0 overflow-y-auto`}><div className="px-8 py-8">
          <div className="mb-6">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">Step {currentTabIndex + 1} of {RELEASE_DEED_WIZARD_TABS.length}</span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{Math.round(((currentTabIndex + 1) / RELEASE_DEED_WIZARD_TABS.length) * 100)}% Complete</span>
            </div>
            <div className="mb-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${RELEASE_DEED_WIZARD_TABS.length}, minmax(0, 1fr))` }} aria-hidden="true">
              {RELEASE_DEED_WIZARD_TABS.map((tab, index) => <div key={tab.id} className={`h-1.5 rounded-full transition-all duration-300 ${index < currentTabIndex ? 'bg-emerald-500 dark:bg-emerald-400' : index === currentTabIndex ? 'bg-blue-600 shadow-sm dark:bg-blue-400' : 'bg-slate-200 dark:bg-slate-800'}`} title={`${index + 1}. ${tab.label}`} />)}
            </div>
            <h2 className="text-xl font-bold">{currentTab.label}</h2>
            {language === DocumentLanguage.KN && <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">Kannada generation is blocked until approved static legal text is available.{statusMessage && <span className="mt-1 block">{statusMessage}</span>}<button type="button" onClick={() => { if (kannadaStaticTextReady) retranslate(); }} disabled={!kannadaStaticTextReady} className="mt-2 font-semibold underline disabled:cursor-not-allowed disabled:opacity-50">Retry translation</button></div>}
          </div>
          {(currentTab.id === 'parties' || currentTabIndex === 0) && <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950"><p className="mb-2 text-sm font-bold">Client + Matter</p>{selectedTaskId ? <AssignedTaskClientMatterSummary taskId={selectedTaskId} task={assignedTask} clients={clients} matters={matters} /> : <><select value={selectedClientId} onChange={e => { setSelectedClientId(e.target.value); setSelectedMatterId(''); }} className={`${inputClass} mb-2`}><option value="">Select client...</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select><select value={selectedMatterId || availableMatters[0]?.id || ''} onChange={e => setSelectedMatterId(e.target.value)} className={inputClass}><option value="">Select matter...</option>{availableMatters.map(matter => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}</select></>}</div>}
          {currentTab.groups.map(currentGroup => <div key={currentGroup.id} className="mb-8"><h3 className="mb-4 border-b border-slate-200 pb-2 text-base font-bold dark:border-slate-800">{currentGroup.title}</h3>{currentGroup.id === 'releasee' ? <ReleaseeRepeater values={state.releasees?.length ? state.releasees : [legacyReleasee(state)]} errors={errors} onChange={releasees => updateState({ releasees })} onFocusField={scrollToFieldInPreview} renderPartyAction={staffAutofill.renderAction} /> : currentGroup.questions.map(question => {
            if (question.showIf && !question.showIf(state)) return null;
            const questionKey = String(question.id);
            if (questionKey === 'releaseeName' || questionKey === 'releaseeRelativeName') return null;
            const pairedNameId = RELEASEE_IDENTITY_PAIRS[questionKey];
            const pairedQuestion = pairedNameId
              ? currentGroup.questions.find(candidate => String(candidate.id) === pairedNameId)
              : undefined;
            if (pairedQuestion) {
              const pairedKey = String(pairedQuestion.id);
              return <div key={`identity-pair-${questionKey}`} data-question-id={questionKey} className="mb-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
                {[question, pairedQuestion].map(pairedField => {
                  const pairedFieldKey = String(pairedField.id);
                  return <div key={pairedFieldKey} className="min-w-0">
                    <label htmlFor={`release-deed-${pairedFieldKey}`} className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">{pairedField.label}{pairedField.required && <span className="ml-1 text-rose-500">*</span>}</label>
                    <Field question={pairedField} state={state} error={errors[pairedFieldKey]} onUpdate={updateState} onFocusField={scrollToFieldInPreview} renderPartyAction={staffAutofill.renderAction} />
                    {errors[pairedFieldKey] && <p className="mt-1 text-xs text-rose-500">{errors[pairedFieldKey]}</p>}
                  </div>;
                })}
              </div>;
            }
            if (question.type === 'checkbox') return <div key={questionKey} data-question-id={questionKey} className="mb-5"><p className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">{question.label}</p><Field question={question} state={state} error={errors[questionKey]} onUpdate={updateState} onFocusField={scrollToFieldInPreview} renderPartyAction={staffAutofill.renderAction} /></div>;
            return <div key={questionKey} data-question-id={questionKey} className="mb-5"><label className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">{question.label}{question.required && <span className="ml-1 text-rose-500">*</span>}</label>{question.helpText && <p className="mb-2 text-xs text-slate-500">{question.helpText}</p>}<Field question={question} state={state} error={errors[questionKey]} onUpdate={updateState} onFocusField={scrollToFieldInPreview} renderPartyAction={staffAutofill.renderAction} />{errors[questionKey] && <p className="mt-1 text-xs text-rose-500">{errors[questionKey]}</p>}</div>;
          })}{currentGroup.id === 'witnesses' && <WitnessRepeater values={state.witnesses ?? DEFAULT_RELEASE_DEED_WITNESSES} onChange={witnesses => updateState({ witnesses })} onFocusField={scrollToFieldInPreview} renderPartyAction={staffAutofill.renderAction} />}</div>)}
          {currentTabIndex === RELEASE_DEED_WIZARD_TABS.length - 1 && <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/70 p-6 dark:border-blue-900/50 dark:bg-slate-900/80"><h3 className="mb-4 flex items-center gap-2 text-base font-bold"><FileText size={16} className="text-blue-600" /> Save to Document Vault</h3>{selectedTaskId ? <AssignedTaskClientMatterSummary taskId={selectedTaskId} task={assignedTask} clients={clients} matters={matters} className="mb-4" /> : <><label className="mb-4 block text-sm font-semibold">Client<select value={selectedClientId} onChange={event => { setSelectedClientId(event.target.value); setSelectedMatterId(''); }} className={`${inputClass} mt-1`}><option value="">Select client...</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label><div className="mb-4 flex justify-end"><button type="button" onClick={() => setIsCreateModalOpen(true)} disabled={!canInviteClients(currentUser)} className="text-xs font-bold text-blue-600 disabled:opacity-40">+ Create New Client</button></div><label className="block text-sm font-semibold">Matter<select value={selectedMatterId || availableMatters[0]?.id || ''} onChange={event => setSelectedMatterId(event.target.value)} className={`${inputClass} mt-1`}><option value="">Select matter...</option>{availableMatters.map(matter => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}</select></label></>}<div className="mt-5 flex flex-wrap gap-3"><button type="button" onClick={() => handleSaveToVault(false)} disabled={isSubmitting || isKannadaGenerationBlocked || Boolean(selectedTaskId && !assignedTask)} title={isKannadaGenerationBlocked ? 'Approved Kannada legal text and a complete translation snapshot are required.' : undefined} className="flex items-center gap-2 rounded-xl bg-slate-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Save size={14} /> Save Draft to Vault</button><button type="button" onClick={() => handleSaveToVault(true)} disabled={isSubmitting || isKannadaGenerationBlocked || Boolean(selectedTaskId && !assignedTask)} title={isKannadaGenerationBlocked ? 'Approved Kannada legal text and a complete translation snapshot are required.' : undefined} className="flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Send size={14} /> {isSubmitting ? 'Saving...' : 'Save & Submit for Partner Review'}</button></div></div>}
          <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-6 dark:border-slate-800"><button type="button" onClick={() => { flushClauseEdits(); setCurrentTabIndex(index => Math.max(0, index - 1)); }} disabled={currentTabIndex === 0} className="flex items-center gap-2 rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold disabled:opacity-40"><ChevronLeft size={16} /> Back</button>{currentTabIndex < RELEASE_DEED_WIZARD_TABS.length - 1 && <button type="button" onClick={goNext} className="flex items-center gap-2 rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white">Save and Continue <ChevronRight size={16} /></button>}</div>
        </div></div>
        {showPreview && <div className="flex min-w-[500px] flex-1 flex-col overflow-hidden border-l border-slate-200 dark:border-slate-800">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-[#F7F5F2] px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2"><span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Live Release Deed Preview</span><span className="rounded-full bg-[#dbeaff] px-2.5 py-0.5 text-[11px] font-medium text-[#1e40af] dark:bg-blue-950 dark:text-blue-300">Auto-scroll Sync</span></div>
            <span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-600 dark:bg-emerald-400" />Real-time</span>
          </div>
          <div className="flex flex-1 justify-center overflow-y-auto bg-[#e8e6e3] p-6 dark:bg-[#121316]">
            <div className="flex min-h-full w-full max-w-[850px] flex-col overflow-hidden rounded-sm border border-slate-200/80 bg-white shadow-[0_10px_15px_-3px_rgba(0,0,0,0.1),0_4px_6px_-4px_rgba(0,0,0,0.1)] dark:border-slate-800 dark:bg-slate-900">
              <iframe ref={iframeRef} srcDoc={compiledHtml} title="Live Release Deed Preview" className="h-full min-h-0 w-full flex-1 border-0 bg-white dark:bg-slate-900" style={{ height: '100%' }} onLoad={handlePreviewLoad} />
            </div>
          </div>
        </div>}
      </div>
      <CreateClientModal isOpen={isCreateModalOpen && !selectedTaskId} onClose={() => setIsCreateModalOpen(false)} onCreated={(client, matter) => { setSelectedClientId(client.id); setSelectedMatterId(matter.id); }} />
    </div>
  );
};

export default ReleaseDeedWizard;
