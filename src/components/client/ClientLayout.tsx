import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { BookOpenText, CircleHelp, LogOut, Scale, UserRound, FilePlus2, ClipboardList, FolderOpen, FileText } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? 'bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-200' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`;

export const ClientLayout: React.FC = () => {
  const { currentUser, logout } = useApp();
  const navigate = useNavigate();

  const signOut = async () => {
    await logout();
    navigate('/client/login', { replace: true });
  };

  return <div className="min-h-screen bg-[#f5f7fa] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/client" className="flex items-center gap-2.5 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600" aria-label="LexDraft Client home">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900"><Scale size={19} aria-hidden="true" /></span>
          <span><span className="block text-sm font-bold tracking-tight">LexDraft</span><span className="block text-[11px] text-slate-500">Client workspace</span></span>
        </Link>
        <div className="flex items-center gap-3">
          <span className="hidden max-w-48 truncate text-sm text-slate-600 sm:block dark:text-slate-300" title={currentUser.name}>{currentUser.name}</span>
          <button onClick={() => void signOut()} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" aria-label="Sign out of Client workspace">
            <LogOut size={16} aria-hidden="true" /><span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </div>
    </header>

    <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-7xl grid-cols-1 lg:grid-cols-[224px_minmax(0,1fr)] lg:gap-8 lg:px-8">
      <nav aria-label="Client navigation" className="border-b border-slate-200 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-950 lg:border-0 lg:bg-transparent lg:px-0 lg:py-8 dark:lg:bg-transparent">
        <div className="flex gap-2 overflow-x-auto lg:grid lg:content-start">
          <NavLink to="/client" end className={navClass}><BookOpenText size={17} aria-hidden="true" />Overview</NavLink>
          <NavLink to="/client/services" className={navClass}><FilePlus2 size={17} aria-hidden="true" />Services</NavLink>
          <NavLink to="/client/requests" className={navClass}><ClipboardList size={17} aria-hidden="true" />My requests</NavLink>
          <NavLink to="/client/matters" className={navClass}><FolderOpen size={17} aria-hidden="true" />Matters</NavLink>
          <NavLink to="/client/documents" className={navClass}><FileText size={17} aria-hidden="true" />Documents</NavLink>
          <NavLink to="/client/account" className={navClass}><UserRound size={17} aria-hidden="true" />Account</NavLink>
          <NavLink to="/client/help" className={navClass}><CircleHelp size={17} aria-hidden="true" />Help</NavLink>
        </div>
      </nav>
      <main id="client-main" className="min-w-0 px-4 py-7 sm:px-6 lg:px-0 lg:py-9"><Outlet /></main>
    </div>
  </div>;
};
