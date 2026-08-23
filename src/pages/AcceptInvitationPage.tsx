import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { Scale, Lock, ShieldCheck, Briefcase, Sparkles, Sun, Moon } from 'lucide-react';

interface AcceptInvitationPageProps {
  token: string;
}

export const AcceptInvitationPage: React.FC<AcceptInvitationPageProps> = ({ token }) => {
  const { theme, toggleTheme, showToast } = useApp();
  const isDark = theme === 'dark';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inviteData, setInviteData] = useState<{
    email: string;
    name: string;
    role: string;
    organizationName: string;
    expiresAt: string;
  } | null>(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [accepting, setAccepting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const validateToken = async () => {
      try {
        const res = await api.get(`/invitations/validate/${token}`);
        setInviteData(res.data);
      } catch (err: any) {
        setError(err.message || 'Invitation link is invalid or has expired.');
      } finally {
        setLoading(false);
      }
    };
    validateToken();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      showToast('Password must be at least 8 characters long.', 'error');
      return;
    }
    if (password !== confirmPassword) {
      showToast('Passwords do not match.', 'error');
      return;
    }

    setAccepting(true);
    try {
      await api.post(`/invitations/accept/${token}`, { password });
      setSuccess(true);
      showToast('Account setup successfully! You can now log in.', 'success');
      // Redirect to home/login page after 3 seconds
      setTimeout(() => {
        window.location.href = '/';
      }, 3000);
    } catch (err: any) {
      showToast(err.message || 'Failed to accept invitation. Please try again.', 'error');
    } finally {
      setAccepting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col transition-colors bg-[var(--color-canvas-white)] text-[var(--color-charcoal)]">
      {/* Header */}
      <header className="h-20 border-b border-[var(--color-ash)] px-8 md:px-12 flex items-center justify-between bg-[var(--color-canvas-white)]">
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
          onClick={toggleTheme}
          className="p-2.5 rounded-[var(--radius-buttons)] border border-[var(--color-ash)] bg-[var(--color-canvas-white)] hover:bg-[var(--color-paper-mist)] text-[var(--color-charcoal)] transition-colors"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      {/* Main Content Card Container */}
      <main className="flex-grow flex items-center justify-center p-4 md:p-8 animate-page-fade">
        <div className="w-full max-w-md card-neutral p-8 space-y-6 relative overflow-hidden">
          
          {loading && (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <div className="w-10 h-10 border-4 border-[var(--color-electric-blue)] border-t-transparent rounded-full animate-spin"></div>
              <p className="text-xs text-[var(--color-fog)] font-light">Validating invitation link...</p>
            </div>
          )}

          {!loading && error && (
            <div className="space-y-6 text-center py-4">
              <div className="w-12 h-12 bg-rose-50 dark:bg-rose-950/20 text-[var(--color-lavender)] rounded-full flex items-center justify-center mx-auto border border-[var(--color-ash)]">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl serif-heading font-semibold">Invitation Invalid</h2>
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
            <div className="space-y-6 text-center py-6">
              <div className="w-12 h-12 bg-[var(--color-soft-mint)] text-[var(--color-vivid-green)] rounded-full flex items-center justify-center mx-auto border border-[var(--color-ash)]">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl serif-heading font-semibold">Account Created!</h2>
                <p className="text-xs text-[var(--color-fog)] leading-relaxed">
                  Your workspace account has been activated. Redirecting you to the workspace login...
                </p>
              </div>
            </div>
          )}

          {!loading && !error && !success && inviteData && (
            <div className="space-y-6">
              <div className="text-center space-y-2">
                <span className="px-3.5 py-1.5 rounded-full text-[9px] font-bold bg-[var(--color-paper-mist)] text-[var(--color-charcoal)] uppercase tracking-widest inline-flex items-center space-x-1.5 border border-[var(--color-ash)]">
                  {inviteData.role === 'BOSS' ? <ShieldCheck className="w-3.5 h-3.5" /> : <Briefcase className="w-3.5 h-3.5" />}
                  <span>Invited as {inviteData.role === 'BOSS' ? 'Senior Partner' : 'Associate Lawyer'}</span>
                </span>
                <h2 className="text-2xl serif-heading font-normal pt-2">
                  Join <span className="serif-display italic text-[var(--color-electric-blue)]">{inviteData.organizationName}</span>
                </h2>
                <p className="text-xs text-[var(--color-fog)] font-light">
                  Set up your password to complete registration for {inviteData.email}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 pt-2">
                <div>
                  <label className="text-[10px] font-bold text-[var(--color-fog)] uppercase tracking-wider block mb-1">Your Full Name</label>
                  <input
                    type="text"
                    disabled
                    value={inviteData.name}
                    className="w-full input-field text-xs cursor-not-allowed opacity-50 bg-[var(--color-paper-mist)]"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[var(--color-fog)] uppercase tracking-wider block mb-1">New Password</label>
                  <input
                    type="password"
                    required
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full input-field text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[var(--color-fog)] uppercase tracking-wider block mb-1">Confirm Password</label>
                  <input
                    type="password"
                    required
                    placeholder="Repeat password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full input-field text-xs font-mono"
                  />
                </div>

                <button
                  type="submit"
                  disabled={accepting}
                  className="w-full btn-filled text-xs"
                >
                  <span>{accepting ? 'Activating Account...' : 'Set Password & Accept Invitation'}</span>
                </button>
              </form>
            </div>
          )}

        </div>
      </main>
    </div>
  );
};
