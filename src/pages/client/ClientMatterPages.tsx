import React from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, ArrowRight, ChevronDown, FileText, FolderOpen, RefreshCw, ShieldCheck } from 'lucide-react';
import { ClientFulfillmentPanel } from './ClientFulfillmentPanel';
import { api } from '../../services/api';
import { PageLoading } from '../../components/common/PageLoading';
import { ClientListTools, ClientNoMatches } from '../../components/client/ClientListTools';
import { ClientPageHeader } from '../../components/client/ClientPrimitives';
import { clientDate, clientMatterReference, clientStatusLabel } from '../../components/client/clientFormatting';
import { ClientCollectionNavigation } from '../../components/client/ClientCollectionNavigation';
import { ClientDetailNavigation } from '../../components/client/ClientDetailNavigation';

type Matter = {
  id: string;
  title: string;
  matterCode: string;
  status: string;
  client: { name: string };
  releasedDocumentCount: number;
  pendingDecisionCount: number;
};

type Release = {
  id: string;
  canDecide: boolean;
  document: { title: string };
  documentVersion: { versionNumber: number };
  matter: { id: string; title: string; matterCode: string };
  approval: { status: string; expiresAt: string } | null;
};

const card = 'rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-pure-white)] p-5 shadow-sm';
const statusLabel = (status?: string) => status === 'PENDING' ? 'Awaiting review' : status === 'ACCEPTED' ? 'Approved' : status === 'REJECTED' ? 'Changes requested' : status === 'EXPIRED' ? 'Review expired' : status === 'RELEASED' ? 'Released' : status || 'Released';
const reviewState = (approval: Release['approval']) => approval?.status === 'PENDING' && (!Number.isFinite(Date.parse(approval.expiresAt)) || Date.parse(approval.expiresAt) <= Date.now()) ? 'EXPIRED' : approval?.status || 'RELEASED';

function LoadError({ onRetry }: { onRetry: () => void }) {
  return <div role="alert" className={`${card} text-center`}>
    <p className="text-slate-600 dark:text-slate-300">We could not load this information.</p>
    <button type="button" onClick={onRetry} className="mt-3 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium">
      <RefreshCw size={15} aria-hidden="true" />Try again
    </button>
  </div>;
}

function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <ClientPageHeader eyebrow={eyebrow} title={title} subtitle={description} />;
}

function ReviewStatus({ status }: { status?: string }) {
  const isPending = status === 'PENDING';
  const isApproved = status === 'ACCEPTED';
  return <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${isPending
    ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100'
    : isApproved
      ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100'
      : 'border-[var(--color-stone-border)] bg-[var(--color-paper-mist)] text-[var(--color-ink-black)]'
  }`}>
    {isPending && <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-600" />}
    {statusLabel(status)}
  </span>;
}

export const ClientMattersPage: React.FC = () => {
  const [rows, setRows] = React.useState<Matter[]>([]);
  const [query, setQuery] = React.useState('');
  const visibleRows = rows.filter(row => `${row.title} ${row.matterCode} ${row.client.name}`.toLowerCase().includes(query.trim().toLowerCase()));
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);
  const load = React.useCallback(() => {
    setLoading(true);
    setError(false);
    return api.get('/client/matters')
      .then(response => setRows(response.data.matters || []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);
  React.useEffect(() => { void load(); }, [load]);

  return <section className="client-matters-page mx-auto w-full space-y-6">
    <PageHeading eyebrow="Your personal folio" title="My agreements" description="The work your legal team has shared with you, all in one place." />
    <ClientCollectionNavigation />
    {loading ? <PageLoading message="Loading your matters…" />
      : error ? <LoadError onRetry={() => void load()} />
        : rows.length === 0 ? <div className={`${card} px-6 py-12 text-center sm:px-10`}>
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-[var(--color-paper-mist)] text-[var(--color-warm-gray)]"><FolderOpen size={21} aria-hidden="true" /></span>
          <h2 className="mt-4 text-xl font-semibold">No matters shared yet</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[var(--color-warm-gray)]">Your legal team will share a matter with your account when it is ready.</p>
        </div>
          : <><ClientListTools query={query} onQuery={setQuery} label="matters" count={visibleRows.length} total={rows.length} />
          {!visibleRows.length && <ClientNoMatches />}
          <div className="client-agreement-collection">
            {visibleRows.map(matter => <Link key={matter.id} to={`/client/matters/${matter.id}`} className={`${card} client-matter-card client-matter-list-card group block transition-colors hover:border-[var(--color-cyan-edge)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cyan-edge)]`}>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-warm-gray)]">{clientMatterReference(matter.matterCode)}</p>
                  <h2 className="mt-2 text-xl font-semibold tracking-tight">{matter.title}</h2>
                  <p className="mt-1 text-sm text-[var(--color-warm-gray)]">{matter.client.name} · {clientStatusLabel(matter.status)}</p>
                </div>
                <FolderOpen size={20} className="mt-1 shrink-0 text-[var(--color-cyan-edge)]" aria-hidden="true" />
              </div>
              <p className="client-agreement-collection-meta">{matter.releasedDocumentCount} shared {matter.releasedDocumentCount === 1 ? 'document' : 'documents'} · {matter.pendingDecisionCount} pending {matter.pendingDecisionCount === 1 ? 'review' : 'reviews'}</p>
              <span className="mt-4 flex items-center justify-between border-t border-[var(--color-stone-border)] pt-4 text-sm font-semibold text-[var(--color-cyan-edge)]">View matter <ArrowRight size={16} aria-hidden="true" /></span>
            </Link>)}
          </div></>}
  </section>;
};

export const ClientDocumentsPage: React.FC = () => {
  const [rows, setRows] = React.useState<Release[]>([]);
  const [query, setQuery] = React.useState('');
  const [status, setStatus] = React.useState('');
  const visibleRows = rows.filter(row => (!status || reviewState(row.approval) === status) && `${row.document.title} ${row.matter.title} ${row.matter.matterCode}`.toLowerCase().includes(query.trim().toLowerCase()));
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);
  const load = React.useCallback(() => {
    setLoading(true);
    setError(false);
    return api.get('/client/documents')
      .then(response => setRows(response.data.documents || []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);
  React.useEffect(() => { void load(); }, [load]);

  return <section className="client-documents-page mx-auto w-full space-y-6">
    <PageHeading eyebrow="Released versions" title="Documents" description="Only versions released to your account appear here." />
    {loading ? <PageLoading message="Loading shared documents…" />
      : error ? <LoadError onRetry={() => void load()} />
        : rows.length === 0 ? <div className={`${card} px-6 py-12 text-center sm:px-10`}>
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-[var(--color-paper-mist)] text-[var(--color-warm-gray)]"><FileText size={21} aria-hidden="true" /></span>
          <h2 className="mt-4 text-xl font-semibold">No documents shared yet</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[var(--color-warm-gray)]">When your legal team releases a document, it will appear here.</p>
        </div>
          : <><ClientListTools query={query} onQuery={setQuery} filter={status} onFilter={setStatus} label="documents" count={visibleRows.length} total={rows.length} options={[{ value: '', label: 'All review statuses' }, ...[...new Set(rows.map(row => reviewState(row.approval)))].sort().map(value => ({ value, label: statusLabel(value) }))]} />
          {!visibleRows.length && <ClientNoMatches />}
          <div className="space-y-3">
            {visibleRows.map(release => <Link key={release.id} to={`/client/documents/${release.id}`} className={`${card} client-document-list-row group flex flex-col gap-4 transition-colors hover:border-[var(--color-cyan-edge)] sm:flex-row sm:items-center sm:justify-between`}>
              <span className="flex min-w-0 items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--color-paper-mist)] text-[var(--color-cyan-edge)]"><FileText size={18} aria-hidden="true" /></span>
                <span className="min-w-0">
                  <span className="block break-words font-semibold">{release.document.title}</span>
                  <span className="mt-1 block text-sm text-[var(--color-warm-gray)]">{release.matter.title} · Version {release.documentVersion.versionNumber}</span>
                </span>
              </span>
              <span className="flex items-center justify-between gap-3 sm:justify-end">
                <ReviewStatus status={reviewState(release.approval)} />
                <ArrowRight size={16} className="shrink-0 text-[var(--color-cyan-edge)] transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </span>
            </Link>)}
          </div></>}
  </section>;
};

export const ClientMatterDetailPage: React.FC = () => {
  const { matterId = '' } = useParams();
  const [rows, setRows] = React.useState<Release[]>([]);
  const [matter, setMatter] = React.useState<{ title: string; matterCode: string } | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);
  const load = React.useCallback(() => {
    setLoading(true);
    setError(false);
    return Promise.all([api.get(`/client/matters/${matterId}/documents`), api.get('/client/matters')])
      .then(([documentsResponse, mattersResponse]) => {
        setRows(documentsResponse.data.documents || []);
        setMatter((mattersResponse.data.matters || []).find((item: Matter) => item.id === matterId) || null);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [matterId]);
  React.useEffect(() => { void load(); }, [load]);

  return <section className="client-matter-detail mx-auto w-full space-y-6">
    <Link to="/client/matters" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-cyan-edge)] hover:underline"><ArrowLeft size={16} aria-hidden="true" />All matters</Link>
    {loading ? <PageLoading message="Loading matter…" />
      : error || !matter ? <LoadError onRetry={() => void load()} />
        : <>
          <PageHeading eyebrow={clientMatterReference(matter.matterCode)} title={matter.title} description="Released document versions for this matter." />
          <section aria-labelledby="matter-documents-heading" className="space-y-4">
            <h2 id="matter-documents-heading" className="text-xl font-semibold">Released documents</h2>
            {rows.length ? <div className="client-matter-releases space-y-3">{rows.map(release => <Link key={release.id} to={`/client/documents/${release.id}`} className={`${card} client-document-list-row group flex flex-col gap-3 transition-colors hover:border-[var(--color-cyan-edge)] sm:flex-row sm:items-center sm:justify-between`}>
              <span><span className="block font-semibold">{release.document.title}</span><span className="mt-1 block text-sm text-[var(--color-warm-gray)]">Version {release.documentVersion.versionNumber}</span></span>
              <span className="flex items-center justify-between gap-3"><ReviewStatus status={reviewState(release.approval)} /><ArrowRight size={16} className="text-[var(--color-cyan-edge)]" aria-hidden="true" /></span>
            </Link>)}</div> : <div className={card}>Your legal team has not released documents for this matter yet.</div>}
          </section>
        </>}
  </section>;
};

export const ClientDocumentPage: React.FC = () => {
  const { releaseId = '' } = useParams();
  const [doc, setDoc] = React.useState<any>(null);
  const [pdfUrl, setPdfUrl] = React.useState('');
  const [wordDownloading, setWordDownloading] = React.useState(false);
  const [downloadMenuOpen, setDownloadMenuOpen] = React.useState(false);
  const downloadMenuRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!downloadMenuOpen) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!downloadMenuRef.current?.contains(event.target as Node)) setDownloadMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDownloadMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [downloadMenuOpen]);
  const downloadWord = async () => {
    if (!releaseId || wordDownloading) return;
    setWordDownloading(true);
    try {
      const blob = await api.getBlob(`/client/documents/${releaseId}/docx`);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${(doc?.title || 'LexDraft-agreement').replace(/[^a-zA-Z0-9_-]/g, '_')}_v${doc?.version || ''}.docx`;
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error: any) { setError(error?.message || 'Unable to download Word document.'); }
    finally { setWordDownloading(false); }
  };

  const pdfUrlRef = React.useRef('');
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [confirm, setConfirm] = React.useState<'approve' | 'reject' | null>(null);
  const decisionDialogRef = React.useRef<HTMLDivElement>(null);
  const decisionReturnFocusRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (!confirm) return;

    decisionReturnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = decisionDialogRef.current;
    const focusable = dialog?.querySelectorAll<HTMLElement>(
      'textarea:not([disabled]), button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    (focusable?.[0] || dialog)?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setConfirm(null);
        return;
      }
      if (event.key !== 'Tab' || !focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      decisionReturnFocusRef.current?.focus();
      decisionReturnFocusRef.current = null;
    };
  }, [confirm]);

  const load = React.useCallback(() => {
    setLoading(true);
    setError('');
    setDoc(null);
    if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current);
    pdfUrlRef.current = '';
    setPdfUrl('');
    return api.get(`/client/documents/${releaseId}`)
      .then(async response => {
        setDoc(response.data);
        try {
          const blob = await api.getBlob(`/client/documents/${releaseId}/pdf`);
          if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current);
          const nextUrl = URL.createObjectURL(blob);
          pdfUrlRef.current = nextUrl;
          setPdfUrl(nextUrl);
        } catch {
          // The safe HTML document remains available when a PDF preview cannot be loaded.
        }
      })
      .catch(() => setError('This document is unavailable or your access has changed.'))
      .finally(() => setLoading(false));
  }, [releaseId]);

  React.useEffect(() => {
    void load();
    return () => { if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current); };
  }, [load]);

  const decide = async (action: 'approve' | 'reject') => {
    setSaving(true);
    setError('');
    try {
      await api.post(`/client/documents/${releaseId}/decision`, { action, ...(action === 'reject' ? { rejectionReason: reason } : {}) });
      setConfirm(null);
      setReason('');
      await load();
    } catch (decisionError: any) {
      setError(decisionError?.message || 'Your decision could not be recorded.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoading message="Loading released document…" />;
  if (error && !doc) return <div className="mx-auto max-w-5xl"><LoadError onRetry={() => void load()} /></div>;
  if (!doc) return null;

  const expired = reviewState(doc.approval) === 'EXPIRED';
  const pending = doc.approval?.status === 'PENDING' && !expired;
  const approvalExpiry = doc.approval?.expiresAt ? clientDate(doc.approval.expiresAt) : null;
  const reviewStatus = reviewState(doc.approval).toLowerCase().replaceAll('_', '-');

  return <section className={`client-review-page client-review-state-${reviewStatus} mx-auto w-full space-y-6`}>
    <Link to={`/client/matters/${doc.matter.id}`} className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-cyan-edge)] hover:underline"><ArrowLeft size={16} aria-hidden="true" />{doc.matter.title}</Link>
    <header className="border-b border-[var(--color-stone-border)] pb-6">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-cyan-edge)]">Released document · Version {doc.version}</p>
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900"><ShieldCheck size={15} aria-hidden="true" />Securely released to your account</span>
      </div>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{doc.title}</h1>
    </header>

    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">{error}</p>}

    <ClientDetailNavigation links={[{ id: 'client-document-reader', label: 'Read document' }, { id: 'client-document-actions', label: 'Review actions' }]} />
    <div className="client-review-layout grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section id="client-document-reader" tabIndex={-1} aria-label="Released document preview" className={`${card} client-review-preview min-w-0 p-3 sm:p-5`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-stone-border)] px-2 pb-3">
          <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-warm-gray)]">Document preview</p><p className="mt-1 text-sm font-medium">Version {doc.version}</p></div>
          {pdfUrl && <div className="relative" ref={downloadMenuRef}>
            <button type="button" onClick={() => setDownloadMenuOpen(open => !open)} disabled={wordDownloading} aria-haspopup="menu" aria-expanded={downloadMenuOpen} aria-label="Download document" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--color-stone-border)] px-4 text-sm font-semibold text-[var(--color-cyan-edge)] hover:bg-[var(--color-paper-mist)] disabled:opacity-50">
              {wordDownloading ? 'Preparing Word…' : 'Download'}<ChevronDown size={15} className={`transition-transform ${downloadMenuOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {downloadMenuOpen && <div role="menu" aria-label="Document download formats" className="absolute right-0 top-full z-50 mt-2 min-w-40 overflow-hidden rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-pure-white)] p-1.5 shadow-xl">
              <a role="menuitem" href={pdfUrl} download="LexDraft-document.pdf" onClick={() => setDownloadMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm hover:bg-[var(--color-paper-mist)]">PDF (.pdf)</a>
              <button type="button" role="menuitem" onClick={() => { setDownloadMenuOpen(false); void downloadWord(); }} disabled={wordDownloading} className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-[var(--color-paper-mist)] disabled:opacity-50">Word (.docx)</button>
            </div>}
          </div>}
        </div>
        {pdfUrl && <p className="mb-4 text-xs text-slate-500">Word (.docx) preserves the PDF page layout; document text is not editable in this visual copy.</p>}
        {pdfUrl
          ? <iframe title={`PDF preview of ${doc.title}`} src={pdfUrl} className="h-[72vh] min-h-[520px] w-full rounded-lg border border-[var(--color-stone-border)] bg-white" />
          : <article className="prose prose-slate max-w-none px-2 py-4 dark:prose-invert" dangerouslySetInnerHTML={{ __html: doc.contentHtml }} />}
      </section>

      <aside id="client-document-actions" tabIndex={-1} className={`${card} client-review-actions h-fit xl:sticky xl:top-24`} aria-labelledby="review-status-heading">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-warm-gray)]">Document action</p>
        <h2 id="review-status-heading" className="mt-2 text-xl font-semibold">Review status</h2>
        <div className="mt-4"><ReviewStatus status={reviewState(doc.approval)} /></div>
        {approvalExpiry && <p className="mt-3 text-sm text-[var(--color-warm-gray)]">Review expires {approvalExpiry}</p>}
        {expired && <p className="mt-3 text-sm leading-6 text-[var(--color-warm-gray)]">This review window has ended. Ask your legal team to share a current review invitation.</p>}

        {pending && doc.canDecide && <div className="mt-6 space-y-3 border-t border-[var(--color-stone-border)] pt-5">
          <p className="text-sm leading-6 text-[var(--color-warm-gray)]">Review this released version and choose whether to approve it or request changes.</p>
          <button type="button" disabled={saving} onClick={() => setConfirm('approve')} className="w-full client-action-primary px-4 text-sm font-semibold disabled:opacity-50">Approve this version</button>
          <button type="button" disabled={saving} onClick={() => setConfirm('reject')} className="w-full border border-[var(--color-stone-border)] px-4 text-sm font-semibold disabled:opacity-50">Request changes</button>
        </div>}
        {pending && !doc.canDecide && <p className="mt-5 border-t border-[var(--color-stone-border)] pt-5 text-sm leading-6 text-[var(--color-warm-gray)]">This version is shared for viewing. The designated approver will receive the approval controls.</p>}

        {doc.signatures?.length > 0 && <div className="mt-6 border-t border-[var(--color-stone-border)] pt-5">
          <h3 className="font-semibold">Signing</h3>
          <p className="mt-2 text-sm leading-6 text-[var(--color-warm-gray)]">{doc.signatures.some((signature: any) => signature.status === 'COMPLETED') ? 'Signing is complete.' : 'Signing is handled through the secure signing invitation sent to the designated signer.'}</p>
        </div>}
      </aside>
    </div>

    {confirm && <div className="fixed inset-0 z-[70] grid place-items-center bg-[var(--color-ink-black)]/40 p-4" role="presentation">
      <div ref={decisionDialogRef} role="dialog" aria-modal="true" aria-labelledby="decision-title" tabIndex={-1} className="w-full max-w-md rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-pure-white)] p-6 shadow-[var(--shadow-modal)] focus:outline-none">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-cyan-edge)]">Version {doc.version}</p>
        <h2 id="decision-title" className="mt-2 text-xl font-semibold">{confirm === 'approve' ? 'Approve this document?' : 'Request changes'}</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--color-warm-gray)]">This decision will be recorded for your account.</p>
        {confirm === 'reject' && <label htmlFor="client-decision-reason" className="mt-5 block text-sm font-medium">Reason <span className="text-rose-700">(required)</span>
          <textarea id="client-decision-reason" value={reason} onChange={event => setReason(event.target.value)} maxLength={2000} rows={4} className="mt-2 w-full rounded-md border border-[var(--color-stone-border)] p-3 text-sm" required aria-required="true" />
          <span className="mt-1 block text-xs font-normal text-[var(--color-warm-gray)]">Up to 2,000 characters.</span>
        </label>}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" onClick={() => setConfirm(null)} className="border border-[var(--color-stone-border)] px-4">Cancel</button>
          <button type="button" disabled={saving || (confirm === 'reject' && !reason.trim())} onClick={() => void decide(confirm)} className="client-action-primary px-5 disabled:opacity-50">{saving ? 'Saving…' : 'Confirm'}</button>
        </div>
      </div>
    </div>}

    <ClientFulfillmentPanel releaseId={releaseId} matterId={doc.matter.id} />
  </section>;
};
