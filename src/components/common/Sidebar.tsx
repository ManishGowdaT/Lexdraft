import React from 'react';
import { useApp, NavTab } from '../../context/AppContext';
import {
  LayoutDashboard,
  FileText,
  Wand2,
  Kanban,
  History,
  BarChart3,
  Settings,
  PlusCircle,
  Briefcase
} from 'lucide-react';

export const Sidebar: React.FC<{ isOpen?: boolean; onClose?: () => void }> = ({ isOpen = false, onClose }) => {
  const {
    currentUser,
    activeTab,
    setActiveTab,
    templates,
    documents,
    tasks,
    theme,
    setSelectedTaskId,
    setSelectedTemplateId
  } = useApp();

  const isBoss = currentUser.role === 'boss';
  const isDark = theme === 'dark';

  const pendingCustomizationsCount = templates.reduce((acc, t) => {
    return acc + (t.pendingCustomizations?.filter(c => c.status === 'pending').length || 0);
  }, 0);

  const navItems: { id: NavTab; label: string; icon: React.FC<{ className?: string }>; badge?: number; bossOnly?: boolean }[] = [
    {
      id: 'boss_dashboard',
      label: 'Partner Dashboard',
      icon: LayoutDashboard,
      bossOnly: true
    },
    {
      id: 'lawyer_workbench',
      label: 'Lawyer Workbench',
      icon: Briefcase,
      bossOnly: true,
      badge: tasks.filter(t => t.status !== 'completed').length || undefined
    },
    {
      id: 'employee_dashboard',
      label: 'My Workbench',
      icon: Briefcase
    },
    {
      id: 'document_generator',
      label: 'Document Generator',
      icon: PlusCircle
    },
    {
      id: 'documents',
      label: 'Document Vault & Editor',
      icon: FileText,
      badge: documents.length
    },
    {
      id: 'workflow',
      label: 'Workflow Kanban',
      icon: Kanban,
      badge: tasks.filter(t => t.status !== 'completed').length
    },
    {
      id: 'template_studio',
      label: isBoss ? 'Template Checker & Updater' : 'Template Studio & Customization',
      icon: Wand2,
      badge: isBoss && pendingCustomizationsCount > 0 ? pendingCustomizationsCount : undefined
    },
    {
      id: 'activity',
      label: 'Activity & Audit Logs',
      icon: History
    },
    {
      id: 'analytics',
      label: 'Firm Analytics',
      icon: BarChart3,
      bossOnly: true
    },
    {
      id: 'settings',
      label: 'Settings & Team',
      icon: Settings
    }
  ];

  return (
    <aside className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-[var(--color-ash)] flex flex-col justify-between shrink-0 select-none min-h-screen md:min-h-[calc(100vh-4rem)] bg-[var(--color-canvas-white)] text-[var(--color-charcoal)] transition-transform duration-200 ease-in-out md:relative md:z-auto md:translate-x-0 ${
      isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
    }`}>
      <div className="p-4 space-y-6">
        {/* Quick Launch Button */}
        <button
          onClick={() => {
            setSelectedTaskId(null);
            setSelectedTemplateId(null);
            setActiveTab('document_generator');
            if (onClose) onClose();
          }}
          className="w-full btn-filled rounded-full flex items-center justify-center space-x-2 shadow-sm"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          <span>New AI Document</span>
        </button>

        {/* Primary Navigation */}
        <div className="space-y-1">
          <p className="px-3 text-[9px] font-bold text-[var(--color-fog)] uppercase tracking-widest mb-3">
            {isBoss ? 'Senior Partner Menu' : 'Associate Lawyer Menu'}
          </p>

          {navItems
            .filter(item => !item.bossOnly || isBoss)
            .map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    if (onClose) onClose();
                  }}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg text-xs font-medium flex items-center justify-between transition-all duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-[#dbeaff] dark:bg-[var(--color-deep-sapphire)] text-[var(--color-charcoal)] font-semibold border border-[var(--color-ash)] shadow-none'
                      : 'text-[var(--color-slate)] hover:text-[var(--color-charcoal)] hover:bg-[var(--color-paper-mist)]'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-[var(--color-electric-blue)]' : 'text-[var(--color-graphite)]'}`} />
                    <span className="font-sohne">{item.label}</span>
                  </div>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`px-2 py-0.5 text-[9px] font-semibold rounded-full leading-none ${
                        isActive
                          ? 'bg-[var(--color-midnight-ink)] text-[var(--color-canvas-white)]'
                          : 'bg-[var(--color-paper-mist)] text-[var(--color-fog)] border border-[var(--color-ash)]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
        </div>
      </div>

      {/* Role Permissions Card */}
      <div className="p-4 m-4 rounded-xl bg-[var(--color-paper-mist)] border border-[var(--color-ash)] text-[var(--color-charcoal)]">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-bold text-[var(--color-steel)] uppercase tracking-wider">Workspace Mode</span>
          <span className="text-[9px] px-2 py-0.5 rounded-full font-semibold uppercase tracking-wider bg-[var(--color-soft-mint)] text-[var(--color-vivid-green)] border border-[var(--color-ash)]">
            {isBoss ? 'Partner' : 'Lawyer'}
          </span>
        </div>
        <p className="text-[10px] text-[var(--color-fog)] leading-normal font-light">
          {isBoss
            ? 'Access to assignment pipelines, reviewer dashboard, and template updates.'
            : 'Access to document workbench, customization requests, and templates.'}
        </p>
      </div>
    </aside>
  );
};
