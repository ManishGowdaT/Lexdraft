import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { BookOpenText, CircleHelp, ClipboardList, FilePlus2, FileText, FolderOpen, LogOut, Menu, Moon, Scale, Sun, UserRound, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import './client-ui.css';
import './client-premium.css';
import { ClientHeaderTools } from './ClientHeaderTools';
import { ClientChromeContext } from './ClientChromeContext';
import { clientNextSteps } from './clientActionEligibility';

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
  const { currentUser, logout, theme, toggleTheme } = useApp();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [overviewSnapshot, setOverviewSnapshot] = useState<any>(null);
  const needed = overviewSnapshot ? clientNextSteps(overviewSnapshot.requests, overviewSnapshot.cases) : [];
  const badgeFor = (to: string) => to === '/client/requests' ? needed.filter(step => step.kind === 'information').length : to === '/client/documents' ? needed.filter(step => step.kind === 'review').length : 0;
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const closeMobile = (restoreFocus = true) => {
    setMobileOpen(false);
    if (restoreFocus) requestAnimationFrame(() => menuButtonRef.current?.focus());
  };
  const signOut = () => {
    setMobileOpen(false);
    void logout();
  };

  useEffect(() => {
    setMobileOpen(false);
    document.querySelector<HTMLElement>('.client-workspace-main')?.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.querySelector<HTMLElement>('button, a[href]')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); closeMobile(); return; }
      if (event.key !== 'Tab') return;
      const controls = dialogRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
      if (!controls?.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    const desktopQuery = window.matchMedia('(min-width: 768px)');
    const onResize = () => { if (desktopQuery.matches) closeMobile(false); };
    window.addEventListener('keydown', onKeyDown);
    desktopQuery.addEventListener('change', onResize);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      desktopQuery.removeEventListener('change', onResize);
    };
  }, [mobileOpen]);

  return <ClientChromeContext.Provider value={{ data: overviewSnapshot, publish: setOverviewSnapshot }}><div className={`client-ui client-workspace-shell ${theme === 'dark' ? 'dark' : ''}`}>
    <a href="#client-main" className="client-skip-link">Skip to content</a>
    <header className="client-app-header">
      <div className="client-app-header-brand">
        <button ref={menuButtonRef} type="button" className="client-app-icon-button client-app-mobile-trigger" aria-label="Open client navigation" aria-expanded={mobileOpen} aria-controls="client-workspace-mobile-nav" onClick={() => setMobileOpen(true)}>
          <Menu size={18} aria-hidden="true" />
        </button>
        <Link to="/client" className="client-app-brand" aria-label="LexDraft client overview">
          <span className="client-app-brand-mark"><Scale size={15} aria-hidden="true" /></span>
          <span>LexDraft</span>
          <span className="client-app-brand-context">Client</span>
        </Link>
      </div>
      <div className="client-app-header-actions">
        <button type="button" className="client-app-icon-button" aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleTheme}>
          {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
        </button>
        <ClientHeaderTools data={overviewSnapshot} publish={setOverviewSnapshot} name={currentUser.name} email={currentUser.email} signOut={signOut} />
      </div>
    </header>

    <div className="client-app-body">
      <aside className="client-app-sidebar" aria-label="Client workspace">
        <p className="client-app-nav-caption">Workspace</p>
        <nav aria-label="Client navigation">
          {workspaceLinks.slice(0, 5).map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `client-app-nav-link${isActive ? ' is-active' : ''}`}>
            <Icon size={17} strokeWidth={1.8} aria-hidden="true" /><span>{label}</span>{badgeFor(to) > 0 && <span className="client-nav-badge" aria-label={`${badgeFor(to)} need your attention`}>{badgeFor(to)}</span>}
          </NavLink>)}
        </nav>
        <p className="client-app-nav-caption client-app-nav-caption-secondary">Your account</p>
        <nav aria-label="Account and help">
          {workspaceLinks.slice(5).map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} className={({ isActive }) => `client-app-nav-link${isActive ? ' is-active' : ''}`}>
            <Icon size={17} strokeWidth={1.8} aria-hidden="true" /><span>{label}</span>
          </NavLink>)}
        </nav>
        <Link to="/client/help" className="client-sidebar-help"><CircleHelp size={16} aria-hidden="true" />Sharing and privacy</Link>
      </aside>

      <main id="client-main" tabIndex={-1} className="client-workspace-main">
        <div key={location.pathname} className="client-route-content"><Outlet /></div>
        <footer className="client-app-footer"><span>LexDraft · Client workspace</span><Link to="/client/help">Need help?</Link></footer>
      </main>
    </div>

    {mobileOpen && <div className="client-app-mobile-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) closeMobile(false); }}>
      <div ref={dialogRef} id="client-workspace-mobile-nav" role="dialog" aria-modal="true" aria-label="Client navigation" className="client-app-mobile-drawer">
        <div className="client-app-mobile-heading">
          <Link to="/client" className="client-app-brand" onClick={() => closeMobile(false)}><span className="client-app-brand-mark"><Scale size={15} aria-hidden="true" /></span><span>LexDraft</span></Link>
          <button type="button" className="client-app-icon-button" aria-label="Close navigation" onClick={() => closeMobile()}><X size={18} aria-hidden="true" /></button>
        </div>
        <p className="client-app-nav-caption">Workspace</p>
        <nav aria-label="Client navigation">
          {workspaceLinks.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={() => closeMobile(false)} className={({ isActive }) => `client-app-nav-link${isActive ? ' is-active' : ''}`}>
            <Icon size={18} aria-hidden="true" /><span>{label}</span>
          </NavLink>)}
        </nav>
        <div className="client-app-mobile-footer">
          <div><strong>{currentUser.name}</strong><small>{currentUser.email}</small></div>
          <button type="button" onClick={signOut}><LogOut size={16} aria-hidden="true" />Sign out</button>
        </div>
      </div>
    </div>}
  </div></ClientChromeContext.Provider>;
};
