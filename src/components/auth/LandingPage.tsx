import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { Scale, Sun, Moon, Lock, ArrowRight, X } from 'lucide-react';
import { UserRole } from '../../types';

/* ─── Design tokens ─────────────────────────────────────────────────────── */
const t = {
  // Light
  canvas:   '#d7d7d0',
  cream:    '#f7f6f3',
  bone:     '#fdfcfa',
  ink:      '#1a1614',
  secondary:'#66635f',
  quiet:    '#53504c',
  muted:    '#a8a7a1',
  rule:     '#e3e3de',
  chartreuse:'#e2e67d',
  border:   '#c8c7c0',
  // Dark overrides
  dCanvas:  '#141210',
  dCream:   '#1e1b18',
  dBone:    '#252219',
  dInk:     '#f0ede8',
  dSecondary:'#a8a7a1',
  dQuiet:   '#78756f',
  dMuted:   '#57534e',
  dRule:    '#2e2b26',
  dBorder:  '#3d3a33',
} as const;

/* ─── Constellation SVG ─────────────────────────────────────────────────── */
const ConstellationGraphic: React.FC<{ ink: string; muted: string }> = ({ ink, muted }) => {
  const cx = 200, cy = 210;
  const nodes: { x: number; y: number; r: number; fill: string; label?: string; labelDx?: number; labelDy?: number }[] = [
    { x: cx,    y: cy,    r: 7,   fill: ink,               label: 'Workspace',   labelDx: 12,  labelDy: 4   },
    { x: 62,    y: 68,    r: 5,   fill: t.chartreuse,      label: 'Template',    labelDx: 10,  labelDy: 4   },
    { x: 340,   y: 72,    r: 5,   fill: ink,               label: 'Draft',       labelDx: 10,  labelDy: 4   },
    { x: 368,   y: 210,   r: 5,   fill: muted,             label: 'Review',      labelDx: 10,  labelDy: 4   },
    { x: 290,   y: 348,   r: 5,   fill: t.chartreuse,      label: 'Approve',     labelDx: 10,  labelDy: 4   },
    { x: 68,    y: 340,   r: 5,   fill: ink,               label: 'Sign',        labelDx: 10,  labelDy: 4   },
    { x: 148,   y: 110,   r: 3,   fill: muted                                                               },
    { x: 268,   y: 130,   r: 3,   fill: muted                                                               },
    { x: 310,   y: 275,   r: 3,   fill: t.chartreuse,                                                       },
    { x: 142,   y: 298,   r: 3,   fill: muted                                                               },
    { x: 90,    y: 190,   r: 3,   fill: ink                                                                 },
    { x: 230,   y: 330,   r: 2.5, fill: muted                                                               },
    { x: 50,    y: 180,   r: 2,   fill: muted                                                               },
    { x: 350,   y: 145,   r: 2,   fill: muted                                                               },
  ];

  // Primary spokes from center to main workflow nodes
  const spokes = [1, 2, 3, 4, 5].map(i => nodes[i]);
  // Secondary thin threads between adjacent nodes
  const threads: [number, number][] = [
    [1, 6], [2, 7], [3, 7], [3, 8], [4, 8], [4, 9], [5, 9], [5, 10], [1, 10],
    [6, 2], [7, 3], [9, 11], [0, 12], [2, 13],
  ];

  return (
    <svg
      viewBox="0 0 420 420"
      aria-hidden="true"
      className="w-full h-full"
      style={{ maxWidth: 420, maxHeight: 420 }}
    >
      {/* Background faint ring */}
      <circle cx={cx} cy={cy} r={155} fill="none" stroke={muted} strokeWidth="0.5" strokeDasharray="4 8" opacity="0.3" />
      <circle cx={cx} cy={cy} r={90}  fill="none" stroke={muted} strokeWidth="0.5" strokeDasharray="3 6" opacity="0.2" />

      {/* Secondary threads */}
      {threads.map(([a, b], i) => (
        <line
          key={`thread-${i}`}
          x1={nodes[a].x} y1={nodes[a].y}
          x2={nodes[b].x} y2={nodes[b].y}
          stroke={muted}
          strokeWidth="0.6"
          opacity="0.25"
        />
      ))}

      {/* Primary spokes */}
      {spokes.map((n, i) => (
        <line
          key={`spoke-${i}`}
          x1={cx} y1={cy}
          x2={n.x} y2={n.y}
          stroke={muted}
          strokeWidth="1"
          opacity="0.4"
        />
      ))}

      {/* Nodes */}
      {nodes.map((n, i) => (
        <g key={`node-${i}`}>
          {/* Halo on main nodes */}
          {n.r >= 5 && (
            <circle cx={n.x} cy={n.y} r={n.r + 5} fill={n.fill} opacity="0.08" />
          )}
          <circle cx={n.x} cy={n.y} r={n.r} fill={n.fill} opacity={n.r <= 3 ? 0.55 : 0.9} />
          {n.label && (
            <text
              x={n.x + (n.labelDx ?? 10)}
              y={n.y + (n.labelDy ?? 4)}
              fontSize="8"
              fontFamily="ui-monospace, 'JetBrains Mono', monospace"
              fill={muted}
              opacity="0.75"
            >
              {n.label}
            </text>
          )}
        </g>
      ))}

      {/* Center pulse ring */}
      <circle cx={cx} cy={cy} r={14} fill="none" stroke={ink} strokeWidth="0.75" opacity="0.2" />
    </svg>
  );
};

/* ─── Main component ────────────────────────────────────────────────────── */
export const LandingPage: React.FC = () => {
  const { login, theme, toggleTheme, showToast } = useApp();
  const isDark = theme === 'dark';

  const [showAuthModal, setShowAuthModal]           = useState(false);
  const [selectedRole, setSelectedRole]             = useState<UserRole>('boss');
  const [emailInput, setEmailInput]                 = useState('');
  const [passwordInput, setPasswordInput]           = useState('');
  const [showForgotPasswordModal, setShowForgotPasswordModal] = useState(false);
  const [forgotPasswordEmail, setForgotPasswordEmail]         = useState('');
  const [forgotPasswordLoading, setForgotPasswordLoading]     = useState(false);
  const [hoveredRow, setHoveredRow]                 = useState<UserRole | null>(null);

  // Workspace-selection overlay state
  const [showWorkspaceOverlay, setShowWorkspaceOverlay] = useState(false);
  const [overlayHoveredRow, setOverlayHoveredRow]       = useState<UserRole | null>(null);
  const enterWorkspaceBtnRef  = useRef<HTMLButtonElement>(null);
  const overlayPanelRef       = useRef<HTMLDivElement>(null);
  const workspaceSectionRef   = useRef<HTMLElement>(null);

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    login(emailInput, passwordInput);
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotPasswordLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email: forgotPasswordEmail });
      showToast(res.message || 'If an account exists with this email, a password reset link has been sent.', 'success');
      setShowForgotPasswordModal(false);
      setForgotPasswordEmail('');
    } catch (err: any) {
      showToast(err.message || 'Failed to send password reset email.', 'error');
    } finally {
      setForgotPasswordLoading(false);
    }
  };

  const openAuthModal = (role: UserRole) => {
    setSelectedRole(role);
    setEmailInput('');
    setPasswordInput('');
    setShowAuthModal(true);
  };

  const closeWorkspaceOverlay = useCallback(() => {
    setShowWorkspaceOverlay(false);
    setOverlayHoveredRow(null);
    setTimeout(() => enterWorkspaceBtnRef.current?.focus(), 50);
  }, []);

  const openWorkspaceOverlay = () => {
    setShowWorkspaceOverlay(true);
  };

  // Prevent body scroll when overlay is open
  useEffect(() => {
    if (showWorkspaceOverlay) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [showWorkspaceOverlay]);

  // Escape key handler for workspace overlay
  useEffect(() => {
    if (!showWorkspaceOverlay) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeWorkspaceOverlay();
      // Focus trap
      if (e.key === 'Tab' && overlayPanelRef.current) {
        const focusable = overlayPanelRef.current.querySelectorAll<HTMLElement>(
          'button, [role="button"], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        const first = focusable[0];
        const last  = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault(); first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showWorkspaceOverlay, closeWorkspaceOverlay]);

  // Auto-focus first focusable element when overlay opens
  useEffect(() => {
    if (showWorkspaceOverlay) {
      setTimeout(() => {
        overlayPanelRef.current?.querySelector<HTMLElement>('button,[role="button"]')?.focus();
      }, 60);
    }
  }, [showWorkspaceOverlay]);

  // Token aliases
  const canvas    = isDark ? t.dCanvas    : t.canvas;
  const cream     = isDark ? t.dCream     : t.cream;
  const bone      = isDark ? t.dBone      : t.bone;
  const ink       = isDark ? t.dInk       : t.ink;
  const secondary = isDark ? t.dSecondary : t.secondary;
  const quiet     = isDark ? t.dQuiet     : t.quiet;
  const muted     = isDark ? t.dMuted     : t.muted;
  const rule      = isDark ? t.dRule      : t.rule;
  const border    = isDark ? t.dBorder    : t.border;

  const dashedRule = `1px dashed ${isDark ? 'rgba(240,237,232,0.08)' : 'rgba(26,22,20,0.10)'}`;

  const serif  = `Georgia, 'Noto Serif', serif`;
  const sans   = `Inter, system-ui, -apple-system, sans-serif`;
  const mono   = `ui-monospace, 'JetBrains Mono', monospace`;

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: canvas,
        color: ink,
        fontFamily: sans,
        overflowX: 'hidden',
      }}
    >
      {/* ══════════════════════════════════════════════
          FLOATING NAV CAPSULE
      ══════════════════════════════════════════════ */}
      <div
        style={{
          position: 'fixed',
          top: '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 100,
          width: 'calc(100% - 40px)',
          maxWidth: '880px',
        }}
      >
        <nav
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 18px',
            borderRadius: '9999px',
            border: `1px solid ${border}`,
            backgroundColor: isDark ? 'rgba(26,22,20,0.82)' : 'rgba(215,215,208,0.82)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            boxShadow: isDark
              ? 'inset 0 1px 0 rgba(255,255,255,0.04), 0 2px 12px rgba(0,0,0,0.4)'
              : 'inset 0 1px 0 rgba(255,255,255,0.5), 0 2px 8px rgba(0,0,0,0.06)',
          }}
        >
          {/* Wordmark */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '24px',
                height: '24px',
                borderRadius: '6px',
                backgroundColor: ink,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Scale style={{ width: '13px', height: '13px', color: canvas }} />
            </div>
            <span style={{ fontSize: '14px', fontWeight: 600, fontFamily: sans, color: ink, letterSpacing: '-0.01em' }}>
              LexDraft
            </span>
          </div>

          {/* Center label — desktop only */}
          <span
            className="hidden sm:block"
            style={{ fontSize: '11px', fontFamily: mono, color: muted, letterSpacing: '0.04em' }}
          >
            Legal workflow platform
          </span>

          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '9999px',
              border: `1px solid ${border}`,
              backgroundColor: 'transparent',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: secondary,
              outline: 'none',
            }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'; }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
            onFocus={e => { e.currentTarget.style.boxShadow = '0 0 0 2px #e2e67d'; }}
            onBlur={e => { e.currentTarget.style.boxShadow = 'none'; }}
          >
            {isDark ? <Sun style={{ width: '14px', height: '14px' }} /> : <Moon style={{ width: '14px', height: '14px' }} />}
          </button>
        </nav>
      </div>

      {/* ══════════════════════════════════════════════
          HERO SECTION
      ══════════════════════════════════════════════ */}
      <section
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          paddingTop: '100px',
          paddingBottom: '60px',
          paddingLeft: '24px',
          paddingRight: '24px',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '1200px',
            margin: '0 auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(12, 1fr)',
            gap: '32px',
            alignItems: 'center',
          }}
        >
          {/* Left editorial copy */}
          <div
            className="col-span-12 lg:col-span-7"
            style={{ gridColumn: 'span 12 / span 12' }}
          >
            {/* Using a media-query style workaround via className */}
            <div className="lex-hero-left">
              {/* Eyebrow */}
              <p
                style={{
                  fontSize: '10px',
                  fontFamily: mono,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: muted,
                  marginBottom: '28px',
                  marginTop: 0,
                }}
              >
                01 · LexDraft Legal Workspace
              </p>

              {/* Main headline */}
              <h1
                style={{
                  fontFamily: serif,
                  fontWeight: 400,
                  fontSize: 'clamp(36px, 4.5vw, 58px)',
                  lineHeight: 1.08,
                  letterSpacing: '-0.037em',
                  color: ink,
                  margin: '0 0 28px 0',
                  maxWidth: '640px',
                }}
              >
                Every legal decision,{' '}
                <span style={{ position: 'relative', display: 'inline-block' }}>
                  clearly
                  {/* Chartreuse highlight under "clearly" */}
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      bottom: '4px',
                      left: '-2px',
                      right: '-2px',
                      height: '8px',
                      backgroundColor: t.chartreuse,
                      opacity: 0.6,
                      zIndex: -1,
                      borderRadius: '2px',
                    }}
                  />
                </span>{' '}
                controlled.
              </h1>

              {/* Supporting copy */}
              <p
                style={{
                  fontSize: '16px',
                  lineHeight: 1.62,
                  color: secondary,
                  margin: '0 0 40px 0',
                  maxWidth: '520px',
                  fontFamily: sans,
                }}
              >
                Draft documents from trusted templates, route them for review, collect approvals, and complete secure signing in one firm workspace.
              </p>

              {/* CTAs */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                {/* Primary — opens workspace selection overlay */}
                <button
                  ref={enterWorkspaceBtnRef}
                  type="button"
                  onClick={openWorkspaceOverlay}
                  aria-haspopup="dialog"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '11px 24px',
                    borderRadius: '9999px',
                    backgroundColor: ink,
                    color: cream,
                    border: 'none',
                    fontFamily: sans,
                    fontSize: '14px',
                    fontWeight: 500,
                    cursor: 'pointer',
                    letterSpacing: '-0.01em',
                    outline: 'none',
                    transition: 'background-color 0.15s ease',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.backgroundColor = isDark ? '#3d3a33' : '#2a2724'; }}
                  onMouseLeave={e => { e.currentTarget.style.backgroundColor = ink; }}
                  onFocus={e => { e.currentTarget.style.boxShadow = '0 0 0 2px #e2e67d'; }}
                  onBlur={e => { e.currentTarget.style.boxShadow = 'none'; }}
                >
                  Enter workspace
                  <ArrowRight style={{ width: '14px', height: '14px' }} />
                </button>
              </div>
            </div>
          </div>

          {/* Right constellation graphic */}
          <div
            className="hidden lg:flex"
            style={{
              gridColumn: 'span 12 / span 12',
              display: 'none',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: 0.85,
            }}
          >
            <div style={{ width: '100%', maxWidth: '400px' }}>
              <ConstellationGraphic ink={ink} muted={muted} />
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════
          WORKSPACE ENTRY SECTION
      ══════════════════════════════════════════════ */}
      <section
        ref={workspaceSectionRef}
        id="workspace-entry"
        style={{
          backgroundColor: bone,
          borderTop: dashedRule,
          borderBottom: dashedRule,
          padding: '64px 24px',
        }}
      >
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>

          {/* Section header */}
          <div style={{ marginBottom: '40px' }}>
            <p
              style={{
                fontSize: '10px',
                fontFamily: mono,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color: muted,
                marginBottom: '12px',
                marginTop: 0,
              }}
            >
              02 · Enter Workspace
            </p>
            <h2
              style={{
                fontFamily: serif,
                fontWeight: 400,
                fontSize: 'clamp(28px, 3vw, 38px)',
                lineHeight: 1.1,
                letterSpacing: '-0.03em',
                color: ink,
                margin: '0 0 10px 0',
              }}
            >
              Choose your role.
            </h2>
            <p style={{ fontSize: '15px', color: secondary, fontFamily: sans, margin: 0, lineHeight: 1.5 }}>
              Select the workspace aligned to your responsibilities.
            </p>
          </div>

          {/* Role rows */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0',
              border: `1px solid ${border}`,
              borderRadius: '4px',
              overflow: 'hidden',
              backgroundColor: cream,
            }}
          >
            {/* Partner row */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => openAuthModal('boss')}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAuthModal('boss'); } }}
              onMouseEnter={() => setHoveredRow('boss')}
              onMouseLeave={() => setHoveredRow(null)}
              onFocus={() => setHoveredRow('boss')}
              onBlur={() => setHoveredRow(null)}
              aria-label="Enter Partner Workspace"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '24px',
                padding: '28px 32px',
                backgroundColor: hoveredRow === 'boss' ? bone : cream,
                borderBottom: `1px solid ${border}`,
                cursor: 'pointer',
                transition: 'background-color 0.12s ease',
                outline: 'none',
                boxShadow: hoveredRow === 'boss' ? 'inset 0 0 0 1px ' + border : 'none',
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <p
                  style={{
                    fontSize: '10px',
                    fontFamily: mono,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    color: quiet,
                    margin: '0 0 6px 0',
                  }}
                >
                  Partner Workspace
                </p>
                <p
                  style={{
                    fontSize: '15px',
                    lineHeight: 1.5,
                    color: secondary,
                    margin: 0,
                    fontFamily: sans,
                    maxWidth: '540px',
                  }}
                >
                  Oversee templates, approvals, firm operations, analytics, and team workflows.
                </p>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  flexShrink: 0,
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '13px',
                    fontFamily: sans,
                    fontWeight: 500,
                    color: hoveredRow === 'boss' ? ink : secondary,
                    padding: '8px 16px',
                    borderRadius: '9999px',
                    border: `1px solid ${hoveredRow === 'boss' ? ink : border}`,
                    transition: 'all 0.12s ease',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Continue as Partner
                  <ArrowRight
                    style={{
                      width: '13px',
                      height: '13px',
                      transition: 'transform 0.12s ease',
                      transform: hoveredRow === 'boss' ? 'translateX(3px)' : 'translateX(0)',
                    }}
                  />
                </span>
              </div>
            </div>

            {/* Lawyer row */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => openAuthModal('employee')}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAuthModal('employee'); } }}
              onMouseEnter={() => setHoveredRow('employee')}
              onMouseLeave={() => setHoveredRow(null)}
              onFocus={() => setHoveredRow('employee')}
              onBlur={() => setHoveredRow(null)}
              aria-label="Enter Lawyer Workbench"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '24px',
                padding: '28px 32px',
                backgroundColor: hoveredRow === 'employee' ? bone : cream,
                cursor: 'pointer',
                transition: 'background-color 0.12s ease',
                outline: 'none',
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <p
                  style={{
                    fontSize: '10px',
                    fontFamily: mono,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    color: quiet,
                    margin: '0 0 6px 0',
                  }}
                >
                  Lawyer Workbench
                </p>
                <p
                  style={{
                    fontSize: '15px',
                    lineHeight: 1.5,
                    color: secondary,
                    margin: 0,
                    fontFamily: sans,
                    maxWidth: '540px',
                  }}
                >
                  Manage assigned matters, draft documents, and submit work for review.
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '13px',
                    fontFamily: sans,
                    fontWeight: 400,
                    color: hoveredRow === 'employee' ? ink : secondary,
                    padding: '8px 16px',
                    borderRadius: '9999px',
                    border: `1px solid ${hoveredRow === 'employee' ? ink : border}`,
                    transition: 'all 0.12s ease',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Continue as Lawyer
                  <ArrowRight
                    style={{
                      width: '13px',
                      height: '13px',
                      transition: 'transform 0.12s ease',
                      transform: hoveredRow === 'employee' ? 'translateX(3px)' : 'translateX(0)',
                    }}
                  />
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════
          WORKFLOW PROOF LINE
      ══════════════════════════════════════════════ */}
      <section
        style={{
          padding: '40px 24px',
          backgroundColor: canvas,
        }}
      >
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          {/* Workflow strip */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0',
              flexWrap: 'wrap',
              rowGap: '8px',
              marginBottom: '20px',
            }}
          >
            {['Trusted templates', 'Drafting', 'Review', 'Approval', 'Signing'].map((step, i, arr) => (
              <React.Fragment key={step}>
                <span
                  style={{
                    fontSize: '11px',
                    fontFamily: mono,
                    color: secondary,
                    letterSpacing: '0.06em',
                  }}
                >
                  {step}
                </span>
                {i < arr.length - 1 && (
                  <span
                    style={{
                      display: 'inline-block',
                      width: '24px',
                      height: '1px',
                      backgroundColor: 'transparent',
                      borderBottom: dashedRule,
                      margin: '0 12px',
                      flexShrink: 0,
                    }}
                  />
                )}
              </React.Fragment>
            ))}
          </div>

          {/* Trust note */}
          <p
            style={{
              fontSize: '11px',
              fontFamily: mono,
              color: muted,
              letterSpacing: '0.05em',
              margin: 0,
            }}
          >
            Role-based access · Version history · Controlled workflows
          </p>
        </div>
      </section>

      {/* ══════════════════════════════════════════════
          FOOTER
      ══════════════════════════════════════════════ */}
      <footer
        style={{
          borderTop: dashedRule,
          padding: '16px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: canvas,
        }}
      >
        <span style={{ fontSize: '11px', fontFamily: mono, color: muted }}>© LexDraft</span>
        <span style={{ fontSize: '11px', fontFamily: mono, color: muted }}>Legal Template & Workflow Platform</span>
      </footer>

      {/* ══════════════════════════════════════════════
          AUTH MODAL — unchanged logic
      ══════════════════════════════════════════════ */}
      {showAuthModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sign in to LexDraft"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            backgroundColor: 'rgba(10, 8, 7, 0.65)',
            backdropFilter: 'blur(3px)',
            WebkitBackdropFilter: 'blur(3px)',
          }}
          onKeyDown={e => { if (e.key === 'Escape') setShowAuthModal(false); }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '420px',
              borderRadius: '8px',
              padding: '28px',
              backgroundColor: bone,
              border: `1px solid ${border}`,
              boxShadow: '0 24px 64px rgba(0,0,0,0.22)',
            }}
          >
            {/* Modal header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: '16px',
                marginBottom: '20px',
                borderBottom: `1px solid ${rule}`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Scale style={{ width: '15px', height: '15px', color: secondary }} />
                <span style={{ fontSize: '14px', fontWeight: 600, color: ink, fontFamily: sans }}>
                  Workspace Sign In
                </span>
              </div>
              <button
                onClick={() => setShowAuthModal(false)}
                aria-label="Close sign-in dialog"
                style={{
                  width: '28px', height: '28px',
                  borderRadius: '6px',
                  border: `1px solid ${border}`,
                  backgroundColor: 'transparent',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', color: muted, fontSize: '14px',
                  outline: 'none',
                }}
                onFocus={e => { e.currentTarget.style.boxShadow = '0 0 0 2px #e2e67d'; }}
                onBlur={e => { e.currentTarget.style.boxShadow = 'none'; }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Role selector */}
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontFamily: mono, color: quiet, marginBottom: '8px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                  Workspace Role
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  {(['boss', 'employee'] as UserRole[]).map(role => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setSelectedRole(role)}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '4px',
                        border: `1px solid ${selectedRole === role ? ink : border}`,
                        backgroundColor: selectedRole === role ? ink : 'transparent',
                        color: selectedRole === role ? cream : secondary,
                        fontFamily: sans,
                        fontSize: '13px',
                        fontWeight: 500,
                        cursor: 'pointer',
                        transition: 'all 0.1s ease',
                        outline: 'none',
                      }}
                      onFocus={e => { e.currentTarget.style.boxShadow = '0 0 0 2px #e2e67d'; }}
                      onBlur={e => { e.currentTarget.style.boxShadow = 'none'; }}
                    >
                      {role === 'boss' ? 'Senior Partner' : 'Associate Lawyer'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Email */}
              <div>
                <label htmlFor="auth-email" style={{ display: 'block', fontSize: '11px', fontFamily: mono, color: quiet, marginBottom: '6px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                  Firm Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={emailInput}
                  onChange={e => setEmailInput(e.target.value)}
                  className="input-composer"
                  placeholder="name@firm.com"
                />
              </div>

              {/* Password */}
              <div>
                <label htmlFor="auth-password" style={{ display: 'block', fontSize: '11px', fontFamily: mono, color: quiet, marginBottom: '6px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={e => setPasswordInput(e.target.value)}
                  className="input-composer"
                  placeholder="••••••••"
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => { setShowAuthModal(false); setShowForgotPasswordModal(true); }}
                  style={{ fontSize: '12px', color: secondary, background: 'none', border: 'none', cursor: 'pointer', fontFamily: sans, outline: 'none', padding: '2px 0' }}
                  onFocus={e => { e.currentTarget.style.textDecoration = 'underline'; }}
                  onBlur={e => { e.currentTarget.style.textDecoration = 'none'; }}
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                className="btn-filled w-full text-sm justify-center cursor-pointer"
              >
                Sign In to LexDraft
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════
          FORGOT PASSWORD MODAL — unchanged logic
      ══════════════════════════════════════════════ */}
      {showForgotPasswordModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reset your password"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            backgroundColor: 'rgba(10, 8, 7, 0.65)',
            backdropFilter: 'blur(3px)',
            WebkitBackdropFilter: 'blur(3px)',
          }}
          onKeyDown={e => { if (e.key === 'Escape') setShowForgotPasswordModal(false); }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '420px',
              borderRadius: '8px',
              padding: '28px',
              backgroundColor: bone,
              border: `1px solid ${border}`,
              boxShadow: '0 24px 64px rgba(0,0,0,0.22)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            <div
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                paddingBottom: '16px', borderBottom: `1px solid ${rule}`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Lock style={{ width: '15px', height: '15px', color: secondary }} />
                <span style={{ fontSize: '14px', fontWeight: 600, color: ink, fontFamily: sans }}>Reset Password</span>
              </div>
              <button
                onClick={() => setShowForgotPasswordModal(false)}
                aria-label="Close reset password dialog"
                style={{
                  width: '28px', height: '28px', borderRadius: '6px',
                  border: `1px solid ${border}`, backgroundColor: 'transparent',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', color: muted, fontSize: '14px', outline: 'none',
                }}
                onFocus={e => { e.currentTarget.style.boxShadow = '0 0 0 2px #e2e67d'; }}
                onBlur={e => { e.currentTarget.style.boxShadow = 'none'; }}
              >
                ✕
              </button>
            </div>

            <p style={{ fontSize: '14px', lineHeight: 1.6, color: secondary, fontFamily: sans, margin: 0 }}>
              Enter your workspace email. We'll send a reset link if an account exists.
            </p>

            <form onSubmit={handleForgotPasswordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label htmlFor="forgot-email" style={{ display: 'block', fontSize: '11px', fontFamily: mono, color: quiet, marginBottom: '6px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                  Firm Email
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  placeholder="name@firm.com"
                  autoComplete="email"
                  value={forgotPasswordEmail}
                  onChange={e => setForgotPasswordEmail(e.target.value)}
                  className="input-composer"
                />
              </div>
              <button
                type="submit"
                disabled={forgotPasswordLoading}
                className="btn-filled w-full text-sm justify-center cursor-pointer"
              >
                {forgotPasswordLoading ? 'Sending…' : 'Send Reset Link'}
              </button>
            </form>

            <div style={{ textAlign: 'center' }}>
              <button
                type="button"
                onClick={() => { setShowForgotPasswordModal(false); setShowAuthModal(true); }}
                style={{ fontSize: '12px', color: secondary, background: 'none', border: 'none', cursor: 'pointer', fontFamily: sans, outline: 'none' }}
                onFocus={e => { e.currentTarget.style.textDecoration = 'underline'; }}
                onBlur={e => { e.currentTarget.style.textDecoration = 'none'; }}
              >
                ← Back to Sign In
              </button>
            </div>
          </div>
        </div>
      )}


      {/* ══════════════════════════════════════════════
          WORKSPACE SELECTION OVERLAY
      ══════════════════════════════════════════════ */}
      {showWorkspaceOverlay && (
        /* Backdrop */
        <div
          aria-hidden="false"
          onClick={closeWorkspaceOverlay}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 150,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            backgroundColor: isDark ? 'rgba(10,8,7,0.28)' : 'rgba(26,22,20,0.22)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            animation: 'lex-backdrop-in 200ms ease both',
          }}
        >
          {/* Panel — stop clicks propagating to backdrop */}
          <div
            ref={overlayPanelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="ws-overlay-heading"
            onClick={e => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '860px',
              backgroundColor: isDark ? t.dBone : t.bone,
              border: isDark
                ? '1px dashed rgba(240,237,232,0.12)'
                : '1px dashed rgba(26,22,20,0.14)',
              borderRadius: '4px',
              overflow: 'hidden',
              animation: 'lex-panel-in 400ms cubic-bezier(0.22,1,0.36,1) both',
            }}
          >
            {/* Panel Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                padding: '28px 32px 20px',
                borderBottom: isDark
                  ? '1px dashed rgba(240,237,232,0.08)'
                  : '1px dashed rgba(26,22,20,0.08)',
              }}
            >
              <div>
                <p style={{
                  fontSize: '10px',
                  fontFamily: mono,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: muted,
                  margin: '0 0 10px 0',
                }}>
                  02 · Enter Workspace
                </p>
                <h2
                  id="ws-overlay-heading"
                  style={{
                    fontFamily: serif,
                    fontWeight: 400,
                    fontSize: 'clamp(28px, 3vw, 38px)',
                    lineHeight: 1.08,
                    letterSpacing: '-0.033em',
                    color: ink,
                    margin: '0 0 8px 0',
                  }}
                >
                  Choose your role.
                </h2>
                <p style={{ fontSize: '15px', color: secondary, fontFamily: sans, margin: 0, lineHeight: 1.5 }}>
                  Select the workspace aligned to your responsibilities.
                </p>
              </div>

              {/* Close button */}
              <button
                type="button"
                onClick={closeWorkspaceOverlay}
                aria-label="Close workspace selection"
                style={{
                  flexShrink: 0,
                  marginLeft: '16px',
                  width: '32px',
                  height: '32px',
                  borderRadius: '4px',
                  border: `1px solid ${border}`,
                  backgroundColor: 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: muted,
                  outline: 'none',
                  transition: 'border-color 0.12s ease, color 0.12s ease',
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = ink; e.currentTarget.style.color = ink; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = border; e.currentTarget.style.color = muted; }}
                onFocus={e => { e.currentTarget.style.boxShadow = '0 0 0 2px #e2e67d'; }}
                onBlur={e => { e.currentTarget.style.boxShadow = 'none'; }}
              >
                <X style={{ width: '14px', height: '14px' }} />
              </button>
            </div>

            {/* Role rows */}
            <div>
              {/* Partner row */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => { closeWorkspaceOverlay(); setTimeout(() => openAuthModal('boss'), 20); }}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); closeWorkspaceOverlay(); setTimeout(() => openAuthModal('boss'), 20); } }}
                onMouseEnter={() => setOverlayHoveredRow('boss')}
                onMouseLeave={() => setOverlayHoveredRow(null)}
                onFocus={() => setOverlayHoveredRow('boss')}
                onBlur={() => setOverlayHoveredRow(null)}
                aria-label="Enter Partner Workspace"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '24px',
                  padding: '24px 32px',
                  backgroundColor: overlayHoveredRow === 'boss'
                    ? (isDark ? t.dCream : t.cream)
                    : 'transparent',
                  borderBottom: isDark
                    ? '1px dashed rgba(240,237,232,0.08)'
                    : '1px dashed rgba(26,22,20,0.08)',
                  cursor: 'pointer',
                  transition: 'background-color 0.12s ease',
                  outline: 'none',
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{
                    fontSize: '10px',
                    fontFamily: mono,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    color: quiet,
                    margin: '0 0 6px 0',
                  }}>
                    Partner Workspace
                  </p>
                  <p style={{ fontSize: '15px', lineHeight: 1.5, color: secondary, margin: 0, fontFamily: sans }}>
                    Oversee templates, approvals, firm operations, analytics, and team workflows.
                  </p>
                </div>
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '13px',
                  fontFamily: sans,
                  fontWeight: 500,
                  color: overlayHoveredRow === 'boss' ? ink : secondary,
                  padding: '7px 14px',
                  borderRadius: '9999px',
                  border: `1px solid ${overlayHoveredRow === 'boss' ? ink : border}`,
                  transition: 'all 0.12s ease',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}>
                  Continue as Partner
                  <ArrowRight style={{
                    width: '12px', height: '12px',
                    transition: 'transform 0.12s ease',
                    transform: overlayHoveredRow === 'boss' ? 'translateX(3px)' : 'translateX(0)',
                  }} />
                </span>
              </div>

              {/* Lawyer row */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => { closeWorkspaceOverlay(); setTimeout(() => openAuthModal('employee'), 20); }}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); closeWorkspaceOverlay(); setTimeout(() => openAuthModal('employee'), 20); } }}
                onMouseEnter={() => setOverlayHoveredRow('employee')}
                onMouseLeave={() => setOverlayHoveredRow(null)}
                onFocus={() => setOverlayHoveredRow('employee')}
                onBlur={() => setOverlayHoveredRow(null)}
                aria-label="Enter Lawyer Workbench"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '24px',
                  padding: '24px 32px',
                  backgroundColor: overlayHoveredRow === 'employee'
                    ? (isDark ? t.dCream : t.cream)
                    : 'transparent',
                  cursor: 'pointer',
                  transition: 'background-color 0.12s ease',
                  outline: 'none',
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{
                    fontSize: '10px',
                    fontFamily: mono,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    color: quiet,
                    margin: '0 0 6px 0',
                  }}>
                    Lawyer Workbench
                  </p>
                  <p style={{ fontSize: '15px', lineHeight: 1.5, color: secondary, margin: 0, fontFamily: sans }}>
                    Manage assigned matters, draft documents, and submit work for review.
                  </p>
                </div>
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '13px',
                  fontFamily: sans,
                  fontWeight: 400,
                  color: overlayHoveredRow === 'employee' ? ink : secondary,
                  padding: '7px 14px',
                  borderRadius: '9999px',
                  border: `1px solid ${overlayHoveredRow === 'employee' ? ink : border}`,
                  transition: 'all 0.12s ease',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}>
                  Continue as Lawyer
                  <ArrowRight style={{
                    width: '12px', height: '12px',
                    transition: 'transform 0.12s ease',
                    transform: overlayHoveredRow === 'employee' ? 'translateX(3px)' : 'translateX(0)',
                  }} />
                </span>
              </div>
            </div>

            {/* Trust note */}
            <div style={{
              padding: '16px 32px',
              borderTop: isDark
                ? '1px dashed rgba(240,237,232,0.08)'
                : '1px dashed rgba(26,22,20,0.08)',
            }}>
              <p style={{ fontSize: '11px', fontFamily: mono, color: muted, letterSpacing: '0.05em', margin: 0 }}>
                Role-based access · Version history · Controlled workflows
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Responsive grid helper + animation keyframes ── */}
      <style>{`
        @media (min-width: 1024px) {
          .lex-hero-left {
            grid-column: span 7 / span 7;
          }
          .lex-hero-right {
            display: flex !important;
            grid-column: span 5 / span 5;
          }
        }
        @media (max-width: 640px) {
          [role="button"] {
            flex-direction: column;
            align-items: flex-start;
          }
        }
        @keyframes lex-backdrop-in {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes lex-panel-in {
          from { opacity: 0; transform: translateY(20px) scale(0.985); }
          to   { opacity: 1; transform: translateY(0)    scale(1); }
        }
        @media (prefers-reduced-motion: reduce) {
          * { transition: none !important; }
          @keyframes lex-backdrop-in { from { opacity: 0; } to { opacity: 1; } }
          @keyframes lex-panel-in    { from { opacity: 0; } to { opacity: 1; } }
        }
      `}</style>
    </div>
  );
};
