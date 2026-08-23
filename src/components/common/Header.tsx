import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Scale,
  Search,
  Command,
  Bell,
  CheckCircle,
  ChevronDown,
  ShieldCheck,
  Briefcase,
  Sun,
  Moon,
  LogOut,
  Menu
} from 'lucide-react';

export const Header: React.FC<{ onToggleMobileSidebar?: () => void }> = ({ onToggleMobileSidebar }) => {
  const {
    currentUser,
    users,
    organization,
    notifications,
    theme,
    toggleTheme,
    logout,
    switchUser,
    setIsCommandPaletteOpen,
    setActiveTab,
    setSelectedDocumentId,
    markNotificationRead,
    clearAllNotifications
  } = useApp();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);

  const [switchingUser, setSwitchingUser] = useState<any | null>(null);
  const [switchEmail, setSwitchEmail] = useState('');
  const [switchPassword, setSwitchPassword] = useState('');
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [switchLoading, setSwitchLoading] = useState(false);

  const handleSwitchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSwitchError(null);
    setSwitchLoading(true);
    try {
      const success = await switchUser(switchEmail, switchPassword);
      if (success) {
        setSwitchingUser(null);
        setSwitchPassword('');
      }
    } catch (err: any) {
      setSwitchError(err.message || 'Invalid email or password.');
    } finally {
      setSwitchLoading(false);
    }
  };

  const unreadCount = notifications.filter(n => !n.read).length;
  const isDark = theme === 'dark';

  return (
    <header className="h-16 border-b border-[var(--color-ash)] px-6 flex items-center justify-between sticky top-0 z-30 transition-all bg-[var(--color-canvas-white)] text-[var(--color-charcoal)]">
      {/* Left: Hamburger menu (mobile) + Brand & Workspace */}
      <div className="flex items-center space-x-2">
        <button
          onClick={onToggleMobileSidebar}
          className="p-2 mr-1 rounded-[var(--radius-buttons)] md:hidden block transition-colors hover:bg-[var(--color-paper-mist)] text-[var(--color-charcoal)]"
          title="Toggle Navigation Menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div 
          className="flex items-center space-x-3 cursor-pointer" 
          onClick={() => setActiveTab(currentUser.role === 'boss' ? 'boss_dashboard' : 'employee_dashboard')}
        >
          <div className="w-8 h-8 rounded-lg bg-[var(--color-midnight-ink)] dark:bg-[var(--color-canvas-white)] dark:border dark:border-[var(--color-ash)] flex items-center justify-center transition-transform hover:scale-105">
            <Scale className="w-4 h-4 text-[var(--color-canvas-white)] dark:text-[var(--color-midnight-ink)] stroke-[2]" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-sohne font-bold text-base tracking-tight">
                Lex<span className="serif-display font-medium italic text-[var(--color-electric-blue)]">Draft</span>
              </span>
              <span className="px-1.5 py-0.5 text-[9px] font-medium bg-[var(--color-paper-mist)] border border-[var(--color-ash)] text-[var(--color-steel)] rounded-full uppercase tracking-wider">
                SaaS
              </span>
            </div>
            <p className="text-[10px] text-[var(--color-fog)] font-medium tracking-wide uppercase">{organization.name}</p>
          </div>
        </div>
      </div>

      {/* Center: Command Palette Trigger & Search (Dub Outlined Action style) */}
      <div className="flex-1 max-w-sm mx-8 hidden md:block">
        <button
          onClick={() => setIsCommandPaletteOpen(true)}
          className="w-full h-9 border border-[var(--color-ash)] rounded-[var(--radius-inputs)] px-3.5 flex items-center justify-between text-xs transition-all duration-150 group bg-[var(--color-canvas-white)] hover:bg-[var(--color-paper-mist)] text-[var(--color-fog)]"
        >
          <div className="flex items-center space-x-2">
            <Search className="w-3.5 h-3.5 text-[var(--color-fog)] group-hover:text-[var(--color-charcoal)] transition-colors" />
            <span className="font-sohne font-light">Search templates, vault, logs...</span>
          </div>
          <div className="flex items-center space-x-1 border border-[var(--color-ash)] bg-[var(--color-paper-mist)] rounded px-1.5 py-0.5 text-[10px] font-mono text-[var(--color-fog)]">
            <Command className="w-2.5 h-2.5" />
            <span>K</span>
          </div>
        </button>
      </div>

      {/* Right Actions: Role Switcher, Theme Toggle & User Profile */}
      <div className="flex items-center space-x-3">
        {/* Quick Role Switcher Pills */}
        <div className="hidden lg:flex items-center p-0.5 rounded-full border border-[var(--color-ash)] bg-[var(--color-paper-mist)]">
          <button
            onClick={() => {
              if (currentUser.role === 'boss') return;
              const target = users.find(u => u.role === 'boss') || { name: 'Senior Partner', email: 'partner@apexlegal.in', role: 'boss', avatar: 'https://ui-avatars.com/api/?name=Partner' };
              setSwitchingUser(target);
              setSwitchEmail(target.email);
              setSwitchPassword('');
              setSwitchError(null);
            }}
            className={`px-3 py-1 rounded-full text-[11px] font-medium flex items-center space-x-1 transition-all ${
              currentUser.role === 'boss'
                ? 'bg-[var(--color-midnight-ink)] text-[var(--color-canvas-white)] shadow-sm'
                : 'text-[var(--color-fog)] hover:text-[var(--color-charcoal)] cursor-pointer'
            }`}
          >
            <ShieldCheck className="w-3 h-3" />
            <span>Partner</span>
          </button>
          <button
            onClick={() => {
              if (currentUser.role === 'employee') return;
              const target = users.find(u => u.role === 'employee') || { name: 'Associate Lawyer', email: 'lawyer@apexlegal.in', role: 'employee', avatar: 'https://ui-avatars.com/api/?name=Lawyer' };
              setSwitchingUser(target);
              setSwitchEmail(target.email);
              setSwitchPassword('');
              setSwitchError(null);
            }}
            className={`px-3 py-1 rounded-full text-[11px] font-medium flex items-center space-x-1 transition-all ${
              currentUser.role === 'employee'
                ? 'bg-[var(--color-midnight-ink)] text-[var(--color-canvas-white)] shadow-sm'
                : 'text-[var(--color-fog)] hover:text-[var(--color-charcoal)] cursor-pointer'
            }`}
          >
            <Briefcase className="w-3 h-3" />
            <span>Lawyer</span>
          </button>
        </div>

        {/* Theme Switcher Button */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-[var(--radius-buttons)] border border-[var(--color-ash)] bg-[var(--color-canvas-white)] hover:bg-[var(--color-paper-mist)] text-[var(--color-charcoal)] transition-colors"
          title={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
        >
          {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        {/* Notifications Drawer Toggle */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="w-9 h-9 rounded-[var(--radius-buttons)] border border-[var(--color-ash)] bg-[var(--color-canvas-white)] hover:bg-[var(--color-paper-mist)] flex items-center justify-center relative transition-colors text-[var(--color-charcoal)]"
          >
            <Bell className="w-3.5 h-3.5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[var(--color-tangerine)] text-white font-bold text-[8px] flex items-center justify-center ring-2 ring-[var(--color-canvas-white)]">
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
                          if (n.type === 'review' || n.type === 'approval' || n.type === 'rejection') {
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
                        !n.read ? 'bg-[var(--color-paper-mist)]/50' : ''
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
          >
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-7 h-7 rounded-full border border-[var(--color-ash)] object-cover"
            />
            <div className="text-left hidden sm:block">
              <p className="text-[11px] font-semibold leading-none">{currentUser.name}</p>
              <p className="text-[8px] text-[var(--color-fog)] font-bold uppercase tracking-wider mt-0.5">
                {currentUser.role === 'boss' ? 'Partner' : 'Lawyer'}
              </p>
            </div>
            <ChevronDown className="w-3 h-3 text-[var(--color-fog)]" />
          </button>

          {/* User Switcher Dropdown */}
          {showUserDropdown && (
            <div className="absolute right-0 mt-2 w-64 border border-[var(--color-ash)] rounded-xl shadow-none z-50 overflow-hidden divide-y divide-[var(--color-ash)] bg-[var(--color-canvas-white)] text-[var(--color-charcoal)]">
              <div className="p-3 bg-[var(--color-paper-mist)]">
                <p className="text-[10px] font-bold text-[var(--color-fog)] uppercase tracking-wider">Switch Account</p>
                <p className="text-[10px] text-[var(--color-slate)] font-light">Test partner vs lawyer features</p>
              </div>

              <div className="p-1.5 space-y-1">
                {users.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => {
                      if (currentUser.id === u.id) {
                        setShowUserDropdown(false);
                        return;
                      }
                      setSwitchingUser(u);
                      setSwitchEmail(u.email);
                      setSwitchPassword('');
                      setSwitchError(null);
                      setShowUserDropdown(false);
                    }}
                    className={`w-full text-left p-2 rounded-lg flex items-center justify-between transition-colors ${
                      currentUser.id === u.id
                        ? 'bg-[var(--color-paper-mist)] border border-[var(--color-ash)]'
                        : 'hover:bg-[var(--color-paper-mist)]'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5">
                      <img src={u.avatar} alt={u.name} className="w-6 h-6 rounded-full object-cover" />
                      <div>
                        <p className="text-xs font-semibold">{u.name}</p>
                        <p className="text-[9px] text-[var(--color-fog)] capitalize">{u.role === 'boss' ? 'Senior Partner' : 'Associate Lawyer'}</p>
                      </div>
                    </div>
                    {currentUser.id === u.id && (
                      <CheckCircle className="w-3.5 h-3.5 text-[var(--color-slate)]" />
                    )}
                  </button>
                ))}
              </div>

              <div className="p-2 bg-[var(--color-paper-mist)]">
                <button
                  onClick={logout}
                  className="w-full p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-lg text-xs font-semibold flex items-center justify-center space-x-2 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out to Landing Page</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Switch Account Auth Modal */}
      {switchingUser && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md border border-[var(--color-ash)] rounded-xl bg-[var(--color-canvas-white)] text-[var(--color-charcoal)] p-6 space-y-6 animate-page-fade">
            <div className="flex items-center justify-between border-b border-[var(--color-ash)] pb-3">
              <div className="flex items-center space-x-2">
                <Scale className="w-4 h-4 text-[var(--color-graphite)]" />
                <h3 className="text-base font-semibold serif-heading">
                  Switch Account
                </h3>
              </div>
              <button 
                onClick={() => setSwitchingUser(null)} 
                className="text-[var(--color-fog)] hover:text-[var(--color-charcoal)] p-1 cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[var(--color-paper-mist)] border border-[var(--color-ash)] flex items-center space-x-3">
              <img src={switchingUser.avatar} className="w-10 h-10 rounded-full object-cover border border-[var(--color-ash)]" alt="" />
              <div className="text-left">
                <p className="text-sm font-semibold">{switchingUser.name}</p>
                <p className="text-[10px] text-[var(--color-fog)] capitalize">{switchingUser.role === 'boss' ? 'Senior Partner' : 'Associate Lawyer'}</p>
              </div>
            </div>

            {switchError && (
              <div className="p-3 bg-rose-500/10 text-rose-600 border border-rose-500/20 text-xs rounded-lg font-medium text-left">
                {switchError}
              </div>
            )}

            <form onSubmit={handleSwitchSubmit} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-[var(--color-fog)] uppercase tracking-wider block mb-1 text-left">Firm Email Address</label>
                <input
                  type="email"
                  required
                  value={switchEmail}
                  onChange={(e) => setSwitchEmail(e.target.value)}
                  className="w-full input-field text-xs font-mono"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-[var(--color-fog)] uppercase tracking-wider block mb-1 text-left">Password</label>
                <input
                  type="password"
                  required
                  placeholder="Enter account password"
                  value={switchPassword}
                  onChange={(e) => setSwitchPassword(e.target.value)}
                  className="w-full input-field text-xs font-mono"
                />
              </div>

              <div className="flex gap-3 pt-2 border-t border-[var(--color-ash)]">
                <button
                  type="button"
                  onClick={() => setSwitchingUser(null)}
                  className="flex-1 btn-ghost text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={switchLoading}
                  className="flex-1 btn-filled text-xs"
                >
                  {switchLoading ? 'Authenticating...' : 'Sign In'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
};
