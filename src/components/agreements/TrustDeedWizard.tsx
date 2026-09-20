import React, { useMemo, useRef, useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Eye, FileText, Save, Send } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TRUST_DEED_TEMPLATE_ID, TRUST_DEED_WIZARD_TABS, type TrustFieldPath, type TrustQuestion, type TrustTabId } from '../../config/agreements/trustDeedConfig';
import { DEFAULT_TRUST_STATE, type TrustWizardState } from '../../types/trustDeedWizardTypes';
import { compileTrustDeed, getTrustDeedCompileIssues } from '../../utils/TrustDeedCompiler';

const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20';

const cloneDefaultState = (): TrustWizardState => structuredClone(DEFAULT_TRUST_STATE);

const readValue = (state: TrustWizardState, path: TrustFieldPath): string | number | boolean => {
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
        ? { ...state.corpus, amountNumeric: Number.isFinite(Number(value)) ? Number(value) : 0 }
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
    const parsed = Number.parseInt(String(value), 10);
    const number = Number.isFinite(parsed) ? parsed : 0;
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
}> = ({ question, id, state, onChange }) => {
  const value = readValue(state, question.id);
  if (question.type === 'readonly' || question.readOnly) {
    return <div id={id} className="rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-700" aria-readonly="true">{question.staticText ?? question.helpText ?? String(value ?? '')}</div>;
  }

  const controlClass = `${inputClass} ${question.type === 'textarea' ? 'resize-y' : ''}`;
  const onTextChange = (next: string) => onChange(question.id, next);
  if (question.type === 'textarea') {
    return <textarea id={id} rows={3} value={String(value ?? '')} onChange={event => onTextChange(event.target.value)} placeholder={question.placeholder} className={controlClass} />;
  }
  if (question.type === 'number') {
    return <input id={id} type="number" min="0" step={question.id === 'corpus.amountNumeric' ? '0.01' : '1'} value={value === 0 ? '' : String(value ?? '')} onChange={event => onChange(question.id, event.target.value === '' ? 0 : Number(event.target.value))} placeholder={question.placeholder} className={controlClass} />;
  }
  if (question.type === 'date') {
    return <input id={id} type="date" value={String(value ?? '')} onChange={event => onTextChange(event.target.value)} className={controlClass} />;
  }
  return <input id={id} type="text" value={String(value ?? '')} onChange={event => onTextChange(event.target.value)} placeholder={question.placeholder} className={controlClass} />;
};

export const TrustDeedWizard: React.FC = () => {
  const {
    clients, matters, tasks, templates, currentUser, selectedTaskId, setSelectedTaskId,
    generateDocument, saveDocumentDraft, submitDocumentForReview, setSelectedDocumentId,
    setActiveTab, showToast,
  } = useApp();
  const [state, setState] = useState<TrustWizardState>(cloneDefaultState);
  const [activeStep, setActiveStep] = useState(0);
  const [previewHeight, setPreviewHeight] = useState(1050);
  const [clientId, setClientId] = useState('');
  const [matterId, setMatterId] = useState('');
  const [saving, setSaving] = useState(false);
  const [generatedDocumentId, setGeneratedDocumentId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const iframeRef = useRef<HTMLIFrameElement>(null);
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
      return compileTrustDeed(state);
    } catch {
      return '';
    }
  }, [state]);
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
      if (event.data?.type !== 'lexdraft-iframe-height' || !Number.isFinite(event.data.height)) return;
      setPreviewHeight(Math.max(700, Number(event.data.height)));
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, []);

  const onChange = (path: TrustFieldPath, value: string | number) => {
    setState(previous => updateValue(previous, path, value));
    setErrors(previous => {
      if (!previous[path]) return previous;
      const next = { ...previous };
      delete next[path];
      return next;
    });
  };
  const goToStep = (index: number) => setActiveStep(Math.min(tabs.length - 1, Math.max(0, index)));

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    for (const tab of tabs) {
      for (const group of tab.groups) {
        for (const question of group.questions) {
          if (!question.required) continue;
          const value = readValue(state, question.id);
          if (typeof value === 'boolean' ? !value : String(value ?? '').trim() === '' || (typeof value === 'number' && value === 0)) {
            nextErrors[question.id] = `${question.label} is required.`;
          }
        }
      }
    }
    if (compileIssues.length) nextErrors[compileIssues[0].field] = compileIssues[0].message;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      const firstPath = Object.keys(nextErrors)[0] as TrustFieldPath;
      const firstStep = tabs.findIndex(tab => tab.groups.some(group => group.questions.some(question => question.id === firstPath)));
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
    if (submit && isPartner) {
      showToast('Only the assigned lawyer can submit this Trust Deed for Partner review.', 'error');
      return;
    }

    setSaving(true);
    try {
      const variables = { __content__: html, trust_deed_state: JSON.stringify(state) };
      let documentId = generatedDocumentId;
      if (documentId) {
        const saved = await saveDocumentDraft(documentId, html, variables, 'Trust Deed wizard draft saved.');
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

      if (submit && !(await submitDocumentForReview(documentId))) return;
      setSelectedDocumentId(documentId);
      setSelectedTaskId(null);
      setActiveTab('document_editor');
      showToast(submit ? 'Trust Deed saved and submitted for Partner review.' : 'Trust Deed draft saved to the Document Vault.', 'success');
    } catch (error) {
      console.error('Trust Deed save failed:', error);
      showToast('Could not save the Trust Deed. Your entered details are still available; please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return <div className="flex h-full min-h-0 flex-col bg-slate-50 text-slate-900">
    <header className="shrink-0 border-b border-slate-200 bg-white">
      <div className="px-5 py-4 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-widest text-violet-700">Guided Legal Template</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">Trust Deed</h1>
            <p className="mt-1 text-sm text-slate-600">Enter the trust details and review the live deed as you work.</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800"><Eye size={14} /> Live preview</span>
        </div>
      </div>
      <nav aria-label="Trust Deed steps" className="flex overflow-x-auto border-t border-slate-100">
        {tabs.map((tab, index) => <button
          key={tab.id}
          type="button"
          aria-current={index === activeStep ? 'step' : undefined}
          onClick={() => goToStep(index)}
          className={`shrink-0 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${index === activeStep ? 'border-violet-700 text-violet-800' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >{index + 1}. {tab.label}</button>)}
      </nav>
    </header>

    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <section className="flex min-h-[48vh] min-w-0 flex-1 flex-col overflow-y-auto lg:min-h-0 lg:w-[46%] lg:flex-none">
        <div className="flex-1 p-5 sm:p-6">
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-violet-700">Step {activeStep + 1} of {tabs.length}</p>
          <h2 className="mb-6 text-xl font-bold">{activeTab.label}</h2>
          {activeTab.id === 'reviewPreview' && <div className="mb-6 rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-950">
            <p className="flex items-center gap-2 font-semibold"><FileText size={16} /> Review the complete Trust Deed</p>
            <p className="mt-2 leading-relaxed">The live preview beside this panel reflects your current entries. Go back to any step to make changes; the preview updates as you type.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {isAssigned ? <div className="rounded-lg border border-violet-200 bg-white p-3"><p className="text-xs font-semibold uppercase text-slate-500">Assigned client and matter</p><p className="mt-1 font-semibold">{clients.find(client => client.id === clientId)?.name || 'Client unavailable'}</p><p className="text-xs text-slate-600">{matters.find(matter => matter.id === matterId)?.title || 'Matter unavailable'}</p></div> : <>
                <label className="text-xs font-semibold text-slate-700">Client<select value={clientId} onChange={event => { setClientId(event.target.value); setMatterId(''); }} className={`${inputClass} mt-1`}><option value="">Select client...</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
                <label className="text-xs font-semibold text-slate-700">Matter<select value={matterId} onChange={event => setMatterId(event.target.value)} className={`${inputClass} mt-1`}><option value="">Select active matter...</option>{availableMatters.map(matter => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}</select></label>
              </>}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" disabled={saving || isPartner} onClick={() => void save(false)} className="inline-flex items-center gap-2 rounded-lg bg-slate-700 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"><Save size={15} />{saving ? 'Saving...' : 'Save Draft'}</button>
              <button type="button" disabled={saving || isPartner} onClick={() => void save(true)} className="inline-flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"><Send size={15} />Save & Submit for Review</button>
              {isPartner && <p className="w-full text-xs text-slate-600">Partner accounts can review submitted Trust Deeds; only the assigned lawyer can submit for review.</p>}
            </div>
          </div>}
          {activeTab.groups.map(group => <div key={group.id} className="mb-8">
            <h3 className="mb-4 border-b border-slate-200 pb-2 font-bold">{group.title}</h3>
            <div className={group.id === 'trusteeSignatures' || group.id === 'witnesses' ? 'grid gap-4 sm:grid-cols-2' : ''}>
              {group.questions.map(question => <div key={String(question.id)} className="mb-5">
                <label htmlFor={`trust-${question.id}`} className="mb-1 block text-sm font-semibold">
                  {question.label}{question.required && <span className="text-rose-600"> *</span>}
                </label>
                {question.helpText && <p id={`trust-${question.id}-help`} className="mb-2 text-xs leading-relaxed text-slate-500">{question.helpText}</p>}
                <QuestionControl question={question} id={`trust-${question.id}`} state={state} onChange={onChange} />
                {errors[question.id] && <p className="mt-1 text-xs text-rose-700" role="alert">{errors[question.id]}</p>}
              </div>)}
            </div>
          </div>)}
          {compileIssues.map(issue => <p key={issue.code} role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{issue.message}</p>)}
        </div>
        <footer className="sticky bottom-0 flex shrink-0 items-center justify-between border-t border-slate-200 bg-white px-5 py-4 sm:px-6">
          <button type="button" disabled={activeStep === 0} onClick={() => goToStep(activeStep - 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft size={16} /> Back</button>
          <span className="text-xs text-slate-500">{activeTab.label}</span>
          {activeStep < tabs.length - 1
            ? <button type="button" onClick={() => goToStep(activeStep + 1)} className="inline-flex items-center gap-1 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800">Continue <ChevronRight size={16} /></button>
            : <span className="w-[91px]" aria-hidden="true" />}
        </footer>
      </section>

      <aside className="flex min-h-[52vh] min-w-0 flex-1 flex-col border-t border-slate-200 bg-stone-200 lg:min-h-0 lg:border-l lg:border-t-0">
        <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-3 text-xs font-bold uppercase tracking-wider">Live Trust Deed Preview</div>
        {compileIssues.length ? <div className="m-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800" role="alert">The preview is paused because the accounting-period wording is not configured.</div> : <div className="min-h-0 flex-1 overflow-auto p-3 sm:p-5">
          <iframe ref={iframeRef} srcDoc={html} title="Live Trust Deed Preview" sandbox="allow-scripts" className="w-full border-0 bg-white shadow-sm" style={{ height: `${previewHeight}px`, minHeight: 700 }} />
        </div>}
      </aside>
    </div>
  </div>;
};

export default TrustDeedWizard;
