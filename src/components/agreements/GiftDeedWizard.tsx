import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FileText, Save, Send } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CreateClientModal } from '../common/CreateClientModal';
import { canInviteClients } from '../../utils/permissions';
import { GIFT_DEED_WIZARD_TABS, validateGiftDeedState } from '../../config/agreements/giftDeedConfig';
import { DEFAULT_GIFT_DEED_WIZARD_STATE, type GiftDeedWizardState } from '../../types/giftDeedWizardTypes';
import type { WizardQuestion } from '../../types/houseWizardTypes';
import { compileGiftDeed } from '../../utils/GiftDeedCompiler';

const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100';

const GiftField: React.FC<{ question: WizardQuestion<GiftDeedWizardState>; state: GiftDeedWizardState; error?: string; onChange: (key: keyof GiftDeedWizardState, value: string | boolean) => void }> = ({ question, state, error, onChange }) => {
  const key = question.id as keyof GiftDeedWizardState;
  const value = state[key];
  const cls = `${inputClass} ${error ? 'border-rose-500' : ''}`;
  if (question.type === 'checkbox') return <button type="button" role="switch" aria-checked={Boolean(value)} onClick={() => onChange(key, !value)} className={`rounded-lg border px-3 py-2 text-sm ${value ? 'border-violet-300 bg-violet-50 text-violet-800' : 'border-slate-200 text-slate-600'}`}>{value ? 'Included in deed' : 'Not included'}</button>;
  if (question.type === 'select' || question.type === 'yesno') return <select value={String(value ?? '')} onChange={e => onChange(key, e.target.value)} className={cls}><option value="">Select...</option>{question.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>;
  if (question.type === 'textarea') return <textarea rows={3} value={String(value ?? '')} onChange={e => onChange(key, e.target.value)} placeholder={question.placeholder} className={`${cls} resize-y`} />;
  return <input type={question.type === 'date' ? 'date' : 'text'} value={String(value ?? '')} onChange={e => onChange(key, e.target.value)} placeholder={question.placeholder} className={cls} />;
};

/** Guided Gift Deed follows the Release Deed authoring and save/review workflow. */
export const GiftDeedWizard: React.FC = () => {
  const { clients, matters, tasks, selectedTaskId, currentUser, theme, setActiveTab, generateDocument, submitDocumentForReview, showToast, setSelectedDocumentId, setSelectedTaskId } = useApp();
  const assignedTask = selectedTaskId ? tasks.find(item => item.id === selectedTaskId) : undefined;
  const [state, setState] = useState<GiftDeedWizardState>({ ...DEFAULT_GIFT_DEED_WIZARD_STATE });
  const [tabIndex, setTabIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [clientId, setClientId] = useState(assignedTask?.clientId || clients[0]?.id || '');
  const [matterId, setMatterId] = useState(assignedTask?.matterId || '');
  const [saving, setSaving] = useState(false);
  const [createClientOpen, setCreateClientOpen] = useState(false);
  const [previewHeight, setPreviewHeight] = useState(1100);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const tabs = GIFT_DEED_WIZARD_TABS;
  const tab = tabs[tabIndex];
  const availableMatters = useMemo(() => matters.filter(item => item.clientId === clientId && item.status === 'active'), [matters, clientId]);
  const html = useMemo(() => compileGiftDeed(state), [state]);
  useEffect(() => {
    if (!assignedTask) return;
    setClientId(assignedTask.clientId);
    setMatterId(assignedTask.matterId);
  }, [assignedTask?.id, assignedTask?.clientId, assignedTask?.matterId]);
  useEffect(() => { if (!clientId && clients[0]) setClientId(clients[0].id); }, [clients, clientId]);
  useEffect(() => {
    const listener = (event: MessageEvent) => { if (event.source === iframeRef.current?.contentWindow && event.data?.type === 'lexdraft-iframe-height' && Number.isFinite(event.data.height)) setPreviewHeight(Math.max(700, event.data.height)); };
    window.addEventListener('message', listener); return () => window.removeEventListener('message', listener);
  }, []);
  const update = (key: keyof GiftDeedWizardState, value: string | boolean) => { setState(previous => ({ ...previous, [key]: value })); setErrors(previous => { const next = { ...previous }; delete next[String(key)]; return next; }); };
  const validateTo = (end: number) => {
    const relevant = new Set(tabs.slice(0, end + 1).flatMap(item => item.groups.flatMap(group => group.questions.map(question => String(question.id)))));
    const found: Record<string, string> = {};
    validateGiftDeedState(state).forEach(issue => { if (relevant.has(String(issue.field))) found[String(issue.field)] = issue.message; });
    setErrors(found); return found;
  };
  const goTo = (index: number) => { if (index <= tabIndex || Object.keys(validateTo(index - 1)).length === 0) setTabIndex(index); };
  const save = async (submit: boolean) => {
    const found = validateTo(tabs.length - 1);
    if (Object.keys(found).length) { const first = tabs.findIndex(item => item.groups.some(group => group.questions.some(q => found[String(q.id)]))); setTabIndex(Math.max(first, 0)); return showToast('Please complete all required fields before saving.', 'error'); }
    if (!clientId) return showToast('Please select a client before saving.', 'error');
    const matter = matterId || availableMatters[0]?.id;
    if (!matter) return showToast('Please select a matter before saving.', 'error');
    if (selectedTaskId && !assignedTask) return showToast('The assigned task could not be loaded. Refresh the task list and try again.', 'error');
    if (assignedTask && (clientId !== assignedTask.clientId || matter !== assignedTask.matterId)) return showToast('This draft must use the client and matter on its assigned task.', 'error');
    setSaving(true);
    try {
      const variables = Object.fromEntries(Object.entries({ ...state, __content__: html }).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]));
      const task = assignedTask;
      const doc = await generateDocument('tpl_gift_deed', clientId, matter, variables, task?.priority || 'high', task?.dueDate, task?.id, '1.0', 'en');
      if (!doc) return;
      if (submit) await submitDocumentForReview(doc.id);
      setSelectedDocumentId(doc.id); setSelectedTaskId(null); setActiveTab('document_editor');
      showToast(submit ? 'Gift Deed saved and submitted for partner review.' : 'Gift Deed draft saved to Document Vault.', 'success');
    } catch (error) { console.error('Gift Deed save failed:', error); showToast('Could not save the Gift Deed. Please try again.', 'error'); }
    finally { setSaving(false); }
  };

  return <div className={`flex h-full min-h-0 flex-col ${theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
    <header className="shrink-0 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"><div className="flex items-center justify-between px-6 py-4"><div><p className="text-xs font-bold uppercase tracking-widest text-violet-600">Guided Legal Template</p><h1 className="text-xl font-bold">Gift Deed</h1><p className="text-xs text-slate-500">Complete transaction facts; review the live deed before saving.</p></div><button type="button" onClick={() => setActiveTab('document_generator')} className="rounded-lg border px-4 py-2">Back</button></div><nav className="flex overflow-x-auto">{tabs.map((item, index) => <button key={item.id} type="button" onClick={() => goTo(index)} className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold ${index === tabIndex ? 'border-violet-600 text-violet-700' : 'border-transparent text-slate-500'}`}>{item.label}</button>)}</nav></header>
    <div className="flex min-h-0 flex-1"><section className="min-h-0 w-full overflow-y-auto p-6 lg:w-[46%]"><p className="mb-2 text-xs font-bold uppercase tracking-widest text-violet-600">Step {tabIndex + 1} of {tabs.length}</p><h2 className="mb-6 text-xl font-bold">{tab.label}</h2>{tab.groups.map(group => <div key={group.id} className="mb-8"><h3 className="mb-4 border-b pb-2 font-bold">{group.title}</h3>{group.questions.map(question => { if (question.showIf && !question.showIf(state)) return null; const key = String(question.id); return <div key={key} className="mb-5"><label className="mb-1 block text-sm font-semibold">{question.label}{question.required && <span className="text-rose-500"> *</span>}</label>{question.helpText && <p className="mb-2 text-xs text-slate-500">{question.helpText}</p>}<GiftField question={question} state={state} error={errors[key]} onChange={update} />{errors[key] && <p className="mt-1 text-xs text-rose-500">{errors[key]}</p>}</div>; })}</div>)}{tabIndex === tabs.length - 1 && <div className="rounded-xl border-2 border-violet-200 bg-violet-50 p-5 dark:border-violet-900 dark:bg-slate-900"><h3 className="mb-4 flex items-center gap-2 font-bold"><FileText size={16}/> Save to Document Vault</h3><label className="mb-3 block text-sm font-semibold">Client<select value={clientId} onChange={e => { setClientId(e.target.value); setMatterId(''); }} className={`${inputClass} mt-1`}><option value="">Select client...</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label><div className="mb-3 flex justify-end"><button type="button" disabled={!canInviteClients(currentUser)} onClick={() => setCreateClientOpen(true)} className="text-xs font-bold text-violet-700 disabled:opacity-50">+ Create New Client</button></div><label className="block text-sm font-semibold">Matter<select value={matterId || availableMatters[0]?.id || ''} onChange={e => setMatterId(e.target.value)} className={`${inputClass} mt-1`}><option value="">Select matter...</option>{availableMatters.map(matter => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}</select></label><div className="mt-4 flex flex-wrap gap-2"><button type="button" disabled={saving} onClick={() => void save(false)} className="inline-flex items-center gap-2 rounded-lg bg-slate-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"><Save size={15}/> Save Draft</button><button type="button" disabled={saving} onClick={() => void save(true)} className="inline-flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"><Send size={15}/>{saving ? 'Saving...' : 'Save & Submit for Review'}</button></div></div>}<div className="mt-8 flex justify-between border-t pt-5"><button type="button" disabled={tabIndex === 0} onClick={() => setTabIndex(index => Math.max(0, index - 1))} className="inline-flex items-center gap-1 rounded-lg border px-4 py-2 disabled:opacity-40"><ChevronLeft size={16}/>Back</button>{tabIndex < tabs.length - 1 && <button type="button" onClick={() => { if (Object.keys(validateTo(tabIndex)).length === 0) setTabIndex(index => index + 1); }} className="inline-flex items-center gap-1 rounded-lg bg-violet-700 px-4 py-2 font-semibold text-white">Continue<ChevronRight size={16}/></button>}</div></section><aside className="hidden min-h-0 min-w-0 flex-1 flex-col border-l bg-stone-200 lg:flex"><div className="border-b bg-white px-4 py-3 text-xs font-bold uppercase tracking-wider dark:bg-slate-950">Live Gift Deed Preview</div><div className="min-h-0 flex-1 overflow-y-auto p-5"><iframe ref={iframeRef} srcDoc={html} title="Live Gift Deed Preview" className="w-full border-0 bg-white" style={{ height: `${previewHeight}px`, minHeight: 700 }}/></div></aside></div><CreateClientModal isOpen={createClientOpen} onClose={() => setCreateClientOpen(false)} onCreated={(client, matter) => { setClientId(client.id); setMatterId(matter.id); }}/>
  </div>;
};

export default GiftDeedWizard;
