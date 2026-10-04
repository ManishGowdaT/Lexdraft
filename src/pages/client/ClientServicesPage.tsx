import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { api, ApiError } from '../../services/api';
import { useApp } from '../../context/AppContext';

type ServiceItem = {
  id: string;
  catalogTemplateId?: string;
  title: string;
  description: string;
  category: string;
};

const inputClass = 'mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-950';

export const ClientServicesPage: React.FC = () => {
  const [items, setItems] = React.useState<ServiceItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [selected, setSelected] = React.useState<ServiceItem | null>(null);
  const [contactName, setContactName] = React.useState('');
  const [contactEmail, setContactEmail] = React.useState('');
  const [contactPhone, setContactPhone] = React.useState('');
  const [submissionKey, setSubmissionKey] = React.useState('');
  const [reference, setReference] = React.useState('');
  const [requestId, setRequestId] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const { currentUser, isAuthenticated, isAuthChecking } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const isPortalClient = isAuthenticated && currentUser.role === 'client';
  const isPublicServicesRoute = location.pathname === '/services';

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
    setSelected(item);
    setSubmissionKey(crypto.randomUUID());
    setError('');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || !submissionKey) return;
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
      setSaving(false);
    }
  };

  const startAnotherRequest = () => {
    setSelected(null);
    setReference('');
    setRequestId('');
    setContactName('');
    setContactEmail('');
    setContactPhone('');
    setSubmissionKey('');
    setError('');
  };

  if (isPublicServicesRoute && isAuthChecking) return <p role="status" className="text-sm text-slate-500">Checking your account…</p>;
  if (isPublicServicesRoute && isPortalClient) return <p role="status" className="text-sm text-slate-500">Opening your Client workspace…</p>;
  if (loading) return <p role="status" className="text-sm text-slate-500">Loading available documents…</p>;

  return <div className="mx-auto max-w-4xl space-y-6">
    <header>
      <p className="text-xs font-semibold uppercase tracking-widest text-sky-800">Legal services</p>
      <h1 className="mt-2 text-3xl font-semibold">Available documents</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">Choose the agreement you need. Share your contact details and a Partner will review your request.</p>
    </header>

    {error && <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/30 dark:text-rose-200">{error}<button type="button" onClick={() => void loadServices()} className="ml-3 underline">Try again</button></div>}

    {reference ? <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 dark:border-emerald-900 dark:bg-emerald-950/30" role="status">
      <h2 className="text-xl font-semibold text-emerald-950 dark:text-emerald-100">Your request was sent</h2>
      <p className="mt-2 text-sm leading-6 text-emerald-900 dark:text-emerald-200">A Partner will review your selected document and contact you using the details you provided.</p>
      <p className="mt-3 text-sm text-emerald-900 dark:text-emerald-200">Reference: <span className="font-mono font-semibold">{reference}</span></p>
      {isPortalClient && <Link to="/client/requests" state={{ submitted: true, requestId }} className="mt-4 inline-flex min-h-10 items-center rounded-lg border border-emerald-800 px-4 text-sm font-semibold text-emerald-950 hover:bg-emerald-100 dark:border-emerald-300 dark:text-emerald-100 dark:hover:bg-emerald-900/40">View my request</Link>}
      <button type="button" onClick={startAnotherRequest} className="mt-5 min-h-10 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white dark:bg-slate-100 dark:text-slate-900">Browse documents</button>
    </section> : !selected ? items.length ? <div className="grid gap-4 sm:grid-cols-2">
      {items.map(item => <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs font-semibold uppercase tracking-wider text-sky-800">{item.category}</p>
        <h2 className="mt-2 text-lg font-semibold">{item.title}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{item.description}</p>
        <button type="button" onClick={() => chooseService(item)} className="mt-4 min-h-10 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900">Request this document</button>
      </article>)}
    </div> : <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
      <h2 className="font-semibold">No documents are available yet</h2>
      <p className="mt-2 text-sm text-slate-500">Please check again later or contact support.</p>
    </div> : <form onSubmit={event => void submit(event)} className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-7 dark:border-slate-800 dark:bg-slate-900">
      <button type="button" onClick={() => { setSelected(null); setError(''); }} className="text-sm text-sky-800 hover:underline dark:text-sky-300">← All documents</button>
      <div><p className="text-xs font-semibold uppercase tracking-wider text-sky-800">Selected document</p><h2 className="mt-1 text-xl font-semibold">{selected.title}</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{selected.description}</p></div>
      <div className="grid gap-4 sm:grid-cols-2">
        {isPortalClient ? <div className="sm:col-span-2 grid gap-4 sm:grid-cols-2"><p className="text-sm">Full name <span className="mt-1 block min-h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 dark:border-slate-700 dark:bg-slate-900">{currentUser.name}</span></p><p className="text-sm">Verified email <span className="mt-1 block min-h-11 break-all rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 dark:border-slate-700 dark:bg-slate-900">{currentUser.email}</span></p></div> : <><label className="text-sm font-medium sm:col-span-2">Full name *<input required autoComplete="name" maxLength={100} value={contactName} onChange={event => setContactName(event.target.value)} className={inputClass} /></label>
        <label className="text-sm font-medium">Email address *<input required type="email" autoComplete="email" maxLength={254} value={contactEmail} onChange={event => setContactEmail(event.target.value)} className={inputClass} /></label></>}
        <label className="text-sm font-medium">Phone number *<input required type="tel" autoComplete="tel" maxLength={24} value={contactPhone} onChange={event => setContactPhone(event.target.value)} className={inputClass} /></label>
      </div>
      <p className="text-xs leading-5 text-slate-500">Your contact details and selected document will be sent to the firm so a Partner can review and contact you. This request does not create a legal document.</p>
      <button disabled={saving} className="min-h-11 rounded-lg bg-slate-900 px-5 text-sm font-semibold text-white disabled:opacity-60 dark:bg-slate-100 dark:text-slate-900">{saving ? 'Sending request…' : 'Send request'}</button>
    </form>}
  </div>;
};

