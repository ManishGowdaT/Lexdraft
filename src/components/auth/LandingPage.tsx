import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { Scale, Lock, ArrowRight, X, Eye, EyeOff } from 'lucide-react';
import { UserRole } from '../../types';

/* ─────────────────────────────────────────────────────────────────────────────
   Global styles injected once — matching the user's landing page specification
   ───────────────────────────────────────────────────────────────────────────── */
const GLOBAL_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

  :root {
    --paper: #f7f6f2;
    --paper-deep: #efede7;
    --ink: #151718;
    --muted: #676b6c;
    --rule: #d9d8d1;
    --blue: #1975ad;
    --blue-deep: #0d5e91;
    --blue-pale: #e8f2f8;
    --mint: #dff4e9;
    --mint-ink: #176445;
    --serif: Georgia, 'Times New Roman', serif;
    --sans: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    --mono: 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;
    --shadow: 0 18px 60px rgba(16, 27, 34, .09), 0 2px 9px rgba(16, 27, 34, .06);
    --radius: 4px;
  }

  .dark {
    --paper: #12131c;
    --paper-deep: #1e1f29;
    --ink: #f7f6f2;
    --muted: #9ba0a3;
    --rule: #2a2c3a;
    --blue: #3ba4e6;
    --blue-deep: #258fd4;
    --blue-pale: #1a2333;
    --mint: #173d2a;
    --mint-ink: #55c28f;
    --serif: Georgia, 'Times New Roman', serif;
    --sans: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    --mono: 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;
    --shadow: 0 18px 60px rgba(0, 0, 0, .4), 0 2px 9px rgba(0, 0, 0, .2);
    --radius: 4px;
  }

  .ld-landing-body {
    margin: 0;
    overflow-x: hidden;
    background: var(--paper);
    color: var(--ink);
    font-family: var(--sans);
    line-height: 1.5;
  }

  .ld-landing-body * { box-sizing: border-box; }
  .ld-landing-body a { color: inherit; text-decoration: none; }
  .ld-landing-body button { font: inherit; }
  .ld-landing-body a:focus-visible, .ld-landing-body button:focus-visible, .ld-landing-body summary:focus-visible { outline: 3px solid #9bd3f3; outline-offset: 4px; }

  .wrap { width: min(1560px, calc(100% - 96px)); margin-inline: auto; transition: width 0.3s ease; }
  @media (max-width: 1600px) {
    .wrap { width: min(1320px, calc(100% - 80px)); }
  }
  @media (max-width: 1200px) {
    .wrap { width: min(1024px, calc(100% - 48px)); }
  }
  .eyebrow { display: flex; align-items: center; gap: 10px; margin: 0 0 20px; color: var(--blue); font: 700 11px/1.2 var(--mono); letter-spacing: .16em; text-transform: uppercase; }
  .eyebrow::before { width: 16px; height: 1px; background: currentColor; content: ''; }
  .section-heading { max-width: 800px; margin: 0; font: 400 clamp(38px, 4.8vw, 64px)/1.03 var(--serif); letter-spacing: -.045em; color: var(--ink); }
  .section-copy { max-width: 680px; margin: 22px 0 0; color: var(--muted); font-size: 17.5px; line-height: 1.6; }

  .site-header { position: sticky; z-index: 20; top: 0; border-bottom: 1px solid var(--rule); background: color-mix(in srgb, var(--paper) 94%, transparent); backdrop-filter: blur(12px); }
  .nav { display: flex; min-height: 72px; align-items: center; justify-content: space-between; gap: 24px; }
  .brand { font: 700 25px/1 var(--serif); letter-spacing: -.04em; white-space: nowrap; }
  .brand i { color: var(--blue); font-style: normal; }
  .nav-links { display: flex; align-items: center; gap: clamp(20px, 3vw, 48px); margin-left: auto; }
  .nav-links a { color: var(--muted); font-size: 14px; font-weight: 500; cursor: pointer; }
  .nav-links a:hover { color: var(--ink); }
  .button { display: inline-flex; min-height: 46px; align-items: center; justify-content: center; gap: 9px; padding: 0 19px; border: 1px solid transparent; border-radius: var(--radius); font-size: 14px; font-weight: 700; transition: transform .2s ease, background .2s ease, border-color .2s ease; cursor: pointer; }
  .button:hover { transform: translateY(-2px); }
  .button-primary { background: var(--blue); color: #fff; box-shadow: 0 7px 18px rgba(25, 117, 173, .16); }
  .button-primary:hover { background: var(--blue-deep); }
  .button-secondary { border-color: var(--rule); background: transparent; color: var(--ink); }
  .button-secondary:hover { background: var(--paper-deep); border-color: #bbbdb8; }
  .nav-cta { margin-left: 4px; }
  .mobile-nav { display: none; }

  .hero { padding: clamp(88px, 12vw, 160px) 0 88px; }
  .hero-grid { display: grid; grid-template-columns: 1.15fr 0.85fr; align-items: center; gap: clamp(48px, 8vw, 150px); }
  @media (max-width: 1200px) {
    .hero-grid { grid-template-columns: 1.05fr 0.95fr; gap: 48px; }
  }
  @media (max-width: 960px) {
    .hero-grid { grid-template-columns: 1fr; gap: 64px; }
  }
  .hero h1 { max-width: 820px; margin: 0; font: 400 clamp(54px, 6.2vw, 92px)/.94 var(--serif); letter-spacing: -.06em; color: var(--ink); }
  .hero h1 em { font-style: italic; }
  .hero .lede { max-width: 620px; margin: 29px 0 0; color: var(--muted); font-size: clamp(18px, 1.6vw, 21px); line-height: 1.58; }
  .actions { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 38px; }
  .hero-meta { display: flex; flex-wrap: wrap; gap: 16px 32px; margin: 48px 0 0; color: var(--muted); font: 11px/1.5 var(--mono); }
  .hero-meta span { white-space: nowrap; }
  .hero-meta strong { color: var(--ink); font-weight: 600; }

  .product-visual-container { position: relative; width: 100%; display: flex; justify-content: center; }
  .product-visual { position: relative; z-index: 10; width: 100%; max-width: 520px; min-height: 418px; padding: 32px 24px 24px; border: 1px solid var(--rule); border-radius: 5px; background: var(--paper-deep); box-shadow: var(--shadow); transform: rotate(-1.5deg); transition: transform 0.3s ease; }
  .product-visual:hover { transform: rotate(0deg); }
  .product-visual::before { position: absolute; inset: 10px -9px -9px 10px; z-index: -1; border: 1px solid var(--rule); border-radius: 4px; content: ''; }
  .visual-top { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding-bottom: 18px; border-bottom: 1px solid var(--rule); }
  .visual-label { font: 600 10px/1 var(--mono); letter-spacing: .11em; text-transform: uppercase; color: var(--muted); }
  .status { display: inline-flex; align-items: center; gap: 6px; padding: 7px 9px; border-radius: 99px; background: var(--mint); color: var(--mint-ink); font: 700 9px/1 var(--mono); letter-spacing: .06em; text-transform: uppercase; }
  .status::before { width: 6px; height: 6px; border-radius: 50%; background: currentColor; content: ''; }
  .matter-title { margin: 17px 0 4px; font: 600 19px/1.2 var(--serif); color: var(--ink); }
  .matter-meta { color: var(--muted); font: 10px/1.5 var(--mono); letter-spacing: .06em; text-transform: uppercase; }
  .document-lines { display: grid; gap: 9px; margin-top: 29px; }
  .document-lines i { display: block; height: 7px; border-radius: 1px; background: var(--paper); opacity: 0.6; }
  .document-lines i:nth-child(1) { width: 93%; } .document-lines i:nth-child(2) { width: 77%; } .document-lines i:nth-child(3) { width: 86%; } .document-lines i:nth-child(4) { width: 61%; }
  .review-note { display: flex; align-items: flex-start; gap: 10px; margin-top: 26px; padding: 12px; border-left: 2px solid var(--blue); background: var(--blue-pale); color: var(--ink); }
  .review-note b { display: block; margin-bottom: 2px; font-size: 11px; }
  .review-note span { display: block; color: var(--muted); font-size: 10px; line-height: 1.4; }
  .visual-footer { display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; margin-top: 29px; color: var(--muted); font: 10px/1.4 var(--mono); }
  .seal { display: grid; width: 78px; height: 78px; place-items: center; border: 2px solid rgba(25, 117, 173, .52); border-radius: 50%; color: var(--blue); font: 700 10px/1 var(--serif); letter-spacing: .05em; transform: rotate(-14deg); position: relative; }
  .seal::before { position: absolute; width: 62px; height: 62px; border: 1px solid rgba(25, 117, 173, .48); border-radius: 50%; content: ''; }
  .seal span { z-index: 1; text-align: center; }

  .audit-card {
    position: absolute;
    bottom: -32px;
    right: -48px;
    width: 280px;
    background: var(--paper);
    border: 1px solid var(--rule);
    border-radius: 6px;
    padding: 18px;
    box-shadow: var(--shadow);
    z-index: 15;
    transform: rotate(2deg);
    transition: transform 0.3s ease, z-index 0.3s ease;
  }
  .audit-card:hover {
    transform: rotate(0deg) scale(1.03);
    z-index: 25;
  }
  .audit-card h4 {
    margin: 0 0 10px 0;
    font: 700 9px/1.2 var(--mono);
    color: var(--blue);
    letter-spacing: .08em;
    text-transform: uppercase;
    border-bottom: 1px dashed var(--rule);
    padding-bottom: 6px;
  }
  .audit-log-item {
    font-size: 11px;
    line-height: 1.4;
    margin-bottom: 8px;
    padding-left: 8px;
    border-left: 2px solid var(--rule);
  }
  .audit-log-item:last-child { margin-bottom: 0; }
  .audit-log-item.success { border-left-color: var(--blue); }
  .audit-log-item b { display: block; color: var(--ink); font-weight: 600; }
  .audit-log-item span { display: block; color: var(--muted); font-size: 10px; }

  @media (max-width: 800px) {
    .audit-card {
      position: static;
      width: 100%;
      margin-top: 16px;
      transform: none;
    }
  }

  .statement { padding: 115px 0; border-block: 1px solid var(--rule); background: var(--paper-deep); }
  .problem-grid { display: grid; grid-template-columns: minmax(220px, .65fr) 1.35fr; gap: clamp(42px, 8vw, 130px); }
  .exhibits { display: grid; grid-template-columns: repeat(3, 1fr); gap: 32px; margin-top: 48px; border: none; background: transparent; }
  .exhibit { min-height: 180px; padding: 32px; background: var(--paper-deep); border: 1px solid var(--rule); border-radius: var(--radius); transition: transform 0.2s ease, box-shadow 0.2s ease; }
  .exhibit:hover { transform: translateY(-2px); box-shadow: var(--shadow); }
  .exhibit code { color: var(--blue); font: 700 10px/1 var(--mono); letter-spacing: .09em; }
  .exhibit h3 { margin: 24px 0 5px; font: 400 24px/1 var(--serif); color: var(--ink); }
  .exhibit p { margin: 0; color: var(--muted); font-size: 14px; line-height: 1.55; }

  .workflow { padding: 120px 0; }
  .workflow-heading { display: flex; align-items: end; justify-content: space-between; gap: 32px; }
  .workflow-heading .section-copy { margin-bottom: 3px; }
  .workflow-list { position: relative; display: grid; grid-template-columns: repeat(6, 1fr); margin-top: 64px; gap: 24px; }
  .workflow-list::before { position: absolute; top: 25px; right: 10%; left: 10%; height: 1px; background: var(--rule); content: ''; }
  .workflow-step { position: relative; padding: 0; }
  .step-number { display: grid; position: relative; z-index: 1; width: 51px; height: 51px; place-items: center; border: 1px solid var(--muted); border-radius: 50%; background: var(--paper); color: var(--blue); font: 700 12px/1 var(--mono); }
  .workflow-step h3 { margin: 21px 0 8px; font: 400 22px/1.1 var(--serif); color: var(--ink); }
  .workflow-step p { margin: 0; color: var(--muted); font-size: 13.5px; line-height: 1.5; }
  .revision-callout { display: flex; gap: 18px; align-items: flex-start; margin-top: 61px; padding: 19px 22px; border: 1px solid #cddde8; background: var(--blue-pale); color: var(--ink); font-size: 14.5px; }
  .revision-callout b { color: var(--blue); font: 700 13px/1.5 var(--mono); }

  .roles { padding: 120px 0; background: #18252d; color: #f4f5f1; }
  .roles .eyebrow { color: #85bee0; }
  .roles .section-heading { color: #fff; }
  .roles .section-copy { color: #b9c1c4; }
  .role-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 36px; margin-top: 55px; }
  .role-card { padding: clamp(32px, 5vw, 56px); background: #1f2f38; border: 1px solid rgba(255,255,255,0.08); border-radius: var(--radius); cursor: pointer; transition: transform .2s ease, border-color .2s ease, box-shadow 0.2s ease; }
  .role-card:hover { transform: translateY(-2px); border-color: rgba(255,255,255,0.25); box-shadow: 0 12px 40px rgba(0,0,0,0.3); }
  .role-type { color: #85bee0; font: 700 10px/1 var(--mono); letter-spacing: .12em; text-transform: uppercase; }
  .role-card h3 { margin: 17px 0 10px; color: #fff; font: 400 clamp(32px, 3.5vw, 44px)/1 var(--serif); letter-spacing: -.03em; }
  .role-card > p { max-width: 450px; margin: 0; color: #b9c1c4; font-size: 16px; line-height: 1.6; }
  .role-card ul { display: grid; gap: 12px; margin: 36px 0 0; padding: 0; list-style: none; color: #e2e7e8; font-size: 15px; }
  .role-card li { display: flex; gap: 11px; }
  .role-card li::before { color: #85bee0; content: '—'; }

  .platform { padding: 120px 0 100px; }
  .feature-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 32px; margin-top: 60px; border: none; }
  .feature { min-height: 220px; padding: 32px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease; }
  .feature:hover { transform: translateY(-2px); box-shadow: var(--shadow); background: var(--paper-deep); }
  .feature-no { color: var(--blue); font: 700 10px/1 var(--mono); letter-spacing: .12em; }
  .feature h3 { margin: 34px 0 8px; font: 400 25px/1 var(--serif); letter-spacing: -.025em; color: var(--ink); }
  .feature p { margin: 0; color: var(--muted); font-size: 14.5px; line-height: 1.6; }

  .trust { padding: 120px 0; border-block: 1px solid var(--rule); background: var(--paper-deep); }
  .trust-grid { display: grid; grid-template-columns: .95fr 1.05fr; gap: clamp(48px, 8vw, 160px); }
  .trust-points { margin: 0; padding: 0; list-style: none; border-top: 1px solid var(--rule); }
  .trust-points li { display: grid; grid-template-columns: 48px 1fr; gap: 20px; padding: 24px 0; border-bottom: 1px solid var(--rule); }
  .trust-points b { color: var(--blue); font: 700 11px/1.5 var(--mono); }
  .trust-points h3 { margin: 0 0 4px; font: 400 22px/1.1 var(--serif); color: var(--ink); }
  .trust-points p { margin: 0; color: var(--muted); font-size: 14.5px; line-height: 1.55; }

  .cta { padding: 125px 0; }
  .cta-panel { position: relative; overflow: hidden; padding: clamp(48px, 8vw, 96px); background: var(--blue); color: #fff; border-radius: var(--radius); }
  .cta-panel::after { position: absolute; top: -160px; right: -100px; width: 480px; height: 480px; border: 1px solid rgba(255,255,255,.23); border-radius: 50%; content: ''; pointer-events: none; }
  .cta-panel .eyebrow { color: #c3e1f3; }
  .cta-panel h2 { position: relative; z-index: 1; max-width: 850px; margin: 0; font: 400 clamp(44px, 5.8vw, 76px)/.98 var(--serif); letter-spacing: -.05em; color: #fff; }
  .cta-panel p { position: relative; z-index: 1; max-width: 600px; margin: 24px 0 0; color: #e4f2fa; font-size: 18.5px; line-height: 1.6; }
  .cta-panel .button-primary { background: #fff; color: var(--blue-deep); box-shadow: none; }
  .cta-panel .button-primary:hover { background: var(--paper); }
  .cta-panel .button-secondary { border-color: rgba(255,255,255,.55); color: #fff; }
  .cta-panel .button-secondary:hover { background: rgba(255,255,255,.12); border-color: #fff; }

  footer { padding: 56px 0 40px; border-top: 1px solid var(--rule); }
  .footer-grid { display: grid; grid-template-columns: 1.2fr 1fr 1fr; gap: 48px; }
  .footer-copy { max-width: 340px; margin: 15px 0 0; color: var(--muted); font-size: 14px; line-height: 1.6; }
  .footer-heading { margin: 4px 0 14px; color: var(--ink); font: 700 10px/1 var(--mono); letter-spacing: .1em; text-transform: uppercase; }
  .footer-links { display: grid; gap: 10px; font-size: 14px; color: var(--muted); }
  .footer-links a:hover { color: var(--blue); }
  .copyright { margin: 48px 0 0; padding-top: 24px; border-top: 1px solid var(--rule); color: var(--muted); font: 10px/1.5 var(--mono); letter-spacing: .03em; }

  /* Animation and Interaction Classes */
  .reveal { opacity: 0; transform: translateY(18px); transition: opacity .6s ease, transform .6s ease; }
  .reveal.in { opacity: 1; transform: translateY(0); }

  @media (max-width: 800px) {
    .wrap { width: min(100% - 36px, 620px); }
    .nav-links, .nav-cta { display: none; }
    .mobile-nav { display: block; position: relative; }
    .mobile-nav summary { cursor: pointer; list-style: none; border: 1px solid var(--rule); padding: 8px 11px; font-size: 13px; border-radius: var(--radius); }
    .mobile-nav summary::-webkit-details-marker { display: none; }
    .mobile-nav nav { position: absolute; top: 43px; right: 0; display: grid; min-width: 210px; padding: 8px; border: 1px solid var(--rule); background: var(--paper); box-shadow: var(--shadow); border-radius: var(--radius); }
    .mobile-nav a { padding: 10px; font-size: 14px; font-weight: 500; }
    .hero { padding-top: 75px; }
    .hero-grid, .problem-grid, .trust-grid { grid-template-columns: 1fr; }
    .hero-grid { gap: 52px; }
    .product-visual { max-width: 520px; margin-inline: auto; }
    .workflow-heading { display: block; }
    .workflow-list { grid-template-columns: repeat(3, 1fr); gap: 33px 15px; }
    .workflow-list::before { display: none; }
    .workflow-step { padding-right: 5px; }
    .exhibits, .feature-grid { grid-template-columns: repeat(2, 1fr); }
    .role-grid { grid-template-columns: 1fr; }
  }

  @media (max-width: 510px) {
    .wrap { width: min(100% - 32px, 450px); }
    .hero h1 { font-size: clamp(48px, 14vw, 65px); }
    .product-visual { min-height: 369px; padding: 22px 15px 16px; }
    .matter-title { font-size: 16px; }
    .exhibits, .role-grid, .feature-grid { grid-template-columns: 1fr; }
    .exhibit { min-height: 135px; }
    .workflow-list { grid-template-columns: repeat(2, 1fr); }
    .workflow-step h3 { font-size: 19px; }
    .footer-grid { grid-template-columns: 1fr 1fr; }
    .footer-grid > :first-child { grid-column: 1 / -1; }
    .actions .button { width: 100%; }
  }

  /* Modals Layout */
  .auth-modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 200;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    background-color: rgba(11,18,32,0.7);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
  }
  .auth-modal-panel {
    width: 100%;
    max-width: 420px;
    border-radius: 8px;
    padding: 28px;
    background-color: var(--paper);
    border: 1px solid var(--rule);
    box-shadow: 0 24px 64px rgba(20,33,61,0.22);
  }

  .ld-input {
    width: 100%;
    padding: 10px 12px;
    border-radius: 6px;
    border: 1px solid var(--rule);
    background: var(--paper-deep);
    color: var(--ink);
    font-size: 14px;
    outline: none;
    transition: border-color 0.12s ease;
    margin-top: 4px;
  }
  .ld-input:focus {
    border-color: var(--blue);
  }

  /* Workspace selection overlay */
  .ws-overlay-backdrop {
    position: fixed;
    inset: 0;
    z-index: 150;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    background-color: rgba(11,18,32,0.65);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    animation: lex-backdrop-in 200ms ease both;
  }
  .ws-overlay-panel {
    width: 100%;
    max-width: 860px;
    background-color: var(--paper);
    border: 1px dashed var(--rule);
    border-radius: 10px;
    overflow: hidden;
    box-shadow: 0 24px 64px rgba(20,33,61,0.22);
  }

  @keyframes lex-backdrop-in {
    from { opacity: 0; }
    to { opacity: 1; }
  }
`;

export const LandingPage: React.FC = () => {
  const { login, theme, toggleTheme, showToast } = useApp();
  const isDark = theme === 'dark';

  /* ── State ── */
  const [showAuthModal, setShowAuthModal]                     = useState(false);
  const [selectedRole, setSelectedRole]                       = useState<UserRole>('boss');
  const [emailInput, setEmailInput]                           = useState('');
  const [passwordInput, setPasswordInput]                     = useState('');
  const [showPassword, setShowPassword]                       = useState(false);
  const [rememberMe, setRememberMe]                           = useState(true);
  const [showForgotPasswordModal, setShowForgotPasswordModal] = useState(false);
  const [forgotPasswordEmail, setForgotPasswordEmail]         = useState('');
  const [forgotPasswordLoading, setForgotPasswordLoading]     = useState(false);
  const [showWorkspaceOverlay, setShowWorkspaceOverlay]       = useState(false);
  const [overlayHoveredRow, setOverlayHoveredRow]             = useState<UserRole | null>(null);

  /* ── Refs ── */
  const enterWorkspaceBtnRef  = useRef<HTMLAnchorElement>(null);
  const overlayPanelRef       = useRef<HTMLDivElement>(null);

  /* Load saved credentials on initial mount */
  useEffect(() => {
    const saved = localStorage.getItem('lexdraft_remembered_credentials');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.email) setEmailInput(parsed.email);
        if (parsed.password) setPasswordInput(parsed.password);
        if (parsed.role) setSelectedRole(parsed.role);
      } catch (e) {}
    }
  }, []);

  /* ── Handlers ── */
  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (rememberMe) {
      localStorage.setItem('lexdraft_remembered_credentials', JSON.stringify({
        email: emailInput,
        password: passwordInput,
        role: selectedRole
      }));
    } else {
      localStorage.removeItem('lexdraft_remembered_credentials');
    }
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
    setShowPassword(false);
    const saved = localStorage.getItem('lexdraft_remembered_credentials');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.email) setEmailInput(parsed.email);
        if (parsed.password) setPasswordInput(parsed.password);
      } catch (e) {}
    } else {
      setEmailInput(role === 'boss' ? 'partner@apexlegal.in' : 'lawyer@apexlegal.in');
      setPasswordInput('');
    }
    setShowAuthModal(true);
  };

  const closeWorkspaceOverlay = useCallback(() => {
    setShowWorkspaceOverlay(false);
    setOverlayHoveredRow(null);
  }, []);

  const openWorkspaceOverlay = (e: React.MouseEvent) => {
    e.preventDefault();
    setShowWorkspaceOverlay(true);
  };

  const scrollToSection = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  /* ── Intersection observer for scroll reveals ── */
  useEffect(() => {
    const revealEls = document.querySelectorAll('.reveal');
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );
    revealEls.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, []);

  /* ── Body scroll lock when overlay is open ── */
  useEffect(() => {
    document.body.style.overflow = showWorkspaceOverlay ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [showWorkspaceOverlay]);

  /* ── Escape key listener ── */
  useEffect(() => {
    if (!showWorkspaceOverlay) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { closeWorkspaceOverlay(); }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showWorkspaceOverlay, closeWorkspaceOverlay]);

  return (
    <>
      <style>{GLOBAL_CSS}</style>

      <div className={`ld-landing-body ${isDark ? 'dark' : ''}`}>

        {/* ═══════════════════════════════════════════════════
            NAVIGATION
        ═══════════════════════════════════════════════════ */}
        <header className="site-header">
          <div className="wrap nav" aria-label="Primary navigation">
            <a className="brand" href="#top" aria-label="LexDraft home">LexDraft<i>.</i></a>
            <nav className="nav-links" aria-label="Main navigation">
              <a href="#workflow" onClick={scrollToSection('workflow')}>Workflow</a>
              <a href="#roles" onClick={scrollToSection('roles')}>Roles</a>
              <a href="#platform" onClick={scrollToSection('platform')}>Platform</a>
              <a href="#governance" onClick={scrollToSection('governance')}>Governance</a>
            </nav>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <button 
                onClick={toggleTheme} 
                style={{ background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', fontSize: '13px', fontWeight: 500 }}
              >
                {isDark ? 'Light theme' : 'Dark theme'}
              </button>
              <button className="button button-primary nav-cta" onClick={openWorkspaceOverlay}>
                Enter workspace <span aria-hidden="true">→</span>
              </button>
            </div>
            
            <details className="mobile-nav">
              <summary>Menu</summary>
              <nav aria-label="Mobile navigation">
                <a href="#workflow" onClick={scrollToSection('workflow')}>Workflow</a>
                <a href="#roles" onClick={scrollToSection('roles')}>Roles</a>
                <a href="#platform" onClick={scrollToSection('platform')}>Platform</a>
                <a href="#governance" onClick={scrollToSection('governance')}>Governance</a>
                <a href="#cta" onClick={openWorkspaceOverlay}>Enter workspace →</a>
              </nav>
            </details>
          </div>
        </header>

        <main>
          {/* ═══════════════════════════════════════════════════
              HERO
          ═══════════════════════════════════════════════════ */}
          <section className="hero" aria-labelledby="hero-title">
            <div className="wrap hero-grid">
              <div>
                <p className="eyebrow">Legal document automation &amp; workflow management</p>
                <h1 id="hero-title">Draft. Review.<br /><em>Approve.</em> Deliver.</h1>
                <p className="lede">LexDraft turns your firm’s master templates into a controlled production line. Generate documents from tracked variables, review them in context, and keep a permanent record of how every client-ready PDF came to be.</p>
                <div className="actions">
                  <button className="button button-primary" onClick={openWorkspaceOverlay}>
                    Enter workspace <span aria-hidden="true">→</span>
                  </button>
                  <a className="button button-secondary" href="#workflow" onClick={scrollToSection('workflow')}>See the workflow</a>
                </div>
                <div className="hero-meta" aria-label="Product highlights">
                  <span><strong>Templates</strong> — versioned</span>
                  <span><strong>Roles</strong> — partner &amp; associate</span>
                  <span><strong>Export</strong> — client-ready PDF</span>
                </div>
              </div>
              <div className="product-visual-container">
                <div className="product-visual" aria-label="Illustration of an approved LexDraft document">
                  <div className="visual-top">
                    <span className="visual-label">Matter · AM-2026-0142</span>
                    <span className="status">Approved &amp; sealed</span>
                  </div>
                  <h2 className="matter-title">Commercial Lease — Aarav Mehta</h2>
                  <div className="matter-meta">Template version 2.1 · Document v3</div>
                  <div className="document-lines" aria-hidden="true">
                    <i></i><i></i><i></i><i></i>
                  </div>
                  <div className="review-note">
                    <div>
                      <b>Partner review complete</b>
                      <span>Final clause language accepted. Document is ready for delivery.</span>
                    </div>
                  </div>
                  <div className="visual-footer">
                    <span>Version history retained<br />Activity recorded</span>
                    <div className="seal"><span>LD<br />SEALED</span></div>
                  </div>
                </div>

                <div className="audit-card" aria-label="Document Audit Log history">
                  <h4>Activity &amp; Audit Trail</h4>
                  <div className="audit-log-item success">
                    <b>Approved &amp; Sealed</b>
                    <span>Rajesh Varma (Partner) · v3</span>
                  </div>
                  <div className="audit-log-item">
                    <b>Draft Submitted</b>
                    <span>Ananya Roy (Associate) · v3</span>
                  </div>
                  <div className="audit-log-item">
                    <b>Revisions Requested</b>
                    <span>Rajesh Varma (Partner) · v2</span>
                  </div>
                  <div className="audit-log-item">
                    <b>Draft Saved (Auto-Vault)</b>
                    <span>Ananya Roy (Associate) · v2</span>
                  </div>
                  <div className="audit-log-item">
                    <b>Customization Approved (v1.3)</b>
                    <span>Rajesh Varma (Partner)</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════
              PROBLEM
          ═══════════════════════════════════════════════════ */}
          <section className="statement" aria-labelledby="problem-title">
            <div className="wrap problem-grid">
              <div>
                <p className="eyebrow">The problem</p>
                <h2 className="section-heading" id="problem-title" style={{ color: 'var(--ink)' }}>A legal document should never depend on the last file someone could find.</h2>
              </div>
              <div>
                <p className="section-copy">High-volume agreements are too often recreated by hand, reviewed across disconnected channels, and delivered with no reliable account of the process. LexDraft gives the firm one structured path from approved template to final document.</p>
              </div>
            </div>
            <div className="wrap exhibits" aria-label="Common drafting challenges">
              <article className="exhibit">
                <code>EXHIBIT A</code>
                <h3>Slow</h3>
                <p>Lawyers copy and adapt old files instead of generating from a controlled template.</p>
              </article>
              <article className="exhibit">
                <code>EXHIBIT B</code>
                <h3>Fragile</h3>
                <p>Names, dates, and commercial variables can be missed without a governed process.</p>
              </article>
              <article className="exhibit">
                <code>EXHIBIT C</code>
                <h3>Untracked</h3>
                <p>Version history and review decisions disappear across folders, messages, and email.</p>
              </article>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════
              WORKFLOW
          ═══════════════════════════════════════════════════ */}
          <section className="workflow" id="workflow" aria-labelledby="workflow-title">
            <div className="wrap">
              <div className="workflow-heading">
                <div>
                  <p className="eyebrow">The workflow</p>
                  <h2 className="section-heading" id="workflow-title">One clear pipeline, from assignment to client-ready PDF.</h2>
                </div>
                <p className="section-copy">Every document follows the same visible lifecycle, whether a lawyer is managing their own work or a partner is overseeing the firm.</p>
              </div>
              <div className="workflow-list">
                <article className="workflow-step">
                  <div className="step-number">01</div>
                  <h3>Assigned</h3>
                  <p>A partner sets the template, matter, priority, and due date.</p>
                </article>
                <article className="workflow-step">
                  <div className="step-number">02</div>
                  <h3>In progress</h3>
                  <p>The assigned lawyer reviews the brief and begins drafting.</p>
                </article>
                <article className="workflow-step">
                  <div className="step-number">03</div>
                  <h3>Draft ready</h3>
                  <p>The document is generated and saved into version history.</p>
                </article>
                <article className="workflow-step">
                  <div className="step-number">04</div>
                  <h3>Under review</h3>
                  <p>The draft is submitted for partner review and inline comments.</p>
                </article>
                <article className="workflow-step">
                  <div className="step-number">05</div>
                  <h3>Approved &amp; sealed</h3>
                  <p>Approved content locks and a client-ready PDF is produced.</p>
                </article>
                <article className="workflow-step">
                  <div className="step-number">06</div>
                  <h3>Completed</h3>
                  <p>The final document is marked delivered to the client.</p>
                </article>
              </div>
              <aside className="revision-callout">
                <b>↩</b>
                <span>If revisions are requested, the document returns to drafting and the review cycle is appended—not overwritten—so the full comment history remains available before resubmission.</span>
              </aside>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════
              ROLES
          ═══════════════════════════════════════════════════ */}
          <section className="roles" id="roles" aria-labelledby="roles-title">
            <div className="wrap">
              <p className="eyebrow">Two roles, one record</p>
              <h2 className="section-heading" id="roles-title">Every action is role-gated, and every outcome is recorded.</h2>
              <p className="section-copy">LexDraft’s workflow separates the work of drafting from the authority to approve it.</p>
              <div className="role-grid">
                <article className="role-card" onClick={() => openAuthModal('boss')}>
                  <div className="role-type">Role · oversight</div>
                  <h3>Senior Managing Partner</h3>
                  <p>Assigns work, governs the firm’s master template library, and is the only role that can approve and seal a document.</p>
                  <ul>
                    <li>Assign workflow tasks to lawyers</li>
                    <li>Review drafts and comment inline</li>
                    <li>Approve and seal client-ready documents</li>
                    <li>Manage master templates and customisation requests</li>
                    <li>View firm-wide activity and audit history</li>
                  </ul>
                </article>
                <article className="role-card" onClick={() => openAuthModal('employee')}>
                  <div className="role-type">Role · drafting</div>
                  <h3>Associate Lawyer</h3>
                  <p>Generates documents, keeps versions, and submits work for review without being able to approve their own documents.</p>
                  <ul>
                    <li>Generate documents from templates</li>
                    <li>Save and restore version snapshots</li>
                    <li>Submit drafts for partner review</li>
                    <li>Reply to comments in their review thread</li>
                    <li>Request changes to template fields</li>
                  </ul>
                </article>
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════
              PLATFORM
          ═══════════════════════════════════════════════════ */}
          <section className="platform" id="platform" aria-labelledby="platform-title">
            <div className="wrap">
              <p className="eyebrow">The platform</p>
              <h2 className="section-heading" id="platform-title">Built around the shape of legal work—not a generic document editor.</h2>
              <p className="section-copy">Each part of the workspace closes a specific operational gap in a firm’s drafting process.</p>
              <div className="feature-grid">
                <article className="feature">
                  <div className="feature-no">01</div>
                  <h3>Document generator</h3>
                  <p>Select a template, enter variables, and compile a populated document without manual find-and-replace.</p>
                </article>
                <article className="feature">
                  <div className="feature-no">02</div>
                  <h3>Vault &amp; versions</h3>
                  <p>Each save records the author, timestamp, and change note. Restoring history creates a new record.</p>
                </article>
                <article className="feature">
                  <div className="feature-no">03</div>
                  <h3>Threaded review</h3>
                  <p>Partners can comment against highlighted text and lawyers can respond in context.</p>
                </article>
                <article className="feature">
                  <div className="feature-no">04</div>
                  <h3>Workflow Kanban</h3>
                  <p>A six-column view keeps work visible from assignment through client delivery.</p>
                </article>
                <article className="feature">
                  <div className="feature-no">05</div>
                  <h3>Template studio</h3>
                  <p>A versioned master library gives partners control of the source documents their firm uses.</p>
                </article>
                <article className="feature">
                  <div className="feature-no">06</div>
                  <h3>Lifecycle tracking</h3>
                  <p>Documents with terms or expiry dates can be monitored after sealing, with advance alerts for renewal.</p>
                </article>
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════
              GOVERNANCE
          ═══════════════════════════════════════════════════ */}
          <section className="trust" id="governance" aria-labelledby="governance-title">
            <div className="wrap trust-grid">
              <div>
                <p className="eyebrow">Built for oversight</p>
                <h2 className="section-heading" id="governance-title">Nothing moves forward without a record of how it got there.</h2>
                <p className="section-copy">Governance is embedded in the work itself: permissions, approvals, versions, and activity history follow the document through its lifecycle.</p>
              </div>
              <ol className="trust-points">
                <li>
                  <b>01</b>
                  <div>
                    <h3>Role-gated actions</h3>
                    <p>Partner-only controls are enforced by role rather than relying on convention.</p>
                  </div>
                </li>
                <li>
                  <b>02</b>
                  <div>
                    <h3>No self-approval</h3>
                    <p>A lawyer can draft and submit work, but only a partner can approve and seal it.</p>
                  </div>
                </li>
                <li>
                  <b>03</b>
                  <div>
                    <h3>Sealed content stays intact</h3>
                    <p>Approved documents are locked; later changes require a new version rather than an in-place edit.</p>
                  </div>
                </li>
                <li>
                  <b>04</b>
                  <div>
                    <h3>Full activity history</h3>
                    <p>Generation, saving, submission, approval, and rejection events are recorded with details.</p>
                  </div>
                </li>
                <li>
                  <b>05</b>
                  <div>
                    <h3>Template staleness warnings</h3>
                    <p>Reviewers can see when a draft was created from a template that has since changed.</p>
                  </div>
                </li>
              </ol>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════
              CTA
          ═══════════════════════════════════════════════════ */}
          <section className="cta" aria-labelledby="cta-title">
            <div className="wrap">
              <div className="cta-panel">
                <p className="eyebrow">LexDraft workspace</p>
                <h2 id="cta-title">Bring your firm’s drafting process into one governed workspace.</h2>
                <p>From the first variable to the final PDF, keep the template, workflow, review, approval, and document record connected.</p>
                <div className="actions">
                  <button className="button button-primary" onClick={openWorkspaceOverlay}>
                    Enter workspace <span aria-hidden="true">→</span>
                  </button>
                  <a className="button button-secondary" href="#workflow" onClick={scrollToSection('workflow')}>Explore the workflow</a>
                </div>
              </div>
            </div>
          </section>
        </main>

        {/* ═══════════════════════════════════════════════════
            FOOTER
        ═══════════════════════════════════════════════════ */}
        <footer>
          <div className="wrap">
            <div className="footer-grid">
              <div>
                <a className="brand" href="#top">LexDraft<i>.</i></a>
                <p className="footer-copy">Legal document automation and workflow management for firms that draft at volume.</p>
              </div>
              <div>
                <h2 className="footer-heading">Platform</h2>
                <nav className="footer-links" aria-label="Platform links">
                  <a href="#workflow" onClick={scrollToSection('workflow')}>Workflow</a>
                  <a href="#roles" onClick={scrollToSection('roles')}>Roles &amp; permissions</a>
                  <a href="#platform" onClick={scrollToSection('platform')}>Platform capabilities</a>
                </nav>
              </div>
              <div>
                <h2 className="footer-heading">Governance</h2>
                <nav className="footer-links" aria-label="Governance links">
                  <a href="#governance" onClick={scrollToSection('governance')}>Review and approvals</a>
                  <a href="#governance" onClick={scrollToSection('governance')}>Version history</a>
                  <a href="#governance" onClick={scrollToSection('governance')}>Activity record</a>
                </nav>
              </div>
            </div>
            <p className="copyright">© 2026 LexDraft. All rights reserved.</p>
          </div>
        </footer>

        {/* ═══════════════════════════════════════════════════
            AUTH MODAL
        ═══════════════════════════════════════════════════ */}
        {showAuthModal && (
          <div
            role="dialog" aria-modal="true" aria-label="Sign in to LexDraft"
            className="auth-modal-backdrop"
            onKeyDown={e => { if (e.key === 'Escape') setShowAuthModal(false); }}
          >
            <div className="auth-modal-panel">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '16px', marginBottom: '20px', borderBottom: `1px solid var(--rule)` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Scale style={{ width: '15px', height: '15px', color: 'var(--muted)' }} />
                  <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>Workspace Sign In</span>
                </div>
                <button
                  onClick={() => setShowAuthModal(false)}
                  aria-label="Close sign-in dialog"
                  style={{ width: '28px', height: '28px', borderRadius: '6px', border: `1px solid var(--rule)`, backgroundColor: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--muted)', fontSize: '14px', outline: 'none' }}
                >✕</button>
              </div>

              <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontFamily: "var(--mono)", color: 'var(--muted)', marginBottom: '8px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                    Workspace Role
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    {(['boss', 'employee'] as UserRole[]).map(role => (
                      <button
                        key={role} type="button" onClick={() => setSelectedRole(role)}
                        style={{
                          padding: '8px 12px', borderRadius: '6px',
                          border: `1px solid ${selectedRole === role ? 'var(--blue)' : 'var(--rule)'}`,
                          backgroundColor: selectedRole === role ? 'var(--blue)' : 'transparent',
                          color: selectedRole === role ? '#fff' : 'var(--muted)',
                          fontFamily: "'Inter',sans-serif", fontSize: '13px', fontWeight: 500,
                          cursor: 'pointer', transition: 'all 0.1s ease', outline: 'none',
                        }}
                      >
                        {role === 'boss' ? 'Senior Partner' : 'Associate Lawyer'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-email" style={{ display: 'block', fontSize: '11px', fontFamily: "var(--mono)", color: 'var(--muted)', marginBottom: '6px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Firm Email</label>
                  <input id="auth-email" type="email" required autoComplete="email" value={emailInput} onChange={e => setEmailInput(e.target.value)} className="ld-input" placeholder="name@firm.com" />
                </div>

                <div>
                  <label htmlFor="auth-password" style={{ display: 'block', fontSize: '11px', fontFamily: "var(--mono)", color: 'var(--muted)', marginBottom: '6px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Password</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={passwordInput}
                      onChange={e => setPasswordInput(e.target.value)}
                      className="ld-input"
                      placeholder="••••••••"
                      style={{ paddingRight: '40px', marginTop: 0 }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      title={showPassword ? "Hide password" : "Show password"}
                      style={{
                        position: 'absolute',
                        right: '8px',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: 'var(--muted)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '4px',
                        borderRadius: '4px'
                      }}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '2px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--muted)', cursor: 'pointer', userSelect: 'none', fontFamily: "'Inter',sans-serif" }}>
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={e => setRememberMe(e.target.checked)}
                      style={{ accentColor: 'var(--blue)', cursor: 'pointer', width: '14px', height: '14px' }}
                    />
                    <span>Save password & credentials</span>
                  </label>

                  <button type="button" onClick={() => { setShowAuthModal(false); setShowForgotPasswordModal(true); }}
                    style={{ fontSize: '12px', color: 'var(--muted)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: "'Inter',sans-serif", outline: 'none', padding: '2px 0' }}>
                    Forgot password?
                  </button>
                </div>

                <button type="submit" className="button button-primary" style={{ justifyContent: 'center', borderRadius: '6px', width: '100%' }}>
                  Sign In to LexDraft
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════
            FORGOT PASSWORD MODAL
        ═══════════════════════════════════════════════════ */}
        {showForgotPasswordModal && (
          <div
            role="dialog" aria-modal="true" aria-label="Reset your password"
            className="auth-modal-backdrop"
            onKeyDown={e => { if (e.key === 'Escape') setShowForgotPasswordModal(false); }}
          >
            <div className="auth-modal-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '16px', borderBottom: `1px solid var(--rule)` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Lock style={{ width: '15px', height: '15px', color: 'var(--muted)' }} />
                  <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>Reset Password</span>
                </div>
                <button onClick={() => setShowForgotPasswordModal(false)} aria-label="Close reset password dialog"
                  style={{ width: '28px', height: '28px', borderRadius: '6px', border: `1px solid var(--rule)`, backgroundColor: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--muted)', fontSize: '14px', outline: 'none' }}>
                  ✕
                </button>
              </div>
              <p style={{ fontSize: '14px', lineHeight: 1.6, color: 'var(--muted)', fontFamily: "'Inter',sans-serif", margin: 0 }}>
                Enter your workspace email. We'll send a reset link if an account exists.
              </p>
              <form onSubmit={handleForgotPasswordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label htmlFor="forgot-email" style={{ display: 'block', fontSize: '11px', fontFamily: "var(--mono)", color: 'var(--muted)', marginBottom: '6px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Firm Email</label>
                  <input id="forgot-email" type="email" required placeholder="name@firm.com" autoComplete="email" value={forgotPasswordEmail} onChange={e => setForgotPasswordEmail(e.target.value)} className="ld-input" />
                </div>
                <button type="submit" disabled={forgotPasswordLoading} className="button button-primary" style={{ justifyContent: 'center', borderRadius: '6px', opacity: forgotPasswordLoading ? 0.6 : 1, width: '100%' }}>
                  {forgotPasswordLoading ? 'Sending…' : 'Send Reset Link'}
                </button>
              </form>
              <div style={{ textAlign: 'center' }}>
                <button type="button" onClick={() => { setShowForgotPasswordModal(false); setShowAuthModal(true); }}
                  style={{ fontSize: '12px', color: 'var(--muted)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: "'Inter',sans-serif", outline: 'none' }}>
                  ← Back to Sign In
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════
            WORKSPACE SELECTION OVERLAY
        ═══════════════════════════════════════════════════ */}
        {showWorkspaceOverlay && (
          <div
            aria-hidden="false"
            onClick={closeWorkspaceOverlay}
            className="ws-overlay-backdrop"
          >
            <div
              ref={overlayPanelRef}
              role="dialog" aria-modal="true" aria-labelledby="ws-overlay-heading"
              onClick={e => e.stopPropagation()}
              className="ws-overlay-panel"
            >
              {/* Panel header */}
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', padding: '28px 32px 20px', borderBottom: `1px dashed var(--rule)` }}>
                <div>
                  <p style={{ fontSize: '10px', fontFamily: "var(--mono)", letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--muted)', margin: '0 0 10px 0' }}>
                    02 · Enter Workspace
                  </p>
                  <h2 id="ws-overlay-heading" style={{ fontFamily: "var(--sans)", fontWeight: 600, fontSize: 'clamp(28px,3vw,38px)', lineHeight: 1.08, letterSpacing: '-0.033em', color: 'var(--ink)', margin: '0 0 8px 0' }}>
                    Choose your role.
                  </h2>
                  <p style={{ fontSize: '15px', color: 'var(--muted)', fontFamily: "'Inter',sans-serif", margin: 0, lineHeight: 1.5 }}>
                    Select the workspace aligned to your responsibilities.
                  </p>
                </div>
                <button
                  type="button" onClick={closeWorkspaceOverlay} aria-label="Close workspace selection"
                  style={{ flexShrink: 0, marginLeft: '16px', width: '32px', height: '32px', borderRadius: '4px', border: `1px solid var(--rule)`, backgroundColor: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--muted)', outline: 'none' }}
                >
                  <X style={{ width: '14px', height: '14px' }} />
                </button>
              </div>

              {/* Role rows */}
              <div>
                {/* Partner */}
                <div
                  role="button" tabIndex={0}
                  className="role-card partner"
                  onClick={() => { closeWorkspaceOverlay(); setTimeout(() => openAuthModal('boss'), 20); }}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); closeWorkspaceOverlay(); setTimeout(() => openAuthModal('boss'), 20); } }}
                  onMouseEnter={() => setOverlayHoveredRow('boss')}
                  onMouseLeave={() => setOverlayHoveredRow(null)}
                  aria-label="Enter Partner Workspace"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '24px', padding: '24px 32px', backgroundColor: overlayHoveredRow === 'boss' ? 'var(--paper-deep)' : 'transparent', borderBottom: `1px dashed var(--rule)`, cursor: 'pointer', transition: 'background-color 0.12s ease', outline: 'none' }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: '10px', fontFamily: "var(--mono)", letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--muted)', margin: '0 0 6px 0' }}>Partner Workspace</p>
                    <p style={{ fontSize: '15px', lineHeight: 1.5, color: 'var(--muted)', margin: 0, fontFamily: "'Inter',sans-serif" }}>Oversee templates, approvals, firm operations, analytics, and team workflows.</p>
                  </div>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '13px', fontFamily: "'Inter',sans-serif", fontWeight: 500, color: 'var(--ink)', padding: '7px 14px', borderRadius: '9999px', border: `1px solid var(--rule)`, transition: 'all 0.12s ease', whiteSpace: 'nowrap', flexShrink: 0 }}>
                    Continue as Partner <ArrowRight style={{ width: '12px', height: '12px', transform: overlayHoveredRow === 'boss' ? 'translateX(3px)' : 'translateX(0)', transition: 'transform 0.12s ease' }} />
                  </span>
                </div>

                {/* Lawyer */}
                <div
                  role="button" tabIndex={0}
                  className="role-card lawyer"
                  onClick={() => { closeWorkspaceOverlay(); setTimeout(() => openAuthModal('employee'), 20); }}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); closeWorkspaceOverlay(); setTimeout(() => openAuthModal('employee'), 20); } }}
                  onMouseEnter={() => setOverlayHoveredRow('employee')}
                  onMouseLeave={() => setOverlayHoveredRow(null)}
                  aria-label="Enter Lawyer Workbench"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '24px', padding: '24px 32px', backgroundColor: overlayHoveredRow === 'employee' ? 'var(--paper-deep)' : 'transparent', cursor: 'pointer', transition: 'background-color 0.12s ease', outline: 'none' }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: '10px', fontFamily: "var(--mono)", letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--muted)', margin: '0 0 6px 0' }}>Lawyer Workspace</p>
                    <p style={{ fontSize: '15px', lineHeight: 1.5, color: 'var(--muted)', margin: 0, fontFamily: "'Inter',sans-serif" }}>Manage assigned matters, draft documents, and submit work for review.</p>
                  </div>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '13px', fontFamily: "'Inter',sans-serif", fontWeight: 500, color: 'var(--ink)', padding: '7px 14px', borderRadius: '9999px', border: `1px solid var(--rule)`, transition: 'all 0.12s ease', whiteSpace: 'nowrap', flexShrink: 0 }}>
                    Continue as Lawyer <ArrowRight style={{ width: '12px', height: '12px', transform: overlayHoveredRow === 'employee' ? 'translateX(3px)' : 'translateX(0)', transition: 'transform 0.12s ease' }} />
                  </span>
                </div>
              </div>

              {/* Trust note */}
              <div style={{ padding: '16px 32px', borderTop: `1px dashed var(--rule)` }}>
                <p style={{ fontSize: '11px', fontFamily: "var(--mono)", color: 'var(--muted)', letterSpacing: '0.05em', margin: 0 }}>
                  Role-based access · Version history · Controlled workflows
                </p>
              </div>
            </div>
          </div>
        )}

      </div>
    </>
  );
};
