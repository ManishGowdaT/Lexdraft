import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Eye, EyeOff, Scale } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Toast } from '../common/Toast';
import { getRoleSafeReturnTo, getSafeReturnTo } from '../../routing';
import { getRememberedEmail } from '../../utils/rememberedCredentials';
import { api } from '../../services/api';
import '../client/client-auth.css';

export const LoginPage: React.FC = () => {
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

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      try {
        if (rememberEmail) localStorage.setItem('lexdraft_remembered_email', email.trim());
        else localStorage.removeItem('lexdraft_remembered_email');
      } catch { /* Remembered email is optional and must not block sign-in. */ }

      // The server resolves the account's role from its stored user record.
      const authenticatedRole = await login(email, password);
      setPassword('');
      if (!authenticatedRole) return;
      navigate(getRoleSafeReturnTo(returnTo, authenticatedRole) ?? (authenticatedRole === 'client' ? '/client' : authenticatedRole === 'boss' ? '/partner-dashboard' : '/my-workbench'), { replace: true });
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
      <main className="client-auth client-login-page min-h-screen px-5 py-12">
        <div className="mx-auto flex min-h-[calc(100vh-6rem)] w-full max-w-md flex-col justify-center">
          <Link to="/" className="mb-8 inline-flex items-center gap-2 self-center text-sm font-semibold text-[#151718]">
            <Scale size={20} aria-hidden="true" /> LexDraft
          </Link>
          <section className="client-auth-card rounded-xl border border-[#d9d8d1] bg-white p-7 shadow-xl sm:p-9" aria-labelledby="login-heading">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-cyan-edge)]">Secure account access</p>
            <h1 id="login-heading" className="mt-2 text-2xl font-semibold">Sign in to LexDraft</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">Use your account email and password. We’ll open the workspace assigned to your account.</p>
            {forgotPassword ? (
              <form onSubmit={handleForgotPassword} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium" htmlFor="login-email-reset">Email address</label>
                  <input id="login-email-reset" type="email" required autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2.5" />
                </div>
                <button disabled={resetSubmitting} className="w-full rounded-md bg-sky-700 px-4 py-3 font-semibold text-white disabled:opacity-60">
                  {resetSubmitting ? 'Sending…' : 'Send reset link'}
                </button>
                <button type="button" onClick={() => setForgotPassword(false)} className="w-full text-sm text-slate-600">Back to sign in</button>
              </form>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium" htmlFor="login-email">Email address</label>
                  <input id="login-email" type="email" required autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2.5" placeholder="name@example.com" />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium" htmlFor="login-password">Password</label>
                  <div className="relative">
                    <input id="login-password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2.5 pr-11" />
                    <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-0 px-3 text-slate-600">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <label className="flex items-center gap-2 text-slate-600">
                    <input type="checkbox" checked={rememberEmail} onChange={event => setRememberEmail(event.target.checked)} /> Remember email on this device
                  </label>
                  <button type="button" onClick={() => setForgotPassword(true)} className="shrink-0 text-sky-800 hover:underline">Forgot password?</button>
                </div>
                <button disabled={submitting} className="w-full rounded-md bg-sky-700 px-4 py-3 font-semibold text-white disabled:opacity-60">
                  {submitting ? 'Signing in…' : 'Sign in'}
                </button>
              </form>
            )}
            {!forgotPassword && <p className="mt-5 text-center text-sm text-slate-600">New Client? <Link className="font-semibold text-sky-800 hover:underline" to={`/client/register${returnToQuery}`}>Create a Client account</Link></p>}
          </section>
        </div>
      </main>
      <Toast />
    </>
  );
};
