import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { Scale, Lock, ArrowRight, X } from 'lucide-react';
import { UserRole } from '../../types';

/* ─────────────────────────────────────────────────────────────────────────────
   Global styles injected once — matching the user's exact specification
   ───────────────────────────────────────────────────────────────────────────── */
const GLOBAL_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;0,9..144,600;0,9..144,700;1,9..144,500&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap');

  .ld-body{
    --ink: var(--color-ink-black);
    --ink-950: var(--color-soot);
    --ink-800: var(--color-paper-mist);
    --paper: var(--color-stone-canvas);
    --paper-dim: var(--color-paper-mist);
    --card: var(--color-pure-white);
    --seal: var(--color-cyan-signal);
    --seal-dark: var(--color-cyan-edge);
    --seal-tint: var(--color-sky-wash);
    --gold: var(--color-tangerine);
    --gold-tint: #fffbeb;
    --slate: var(--color-warm-gray);
    --slate-light: var(--color-ash-gray);
    --line: var(--color-stone-border);
    --line-dark: var(--color-stone-muted);
    --radius-s: var(--radius-inputs);
    --radius-m: var(--radius-cards);
    --radius-l: var(--radius-largecards);
    --maxw: 1180px;
    --shadow-card: var(--shadow-sm);
    margin:0;
    background:var(--paper);
    color:var(--ink);
    font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif;
    font-size:16px;
    line-height:1.55;
    -webkit-font-smoothing:antialiased;
    overflow-x:hidden;
    min-height:100vh;
  }

  .ld-body ::selection{background:var(--gold-bright, var(--gold));color:#fff;}

  .ld-body h1, .ld-body h2, .ld-body h3, .ld-body h4 {
    font-family:'Fraunces',serif;
    font-weight:600;
    letter-spacing:-0.01em;
    margin:0;
    color:var(--ink);
  }

  .ld-wrap{max-width:var(--maxw);margin:0 auto;padding:0 32px;}
  @media (max-width:640px){.ld-wrap{padding:0 20px;}}

  .ld-eyebrow{
    display:inline-flex;
    align-items:center;
    gap:10px;
    font-family:'IBM Plex Mono',monospace;
    font-size:12px;
    letter-spacing:0.14em;
    text-transform:uppercase;
    color:var(--seal);
    font-weight:500;
  }
  .ld-eyebrow::before{
    content:"";
    width:16px; height:1px;
    background:var(--seal);
    display:inline-block;
    flex-shrink:0;
  }

  /* ---------- Buttons ---------- */
  .ld-btn {
    display:inline-flex;
    align-items:center;
    justify-content:center;
    gap:8px;
    padding:13px 26px;
    border-radius:var(--radius-s);
    font-family:'Inter',sans-serif;
    font-size:14.5px;
    font-weight:600;
    cursor:pointer;
    border:1px solid transparent;
    transition:transform .18s ease, background .18s ease, border-color .18s ease, color .18s ease;
    text-decoration:none;
    outline:none;
  }
  .ld-btn:active{transform:translateY(1px);}
  .ld-btn-primary{
    background:var(--seal);
    color:#fff;
  }
  .ld-btn-primary:hover{background:var(--seal-dark);}
  .ld-btn-ghost{
    background:transparent;
    color:var(--ink);
    border-color:var(--line);
  }
  .ld-btn-ghost:hover{border-color:var(--ink);}
  .ld-btn-on-dark{
    background:transparent;
    color:var(--paper);
    border-color:rgba(247,245,239,0.35);
  }
  .ld-btn-on-dark:hover{border-color:var(--paper);}

  /* ---------- Nav ---------- */
  header.ld-site{
    position:sticky;
    top:0;
    z-index:100;
    background:rgba(247,245,239,0.88);
    backdrop-filter:blur(10px);
    border-bottom:1px solid var(--line);
  }
  .dark.ld-body header.ld-site {
    background:rgba(18,19,28,0.88);
  }
  .ld-nav{
    display:flex;
    align-items:center;
    justify-content:space-between;
    height:72px;
  }
  .ld-wordmark{
    font-family:'Fraunces',serif;
    font-weight:600;
    font-size:22px;
    letter-spacing:-0.01em;
    display:flex;
    align-items:baseline;
    gap:2px;
  }
  .ld-wordmark .ld-dot{color:var(--seal);}
  .ld-nav-links{
    display:flex;
    align-items:center;
    gap:36px;
    font-size:14.5px;
    font-weight:500;
    color:var(--slate);
  }
  .ld-nav-links a{transition:color .15s ease; cursor:pointer;}
  .ld-nav-links a:hover{color:var(--ink);}
  .ld-nav-links .ld-btn{display:none;}
  .ld-nav-right{display:flex;align-items:center;gap:18px;}
  .ld-nav-toggle{display:none;background:none;border:none;cursor:pointer;padding:6px;}
  .ld-nav-toggle span{display:block;width:22px;height:2px;background:var(--ink);margin:5px 0;transition:.2s;}

  @media (max-width:860px){
    .ld-nav-links{
      position:absolute;
      top:72px;left:0;right:0;
      background:var(--paper);
      border-bottom:1px solid var(--line);
      flex-direction:column;
      align-items:flex-start;
      padding:20px 20px 28px;
      gap:18px;
      display:none;
    }
    .ld-nav-links.open{display:flex;}
    .ld-nav-links .ld-btn{display:inline-flex;width:100%;margin-top:12px;}
    .ld-nav-toggle{display:block;}
    .ld-nav-right .ld-btn-ghost{display:none;}
  }

  /* ---------- Hero ---------- */
  .ld-hero{
    padding:88px 0 96px;
    position:relative;
    overflow:hidden;
  }
  .ld-hero-grid{
    display:grid;
    grid-template-columns:1.05fr 0.85fr;
    gap:64px;
    align-items:center;
  }
  @media (max-width:960px){
    .ld-hero-grid{grid-template-columns:1fr;gap:56px;}
  }
  .ld-hero h1{
    font-size:clamp(38px,5.4vw,64px);
    line-height:1.04;
    margin:20px 0 24px;
  }
  .ld-hero h1 .stage{
    display:inline;
  }
  .ld-hero h1 .stage.s1{color:var(--ink);}
  .ld-hero h1 .stage.s2{color:var(--slate-light);}
  .ld-hero h1 .stage.s3{color:var(--gold);}
  .ld-hero h1 .stage.s4{color:var(--seal);}
  .ld-hero .lede{
    font-size:18px;
    color:var(--slate);
    max-width:520px;
    margin-bottom:36px;
  }
  .ld-hero .cta-row{display:flex;gap:14px;flex-wrap:wrap;margin-bottom:40px;}
  .ld-hero .meta-line{
    display:flex;
    gap:28px;
    flex-wrap:wrap;
    font-family:'IBM Plex Mono',monospace;
    font-size:12.5px;
    color:var(--slate-light);
  }
  .ld-hero .meta-line b{color:var(--slate);font-weight:500;}

  /* hero doc card */
  .doc-card{
    background:var(--card);
    border:1px solid var(--line);
    border-radius:var(--radius-m);
    box-shadow:var(--shadow-card);
    overflow:hidden;
    position:relative;
    transform:rotate(1.2deg);
  }
  .doc-card::after{
    content:"";
    position:absolute;
    inset:0;
    border-radius:var(--radius-m);
    box-shadow:inset 0 0 0 1px rgba(20,33,61,0.03);
  }
  .doc-card-head{
    display:flex;
    justify-content:space-between;
    align-items:flex-start;
    padding:22px 24px 18px;
    border-bottom:1px solid var(--line);
  }
  .doc-card-head .title{
    font-family:'Fraunces',serif;
    font-size:17px;
    font-weight:600;
    margin-bottom:6px;
  }
  .doc-card-head .sub{
    font-family:'IBM Plex Mono',monospace;
    font-size:11px;
    color:var(--slate-light);
    letter-spacing:0.03em;
  }
  .pill{
    font-family:'IBM Plex Mono',monospace;
    font-size:10.5px;
    letter-spacing:0.06em;
    text-transform:uppercase;
    padding:5px 10px;
    border-radius:20px;
    font-weight:500;
    white-space:nowrap;
    transition: all 0.3s ease;
  }
  .pill-review{background:var(--gold-tint);color:var(--gold);}
  .pill-sealed{background:var(--seal-tint);color:var(--color-vivid-green);background-color:var(--color-soft-mint);}
  .doc-card-body{padding:22px 24px;}
  .skel-line{height:9px;border-radius:2px;background:var(--paper-dim);margin-bottom:10px;}
  .skel-line.w1{width:92%;}
  .skel-line.w2{width:78%;}
  .skel-line.w3{width:85%;}
  .skel-line.w4{width:60%;}
  .doc-card-foot{
    display:flex;
    justify-content:space-between;
    align-items:center;
    padding:16px 24px;
    border-top:1px solid var(--line);
    background:var(--paper-dim);
  }
  .version-tag{
    font-family:'IBM Plex Mono',monospace;
    font-size:11.5px;
    color:var(--slate);
  }
  .avatars{display:flex;}
  .avatars span{
    width:24px;height:24px;border-radius:50%;
    background:var(--ink-800);
    border:2px solid var(--card);
    margin-left:-6px;
  }
  .avatars span:first-child{margin-left:0;}
  .avatars span:nth-child(2){background:var(--seal);}

  .seal-float{
    position:absolute;
    right:-18px;
    bottom:-26px;
    width:118px;
    height:118px;
    opacity:0;
    transform:scale(0.7) rotate(-18deg);
    transition:opacity .5s ease, transform .6s cubic-bezier(.2,1.4,.4,1);
    pointer-events: none;
  }
  .seal-float.in{opacity:1;transform:scale(1) rotate(-9deg);}

  /* ---------- Sections generic ---------- */
  .ld-section{padding:104px 0;}
  @media (max-width:640px){.ld-section{padding:72px 0;}}
  .section-head{max-width:680px;margin-bottom:56px;}
  .section-head h2{
    font-size:clamp(28px,3.4vw,40px);
    line-height:1.12;
    margin-top:14px;
  }
  .section-head .desc{
    color:var(--slate);
    font-size:16.5px;
    margin-top:16px;
    max-width:560px;
  }
  .reveal{opacity:0;transform:translateY(18px);transition:opacity .6s ease, transform .6s ease;}
  .reveal.in{opacity:1;transform:translateY(0);}

  /* ---------- Problem / Exhibits ---------- */
  .problem{background:var(--ink);color:var(--paper);}
  .problem .eyebrow{color:var(--gold);}
  .problem .eyebrow::before{background:var(--gold);}
  .problem .section-head h2{color:var(--paper);}
  .problem .section-head .desc{color:#B7C0D4;}
  .exhibits{
    display:grid;
    grid-template-columns:repeat(3,1fr);
    gap:1px;
    background:var(--line-dark);
    border:1px solid var(--line-dark);
    border-radius:var(--radius-m);
    overflow:hidden;
  }
  @media (max-width:860px){.exhibits{grid-template-columns:repeat(2,1fr);}}
  @media (max-width:560px){.exhibits{grid-template-columns:1fr;}}
  .exhibit{
    background:var(--ink-950);
    padding:30px 26px;
  }
  .exhibit .tag{
    font-family:'IBM Plex Mono',monospace;
    font-size:11.5px;
    color:var(--gold);
    letter-spacing:0.08em;
    margin-bottom:14px;
    display:block;
  }
  .exhibit h4{
    color:var(--paper);
    font-size:18px;
    font-weight:600;
    margin-bottom:10px;
  }
  .exhibit p{
    color:#9AA5BC;
    font-size:14.5px;
    line-height:1.55;
  }

  /* ---------- Workflow ---------- */
  .workflow-track{
    position:relative;
    margin-top:16px;
  }
  .stages{
    display:grid;
    grid-template-columns:repeat(6,1fr);
    gap:0;
    position:relative;
  }
  @media (max-width:960px){
    .stages{grid-template-columns:1fr;gap:0;}
  }
  .stage-col{
    position:relative;
    padding:0 16px 0 0;
  }
  .stage-col:not(:last-child) .stage-line{
    position:absolute;
    top:19px;
    left:calc(50% + 19px);
    right:calc(-50% + 19px);
    height:1px;
    background:var(--line);
  }
  @media (max-width:960px){
    .stage-col{padding:0 0 30px 44px;border-left:1px solid var(--line);margin-left:19px;}
    .stage-col:last-child{border-left:1px solid transparent;}
    .stage-col:not(:last-child) .stage-line{display:none;}
  }
  .stage-num{
    width:38px;height:38px;
    border-radius:50%;
    border:1px solid var(--ink);
    display:flex;align-items:center;justify-content:center;
    font-family:'IBM Plex Mono',monospace;
    font-size:13px;
    background:var(--paper);
    position:relative;
    z-index:2;
    margin-bottom:16px;
  }
  @media (max-width:960px){
    .stage-num{position:absolute;left:-19px;top:-1px;margin-bottom:0;}
  }
  .stage-col.sealed .stage-num{background:var(--seal);border-color:var(--seal);color:#fff;}
  .stage-col h4{font-size:15.5px;margin-bottom:6px;}
  .stage-col p{font-size:13.5px;color:var(--slate);}
  .revision-note{
    margin-top:34px;
    display:flex;
    align-items:center;
    gap:10px;
    font-family:'IBM Plex Mono',monospace;
    font-size:12.5px;
    color:var(--slate-light);
    border-top:1px dashed var(--line);
    padding-top:20px;
  }
  .revision-note b{color:var(--seal);font-weight:500;}

  /* ---------- Roles ---------- */
  .roles-grid{
    display:grid;
    grid-template-columns:1fr 1fr;
    gap:24px;
  }
  @media (max-width:760px){.roles-grid{grid-template-columns:1fr;}}
  .role-card{
    background:var(--card);
    border:1px solid var(--line);
    border-radius:var(--radius-m);
    padding:34px 32px;
    cursor:pointer;
    transition: transform 0.2s ease, box-shadow 0.2s ease;
  }
  .role-card:hover {
    transform: translateY(-2px);
    box-shadow: var(--shadow-card);
  }
  .role-card.partner{border-top:3px solid var(--seal);}
  .role-card.lawyer{border-top:3px solid var(--gold);}
  .role-card .role-kicker{
    font-family:'IBM Plex Mono',monospace;
    font-size:11.5px;
    letter-spacing:0.08em;
    text-transform:uppercase;
    color:var(--slate-light);
    margin-bottom:8px;
    display:block;
  }
  .role-card h3{font-size:22px;margin-bottom:4px;}
  .role-card .role-sub{color:var(--slate);font-size:14px;margin-bottom:24px;}
  .perm-list{list-style:none;margin:0;padding:0;}
  .perm-list li{
    display:flex;
    align-items:flex-start;
    gap:12px;
    padding:11px 0;
    border-top:1px solid var(--line);
    font-size:14.5px;
  }
  .perm-list li:first-child{border-top:none;}
  .perm-list .mark{
    width:18px;height:18px;
    flex:none;
    margin-top:1px;
    border-radius:4px;
    display:flex;align-items:center;justify-content:center;
  }
  .mark.yes{background:var(--seal-tint);color:var(--seal-dark);}
  .role-card.lawyer .mark.yes{background:var(--gold-tint);color:#7A5F26;}
  .mark.no{background:var(--paper-dim);color:var(--slate-light);}
  .mark svg{width:11px;height:11px;}

  /* ---------- Features ---------- */
  .feat-grid{
    display:grid;
    grid-template-columns:repeat(3,1fr);
    gap:1px;
    background:var(--line);
    border:1px solid var(--line);
    border-radius:var(--radius-m);
    overflow:hidden;
  }
  @media (max-width:860px){.feat-grid{grid-template-columns:repeat(2,1fr);}}
  @media (max-width:560px){.feat-grid{grid-template-columns:1fr;}}
  .feat-card{
    background:var(--card);
    padding:32px 28px;
    transition: transform 0.2s ease;
  }
  .feat-card:hover {
    transform: translateY(-2px);
  }
  .feat-card .icon{
    width:38px;height:38px;
    border-radius:9px;
    background:var(--paper-dim);
    display:flex;align-items:center;justify-content:center;
    margin-bottom:20px;
    color:var(--ink);
  }
  .feat-card h4{font-size:17px;margin-bottom:10px;}
  .feat-card p{font-size:14.5px;color:var(--slate);line-height:1.6;}

  /* ---------- Trust ---------- */
  .trust{background:var(--paper-dim);}
  .trust-grid{
    display:grid;
    grid-template-columns:1fr 1fr;
    gap:44px;
  }
  @media (max-width:860px){.trust-grid{grid-template-columns:1fr;}}
  .trust-list{list-style:none;margin:0;padding:0;}
  .trust-list li{
    display:flex;
    gap:16px;
    padding:22px 0;
    border-top:1px solid var(--line);
  }
  .trust-list li:first-child{border-top:none;}
  .trust-list .num{
    font-family:'IBM Plex Mono',monospace;
    font-size:12px;
    color:var(--seal);
    padding-top:2px;
    flex:none;
    width:26px;
  }
  .trust-list h4{font-size:15.5px;margin-bottom:6px;}
  .trust-list p{font-size:14px;color:var(--slate);}

  /* ledger */
  .ledger{
    background:var(--card);
    border:1px solid var(--line);
    border-radius:var(--radius-m);
    padding:8px 0;
  }
  .ledger-row{
    display:grid;
    grid-template-columns:1fr 1fr;
    gap:20px;
    padding:18px 28px;
    border-top:1px solid var(--line);
    font-size:14px;
  }
  .ledger-row:first-child{border-top:none;}
  @media (max-width:640px){.ledger-row{grid-template-columns:1fr;gap:6px;}}
  .ledger-row .goal{color:var(--ink);font-weight:500;}
  .ledger-row .outcome{
    font-family:'IBM Plex Mono',monospace;
    font-size:12.5px;
    color:var(--slate);
  }

  /* ---------- CTA / seal moment ---------- */
  .cta-seal{
    background:var(--ink-950);
    color:var(--paper);
    text-align:center;
    position:relative;
    overflow:hidden;
  }
  .cta-seal .ld-wrap{position:relative;z-index:2;}
  .big-seal{
    width:168px;height:168px;
    margin:0 auto 36px;
    opacity:0;
    transform:scale(0.6) rotate(-20deg);
    transition:opacity .7s ease, transform .8s cubic-bezier(.2,1.5,.3,1);
  }
  .big-seal.in{opacity:1;transform:scale(1) rotate(-6deg);}
  .cta-seal h2{
    color:var(--paper);
    font-size:clamp(30px,4vw,46px);
    max-width:680px;
    margin:0 auto 18px;
    line-height:1.14;
  }
  .cta-seal .desc{
    color:#AEB7CB;
    max-width:520px;
    margin:0 auto 40px;
    font-size:16.5px;
  }
  .cta-seal .cta-row{justify-content:center; display:flex; gap:14px;}

  /* ---------- Footer ---------- */
  footer.ld-site{
    background:var(--ink-950);
    color:#8A93A8;
    border-top:1px solid var(--line-dark);
    padding:56px 0 40px;
  }
  .footer-top{
    display:flex;
    justify-content:space-between;
    align-items:flex-start;
    flex-wrap:wrap;
    gap:32px;
    padding-bottom:36px;
    border-bottom:1px solid var(--line-dark);
    margin-bottom:28px;
  }
  .footer-top .ld-wordmark{color:var(--paper);}
  .footer-top .ld-wordmark .ld-dot{color:var(--gold);}
  .footer-tagline{font-size:13.5px;color:#8A93A8;margin-top:8px;max-width:280px;}
  .footer-links{display:flex;gap:48px;flex-wrap:wrap;}
  .footer-col h5{
    font-family:'IBM Plex Mono',monospace;
    font-size:11px;
    letter-spacing:0.08em;
    text-transform:uppercase;
    color:#5E6880;
    margin-bottom:14px;
    font-weight:500;
  }
  .footer-col ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px;font-size:13.5px;}
  .footer-col a:hover{color:var(--paper);cursor:pointer;}
  .footer-bottom{
    display:flex;
    justify-content:space-between;
    flex-wrap:wrap;
    gap:12px;
    font-family:'IBM Plex Mono',monospace;
    font-size:11.5px;
    color:#5E6880;
  }

  /* ---------- Workspace overlay ---------- */
  .ws-overlay-backdrop {
    position: fixed;
    inset: 0;
    z-index: 150;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    background-color: var(--ink-950);
    background-color: rgba(11,18,32,0.65);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    animation: lex-backdrop-in 200ms ease both;
  }
  .ws-overlay-panel {
    width: 100%;
    max-width: 860px;
    background-color: var(--card);
    border: 1px dashed var(--line);
    border-radius: 10px;
    overflow: hidden;
    animation: lex-panel-in 400ms cubic-bezier(0.22,1,0.36,1) both;
    box-shadow: 0 24px 64px rgba(20,33,61,0.22);
  }

  /* ---------- Auth Modal ---------- */
  .auth-modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 200;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    background-color: rgba(11,18,32,0.7);
    backdrop-filter: blur(3px);
    -webkit-backdrop-filter: blur(3px);
  }
  .auth-modal-panel {
    width: 100%;
    max-width: 420px;
    border-radius: 10px;
    padding: 28px;
    background-color: var(--card);
    border: 1px solid var(--line);
    box-shadow: 0 24px 64px rgba(20,33,61,0.22);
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
  const [showForgotPasswordModal, setShowForgotPasswordModal] = useState(false);
  const [forgotPasswordEmail, setForgotPasswordEmail]         = useState('');
  const [forgotPasswordLoading, setForgotPasswordLoading]     = useState(false);
  const [showWorkspaceOverlay, setShowWorkspaceOverlay]       = useState(false);
  const [overlayHoveredRow, setOverlayHoveredRow]             = useState<UserRole | null>(null);
  
  const [mobileMenuOpen, setMobileMenuOpen]                   = useState(false);
  const [pillStatus, setPillStatus]                           = useState<'Under Review' | 'Approved & Sealed'>('Under Review');
  const [bigSealIn, setBigSealIn]                             = useState(false);

  /* ── Refs ── */
  const enterWorkspaceBtnRef  = useRef<HTMLAnchorElement>(null);
  const overlayPanelRef       = useRef<HTMLDivElement>(null);
  const bigSealRef            = useRef<HTMLDivElement>(null);

  /* ── Handlers ── */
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
    setMobileMenuOpen(false);
  };

  /* ── Animated status cycle inside hero card ── */
  useEffect(() => {
    const timer = setTimeout(() => {
      setPillStatus('Approved & Sealed');
    }, 2200);
    return () => clearTimeout(timer);
  }, []);

  /* ── Body scroll lock ── */
  useEffect(() => {
    document.body.style.overflow = showWorkspaceOverlay ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [showWorkspaceOverlay]);

  /* ── Escape key / focus trap ── */
  useEffect(() => {
    if (!showWorkspaceOverlay) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { closeWorkspaceOverlay(); return; }
      if (e.key === 'Tab' && overlayPanelRef.current) {
        const focusable = overlayPanelRef.current.querySelectorAll<HTMLElement>(
          'button,[role="button"],input,select,textarea,[tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length > 0) {
          const first = focusable[0];
          const last  = focusable[focusable.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showWorkspaceOverlay, closeWorkspaceOverlay]);

  /* ── Auto-focus first overlay button ── */
  useEffect(() => {
    if (showWorkspaceOverlay) {
      setTimeout(() => {
        overlayPanelRef.current?.querySelector<HTMLElement>('button,[role="button"]')?.focus();
      }, 60);
    }
  }, [showWorkspaceOverlay]);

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
    
    // Observer for big seal
    const sealObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          setBigSealIn(true);
          sealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.3 });
    if (bigSealRef.current) {
      sealObserver.observe(bigSealRef.current);
    }

    return () => {
      io.disconnect();
      sealObserver.disconnect();
    };
  }, []);

  /* ── Colours ── */
  const bone      = isDark ? '#27241d' : '#ffffff';
  const inkColor  = isDark ? '#f5f0eb' : '#0c0a09';
  const secondary = isDark ? '#a8a29e' : '#78716c';
  const mutedCol  = isDark ? '#78716c' : '#a8a29e';
  const borderCol = isDark ? '#3d3631' : '#e8e6e5';
  const rule      = isDark ? '#504945' : '#d6d3d1';

  return (
    <>
      <style>{GLOBAL_CSS}</style>

      <div className={`ld-body ${isDark ? 'dark' : ''}`}>

        {/* ═══════════════════════════════════════════════════
            NAVIGATION
        ═══════════════════════════════════════════════════ */}
        <header className="ld-site">
          <div className="ld-wrap ld-nav">
            <a href="#top" className="ld-wordmark" onClick={scrollToSection('top')}>
              LexDraft<span className="ld-dot">.</span>
            </a>
            <nav className={`ld-nav-links ${mobileMenuOpen ? 'open' : ''}`} id="navLinks">
              <a href="#workflow" onClick={scrollToSection('workflow')}>Workflow</a>
              <a href="#roles" onClick={scrollToSection('roles')}>Roles</a>
              <a href="#features" onClick={scrollToSection('features')}>Platform</a>
              <a href="#trust" onClick={scrollToSection('trust')}>Security</a>
              <a className="ld-btn ld-btn-primary" href="#cta" onClick={openWorkspaceOverlay} style={{ marginTop: '6px' }}>
                Enter Workspace →
              </a>
            </nav>
            <div className="ld-nav-right">
              <button 
                onClick={toggleTheme} 
                style={{ background: 'none', border: 'none', color: 'var(--slate)', cursor: 'pointer', fontFamily: 'inherit', fontSize: '14px', fontWeight: 500 }}
              >
                {isDark ? 'Light theme' : 'Dark theme'}
              </button>
              <a href="#cta" className="ld-btn ld-btn-primary" onClick={openWorkspaceOverlay}>Enter Workspace</a>
              <button 
                className="ld-nav-toggle" 
                id="navToggle" 
                aria-label="Toggle menu"
                onClick={() => setMobileMenuOpen(prev => !prev)}
              >
                <span></span><span></span><span></span>
              </button>
            </div>
          </div>
        </header>

        <main id="top">

          {/* ═══════════════════════════════════════════════════
              HERO
          ═══════════════════════════════════════════════════ */}
          <section className="ld-hero">
            <div className="ld-wrap ld-hero-grid">
              <div>
                <span className="ld-eyebrow">Legal Document Automation &amp; Workflow Management</span>
                <h1>
                  <span className="stage s1">Draft.</span>{' '}
                  <span className="stage s2">Review.</span>{' '}
                  <span className="stage s3">Seal.</span>{' '}
                  <span className="stage s4">Deliver.</span>
                </h1>
                <p className="lede">
                  LexDraft turns your firm's master templates into a controlled production line. Associates generate documents from tracked variables, partners review and sign off, and nothing reaches a client until it's sealed.
                </p>
                <div className="cta-row">
                  <a href="#cta" className="ld-btn ld-btn-primary" onClick={openWorkspaceOverlay} ref={enterWorkspaceBtnRef}>
                    Enter Workspace →
                  </a>
                  <a href="#workflow" className="ld-btn ld-btn-ghost" onClick={scrollToSection('workflow')}>
                    See the Workflow
                  </a>
                </div>
                <div className="meta-line">
                  <span><b>Plan tier</b> — Enterprise</span>
                  <span><b>Roles</b> — Partner &amp; Associate</span>
                  <span><b>Export</b> — Client-ready PDF</span>
                </div>
              </div>
              <div style={{ position: 'relative' }}>
                <div className="doc-card reveal in" id="heroCard">
                  <div className="doc-card-head">
                    <div>
                      <div className="title">Commercial Lease — Aarav Mehta</div>
                      <div className="sub">MATTER · AM-2026-0142</div>
                    </div>
                    <span className={`pill ${pillStatus === 'Under Review' ? 'pill-review' : 'pill-sealed'}`} id="pillStatus">
                      {pillStatus}
                    </span>
                  </div>
                  <div className="doc-card-body">
                    <div className="skel-line w1"></div>
                    <div className="skel-line w2"></div>
                    <div className="skel-line w3"></div>
                    <div className="skel-line w4"></div>
                  </div>
                  <div className="doc-card-foot">
                    <span className="version-tag">v3 · templateVersion 2.1</span>
                    <div className="avatars"><span></span><span></span></div>
                  </div>
                </div>
                <div className={`seal-float ${pillStatus === 'Approved & Sealed' ? 'in' : ''}`} id="heroSeal">
                  <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
                    <defs>
                      <path id="sealArcHero" d="M 12,60 A 48,48 0 1,1 108,60 A 48,48 0 1,1 12,60" />
                    </defs>
                    <circle cx="60" cy="60" r="56" fill="none" stroke="var(--seal)" strokeWidth="1.4" opacity="0.9"/>
                    <circle cx="60" cy="60" r="46" fill="none" stroke="var(--seal)" strokeWidth="1" opacity="0.55"/>
                    <text fontFamily="IBM Plex Mono, monospace" fontSize="8.6" letterSpacing="2.4" fill="var(--seal)">
                      <textPath href="#sealArcHero" startOffset="2">SEALED · SEALED · SEALED</textPath>
                    </text>
                    <text x="60" y="56" textAnchor="middle" fontFamily="Fraunces, serif" fontWeight="600" fontSize="17" fill="var(--seal)">LD</text>
                    <text x="60" y="72" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6.5" letterSpacing="1.5" fill="var(--seal)">APPROVED</text>
                  </svg>
                </div>
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════
              PROBLEM
          ═══════════════════════════════════════════════════ */}
          <section className="ld-section problem">
            <div className="ld-wrap">
              <div className="section-head reveal">
                <span className="ld-eyebrow">The Problem</span>
                <h2>Most firms draft the same five ways — all of them fragile</h2>
                <p className="desc">Lease agreements, NDAs, employment contracts: high-volume, repetitive, and still handled by hand. Every one of these gaps is a place work goes missing.</p>
              </div>
              <div className="exhibits reveal">
                <div className="exhibit">
                  <span className="tag">EXHIBIT A</span>
                  <h4>Slow</h4>
                  <p>Lawyers retype or copy-paste from old files instead of generating from a controlled template.</p>
                </div>
                <div className="exhibit">
                  <span className="tag">EXHIBIT B</span>
                  <h4>Error-prone</h4>
                  <p>Variables — rent amounts, dates, party names — get missed or mistyped with no check before they go out.</p>
                </div>
                <div className="exhibit">
                  <span className="tag">EXHIBIT C</span>
                  <h4>Untracked</h4>
                  <p>No reliable version history, and no record of who changed what, or when.</p>
                </div>
                <div className="exhibit">
                  <span className="tag">EXHIBIT D</span>
                  <h4>Unsupervised</h4>
                  <p>Associates can send drafts to clients without a partner ever reviewing them.</p>
                </div>
                <div className="exhibit">
                  <span className="tag">EXHIBIT E</span>
                  <h4>Siloed</h4>
                  <p>Tasks, templates, and documents live in separate places with nothing tying them together.</p>
                </div>
                <div className="exhibit">
                  <span className="tag">EXHIBIT F</span>
                  <h4>Stale</h4>
                  <p>A master template moves on; documents already drafted from an older version quietly fall out of sync.</p>
                </div>
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════
              WORKFLOW
          ═══════════════════════════════════════════════════ */}
          <section className="ld-section" id="workflow">
            <div className="ld-wrap">
              <div className="section-head reveal">
                <span className="ld-eyebrow">The Workflow</span>
                <h2>One pipeline, from assignment to a sealed, client-ready PDF</h2>
                <p className="desc">Every document moves through the same six stages, whether you're looking at one associate's board or the whole firm's.</p>
              </div>
              <div className="workflow-track reveal">
                <div className="stages">
                  <div className="stage-col">
                    <div className="stage-line"></div>
                    <div className="stage-num">1</div>
                    <h4>Assigned</h4>
                    <p>Partner sets template, client, priority, and due date. Lawyer is notified.</p>
                  </div>
                  <div className="stage-col">
                    <div className="stage-line"></div>
                    <div className="stage-num">2</div>
                    <h4>In Progress</h4>
                    <p>Lawyer reviews the brief and starts drafting.</p>
                  </div>
                  <div className="stage-col">
                    <div className="stage-line"></div>
                    <div className="stage-num">3</div>
                    <h4>Draft Ready</h4>
                    <p>Document is generated from the template and saved as v1 in the vault.</p>
                  </div>
                  <div className="stage-col">
                    <div className="stage-line"></div>
                    <div className="stage-num">4</div>
                    <h4>Under Review</h4>
                    <p>Submitted to the partner, who reads it and comments inline.</p>
                  </div>
                  <div className="stage-col sealed">
                    <div className="stage-line"></div>
                    <div className="stage-num">5</div>
                    <h4>Approved &amp; Sealed</h4>
                    <p>Content locks. A client-ready PDF is generated automatically.</p>
                  </div>
                  <div className="stage-col">
                    <div className="stage-num">6</div>
                    <h4>Completed</h4>
                    <p>Partner marks the document delivered to the client.</p>
                  </div>
                </div>
                <div className="revision-note">
                  <span>↩</span>
                  <span><b>If a partner requests revisions</b> — the document returns to In Progress, the review cycle is appended (never overwritten), and the lawyer sees the full comment history before resubmitting.</span>
                </div>
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════
              ROLES
          ═══════════════════════════════════════════════════ */}
          <section className="ld-section" id="roles" style={{ background: 'var(--paper-dim)' }}>
            <div className="ld-wrap">
              <div className="section-head reveal">
                <span className="ld-eyebrow">Two Roles, One Record</span>
                <h2>Every action is role-gated — and logged either way</h2>
                <p className="desc">LexDraft runs on exactly two roles. What each one can do is fixed, not configured per user.</p>
              </div>
              <div className="roles-grid reveal">
                {/* Partner card */}
                <div className="role-card partner" onClick={() => openAuthModal('boss')}>
                  <span className="role-kicker">Role · Boss</span>
                  <h3>Senior Managing Partner</h3>
                  <p className="role-sub">Assigns work, reviews drafts, and is the only role that can seal a document.</p>
                  <ul className="perm-list">
                    <li><span className="mark yes"><svg viewBox="0 0 12 12"><path d="M2 6.5L4.5 9 10 3" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg></span>Assign workflow tasks to lawyers</li>
                    <li><span className="mark yes"><svg viewBox="0 0 12 12"><path d="M2 6.5L4.5 9 10 3" stroke="currentColor" strokeWidth="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>Approve &amp; seal documents</li>
                    <li><span className="mark yes"><svg viewBox="0 0 12 12"><path d="M2 6.5L4.5 9 10 3" stroke="currentColor" strokeWidth="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>Create, edit, and delete master templates</li>
                    <li><span className="mark yes"><svg viewBox="0 0 12 12"><path d="M2 6.5L4.5 9 10 3" stroke="currentColor" strokeWidth="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>Approve or decline customization requests</li>
                    <li><span className="mark yes"><svg viewBox="0 0 12 12"><path d="M2 6.5L4.5 9 10 3" stroke="currentColor" strokeWidth="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>View firm-wide activity and audit logs</li>
                    <li><span className="mark no">✕</span>Submit their own documents for review</li>
                  </ul>
                </div>

                {/* Associate card */}
                <div className="role-card lawyer" onClick={() => openAuthModal('employee')}>
                  <span className="role-kicker">Role · Employee</span>
                  <h3>Associate Lawyer</h3>
                  <p className="role-sub">Drafts, versions, and submits documents — never approves their own work.</p>
                  <ul className="perm-list">
                    <li><span className="mark yes"><svg viewBox="0 0 12 12"><path d="M2 6.5L4.5 9 10 3" stroke="currentColor" strokeWidth="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>Generate documents from templates</li>
                    <li><span className="mark yes"><svg viewBox="0 0 12 12"><path d="M2 6.5L4.5 9 10 3" stroke="currentColor" strokeWidth="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>Save and restore version snapshots</li>
                    <li><span className="mark yes"><svg viewBox="0 0 12 12"><path d="M2 6.5L4.5 9 10 3" stroke="currentColor" strokeWidth="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>Submit drafts for partner review</li>
                    <li><span className="mark yes"><svg viewBox="0 0 12 12"><path d="M2 6.5L4.5 9 10 3" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>Request template customizations</li>
                    <li><span className="mark yes"><svg viewBox="0 0 12 12"><path d="M2 6.5L4.5 9 10 3" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>Update their own Kanban cards</li>
                    <li><span className="mark no">✕</span>Approve &amp; seal, or modify master templates</li>
                  </ul>
                </div>
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════
              FEATURES (PLATFORM)
          ═══════════════════════════════════════════════════ */}
          <section className="ld-section" id="features">
            <div className="ld-wrap">
              <div className="section-head reveal">
                <span className="ld-eyebrow">The Platform</span>
                <h2>Built around the shape of the work, not a generic doc editor</h2>
                <p className="desc">Six parts of LexDraft, each addressing a specific gap the old process left open.</p>
              </div>
              <div className="feat-grid reveal">
                <div className="feat-card">
                  <div className="icon">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                      <rect x="3" y="2" width="14" height="16" rx="1.5" stroke="currentColor" strokeWidth="1.3"/>
                      <path d="M6.5 6.5h7M6.5 9.5h7M6.5 12.5h4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
                    </svg>
                  </div>
                  <h4>Document Generator</h4>
                  <p>Select a template, fill in the variables, compile the preview. Every variable placeholder is replaced in one pass — no manual find-and-replace.</p>
                </div>
                <div className="feat-card">
                  <div className="icon">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                      <path d="M4 6l6-3 6 3-6 3-6-3z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"/>
                      <path d="M4 10l6 3 6-3M4 14l6 3 6-3" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"/>
                    </svg>
                  </div>
                  <h4>Vault &amp; Version History</h4>
                  <p>Every save creates a version — author, timestamp, and change note. Restoring an old version adds a new entry; it never silently overwrites.</p>
                </div>
                <div className="feat-card">
                  <div className="icon">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                      <path d="M3 4h14v9H8l-4 3v-3H3V4z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"/>
                    </svg>
                  </div>
                  <h4>Threaded Review Comments</h4>
                  <p>Partners highlight text and comment inline. Lawyers reply directly under a specific note — the thread stays attached to the passage, not lost in a sidebar.</p>
                </div>
                <div className="feat-card">
                  <div className="icon">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                      <rect x="2.5" y="3" width="4" height="14" rx="1" stroke="currentColor" strokeWidth="1.3"/>
                      <rect x="8" y="3" width="4" height="9" rx="1" stroke="currentColor" strokeWidth="1.3"/>
                      <rect x="13.5" y="3" width="4" height="6" rx="1" stroke="currentColor" strokeWidth="1.3"/>
                    </svg>
                  </div>
                  <h4>Workflow Kanban</h4>
                  <p>Six columns, from Assigned to Completed. A lawyer sees their own board; a partner sees every case, every lawyer, firm-wide.</p>
                </div>
                <div className="feat-card">
                  <div className="icon">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                      <path d="M3 3h14v14H3z" stroke="currentColor" strokeWidth="1.3"/>
                      <path d="M3 8h14" stroke="currentColor" strokeWidth="1.3"/>
                      <path d="M7 8v9" stroke="currentColor" strokeWidth="1.3"/>
                    </svg>
                  </div>
                  <h4>Template Studio</h4>
                  <p>One master library, versioned. Editing a template increments its version; associates can request new fields, but only a partner merges them in.</p>
                </div>
                <div className="feat-card">
                  <div className="icon">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                      <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.3"/>
                      <path d="M10 6v4l3 2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
                    </svg>
                  </div>
                  <h4>Lifecycle Tracking</h4>
                  <p>Documents with a term or expiry date are watched after sealing. The assigned lawyer and partner are alerted 30 and 7 days out, with one-click renewal.</p>
                </div>
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════
              TRUST & SECURITY
          ═══════════════════════════════════════════════════ */}
          <section id="trust" className="ld-section trust">
            <div className="ld-wrap trust-grid">
              <div className="reveal">
                <span className="ld-eyebrow">Built for Oversight</span>
                <h2 style={{ fontSize: 'clamp(26px,3vw,34px)', marginTop: '14px', lineHeight: 1.15 }}>Nothing ships to a client without a record of how it got there</h2>
                <p className="desc" style={{ marginTop: '16px' }}>Security in LexDraft isn't a settings toggle — it's how the workflow itself is built.</p>
              </div>
              <ul className="trust-list reveal">
                <li>
                  <span className="num">01</span>
                  <div><h4>Role-gated, everywhere</h4><p>Associates never see partner-only controls. Access is enforced by role, not convention.</p></div>
                </li>
                <li>
                  <span className="num">02</span>
                  <div><h4>No self-approval</h4><p>A lawyer can draft a document, but only a partner can approve and seal it.</p></div>
                </li>
                <li>
                  <span className="num">03</span>
                  <div><h4>Immutable once sealed</h4><p>Approved content is locked. Further changes require a new version branch, never an in-place edit.</p></div>
                </li>
                <li>
                  <span className="num">04</span>
                  <div><h4>Full audit trail</h4><p>Every generate, save, submit, approve, and reject is logged with user, timestamp, and detail.</p></div>
                </li>
                <li>
                  <span className="num">05</span>
                  <div><h4>Staleness warnings</h4><p>If a draft was built from a template that's since changed, the reviewing partner sees a warning before they approve it.</p></div>
                </li>
              </ul>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════
              OUTCOMES LEDGER
          ═══════════════════════════════════════════════════ */}
          <section className="ld-section">
            <div className="ld-wrap">
              <div className="section-head reveal">
                <span className="ld-eyebrow">What It's Measured Against</span>
                <h2>The outcomes LexDraft is built to hold itself to</h2>
              </div>
              <div className="ledger reveal">
                <div className="ledger-row"><span className="goal">Reduce document drafting time</span><span className="outcome">Hours → minutes, via template variable forms</span></div>
                <div className="ledger-row"><span className="goal">Ensure partner review before client delivery</span><span className="outcome">100% of documents pass an approval gate</span></div>
                <div className="ledger-row"><span className="goal">Provide a complete audit trail</span><span className="outcome">Every action logged with user, time, detail</span></div>
                <div className="ledger-row"><span className="goal">Centralize the firm's templates</span><span class="outcome">One master library, access-controlled</span></div>
                <div className="ledger-row"><span className="goal">Preserve full review history</span><span class="outcome">Every rejection cycle retrievable, not overwritten</span></div>
                <div className="ledger-row"><span className="goal">Close the loop to client execution</span><span class="outcome">Sealed documents export to PDF in-platform</span></div>
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════
              CTA / SEAL MOMENT
          ═══════════════════════════════════════════════════ */}
          <section id="cta" className="ld-section cta-seal">
            <div className="ld-wrap">
              <div className={`big-seal ${bigSealIn ? 'in' : ''}`} ref={bigSealRef} id="bigSeal">
                <svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg">
                  <defs><path id="sealArcBig" d="M 16,80 A 64,64 0 1,1 144,80 A 64,64 0 1,1 16,80" /></defs>
                  <circle cx="80" cy="80" r="74" fill="none" stroke="#A6803D" strokeWidth="1.4" opacity="0.85"/>
                  <circle cx="80" cy="80" r="61" fill="none" stroke="#A6803D" strokeWidth="1" opacity="0.5"/>
                  <text fontFamily="IBM Plex Mono, monospace" fontSize="10.5" letterSpacing="3.2" fill="#D8C79B">
                    <textPath href="#sealArcBig" startOffset="2">LEXDRAFT · LEXDRAFT · LEXDRAFT</textPath>
                  </text>
                  <text x="80" y="76" textAnchor="middle" fontFamily="Fraunces, serif" fontWeight="600" fontSize="24" fill="#F7F5EF">LD</text>
                  <text x="80" y="97" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8.5" letterSpacing="2" fill="#D8C79B">APPROVED &amp; SEALED</text>
                </svg>
              </div>
              <h2>See your firm's drafting pipeline sealed end to end.</h2>
              <p className="desc">A walkthrough of the workbench, the vault, and the approval flow — set up for your templates, your roles, your firm.</p>
              <div className="cta-row">
                <a href="#" className="ld-btn ld-btn-primary" onClick={openWorkspaceOverlay}>Enter Workspace →</a>
                <a href="#top" className="ld-btn ld-btn-on-dark" onClick={scrollToSection('top')}>Back to Top</a>
              </div>
            </div>
          </section>

        </main>

        {/* ═══════════════════════════════════════════════════
            FOOTER
        ═══════════════════════════════════════════════════ */}
        <footer className="ld-site">
          <div className="ld-wrap">
            <div className="footer-top">
              <div>
                <a href="#top" className="ld-wordmark" onClick={scrollToSection('top')}>
                  LexDraft<span className="ld-dot">.</span>
                </a>
                <p className="footer-tagline">Legal document automation and workflow management for firms that draft at volume.</p>
              </div>
              <div className="footer-links">
                <div className="footer-col">
                  <h5>Platform</h5>
                  <ul>
                    <li><a href="#workflow" onClick={scrollToSection('workflow')}>Workflow</a></li>
                    <li><a href="#roles" onClick={scrollToSection('roles')}>Roles &amp; Permissions</a></li>
                    <li><a href="#features" onClick={scrollToSection('features')}>Features</a></li>
                  </ul>
                </div>
                <div className="footer-col">
                  <h5>Trust</h5>
                  <ul>
                    <li><a href="#trust" onClick={scrollToSection('trust')}>Security &amp; Audit</a></li>
                    <li><a href="#cta" onClick={scrollToSection('cta')}>Enter Workspace</a></li>
                  </ul>
                </div>
                <div className="footer-col">
                  <h5>Prepared For</h5>
                  <ul>
                    <li>Apex Legal Advocates &amp; Solicitors</li>
                    <li>Plan Tier — Enterprise</li>
                  </ul>
                </div>
              </div>
            </div>
            <div className="footer-bottom">
              <span>© 2026 LexDraft. All rights reserved.</span>
              <span>PRODUCT REQUIREMENTS · V2.0 · REVISED MVP</span>
            </div>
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
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '16px', marginBottom: '20px', borderBottom: `1px solid ${rule}` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Scale style={{ width: '15px', height: '15px', color: mutedCol }} />
                  <span style={{ fontSize: '14px', fontWeight: 600, color: inkColor, fontFamily: "'Inter',sans-serif" }}>Workspace Sign In</span>
                </div>
                <button
                  onClick={() => setShowAuthModal(false)}
                  aria-label="Close sign-in dialog"
                  style={{ width: '28px', height: '28px', borderRadius: '6px', border: `1px solid ${borderCol}`, backgroundColor: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: mutedCol, fontSize: '14px', outline: 'none' }}
                >✕</button>
              </div>

              <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {/* Role */}
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontFamily: "'IBM Plex Mono',monospace", color: mutedCol, marginBottom: '8px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                    Workspace Role
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    {(['boss', 'employee'] as UserRole[]).map(role => (
                      <button
                        key={role} type="button" onClick={() => setSelectedRole(role)}
                        style={{
                          padding: '8px 12px', borderRadius: '6px',
                          border: `1px solid ${selectedRole === role ? '#A6803D' : borderCol}`,
                          backgroundColor: selectedRole === role ? 'var(--ink)' : 'transparent',
                          color: selectedRole === role ? 'var(--paper)' : secondary,
                          fontFamily: "'Inter',sans-serif", fontSize: '13px', fontWeight: 500,
                          cursor: 'pointer', transition: 'all 0.1s ease', outline: 'none',
                        }}
                      >
                        {role === 'boss' ? 'Senior Partner' : 'Associate Lawyer'}
                      </button>
                    ))}
                  </div>
                </div>
                {/* Email */}
                <div>
                  <label htmlFor="auth-email" style={{ display: 'block', fontSize: '11px', fontFamily: "'IBM Plex Mono',monospace", color: mutedCol, marginBottom: '6px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Firm Email</label>
                  <input id="auth-email" type="email" required autoComplete="email" value={emailInput} onChange={e => setEmailInput(e.target.value)} className="ld-input" placeholder="name@firm.com" style={{ backgroundColor: bone, color: inkColor, borderColor: borderCol }} />
                </div>
                {/* Password */}
                <div>
                  <label htmlFor="auth-password" style={{ display: 'block', fontSize: '11px', fontFamily: "'IBM Plex Mono',monospace", color: mutedCol, marginBottom: '6px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Password</label>
                  <input id="auth-password" type="password" required autoComplete="current-password" value={passwordInput} onChange={e => setPasswordInput(e.target.value)} className="ld-input" placeholder="••••••••" style={{ backgroundColor: bone, color: inkColor, borderColor: borderCol }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="button" onClick={() => { setShowAuthModal(false); setShowForgotPasswordModal(true); }}
                    style={{ fontSize: '12px', color: secondary, background: 'none', border: 'none', cursor: 'pointer', fontFamily: "'Inter',sans-serif", outline: 'none', padding: '2px 0' }}>
                    Forgot password?
                  </button>
                </div>
                <button type="submit" className="ld-btn ld-btn-primary" style={{ justifyContent: 'center', borderRadius: '6px', width: '100%' }}>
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
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '16px', borderBottom: `1px solid ${rule}` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Lock style={{ width: '15px', height: '15px', color: mutedCol }} />
                  <span style={{ fontSize: '14px', fontWeight: 600, color: inkColor, fontFamily: "'Inter',sans-serif" }}>Reset Password</span>
                </div>
                <button onClick={() => setShowForgotPasswordModal(false)} aria-label="Close reset password dialog"
                  style={{ width: '28px', height: '28px', borderRadius: '6px', border: `1px solid ${borderCol}`, backgroundColor: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: mutedCol, fontSize: '14px', outline: 'none' }}>
                  ✕
                </button>
              </div>
              <p style={{ fontSize: '14px', lineHeight: 1.6, color: secondary, fontFamily: "'Inter',sans-serif", margin: 0 }}>
                Enter your workspace email. We'll send a reset link if an account exists.
              </p>
              <form onSubmit={handleForgotPasswordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label htmlFor="forgot-email" style={{ display: 'block', fontSize: '11px', fontFamily: "'IBM Plex Mono',monospace", color: mutedCol, marginBottom: '6px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Firm Email</label>
                  <input id="forgot-email" type="email" required placeholder="name@firm.com" autoComplete="email" value={forgotPasswordEmail} onChange={e => setForgotPasswordEmail(e.target.value)} className="ld-input" style={{ backgroundColor: bone, color: inkColor, borderColor: borderCol }} />
                </div>
                <button type="submit" disabled={forgotPasswordLoading} className="ld-btn ld-btn-primary" style={{ justifyContent: 'center', borderRadius: '6px', opacity: forgotPasswordLoading ? 0.6 : 1, width: '100%' }}>
                  {forgotPasswordLoading ? 'Sending…' : 'Send Reset Link'}
                </button>
              </form>
              <div style={{ textAlign: 'center' }}>
                <button type="button" onClick={() => { setShowForgotPasswordModal(false); setShowAuthModal(true); }}
                  style={{ fontSize: '12px', color: secondary, background: 'none', border: 'none', cursor: 'pointer', fontFamily: "'Inter',sans-serif", outline: 'none' }}>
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
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', padding: '28px 32px 20px', borderBottom: isDark ? '1px dashed rgba(240,237,232,0.08)' : '1px dashed rgba(26,22,20,0.08)' }}>
                <div>
                  <p style={{ fontSize: '10px', fontFamily: "'IBM Plex Mono',monospace", letterSpacing: '0.12em', textTransform: 'uppercase', color: mutedCol, margin: '0 0 10px 0' }}>
                    02 · Enter Workspace
                  </p>
                  <h2 id="ws-overlay-heading" style={{ fontFamily: "'Fraunces',serif", fontWeight: 600, fontSize: 'clamp(28px,3vw,38px)', lineHeight: 1.08, letterSpacing: '-0.033em', color: inkColor, margin: '0 0 8px 0' }}>
                    Choose your role.
                  </h2>
                  <p style={{ fontSize: '15px', color: secondary, fontFamily: "'Inter',sans-serif", margin: 0, lineHeight: 1.5 }}>
                    Select the workspace aligned to your responsibilities.
                  </p>
                </div>
                <button
                  type="button" onClick={closeWorkspaceOverlay} aria-label="Close workspace selection"
                  style={{ flexShrink: 0, marginLeft: '16px', width: '32px', height: '32px', borderRadius: '4px', border: `1px solid ${borderCol}`, backgroundColor: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: mutedCol, outline: 'none', transition: 'border-color 0.12s ease' }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = inkColor; e.currentTarget.style.color = inkColor; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = borderCol; e.currentTarget.style.color = mutedCol; }}
                >
                  <X style={{ width: '14px', height: '14px' }} />
                </button>
              </div>

              {/* Role rows */}
              <div>
                {/* Partner */}
                <div
                  role="button" tabIndex={0}
                  onClick={() => { closeWorkspaceOverlay(); setTimeout(() => openAuthModal('boss'), 20); }}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); closeWorkspaceOverlay(); setTimeout(() => openAuthModal('boss'), 20); } }}
                  onMouseEnter={() => setOverlayHoveredRow('boss')}
                  onMouseLeave={() => setOverlayHoveredRow(null)}
                  onFocus={() => setOverlayHoveredRow('boss')}
                  onBlur={() => setOverlayHoveredRow(null)}
                  aria-label="Enter Partner Workspace"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '24px', padding: '24px 32px', backgroundColor: overlayHoveredRow === 'boss' ? (isDark ? '#252219' : 'var(--paper-dim)') : 'transparent', borderBottom: isDark ? '1px dashed rgba(240,237,232,0.08)' : '1px dashed rgba(26,22,20,0.08)', cursor: 'pointer', transition: 'background-color 0.12s ease', outline: 'none' }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: '10px', fontFamily: "'IBM Plex Mono',monospace", letterSpacing: '0.1em', textTransform: 'uppercase', color: mutedCol, margin: '0 0 6px 0' }}>Partner Workspace</p>
                    <p style={{ fontSize: '15px', lineHeight: 1.5, color: secondary, margin: 0, fontFamily: "'Inter',sans-serif" }}>Oversee templates, approvals, firm operations, analytics, and team workflows.</p>
                  </div>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '13px', fontFamily: "'Inter',sans-serif", fontWeight: 500, color: overlayHoveredRow === 'boss' ? inkColor : secondary, padding: '7px 14px', borderRadius: '9999px', border: `1px solid ${overlayHoveredRow === 'boss' ? inkColor : borderCol}`, transition: 'all 0.12s ease', whiteSpace: 'nowrap', flexShrink: 0 }}>
                    Continue as Partner <ArrowRight style={{ width: '12px', height: '12px', transform: overlayHoveredRow === 'boss' ? 'translateX(3px)' : 'translateX(0)', transition: 'transform 0.12s ease' }} />
                  </span>
                </div>

                {/* Lawyer */}
                <div
                  role="button" tabIndex={0}
                  onClick={() => { closeWorkspaceOverlay(); setTimeout(() => openAuthModal('employee'), 20); }}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); closeWorkspaceOverlay(); setTimeout(() => openAuthModal('employee'), 20); } }}
                  onMouseEnter={() => setOverlayHoveredRow('employee')}
                  onMouseLeave={() => setOverlayHoveredRow(null)}
                  onFocus={() => setOverlayHoveredRow('employee')}
                  onBlur={() => setOverlayHoveredRow(null)}
                  aria-label="Enter Lawyer Workbench"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '24px', padding: '24px 32px', backgroundColor: overlayHoveredRow === 'employee' ? (isDark ? '#252219' : 'var(--paper-dim)') : 'transparent', cursor: 'pointer', transition: 'background-color 0.12s ease', outline: 'none' }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: '10px', fontFamily: "'IBM Plex Mono',monospace", letterSpacing: '0.1em', textTransform: 'uppercase', color: mutedCol, margin: '0 0 6px 0' }}>Lawyer Workbench</p>
                    <p style={{ fontSize: '15px', lineHeight: 1.5, color: secondary, margin: 0, fontFamily: "'Inter',sans-serif" }}>Manage assigned matters, draft documents, and submit work for review.</p>
                  </div>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '13px', fontFamily: "'Inter',sans-serif", fontWeight: 400, color: overlayHoveredRow === 'employee' ? inkColor : secondary, padding: '7px 14px', borderRadius: '9999px', border: `1px solid ${overlayHoveredRow === 'employee' ? inkColor : borderCol}`, transition: 'all 0.12s ease', whiteSpace: 'nowrap', flexShrink: 0 }}>
                    Continue as Lawyer <ArrowRight style={{ width: '12px', height: '12px', transform: overlayHoveredRow === 'employee' ? 'translateX(3px)' : 'translateX(0)', transition: 'transform 0.12s ease' }} />
                  </span>
                </div>
              </div>

              {/* Trust note */}
              <div style={{ padding: '16px 32px', borderTop: isDark ? '1px dashed rgba(240,237,232,0.08)' : '1px dashed rgba(26,22,20,0.08)' }}>
                <p style={{ fontSize: '11px', fontFamily: "'IBM Plex Mono',monospace", color: mutedCol, letterSpacing: '0.05em', margin: 0 }}>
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
