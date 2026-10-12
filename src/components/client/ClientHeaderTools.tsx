import React from 'react';
import { Bell, ChevronDown, CircleHelp, LogOut, Search, UserRound, X } from 'lucide-react';
import { Link } from 'react-router';
import { api } from '../../services/api';
import { ClientButton } from './ClientPrimitives';
import { clientDate } from './clientFormatting';

export function ClientHeaderTools({ data, publish, name, email, signOut }: { data: any; publish: (value: any) => void; name: string; email: string; signOut: () => void }) {
  const [open, setOpen] = React.useState<'search' | 'updates' | 'account' | null>(null);
  const [query, setQuery] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const lastTrigger = React.useRef<HTMLElement | null>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  React.useEffect(() => () => controllerRef.current?.abort(), []);
  const close = React.useCallback(() => { setOpen(null); requestAnimationFrame(() => lastTrigger.current?.focus()); }, []);
  const load = React.useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController(); controllerRef.current = controller;
    setLoading(true); setError('');
    try { const response = await api.get('/client/overview', { signal: controller.signal }); if (!controller.signal.aborted) publish(response.data); }
    catch { if (!controller.signal.aborted) { publish(null); setError('Could not load shared work. Please retry.'); } }
    finally { if (!controller.signal.aborted) setLoading(false); }
  }, [publish]);
  const show = React.useCallback((value: 'search' | 'updates' | 'account') => {
    lastTrigger.current = document.activeElement as HTMLElement; setOpen(value);
    if (value !== 'account') { setError(''); if (!data) void load(); }
  }, [data, load]);
  React.useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); show('search'); }
    };
    window.addEventListener('keydown', shortcut); return () => window.removeEventListener('keydown', shortcut);
  }, [show]);
  React.useEffect(() => {
    if (!open) return;
    dialogRef.current?.querySelector<HTMLElement>('input, button, a[href]')?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); close(); }
      if (event.key !== 'Tab') return;
      const controls = dialogRef.current?.querySelectorAll<HTMLElement>('input, button:not([disabled]), a[href]');
      if (!controls?.length) return;
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', keydown); return () => window.removeEventListener('keydown', keydown);
  }, [open, loading, close]);
  const updates = data ? [...new Map<string, any>(data.cases.flatMap((item: any) => item.notifications.map((notification: any) => [notification.id, { ...notification, matterId: item.matter.id }]))).values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : [];
  const records = data ? [
    ...data.requests.map((request: any) => ({ id: `r-${request.id}`, title: request.serviceTitleSnapshot, kind: 'Request', to: '/client/requests' })),
    ...data.cases.map((item: any) => ({ id: `m-${item.matter.id}`, title: item.matter.title, kind: 'Matter', to: `/client/matters/${item.matter.id}` })),
    ...(data.documents || data.cases.flatMap((item: any) => item.documents)).map((release: any) => ({ id: `d-${release.id}`, title: release.document.title, kind: `Document · Version ${release.documentVersion.versionNumber}`, to: `/client/documents/${release.id}` })),
  ].filter(record => `${record.title} ${record.kind}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 20) : [];
  return <>
    <button type="button" className="client-header-search" onClick={() => show('search')} aria-label="Search shared work"><Search size={16} aria-hidden="true" /><span>Search your workspace</span><kbd>⌘K / Ctrl K</kbd></button>
    <button type="button" className="client-app-icon-button client-bell" onClick={() => show('updates')} aria-label="Open recent updates" aria-haspopup="dialog"><Bell size={17} aria-hidden="true" /></button>
    <button type="button" className="client-avatar-trigger" onClick={() => show('account')} aria-label="Open account menu" aria-haspopup="dialog"><span className="client-app-avatar" aria-hidden="true">{name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase()}</span><span className="client-avatar-name">{name}</span><ChevronDown size={13} aria-hidden="true" /></button>
    {open && <div className={`client-chrome-backdrop client-chrome-${open}`} onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
      <div ref={dialogRef} className="client-chrome-dialog" role="dialog" aria-modal="true" aria-labelledby="client-chrome-title">
        <div className="client-chrome-heading"><h2 id="client-chrome-title">{open === 'search' ? 'Search your shared work' : open === 'updates' ? 'Recent updates' : 'Your account'}</h2><ClientButton variant="ghost" onClick={close} aria-label="Close"><X size={18} aria-hidden="true" /></ClientButton></div>
        {open === 'account' ? <><div className="client-menu-identity"><strong>{name}</strong><p>{email}</p></div><Link to="/client/account" onClick={close}><UserRound size={17} aria-hidden="true" />Account</Link><Link to="/client/help" onClick={close}><CircleHelp size={17} aria-hidden="true" />Help</Link><ClientButton variant="ghost" onClick={() => { setOpen(null); signOut(); }}><LogOut size={17} aria-hidden="true" />Sign out</ClientButton></> : <>
          {open === 'search' && <label className="client-chrome-search"><span className="sr-only">Search requests, matters, and documents</span><Search size={18} aria-hidden="true" /><input type="search" placeholder="Find a request, matter, or document" value={query} onChange={event => setQuery(event.target.value)} /></label>}
          {loading ? <div className="client-chrome-loading" role="status">Loading shared work…<div className="client-skeleton" /><div className="client-skeleton" /></div> : error ? <div role="alert" className="client-chrome-loading">{error}<ClientButton onClick={() => void load()}>Retry</ClientButton></div> : open === 'search' ? <div className="client-chrome-results">{records.length ? records.map(record => <Link key={record.id} to={record.to} onClick={close}><span>{record.title}</span><small>{record.kind}</small></Link>) : <p>No matching shared work. Try another search.</p>}<p className="client-chrome-note">Search covers records currently available to your account.</p></div> : <div className="client-chrome-results">{updates.length ? updates.slice(0, 10).map(update => <Link key={update.id} to={`/client/matters/${update.matterId}`} onClick={close}><strong>{update.title}</strong><span>{update.message}</span><small>{clientDate(update.createdAt)}</small></Link>) : <p>No recorded updates yet.</p>}</div>}
        </>}
      </div>
    </div>}
  </>;
}
