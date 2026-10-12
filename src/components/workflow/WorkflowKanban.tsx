import React, { useState, useEffect, useMemo } from 'react';
import { PageHeader } from '../common/PageHeader';
import { useApp } from '../../context/AppContext';
import { validatePhone, validateEmailSyntax, normalizePhone } from '../../utils/validation';
import { SignatureConfigModal } from '../signatures/SignatureConfigModal';
import { SignatureStatusBadge } from '../signatures/SignatureStatusBadge';
import { MockAadhaarEsignFlow } from '../signatures/MockAadhaarEsignFlow';
import { dataRepository } from '../../services/dataRepository';
import { SignatureRequest } from '../../types';
import {
  Plus,
  ChevronRight,
  X,
  Lock,
  Calendar,
  User,
  Briefcase,
  Send,
  CheckCircle2,
  Clock,
  Trash2
} from 'lucide-react';
import { TaskStatus, TaskPriority, WorkflowTask } from '../../types';

export const WorkflowKanban: React.FC = () => {
  const {
    currentUser,
    tasks,
    users,
    templates,
    assignTask,
    updateTaskStatus,
    sendAgreementToClient,
    deleteTask,
    theme,
    showToast,
    clients,
    matters,
    createClient,
    createMatter,
    selectDocument,
    setActiveTab,
    documents
  } = useApp();

  const isBoss = currentUser.role === 'boss';
  const isDark = theme === 'dark';
  const visibleTasks = isBoss ? tasks : tasks.filter(task => task.assigneeId === currentUser.id);
  const [showAssignModal, setShowAssignModal] = useState(false);

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };
  const [taskTitle, setTaskTitle] = useState('');
  const [isAssigningTask, setIsAssigningTask] = useState(false);
  const [sendingTaskId, setSendingTaskId] = useState<string | null>(null);
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);
  const [confirmDeleteTaskId, setConfirmDeleteTaskId] = useState<string | null>(null);
  const [signingTaskId, setSigningTaskId] = useState<string | null>(null);
  const [signingDocumentId, setSigningDocumentId] = useState<string | null>(null);
  const [signingDocumentTitle, setSigningDocumentTitle] = useState<string>('');
  const [signingClientId, setSigningClientId] = useState<string | null>(null);
  const [mockAadhaarSignerName, setMockAadhaarSignerName] = useState('');
  const [mockAadhaarModeChoice, setMockAadhaarModeChoice] = useState<'DIGITAL' | 'MANUAL' | null>(null);
  // signatureMap: taskId -> SignatureRequest
  const [signatureMap, setSignatureMap] = useState<Record<string, SignatureRequest | null>>({});
  const [statusModalRequest, setStatusModalRequest] = useState<SignatureRequest | null>(null);
  const [reasonTask, setReasonTask] = useState<WorkflowTask | null>(null);

  const [templateId, setTemplateId] = useState(templates[0]?.id || '');
  const [clientId, setClientId] = useState('');
  const [matterId, setMatterId] = useState('');
  const [assigneeId, setAssigneeId] = useState(users.find(u => u.role === 'employee')?.id || '');
  const [priority, setPriority] = useState<TaskPriority>('high');
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const assignableTemplates = useMemo(() => templates.filter(t =>
    t.status === 'active' ||
    (t.documentType === 'manual_docx' && t.status !== 'inactive' && t.processingStatus === 'review_ready')
  ), [templates]);
  const assignableLawyers = useMemo(() => users.filter(user => user.role === 'employee'), [users]);
  const canAssignToSelf = users.some(user => user.id === currentUser.id && user.role === 'boss');

  // Template and user lists can arrive after this screen mounts. Keep the
  // controlled selects bound to real options instead of letting the browser
  // visually display its first option while React still holds an empty ID.
  useEffect(() => {
    if (!assignableTemplates.some(template => template.id === templateId)) {
      setTemplateId(assignableTemplates[0]?.id || '');
    }
  }, [assignableTemplates, templateId]);

  useEffect(() => {
    if (!assignableLawyers.some(lawyer => lawyer.id === assigneeId) && !(canAssignToSelf && assigneeId === currentUser.id)) {
      setAssigneeId(assignableLawyers[0]?.id || (canAssignToSelf ? currentUser.id : ''));
    }
  }, [assignableLawyers, assigneeId, canAssignToSelf, currentUser.id]);

  useEffect(() => {
    if (!showAssignModal) return;
    if (!clientId && clients[0]) setClientId(clients[0].id);
    if (clientId) {
      const activeMatters = matters.filter(matter => matter.clientId === clientId && matter.status === 'active');
      if (!activeMatters.some(matter => matter.id === matterId)) {
        setMatterId(activeMatters[0]?.id || '');
      }
    }
  }, [showAssignModal, clientId, clients, matters, matterId]);

  // Load signature requests for all tasks that have an associated document
  useEffect(() => {
    const fetchSignatures = async () => {
      const tasksWithDocs = tasks.filter((t) => Boolean(t.documentId));
      for (const t of tasksWithDocs) {
        if (t.documentId) {
          const req = await dataRepository.getSignatureRequestForDocument(t.documentId);
          setSignatureMap((prev) => ({ ...prev, [t.id]: req }));
        }
      }
    };
    fetchSignatures();
  }, [tasks]);

  // Quick Client Creation Modal State
  const [showNewClientForm, setShowNewClientForm] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientEmail, setNewClientEmail] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newMatterTitle, setNewMatterTitle] = useState('');
  const [isCreatingClient, setIsCreatingClient] = useState(false);

  // Validation errors
  const [newClientNameError, setNewClientNameError] = useState('');
  const [newClientEmailError, setNewClientEmailError] = useState('');
  const [newClientPhoneError, setNewClientPhoneError] = useState('');

  const columns: { id: TaskStatus | 'rejected'; label: string; color: string }[] = [
    { id: 'assigned', label: 'Assigned', color: isDark ? 'bg-slate-900 border-slate-800' : 'bg-[#EEF1F4] border-[#E2E7ED]' },
    { id: 'in_progress', label: 'In Progress', color: isDark ? 'bg-slate-900 border-slate-800' : 'bg-[#EEF1F4] border-[#E2E7ED]' },
    { id: 'draft_ready', label: 'Draft Ready', color: isDark ? 'bg-slate-900 border-slate-800' : 'bg-[#EEF1F4] border-[#E2E7ED]' },
    { id: 'under_review', label: 'Under Review', color: isDark ? 'bg-slate-900 border-slate-800' : 'bg-[#EEF1F4] border-[#E2E7ED]' },
    { id: 'rejected', label: 'Rejected', color: isDark ? 'bg-slate-900 border-slate-800' : 'bg-[#EEF1F4] border-[#E2E7ED]' },
    { id: 'approved', label: 'Approved', color: isDark ? 'bg-slate-900 border-slate-800' : 'bg-[#EEF1F4] border-[#E2E7ED]' },
    { id: 'completed', label: 'Completed', color: isDark ? 'bg-slate-900 border-slate-800' : 'bg-[#EEF1F4] border-[#E2E7ED]' }
  ];

  const handleQuickCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    let hasError = false;
    setNewClientNameError('');
    setNewClientEmailError('');
    setNewClientPhoneError('');

    if (!newClientName.trim()) {
      setNewClientNameError('Client name is required');
      hasError = true;
    }

    const emailInput = newClientEmail.trim();
    if (!emailInput) {
      setNewClientEmailError('Contact email is required');
      hasError = true;
    } else if (!validateEmailSyntax(emailInput)) {
      setNewClientEmailError('Invalid email address format');
      hasError = true;
    }

    const phoneInput = newClientPhone.trim();
    if (!phoneInput) {
      setNewClientPhoneError('Contact phone number is required');
      hasError = true;
    } else if (!validatePhone(phoneInput)) {
      setNewClientPhoneError('Phone number must contain 7 to 15 digits');
      hasError = true;
    }

    if (hasError) return;

    setIsCreatingClient(true);
    try {
      const email = emailInput;
      const phone = normalizePhone(phoneInput);
      const created = await createClient(newClientName.trim(), email, phone);
      if (created) {
        const mTitle = newMatterTitle.trim() || `${newClientName.trim()} - General Legal Retainer`;
        const mCode = `MAT-${Date.now().toString().slice(-4)}`;
        const createdMatter = await createMatter(created.id, mTitle, mCode);

        setClientId(created.id);
        if (createdMatter) {
          setMatterId(createdMatter.id);
        }
        setShowNewClientForm(false);
        setNewClientName('');
        setNewClientEmail('');
        setNewClientPhone('');
        setNewMatterTitle('');
        showToast(`Client "${created.name}" created and selected!`, 'success');
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to create client', 'error');
    } finally {
      setIsCreatingClient(false);
    }
  };

  const handleSendToClient = async (taskId: string, docId?: string) => {
    setSendingTaskId(taskId);
    try {
      await sendAgreementToClient(taskId, docId);
    } catch {
      // Toast already handled in context
    } finally {
      setSendingTaskId(null);
    }
  };

  const handleCreateTask = async () => {
    if (!isBoss) {
      showToast('Task assignment is restricted to Senior Partners', 'warning');
      return;
    }
    if (!taskTitle.trim()) {
      showToast('Please enter a task title.', 'warning');
      return;
    }
    const missingSelections: string[] = [];
    if (!assignableTemplates.some(template => template.id === templateId)) missingSelections.push('template');
    if (!clients.some(client => client.id === clientId)) missingSelections.push('client');
    if (!matters.some(matter => matter.id === matterId && matter.clientId === clientId && matter.status === 'active')) missingSelections.push('active matter');
    if (!assignableLawyers.some(lawyer => lawyer.id === assigneeId) && !(canAssignToSelf && assigneeId === currentUser.id)) missingSelections.push('assignee');
    if (missingSelections.length) {
      showToast(`Choose a valid ${missingSelections.join(', ')} before assigning the task.`, 'warning');
      return;
    }
    setIsAssigningTask(true);
    try {
      const task = await assignTask({
        title: taskTitle.trim(),
        templateId,
        clientId,
        matterId,
        assigneeId,
        priority,
        dueDate: new Date(dueDate).toISOString(),
        notes,
        documentId: null
      });
      if (!task) return;
      setShowAssignModal(false);
      setTaskTitle('');
      setNotes('');
    } finally {
      setIsAssigningTask(false);
    }
  };

  const openAssignTaskModal = () => {
    const initialClientId = clientId || clients[0]?.id || '';
    const activeMatters = matters.filter((matter) => matter.clientId === initialClientId && matter.status === 'active');
    setClientId(initialClientId);
    setMatterId((current) => activeMatters.some((matter) => matter.id === current) ? current : activeMatters[0]?.id || '');
    setShowAssignModal(true);
  };

  const activeSigningDocument = signingDocumentId ? documents.find((document) => document.id === signingDocumentId) : null;
  const activeSigningRequiresMockAadhaar = String(activeSigningDocument?.variables?.requiresEsign ?? '').toLowerCase() === 'true';

  return (
    <div className="p-6 space-y-6 w-full animate-page-fade">
      {/* Page header */}
      <PageHeader
        eyebrow={isBoss ? 'FIRM WORKFLOW · STATUS COLUMNS' : 'MY ASSIGNED WORK'}
        title={isBoss ? 'Workflow Kanban' : 'My Workflow'}
        subtitle={isBoss ? 'Track document status transitions from assignment, drafting, to partner review and client delivery.' : 'Follow your assigned matters from drafting through Partner review.'}
        actions={
          isBoss ? (
            <button
              onClick={openAssignTaskModal}
              className="flex items-center gap-2 px-4 py-2 bg-[#171717] hover:bg-[#262626] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Assign New Task</span>
            </button>
          ) : (
            <div className="px-3.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-2 bg-[#f5f5f5] text-[#525252] dark:bg-slate-800 dark:text-slate-300 border border-[#e5e5e5] dark:border-slate-700">
              <Lock className="w-3.5 h-3.5" />
              <span>Tasks are assigned by your Partner. Update the status as you progress through drafting.</span>
            </div>
          )
        }
      />

      {/* Kanban Grid */}
      {!isBoss && <p className="text-xs text-slate-500 sm:hidden">Swipe across to view each stage of your assigned work.</p>}
      <div role="region" aria-label={isBoss ? 'Workflow stages' : 'Your assigned tasks by workflow stage'} tabIndex={0} className="flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-6 items-start min-w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600">
        {columns.map((col) => {
          const columnTasks = visibleTasks.filter(t => {
            const clientRejected = t.latestClientApproval?.status === 'REJECTED';
            return col.id === 'rejected'
              ? clientRejected
              : !clientRejected && t.status === col.id;
          });
          return (
            <div
              key={col.id}
              className="w-[280px] min-w-[280px] shrink-0 snap-start rounded-xl border p-3 min-h-[480px] flex flex-col space-y-3"
              style={{
                backgroundColor: 'var(--color-stone-canvas)',
                borderColor: 'var(--color-stone-border)',
              }}
            >
              {/* Column Title */}
              <div className="flex items-center justify-between px-1 pb-2" style={{ borderBottom: '1px solid var(--color-stone-border)' }}>
                <span className="text-sm font-semibold capitalize" style={{ color: 'var(--color-ink-black)' }}>{col.label}</span>
                <span className="px-2 py-0.5 text-xs font-semibold rounded-full leading-none" style={{ backgroundColor: 'var(--color-pure-white)', color: 'var(--color-warm-gray)', border: '1px solid var(--color-stone-border)' }}>
                  {columnTasks.length}
                </span>
              </div>

              {/* Tasks List */}
              <div className="space-y-3 flex-1 overflow-y-auto max-h-[70vh] pr-1">
                {columnTasks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center px-2 space-y-1.5 text-[#a3a3a3] dark:text-slate-500">
                    <Clock className="w-5 h-5 stroke-[1.5] opacity-40" />
                    <span className="text-xs font-medium">No tasks in stage</span>
                  </div>
                ) : (
                  columnTasks.map((t) => {
                  const client = clients.find(c => c.id === t.clientId);
                  const isAssignedToMe = t.assigneeId === currentUser.id;
                  const canAdvance = isBoss || (isAssignedToMe && t.status !== 'under_review' && t.status !== 'approved' && t.status !== 'completed');
                  
                  const doc = documents.find(d => d.id === t.documentId);
                  const requiresMockAadhaar = String(doc?.variables?.requiresEsign ?? '').toLowerCase() === 'true';
                  const isCompletedSigned = signatureMap[t.id]?.status === 'COMPLETED' && doc && !!doc.pdfExportUrl;
                  const isSigningActive = signatureMap[t.id] && signatureMap[t.id]?.status !== 'CANCELLED' && signatureMap[t.id]?.status !== 'COMPLETED';
                  
                  return (
                    <div
                      key={t.id}
                      className="floating-artifact p-4 space-y-3 hover:border-[var(--color-stone-muted)] transition-colors duration-150 group cursor-pointer"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wide"
                            style={{
                              color: t.priority === 'urgent' ? '#b91c1c'
                                : t.priority === 'high' ? '#c2410c'
                                : 'var(--color-ash-gray)'
                            }}
                          >
                            {t.priority}
                          </span>
                          {t.documentId && <span title="Locked to Document"><Lock className="w-3 h-3" style={{ color: 'var(--color-ash-gray)' }} /></span>}
                        </div>
                        <h4 className="text-sm font-semibold leading-snug" style={{ color: 'var(--color-ink-black)' }}>
                          {t.title}
                        </h4>
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-450 dark:text-slate-500 font-light leading-normal">
                        <div className="flex items-center space-x-1.5">
                          <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                          <span>Client: <span className="font-normal text-slate-700 dark:text-slate-300">{client?.name || 'Unknown'}</span></span>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          <span>{t.assigneeId === t.assignedById && t.assigneeId === currentUser.id ? 'Handled by you' : 'Assignee'}: <span className="font-normal text-slate-700 dark:text-slate-300">{t.assigneeName}</span></span>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span className="font-mono">Due: {formatDate(t.dueDate)}</span>
                        </div>
                      </div>

                      {/* Notes snippet */}
                      {t.notes && (
                        <p className="text-xs text-slate-400 dark:text-slate-500 leading-normal border-t border-slate-100 dark:border-slate-800 pt-2 font-light line-clamp-2">
                          {t.notes}
                        </p>
                      )}
                      {/* Client Approval Status Box */}
                      {t.latestClientApproval && (
                        <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-2 text-[10px]">
                          <span className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1 shrink-0 whitespace-nowrap">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>Client Approval</span>
                          </span>
                          <span className={`px-2 py-0.5 rounded-full font-bold text-[9px] tracking-wide uppercase shrink-0 ${
                            t.latestClientApproval.status === 'ACCEPTED'
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                              : t.latestClientApproval.status === 'REJECTED'
                              ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                              : 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                          }`}>
                            {t.latestClientApproval.status}
                          </span>
                        </div>
                      )}

                      {t.latestClientApproval?.status === 'REJECTED' && (
                        <button
                          onClick={() => setReasonTask(t)}
                          className="w-full py-1.5 px-3 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-xl text-[11px] font-semibold cursor-pointer hover:bg-rose-100 dark:hover:bg-rose-900/40"
                        >
                          View Reason
                        </button>
                      )}

                      {/* Send to Client for Review Button (When Draft Ready) */}
                      {t.status === 'draft_ready' && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                          <button
                            onClick={() => handleSendToClient(t.id, t.documentId || undefined)}
                            disabled={sendingTaskId === t.id}
                            className="w-full py-1.5 px-3 bg-sky-50 dark:bg-sky-950/30 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 rounded-full text-[11px] font-bold flex items-center justify-center space-x-1.5 cursor-pointer hover:bg-sky-100 dark:hover:bg-sky-900/40 transition-colors disabled:opacity-50"
                          >
                            <Send className="w-3 h-3" />
                            <span>{sendingTaskId === t.id ? 'Sending PDF...' : 'Send to Client for Review'}</span>
                          </button>
                        </div>
                      )}

                      {/* Start Signing Process / Check Status / View Signed Document (Task with document) */}
                      {t.documentId && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                          {isCompletedSigned ? (
                            <div className="space-y-2">
                              <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center space-x-1.5 justify-center uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/40 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{signatureMap[t.id]?.isMock ? 'DEMO / MOCK Aadhaar e-Sign — FINAL SIGNED AGREEMENT' : 'FINAL SIGNED AGREEMENT'}</span>
                              </div>
                              <button
                                onClick={() => {
                                  selectDocument(t.documentId || null);
                                  setActiveTab('documents');
                                }}
                                className="w-full py-1.5 px-3 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl text-[11px] font-semibold flex items-center justify-center space-x-1.5 cursor-pointer shadow-xs transition-colors"
                              >
                                <span>View Document</span>
                              </button>
                            </div>
                          ) : isSigningActive ? (
                            <div className="space-y-2">
                              <button
                                onClick={() => setStatusModalRequest(signatureMap[t.id])}
                                className="w-full py-1.5 px-3 bg-blue-50/80 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer shadow-xs active:scale-[0.98]"
                              >
                                <span className="flex items-center gap-1.5 min-w-0">
                                  <Clock className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                                  <span className="truncate">Check Status</span>
                                </span>
                                <span className="text-[10px] bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-300 border border-blue-200 dark:border-blue-700 px-2 py-0.5 rounded-md font-mono font-bold shrink-0">
                                  {signatureMap[t.id]?.signers.filter((s: any) => s.status === 'SIGNED').length || 0}/{signatureMap[t.id]?.signers.length || 0} Signed
                                </span>
                              </button>
                            </div>
                          ) : (isBoss && t.status !== 'completed' && (t.status === 'approved' || t.latestClientApproval?.status === 'ACCEPTED') && !signatureMap[t.id]) ? (
                            <button
                              onClick={() => {
                                if (requiresMockAadhaar) {
                                  setMockAadhaarSignerName(client?.name || 'Authorized signer');
                                  setMockAadhaarModeChoice(null);
                                  setSigningTaskId(t.id);
                                  setSigningDocumentId(t.documentId || null);
                                  setSigningDocumentTitle(t.title);
                                  setSigningClientId(t.clientId);
                                } else {
                                  setSigningTaskId(t.id);
                                  setSigningDocumentId(t.documentId || null);
                                  setSigningDocumentTitle(t.title);
                                  setSigningClientId(t.clientId);
                                }
                              }}
                              className="w-full py-1.5 px-3 bg-sky-50 dark:bg-sky-950/30 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 rounded-full text-[11px] font-bold flex items-center justify-center space-x-1.5 cursor-pointer hover:bg-sky-100 dark:hover:bg-sky-900/40 transition-colors"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Start Signing Process</span>
                            </button>
                          ) : null}
                        </div>
                      )}


                      {/* Advance Button */}
                      {canAdvance && t.status !== 'completed' && t.status !== 'draft_ready' && (
                        <div className="flex justify-between items-center pt-1">
                          {isBoss && (
                            confirmDeleteTaskId === t.id ? (
                              <div className="flex items-center gap-1">
                                <button onClick={() => setConfirmDeleteTaskId(null)} className="text-[9px] text-slate-500 hover:underline cursor-pointer">Cancel</button>
                                <button
                                  onClick={async () => { setConfirmDeleteTaskId(null); setDeletingTaskId(t.id); await deleteTask(t.id); setDeletingTaskId(null); }}
                                  disabled={deletingTaskId === t.id}
                                  className="px-2 py-0.5 bg-rose-600 text-white rounded text-[9px] font-semibold cursor-pointer"
                                >Delete</button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setConfirmDeleteTaskId(t.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded cursor-pointer"
                                title="Delete Task"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )
                          )}
                          {!isBoss && <span />}
                          <button
                            onClick={() => {
                              const statusOrder: TaskStatus[] = ['assigned', 'in_progress', 'draft_ready', 'under_review', 'approved', 'completed'];
                              const currentIndex = statusOrder.indexOf(t.status);
                              if (currentIndex !== -1 && currentIndex < statusOrder.length - 1) {
                                updateTaskStatus(t.id, statusOrder[currentIndex + 1]);
                              }
                            }}
                            className="p-1 rounded-full bg-mist-gray hover:bg-ink-black hover:text-white dark:bg-slate-900 dark:hover:bg-paper-white dark:hover:text-ink-black text-slate-500 transition-colors cursor-pointer"
                            title="Move to Next State"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                }))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Signature Config Modal */}
      {reasonTask && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Client Rejection Reason</h3>
              <button onClick={() => setReasonTask(null)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{reasonTask.latestClientApproval?.rejectionReason || 'No reason provided.'}</p>
            <button onClick={() => setReasonTask(null)} className="w-full rounded-lg bg-slate-900 dark:bg-blue-600 text-white py-2 text-sm font-semibold cursor-pointer">Close</button>
          </div>
        </div>
      )}

      {/* Signature Config Modal */}
      {signingTaskId && signingDocumentId && activeSigningRequiresMockAadhaar && mockAadhaarModeChoice === null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="mb-5">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Choose Signature Process</h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Select a signing method for this agreement.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => setMockAadhaarModeChoice('DIGITAL')} className="rounded-xl border border-blue-300 bg-blue-50 p-4 text-left hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/40 dark:hover:bg-blue-900/50">
                <span className="block font-semibold text-blue-800 dark:text-blue-200">Digital Signature</span>
                <span className="mt-1 block text-xs leading-5 text-slate-600 dark:text-slate-300">Continue with the existing Aadhaar e-sign process.</span>
              </button>
              <button type="button" onClick={() => setMockAadhaarModeChoice('MANUAL')} className="rounded-xl border border-slate-300 p-4 text-left hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
                <span className="block font-semibold text-slate-800 dark:text-slate-100">Manual Signature</span>
                <span className="mt-1 block text-xs leading-5 text-slate-600 dark:text-slate-300">Configure signers, send no signing emails, and let the Partner record offline signatures.</span>
              </button>
            </div>
            <button type="button" onClick={() => { setSigningTaskId(null); setSigningDocumentId(null); setMockAadhaarModeChoice(null); }} className="mt-5 rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">Cancel</button>
          </div>
        </div>
      )}
      {signingTaskId && signingDocumentId && activeSigningRequiresMockAadhaar && mockAadhaarModeChoice === 'DIGITAL' ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs">
          <MockAadhaarEsignFlow
            signerName={mockAadhaarSignerName}
            onVerified={async (record, aadhaarNumber, otp) => {
              const signingClient = clients.find((client) => client.id === signingClientId);
              if (!signingTaskId || !signingDocumentId || !signingClient?.contactEmail) {
                showToast('A client email is required before mock signing can continue.', 'error');
                return;
              }
              try {
                const result = await dataRepository.verifyMockAadhaar({ taskId: signingTaskId, documentId: signingDocumentId, signerName: record.signerName, signerEmail: signingClient.contactEmail, clientId: signingClient.id, aadhaarNumber, otp });
                showToast(`DEMO / MOCK Aadhaar e-Sign completed (${result.data?.mockReference || record.certificateReference}).`, 'success');
                const request = await dataRepository.getSignatureRequestForDocument(signingDocumentId);
                setSignatureMap((previous) => ({ ...previous, [signingTaskId]: request }));
                setSigningTaskId(null);
                setSigningDocumentId(null);
                setMockAadhaarSignerName('');
              } catch (error: any) {
                showToast(error?.message || 'Mock signing failed.', 'error');
              }
            }}
            onCancel={() => { setSigningTaskId(null); setSigningDocumentId(null); setMockAadhaarSignerName(''); setMockAadhaarModeChoice(null); }}
          />
        </div>
      ) : null}
      {signingTaskId && signingDocumentId && (!activeSigningRequiresMockAadhaar || mockAadhaarModeChoice === 'MANUAL') && (
        <SignatureConfigModal
          taskId={signingTaskId}
          documentId={signingDocumentId}
          documentTitle={signingDocumentTitle}
          users={users}
          client={clients.find((c) => c.id === signingClientId) || null}
          onClose={() => { setSigningTaskId(null); setSigningDocumentId(null); }}
          onSuccess={(tid?: string, did?: string) => {
            const targetTaskId = tid || signingTaskId;
            const targetDocId = did || signingDocumentId;
            if (targetDocId && targetTaskId) {
              dataRepository.getSignatureRequestForDocument(targetDocId).then((req) => {
                if (req) {
                  setSignatureMap((prev) => ({ ...prev, [targetTaskId]: req }));
                }
              });
            }
          }}
          showToast={showToast}
          initialSigningMode={activeSigningRequiresMockAadhaar ? 'MANUAL' : 'DIGITAL'}
          hideSigningModeSelector={activeSigningRequiresMockAadhaar}
        />
      )}

      {/* Assign Task Modal */}
      {showAssignModal && isBoss && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md max-h-[calc(100vh-2rem)] overflow-y-auto border border-slate-150 dark:border-slate-850 rounded-[24px] bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-semibold serif-heading text-ink-black dark:text-paper-white">
                Assign Document Task
              </h3>
              <button 
                onClick={() => setShowAssignModal(false)} 
                className="text-slate-400 hover:text-ink-black dark:hover:text-white p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Task Title</label>
                <input
                  type="text"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="e.g. Draft TechCorp Service Agreement"
                  className="w-full input-composer"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Legal Template</label>
                <select
                  value={templateId}
                  onChange={(e) => {
                    setTemplateId(e.target.value);
                  }}
                  className="w-full input-composer text-xs py-2"
                >
                  <option value="">-- Choose Legal Template --</option>
                  {assignableTemplates.map(t => (
                    <option key={t.id} value={t.id}>{t.name} ({t.category})</option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Client</label>
                  <button
                    type="button"
                    onClick={() => setShowNewClientForm(!showNewClientForm)}
                    className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-medium cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{showNewClientForm ? 'Select Existing' : 'Add New Client'}</span>
                  </button>
                </div>

                {showNewClientForm ? (
                  <div className="p-3.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/20 space-y-2.5 animate-fadeIn">
                    <div className="text-[11px] font-semibold text-blue-900 dark:text-blue-300">
                      Quick Add Client & Retainer Matter
                    </div>
                    <div>
                      <input
                        type="text"
                        placeholder="Client Full Name / Entity *"
                        required
                        value={newClientName}
                        onChange={(e) => setNewClientName(e.target.value)}
                        className="w-full input-composer text-xs py-1.5"
                      />
                      {newClientNameError && (
                        <p className="text-[10px] text-red-650 dark:text-red-400 mt-0.5">{newClientNameError}</p>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <input
                          type="email"
                          placeholder="Contact Email *"
                          required
                          value={newClientEmail}
                          onChange={(e) => setNewClientEmail(e.target.value)}
                          className="w-full input-composer text-xs py-1.5"
                        />
                        {newClientEmailError && (
                          <p className="text-[10px] text-red-650 dark:text-red-400 mt-0.5">{newClientEmailError}</p>
                        )}
                      </div>
                      <div>
                        <input
                          type="tel"
                          placeholder="Contact Phone *"
                          required
                          value={newClientPhone}
                          onChange={(e) => setNewClientPhone(e.target.value)}
                          className="w-full input-composer text-xs py-1.5"
                        />
                        {newClientPhoneError && (
                          <p className="text-[10px] text-red-650 dark:text-red-400 mt-0.5">{newClientPhoneError}</p>
                        )}
                      </div>
                    </div>
                    <div>
                      <input
                        type="text"
                        placeholder="Initial Matter Title (e.g. Corporate Lease Diligence)"
                        value={newMatterTitle}
                        onChange={(e) => setNewMatterTitle(e.target.value)}
                        className="w-full input-composer text-xs py-1.5"
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowNewClientForm(false)}
                        className="px-3 py-1 rounded-full text-xs font-medium text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleQuickCreateClient}
                        disabled={isCreatingClient}
                        className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50"
                      >
                        {isCreatingClient ? 'Creating...' : 'Save & Select Client'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <select
                    value={clientId}
                    onChange={(e) => {
                      const cId = e.target.value;
                      setClientId(cId);
                      const matching = matters.filter(m => m.clientId === cId && m.status === 'active');
                      setMatterId(matching[0]?.id || '');
                    }}
                    className="w-full input-composer text-xs py-2"
                  >
                    <option value="">-- Choose Client --</option>
                    {clients.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Matter</label>
                <select
                  aria-label="Select Matter"
                  value={matterId}
                  onChange={(e) => setMatterId(e.target.value)}
                  disabled={!clientId || !matters.some(matter => matter.clientId === clientId && matter.status === 'active')}
                  className="w-full input-composer text-xs py-2 disabled:opacity-60"
                >
                  <option value="">-- Choose Matter --</option>
                  {matters.filter(matter => matter.clientId === clientId && matter.status === 'active').map(matter => (
                    <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>
                  ))}
                </select>
                {clientId && !matters.some(matter => matter.clientId === clientId && matter.status === 'active') && <p className="mt-1 text-[11px] text-amber-600">This client has no active matters. Add a matter before assigning the task.</p>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">Assign To</label>
                  <select
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    className="w-full input-composer text-sm py-2"
                  >
                    <option value="">-- Choose Associate Lawyer --</option>
                    {canAssignToSelf && <option value={currentUser.id}>Handle myself — {currentUser.name}</option>}
                    {assignableLawyers.map(u => (
                      <option key={u.id} value={u.id}>{u.name} ({u.title})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full input-composer text-sm py-2 capitalize"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">Target Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full input-composer text-sm py-2"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">Additional Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Enter notes/requirements..."
                  className="w-full input-composer text-sm h-16 resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                onClick={() => setShowAssignModal(false)}
                className="btn-ghost text-sm rounded-full flex-1 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateTask}
                disabled={isAssigningTask}
                className="btn-filled text-sm rounded-full flex-1 cursor-pointer disabled:opacity-50"
              >
                {isAssigningTask ? 'Assigning...' : 'Assign Task'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Center Modal for Check Status Details */}
      {statusModalRequest && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md border border-slate-150 dark:border-slate-850 rounded-[24px] bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-semibold serif-heading text-ink-black dark:text-paper-white">
                  Signature Tracker
                </h3>
                <p className="text-xs text-slate-400 font-medium">
                  {(() => {
                    const docForModal = documents.find(d => d.id === statusModalRequest.documentId);
                    return docForModal ? docForModal.title : 'Document signing status';
                  })()}
                </p>
              </div>
              <button 
                onClick={() => setStatusModalRequest(null)} 
                className="text-slate-400 hover:text-ink-black dark:hover:text-white p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto pr-1">
              <SignatureStatusBadge
                signatureRequest={statusModalRequest}
                compact={false}
                isBoss={isBoss}
                onSignerEmailUpdated={(updatedReq) => {
                  setStatusModalRequest(updatedReq);
                  setSignatureMap((prev) => ({
                    ...prev,
                    [updatedReq.taskId]: updatedReq
                  }));
                }}
                onManualSignerUpdated={(updatedReq) => {
                  setStatusModalRequest(updatedReq);
                  setSignatureMap((prev) => ({ ...prev, [updatedReq.taskId]: updatedReq }));
                }}
              />
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setStatusModalRequest(null)}
                className="w-full py-2 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
