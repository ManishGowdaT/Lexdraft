import React, { useState } from 'react';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';

export const ClientAccountPage: React.FC = () => {
  const { currentUser } = useApp();
  const [resetNotice, setResetNotice] = useState('');
  const [resetError, setResetError] = useState('');
  const [sending, setSending] = useState(false);

  const requestPasswordReset = async () => {
    setSending(true); setResetNotice(''); setResetError('');
    try {
      const result = await api.post('/auth/forgot-password', { email: currentUser.email });
      setResetNotice(result.message || 'If an account exists with this email, a password reset link has been sent.');
    } catch (error: any) {
      setResetError(error.message || 'We could not send the reset email. Try again shortly.');
    } finally { setSending(false); }
  };

  return <div className="mx-auto max-w-3xl space-y-7">
    <section><p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-800 dark:text-sky-300">Personal settings</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Account</h1><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">Review the contact details associated with your sign-in.</p></section>
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" aria-labelledby="profile-title">
      <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800"><h2 id="profile-title" className="font-semibold">Profile</h2></div>
      <dl className="divide-y divide-slate-100 dark:divide-slate-800">
        <div className="grid gap-1 px-5 py-4 sm:grid-cols-[160px_1fr] sm:gap-4"><dt className="text-sm text-slate-500">Name</dt><dd className="text-sm font-medium">{currentUser.name}</dd></div>
        <div className="grid gap-1 px-5 py-4 sm:grid-cols-[160px_1fr] sm:gap-4"><dt className="text-sm text-slate-500">Email</dt><dd className="break-all text-sm font-medium">{currentUser.email}</dd></div>
        <div className="grid gap-1 px-5 py-4 sm:grid-cols-[160px_1fr] sm:gap-4"><dt className="text-sm text-slate-500">Account type</dt><dd className="text-sm font-medium">Client</dd></div>
      </dl>
      <p className="border-t border-slate-100 px-5 py-3 text-xs leading-5 text-slate-500 dark:border-slate-800">For a name or email correction, contact your legal team. Email changes require verification and are not available from this page.</p>
    </section>
    <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900" aria-labelledby="password-title">
      <h2 id="password-title" className="font-semibold">Password and security</h2><p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">Send a password reset link to your verified email. Completing a reset signs out other active sessions.</p>
      {resetNotice && <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200" role="status">{resetNotice}</p>}
      {resetError && <p className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200" role="alert">{resetError}</p>}
      <button type="button" onClick={() => void requestPasswordReset()} disabled={sending} className="mt-4 min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600 disabled:opacity-60 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200">{sending ? 'Sending reset link…' : 'Send password reset link'}</button>
    </section>
  </div>;
};
