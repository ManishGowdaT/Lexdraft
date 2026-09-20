import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  Sparkles,
  Briefcase,
  AlertTriangle,
  FileCheck2,
  MapPin,
  X
} from 'lucide-react';
import { DocumentDeliveryDetails, TaskPriority } from '../../types';
import { dataRepository } from '../../services/dataRepository';
import { PageHeader } from '../common/PageHeader';
import { StatCard } from '../common/StatCard';
import { LEASE_AGREEMENT_TEMPLATE_ID } from '../../config/agreements/leaseAgreementConfig';

export const EmployeeDashboard: React.FC = () => {
  const {
    currentUser,
    documents,
    tasks,
    setActiveTab,
    setSelectedDocumentId,
    selectDocument,
    submitDocumentForReview,
    approveDocument,
    rejectDocument,
    markDocumentDelivered,
    theme,
    clients,
    setSelectedTaskId,
    templates,
    setSelectedTemplateId
    ,showToast
  } = useApp();

  const isDark = theme === 'dark';
  const isBoss = currentUser.role === 'boss';

  const [activeKpi, setActiveKpi] = useState<'draft' | 'under_review' | 'approved'>('draft');
  const [deliveryDocumentId, setDeliveryDocumentId] = useState<string | null>(null);
  const [deliveryDetails, setDeliveryDetails] = useState<DocumentDeliveryDetails | null>(null);
  const [deliveryLoading, setDeliveryLoading] = useState(false);
  const [deliveryUpdating, setDeliveryUpdating] = useState(false);

  // Partner sees all firm items, lawyers see only their own assigned items
  const myTasks = isBoss
    ? tasks.filter(t => t.status !== 'completed')
    : tasks.filter(t =>
        t.assigneeId === currentUser.id &&
        ['assigned', 'in_progress', 'draft_ready'].includes(t.status)
      );

  const myDraftDocs = isBoss 
    ? documents.filter(d => d.status === 'draft') 
    : documents.filter(d => d.authorId === currentUser.id && d.status === 'draft');

  const myUnderReviewDocs = isBoss 
    ? documents.filter(d => d.status === 'under_review') 
    : documents.filter(d => d.authorId === currentUser.id && d.status === 'under_review');

  const myApprovedDocs = isBoss 
    ? documents.filter(d => d.status === 'approved') 
    : documents.filter(d => d.authorId === currentUser.id && d.status === 'approved');

  const myExpiringDocs = myApprovedDocs.filter(d => {
    if (!d.expiryDate) return false;
    const diffTime = new Date(d.expiryDate).getTime() - new Date().getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays <= 30 && diffDays > 0;
  });

  const getUrgencyBadge = (priority: TaskPriority) => {
    switch (priority) {
      case 'urgent':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase flex items-center gap-1" style={{ backgroundColor: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5' }}><AlertTriangle className="w-2.5 h-2.5" /><span>URGENT</span></span>;
      case 'high':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase" style={{ backgroundColor: '#ffedd5', color: '#c2410c', border: '1px solid #fed7aa' }}>HIGH</span>;
      case 'medium':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase" style={{ backgroundColor: 'var(--color-paper-mist)', color: 'var(--color-warm-gray)', border: '1px solid var(--color-stone-border)' }}>MEDIUM</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase" style={{ backgroundColor: 'var(--color-paper-mist)', color: 'var(--color-ash-gray)', border: '1px solid var(--color-stone-border)' }}>LOW</span>;
    }
  };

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

  const displayedDocs = activeKpi === 'draft' 
    ? myDraftDocs 
    : activeKpi === 'under_review' 
      ? myUnderReviewDocs 
      : myApprovedDocs;

  const openDeliveryDetails = async (documentId: string) => {
    setDeliveryDocumentId(documentId);
    setDeliveryDetails(null);
    setDeliveryLoading(true);
    try {
      setDeliveryDetails(await dataRepository.getDocumentDelivery(documentId));
    } catch (error: any) {
      setDeliveryDocumentId(null);
      console.error('Failed to load delivery details:', error);
    } finally {
      setDeliveryLoading(false);
    }
  };

  const formatDeliveryOption = (option: string) => option.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
  const formatMoney = (paise: number, currency = 'INR') => new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(paise / 100);
  const formatDeliveryDate = (date: string) => new Date(date).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  const nextMockDeliveryStatus = (status: string) => ({
    PAID: 'SCHEDULED',
    SCHEDULED: 'OUT_FOR_DELIVERY',
    OUT_FOR_DELIVERY: 'DELIVERED'
  } as Record<string, string>)[status];
  const canCancelMockDelivery = (status: string) => ['PAYMENT_PENDING', 'PAID', 'SCHEDULED'].includes(status);
  const updateMockDeliveryStatus = async (status: string) => {
    if (!deliveryDocumentId || !isBoss) return;
    setDeliveryUpdating(true);
    try {
      await dataRepository.updateDocumentDeliveryStatus(deliveryDocumentId, status);
      setDeliveryDetails(await dataRepository.getDocumentDelivery(deliveryDocumentId));
      showToast(`Mock delivery status updated to ${formatDeliveryOption(status)}.`, 'success');
    } catch (error: any) {
      showToast(error?.response?.data?.message || error?.message || 'Failed to update delivery status.', 'error');
    } finally {
      setDeliveryUpdating(false);
    }
  };
  return (
    <div className="p-6 space-y-6 w-full animate-page-fade">
      {/* Page header */}
      <PageHeader
        eyebrow={isBoss ? 'PARTNER WORKBENCH' : 'LAWYER WORKBENCH'}
        title={currentUser.name}
        subtitle={
          isBoss
            ? `${myTasks.length} active cases firm-wide under oversight.`
            : `Working on ${myTasks.filter(t => t.status !== 'completed').length} active cases. Use templates to draft agreements.`
        }
      />

      {myExpiringDocs.length > 0 && (
        <div
          className="rounded-xl border p-4 space-y-2"
          style={{ backgroundColor: '#fffbeb', borderColor: '#fde68a' }}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" style={{ color: '#b45309' }} />
            <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#b45309' }}>
              Agreements Expiring Soon ({myExpiringDocs.length})
            </h2>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: '#92400e' }}>
            {isBoss ? (
              <>Renew these agreements from the Vault: {myExpiringDocs.map(d => `"${d.title}"`).join(', ')}.</>
            ) : (
              <>Contact the Senior Partner to authorize renewal for: {myExpiringDocs.map(d => `"${d.title}"`).join(', ')}.</>
            )}
          </p>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard
          title="Assigned Cases"
          value={myTasks.length}
          subtitle={isBoss ? 'Firm-wide active tasks' : 'Pending partner review'}
          icon={Clock}
          onClick={() => setActiveTab('workflow')}
        />
        <StatCard
          title="Active Drafts"
          value={myDraftDocs.length}
          subtitle={isBoss ? 'All drafts in progress' : 'Auto-saved versions'}
          icon={FileText}
          onClick={() => setActiveTab('documents')}
        />
        <StatCard
          title="Under Review"
          value={myUnderReviewDocs.length}
          subtitle={isBoss ? 'Awaiting your approval' : 'Submitted to Partner'}
          icon={AlertCircle}
          attentionNeeded={myUnderReviewDocs.length > 0}
          iconColor="text-rose-500"
          onClick={() => setActiveTab('workflow')}
        />
        <StatCard
          title="Approved & Sealed"
          value={myApprovedDocs.length}
          subtitle={isBoss ? 'Approved documents' : 'Ready for delivery'}
          icon={CheckCircle2}
          iconColor="text-emerald-500"
          onClick={() => setActiveTab('documents')}
        />
      </div>

      {/* Main Grid: Cases & Urgency Requirements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left: Assigned Cases & Urgency */}
        <div className="floating-artifact space-y-6">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-xl serif-heading font-normal text-ink-black dark:text-paper-white flex items-center space-x-2">
                <Briefcase className="w-4 h-4 text-slate-400" />
                <span>
                  {isBoss ? `Firm-wide Assigned Cases (${myTasks.length})` : `Assigned Cases & Instructions (${myTasks.length})`}
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-1 font-light">
                {isBoss ? 'Active case files allocated to legal associates' : 'Agreements assigned to you for drafting by Rajesh Varma'}
              </p>
            </div>
            <button
              onClick={() => setActiveTab('workflow')}
              className="text-xs text-slate-500 hover:text-ink-black dark:hover:text-white font-medium"
            >
              Kanban
            </button>
          </div>

          <div className="space-y-4">
            {myTasks.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-mist-gray dark:bg-slate-900/30 text-slate-400 text-xs font-light">
                No pending assigned cases.
              </div>
            ) : (
              myTasks.map((t) => (
                <div key={t.id} className="p-4 rounded-2xl border border-slate-100 dark:border-slate-800 bg-mist-gray/30 dark:bg-slate-900/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-ink-black dark:text-paper-white">{t.title}</span>
                    {getUrgencyBadge(t.priority)}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-450 dark:text-slate-400">
                    <div>Client: <strong className="font-medium text-slate-600 dark:text-slate-300">{clients.find(c => c.id === t.clientId)?.name || 'Unknown'}</strong></div>
                    <div>Target Due Date: <span className="font-mono">{formatDate(t.dueDate)}</span></div>
                    {isBoss && (
                      <div className="col-span-2">Assignee: <span className="font-medium text-slate-600 dark:text-slate-300">{t.assigneeName}</span></div>
                    )}
                  </div>

                  {t.requirements && (
                    <div className="p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-100 dark:border-slate-900 text-[11px] space-y-1">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Instructions</span>
                      <p className="text-slate-605 dark:text-slate-400 font-light leading-normal">{t.requirements}</p>
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <button
                      onClick={() => {
                        if (t.documentId) {
                          void selectDocument(t.documentId);
                          setActiveTab('documents');
                        } else {
                          setSelectedTaskId(t.id);
                          setSelectedTemplateId(t.templateId);
                          if (t.templateId === 'tpl_house_rental' || t.templateId === 'tpl_rental') {
                            setActiveTab('house_rental_wizard');
                          } else if (t.templateId === 'tpl_agreement_of_sale') {
                            setActiveTab('agreement_of_sale_wizard');
                          } else if (t.templateId === 'tpl_release_deed') {
                            setActiveTab('release_deed_wizard');
                          } else if (t.templateId === 'tpl_gift_deed') {
                            setActiveTab('gift_deed_wizard');
                          } else if (t.templateId === LEASE_AGREEMENT_TEMPLATE_ID) {
                            setActiveTab('lease_agreement_wizard');
                          } else if (templates.find(template => template.id === t.templateId)?.documentType === 'special_power_of_attorney') {
                            setActiveTab('special_power_of_attorney_wizard');
                          } else {
                            setActiveTab('document_generator');
                          }
                        }
                      }}
                      className="px-3.5 py-1.5 bg-ink-black hover:opacity-90 dark:bg-paper-white text-paper-white dark:text-ink-black rounded-full text-[11px] font-medium transition-transform active:scale-95 flex items-center space-x-1"
                    >
                      <span>{t.documentId ? 'Open in Vault' : 'Draft Document'}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Draft Documents */}
        <div className="floating-artifact space-y-6">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-xl serif-heading font-normal text-ink-black dark:text-paper-white flex items-center space-x-2">
                <FileText className="w-4 h-4 text-slate-400" />
                <span>
                  {activeKpi === 'draft' && `Active Draft Documents (${myDraftDocs.length})`}
                  {activeKpi === 'under_review' && `Documents Under Review (${myUnderReviewDocs.length})`}
                  {activeKpi === 'approved' && `Approved & Sealed Documents (${myApprovedDocs.length})`}
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-1 font-light">
                {activeKpi === 'draft' && 'Drafts saved in your workspace awaiting review submission'}
                {activeKpi === 'under_review' && 'Agreements awaiting feedback or partner signature'}
                {activeKpi === 'approved' && 'Final approved documents ready for client delivery'}
              </p>
            </div>
            <button
              onClick={() => setActiveTab('documents')}
              className="text-xs text-slate-500 hover:text-ink-black dark:hover:text-white font-medium"
            >
              Open Vault
            </button>
          </div>

          <div className="space-y-4">
            {displayedDocs.length === 0 ? (
              <div className="p-12 text-center rounded-2xl bg-mist-gray dark:bg-slate-900/30">
                <FileCheck2 className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {activeKpi === 'draft' && 'No active drafts in workspace'}
                  {activeKpi === 'under_review' && 'No documents under review'}
                  {activeKpi === 'approved' && 'No approved documents'}
                </p>
                {activeKpi === 'draft' && (
                  <button
                    onClick={() => {
                      setSelectedTemplateId(null);
                      setActiveTab('document_generator');
                    }}
                    className="mt-3 btn-filled text-xs"
                  >
                    Generate Document
                  </button>
                )}
              </div>
            ) : (
              displayedDocs.map((doc) => (
                <div key={doc.id} className="p-4 rounded-2xl border border-slate-100 dark:border-slate-800 bg-mist-gray/30 dark:bg-slate-900/30 flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-ink-black dark:text-paper-white">{doc.title}</p>
                    <p className="text-xs text-slate-450 dark:text-slate-500">
                      Version: <span className="font-medium text-slate-600 dark:text-slate-300">v{doc.currentVersion}</span> • Client: {clients.find(c => c.id === doc.clientId)?.name || 'Unknown'}
                      {isBoss && ` • Author: ${doc.authorName}`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setSelectedDocumentId(doc.id);
                        setActiveTab('documents');
                      }}
                      className="px-3 py-1.5 border border-slate-200 dark:border-slate-850 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold rounded-full"
                    >
                      Open
                    </button>
                    {activeKpi === 'draft' && !isBoss && (
                      <button
                        onClick={() => submitDocumentForReview(doc.id)}
                        className="px-3 py-1.5 bg-ink-black dark:bg-paper-white text-paper-white dark:text-ink-black text-[10px] font-semibold rounded-full transition-transform active:scale-95"
                      >
                        Submit Review
                      </button>
                    )}
                    {activeKpi === 'under_review' && isBoss && (
                      <>
                        <button
                          onClick={() => approveDocument(doc.id)}
                          className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white text-[10px] font-semibold rounded-full transition-transform active:scale-95"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => rejectDocument(doc.id)}
                          className="px-3 py-1.5 bg-rose-650 hover:bg-rose-700 text-white text-[10px] font-semibold rounded-full transition-transform active:scale-95"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {activeKpi === 'approved' && (
                      <button
                        onClick={() => openDeliveryDetails(doc.id)}
                        className="px-3 py-1.5 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10px] font-semibold rounded-full"
                      >
                        Delivery details
                      </button>
                    )}
                    {activeKpi === 'approved' && isBoss && (
                      <>
                        <button
                          onClick={() => markDocumentDelivered(doc.id)}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-semibold rounded-full transition-transform active:scale-95"
                        >
                          Deliver
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {deliveryDocumentId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Delivery details">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-ink-black dark:text-paper-white">Delivery details</h2>
                <p className="mt-1 text-xs text-slate-500">Client delivery request and payment status</p>
              </div>
              <button onClick={() => setDeliveryDocumentId(null)} aria-label="Close delivery details" className="rounded-full p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>
            </div>

            {deliveryLoading ? (
              <p className="py-10 text-center text-sm text-slate-500">Loading delivery details…</p>
            ) : !deliveryDetails?.delivery ? (
              <div className="py-10 text-center"><MapPin className="mx-auto mb-2 h-6 w-6 text-slate-400" /><p className="text-sm font-medium">No delivery requested</p><p className="mt-1 text-xs text-slate-500">The client has not selected delivery for this document.</p></div>
            ) : (
              <div className="mt-5 space-y-5 text-sm">
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-900">
                  <div><p className="text-[10px] font-semibold uppercase text-slate-500">Delivery option</p><p className="mt-1 font-medium">{formatDeliveryOption(deliveryDetails.delivery.option)}</p></div>
                  <div><p className="text-[10px] font-semibold uppercase text-slate-500">Status</p><p className="mt-1 font-medium">{formatDeliveryOption(deliveryDetails.delivery.status)}</p></div>
                  <div><p className="text-[10px] font-semibold uppercase text-slate-500">Charge</p><p className="mt-1 font-medium">{formatMoney(deliveryDetails.delivery.pricePaise)}</p></div>
                  <div><p className="text-[10px] font-semibold uppercase text-slate-500">Payment</p><p className="mt-1 font-medium">{deliveryDetails.payment?.status || 'Not paid'}</p></div>
                </div>
                {isBoss && (nextMockDeliveryStatus(deliveryDetails.delivery.status) || canCancelMockDelivery(deliveryDetails.delivery.status)) && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/30">
                    <div><p className="text-xs font-semibold text-blue-900 dark:text-blue-200">DEMO / MOCK delivery control</p><p className="mt-1 text-xs text-blue-700 dark:text-blue-300">Advance or cancel the delivery simulation for testing.</p></div>
                    <div className="flex items-center gap-2">
                      {nextMockDeliveryStatus(deliveryDetails.delivery.status) && <button disabled={deliveryUpdating} onClick={() => updateMockDeliveryStatus(nextMockDeliveryStatus(deliveryDetails.delivery!.status)!)} className="whitespace-nowrap rounded-full bg-blue-600 px-3 py-1.5 text-[10px] font-semibold text-white disabled:opacity-50">{deliveryUpdating ? 'Updating…' : `Mark ${formatDeliveryOption(nextMockDeliveryStatus(deliveryDetails.delivery.status)!)}`}</button>}
                      {canCancelMockDelivery(deliveryDetails.delivery.status) && <button disabled={deliveryUpdating} onClick={() => updateMockDeliveryStatus('CANCELLED')} className="whitespace-nowrap rounded-full border border-rose-200 px-3 py-1.5 text-[10px] font-semibold text-rose-700 disabled:opacity-50">Cancel</button>}
                    </div>
                  </div>
                )}
                <div><p className="text-[10px] font-semibold uppercase text-slate-500">Recipient</p><p className="mt-1 font-medium">{deliveryDetails.delivery.recipientName || '—'}{deliveryDetails.delivery.recipientPhone ? ` · ${deliveryDetails.delivery.recipientPhone}` : ''}</p></div>
                <div><p className="text-[10px] font-semibold uppercase text-slate-500">Delivery address</p><p className="mt-1 whitespace-pre-wrap rounded-lg border border-slate-200 p-3 dark:border-slate-800">{deliveryDetails.delivery.address?.formatted || '—'}</p></div>
                {deliveryDetails.delivery.instructions && <div><p className="text-[10px] font-semibold uppercase text-slate-500">Client instructions</p><p className="mt-1 whitespace-pre-wrap">{deliveryDetails.delivery.instructions}</p></div>}
                <div><p className="text-[10px] font-semibold uppercase text-slate-500">Status history</p><div className="mt-2 space-y-2">{deliveryDetails.delivery.events.length === 0 ? <p className="text-xs text-slate-500">No status changes recorded yet.</p> : deliveryDetails.delivery.events.map((event) => <div key={event.id} className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800"><div><p className="font-medium">{formatDeliveryOption(event.toStatus)}</p><p className="text-xs text-slate-500">{event.actorType === 'USER' ? event.actorUser?.name || 'Firm user' : event.actorType === 'CLIENT' ? 'Client' : 'System'}{event.note ? ` · ${event.note}` : ''}</p></div><time className="whitespace-nowrap text-[11px] text-slate-500">{formatDeliveryDate(event.createdAt)}</time></div>)}</div></div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

