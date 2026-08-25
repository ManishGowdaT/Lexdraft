import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { validatePhone, validateEmailSyntax, normalizePhone } from '../../utils/validation';
import { SignatureConfigModal } from '../signatures/SignatureConfigModal';
import { SignatureStatusBadge } from '../signatures/SignatureStatusBadge';
import { dataRepository } from '../../services/dataRepository';
import { SignatureRequest } from '../../types';
import {
  Kanban as KanbanIcon,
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
import { TaskStatus, TaskPriority } from '../../types';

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
  const [sendingTaskId, setSendingTaskId] = useState<string | null>(null);
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);
  const [confirmDeleteTaskId, setConfirmDeleteTaskId] = useState<string | null>(null);
  const [signingTaskId, setSigningTaskId] = useState<string | null>(null);
  const [signingDocumentId, setSigningDocumentId] = useState<string | null>(null);
  const [signingDocumentTitle, setSigningDocumentTitle] = useState<string>('');
  const [signingClientId, setSigningClientId] = useState<string | null>(null);
  // signatureMap: taskId -> SignatureRequest
  const [signatureMap, setSignatureMap] = useState<Record<string, SignatureRequest | null>>({});
  const [expandedStatusTaskId, setExpandedStatusTaskId] = useState<string | null>(null);
  const [statusModalRequest, setStatusModalRequest] = useState<SignatureRequest | null>(null);

  const [templateId, setTemplateId] = useState(templates[0]?.id || '');
  const [clientId, setClientId] = useState('');
  const [matterId, setMatterId] = useState('');
  const [assigneeId, setAssigneeId] = useState(users.find(u => u.role === 'employee')?.id || '');
  const [priority, setPriority] = useState<TaskPriority>('high');
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');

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

  const columns: { id: TaskStatus; label: string; color: string }[] = [
    { id: 'assigned', label: 'Assigned', color: isDark ? 'bg-slate-900 border-slate-800' : 'bg-[#EEF1F4] border-[#E2E7ED]' },
    { id: 'in_progress', label: 'In Progress', color: isDark ? 'bg-slate-900 border-slate-800' : 'bg-[#EEF1F4] border-[#E2E7ED]' },
    { id: 'draft_ready', label: 'Draft Ready', color: isDark ? 'bg-slate-900 border-slate-800' : 'bg-[#EEF1F4] border-[#E2E7ED]' },
    { id: 'under_review', label: 'Under Review', color: isDark ? 'bg-slate-900 border-slate-800' : 'bg-[#EEF1F4] border-[#E2E7ED]' },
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

  const handleCreateTask = () => {
    if (!isBoss) {
      showToast('Task assignment is restricted to Senior Partners', 'warning');
      return;
    }
    if (!taskTitle.trim()) {
      showToast('Please enter a task title.', 'warning');
      return;
    }
    if (!templateId || !clientId || !matterId || !assigneeId) {
      showToast('Please select a template, client, matter, and assignee.', 'warning');
      return;
    }
    assignTask({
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
    setShowAssignModal(false);
    setTaskTitle('');
    setNotes('');
  };

  return (
    <div className="p-6 space-y-6 w-full animate-page-fade">
      {/* Page header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--color-stone-border)' }}>
        <div className="space-y-1">
          <p className="text-[11px] uppercase tracking-[0.09em] font-semibold" style={{ color: 'var(--color-ash-gray)' }}>Firm Workflow · Status Columns</p>
          <h1 className="text-[28px] font-semibold tracking-tight leading-tight" style={{ color: 'var(--color-ink-black)', fontFamily: 'Inter, system-ui, sans-serif' }}>
            Workflow Kanban
          </h1>
          <p className="text-sm" style={{ color: 'var(--color-warm-gray)' }}>
            Track document status transitions from assignment, drafting, to partner review and client delivery.
          </p>
        </div>

        {isBoss ? (
          <button
            onClick={() => setShowAssignModal(true)}
            className="btn-filled text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Assign New Task</span>
          </button>
        ) : (
          <div className="px-4 py-2 rounded-full text-xs font-medium flex items-center gap-2" style={{ backgroundColor: 'var(--color-paper-mist)', color: 'var(--color-warm-gray)', border: '1px solid var(--color-stone-border)' }}>
            <Lock className="w-3.5 h-3.5" />
            <span>Task creation restricted to Partners</span>
          </div>
        )}
      </div>

      {/* Kanban Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-5 items-start">
        {columns.map((col) => {
          const columnTasks = tasks.filter(t => t.status === col.id);
          return (
          <div
              key={col.id}
              className="rounded-xl border p-3 min-h-[480px] flex flex-col space-y-3"
              style={{
                backgroundColor: 'var(--color-stone-canvas)',
                borderColor: 'var(--color-stone-border)',
              }}
            >
              {/* Column Title */}
              <div className="flex items-center justify-between px-1 pb-2" style={{ borderBottom: '1px solid var(--color-stone-border)' }}>
                <span className="text-xs font-semibold capitalize" style={{ color: 'var(--color-ink-black)' }}>{col.label}</span>
                <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full leading-none" style={{ backgroundColor: 'var(--color-pure-white)', color: 'var(--color-warm-gray)', border: '1px solid var(--color-stone-border)' }}>
                  {columnTasks.length}
                </span>
              </div>

              {/* Tasks List */}
              <div className="space-y-3 flex-1 overflow-y-auto max-h-[70vh] pr-1">
                {columnTasks.map((t) => {
                  const client = clients.find(c => c.id === t.clientId);
                  const isAssignedToMe = t.assigneeId === currentUser.id;
                  const canAdvance = isBoss || (isAssignedToMe && t.status !== 'under_review' && t.status !== 'approved' && t.status !== 'completed');
                  
                  const doc = documents.find(d => d.id === t.documentId);
                  const isCompletedSigned = signatureMap[t.id]?.status === 'COMPLETED' && doc && !!doc.pdfExportUrl;
                  const isSigningActive = signatureMap[t.id] && signatureMap[t.id]?.status !== 'CANCELLED' && signatureMap[t.id]?.status !== 'COMPLETED';
                  
                  return (
                    <div
                      key={t.id}
                      className="floating-artifact p-4 space-y-3 hover:border-[var(--color-stone-muted)] transition-colors duration-150 group cursor-pointer"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-semibold uppercase tracking-wide"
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
                        <h4 className="text-xs font-semibold leading-snug" style={{ color: 'var(--color-ink-black)' }}>
                          {t.title}
                        </h4>
                      </div>

                      <div className="space-y-1.5 text-[10px] text-slate-450 dark:text-slate-500 font-light leading-normal">
                        <div className="flex items-center space-x-1.5">
                          <Briefcase className="w-3 h-3 text-slate-400" />
                          <span>Client: <span className="font-normal text-slate-700 dark:text-slate-300">{client?.name || 'Unknown'}</span></span>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          <User className="w-3 h-3 text-slate-400" />
                          <span>Lawyer: <span className="font-normal text-slate-700 dark:text-slate-300">{t.assigneeName}</span></span>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          <span className="font-mono">Due: {formatDate(t.dueDate)}</span>
                        </div>
                      </div>

                      {/* Notes snippet */}
                      {t.notes && (
                        <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-normal border-t border-slate-100 dark:border-slate-800 pt-2 font-light line-clamp-2">
                          {t.notes}
                        </p>
                      )}
                      {/* Client Approval Status Box */}
                      {t.latestClientApproval && (
                        <div className="flex items-center justify-between border-t border-[var(--color-ash)] pt-2 text-[10px]">
                          <span className="text-[var(--color-steel)] font-medium flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" />
                            <span>Client Approval:</span>
                          </span>
                          <span className={`px-2 py-0.5 rounded-full font-bold text-[9px] tracking-wide uppercase ${
                            t.latestClientApproval.status === 'ACCEPTED'
                              ? 'bg-[var(--color-soft-mint)] text-[var(--color-vivid-green)] border border-[var(--color-ash)]'
                              : t.latestClientApproval.status === 'REJECTED'
                              ? 'bg-purple-50 dark:bg-purple-950/20 text-[var(--color-lavender)] border border-[var(--color-ash)]'
                              : 'bg-amber-50 dark:bg-amber-950/20 text-[var(--color-tangerine)] border border-[var(--color-ash)]'
                          }`}>
                            {t.latestClientApproval.status}
                          </span>
                        </div>
                      )}

                      {/* Send to Client for Review Button (When Draft Ready) */}
                      {t.status === 'draft_ready' && (
                        <div className="pt-2 border-t border-[var(--color-ash)]">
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
                        <div className="pt-2 border-t border-[var(--color-ash)] space-y-2">
                          {isCompletedSigned ? (
                            <div className="space-y-2">
                              <div className="text-[10px] font-bold text-[var(--color-vivid-green)] flex items-center space-x-1.5 justify-center uppercase tracking-wider bg-[var(--color-soft-mint)] py-1.5 rounded-md border border-[var(--color-ash)]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>FINAL SIGNED AGREEMENT</span>
                              </div>
                              <button
                                onClick={() => {
                                  selectDocument(t.documentId || null);
                                  setActiveTab('documents');
                                }}
                                className="w-full py-1.5 px-3 btn-action-outlined text-[11px] font-semibold flex items-center justify-center space-x-1.5 cursor-pointer"
                              >
                                <span>View Document</span>
                              </button>
                            </div>
                          ) : isSigningActive ? (
                            <div className="space-y-2">
                              <button
                                onClick={() => setStatusModalRequest(signatureMap[t.id])}
                                className="w-full py-1.5 px-3 btn-action-outlined text-[11px] font-semibold flex items-center justify-between cursor-pointer"
                              >
                                <span className="flex items-center gap-1.5">
                                  <Clock className="w-3.5 h-3.5 text-[var(--color-tangerine)]" />
                                  <span>Check Status</span>
                                </span>
                                <span className="text-[10px] bg-[var(--color-paper-mist)] text-[var(--color-charcoal)] border border-[var(--color-ash)] px-1.5 py-0.5 rounded font-mono font-bold">
                                  {signatureMap[t.id]?.signers.filter((s) => s.status === 'SIGNED').length}/{signatureMap[t.id]?.signers.length} Signed
                                </span>
                              </button>
                            </div>
                          ) : (isBoss && t.status !== 'completed' && (t.status === 'approved' || t.latestClientApproval?.status === 'ACCEPTED') && !signatureMap[t.id]) ? (
                            <button
                              onClick={() => {
                                setSigningTaskId(t.id);
                                setSigningDocumentId(t.documentId || null);
                                setSigningDocumentTitle(t.title);
                                setSigningClientId(t.clientId);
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
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Signature Config Modal */}
      {signingTaskId && signingDocumentId && (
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
        />
      )}

      {/* Assign Task Modal */}
      {showAssignModal && isBoss && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md border border-slate-150 dark:border-slate-850 rounded-[24px] bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-6">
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
                  onChange={(e) => setTemplateId(e.target.value)}
                  className="w-full input-composer text-xs py-2"
                >
                  {templates.filter(t => t.status === 'active').map(t => (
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

              {!showNewClientForm && (
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Select Matter</label>
                  <select
                    value={matterId}
                    onChange={(e) => setMatterId(e.target.value)}
                    className="w-full input-composer text-xs py-2"
                  >
                    <option value="">-- Choose Matter --</option>
                    {matters.filter(m => m.clientId === clientId && m.status === 'active').map(m => (
                      <option key={m.id} value={m.id}>{m.title} ({m.matterCode})</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Associate Lawyer</label>
                  <select
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    className="w-full input-composer text-xs py-2"
                  >
                    {users.filter(u => u.role === 'employee').map(u => (
                      <option key={u.id} value={u.id}>{u.name} ({u.title})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full input-composer text-xs py-2 capitalize"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Target Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full input-composer text-xs py-2"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Additional Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Enter notes/requirements..."
                  className="w-full input-composer text-xs h-16 resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                onClick={() => setShowAssignModal(false)}
                className="btn-ghost text-xs rounded-full flex-1 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateTask}
                className="btn-filled text-xs rounded-full flex-1 cursor-pointer"
              >
                Assign Task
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
                <p className="text-[10px] text-slate-400 font-medium">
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
                onSignerEmailUpdated={(updatedReq) => {
                  setStatusModalRequest(updatedReq);
                  setSignatureMap((prev) => ({
                    ...prev,
                    [updatedReq.taskId]: updatedReq
                  }));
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
