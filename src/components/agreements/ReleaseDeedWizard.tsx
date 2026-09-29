import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Eye, FileText, Plus, Save, Send, Trash2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CreateClientModal } from '../common/CreateClientModal';
import { canInviteClients } from '../../utils/permissions';
import { RELEASE_DEED_WIZARD_TABS } from '../../config/agreements/releaseDeedConfig';
import { DocumentLanguage, LANGUAGE_LABELS } from '../../../shared/localization/types';
import { hasApprovedReleaseDeedKannadaContent, RELEASE_DEED_STATIC_CONTENT_VERSION } from '../../../shared/localization/releaseDeed';
import { useTranslatedDocumentValues } from '../../hooks/useTranslatedDocumentValues';
import {
  DEFAULT_RELEASE_DEED_WIZARD_STATE,
  DEFAULT_RELEASOR,
  type ReleasorMember,
  type ReleaseDeedTabId,
  type ReleaseDeedWizardState,
} from '../../types/releaseDeedWizardTypes';
import type { WizardQuestion } from '../../types/houseWizardTypes';
import { compileReleaseDeed } from '../../utils/ReleaseDeedCompiler';

const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100';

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
  if (fieldKey.startsWith('releasee')) return { fieldKey, targetId: 'section-releasee' };
  if (['siteNumber', 'stageBlock', 'layoutExtension', 'scheduleCity', 'propertyDescription', 'eastWestMeasure', 'northSouthMeasure', 'totalBuiltUpArea', 'boundaryEast', 'boundaryWest', 'boundaryNorth', 'boundarySouth'].includes(fieldKey)) {
    return { fieldKey, targetId: 'section-schedule' };
  }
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
  const { releasors, ...scalarState } = state;
  const values: Record<string, string | number | boolean | undefined | null> = { ...scalarState };
  releasors.forEach((member, index) => {
    Object.entries(member).forEach(([key, value]) => {
      values[`releasors__${index}__${key}`] = value;
    });
  });
  return values;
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
}> = ({ values, onChange, onFocusField }) => {
  const update = (index: number, updates: Partial<ReleasorMember>) => onChange(values.map((row, rowIndex) => rowIndex === index ? { ...row, ...updates } : row));
  return (
    <div className="space-y-4 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      {values.map((row, index) => (
        <div key={row.id} className="space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-900/70">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Releasor {index + 1}</span>
            {values.length > 1 && <button type="button" aria-label={`Remove releasor ${index + 1}`} onClick={() => onChange(values.filter((_, rowIndex) => rowIndex !== index))} className="text-slate-400 hover:text-rose-500"><Trash2 size={16} /></button>}
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <label className="text-xs font-semibold">Salutation<input value={row.salutation} onFocus={() => onFocusField(`releasors.${index}.salutation`)} onChange={e => update(index, { salutation: e.target.value })} className={`${inputClass} mt-1`} placeholder="e.g. Smt. / Sri." /></label>
            <label className="text-xs font-semibold">Full name<input value={row.name} onFocus={() => onFocusField(`releasors.${index}.name`)} onChange={e => update(index, { name: e.target.value })} className={`${inputClass} mt-1`} /></label>
            <label className="text-xs font-semibold">Relation prefix<input value={row.relationPrefix} onFocus={() => onFocusField(`releasors.${index}.relationPrefix`)} onChange={e => update(index, { relationPrefix: e.target.value })} className={`${inputClass} mt-1`} placeholder="e.g. W/o" /></label>
            <label className="text-xs font-semibold">Relative name<input value={row.relativeName} onFocus={() => onFocusField(`releasors.${index}.relativeName`)} onChange={e => update(index, { relativeName: e.target.value })} className={`${inputClass} mt-1`} /></label>
            <label className="text-xs font-semibold">Age<input value={row.age} onFocus={() => onFocusField(`releasors.${index}.age`)} onChange={e => update(index, { age: e.target.value })} className={`${inputClass} mt-1`} /></label>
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

const Field: React.FC<{
  question: WizardQuestion<ReleaseDeedWizardState>;
  state: ReleaseDeedWizardState;
  error?: string;
  onUpdate: (updates: Partial<ReleaseDeedWizardState>) => void;
  onFocusField: (field: string) => void;
}> = ({ question, state, error, onUpdate, onFocusField }) => {
  const key = question.id as keyof ReleaseDeedWizardState;
  const rawValue = state[key];
  const value = typeof rawValue === 'string' ? rawValue : '';
  const textareaRef = useAutoGrow(value);
  if (question.id === 'releasors') return <ReleasorRepeater values={state.releasors} onChange={releasors => onUpdate({ releasors })} onFocusField={onFocusField} />;
  if (question.type === 'checkbox') {
    const checked = rawValue === true;
    return <button type="button" role="switch" aria-checked={checked} onFocus={() => onFocusField(String(question.id))} onClick={() => onUpdate({ [key]: !checked } as Partial<ReleaseDeedWizardState>)} className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold ${checked ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-500'}`}><span className={`h-4 w-4 rounded border ${checked ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300'}`} />{checked ? 'Included in document' : 'Excluded from document'}</button>;
  }
  if (question.type === 'select') return <select value={value} onFocus={() => onFocusField(String(question.id))} onChange={e => onUpdate({ [key]: e.target.value } as Partial<ReleaseDeedWizardState>)} className={`${inputClass} ${error ? 'border-rose-500' : ''}`}><option value="">Select...</option>{question.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>;
  if (question.type === 'yesno') return <select value={value} onFocus={() => onFocusField(String(question.id))} onChange={e => onUpdate({ [key]: e.target.value } as Partial<ReleaseDeedWizardState>)} className={`${inputClass} ${error ? 'border-rose-500' : ''}`}><option value="no">No</option><option value="yes">Yes</option></select>;
  if (question.type === 'textarea') return <textarea ref={textareaRef} value={value} onFocus={() => onFocusField(String(question.id))} onChange={e => onUpdate({ [key]: e.target.value } as Partial<ReleaseDeedWizardState>)} placeholder={question.placeholder} rows={3} className={`${inputClass} resize-none overflow-hidden ${error ? 'border-rose-500' : ''}`} aria-invalid={Boolean(error)} />;
  if (question.type === 'date') return <input type="date" value={value} onFocus={() => onFocusField(String(question.id))} onChange={e => onUpdate({ [key]: e.target.value } as Partial<ReleaseDeedWizardState>)} className={`${inputClass} ${error ? 'border-rose-500' : ''}`} aria-invalid={Boolean(error)} />;
  return <input type="text" value={value} onFocus={() => onFocusField(String(question.id))} onChange={e => onUpdate({ [key]: e.target.value } as Partial<ReleaseDeedWizardState>)} placeholder={question.placeholder} className={`${inputClass} ${error ? 'border-rose-500' : ''}`} aria-invalid={Boolean(error)} />;
};

export const ReleaseDeedWizard: React.FC = () => {
  const {
    clients, matters, tasks, selectedTaskId, currentUser, theme, setActiveTab,
    setSelectedDocumentId, setSelectedTaskId, generateDocument,
    submitDocumentForReview, showToast,
  } = useApp();
  const [state, setState] = useState<ReleaseDeedWizardState>({ ...DEFAULT_RELEASE_DEED_WIZARD_STATE, releasors: [{ ...DEFAULT_RELEASOR }] });
  const [currentTabIndex, setCurrentTabIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPreview, setShowPreview] = useState(true);
  const [language, setLanguage] = useState<DocumentLanguage>(DocumentLanguage.EN);
  const [selectedClientId, setSelectedClientId] = useState(clients[0]?.id || '');
  const [selectedMatterId, setSelectedMatterId] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [previewHeight, setPreviewHeight] = useState(1100);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const lastFocusedFieldRef = useRef<string | null>(null);
  const lastScrollRequestRef = useRef<PreviewScrollRequest | null>(null);
  const autoRelationshipRef = useRef('');
  const currentTab = RELEASE_DEED_WIZARD_TABS[currentTabIndex];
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
    () => compileReleaseDeed(state, {
      language,
      translatedValues,
      staticContentVersion: RELEASE_DEED_STATIC_CONTENT_VERSION,
    }),
    [language, state, translatedValues],
  );
  const isKannadaGenerationBlocked = language === DocumentLanguage.KN && (
    !kannadaStaticTextReady ||
    isBlockingGeneration ||
    translationStatus !== 'ready' ||
    !snapshot ||
    snapshot.status !== 'complete'
  );

  useEffect(() => { if (!selectedClientId && clients[0]?.id) setSelectedClientId(clients[0].id); }, [clients, selectedClientId]);
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (event.data?.type === 'lexdraft-iframe-height' && Number.isFinite(event.data.height)) setPreviewHeight(Math.max(700, Number(event.data.height)));
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const updateState = useCallback((updates: Partial<ReleaseDeedWizardState>) => {
    setState(previous => {
      const next = { ...previous, ...updates };
      if (updates.releasors) {
        const generated = relationshipSummary(updates.releasors);
        if (!previous.familyRelationshipNote || previous.familyRelationshipNote === autoRelationshipRef.current) next.familyRelationshipNote = generated;
        autoRelationshipRef.current = generated;
      }
      return next;
    });
    setErrors(previous => { const next = { ...previous }; Object.keys(updates).forEach(key => delete next[key]); return next; });
  }, []);

  const postPreviewScrollRequest = useCallback((request: PreviewScrollRequest) => {
    const nextRequest = { ...request, smooth: request.smooth !== false, flash: request.flash !== false };
    lastScrollRequestRef.current = nextRequest;
    iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', ...nextRequest }, '*');
  }, []);

  const scrollToFieldInPreview = useCallback((field: string) => {
    lastFocusedFieldRef.current = field;
    postPreviewScrollRequest({ ...releaseDeedFieldTarget(field), smooth: true, flash: true });
  }, [postPreviewScrollRequest]);

  useEffect(() => {
    const request = firstPreviewTargetForTab(currentTab.id, state);
    const timer = window.setTimeout(() => postPreviewScrollRequest(request), 50);
    return () => window.clearTimeout(timer);
  // The tab transition is the trigger; state/currentTab are intentionally read
  // from the render that owns that transition, not every field keystroke.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTabIndex, postPreviewScrollRequest]);

  const collectValidationErrors = (tabIndexes: typeof RELEASE_DEED_WIZARD_TABS): Record<string, string> => {
    const result: Record<string, string> = {};
    tabIndexes.forEach(tab => tab.groups.flatMap(group => group.questions).forEach(question => {
      if (question.showIf && !question.showIf(state)) return;
      const value = state[question.id as keyof ReleaseDeedWizardState];
      const empty = question.id === 'releasors' ? state.releasors.length === 0 || state.releasors.some(row => !row.name.trim()) : value === undefined || value === null || String(value).trim() === '';
      if (question.required && empty) result[String(question.id)] = `${question.label} is required.`;
    }));
    return result;
  };

  const validateCurrentTab = () => { const next = collectValidationErrors([currentTab]); setErrors(next); return Object.keys(next).length === 0; };
  const navigateToTab = (targetIndex: number) => {
    if (targetIndex <= currentTabIndex) return setCurrentTabIndex(targetIndex);
    const next = collectValidationErrors(RELEASE_DEED_WIZARD_TABS.slice(0, targetIndex));
    if (Object.keys(next).length) { setErrors(next); setCurrentTabIndex(RELEASE_DEED_WIZARD_TABS.findIndex(tab => tab.groups.some(group => group.questions.some(question => next[String(question.id)])))); return; }
    setCurrentTabIndex(targetIndex);
  };
  const goNext = () => { if (validateCurrentTab()) setCurrentTabIndex(index => Math.min(index + 1, RELEASE_DEED_WIZARD_TABS.length - 1)); };

  const handleSaveToVault = async (submit = false) => {
    if (isKannadaGenerationBlocked) {
      showToast('Kannada Release Deed generation is unavailable until approved static legal text and a complete translation snapshot are ready.', 'error');
      return;
    }
    const validationErrors = collectValidationErrors(RELEASE_DEED_WIZARD_TABS);
    if (Object.keys(validationErrors).length) {
      setErrors(validationErrors);
      const firstInvalidTab = RELEASE_DEED_WIZARD_TABS.findIndex(tab => tab.groups.some(group => group.questions.some(question => validationErrors[String(question.id)])));
      if (firstInvalidTab >= 0) setCurrentTabIndex(firstInvalidTab);
      showToast('Please complete all required fields before saving.', 'error');
      return;
    }
    if (!selectedClientId) return showToast('Please select a client before saving.', 'error');
    const matterId = selectedMatterId || availableMatters[0]?.id;
    if (!matterId) return showToast('Please select a matter before saving.', 'error');
    setIsSubmitting(true);
    try {
      const variables = Object.fromEntries(Object.entries({ ...state, ...translationValues, __content__: compiledHtml }).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]));
      const task = selectedTaskId ? tasks.find(candidate => candidate.id === selectedTaskId) : undefined;
      const document = await generateDocument('tpl_release_deed', selectedClientId, matterId, variables, task?.priority || 'high', task?.dueDate, selectedTaskId || undefined, RELEASE_DEED_STATIC_CONTENT_VERSION, language, language === DocumentLanguage.KN ? snapshot : undefined);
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
    <div className={`flex h-full max-h-full flex-col overflow-hidden ${theme === 'dark' ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      <div className="shrink-0 border-b border-slate-200 bg-[#F7F5F2] dark:border-slate-800 dark:bg-slate-950">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-3 dark:border-slate-800"><div className="flex items-center gap-2"><FileText size={16} className="text-violet-600" /><span className="text-xs font-bold uppercase tracking-widest text-violet-700">Release Deed</span></div><div className="flex items-center gap-3"><label className="flex items-center gap-2 text-xs font-semibold text-slate-600">Language<select value={language} onChange={event => setLanguage(event.target.value as DocumentLanguage)} className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800"><option value={DocumentLanguage.EN}>{LANGUAGE_LABELS[DocumentLanguage.EN]}</option><option value={DocumentLanguage.KN}>{LANGUAGE_LABELS[DocumentLanguage.KN]}</option></select></label><button type="button" onClick={() => setShowPreview(value => !value)} className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium"><Eye size={13} />{showPreview ? 'Hide Preview' : 'Show Preview'}</button><button type="button" onClick={() => setActiveTab('document_generator')} className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium"><X size={13} /> Exit Wizard</button></div></div>
        <div className="flex items-stretch overflow-x-auto px-6">{RELEASE_DEED_WIZARD_TABS.map((tab, index) => <button type="button" key={tab.id} onClick={() => navigateToTab(index)} className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-5 py-3 text-sm font-semibold ${index === currentTabIndex ? 'border-violet-600 text-violet-700' : index < currentTabIndex ? 'border-transparent text-violet-600' : 'border-transparent text-slate-500'}`}>{index < currentTabIndex && <CheckCircle2 size={14} />}{tab.label}</button>)}</div>
        <div className="h-1 bg-slate-200"><div className="h-full bg-violet-600 transition-all" style={{ width: `${((currentTabIndex + 1) / RELEASE_DEED_WIZARD_TABS.length) * 100}%` }} /></div>
      </div>
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className={`${showPreview ? 'w-[480px] lg:w-[540px] xl:w-[580px]' : 'mx-auto w-full max-w-3xl'} shrink-0 overflow-y-auto`}><div className="px-8 py-8">
          <div className="mb-8"><p className="mb-2 text-xs font-bold uppercase tracking-widest text-violet-600">Step {currentTabIndex + 1} of {RELEASE_DEED_WIZARD_TABS.length}</p><h2 className="text-xl font-bold">{currentTab.label}</h2>{language === DocumentLanguage.KN && <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">Kannada generation is blocked until approved static legal text is available.{statusMessage && <span className="block mt-1">{statusMessage}</span>}<button type="button" onClick={() => { if (kannadaStaticTextReady) retranslate(); }} disabled={!kannadaStaticTextReady} className="mt-2 font-semibold underline disabled:cursor-not-allowed disabled:opacity-50">Retry translation</button></div>}</div>
          {(currentTab.id === 'parties' || currentTabIndex === 0) && <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950"><p className="mb-2 text-sm font-bold">Client + Matter</p><select value={selectedClientId} onChange={e => { setSelectedClientId(e.target.value); setSelectedMatterId(''); }} className={`${inputClass} mb-2`}><option value="">Select client...</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select><select value={selectedMatterId || availableMatters[0]?.id || ''} onChange={e => setSelectedMatterId(e.target.value)} className={inputClass}><option value="">Select matter...</option>{availableMatters.map(matter => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}</select></div>}
          {currentTab.groups.map(currentGroup => <div key={currentGroup.id} className="mb-8"><h3 className="mb-4 border-b border-slate-200 pb-2 text-base font-bold dark:border-slate-800">{currentGroup.title}</h3>{currentGroup.questions.map(question => { if (question.showIf && !question.showIf(state)) return null; const questionKey = String(question.id); if (question.type === 'checkbox') return <div key={questionKey} className="mb-4"><p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{question.label}</p><Field question={question} state={state} error={errors[questionKey]} onUpdate={updateState} onFocusField={scrollToFieldInPreview} /></div>; return <div key={questionKey} className="mb-5"><label className="mb-1 block text-sm font-semibold">{question.label}{question.required && <span className="ml-1 text-rose-500">*</span>}</label>{question.helpText && <p className="mb-2 text-xs text-slate-500">{question.helpText}</p>}<Field question={question} state={state} error={errors[questionKey]} onUpdate={updateState} onFocusField={scrollToFieldInPreview} />{errors[questionKey] && <p className="mt-1 text-xs text-rose-500">{errors[questionKey]}</p>}</div>; })}</div>)}
          {currentTabIndex === RELEASE_DEED_WIZARD_TABS.length - 1 && <div className="rounded-2xl border-2 border-violet-200 bg-violet-50/70 p-6 dark:border-violet-900/50 dark:bg-slate-900/80"><h3 className="mb-4 flex items-center gap-2 text-base font-bold"><FileText size={16} className="text-violet-600" /> Save to Document Vault</h3><label className="mb-4 block text-sm font-semibold">Client<select value={selectedClientId} onChange={event => { setSelectedClientId(event.target.value); setSelectedMatterId(''); }} className={`${inputClass} mt-1`}><option value="">Select client...</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label><div className="mb-4 flex justify-end"><button type="button" onClick={() => setIsCreateModalOpen(true)} disabled={!canInviteClients(currentUser)} className="text-xs font-bold text-violet-600 disabled:opacity-40">+ Create New Client</button></div><label className="block text-sm font-semibold">Matter<select value={selectedMatterId || availableMatters[0]?.id || ''} onChange={event => setSelectedMatterId(event.target.value)} className={`${inputClass} mt-1`}><option value="">Select matter...</option>{availableMatters.map(matter => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}</select></label><div className="mt-5 flex flex-wrap gap-3"><button type="button" onClick={() => handleSaveToVault(false)} disabled={isSubmitting || isKannadaGenerationBlocked} title={isKannadaGenerationBlocked ? 'Approved Kannada legal text and a complete translation snapshot are required.' : undefined} className="flex items-center gap-2 rounded-xl bg-slate-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Save size={14} /> Save Draft to Vault</button><button type="button" onClick={() => handleSaveToVault(true)} disabled={isSubmitting || isKannadaGenerationBlocked} title={isKannadaGenerationBlocked ? 'Approved Kannada legal text and a complete translation snapshot are required.' : undefined} className="flex items-center gap-2 rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Send size={14} /> {isSubmitting ? 'Saving...' : 'Save & Submit for Partner Review'}</button></div></div>}
          <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-6 dark:border-slate-800"><button type="button" onClick={() => setCurrentTabIndex(index => Math.max(0, index - 1))} disabled={currentTabIndex === 0} className="flex items-center gap-2 rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold disabled:opacity-40"><ChevronLeft size={16} /> Back</button>{currentTabIndex < RELEASE_DEED_WIZARD_TABS.length - 1 && <button type="button" onClick={goNext} className="flex items-center gap-2 rounded-lg bg-violet-700 px-6 py-2.5 text-sm font-semibold text-white">Save and Continue <ChevronRight size={16} /></button>}</div>
        </div></div>
        {showPreview && <div className="flex min-w-0 flex-1 flex-col overflow-hidden border-l border-slate-200 dark:border-slate-800"><div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-[#F7F5F2] px-4 py-3"><span className="text-xs font-bold uppercase tracking-wider">Live Release Deed Preview</span><span className="text-xs text-slate-500">Updates on every change</span></div><div className="min-h-0 flex-1 overflow-y-auto bg-[#e8e6e3] p-6"><iframe ref={iframeRef} srcDoc={compiledHtml} title="Live Release Deed Preview" className="w-full border-0 bg-white" style={{ height: `${previewHeight}px`, minHeight: '700px' }} onLoad={() => { if (lastScrollRequestRef.current) postPreviewScrollRequest(lastScrollRequestRef.current); else if (lastFocusedFieldRef.current) scrollToFieldInPreview(lastFocusedFieldRef.current); }} /></div></div>}
      </div>
      <CreateClientModal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} onCreated={(client, matter) => { setSelectedClientId(client.id); setSelectedMatterId(matter.id); }} />
    </div>
  );
};

export default ReleaseDeedWizard;
