import React from 'react';
import { api } from '../../services/api';
import { useWorkspace, card } from './ClientWorkspacePages';

let checkoutLoader: Promise<void> | undefined;
function loadCheckout() {
  checkoutLoader ??= new Promise<void>((resolve, reject) => {
    if ((window as any).Razorpay) { resolve(); return; }
    const script = document.createElement('script'); script.src = 'https://checkout.razorpay.com/v1/checkout.js'; script.onload = () => resolve(); script.onerror = () => { checkoutLoader = undefined; script.remove(); reject(new Error('Payment checkout could not load. Please retry.')); }; document.head.appendChild(script);
  }); return checkoutLoader;
}

export function ClientFulfillmentPanel({ releaseId, matterId }: { releaseId: string; matterId: string }) {
  const state = useWorkspace(`/client/matters/${matterId}/lifecycle`);
  const [option, setOption] = React.useState('STANDARD'); const [name, setName] = React.useState(''); const [phone, setPhone] = React.useState(''); const [address, setAddress] = React.useState('');
  const [quote, setQuote] = React.useState<any>(null); const [busy, setBusy] = React.useState(false); const [message, setMessage] = React.useState('');
  const base = `/client/documents/${releaseId}/fulfillment`;
  const arrange = async (event: React.FormEvent) => { event.preventDefault(); setBusy(true); setMessage(''); setQuote(null);
    try { const r = await api.post(`${base}/quote`, { deliveryOption: option, recipientName: name, recipientPhone: phone, address }); setQuote(r.data); setMessage(option === 'SELF_PICKUP' ? 'Pickup arranged. Check case updates for collection details.' : 'Quote prepared by the server. Review the total before checkout.'); state.refresh(); }
    catch(e) {setMessage(e instanceof Error ? e.message : 'Could not prepare quote.');} finally {setBusy(false);}
  };
  const pay = async () => {setBusy(true);setMessage('');try {
    await loadCheckout(); const response=await api.post(`${base}/order`,{quoteId:quote.quoteId}); const order=response.data;
    if(order.status === 'PAID') {setMessage('Payment is already confirmed.');state.refresh();setBusy(false);return;}
    const checkout = new (window as any).Razorpay({key:response.razorpayKeyId,order_id:order.razorpayOrderId,amount:order.amountPaise,currency:order.currency,name:'LexDraft — TEST checkout',
      handler: async (result: any) => {try {await api.post(`${base}/verify`,{paymentOrderId:order.paymentOrderId,razorpayPaymentId:result.razorpay_payment_id,razorpaySignature:result.razorpay_signature});setMessage('Test payment verified by the server.');state.refresh();}catch(e){setMessage(e instanceof Error ? e.message : 'Payment verification failed. Contact your legal team before retrying.');}finally{setBusy(false);}},
      modal:{ondismiss:()=>{setBusy(false);setMessage('Checkout closed. Payment has not been confirmed here.');}}
    }); checkout.on('payment.failed',()=>{setMessage('Payment failed. Check your case payment status before retrying.');setBusy(false);state.refresh();}); checkout.open();
  }catch(e){setMessage(e instanceof Error ? e.message : 'Checkout is unavailable.');setBusy(false);}};
  if(state.error) return <p role="alert" className={card}>{state.error}</p>;
  if(!state.data?.permissions.canPay) return null;
  return <section className={`${card} mt-6`}><h2 className="font-semibold">Arrange payment and fulfillment</h2><p className="mt-2 text-sm text-amber-800">The existing provider uses Razorpay TEST payments and simulated delivery. This does not collect a live production payment.</p><form onSubmit={arrange} className="mt-4 grid gap-3 sm:grid-cols-2"><label>Delivery option<select value={option} onChange={e=>{setOption(e.target.value);setQuote(null);}} className="mt-1 block w-full rounded border p-2">{['STANDARD','NEXT_DAY','SAME_DAY','SELF_PICKUP'].map(o=><option key={o} value={o}>{o.replaceAll('_',' ')}</option>)}</select></label><label>Recipient name<input maxLength={120} required value={name} onChange={e=>{setName(e.target.value);setQuote(null);}} className="mt-1 block w-full rounded border p-2"/></label><label>Phone<input maxLength={24} required value={phone} onChange={e=>{setPhone(e.target.value);setQuote(null);}} className="mt-1 block w-full rounded border p-2"/></label><label>Delivery address<input maxLength={1000} required={option !== 'SELF_PICKUP'} value={address} onChange={e=>{setAddress(e.target.value);setQuote(null);}} className="mt-1 block w-full rounded border p-2"/></label><button disabled={busy} className="rounded border px-4 py-3 disabled:opacity-50">{busy ? 'Processing…' : option === 'SELF_PICKUP' ? 'Arrange pickup' : 'Get fulfillment quote'}</button></form>{quote && <div className="mt-4"><p>Server total: {quote.currency} {(quote.totalPaise/100).toFixed(2)}</p>{quote.totalPaise > 0 && <button disabled={busy} onClick={()=>void pay()} className="mt-3 rounded bg-slate-900 px-4 py-3 text-white disabled:opacity-50">Open TEST checkout</button>}</div>}{message && <p role="status" className="mt-4">{message}</p>}</section>;
}
