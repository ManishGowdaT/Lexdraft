import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Scale } from 'lucide-react';
import { api } from '../services/api';
import { PageLoading } from '../components/common/PageLoading';
import '../components/client/client-auth.css';

type State = 'verifying' | 'verified' | 'invalid';

export const ClientEmailVerificationPage: React.FC = () => {
  const [state, setState] = useState<State>('verifying');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const tokenRef = React.useRef(window.location.hash.slice(1));
  const startedRef = React.useRef(false);
  const mountedRef = React.useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    const token = tokenRef.current;
    // Fragment is not sent in HTTP requests, then remove it from history before
    // making requests so analytics, screenshots and later navigation cannot retain it.
    if (window.location.hash) window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
    // React StrictMode replays effects in development. Keep the original fragment
    // in the ref and submit the one-time verification request only once.
    if (startedRef.current) return () => { mountedRef.current = false; };
    startedRef.current = true;
    if (!/^[a-f0-9]{64}$/i.test(token)) { setState('invalid'); return () => { mountedRef.current = false; }; }
    api.post('/auth/client/verify-email', { token }).then(() => {
      if (mountedRef.current) setState('verified');
    }).catch(() => {
      if (mountedRef.current) setState('invalid');
    });
    return () => { mountedRef.current = false; };
  }, []);

  const resend = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setNotice('');
    try {
      const response = await api.post('/auth/client/resend-verification', { email });
      setNotice(response.message || 'If verification is available, a new email will be sent.');
    } catch { setNotice('If verification is available, a new email will be sent.'); }
    finally { setBusy(false); }
  };

  return <main className="client-auth client-verification-page flex min-h-screen items-center justify-center px-4 py-10">
    <section className="client-auth-card w-full max-w-md rounded-xl border border-[#d9d8d1] bg-white p-7 text-center shadow-xl sm:p-9" aria-live="polite">
      <Link to="/" className="mb-7 flex items-center justify-center gap-2 text-sm font-semibold"><Scale size={20} aria-hidden="true"/>LexDraft</Link>
      {state === 'verifying' ? <><h1 className="text-2xl font-semibold">Verifying your email</h1><PageLoading message="Please wait while we confirm your address…" /></> : null}
      {state === 'verified' ? <><h1 className="text-2xl font-semibold">Email verified</h1><p className="mt-3 text-sm text-slate-600">Your Client account is ready. Sign in to continue.</p><Link to="/login" className="mt-6 inline-flex rounded-md bg-sky-700 px-4 py-3 font-semibold text-white">Sign in to LexDraft</Link></> : null}
      {state === 'invalid' ? <><h1 className="text-2xl font-semibold">Link invalid or expired</h1><p className="mt-3 text-sm text-slate-600">Request a fresh verification email using the address you registered.</p>
        <form onSubmit={resend} className="mt-6 space-y-3 text-left"><label className="block text-sm font-medium">Email address<input className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5" type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} /></label><button disabled={busy} className="w-full rounded-md bg-sky-700 px-4 py-3 font-semibold text-white disabled:opacity-60">{busy ? 'Sending…' : 'Send verification email'}</button>{notice && <p role="status" className="text-sm text-slate-600">{notice}</p>}</form>
      </> : null}
      <Link to="/login" className="mt-6 block text-sm text-slate-600 hover:underline">Return to sign in</Link>
    </section>
  </main>;
};
