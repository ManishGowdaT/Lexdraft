import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { useApp } from '../../context/AppContext';
import {
  Scale,
  Search,
  Command,
  Bell,
  ChevronDown,
  Sun,
  Moon,
  LogOut,
  Menu
} from 'lucide-react';

export const Header: React.FC<{ onToggleMobileSidebar?: () => void }> = ({ onToggleMobileSidebar }) => {
  const navigate = useNavigate();
  const {
    currentUser,
    organization,
    notifications,
    theme,
    toggleTheme,
    logout,
    setIsCommandPaletteOpen,
    setActiveTab,
    setSelectedDocumentId,
    markNotificationRead,
    clearAllNotifications
  } = useApp();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);

  const unreadCount = notifications.filter(n => !n.read).length;
  const isDark = theme === 'dark';

  return (
    <header className="h-12 border-b border-[#e5e5e5] dark:border-slate-800 px-5 flex items-center justify-between sticky top-0 z-30 bg-[#F7F5F2] dark:bg-slate-950 text-[#171717] dark:text-slate-100 shadow-2xs">
      {/* Left: Hamburger (mobile) + Brand */}
      <div className="flex items-center gap-2">
        <button
          onClick={onToggleMobileSidebar}
          className="p-1.5 rounded-md md:hidden block transition-colors hover:bg-[var(--color-paper-mist)] text-[var(--color-warm-gray)]"
          aria-label="Toggle navigation"
        >
          <Menu className="w-4.5 h-4.5" />
        </button>
        <div
          className="flex items-center gap-2.5 cursor-pointer"
          onClick={() => setActiveTab(currentUser.role === 'boss' ? 'boss_dashboard' : 'employee_dashboard')}
        >
          <div className="w-6 h-6 rounded-md flex items-center justify-center" style={{ backgroundColor: 'var(--color-ink-black)' }}>
            <Scale className="w-3.5 h-3.5" style={{ color: 'var(--color-pure-white)' }} />
          </div>
          <div>
            <span className="font-semibold text-sm tracking-tight" style={{ color: 'var(--color-ink-black)', fontFamily: 'Inter, system-ui, sans-serif' }}>
              LexDraft
            </span>
            <p className="text-xs leading-none mt-0.5" style={{ color: 'var(--color-warm-gray)' }}>{organization.name}</p>
          </div>
        </div>
      </div>

      {/* Center: Command Palette Trigger */}
      <div className="flex-1 max-w-xs mx-6 hidden md:block">
        <button
          onClick={() => setIsCommandPaletteOpen(true)}
          className="w-full h-8 border border-[var(--color-stone-border)] rounded-full px-3.5 flex items-center justify-between text-sm transition-colors hover:bg-[var(--color-paper-mist)] bg-[var(--bg-header)] text-[var(--color-ash-gray)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-cyan-signal)] focus-visible:outline-offset-2"
        >
          <div className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5" />
            <span>Search documents, templates…</span>
          </div>
          <div className="flex items-center gap-0.5 border border-[var(--color-stone-border)] rounded px-1.5 py-0.5 text-xs font-mono">
            <Command className="w-3 h-3" />
            <span>K</span>
          </div>
        </button>
      </div>

      {/* Right Actions: Theme Toggle & User Profile */}
      <div className="flex items-center space-x-3">
        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          className="w-8 h-8 rounded-md border border-[var(--color-stone-border)] flex items-center justify-center transition-colors hover:bg-[var(--color-paper-mist)] text-[var(--color-warm-gray)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-cyan-signal)] focus-visible:outline-offset-2 cursor-pointer"
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
            className="w-8 h-8 rounded-md border border-[var(--color-stone-border)] flex items-center justify-center relative transition-colors hover:bg-[var(--color-paper-mist)] text-[var(--color-warm-gray)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-cyan-signal)] focus-visible:outline-offset-2 cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full font-bold text-[10px] flex items-center justify-center ring-2 ring-white dark:ring-[#27241d]" style={{ backgroundColor: 'var(--color-cyan-signal)', color: '#fff' }}>
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown */}
          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 border border-[var(--color-ash)] rounded-xl shadow-none z-50 overflow-hidden divide-y divide-[var(--color-ash)] bg-[var(--color-canvas-white)] text-[var(--color-charcoal)]">
              <div className="p-3.5 flex items-center justify-between bg-[var(--color-paper-mist)]">
                <div className="flex items-center space-x-2">
                  <Bell className="w-3.5 h-3.5 text-[var(--color-graphite)]" />
                  <span className="font-semibold text-xs">Notifications</span>
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 text-[9px] bg-[var(--color-soft-mint)] text-[var(--color-vivid-green)] font-semibold rounded-full border border-[var(--color-ash)]">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={clearAllNotifications}
                    className="text-[10px] text-[var(--color-fog)] hover:text-[var(--color-charcoal)] transition-colors"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-[var(--color-ash)] bg-[var(--color-canvas-white)]">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-[var(--color-fog)] text-xs font-light">No notifications yet</div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        markNotificationRead(n.id);
                        if (n.linkId) {
                          if (n.type === 'client_request') {
                            navigate('/partner/client-requests');
                          } else if (n.type === 'review' || n.type === 'approval' || n.type === 'rejection') {
                            setSelectedDocumentId(n.linkId);
                            setActiveTab('documents');
                          } else if (n.type === 'customization') {
                            setActiveTab('template_studio');
                          } else {
                            setActiveTab('workflow');
                          }
                        }
                        setShowNotifications(false);
                      }}
                      className={`p-3.5 hover:bg-[var(--color-paper-mist)] cursor-pointer transition-colors ${
                        !n.read ? 'bg-[var(--color-paper-mist)] border-l-2 border-[var(--color-electric-blue)]' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between mb-1">
                        <span className="text-xs font-semibold">{n.title}</span>
                        <span className="text-[9px] text-[var(--color-fog)]">{n.timestamp}</span>
                      </div>
                      <p className="text-[11px] text-[var(--color-steel)] leading-normal font-light">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu & Logout */}
        <div className="relative">
          <button
            onClick={() => setShowUserDropdown(!showUserDropdown)}
            className="flex items-center space-x-2 p-1 rounded-full transition-colors hover:bg-[var(--color-paper-mist)]"
            aria-label="User Account Menu"
          >
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-7 h-7 rounded-full border border-[var(--color-ash)] object-cover"
            />
            <div className="text-left hidden sm:block">
              <p className="text-xs font-semibold leading-none">{currentUser.name}</p>
              <p className="text-[10px] text-[var(--color-fog)] font-bold uppercase tracking-wider mt-0.5">
                {currentUser.role === 'boss' ? 'Partner' : 'Lawyer'}
              </p>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[var(--color-fog)]" />
          </button>

          {/* Account menu */}
          {showUserDropdown && (
            <div className="absolute right-0 mt-2 w-64 border border-[var(--color-ash)] rounded-xl shadow-none z-50 overflow-hidden divide-y divide-[var(--color-ash)] bg-[var(--color-canvas-white)] text-[var(--color-charcoal)]">
              <div className="p-3 bg-[var(--color-paper-mist)]">
                <p className="text-xs font-semibold">{currentUser.name}</p>
                <p className="text-[10px] text-[var(--color-fog)]">{currentUser.email}</p>
                <p className="mt-1 text-[10px] font-bold text-[var(--color-fog)] uppercase tracking-wider">
                  {currentUser.role === 'boss' ? 'Partner' : 'Lawyer'}
                </p>
              </div>

              <div className="p-2 bg-[var(--color-paper-mist)]">
                <button
                  onClick={logout}
                  className="w-full p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-lg text-sm font-semibold flex items-center justify-center space-x-2 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

    </header>
  );
};
