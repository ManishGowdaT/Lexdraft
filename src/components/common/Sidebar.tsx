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
  X
} from 'lucide-react';

type NavItem = {
  id: NavTab;
  label: string;
  icon: React.FC<{ className?: string; style?: React.CSSProperties }>;
  badge?: number;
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
    templates,
    documents,
    tasks,
    setSelectedTaskId,
    setSelectedTemplateId,
    theme,
  } = useApp();

  const isBoss = currentUser.role === 'boss';
  const isDark = theme === 'dark';

  const canvas = isDark ? '#1c1917' : '#fafaf9';
  const border = isDark ? '#3d3631' : '#e8e6e5';
  const ink = isDark ? '#f5f0eb' : '#0c0a09';
  const warm = isDark ? '#a8a29e' : '#78716c';
  const muted = isDark ? '#78716c' : '#a8a29e';
  const cardBg = isDark ? '#27241d' : '#ffffff';

  const pendingCustomizationsCount = templates.reduce((acc, t) => {
    return acc + (t.pendingCustomizations?.filter(c => c.status === 'pending').length || 0);
  }, 0);

  const activeTasks = tasks.filter(t => t.status !== 'completed').length;

  const navGroups: NavGroup[] = [
    {
      label: 'Workspace',
      items: [
        { id: 'boss_dashboard', label: 'Partner Dashboard', icon: LayoutDashboard, bossOnly: true },
        { id: 'lawyer_workbench', label: 'Lawyer Workbench', icon: Briefcase, bossOnly: true, badge: activeTasks || undefined },
        { id: 'employee_dashboard', label: 'My Workbench', icon: Briefcase },
      ],
    },
    {
      label: 'Documents',
      items: [
        { id: 'document_generator', label: 'Document Generator', icon: PlusCircle },
        { id: 'documents', label: 'Document Vault', icon: FileText, badge: documents.length },
      ],
    },
    {
      label: 'Operations',
      items: [
        { id: 'workflow', label: 'Workflow Kanban', icon: Kanban, badge: activeTasks || undefined },
        {
          id: 'template_studio',
          label: isBoss ? 'Template Checker' : 'Template Studio',
          icon: Wand2,
          badge: isBoss && pendingCustomizationsCount > 0 ? pendingCustomizationsCount : undefined,
        },
      ],
    },
    {
      label: 'Admin',
      items: [
        { id: 'activity', label: 'Activity Logs', icon: History },
        { id: 'analytics', label: 'Firm Analytics', icon: BarChart3, bossOnly: true },
        { id: 'settings', label: 'Settings & Team', icon: Settings },
      ],
    },
  ];

  const handleNav = (id: NavTab) => {
    setActiveTab(id);
    if (onClose) onClose();
  };

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 w-56 flex flex-col shrink-0 select-none transition-transform duration-200 ease-in-out md:relative md:z-auto md:translate-x-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
      }`}
      style={{ backgroundColor: canvas, borderRight: `1px solid ${border}` }}
    >
      {/* Mobile close */}
      <div
        className="flex items-center justify-between px-4 py-3 md:hidden"
        style={{ borderBottom: `1px solid ${border}` }}
      >
        <span className="text-xs font-medium" style={{ color: warm }}>Navigation</span>
        <button
          onClick={onClose}
          aria-label="Close navigation"
          className="w-7 h-7 rounded-md flex items-center justify-center cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2d8fd4]"
          style={{ color: muted }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Nav groups */}
      <nav className="flex-1 overflow-y-auto py-3 space-y-4" aria-label="Primary navigation">
        {navGroups.map(group => {
          const visibleItems = group.items.filter(item => !item.bossOnly || isBoss);
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.label}>
              {/* Group label */}
              <p
                className="px-4 mb-1 text-[10.5px] font-semibold uppercase tracking-[0.09em]"
                style={{ color: muted }}
              >
                {group.label}
              </p>
              <div className="px-2 space-y-0.5">
                {visibleItems.map(item => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleNav(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`sidebar-nav-item w-full text-left cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2d8fd4] focus-visible:outline-offset-[-2px] ${
                        isActive ? 'active' : ''
                      }`}
                    >
                      <Icon
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: isActive ? '#2d8fd4' : muted }}
                      />
                      <span className="flex-1 leading-none">{item.label}</span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span
                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full leading-none shrink-0"
                          style={{
                            backgroundColor: isActive ? '#2d8fd4' : (isDark ? '#3d3631' : '#f0efee'),
                            color: isActive ? '#ffffff' : muted,
                            border: `1px solid ${isActive ? '#2d8fd4' : border}`,
                          }}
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
      </nav>

      {/* Role chip */}
      <div className="p-3" style={{ borderTop: `1px solid ${border}` }}>
        <div
          className="rounded-lg px-3 py-2.5 flex items-center justify-between"
          style={{ backgroundColor: cardBg, border: `1px solid ${border}` }}
        >
          <span className="text-[12px]" style={{ color: warm }}>
            {isBoss ? 'Senior Partner' : 'Associate Lawyer'}
          </span>
          <span
            className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
            style={{
              backgroundColor: isBoss ? '#dbeafe' : '#e0f2fe',
              color: '#2d8fd4',
            }}
          >
            {isBoss ? 'Partner' : 'Lawyer'}
          </span>
        </div>
      </div>
    </aside>
  );
};
