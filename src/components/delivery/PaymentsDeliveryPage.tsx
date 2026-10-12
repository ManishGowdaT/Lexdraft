import React from 'react';
import { CreditCard, FileText, Loader2, MapPin, PackageCheck, RefreshCw, Search, Truck, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { dataRepository } from '../../services/dataRepository';
import { DeliveryStatus, DocumentDeliveryDetails } from '../../types';

const statusLabels: Record<DeliveryStatus, string> = {
  ADDRESS_REQUIRED: 'Address required',
  PAYMENT_PENDING: 'Payment pending',
  PAID: 'Paid',
  SCHEDULED: 'Scheduled',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  PICKUP_REQUESTED: 'Pickup requested',
  READY_FOR_PICKUP: 'Ready for pickup',
  COLLECTED: 'Collected',
  CANCELLED: 'Cancelled',
};

const statusClasses: Record<DeliveryStatus, string> = {
  ADDRESS_REQUIRED: 'bg-slate-100 text-slate-700',
  PAYMENT_PENDING: 'bg-amber-100 text-amber-800',
  PAID: 'bg-emerald-100 text-emerald-800',
  SCHEDULED: 'bg-blue-100 text-blue-800',
  OUT_FOR_DELIVERY: 'bg-violet-100 text-violet-800',
  DELIVERED: 'bg-green-100 text-green-800',
  PICKUP_REQUESTED: 'bg-blue-100 text-blue-800',
  READY_FOR_PICKUP: 'bg-violet-100 text-violet-800',
  COLLECTED: 'bg-green-100 text-green-800',
  CANCELLED: 'bg-rose-100 text-rose-800',
};

const optionLabels = {
  SAME_DAY: 'Same day',
  STANDARD: 'Standard',
  NEXT_DAY: 'Next day',
  SELF_PICKUP: 'Self-pickup',
} as const;

const nextStatus: Partial<Record<DeliveryStatus, DeliveryStatus>> = {
  PAID: 'SCHEDULED',
  SCHEDULED: 'OUT_FOR_DELIVERY',
  OUT_FOR_DELIVERY: 'DELIVERED',
};

const nextStatusFor = (delivery: NonNullable<LoadedDeliveryDetails['delivery']>) => delivery.option === 'SELF_PICKUP'
  ? ({ PICKUP_REQUESTED: 'READY_FOR_PICKUP', READY_FOR_PICKUP: 'COLLECTED' } as Partial<Record<DeliveryStatus, DeliveryStatus>>)[delivery.status]
  : nextStatus[delivery.status];

type LoadedDeliveryDetails = Omit<DocumentDeliveryDetails, 'delivery'> & {
  delivery: NonNullable<DocumentDeliveryDetails['delivery']>;
};

export const PaymentsDeliveryPage: React.FC = () => {
  const { documents, clients, templates, currentUser, selectDocument, refreshDocuments } = useApp();
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | DeliveryStatus>('ALL');
  const [selectedDocumentId, setSelectedDocumentId] = React.useState<string | null>(null);
  const [details, setDetails] = React.useState<LoadedDeliveryDetails | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = React.useState(false);
  const [isUpdating, setIsUpdating] = React.useState(false);
  const [actionError, setActionError] = React.useState('');
  const [detailsError, setDetailsError] = React.useState('');
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const deliveryDocuments = documents.filter(document => document.delivery).filter(document => {
    const delivery = document.delivery!;
    const clientName = clients.find(client => client.id === document.clientId)?.name || '';
    const templateName = templates.find(template => template.id === document.templateId)?.name || document.category;
    const matchesStatus = statusFilter === 'ALL' || delivery.status === statusFilter;
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || `${document.title} ${clientName} ${templateName}`.toLowerCase().includes(query);
    return matchesStatus && matchesSearch;
  });
  const countByStatus = (status: DeliveryStatus) => deliveryDocuments.filter(document => document.delivery?.status === status).length;
  const formatAmount = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN')}`;

  const refreshDeliveryRecords = async () => {
    setIsRefreshing(true);
    try {
      await refreshDocuments();
    } finally {
      setIsRefreshing(false);
    }
  };

  const openDetails = async (documentId: string) => {
    setSelectedDocumentId(documentId);
    setDetails(null);
    setDetailsError('');
    setIsLoadingDetails(true);
    try {
      const result = await dataRepository.getDocumentDelivery(documentId);
      setDetails(result.delivery ? result as LoadedDeliveryDetails : null);
    } catch (error: any) {
      setDetailsError(error?.response?.data?.message || error?.message || 'Unable to load delivery details.');
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const selectedDocument = documents.find(document => document.id === selectedDocumentId);

  const updateStatus = async (status: DeliveryStatus) => {
    if (!selectedDocumentId) return;
    setIsUpdating(true);
    setActionError('');
    try {
      await dataRepository.updateDocumentDeliveryStatus(selectedDocumentId, status);
      await selectDocument(selectedDocumentId);
      await openDetails(selectedDocumentId);
    } catch (error: any) {
      setActionError(error?.response?.data?.message || error?.message || 'Unable to update delivery status.');
    } finally {
      setIsUpdating(false);
    }
  };

  const summary = [
    { label: 'Total requests', value: deliveryDocuments.length, icon: PackageCheck },
    { label: 'Payment pending', value: countByStatus('PAYMENT_PENDING'), icon: CreditCard },
    { label: 'Paid', value: countByStatus('PAID'), icon: CreditCard },
    { label: 'In delivery', value: countByStatus('SCHEDULED') + countByStatus('OUT_FOR_DELIVERY'), icon: Truck },
    { label: 'Delivered', value: countByStatus('DELIVERED'), icon: PackageCheck },
    { label: 'Pickup requested', value: countByStatus('PICKUP_REQUESTED') + countByStatus('READY_FOR_PICKUP'), icon: MapPin },
  ];

  if (currentUser.role !== 'boss') {
    return (
      <main className="flex min-h-full items-center justify-center px-5 py-10 md:px-8" aria-labelledby="partner-only-title">
        <style>{`
          @keyframes delivery-character-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-9px); } }
          @keyframes delivery-character-sparkle { 0%, 100% { opacity: .45; transform: scale(.88) rotate(-8deg); } 50% { opacity: 1; transform: scale(1.08) rotate(8deg); } }
          .delivery-character-float { transform-origin: center; animation: delivery-character-float 3.4s ease-in-out infinite; }
          .delivery-character-sparkle { transform-box: fill-box; transform-origin: center; animation: delivery-character-sparkle 2.2s ease-in-out infinite; }
          @media (prefers-reduced-motion: reduce) { .delivery-character-float, .delivery-character-sparkle { animation: none; } }
        `}</style>
        <section className="w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60 dark:border-slate-800 dark:bg-slate-950 dark:shadow-black/20">
          <div className="grid items-center gap-2 bg-gradient-to-br from-sky-50 via-white to-indigo-50 px-6 py-8 dark:from-slate-900 dark:via-slate-950 dark:to-indigo-950/30 sm:px-10 md:grid-cols-[1fr_280px] md:px-12 md:py-12">
            <div className="order-2 max-w-xl md:order-1">
              <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-blue-800 shadow-sm dark:border-blue-900 dark:bg-slate-900 dark:text-blue-200">
                <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none"><path d="M8 1.5 13 3.4v4.1c0 3.2-2.1 5.6-5 7-2.9-1.4-5-3.8-5-7V3.4l5-1.9Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="m5.8 7.8 1.5 1.5 3-3.1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                Partner access only
              </span>
              <h1 id="partner-only-title" className="mt-5 text-3xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-4xl">Your Partner manages payments and delivery</h1>
              <p className="mt-4 max-w-lg text-base leading-7 text-slate-600 dark:text-slate-300">Payment and fulfillment records are available to Partners. Contact your Partner if you need an update or help with a delivery.</p>
              <p className="mt-5 text-sm font-medium text-slate-500 dark:text-slate-400">Only Partners can access this page.</p>
            </div>
            <div className="order-1 mx-auto w-full max-w-[260px] md:order-2 md:max-w-none">
              <svg role="img" aria-label="Animated friendly document character protected by a lock" viewBox="0 0 280 240" fill="none" xmlns="http://www.w3.org/2000/svg" className="mx-auto w-full drop-shadow-sm">
                <ellipse cx="140" cy="208" rx="81" ry="13" fill="#CBD5E1" fillOpacity=".45"/>
                <g className="delivery-character-sparkle"><path d="m46 72 3.5 8.5L58 84l-8.5 3.5L46 96l-3.5-8.5L34 84l8.5-3.5L46 72Z" fill="#FBBF24"/><path d="m220 52 2.4 5.6L228 60l-5.6 2.4L220 68l-2.4-5.6L212 60l5.6-2.4L220 52Z" fill="#60A5FA"/></g>
                <g className="delivery-character-float">
                  <path d="M83 45a13 13 0 0 1 13-13h70l34 34v104a13 13 0 0 1-13 13H96a13 13 0 0 1-13-13V45Z" fill="#fff" stroke="#BFDBFE" strokeWidth="3"/>
                  <path d="M166 33v25a9 9 0 0 0 9 9h25" fill="#DBEAFE" stroke="#BFDBFE" strokeWidth="3" strokeLinejoin="round"/>
                  <path d="M105 90h59M105 105h47" stroke="#CBD5E1" strokeWidth="7" strokeLinecap="round"/>
                  <path d="M105 123h46" stroke="#CBD5E1" strokeWidth="7" strokeLinecap="round"/>
                  <path d="M114 151c0-4.4 3.6-8 8-8h39c4.4 0 8 3.6 8 8v12h-55v-12Z" fill="#DBEAFE"/>
                  <circle cx="130" cy="151" r="2.5" fill="#2563EB"/><circle cx="152" cy="151" r="2.5" fill="#2563EB"/>
                  <path d="M134 159c4 4 10 4 14 0" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round"/>
                  <g transform="rotate(-8 192 162)"><rect x="177" y="145" width="48" height="45" rx="12" fill="#2563EB"/><path d="M188 145v-7a13 13 0 1 1 26 0v7" stroke="#1D4ED8" strokeWidth="6" strokeLinecap="round"/><rect x="196" y="162" width="10" height="12" rx="5" fill="#DBEAFE"/><path d="M201 171v5" stroke="#DBEAFE" strokeWidth="2.5" strokeLinecap="round"/></g>
                </g>
                <circle cx="70" cy="159" r="5" fill="#A5B4FC"/><circle cx="232" cy="112" r="4" fill="#93C5FD"/>
              </svg>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white px-6 py-4 dark:border-slate-800 dark:bg-slate-950 sm:px-10">
            <span className="text-sm text-slate-500 dark:text-slate-400">Your assigned matters and drafting tasks remain available in My Workbench.</span>
          </div>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-full px-5 py-6 md:px-8 lg:px-10">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-blue-600">{currentUser.role === 'boss' ? 'Mock operations center' : 'YOUR WORKSPACE'}</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{currentUser.role === 'boss' ? 'Payments & Delivery' : 'Payment & Fulfillment Tracking'}</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{currentUser.role === 'boss' ? 'Track demo payment and delivery updates for every document source.' : 'Review payment and delivery status for documents in your workspace.'}</p>
          </div>
          <div className="inline-flex w-fit items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
            <Truck className="h-4 w-4" /> DEMO / MOCK workflow
          </div>
        </header>
        {detailsError && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">{detailsError}</div>}

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6" aria-label="Payment and delivery summary">
          {summary.map(({ label, value, icon: Icon }) => (
            <div key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center justify-between text-slate-500"><span className="text-xs font-medium">{label}</span><Icon className="h-4 w-4" /></div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
            </div>
          ))}
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950" aria-labelledby="delivery-records-heading">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3">
              <h2 id="delivery-records-heading" className="font-semibold text-slate-900 dark:text-white">Delivery records</h2>
              <button
                type="button"
                onClick={() => void refreshDeliveryRecords()}
                disabled={isRefreshing}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
                aria-label="Refresh delivery records"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                {isRefreshing ? 'Refreshing…' : 'Refresh'}
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">Records are linked to the existing document and payment workflow.</p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <label className="relative flex-1"><Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><span className="sr-only">Search delivery records</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search document, client, or template" className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-900" /></label>
              <label><span className="sr-only">Filter delivery status</span><select value={statusFilter} onChange={event => setStatusFilter(event.target.value as 'ALL' | DeliveryStatus)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-900"><option value="ALL">All statuses</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            </div>
          </div>
          {deliveryDocuments.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
              <FileText className="h-10 w-10 text-slate-300" />
              <h3 className="mt-3 font-semibold text-slate-700 dark:text-slate-200">{search || statusFilter !== 'ALL' ? 'No matching delivery records' : 'No delivery requests yet'}</h3>
              <p className="mt-1 max-w-md text-sm text-slate-500">{search || statusFilter !== 'ALL' ? 'Try another search or status filter.' : 'Client delivery selections and test payments will appear here.'}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                  <tr><th className="px-5 py-3">Document</th><th className="px-5 py-3">Client</th><th className="px-5 py-3">Source</th><th className="px-5 py-3">Payment</th><th className="px-5 py-3">Delivery</th><th className="px-5 py-3">Updated</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {deliveryDocuments.map(document => {
                    const delivery = document.delivery!;
                    const status = delivery.status;
                    return (
                      <tr key={document.id} className="cursor-pointer align-top hover:bg-slate-50 dark:hover:bg-slate-900" onClick={() => void openDetails(document.id)}>
                        <td className="px-5 py-4"><div className="font-semibold text-slate-900 dark:text-white">{document.title}</div><div className="mt-1 text-xs text-slate-500">v{document.currentVersion}</div></td>
                        <td className="px-5 py-4 text-slate-700 dark:text-slate-300">{clients.find(client => client.id === document.clientId)?.name || 'Unknown client'}</td>
                        <td className="px-5 py-4 text-slate-600 dark:text-slate-400">{templates.find(template => template.id === document.templateId)?.name || document.category}</td>
                        <td className="px-5 py-4"><div className="font-semibold text-slate-800 dark:text-slate-200">{delivery.option === 'SELF_PICKUP' ? 'No delivery charge' : formatAmount(delivery.pricePaise)}</div><span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${status === 'PAYMENT_PENDING' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>{delivery.option === 'SELF_PICKUP' ? 'Payment not required' : status === 'PAYMENT_PENDING' ? 'Pending' : 'Recorded'}</span></td>
                        <td className="px-5 py-4"><div className="flex items-center gap-1 text-slate-700 dark:text-slate-300"><MapPin className="h-3.5 w-3.5" />{optionLabels[delivery.option]}</div><span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusClasses[status]}`}>{statusLabels[status]}</span></td>
                        <td className="px-5 py-4 text-xs text-slate-500"><div>{new Date(delivery.updatedAt).toLocaleString('en-IN')}</div><button type="button" className="mt-2 text-xs font-semibold text-blue-600 hover:underline" onClick={event => { event.stopPropagation(); void openDetails(document.id); }}>View details</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
      {selectedDocumentId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="presentation" onClick={() => setSelectedDocumentId(null)}>
          <section className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-950" role="dialog" aria-modal="true" aria-labelledby="delivery-detail-heading" onClick={event => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-bold uppercase tracking-wider text-blue-600">DEMO / MOCK record</p><h2 id="delivery-detail-heading" className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{selectedDocument?.title || 'Delivery details'}</h2>{details && <p className="mt-1 text-xs text-slate-500">{details.notifications.length} mock client notification(s) recorded</p>}</div><button type="button" aria-label="Close delivery details" onClick={() => setSelectedDocumentId(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-5 w-5" /></button></div>
            {isLoadingDetails ? <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading delivery details…</div> : details?.delivery ? <div className="mt-6 space-y-5 text-sm"><div className="grid gap-4 sm:grid-cols-2"><div><span className="text-xs text-slate-500">Client</span><p className="font-semibold">{clients.find(client => client.id === selectedDocument?.clientId)?.name || 'Unknown client'}</p></div><div><span className="text-xs text-slate-500">Fulfillment status</span><p className={`mt-1 inline-flex rounded-full px-2 py-1 text-xs font-semibold ${statusClasses[details.delivery.status]}`}>{statusLabels[details.delivery.status]}</p></div><div><span className="text-xs text-slate-500">Fulfillment option</span><p className="font-semibold">{optionLabels[details.delivery.option]}</p></div><div><span className="text-xs text-slate-500">Payment</span><p className="font-semibold">{details.delivery.option === 'SELF_PICKUP' ? 'Not required' : `${details.payment?.status || 'Not paid'} · ${formatAmount(details.payment?.amountPaise || details.delivery.pricePaise)}`}</p></div></div><div><span className="text-xs text-slate-500">{details.delivery.option === 'SELF_PICKUP' ? 'Pickup contact' : 'Recipient'}</span><p className="font-semibold">{details.delivery.option === 'SELF_PICKUP' ? details.delivery.pickupContactName || 'Not provided' : details.delivery.recipientName || 'Not provided'}{details.delivery.option === 'SELF_PICKUP' ? details.delivery.pickupContactPhone ? ` · ${details.delivery.pickupContactPhone}` : '' : details.delivery.recipientPhone ? ` · ${details.delivery.recipientPhone}` : ''}</p></div><div><span className="text-xs text-slate-500">{details.delivery.option === 'SELF_PICKUP' ? 'Pickup location' : 'Delivery address'}</span><p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 dark:bg-slate-900">{details.delivery.option === 'SELF_PICKUP' ? details.delivery.pickupAddress || 'Not provided' : details.delivery.address?.formatted || 'Not provided'}</p></div>{(details.delivery.option === 'SELF_PICKUP' ? details.delivery.pickupInstructions : details.delivery.instructions) && <div><span className="text-xs text-slate-500">Instructions</span><p className="whitespace-pre-wrap">{details.delivery.option === 'SELF_PICKUP' ? details.delivery.pickupInstructions : details.delivery.instructions}</p></div>}{currentUser.role === 'boss' && <div className="rounded-lg border border-amber-200 bg-amber-50 p-4"><p className="text-xs font-bold uppercase tracking-wide text-amber-800">DEMO / MOCK controls</p><div className="mt-3 flex flex-wrap gap-2">{nextStatusFor(details.delivery) && <button type="button" disabled={isUpdating} onClick={() => void updateStatus(nextStatusFor(details.delivery)!)} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{isUpdating ? 'Updating…' : `Mark ${statusLabels[nextStatusFor(details.delivery)!]}`}</button>}{['ADDRESS_REQUIRED', 'PAYMENT_PENDING', 'PAID', 'SCHEDULED', 'PICKUP_REQUESTED', 'READY_FOR_PICKUP'].includes(details.delivery.status) && <button type="button" disabled={isUpdating} onClick={() => void updateStatus('CANCELLED')} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50">Cancel request</button>}</div>{actionError && <p className="mt-2 text-xs font-medium text-rose-700" role="alert">{actionError}</p>}</div>}<div><h3 className="font-semibold">Status history</h3><div className="mt-2 space-y-2">{details.delivery.events.length ? details.delivery.events.map(event => <div key={event.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><div className="flex justify-between gap-3"><span className="font-medium">{event.fromStatus ? `${statusLabels[event.fromStatus]} → ` : ''}{statusLabels[event.toStatus]}</span><time className="text-xs text-slate-500">{new Date(event.createdAt).toLocaleString('en-IN')}</time></div>{event.note && <p className="mt-1 text-xs text-slate-500">{event.note}</p>}</div>) : <p className="text-xs text-slate-500">No status events recorded yet.</p>}</div></div></div> : <p className="py-12 text-center text-sm text-slate-500">No delivery request exists for this document.</p>}
          </section>
        </div>
      )}
    </div>
  );
};
