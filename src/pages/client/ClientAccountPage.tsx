import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, Mail, UserRound } from 'lucide-react';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';

export const ClientAccountPage: React.FC = () => {
  const { currentUser } = useApp();
  const [resetNotice, setResetNotice] = useState('');
  const [resetError, setResetError] = useState('');
  const [sending, setSending] = useState(false);

  const requestPasswordReset = async () => {
    setSending(true);
    setResetNotice('');
    setResetError('');
    try {
      const result = await api.post('/auth/forgot-password', { email: currentUser.email });
      setResetNotice(result.message || 'If an account exists with this email, a password reset link has been sent.');
    } catch (error: any) {
      setResetError(error.message || 'We could not send the reset email. Try again shortly.');
    } finally {
      setSending(false);
    }
  };

  return <div className="mx-auto max-w-4xl space-y-8">
    <header className="max-w-2xl border-b border-[var(--color-stone-border)] pb-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--color-cyan-edge)]">Personal settings</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Account</h1>
      <p className="mt-3 text-base leading-7 text-[var(--color-warm-gray)]">Review the contact details associated with your sign-in.</p>
    </header>

    <section className="overflow-hidden rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-pure-white)]" aria-labelledby="profile-title">
      <div className="flex items-center gap-3 border-b border-[var(--color-stone-border)] px-5 py-4 sm:px-6">
        <span className="grid size-10 place-items-center rounded-full bg-[var(--color-paper-mist)] text-[var(--color-cyan-edge)]"><UserRound size={18} aria-hidden="true" /></span>
        <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-warm-gray)]">Account details</p><h2 id="profile-title" className="mt-1 text-lg font-semibold">Profile</h2></div>
      </div>
      <dl className="divide-y divide-[var(--color-stone-border)]">
        <div className="grid gap-1 px-5 py-4 sm:grid-cols-[200px_minmax(0,1fr)] sm:items-center sm:gap-5 sm:px-6">
          <dt className="text-sm text-[var(--color-warm-gray)]">Name</dt>
          <dd className="break-words text-sm font-medium">{currentUser.name}</dd>
        </div>
        <div className="grid gap-1 px-5 py-4 sm:grid-cols-[200px_minmax(0,1fr)] sm:items-center sm:gap-5 sm:px-6">
          <dt className="flex items-center gap-2 text-sm text-[var(--color-warm-gray)]"><Mail size={15} aria-hidden="true" />Verified email</dt>
          <dd className="break-all text-sm font-medium">{currentUser.email}</dd>
        </div>
        <div className="grid gap-1 px-5 py-4 sm:grid-cols-[200px_minmax(0,1fr)] sm:items-center sm:gap-5 sm:px-6">
          <dt className="text-sm text-[var(--color-warm-gray)]">Account type</dt>
          <dd className="text-sm font-medium">Client</dd>
        </div>
      </dl>
      <p className="border-t border-[var(--color-stone-border)] bg-[var(--color-paper-mist)] px-5 py-4 text-sm leading-6 text-[var(--color-warm-gray)] sm:px-6">For a name or email correction, contact your legal team. Email changes require verification and are not available from this page.</p>
    </section>

    <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-pure-white)] p-5 sm:p-6" aria-labelledby="password-title">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-[var(--color-paper-mist)] text-[var(--color-cyan-edge)]"><KeyRound size={18} aria-hidden="true" /></span>
        <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-warm-gray)]">Sign-in protection</p><h2 id="password-title" className="mt-1 text-lg font-semibold">Password and security</h2></div>
      </div>
      <p className="mt-4 max-w-3xl text-sm leading-6 text-[var(--color-warm-gray)]">Send a password reset link to your verified email. Completing a reset signs out other active sessions.</p>
      {resetNotice && <p className="mt-5 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm leading-6 text-emerald-900" role="status"><CheckCircle2 size={17} className="mt-0.5 shrink-0" aria-hidden="true" />{resetNotice}</p>}
      {resetError && <p className="mt-5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm leading-6 text-rose-900" role="alert"><AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />{resetError}</p>}
      <button type="button" onClick={() => void requestPasswordReset()} disabled={sending} className="mt-5 inline-flex min-h-11 items-center gap-2 client-action-primary px-5 text-sm font-semibold text-white disabled:opacity-60">
        <Mail size={16} aria-hidden="true" />{sending ? 'Sending reset link…' : 'Send password reset link'}
      </button>
    </section>
  </div>;
};
