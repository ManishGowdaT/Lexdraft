import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ArrowLeft, Eye, EyeOff, Scale } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Toast } from '../common/Toast';
import { getSafeReturnTo } from '../../routing';
import { getRememberedEmail } from '../../utils/rememberedCredentials';
import { api } from '../../services/api';
import type { UserRole } from '../../types';
import '../client/client-auth.css';

type LoginPageProps = { expectedRole?: UserRole };

const roleDetails: Partial<Record<UserRole, { label: string; route: string; destination: string }>> = {
  boss: { label: 'Partner', route: '/login/partner', destination: '/partner-dashboard' },
  employee: { label: 'Lawyer', route: '/login/lawyer', destination: '/my-workbench' },
};
const clientDetails = { label: 'Client', route: '/client/login', destination: '/client' };

export const LoginPage: React.FC<LoginPageProps> = ({ expectedRole }) => {
  const { login, showToast } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(() => getRememberedEmail() ?? '');
  const [password, setPassword] = useState('');
  const [rememberEmail, setRememberEmail] = useState(Boolean(getRememberedEmail()));
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [forgotPassword, setForgotPassword] = useState(false);
  const [resetSubmitting, setResetSubmitting] = useState(false);

  const returnTo = getSafeReturnTo(searchParams.get('returnTo'));
  const role = expectedRole === 'client' ? clientDetails : expectedRole ? roleDetails[expectedRole] : undefined;
  const isClientLogin = expectedRole === 'client';

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      try {
        if (rememberEmail) localStorage.setItem('lexdraft_remembered_email', email.trim());
        else localStorage.removeItem('lexdraft_remembered_email');
      } catch { /* Remembered email is optional and must not block sign-in. */ }

      const authenticatedRole = await login(email, password, expectedRole);
      setPassword('');
      if (!authenticatedRole) return;
      navigate(returnTo ?? (authenticatedRole === 'client' ? clientDetails.destination : roleDetails[authenticatedRole]?.destination ?? '/'), { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setResetSubmitting(true);
    try {
      const result = await api.post('/auth/forgot-password', { email: email.trim() });
      showToast(result.message || 'If an account exists with this email, a password reset link has been sent.', 'success');
      setForgotPassword(false);
    } catch (error: any) {
      showToast(error.message || 'Failed to send password reset email.', 'error');
    } finally {
      setResetSubmitting(false);
    }
  };

  const returnToQuery = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : '';

  return (
    <>
    <main className={isClientLogin ? 'client-auth min-h-screen px-5 py-12' : 'min-h-screen bg-[#f7f6f2] px-5 py-12 text-[#151718]'}>
      <div className="mx-auto flex min-h-[calc(100vh-6rem)] w-full max-w-md flex-col justify-center">
        <Link to="/" className="mb-8 inline-flex items-center gap-2 self-center text-sm font-semibold text-[#151718]">
          <Scale size={20} aria-hidden="true" /> LexDraft
        </Link>
        <section className="rounded-xl border border-[#d9d8d1] bg-white p-7 shadow-xl sm:p-9" aria-labelledby="login-heading">
          {role ? (
            <>
              {expectedRole !== 'client' && <Link to={`/login${returnToQuery}`} className="mb-5 inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-950">
                <ArrowLeft size={16} aria-hidden="true" /> All sign-in options
              </Link>}
              <h1 id="login-heading" className="text-2xl font-semibold">{role.label} sign in</h1>
              {isClientLogin && <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-cyan-edge)]">Secure client access</p>}
              <p className="mt-2 text-sm leading-6 text-slate-600">Sign in to your LexDraft {role.label.toLowerCase()} workspace.</p>
              {expectedRole !== 'client' && <div className="mt-5 grid grid-cols-2 gap-2" aria-label="Choose workspace role">
                {(Object.keys(roleDetails) as Array<'boss' | 'employee'>).map(candidate => (
                  <Link key={candidate} to={`${roleDetails[candidate]!.route}${returnToQuery}`} aria-current={candidate === expectedRole ? 'page' : undefined}
                    className={`rounded-md border px-3 py-2 text-center text-sm ${candidate === expectedRole ? 'border-sky-700 bg-sky-700 text-white' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
                    {roleDetails[candidate]!.label}
                  </Link>
                ))}
              </div>}
              {forgotPassword ? (
                <form onSubmit={handleForgotPassword} className="mt-6 space-y-4">
                  <label className="block text-sm font-medium" htmlFor="login-email-reset">Email address</label>
                  <input id="login-email-reset" type="email" required autoComplete="email" value={email} onChange={event => setEmail(event.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2.5" />
                  <button disabled={resetSubmitting} className="w-full rounded-md bg-sky-700 px-4 py-3 font-semibold text-white disabled:opacity-60">
                    {resetSubmitting ? 'Sending…' : 'Send reset link'}
                  </button>
                  <button type="button" onClick={() => setForgotPassword(false)} className="w-full text-sm text-slate-600">Back to sign in</button>
                </form>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium" htmlFor="login-email">Email address</label>
                    <input id="login-email" type="email" required autoComplete="username" value={email} onChange={event => setEmail(event.target.value)}
                      className="w-full rounded-md border border-slate-300 px-3 py-2.5" placeholder={isClientLogin ? 'you@example.com' : 'name@firm.com'} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium" htmlFor="login-password">Password</label>
                    <div className="relative">
                      <input id="login-password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" value={password}
                        onChange={event => setPassword(event.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2.5 pr-11" />
                      <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 px-3 text-slate-600">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <label className="flex items-center gap-2 text-slate-600">
                      <input type="checkbox" checked={rememberEmail} onChange={event => setRememberEmail(event.target.checked)} /> Remember email on this device
                    </label>
                    <button type="button" onClick={() => setForgotPassword(true)} className="shrink-0 text-sky-800 hover:underline">Forgot password?</button>
                  </div>
                  <button disabled={submitting} className="w-full rounded-md bg-sky-700 px-4 py-3 font-semibold text-white disabled:opacity-60">
                    {submitting ? 'Signing in…' : 'Sign in to LexDraft'}
                  </button>
                </form>
              )}
              {expectedRole === 'client' && !forgotPassword && <p className="mt-5 text-center text-sm text-slate-600">New to LexDraft? <Link className="font-semibold text-sky-800 hover:underline" to={`/client/register${returnToQuery}`}>Create a Client account</Link></p>}
            </>
          ) : (
            <>
              <h1 id="login-heading" className="text-2xl font-semibold">Workspace sign in</h1>
              <p className="mt-2 text-sm text-slate-600">Choose the workspace you want to sign in to.</p>
              <div className="mt-7 grid gap-3">
                {(Object.keys(roleDetails) as Array<'boss' | 'employee'>).map(candidate => (
                  <Link key={candidate} to={`${roleDetails[candidate]!.route}${returnToQuery}`}
                    className="rounded-md border border-slate-300 px-4 py-3 font-medium hover:border-sky-700 hover:bg-sky-50">
                    Continue as {roleDetails[candidate]!.label} <span aria-hidden="true">→</span>
                  </Link>
                ))}
              </div>
              <Link to="/" className="mt-6 block text-center text-sm text-slate-600 hover:underline">Back to LexDraft home</Link>
            </>
          )}
        </section>
      </div>
    </main>
    <Toast />
    </>
  );
};
