import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { api, ApiError } from '../../services/api';
import { PageLoading } from '../../components/common/PageLoading';
import { PageHeader } from '../../components/common/PageHeader';
import { useApp } from '../../context/AppContext';
import { ArrowUpRight } from 'lucide-react';
import '../../components/client/client-ui.css';
import { ClientListTools, ClientNoMatches } from '../../components/client/ClientListTools';
import { ClientPageHeader } from '../../components/client/ClientPrimitives';
import { ClientAgreementIntakeForm } from '../../components/client-intake/ClientAgreementIntakeForm';
import { ClientIntakeDrafts } from '../../components/client-intake/ClientIntakeDrafts';
import { clientServiceDescription } from '../../components/client/clientFormatting';
import '../../components/client/client-refinement.css';

type ServiceItem = {
  id: string;
  catalogTemplateId?: string;
  intakeTemplateId?: string;
  title: string;
  description: string;
  category: string;
};

const inputClass = 'mt-2 block min-h-11 w-full rounded-lg border border-[var(--color-stone-border)] bg-[var(--color-pure-white)] px-3 text-sm text-[var(--color-ink-black)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-cyan-edge)]';

export const ClientServicesPage: React.FC = () => {
  const [items, setItems] = React.useState<ServiceItem[]>([]);
  const [query, setQuery] = React.useState('');
  const [category, setCategory] = React.useState('');
  const categories = [...new Set(items.map(item => item.category).filter(Boolean))].sort();
  const visibleItems = items.filter(item => (!category || item.category === category) && `${item.title} ${item.description} ${item.category}`.toLowerCase().includes(query.trim().toLowerCase()));
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [selected, setSelected] = React.useState<ServiceItem | null>(null);
  const [legacyIntake, setLegacyIntake] = React.useState(false);
  const [resumeDraftId, setResumeDraftId] = React.useState('');
  const useLegacyIntake = React.useCallback(() => setLegacyIntake(true), []);
  const [contactName, setContactName] = React.useState('');
  const [contactEmail, setContactEmail] = React.useState('');
  const [contactPhone, setContactPhone] = React.useState('');
  const [submissionKey, setSubmissionKey] = React.useState('');
  const [reference, setReference] = React.useState('');
  const [requestId, setRequestId] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const submittingRef = React.useRef(false);
  const formRef = React.useRef<HTMLFormElement>(null);
  const errorRef = React.useRef<HTMLDivElement>(null);
  const confirmationRef = React.useRef<HTMLElement>(null);
  const phoneRef = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);
  React.useEffect(() => { if (reference) confirmationRef.current?.focus(); }, [reference]);
  React.useEffect(() => { if (selected) phoneRef.current?.focus(); }, [selected]);
  const { currentUser, isAuthenticated, isAuthChecking } = useApp();
  const location = useLocation();
  const resumedFromHome = React.useRef('');
  const navigate = useNavigate();
  const isPortalClient = isAuthenticated && currentUser.role === 'client';
  const isPublicServicesRoute = location.pathname === '/services';
  React.useEffect(() => {
    const id = location.state?.resumeDraftId;
    if (!isPortalClient || typeof id !== 'string' || !id || resumedFromHome.current === id) return;
    resumedFromHome.current = id;
    setSelected(null);
    setResumeDraftId(id);
  }, [location.state, isPortalClient]);

  // `/services` also supports genuine guest requests. Wait for refresh-token
  // session restoration before allowing its guest form to be used; otherwise a
  // returning Client could submit anonymously while AppContext still initializes.
  React.useEffect(() => {
    if (!isPublicServicesRoute || isAuthChecking || !isPortalClient) return;
    navigate('/client/services', { replace: true });
  }, [isPublicServicesRoute, isAuthChecking, isPortalClient, navigate]);

  const loadServices = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/client-services');
      setItems(response.data.offerings || []);
    } catch {
      setError('Services could not be loaded. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { void loadServices(); }, [loadServices]);

  const chooseService = (item: ServiceItem) => {
    setLegacyIntake(false);
    setResumeDraftId('');
    setSelected(item);
    setSubmissionKey(crypto.randomUUID());
    setError('');
  };
  const selectedFromDesk = React.useRef('');
  React.useEffect(() => {
    const id = location.state?.serviceId;
    if (!isPortalClient || loading || location.state?.resumeDraftId || resumeDraftId || selected || reference || typeof id !== 'string' || selectedFromDesk.current === id) return;
    const item = items.find(offering => offering.id === id);
    if (!item) return;
    selectedFromDesk.current = id;
    setLegacyIntake(false);
    setSelected(item);
    setSubmissionKey(crypto.randomUUID());
    setError('');
  }, [location.state, isPortalClient, loading, items, resumeDraftId, selected, reference]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || !submissionKey || submittingRef.current) return;
    const normalizedPhone = contactPhone.trim().replace(/[\s\-()]/g, '');
    if (!/^\+?[0-9]{7,15}$/.test(normalizedPhone)) {
      phoneRef.current?.setCustomValidity('Enter a valid phone number with 7 to 15 digits, including your country code if needed.');
      phoneRef.current?.reportValidity();
      return;
    }
    submittingRef.current = true;
    setSaving(true);
    setError('');
    try {
      const service = selected.catalogTemplateId ? { catalogTemplateId: selected.catalogTemplateId } : { offeringId: selected.id };
      const response = isPortalClient
        ? await api.post('/client/requests', { ...service, idempotencyKey: submissionKey, contactPhone, answers: {} })
        : await api.post('/public/client-requests', { ...service, idempotencyKey: submissionKey, contactName, contactEmail, contactPhone });
      setReference(response.data.request.reference || response.data.request.id);
      setRequestId(response.data.request.id || '');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Your request could not be submitted. Please try again.');
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  const startAnotherRequest = () => {
    setResumeDraftId('');
    setLegacyIntake(false);
    setSelected(null);
    setReference('');
    setRequestId('');
    setContactName('');
    setContactEmail('');
    setContactPhone('');
    setSubmissionKey('');
    setError('');
  };

  const scopeClass = isPortalClient ? 'client-ui' : 'client-public-services';
  if (isPublicServicesRoute && isAuthChecking) return <PageLoading message="Checking your account…" fullScreen />;
  if (isPublicServicesRoute && isPortalClient) return <PageLoading message="Opening your Client workspace…" fullScreen />;

  return <div className={`${scopeClass} client-services-page ${isPortalClient ? 'client-services-catalog w-full space-y-6' : 'mx-auto max-w-5xl space-y-8 px-4 py-7 sm:px-6 lg:py-10'}`} aria-busy={loading || saving}>
    {isPortalClient && (selected || resumeDraftId) && <h1 className="sr-only">{selected?.title || 'Continue your agreement draft'}</h1>}
    {isPortalClient
      ? !selected && !resumeDraftId && <ClientPageHeader eyebrow="Legal services" title="What would you like to prepare?" subtitle="Choose an agreement. Share the details at your own pace. Your legal team will take it forward." />
      : <PageHeader eyebrow="LEGAL SERVICES" title="Available documents" subtitle="Choose the agreement you need. Share your contact details and a Partner will review your request." />}

    {loading && <PageLoading message="Loading available documents…" />}
    {isPortalClient && !selected && !resumeDraftId && !reference && <ClientIntakeDrafts onResume={setResumeDraftId} />}
    {isPortalClient && (resumeDraftId || selected && !legacyIntake && (selected.catalogTemplateId || selected.intakeTemplateId)) && <ClientAgreementIntakeForm key={resumeDraftId || selected!.id} draftId={resumeDraftId || undefined} templateId={selected?.catalogTemplateId || selected?.intakeTemplateId} title={selected?.title || 'Resume agreement draft'} onUnavailable={resumeDraftId ? undefined : useLegacyIntake} onClose={() => { setSelected(null); setResumeDraftId(''); }} onDone={id => navigate('/client/requests', { state: { submitted: true, requestId: id } })} />}
    {error && <div ref={errorRef} tabIndex={-1} role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm leading-6 text-rose-900">{error}<button type="button" disabled={saving} onClick={() => selected ? formRef.current?.requestSubmit() : void loadServices()} className="client-action-quiet ml-3 font-semibold underline underline-offset-2">Try again</button></div>}

    {!loading && !error && reference && <section ref={confirmationRef} tabIndex={-1} className={`client-service-confirmation rounded-xl border border-emerald-200 bg-emerald-50 p-6 sm:p-8 ${isPortalClient ? 'client-request-success' : ''}`} role="status">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-800">Request confirmation</p>
      <h2 className="mt-2 text-2xl font-semibold text-emerald-950">Your request was sent</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-900">A Partner will review your selected document and contact you using the details you provided.</p>
      <p className="mt-4 text-sm text-emerald-900">Reference: <span className="font-mono font-semibold">{reference}</span></p>
      <div className="mt-6 flex flex-wrap gap-3">
        {isPortalClient && <Link to="/client/requests" state={{ submitted: true, requestId }} className="inline-flex min-h-11 items-center border border-emerald-800 px-5 text-sm font-semibold text-emerald-950 hover:bg-emerald-100">View my request</Link>}
        <button type="button" onClick={startAnotherRequest} className="min-h-11 client-action-primary px-5 text-sm font-semibold">Browse documents</button>
      </div>
    </section>}

    {!loading && !error && !reference && !selected && !resumeDraftId && items.length > 0 && <ClientListTools categoryButtons query={query} onQuery={setQuery} filter={category} onFilter={setCategory} label="services" count={visibleItems.length} total={items.length} options={[{ value: '', label: 'All categories' }, ...categories.map(value => ({ value, label: value }))]} />}
    {!loading && !error && !reference && !selected && !resumeDraftId && (items.length ? <>
    {!visibleItems.length && <ClientNoMatches />}
    <section aria-label="Available legal documents" className={`grid gap-4 ${isPortalClient ? 'client-service-grid sm:grid-cols-2 xl:grid-cols-3' : 'sm:grid-cols-2'}`}>
      {visibleItems.map((item, index) => <article key={item.id} className={`client-service-card flex ${isPortalClient ? 'min-h-0' : 'min-h-56'} flex-col rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-pure-white)] p-5 sm:p-6`}>
        {isPortalClient && <span className="desk-service-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>}
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-cyan-edge)]">{item.category}</p>
        <h2 className="mt-3 text-xl font-semibold tracking-tight">{item.title}</h2>
        <p className="mt-2 flex-1 text-sm leading-6 text-[var(--color-warm-gray)]">{clientServiceDescription(item.description)}</p>
        <button type="button" onClick={() => chooseService(item)} className="mt-5 inline-flex min-h-11 items-center gap-3 self-start client-action-primary px-5 text-sm font-semibold"><span>Request this document</span><ArrowUpRight size={17} aria-hidden="true" /></button>
      </article>)}
    </section></> : <div className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-pure-white)] p-8 text-center">
      <h2 className="text-lg font-semibold">No documents are available yet</h2>
      <p className="mt-2 text-sm leading-6 text-[var(--color-warm-gray)]">Please check again later or contact support.</p>
    </div>)}

    {!loading && !reference && selected && (!isPortalClient || legacyIntake || !(selected.catalogTemplateId || selected.intakeTemplateId)) && <form ref={formRef} onSubmit={event => void submit(event)} aria-busy={saving} className={`client-service-intake space-y-6 rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-pure-white)] p-5 sm:p-7 ${isPortalClient ? 'client-request-form' : ''}`}>
      <button type="button" disabled={saving} onClick={() => { setSelected(null); setError(''); }} className="client-action-quiet min-h-0 border-0 bg-transparent px-0 text-sm font-semibold text-[var(--color-cyan-edge)] hover:underline">← All documents</button>
      <div className="border-b border-[var(--color-stone-border)] pb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-cyan-edge)]">Request a legal service</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight">{selected.title}</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--color-warm-gray)]">{selected.description}</p>
          {isPortalClient && <p className="mt-3 text-xs leading-5 text-[var(--color-warm-gray)]">A Partner will review your request and follow up. Sending this request does not create a legal document.</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {isPortalClient ? <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
          <p className="text-sm font-medium">Full name<span className="mt-2 block min-h-11 break-words rounded-md border border-[var(--color-stone-border)] bg-[var(--color-paper-mist)] px-3 py-3 font-normal">{currentUser.name}</span></p>
          <p className="text-sm font-medium">Verified email<span className="mt-2 block min-h-11 break-all rounded-md border border-[var(--color-stone-border)] bg-[var(--color-paper-mist)] px-3 py-3 font-normal">{currentUser.email}</span></p>
        </div> : <>
          <label className="text-sm font-medium sm:col-span-2">Full name *<input disabled={saving} required autoComplete="name" maxLength={100} value={contactName} onChange={event => setContactName(event.target.value)} className={inputClass} /></label>
          <label className="text-sm font-medium">Email address *<input disabled={saving} required type="email" autoComplete="email" maxLength={254} value={contactEmail} onChange={event => setContactEmail(event.target.value)} className={inputClass} /></label>
        </>}
        <label className="text-sm font-medium">Phone number *<input ref={phoneRef} disabled={saving} required type="tel" autoComplete="tel" maxLength={24} value={contactPhone} onChange={event => { event.target.setCustomValidity(''); setContactPhone(event.target.value); }} className={inputClass} /></label>
      </div>
      {!isPortalClient && <p className="max-w-3xl border-l-2 border-[var(--color-stone-muted)] pl-4 text-sm leading-6 text-[var(--color-warm-gray)]">Your contact details and selected service will be sent to the firm so a Partner can review and contact you.</p>}
      <button disabled={saving} className="min-h-11 client-action-primary px-5 text-sm font-semibold disabled:opacity-60">{saving ? 'Sending request…' : 'Send request'}</button>
    </form>}
  </div>;
};

