import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { Scale, Lock, Sparkles, Sun, Moon } from 'lucide-react';
import '../components/client/client-auth.css';

interface ResetPasswordPageProps {
  token: string;
}

export const ResetPasswordPage: React.FC<ResetPasswordPageProps> = ({ token }) => {
  const { theme, toggleTheme, showToast } = useApp();
  const isDark = theme === 'dark';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetting, setResetting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const validateToken = async () => {
      try {
        await api.get(`/auth/reset-password/validate/${token}`);
      } catch (err: any) {
        setError(err.message || 'Reset password link is invalid or has expired.');
      } finally {
        setLoading(false);
      }
    };
    validateToken();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 15 || new TextEncoder().encode(password).length > 72) {
      showToast('Password must be at least 15 characters and no more than 72 UTF-8 bytes.', 'error');
      return;
    }
    if (password !== confirmPassword) {
      showToast('Passwords do not match.', 'error');
      return;
    }

    setResetting(true);
    try {
      await api.post(`/auth/reset-password/${token}`, { password });
      setSuccess(true);
      showToast('Password reset successfully. All sessions were signed out; please sign in again.', 'success');
      setTimeout(() => { window.location.href = '/client/login'; }, 3000);
    } catch (err: any) {
      showToast(err.message || 'Failed to reset password. Please try again.', 'error');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className={`reset-auth min-h-screen flex flex-col transition-colors ${
      isDark ? 'bg-slate-950 text-slate-100' : 'bg-[#F4F6F8] text-ink-black'
    }`}>
      <header className="h-20 border-b border-[var(--color-ash)] px-8 md:px-12 flex items-center justify-between bg-[var(--color-canvas-white)] text-[var(--color-charcoal)]">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-lg bg-[var(--color-midnight-ink)] dark:bg-[var(--color-canvas-white)] dark:border dark:border-[var(--color-ash)] flex items-center justify-center">
            <Scale className="w-4 h-4 text-[var(--color-canvas-white)] dark:text-[var(--color-midnight-ink)]" />
          </div>
          <div>
            <span className="font-sohne font-bold text-base tracking-tight">
              Lex<span className="serif-display font-medium italic text-[var(--color-electric-blue)]">Draft</span>
            </span>
            <p className="text-[9px] text-[var(--color-fog)] font-medium tracking-widest uppercase">AI Legal Template & Workflow Platform</p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="p-2.5 rounded-[var(--radius-buttons)] border border-[var(--color-ash)] bg-[var(--color-canvas-white)] hover:bg-[var(--color-paper-mist)] text-[var(--color-charcoal)] transition-colors"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-grow flex items-center justify-center p-4 md:p-8 animate-page-fade">
        <div className="w-full max-w-md card-neutral p-8 space-y-6 relative overflow-hidden">
          
          {loading && (
            <div role="status" aria-live="polite" className="flex flex-col items-center justify-center py-12 space-y-4">
              <div className="w-10 h-10 border-4 border-[var(--color-electric-blue)] border-t-transparent rounded-full animate-spin"></div>
              <p className="text-xs text-[var(--color-fog)] font-light">Validating reset link...</p>
            </div>
          )}

          {!loading && error && (
            <div role="alert" className="space-y-6 text-center py-4">
              <div className="w-12 h-12 bg-rose-50 dark:bg-rose-950/20 text-[var(--color-lavender)] rounded-full flex items-center justify-center mx-auto border border-[var(--color-ash)]">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl serif-heading font-semibold">Link Expired or Invalid</h2>
                <p className="text-xs text-[var(--color-fog)] leading-relaxed">
                  {error}
                </p>
              </div>
              <a
                href="/"
                className="btn-filled text-xs w-full text-center"
              >
                Go to Homepage
              </a>
            </div>
          )}

          {!loading && !error && success && (
            <div role="status" className="space-y-6 text-center py-6">
              <div className="w-12 h-12 bg-[var(--color-soft-mint)] text-[var(--color-vivid-green)] rounded-full flex items-center justify-center mx-auto border border-[var(--color-ash)]">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl serif-heading font-semibold">Password Updated!</h2>
                <p className="text-xs text-[var(--color-fog)] leading-relaxed">
                  Your password has been successfully updated. Redirecting you to the workspace login...
                </p>
              </div>
            </div>
          )}

          {!loading && !error && !success && (
            <div className="space-y-6">
              <div className="text-center space-y-2">
                <div className="w-10 h-10 rounded-xl bg-[var(--color-paper-mist)] border border-[var(--color-ash)] flex items-center justify-center mx-auto">
                  <Lock className="w-5 h-5 text-[var(--color-graphite)]" />
                </div>
                <h2 className="text-2xl serif-heading font-normal pt-2">
                  Choose New Password
                </h2>
                <p className="text-xs text-[var(--color-fog)] font-light">
                  Please choose a strong password with at least 15 characters.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 pt-2">
                <div>
                  <label htmlFor="reset-new-password" className="text-[10px] font-bold text-[var(--color-fog)] uppercase tracking-wider block mb-1">New Password</label>
                  <input
                    id="reset-new-password"
                    type="password"
                    required
                    autoComplete="new-password"
                    minLength={15}
                    placeholder="At least 15 characters"
                    aria-describedby="reset-password-help"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full input-field text-xs font-mono"
                  />
                </div>
                <p id="reset-password-help" className="text-xs leading-5 text-[var(--color-fog)]">Use at least 15 characters and no more than 72 UTF-8 bytes.</p>

                <div>
                  <label htmlFor="reset-confirm-password" className="text-[10px] font-bold text-[var(--color-fog)] uppercase tracking-wider block mb-1">Confirm Password</label>
                  <input
                    id="reset-confirm-password"
                    type="password"
                    required
                    autoComplete="new-password"
                    minLength={15}
                    placeholder="Repeat password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full input-field text-xs font-mono"
                  />
                </div>

                <button
                  type="submit"
                  disabled={resetting}
                  className="w-full btn-filled text-xs"
                >
                  <span>{resetting ? 'Resetting Password...' : 'Save Password & Log In'}</span>
                </button>
              </form>
            </div>
          )}

        </div>
      </main>
    </div>
  );
};
