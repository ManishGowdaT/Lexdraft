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
  Briefcase,
  X,
  MousePointer2,
  Truck,
  Inbox,
} from 'lucide-react';

type NavItem = {
  id: NavTab;
  label: string;
  icon: React.FC<{ className?: string }>;
  badge?: number;
  badgeType?: 'neutral' | 'urgent';
  bossOnly?: boolean;
};

type NavGroup = {
  label: string;
  items: NavItem[];
};

export const Sidebar: React.FC<{ isOpen?: boolean; onClose?: () => void }> = ({ isOpen = false, onClose }) => {
  const {
    currentUser,
    activeTab,
    setActiveTab,
    setSelectedDocumentId,
    setSelectedTemplateId,
    templates,
    documents,
    tasks,
  } = useApp();

  const isBoss = currentUser.role === 'boss';

  const pendingCustomizationsCount = templates.reduce((acc, t) => {
    return acc + (t.pendingCustomizations?.filter(c => c.status === 'pending').length || 0);
  }, 0);

  const activeTasks = tasks.filter(t => t.status !== 'completed').length;

  const navGroups: NavGroup[] = [
    {
      label: isBoss ? 'WORKSPACE' : 'MY WORK',
      items: [
        { id: 'boss_dashboard', label: 'Partner Dashboard', icon: LayoutDashboard, bossOnly: true },
        { id: 'lawyer_workbench', label: 'Lawyer Workbench', icon: Briefcase, bossOnly: true, badge: activeTasks || undefined, badgeType: 'urgent' },
        { id: 'client_requests', label: 'Client Requests', icon: Inbox, bossOnly: true },
        { id: 'employee_dashboard', label: 'My Workbench', icon: Briefcase },
      ],
    },
    {
      label: isBoss ? 'DOCUMENTS' : 'DRAFTING',
      items: [
        { id: 'document_generator', label: 'Document Generator', icon: PlusCircle },
        { id: 'documents', label: 'Document Vault', icon: FileText, badge: documents.length, badgeType: 'neutral' },
        { id: 'payments_delivery', label: 'Payments & Delivery', icon: Truck },
      ],
    },
    {
      label: isBoss ? 'OPERATIONS' : 'WORKFLOW & RESOURCES',
      items: [
        { id: 'workflow', label: 'Workflow Kanban', icon: Kanban, badge: activeTasks || undefined, badgeType: 'urgent' },
        {
          id: 'template_studio',
          label: isBoss ? 'Template Checker' : 'Template Studio',
          icon: Wand2,
          badge: isBoss && pendingCustomizationsCount > 0 ? pendingCustomizationsCount : undefined,
          badgeType: 'urgent',
        },
      ],
    },
    {
      label: isBoss ? 'ADMIN' : 'ACTIVITY',
      items: [
        { id: 'activity', label: isBoss ? 'Activity Logs' : 'My Activity', icon: History },
        { id: 'analytics', label: 'Firm Analytics', icon: BarChart3, bossOnly: true },
        { id: 'settings', label: 'Settings & Team', icon: Settings, bossOnly: true },
      ],
    },
  ];

  const handleNav = (id: NavTab) => {
    if (id === 'documents') {
      setSelectedDocumentId(null);
    }
    if (id === 'document_generator') {
      setSelectedTemplateId(null);
    }
    setActiveTab(id);
    if (onClose) onClose();
  };

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 w-[256px] bg-white dark:bg-slate-950 border-r border-[#e5e5e5] dark:border-slate-800 px-3.5 py-4 flex flex-col shrink-0 select-none transition-transform duration-200 ease-in-out md:relative md:z-auto ${
        isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
      }`}
    >
      {/* Mobile close bar */}
      {onClose && (
        <div className="flex items-center justify-between pb-3 mb-1 border-b border-[#e5e5e5] dark:border-slate-800 md:hidden">
          <span className="text-xs font-semibold text-[#737373] uppercase tracking-wider">Navigation</span>
          <button
            onClick={onClose}
            aria-label="Close navigation"
            className="p-1 rounded-md hover:bg-[#f5f5f5] dark:hover:bg-slate-800 text-[#737373] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Nav groups */}
      <nav className="flex-1 overflow-y-auto pt-1 pb-3 space-y-5" aria-label="Primary navigation">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter(item => !item.bossOnly || isBoss);
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.label}>
              {/* Group label */}
              <p className="px-2.5 mb-1.5 text-[11px] font-medium uppercase tracking-[0.05em] text-[#a3a3a3] dark:text-slate-500">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {visibleItems.map(item => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  const isUrgent = item.badgeType === 'urgent';

                  return (
                    <button
                      key={item.id}
                      onClick={() => handleNav(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`group w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors duration-150 cursor-pointer text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2563eb] ${
                        isActive
                          ? 'bg-[#dbeaff] dark:bg-blue-950/70 text-[#171717] dark:text-blue-100 font-semibold'
                          : 'text-[#404040] dark:text-slate-300 hover:bg-[#f5f5f5] dark:hover:bg-slate-900 hover:text-[#171717] dark:hover:text-slate-100'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive
                            ? 'text-[#2563eb] dark:text-blue-400'
                            : 'text-[#737373] dark:text-slate-400 group-hover:text-[#404040] dark:group-hover:text-slate-200'
                        }`}
                      />
                      <span className="flex-1 leading-tight">{item.label}</span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-full leading-none shrink-0 ml-auto ${
                            isUrgent
                              ? 'bg-[#fee2e2] text-[#dc2626] dark:bg-rose-950/60 dark:text-rose-300 font-semibold'
                              : 'bg-[#f5f5f5] text-[#525252] dark:bg-slate-800 dark:text-slate-300'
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
          );
        })}
        {isBoss && (
          <button
            type="button"
            onClick={() => {
              setActiveTab('template_studio');
              window.dispatchEvent(new Event('lexdraft:open-manual-docx'));
              if (onClose) onClose();
            }}
            className="group w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium text-left text-[#404040] dark:text-slate-300 hover:bg-[#f5f5f5] dark:hover:bg-slate-900 hover:text-[#171717] dark:hover:text-slate-100 transition-colors"
          >
            <MousePointer2 className="w-4 h-4 shrink-0 text-[#737373] dark:text-slate-400 group-hover:text-[#404040] dark:group-hover:text-slate-200" />
            <span className="leading-tight">Manual DOCX selection</span>
          </button>
        )}
      </nav>

      {/* Bottom User Card */}
      <div className="pt-3 mt-auto border-t border-[#e5e5e5] dark:border-slate-800">
        <div className="p-3 rounded-xl bg-[#fafafa] dark:bg-slate-900 border border-[#e5e5e5] dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-medium text-[#171717] dark:text-slate-100 truncate leading-snug">
              {currentUser.name || (isBoss ? 'Senior Partner' : 'Associate Lawyer')}
            </span>
            <span className="text-xs text-[#737373] dark:text-slate-400 truncate">
              {isBoss ? 'Senior Partner' : 'Associate Lawyer'}
            </span>
          </div>
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#f5f5f5] text-[#404040] dark:bg-slate-800 dark:text-slate-200 border border-[#e5e5e5] dark:border-slate-700 shrink-0">
            {isBoss ? 'Partner' : 'Lawyer'}
          </span>
        </div>
      </div>
    </aside>
  );
};
