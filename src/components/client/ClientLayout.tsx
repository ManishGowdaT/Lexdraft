import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { ArrowUpRight, BookOpenText, CircleHelp, ClipboardList, FilePlus2, FileText, FolderOpen, LogOut, Menu, Scale, UserRound, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import './client-ui.css';

const workspaceLinks = [
  { to: '/client', label: 'Overview', icon: BookOpenText, end: true },
  { to: '/client/services', label: 'Services', icon: FilePlus2 },
  { to: '/client/requests', label: 'My requests', icon: ClipboardList },
  { to: '/client/matters', label: 'Matters', icon: FolderOpen },
  { to: '/client/documents', label: 'Documents', icon: FileText },
  { to: '/client/account', label: 'Account', icon: UserRound },
  { to: '/client/help', label: 'Help', icon: CircleHelp },
];

export const ClientLayout: React.FC = () => {
  const { currentUser, logout, theme } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const exploreButtonRef = useRef<HTMLButtonElement>(null);
  const mobileDialogRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);

  const closeMobile = () => { setMobileOpen(false); requestAnimationFrame(() => menuButtonRef.current?.focus()); };
  const closeMenus = () => { setMobileOpen(false); setExploreOpen(false); };
  useEffect(() => { closeMenus(); window.scrollTo({ top: 0, behavior: 'instant' }); }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    mobileDialogRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { closeMobile(); return; }
      if (event.key !== 'Tab') return;
      const controls = mobileDialogRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
      if (!controls?.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    const desktopQuery = window.matchMedia('(min-width: 1100px)');
    const onResize = () => { if (desktopQuery.matches) setMobileOpen(false); };
    window.addEventListener('keydown', onKeyDown);
    desktopQuery.addEventListener('change', onResize);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      desktopQuery.removeEventListener('change', onResize);
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!exploreOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setExploreOpen(false); exploreButtonRef.current?.focus(); }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [exploreOpen]);

  // Reveal section-level content, never fields, consent, or legal document bodies.
  useEffect(() => {
    const main = mainRef.current;
    if (!main || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) { entry.target.classList.add('client-reveal-visible'); observer.unobserve(entry.target); }
      });
    }, { threshold: 0, rootMargin: '0px 0px -32px 0px' });
    const observed = new Set<Element>();
    const observeSections = () => {
      main.querySelectorAll<HTMLElement>('[data-client-reveal], .client-route-content > :is(div, section) > section').forEach(section => {
        if (observed.has(section) || section.closest('.prose') || section.querySelector('.prose')) return;
        observed.add(section);
        if (section.getBoundingClientRect().top < window.innerHeight) return;
        section.classList.add('client-reveal');
        observer.observe(section);
      });
    };
    observeSections();
    const mutations = new MutationObserver(observeSections);
    mutations.observe(main, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      mutations.disconnect();
      observed.forEach(section => section.classList.remove('client-reveal', 'client-reveal-visible'));
    };
  }, [location.pathname]);

  const signOut = async () => { closeMenus(); await logout(); navigate('/client/login', { replace: true }); };

  return <div className={`client-ui client-immersive ${theme === 'dark' ? 'dark' : ''}`}>
    <a href="#client-main" className="client-skip-link">Skip to content</a>
    <header inert={mobileOpen} className="client-topbar" onMouseLeave={() => setExploreOpen(false)} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setExploreOpen(false);
    }}>
      <div className="client-topbar-inner">
        <Link to="/client" className="client-brand" aria-label="LexDraft client home"><Scale size={23} strokeWidth={1.7} aria-hidden="true" /><span>LexDraft</span><span className="client-brand-context">Client</span></Link>
        <nav className="client-desktop-nav" aria-label="Client navigation">
          {workspaceLinks.map(({ to, label, end }) => <NavLink key={to} to={to} end={end} onClick={closeMenus} onMouseEnter={() => setExploreOpen(to !== '/client' && to !== '/client/help')} className={({ isActive }) => `client-top-link${isActive ? ' is-active' : ''}`}>{label}</NavLink>)}
        </nav>
        <div className="client-topbar-actions">
          <button ref={exploreButtonRef} type="button" className="client-explore-toggle" aria-label="Explore client workspace" aria-expanded={exploreOpen} aria-controls="client-explore-menu" onClick={() => setExploreOpen(open => !open)}><Menu size={18} aria-hidden="true" /></button>
          <span className="client-user-name" title={currentUser.name}>{currentUser.name}</span>
          <button type="button" className="client-header-icon" aria-label="Sign out of client workspace" onClick={() => void signOut()}><LogOut size={17} aria-hidden="true" /></button>
          <button ref={menuButtonRef} type="button" className="client-mobile-toggle" aria-label="Open client navigation" aria-expanded={mobileOpen} aria-controls="client-mobile-navigation" onClick={() => setMobileOpen(true)}><Menu size={21} aria-hidden="true" /></button>
        </div>
      </div>
      {exploreOpen && <div id="client-explore-menu" className="client-mega-menu">
        <div className="client-mega-inner">
          <div><p className="client-menu-caption">Explore your workspace</p>{workspaceLinks.slice(0, 5).map(({ to, label }) => <Link key={to} to={to} onClick={closeMenus} className="client-mega-primary">{label}<ArrowUpRight size={20} aria-hidden="true" /></Link>)}</div>
          <div><p className="client-menu-caption">Your account</p><Link to="/client/account" onClick={closeMenus} className="client-mega-secondary"><strong>Account</strong><span>Your profile and sign-in security.</span></Link><Link to="/client/help" onClick={closeMenus} className="client-mega-secondary"><strong>Client help</strong><span>Guidance when you need it.</span></Link><button type="button" onClick={() => void signOut()} className="client-mega-signout">Sign out <LogOut size={15} aria-hidden="true" /></button></div>
          <div className="client-menu-note"><Scale size={32} strokeWidth={1.3} aria-hidden="true" /><h2>Your client workspace</h2><p>A secure space to follow your legal work and shared documents.</p></div>
        </div>
      </div>}
    </header>

    {exploreOpen && <button type="button" className="client-menu-backdrop" tabIndex={-1} aria-label="Close workspace menu" onClick={() => setExploreOpen(false)} />}
    <main inert={mobileOpen} ref={mainRef} id="client-main" tabIndex={-1} className={`client-wide-main${exploreOpen ? ' client-menu-blurred' : ''}`}>
      <div key={location.pathname} className="client-route-content"><Outlet /></div>
    </main>
    <footer inert={mobileOpen} className="client-footer"><Link to="/client" className="client-brand"><Scale size={19} aria-hidden="true" />LexDraft</Link><p>Your legal work. Clearly connected.</p><Link to="/client/help">Client help <ArrowUpRight size={14} aria-hidden="true" /></Link></footer>

    {mobileOpen && <div ref={mobileDialogRef} id="client-mobile-navigation" role="dialog" aria-modal="true" aria-label="Client navigation" className="client-mobile-menu">
      <div className="client-mobile-menu-header"><span className="client-brand"><Scale size={23} aria-hidden="true" />LexDraft</span><button type="button" className="client-header-icon" aria-label="Close client navigation" onClick={closeMobile}><X size={24} aria-hidden="true" /></button></div>
      <nav aria-label="Client navigation">{workspaceLinks.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={closeMobile} className={({ isActive }) => `client-mobile-link${isActive ? ' is-active' : ''}`}><Icon size={20} strokeWidth={1.5} aria-hidden="true" />{label}<ArrowUpRight size={19} aria-hidden="true" /></NavLink>)}</nav>
      <div className="client-mobile-menu-footer"><p>{currentUser.name}</p><button type="button" onClick={() => void signOut()}>Sign out <LogOut size={17} aria-hidden="true" /></button></div>
    </div>}
  </div>;
};
