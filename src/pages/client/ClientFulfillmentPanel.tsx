import React from 'react';
import { AlertCircle, CheckCircle2, CreditCard, Info, PackageCheck } from 'lucide-react';
import { api } from '../../services/api';
import { useWorkspace, card } from './ClientWorkspacePages';

let checkoutLoader: Promise<void> | undefined;

function loadCheckout() {
  checkoutLoader ??= new Promise<void>((resolve, reject) => {
    if ((window as any).Razorpay) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve();
    script.onerror = () => {
      checkoutLoader = undefined;
      script.remove();
      reject(new Error('Payment checkout could not load. Please retry.'));
    };
    document.head.appendChild(script);
  });
  return checkoutLoader;
}

type FeedbackKind = 'success' | 'error' | 'info';

const inputClass = 'mt-2 block min-h-11 w-full rounded-md border border-[var(--color-stone-border)] bg-[var(--color-pure-white)] px-3 py-2 text-sm text-[var(--color-ink-black)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-cyan-edge)]';

export function ClientFulfillmentPanel({ releaseId, matterId }: { releaseId: string; matterId: string }) {
  const state = useWorkspace(`/client/matters/${matterId}/lifecycle`);
  const [option, setOption] = React.useState('STANDARD');
  const [name, setName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [address, setAddress] = React.useState('');
  const [quote, setQuote] = React.useState<any>(null);
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState('');
  const [feedbackKind, setFeedbackKind] = React.useState<FeedbackKind>('info');
  const base = `/client/documents/${releaseId}/fulfillment`;

  const arrange = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setQuote(null);
    try {
      const response = await api.post(`${base}/quote`, { deliveryOption: option, recipientName: name, recipientPhone: phone, address });
      setQuote(response.data);
      setMessage(option === 'SELF_PICKUP' ? 'Pickup arranged. Check case updates for collection details.' : 'Quote prepared by the server. Review the total before checkout.');
      setFeedbackKind('success');
      state.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not prepare quote.');
      setFeedbackKind('error');
    } finally {
      setBusy(false);
    }
  };

  const pay = async () => {
    setBusy(true);
    setMessage('');
    try {
      await loadCheckout();
      const response = await api.post(`${base}/order`, { quoteId: quote.quoteId });
      const order = response.data;
      if (order.status === 'PAID') {
        setMessage('Payment is already confirmed.');
        setFeedbackKind('success');
        state.refresh();
        setBusy(false);
        return;
      }

      const checkout = new (window as any).Razorpay({
        key: response.razorpayKeyId,
        order_id: order.razorpayOrderId,
        amount: order.amountPaise,
        currency: order.currency,
        name: 'LexDraft — TEST checkout',
        handler: async (result: any) => {
          try {
            await api.post(`${base}/verify`, {
              paymentOrderId: order.paymentOrderId,
              razorpayPaymentId: result.razorpay_payment_id,
              razorpaySignature: result.razorpay_signature,
            });
            setMessage('Test payment verified by the server.');
            setFeedbackKind('success');
            state.refresh();
          } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Payment verification failed. Contact your legal team before retrying.');
            setFeedbackKind('error');
          } finally {
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setMessage('Checkout closed. Payment has not been confirmed here.');
            setFeedbackKind('info');
          },
        },
      });
      checkout.on('payment.failed', () => {
        setMessage('Payment failed. Check your case payment status before retrying.');
        setFeedbackKind('error');
        setBusy(false);
        state.refresh();
      });
      checkout.open();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Checkout is unavailable.');
      setFeedbackKind('error');
      setBusy(false);
    }
  };

  if (state.error) return <p role="alert" className={card}>{state.error}</p>;
  if (!state.data?.permissions.canPay) return null;

  return <section className={`${card} client-fulfillment-panel mt-6 space-y-6 p-5 sm:p-7`} aria-labelledby="fulfillment-heading" aria-busy={busy}>
    <header>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-cyan-edge)]">Optional service</p>
      <h2 id="fulfillment-heading" className="mt-2 text-xl font-semibold">Arrange payment and fulfillment</h2>
      <p className="mt-2 text-sm leading-6 text-[var(--color-warm-gray)]">Choose delivery or pickup and review the server-prepared total before checkout.</p>
    </header>

    <div className="client-test-service-note flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950" role="note">
      <Info size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <p className="text-sm leading-6"><strong>TEST service:</strong> The existing provider uses Razorpay TEST payments and simulated delivery. This does not collect a live production payment.</p>
    </div>

    <form onSubmit={arrange} className="client-fulfillment-form grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-medium">Delivery option
        <select value={option} onChange={event => { setOption(event.target.value); setQuote(null); }} className={inputClass}>
          {['STANDARD', 'NEXT_DAY', 'SAME_DAY', 'SELF_PICKUP'].map(value => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium">Recipient name <span aria-hidden="true" className="client-required-mark">*</span><span className="sr-only">(required)</span>
        <input maxLength={120} required autoComplete="name" value={name} onChange={event => { setName(event.target.value); setQuote(null); }} className={inputClass} />
      </label>
      <label className="text-sm font-medium">Phone <span aria-hidden="true" className="client-required-mark">*</span><span className="sr-only">(required)</span>
        <input type="tel" maxLength={24} required autoComplete="tel" value={phone} onChange={event => { setPhone(event.target.value); setQuote(null); }} className={inputClass} />
      </label>
      <label className="text-sm font-medium">Delivery address{option !== 'SELF_PICKUP' && <span aria-hidden="true"> *</span>}
        <input maxLength={1000} required={option !== 'SELF_PICKUP'} autoComplete="street-address" value={address} onChange={event => { setAddress(event.target.value); setQuote(null); }} className={inputClass} />
        {option === 'SELF_PICKUP' && <span className="mt-1 block text-xs font-normal text-[var(--color-warm-gray)]">Not required for self pickup.</span>}
      </label>
      <div className="sm:col-span-2">
        <button type="submit" disabled={busy} className="inline-flex min-h-11 items-center gap-2 client-action-primary px-5 text-sm font-semibold text-white disabled:opacity-50">
          <PackageCheck size={16} aria-hidden="true" />{busy ? 'Processing…' : option === 'SELF_PICKUP' ? 'Arrange pickup' : 'Get fulfillment quote'}
        </button>
      </div>
    </form>

    {quote && <section className="client-fulfillment-quote rounded-lg border border-[var(--color-stone-border)] bg-[var(--color-paper-mist)] p-4 sm:p-5" aria-label="Server quote">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-warm-gray)]">Server-prepared total</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight">{quote.currency} {(quote.totalPaise / 100).toFixed(2)}</p>
        </div>
        {quote.totalPaise > 0 && <button type="button" disabled={busy} onClick={() => void pay()} className="inline-flex min-h-11 items-center gap-2 client-action-primary px-5 text-sm font-semibold text-white disabled:opacity-50">
          <CreditCard size={16} aria-hidden="true" />Open TEST checkout
        </button>}
      </div>
      {quote.totalPaise > 0 && <p className="mt-4 border-t border-[var(--color-stone-border)] pt-3 text-xs leading-5 text-amber-900"><strong>TEST checkout only.</strong> Payment is not collected as a live production transaction; delivery remains simulated.</p>}
    </section>}

    {message && <p role={feedbackKind === 'error' ? 'alert' : 'status'} className={`client-fulfillment-feedback client-feedback-${feedbackKind} flex items-start gap-2 rounded-lg border p-3 text-sm leading-6 ${feedbackKind === 'success'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
      : feedbackKind === 'error'
        ? 'border-rose-200 bg-rose-50 text-rose-900'
        : 'border-[var(--color-stone-border)] bg-[var(--color-paper-mist)] text-[var(--color-ink-black)]'
    }`}>
      {feedbackKind === 'success' ? <CheckCircle2 size={17} className="mt-0.5 shrink-0" aria-hidden="true" /> : feedbackKind === 'error' ? <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" /> : <Info size={17} className="mt-0.5 shrink-0" aria-hidden="true" />}
      {message}
    </p>}
  </section>;
}
