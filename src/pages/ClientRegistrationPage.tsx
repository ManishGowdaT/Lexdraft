import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Scale } from 'lucide-react';
import { getSafeReturnTo } from '../routing';
import { api } from '../services/api';
import '../components/client/client-auth.css';

export const ClientRegistrationPage: React.FC = () => {
  const [search] = useSearchParams();
  const returnTo = getSafeReturnTo(search.get('returnTo'));
  const loginLink = '/login' + (returnTo ? '?returnTo=' + encodeURIComponent(returnTo) : '');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError(''); setSubmitting(true);
    try {
      await api.post('/auth/client/register', { name, email, password });
      setSubmitted(true); setPassword('');
    } catch (e: any) { setError(e.message || 'Registration is temporarily unavailable.'); }
    finally { setSubmitting(false); }
  };

  return <main className="client-auth client-registration-page flex min-h-screen items-center justify-center px-4 py-10">
    <section className="client-auth-card w-full max-w-md rounded-xl border border-[#d9d8d1] bg-white p-7 shadow-xl sm:p-9" aria-labelledby="client-register-heading">
      <Link to="/" className="mb-7 flex items-center justify-center gap-2 text-sm font-semibold"><Scale size={20} aria-hidden="true"/>LexDraft</Link>
      {submitted ? <div role="status" className="text-center">
        <h1 id="client-register-heading" className="text-2xl font-semibold">Check your email</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">If this address can be used for a Client account, we’ll send a verification link. The link expires in 24 hours. After verifying, reopen your original case invitation or continue to sign in below.</p>
        <Link className="mt-6 inline-flex rounded-md bg-sky-700 px-4 py-3 font-semibold text-white" to={loginLink}>Continue to Client sign in</Link>
      </div> : <>
        <h1 id="client-register-heading" className="text-2xl font-semibold">Create a Client account</h1>
        <p className="mt-2 text-sm text-slate-600">Use your own account to access authorized Client services.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-sm font-medium">Full name<input className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5" required minLength={2} maxLength={100} autoComplete="name" value={name} onChange={e=>setName(e.target.value)} /></label>
          <label className="block text-sm font-medium">Email address<input className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5" type="email" required maxLength={254} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} /></label>
          <label className="block text-sm font-medium">Password<input className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5" type="password" required minLength={15} autoComplete="new-password" aria-describedby="client-password-help" value={password} onChange={e=>setPassword(e.target.value)} /></label>
          <p id="client-password-help" className="text-xs text-slate-500">Use at least 15 characters. Long passphrases are welcome.</p>
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          <button disabled={submitting} className="w-full rounded-md bg-sky-700 px-4 py-3 font-semibold text-white disabled:opacity-60">{submitting ? 'Creating account…' : 'Create Client account'}</button>
        </form>
      </>}
      <p className="mt-6 text-center text-sm text-slate-600">Already have an account? <Link className="font-semibold text-sky-800 hover:underline" to={loginLink}>Client sign in</Link></p>
      <Link to="/" className="mt-3 block text-center text-sm text-slate-500 hover:underline">Back to LexDraft home</Link>
    </section>
  </main>;
};

