import { templateIsAllowed } from '../../shared/templateCategories';
import type { IntakePrefillReceipt } from '../../shared/clientIntake/types';
import React, { createContext, useContext, useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useLocation, useNavigate, type NavigateOptions } from 'react-router';
import {
  User,
  UserRole,
  Organization,
  Client,
  Matter,
  LegalTemplate,
  LegalDocument,
  WorkflowTask,
  ActivityLog,
  NotificationItem,
  DocumentStatus,
  TaskStatus,
  TaskPriority,
  TemplateCustomizationRequest,
  ReviewCycle
} from '../types';
import { initialUsers, initialOrganization } from '../data/initialData';
import { checkPermission, canUpdateTask } from '../utils/permissions';
import { dataRepository } from '../services/dataRepository';
import { api, broadcastAuthSessionInvalidation, getAuthEpoch, invalidateAuthSession, setAccessToken, setAuthSessionBoundary } from '../services/api';
import { initializeSessionOnce } from '../services/sessionInitialization';
import { getNavTabFromPath, getPathForTab, getSafeReturnTo, getWizardPathWithTaskId } from '../routing';
import { migrateLegacyRememberedCredentials } from '../utils/rememberedCredentials';
import { createSessionScopedSetter } from '../utils/sessionScopedState';
import { parseUserRole } from '../utils/roles';
import { AUTH_SESSION_AUTO, getAuthSessionBoundary, getAuthSessionBoundaryForPath } from '../../shared/authSessionBoundary';

export type NavTab =
  | 'boss_dashboard'
  | 'employee_dashboard'
  | 'lawyer_workbench'
  | 'template_studio'
  | 'document_generator'
  | 'house_rental_wizard'
  | 'agreement_of_sale_wizard'
  | 'release_deed_wizard'
  | 'gift_deed_wizard'
  | 'mortgage_deed_wizard'
  | 'trust_deed_wizard'
  | 'will_wizard'
  | 'lease_agreement_wizard'
  | 'special_power_of_attorney_wizard'
  | 'template_partner_review'
  | 'documents'
  | 'payments_delivery'
  | 'document_editor'
  | 'workflow'
  | 'activity'
  | 'analytics'
  | 'settings'
  | 'client_requests';

const WIZARD_TABS = new Set<NavTab>([
  'house_rental_wizard', 'agreement_of_sale_wizard', 'release_deed_wizard', 'gift_deed_wizard',
  'mortgage_deed_wizard', 'trust_deed_wizard', 'will_wizard', 'lease_agreement_wizard',
  'special_power_of_attorney_wizard',
]);

interface AppContextType {
  // Auth
  isAuthenticated: boolean;
  isAuthChecking: boolean;
  isLoggingOut: boolean;
  currentUser: User;
  users: User[];
  updateUserActionPermissions: (userId: string, permissions: { canInviteClients: boolean; canDownloadDocuments: boolean }) => Promise<User | null>;
  removeOrganizationLawyer: (userId: string) => Promise<boolean>;
  organization: Organization;
  updateLawyerLimit: (lawyerLimit: number) => Promise<Organization | null>;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  isCommandPaletteOpen: boolean;
  setIsCommandPaletteOpen: (open: boolean) => void;
  toast: { message: string; type: 'success' | 'info' | 'warning' | 'error' } | null;
  showToast: (message: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
  login: (email: string, password: string) => Promise<UserRole | null>;
  logout: () => Promise<void>;

  // Domain State
  clients: Client[];
  matters: Matter[];
  templates: LegalTemplate[];
  documents: LegalDocument[];
  tasks: WorkflowTask[];
  activityLogs: ActivityLog[];
  notifications: NotificationItem[];
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  selectedTemplateId: string | null;
  setSelectedTemplateId: (id: string | null) => void;
  selectedDocumentId: string | null;
  setSelectedDocumentId: (id: string | null) => void;
  selectDocument: (id: string | null) => Promise<void>;
  refreshDocuments: () => Promise<void>;
  selectedTaskId: string | null;
  setSelectedTaskId: (id: string | null) => void;

  // Client & Matter Actions
  createClient: (name: string, email: string, phone: string) => Promise<Client | null>;
  updateClient: (id: string, updates: Partial<{ name: string; contactEmail: string; contactPhone: string }>) => Promise<Client | null>;
  createMatter: (clientId: string, title: string, matterCode: string) => Promise<Matter | null>;

  // Template Actions & Customizations
  createTemplate: (template: Omit<LegalTemplate, 'id' | 'createdAt' | 'updatedAt' | 'usageCount' | 'versionHistory' | 'status'>) => Promise<LegalTemplate | null>;
  updateTemplate: (id: string, updates: Partial<LegalTemplate>) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  refreshTemplates: (status?: 'all' | 'active' | 'inactive') => Promise<void>;
  requestTemplateCustomization: (templateId: string, customVariables: any[], reason: string) => Promise<void>;
  approveTemplateCustomization: (customizationId: string) => Promise<void>;
  rejectTemplateCustomization: (customizationId: string) => Promise<void>;

  // Document Actions
  generateDocument: (templateId: string, clientId: string, matterId: string, variables: Record<string, string>, priority?: TaskPriority, dueDate?: string, taskId?: string, templateVersion?: string, language?: string, translationSnapshot?: any, intakePrefill?: IntakePrefillReceipt) => Promise<LegalDocument | null>;
  saveDocumentDraft: (id: string, content: string, variables: Record<string, string>, changeDescription?: string, pageSetup?: import('../../shared/pageSetup').PageSetup) => Promise<boolean>;
  restoreDocumentVersion: (documentId: string, versionNumber: number) => Promise<void>;
  submitDocumentForReview: (id: string) => Promise<boolean>;
  approveDocument: (id: string, reviewNotes?: string) => Promise<void>;
  rejectDocument: (id: string, reviewNotes?: string) => Promise<void>;
  deleteDocument: (id: string) => Promise<void>;
  addInlineComment: (documentId: string, selectedText: string, commentText: string, parentCommentId?: string | null) => Promise<void>;
  renewDocument: (id: string) => Promise<void>;

  assignTask: (task: Omit<WorkflowTask, 'id' | 'createdAt' | 'updatedAt' | 'assignedById' | 'assignedByName' | 'status' | 'templateName' | 'assigneeName' | 'assigneeAvatar'>) => Promise<WorkflowTask | null>;
  updateTaskStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  sendAgreementToClient: (taskId: string, documentId?: string) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  markDocumentDelivered: (documentId: string) => Promise<void>;

  // Notifications
  markNotificationRead: (id: string) => Promise<void>;
  clearAllNotifications: () => Promise<void>;

  // AI Assistance Simulations
  simulateAIVariableExtraction: (rawText: string) => Promise<{ title: string; category: LegalTemplate['category']; variables: any[]; templateHtml: string }>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);
const decodeRouteId = (encodedId: string): string | null => {
  try {
    return decodeURIComponent(encodedId);
  } catch {
    return null;
  }
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);
  const authSessionGenerationRef = useRef(0);
  const renderSessionGeneration = authSessionGenerationRef.current;
  const [users, setUsersState] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User>(initialUsers[0]);
  const [organization, setOrganizationState] = useState<Organization>(initialOrganization);

  const [clients, setClientsState] = useState<Client[]>([]);
  const [matters, setMattersState] = useState<Matter[]>([]);
  const [templates, setTemplatesState] = useState<LegalTemplate[]>([]);
  const [documents, setDocumentsState] = useState<LegalDocument[]>([]);
  const [tasks, setTasksState] = useState<WorkflowTask[]>([]);
  const [activityLogs, setActivityLogsState] = useState<ActivityLog[]>([]);
  const [notifications, setNotificationsState] = useState<NotificationItem[]>([]);

  // State updater closures retain the account generation they were created for.
  // Async responses from a previous account therefore cannot commit after logout
  // or account switching invalidates that generation.
  const setUsers = useMemo(() => createSessionScopedSetter(setUsersState, renderSessionGeneration, authSessionGenerationRef), [renderSessionGeneration]);
  const setOrganization = useMemo(() => createSessionScopedSetter(setOrganizationState, renderSessionGeneration, authSessionGenerationRef), [renderSessionGeneration]);
  const setClients = useMemo(() => createSessionScopedSetter(setClientsState, renderSessionGeneration, authSessionGenerationRef), [renderSessionGeneration]);
  const setMatters = useMemo(() => createSessionScopedSetter(setMattersState, renderSessionGeneration, authSessionGenerationRef), [renderSessionGeneration]);
  const setTemplates = useMemo(() => createSessionScopedSetter(setTemplatesState, renderSessionGeneration, authSessionGenerationRef), [renderSessionGeneration]);
  const setDocuments = useMemo(() => createSessionScopedSetter(setDocumentsState, renderSessionGeneration, authSessionGenerationRef), [renderSessionGeneration]);
  const setTasks = useMemo(() => createSessionScopedSetter(setTasksState, renderSessionGeneration, authSessionGenerationRef), [renderSessionGeneration]);
  const setActivityLogs = useMemo(() => createSessionScopedSetter(setActivityLogsState, renderSessionGeneration, authSessionGenerationRef), [renderSessionGeneration]);
  const setNotifications = useMemo(() => createSessionScopedSetter(setNotificationsState, renderSessionGeneration, authSessionGenerationRef), [renderSessionGeneration]);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('lexdraft_theme');
    return saved ? JSON.parse(saved) : 'light';
  });
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'warning' | 'error' } | null>(null);

  // The URL is the source of truth for the active view. Wizard-local steps remain
  // internal to each wizard and do not create browser-history entries.
  const activeTab = useMemo(
    () => getNavTabFromPath(location.pathname) ?? (currentUser.role === 'boss' ? 'boss_dashboard' : 'employee_dashboard'),
    [location.pathname, currentUser.role],
  );
  const [selectedTemplateId, setSelectedTemplateIdState] = useState<string | null>(() => {
    const match = location.pathname.match(/^\/template-studio\/review\/([^/]+)$/);
    return match ? decodeRouteId(match[1]) : null;
  });
  const [selectedDocumentId, setSelectedDocumentIdState] = useState<string | null>(() => {
    const match = location.pathname.match(/^\/document-vault\/([^/]+)(?:\/edit)?$/);
    return match ? decodeRouteId(match[1]) : null;
  });
  const [selectedTaskId, setSelectedTaskIdState] = useState<string | null>(() => new URLSearchParams(location.search).get('taskId'));
  const selectedTemplateIdRef = useRef(selectedTemplateId);
  const selectedDocumentIdRef = useRef(selectedDocumentId);
  const selectedTaskIdRef = useRef(selectedTaskId);
  const initialLocationRef = useRef({ pathname: location.pathname, search: location.search });
  const hasPendingDocumentRouteRef = useRef(false);
  const currentUrlRef = useRef(`${location.pathname}${location.search}`);

  const navigateTo = useCallback((to: string, options?: NavigateOptions) => {
    if (currentUrlRef.current === to) return;
    currentUrlRef.current = to;
    navigate(to, options);
  }, [navigate]);

  useEffect(() => {
    currentUrlRef.current = `${location.pathname}${location.search}`;
  }, [location.pathname, location.search]);

  const setSelectedTemplateId = (id: string | null) => {
    if (renderSessionGeneration !== authSessionGenerationRef.current) return;
    selectedTemplateIdRef.current = id;
    setSelectedTemplateIdState(id);
    if (getNavTabFromPath(location.pathname) === 'template_partner_review') {
      navigateTo(getPathForTab('template_partner_review', { templateId: id }), { replace: true });
    }
  };
  const setSelectedDocumentId = (id: string | null) => {
    if (renderSessionGeneration !== authSessionGenerationRef.current) return;
    selectedDocumentIdRef.current = id;
    setSelectedDocumentIdState(id);
    const tab = getNavTabFromPath(location.pathname);
    if (tab === 'documents' || tab === 'document_editor') {
      hasPendingDocumentRouteRef.current = false;
      navigateTo(getPathForTab(tab === 'document_editor' ? 'document_editor' : 'documents', { documentId: id }), { replace: true });
    } else {
      hasPendingDocumentRouteRef.current = true;
    }
  };
  const setSelectedTaskId = (id: string | null) => {
    if (renderSessionGeneration !== authSessionGenerationRef.current) return;
    selectedTaskIdRef.current = id;
    setSelectedTaskIdState(id);
    if (WIZARD_TABS.has(getNavTabFromPath(location.pathname) as NavTab)) {
      navigateTo(getWizardPathWithTaskId(location.pathname, id), { replace: true });
    }
  };
  const setActiveTab = (tab: NavTab) => {
    if (renderSessionGeneration !== authSessionGenerationRef.current) return;
    const isDocumentRoute = tab === 'documents' || tab === 'document_editor';
    const nextPath = getPathForTab(tab, {
      documentId: tab === 'document_editor' || hasPendingDocumentRouteRef.current ? selectedDocumentIdRef.current : null,
      templateId: selectedTemplateIdRef.current,
      taskId: selectedTaskIdRef.current,
    });
    hasPendingDocumentRouteRef.current = false;
    if (!isDocumentRoute) {
      selectedDocumentIdRef.current = null;
      setSelectedDocumentIdState(null);
    }
    navigateTo(nextPath);
  };

  useEffect(() => {
    const routeTab = getNavTabFromPath(location.pathname);
    const documentMatch = location.pathname.match(/^\/document-vault\/([^/]+)(?:\/edit)?$/);
    if (routeTab === 'documents' || routeTab === 'document_editor') {
      const documentId = documentMatch ? decodeRouteId(documentMatch[1]) : null;
      selectedDocumentIdRef.current = documentId;
      setSelectedDocumentIdState(documentId);
      hasPendingDocumentRouteRef.current = false;
    } else if (routeTab) {
      selectedDocumentIdRef.current = null;
      setSelectedDocumentIdState(null);
      hasPendingDocumentRouteRef.current = false;
    }
    const templateMatch = location.pathname.match(/^\/template-studio\/review\/([^/]+)$/);
    if (templateMatch) {
      const templateId = decodeRouteId(templateMatch[1]);
      selectedTemplateIdRef.current = templateId;
      setSelectedTemplateIdState(templateId);
    }
    if (routeTab && WIZARD_TABS.has(routeTab)) {
      const taskId = new URLSearchParams(location.search).get('taskId');
      selectedTaskIdRef.current = taskId;
      setSelectedTaskIdState(taskId);
    } else if (routeTab) {
      selectedTaskIdRef.current = null;
      setSelectedTaskIdState(null);
    }
  }, [location.pathname, location.search]);

  const selectDocument = async (id: string | null) => {
    const sessionGeneration = authSessionGenerationRef.current;
    setSelectedDocumentId(id);
    if (id) {
      try {
        const freshDoc = await dataRepository.getDocumentById(id);
        if (freshDoc && sessionGeneration === authSessionGenerationRef.current) {
          setDocuments(prev => prev.map(d => d.id === id ? freshDoc : d));
        }
      } catch (e) {
        console.error('Failed to fetch latest document state:', e);
      }
    }
  };

  const refreshDocuments = async () => {
    const sessionGeneration = authSessionGenerationRef.current;
    const fetchedDocuments = await dataRepository.getDocuments();
    if (sessionGeneration === authSessionGenerationRef.current) setDocuments(fetchedDocuments);
  };

  // Revalidate mutable agreement grants across tabs without changing auth/session boundaries.
  useEffect(() => {
    if (!isAuthenticated || currentUser.role !== 'employee') return;
    let active = true;
    let pending = false;
    const generation = authSessionGenerationRef.current;
    const refreshScope = async () => {
      if (pending || document.visibilityState === 'hidden') return;
      pending = true;
      try {
        const response = await api.get('/auth/me/template-access');
        if (!active || generation !== authSessionGenerationRef.current) return;
        const access = response.data;
        if (!['ALL', 'SELECTED', 'NONE'].includes(access?.templateAccessMode) || !Array.isArray(access.templateCategoryKeys)) throw new Error('Agreement access is unavailable.');
        setCurrentUser(previous => ({ ...previous, ...access }));
        setTemplatesState(previous => previous.filter(template => templateIsAllowed(access, template)));
        const fresh = await dataRepository.getTemplates();
        if (active && generation === authSessionGenerationRef.current) setTemplatesState(fresh.filter(template => templateIsAllowed(access, template)));
      } catch {
        if (active && generation === authSessionGenerationRef.current) {
          setCurrentUser(previous => ({ ...previous, templateAccessMode: 'NONE', templateCategoryKeys: [] }));
          setTemplatesState([]);
        }
      } finally { pending = false; }
    };
    const onFocus = () => { void refreshScope(); };
    void refreshScope();
    window.addEventListener('focus', onFocus);
    const interval = window.setInterval(onFocus, 30000);
    return () => { active = false; window.clearInterval(interval); window.removeEventListener('focus', onFocus); };
  }, [isAuthenticated, currentUser.id, currentUser.role]);

  // Sync theme
  useEffect(() => {
    localStorage.setItem('lexdraft_theme', JSON.stringify(theme));
  }, [theme]);

  // Remove legacy plaintext passwords for every app entry point, including
  // users who land directly on an already-authenticated workspace URL.
  useEffect(() => {
    migrateLegacyRememberedCredentials();
  }, []);

  // Silent session initialization on mount. StrictMode can replay effects in
  // development; callers share the in-flight refresh/profile request sequence.
  useEffect(() => {
    let isCurrentEffect = true;
    const requestedBoundary = getAuthSessionBoundaryForPath(initialLocationRef.current.pathname, initialLocationRef.current.search);
    setAuthSessionBoundary(requestedBoundary);
    const sessionEpoch = getAuthEpoch();

    void initializeSessionOnce(requestedBoundary).then((user) => {
      if (!isCurrentEffect || sessionEpoch !== getAuthEpoch()) return;
      if (user) {
        setAuthSessionBoundary(getAuthSessionBoundary(user.role));
        setCurrentUser(user);
        setIsAuthenticated(true);
      } else {
        setIsAuthenticated(false);
      }
      setIsAuthChecking(false);
    });

    return () => {
      isCurrentEffect = false;
    };
  }, []);

  // Fetch all domain data from live API upon successful authentication
  useEffect(() => {
    if (!isAuthenticated || currentUser.role === 'client') return;
    const sessionGeneration = authSessionGenerationRef.current;
    const isCurrentSession = () => sessionGeneration === authSessionGenerationRef.current;

    const loadAllData = async () => {
      try {
        const [
          fetchedUsers,
          fetchedOrg,
          fetchedClients,
          fetchedMatters,
          fetchedTemplates,
          fetchedDocuments,
          fetchedTasks,
          fetchedLogs,
          fetchedNotifications
        ] = await Promise.all([
          dataRepository.getUsers(),
          dataRepository.getOrganization(),
          dataRepository.getClients(),
          dataRepository.getMatters(),
          // Use the existing complete-list contract on initial hydration.
          // The API still applies role authorization (employees receive only
          // active templates; Partners may receive all statuses), keeping the
          // initial set consistent with post-create Template Studio refreshes.
          dataRepository.getTemplates('all'),
          dataRepository.getDocuments(),
          dataRepository.getTasks(),
          dataRepository.getActivityLogs(),
          dataRepository.getNotifications()
        ]);

        if (!isCurrentSession()) return;
        setUsers(fetchedUsers);
        setOrganization(fetchedOrg);
        setClients(fetchedClients);
        setMatters(fetchedMatters);
        setTemplates(fetchedTemplates);
        setDocuments(fetchedDocuments);
        setTasks(fetchedTasks);
        setActivityLogs(fetchedLogs);
        setNotifications(fetchedNotifications);

      } catch (err) {
        if (isCurrentSession()) console.error('Failed to load operational data from backend API:', err);
      }
    };

    loadAllData();

    // Periodic silent sync (every 8 seconds) to update Kanban in real time when client approves/rejects
    const syncInterval = setInterval(async () => {
      try {
        const [fetchedTasks, fetchedLogs, fetchedNotifs] = await Promise.all([
          dataRepository.getTasks(),
          dataRepository.getActivityLogs(),
          dataRepository.getNotifications()
        ]);
        if (!isCurrentSession()) return;
        setTasks(fetchedTasks);
        setActivityLogs(fetchedLogs);
        setNotifications(fetchedNotifs);
      } catch {
        // Silent background catch
      }
    }, 8000);

    return () => clearInterval(syncInterval);
  }, [
    isAuthenticated,
    currentUser.id,
    currentUser.role,
    setUsers,
    setOrganization,
    setClients,
    setMatters,
    setTemplates,
    setDocuments,
    setTasks,
    setActivityLogs,
    setNotifications,
  ]);

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    showToast(`Switched to ${next === 'light' ? 'Light' : 'Dark'} Theme`, 'info');
  };

  const showToast = useCallback((message: string, type: 'success' | 'info' | 'warning' | 'error' = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  }, []);

  const clearAuthenticatedWorkspaceState = useCallback(() => {
    setAccessToken(null);
    setAuthSessionBoundary(null);
    setIsAuthenticated(false);
    setIsAuthChecking(false);
    setCurrentUser(initialUsers[0]);
    setUsers([]);
    setOrganization(initialOrganization);
    setClients([]);
    setMatters([]);
    setTemplates([]);
    setDocuments([]);
    setTasks([]);
    setActivityLogs([]);
    setNotifications([]);
    selectedTemplateIdRef.current = null;
    selectedDocumentIdRef.current = null;
    selectedTaskIdRef.current = null;
    hasPendingDocumentRouteRef.current = false;
    setSelectedTemplateIdState(null);
    setSelectedDocumentIdState(null);
    setSelectedTaskIdState(null);
    authSessionGenerationRef.current += 1;
  }, [
    setUsers,
    setOrganization,
    setClients,
    setMatters,
    setTemplates,
    setDocuments,
    setTasks,
    setActivityLogs,
    setNotifications,
    setCurrentUser,
    setIsAuthenticated,
    setIsAuthChecking,
    setSelectedTemplateIdState,
    setSelectedDocumentIdState,
    setSelectedTaskIdState,
  ]);

  useEffect(() => {
    if (!isAuthenticated) return;

    const boundary = getAuthSessionBoundary(currentUser.role);
    const handleSessionExpired = () => {
      invalidateAuthSession();
      if (boundary) broadcastAuthSessionInvalidation(boundary);
      clearAuthenticatedWorkspaceState();
      const returnTo = getSafeReturnTo(`${window.location.pathname}${window.location.search}`);
      navigateTo(`/login${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`, { replace: true });
      showToast('Your session has expired. Please sign in again.', 'warning');
    };

    window.addEventListener('lexdraft:session-expired', handleSessionExpired);
    const handleRemoteInvalidation = (event: Event) => {
      const eventBoundary = (event as CustomEvent<{ boundary?: unknown }>).detail?.boundary;
      if (!boundary || eventBoundary !== boundary) return;
      clearAuthenticatedWorkspaceState();
      const returnTo = getSafeReturnTo(`${window.location.pathname}${window.location.search}`);
      navigateTo(`/login${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`, { replace: true });
      showToast('Your session changed in another tab. Please sign in again.', 'warning');
    };
    window.addEventListener('lexdraft:session-invalidated', handleRemoteInvalidation);
    return () => {
      window.removeEventListener('lexdraft:session-expired', handleSessionExpired);
      window.removeEventListener('lexdraft:session-invalidated', handleRemoteInvalidation);
    };
  }, [isAuthenticated, currentUser.role, clearAuthenticatedWorkspaceState, navigateTo, showToast]);

  // Auth Methods
  const login = async (email: string, password: string): Promise<UserRole | null> => {
    setIsLoggingOut(false);
    // A failed login attempt must not sign out the same workspace in another tab.
    invalidateAuthSession();
    setAuthSessionBoundary(null);
    const sessionGeneration = ++authSessionGenerationRef.current;
    try {
      const res = await api.authPost('/auth/login', {
        email,
        password,
      }, AUTH_SESSION_AUTO);
      if (sessionGeneration !== authSessionGenerationRef.current) return null;
      const token = res.data.accessToken;
      const user = res.data.user;
      const sessionBoundary = getAuthSessionBoundary(user.role);
      if (!sessionBoundary) throw new Error('The account role is not supported.');
      setAuthSessionBoundary(sessionBoundary);
      setAccessToken(token);
      // Only after successful authentication, invalidate tabs sharing this
      // workspace cookie. Client and staff tabs remain independent.
      broadcastAuthSessionInvalidation(sessionBoundary);
      const mappedUser: User = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: parseUserRole(user.role),
        title: user.title || 'Legal Professional',
        avatar: user.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=0F172A&color=fff`,
        status: 'online',
        canInviteClients: user.role === 'CLIENT' ? false : user.canInviteClients !== false,
        templateAccessMode: user.templateAccessMode, templateCategoryKeys: user.templateCategoryKeys, templateAccessRevision: user.templateAccessRevision,
        canDownloadDocuments: user.role === 'CLIENT' ? false : user.canDownloadDocuments !== false
      };

      if (mappedUser.role === 'client') {
        setUsersState([]);
        setOrganizationState(initialOrganization);
        setClientsState([]); setMattersState([]); setTemplatesState([]); setDocumentsState([]);
        setTasksState([]); setActivityLogsState([]); setNotificationsState([]);
        setSelectedTemplateIdState(null); setSelectedDocumentIdState(null); setSelectedTaskIdState(null);
      }

      setCurrentUser(mappedUser);
      setIsAuthenticated(true);
      setIsAuthChecking(false);
      showToast(`Welcome back, ${mappedUser.name}!`, 'success');
      return mappedUser.role;
    } catch (err: any) {
      showToast(err.message || 'Authentication failed. Please verify credentials.', 'error');
      return null;
    }
  };

  const logout = async () => {
    // Start the request while the bearer token is still available, then clear
    // local authorization and workspace data without waiting on the network.
    const boundary = getAuthSessionBoundary(currentUser.role) ?? AUTH_SESSION_AUTO;
    const logoutRequest = api.authPost('/auth/logout', undefined, boundary);
    setIsLoggingOut(true);
    invalidateAuthSession();
    if (boundary !== AUTH_SESSION_AUTO) broadcastAuthSessionInvalidation(boundary);
    setAuthSessionBoundary(null);
    clearAuthenticatedWorkspaceState();
    const logoutGeneration = authSessionGenerationRef.current;
    navigateTo('/login', { replace: true });
    try {
      await logoutRequest;
      if (logoutGeneration === authSessionGenerationRef.current) showToast('Signed out successfully.', 'info');
    } catch (error: any) {
      if (logoutGeneration === authSessionGenerationRef.current) {
        showToast(error.message || 'You are signed out on this device, but server session revocation could not be confirmed. Check your connection and sign in again.', 'warning');
      }
    }
  };
  // Client & Matter Actions
  const createClient = async (name: string, email: string, phone: string): Promise<Client | null> => {
    if (!name.trim() || !email.trim() || !phone.trim()) {
      showToast('All client details are required.', 'error');
      return null;
    }

    try {
      const newClient = await dataRepository.addClient({
        name: name.trim(),
        contactEmail: email.trim(),
        contactPhone: phone.trim()
      });

      setClients(prev => [...prev, newClient]);
      showToast(`Client "${newClient.name}" created successfully.`, 'success');
      
      // Refresh Activity Log
      const fetchedLogs = await dataRepository.getActivityLogs();
      setActivityLogs(fetchedLogs);
      
      return newClient;
    } catch (err: any) {
      showToast(err.message || 'Failed to create client.', 'error');
      return null;
    }
  };

  const updateUserActionPermissions = async (
    userId: string,
    permissions: { canInviteClients: boolean; canDownloadDocuments: boolean }
  ): Promise<User | null> => {
    try {
      const updated = await dataRepository.updateUserActionPermissions(userId, permissions);
      setUsers(previous => previous.map(user => user.id === updated.id ? updated : user));
      return updated;
    } catch (err: any) {
      showToast(err.message || 'Failed to update lawyer permissions.', 'error');
      return null;
    }
  };

  const removeOrganizationLawyer = async (userId: string): Promise<boolean> => {
    try {
      await dataRepository.removeOrganizationLawyer(userId);
      setUsers(previous => previous.filter(user => user.id !== userId));
      setOrganization(previous => ({ ...previous, totalMembers: Math.max(0, previous.totalMembers - 1) }));
      showToast('Lawyer removed from the workspace.', 'success');
      return true;
    } catch (err: any) {
      showToast(err.message || 'Failed to remove lawyer.', 'error');
      return false;
    }
  };

  const updateLawyerLimit = async (lawyerLimit: number): Promise<Organization | null> => {
    try {
      const updated = await dataRepository.updateLawyerLimit(lawyerLimit);
      setOrganization(updated);
      return updated;
    } catch (err: any) {
      showToast(err.message || 'Failed to update lawyer limit.', 'error');
      return null;
    }
  };

  const updateClient = async (id: string, updates: Partial<{ name: string; contactEmail: string; contactPhone: string }>): Promise<Client | null> => {
    try {
      const updated = await dataRepository.updateClient(id, updates);
      setClients(prev => prev.map(c => c.id === id ? updated : c));
      showToast(`Client details updated successfully.`, 'success');

      const fetchedLogs = await dataRepository.getActivityLogs();
      setActivityLogs(fetchedLogs);

      return updated;
    } catch (err: any) {
      showToast(err.message || 'Failed to update client details.', 'error');
      return null;
    }
  };

  const createMatter = async (clientId: string, title: string, matterCode: string): Promise<Matter | null> => {
    if (!clientId || !title.trim() || !matterCode.trim()) {
      showToast('All matter details are required.', 'error');
      return null;
    }

    try {
      const newMatter = await dataRepository.addMatter({
        clientId,
        title: title.trim(),
        matterCode: matterCode.trim()
      });

      setMatters(prev => [...prev, newMatter]);
      showToast(`Matter "${newMatter.title}" created successfully.`, 'success');

      const fetchedLogs = await dataRepository.getActivityLogs();
      setActivityLogs(fetchedLogs);

      return newMatter;
    } catch (err: any) {
      showToast(err.message || 'Failed to create matter.', 'error');
      return null;
    }
  };

  // Template Actions
  const createTemplate = async (data: Omit<LegalTemplate, 'id' | 'createdAt' | 'updatedAt' | 'usageCount' | 'versionHistory' | 'status'>): Promise<LegalTemplate | null> => {
    if (!checkPermission(currentUser, 'create_edit_delete_template')) {
      showToast('Only Partners can create master templates.', 'error');
      return null;
    }

    try {
      const t = await dataRepository.addTemplate(data as any);
      setTemplates(prev => [t, ...prev]);
      showToast(`Template "${t.name}" saved to library.`, 'success');
      return t;
    } catch (err: any) {
      showToast(err.message || 'Failed to save template.', 'error');
      return null;
    }
  };

  const updateTemplate = async (id: string, updates: Partial<LegalTemplate>) => {
    if (!checkPermission(currentUser, 'create_edit_delete_template')) {
      showToast('Only Partners can modify master templates.', 'error');
      return;
    }

    try {
      const updated = await dataRepository.updateTemplate(id, updates);
      setTemplates(prev => prev.map(t => t.id === id ? updated : t));
      showToast('Master template updated and version incremented.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update template.', 'error');
    }
  };

  const deleteTemplate = async (id: string) => {
    if (!checkPermission(currentUser, 'create_edit_delete_template')) {
      showToast('Only Partners can delete templates.', 'error');
      return;
    }

    try {
      await dataRepository.deleteTemplate(id);
      setTemplates(prev => prev.filter(t => t.id !== id));
      showToast('Template deleted successfully.', 'info');
    } catch (err: any) {
      showToast(err.message || 'Failed to delete template.', 'error');
    }
  };

  /**
   * Re-fetches the templates list from the server and updates global state.
   * Call this after activation so DocumentGenerator sees the activated record
   * before navigation occurs, preventing the blank-page race condition.
   */
  const refreshTemplates = async (status?: 'all' | 'active' | 'inactive') => {
    const sessionGeneration = authSessionGenerationRef.current;
    try {
      const fresh = await dataRepository.getTemplates(status);
      if (sessionGeneration === authSessionGenerationRef.current) setTemplates(fresh);
    } catch (err) {
      console.error('refreshTemplates: failed to reload templates', err);
    }
  };

  const requestTemplateCustomization = async (templateId: string, customVariables: any[], reason: string) => {
    try {
      await api.post('/customization-requests', {
        templateId,
        customVariables,
        reason
      });

      // Refresh template to pull new customization requests
      const fetchedTemplates = await dataRepository.getTemplates();
      setTemplates(fetchedTemplates);
      showToast('Template customization requested! Pending Partner Approval.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to request customization.', 'error');
    }
  };

  const approveTemplateCustomization = async (customizationId: string) => {
    try {
      await api.patch(`/customization-requests/${customizationId}/approve`);
      
      const fetchedTemplates = await dataRepository.getTemplates();
      setTemplates(fetchedTemplates);
      
      const fetchedLogs = await dataRepository.getActivityLogs();
      setActivityLogs(fetchedLogs);
      
      const fetchedNotifs = await dataRepository.getNotifications();
      setNotifications(fetchedNotifs);
      
      showToast('Customization Approved! Variables added to master template.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to approve customization.', 'error');
    }
  };

  const rejectTemplateCustomization = async (customizationId: string) => {
    try {
      await api.patch(`/customization-requests/${customizationId}/reject`);
      
      const fetchedTemplates = await dataRepository.getTemplates();
      setTemplates(fetchedTemplates);
      
      showToast('Customization Request Declined.', 'info');
    } catch (err: any) {
      showToast(err.message || 'Failed to reject customization.', 'error');
    }
  };

  // Document Actions
  const generateDocument = async (
    templateId: string,
    clientId: string,
    matterId: string,
    variables: Record<string, string>,
    priority: TaskPriority = 'high',
    dueDate?: string,
    taskId?: string,
    templateVersion?: string,
    language?: string,
    translationSnapshot?: any,
    intakePrefill?: IntakePrefillReceipt
  ): Promise<LegalDocument | null> => {
    try {
      const res = await api.post('/documents/generate', {
        templateId,
        clientId,
        matterId,
        taskId,
        priority: priority.toLowerCase(),
        dueDate,
        variables,
        templateVersion,
        language,
        translationSnapshot,
        ...(intakePrefill ? { intakePrefill } : {})
      });

      const newDoc = res.data.document;
      if (!newDoc?.id) {
        showToast('Document generation did not return a saved document.', 'error');
        return null;
      }

      // Sync state variables — the list fetch uses documentListInclude which
      // intentionally omits the `content` field to keep the payload small.
      // Merge the full canonical content from the POST response back into the
      // refreshed list so that the editor renders the correct HTML immediately
      // when the wizard redirects to document_editor without a separate fetch.
      try {
        const [fetchedDocs, fetchedTasks, fetchedLogs] = await Promise.all([
          dataRepository.getDocuments(),
          dataRepository.getTasks(),
          dataRepository.getActivityLogs(),
        ]);
        const mergedDocs = fetchedDocs.map(d =>
          d.id === newDoc.id
            ? { ...d, content: newDoc.content ?? d.content }
            : d
        );
        setDocuments(mergedDocs);
        setTasks(fetchedTasks);
        setActivityLogs(fetchedLogs);
      } catch (refreshError) {
        // The create request succeeded, so return the persisted document even
        // when a follow-up list refresh fails. This prevents a retry from
        // generating a duplicate document.
        console.error('Generated document saved, but refreshing workspace data failed:', refreshError);
        setDocuments(current => [
          ...current.filter(document => document.id !== newDoc.id),
          newDoc,
        ]);
        showToast('Document saved, but the workspace could not refresh. You can still open the saved document.', 'warning');
      }

      showToast(`Legal Document compiled successfully!`, 'success');
      return newDoc;
    } catch (err: any) {
      showToast(err.message || 'Failed to generate document.', 'error');
      return null;
    }
  };

  const saveDocumentDraft = async (id: string, content: string, variables: Record<string, string>, changeDescription = 'Saved draft version checkpoint.', pageSetup?: import('../../shared/pageSetup').PageSetup): Promise<boolean> => {
    try {
      await api.post(`/documents/${id}/save-draft`, {
        content,
        variables,
        changeDescription,
        pageSetup
      });

      const fetchedDocs = await dataRepository.getDocuments();
      setDocuments(fetchedDocs);

      const fetchedLogs = await dataRepository.getActivityLogs();
      setActivityLogs(fetchedLogs);

      showToast('Version snapshot saved to document history!', 'success');
      return true;
    } catch (err: any) {
      showToast(err.message || 'Failed to save draft.', 'error');
      return false;
    }
  };

  const restoreDocumentVersion = async (documentId: string, versionNumber: number) => {
    try {
      await api.post(`/documents/${documentId}/restore-version/${versionNumber}`);

      const fetchedDocs = await dataRepository.getDocuments();
      setDocuments(fetchedDocs);

      const fetchedLogs = await dataRepository.getActivityLogs();
      setActivityLogs(fetchedLogs);

      showToast('Historical version restored successfully!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to restore version.', 'error');
    }
  };

  const submitDocumentForReview = async (id: string): Promise<boolean> => {
    try {
      await api.post(`/documents/${id}/submit-review`);

      let workspaceRefreshFailed = false;
      try {
        const [fetchedDocs, fetchedTasks, fetchedLogs, fetchedNotifs] = await Promise.all([
          dataRepository.getDocuments(),
          dataRepository.getTasks(),
          dataRepository.getActivityLogs(),
          dataRepository.getNotifications(),
        ]);
        setDocuments(fetchedDocs);
        setTasks(fetchedTasks);
        setActivityLogs(fetchedLogs);
        setNotifications(fetchedNotifs);
      } catch (refreshError) {
        // The transition is committed by the review endpoint. A refresh error
        // should not make the caller treat the submission as failed.
        console.error('Review submitted, but workspace refresh failed:', refreshError);
        workspaceRefreshFailed = true;
      }

      showToast(
        workspaceRefreshFailed
          ? 'Submitted for Partner review, but the workspace could not refresh.'
          : 'Document submitted for Senior Partner review.',
        workspaceRefreshFailed ? 'warning' : 'success',
      );
      return true;
    } catch (err: any) {
      showToast(err.message || 'Failed to submit document.', 'error');
      return false;
    }
  };

  const approveDocument = async (id: string, reviewNotes = 'Approved & sealed by Partner.') => {
    try {
      await api.post(`/documents/${id}/review-decision`, {
        decision: 'approved',
        notes: reviewNotes
      });

      const fetchedDocs = await dataRepository.getDocuments();
      setDocuments(fetchedDocs);

      const fetchedTasks = await dataRepository.getTasks();
      setTasks(fetchedTasks);

      const fetchedLogs = await dataRepository.getActivityLogs();
      setActivityLogs(fetchedLogs);

      const fetchedNotifs = await dataRepository.getNotifications();
      setNotifications(fetchedNotifs);

      showToast('Document Approved & Sealed by Senior Partner!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to approve document.', 'error');
    }
  };

  const rejectDocument = async (id: string, reviewNotes = 'Revisions requested.') => {
    try {
      await api.post(`/documents/${id}/review-decision`, {
        decision: 'rejected',
        notes: reviewNotes
      });

      const fetchedDocs = await dataRepository.getDocuments();
      setDocuments(fetchedDocs);

      const fetchedTasks = await dataRepository.getTasks();
      setTasks(fetchedTasks);

      const fetchedLogs = await dataRepository.getActivityLogs();
      setActivityLogs(fetchedLogs);

      const fetchedNotifs = await dataRepository.getNotifications();
      setNotifications(fetchedNotifs);

      showToast('Revisions requested and sent back to lawyer.', 'warning');
    } catch (err: any) {
      showToast(err.message || 'Failed to reject document.', 'error');
    }
  };

  const deleteDocument = async (id: string) => {
    if (!checkPermission(currentUser, 'create_edit_delete_template')) {
      showToast('Only Partners can delete documents from vault.', 'error');
      return;
    }

    try {
      await dataRepository.deleteDocument(id);
      setDocuments(prev => prev.filter(d => d.id !== id));
      const fetchedTasks = await dataRepository.getTasks();
      setTasks(fetchedTasks);
      showToast('Document deleted successfully.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to delete document.', 'error');
    }
  };

  const addInlineComment = async (documentId: string, selectedText: string, commentText: string, parentCommentId: string | null = null) => {
    try {
      await api.post(`/documents/${documentId}/comments`, {
        selectedText,
        commentText,
        parentCommentId: parentCommentId || undefined
      });

      const fetchedDocs = await dataRepository.getDocuments();
      setDocuments(fetchedDocs);

      showToast('Inline review comment posted.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to add review comment.', 'error');
    }
  };

  const renewDocument = async (id: string) => {
    try {
      const res = await api.post(`/documents/${id}/renew`, {});
      const renewed = res.data.document;

      const fetchedDocs = await dataRepository.getDocuments();
      setDocuments(fetchedDocs);

      const fetchedLogs = await dataRepository.getActivityLogs();
      setActivityLogs(fetchedLogs);

      showToast(`Document renewed! Saved as new draft.`, 'success');
      setSelectedDocumentId(renewed.id);
      setActiveTab('document_editor');
    } catch (err: any) {
      showToast(err.message || 'Failed to renew document.', 'error');
    }
  };

  const assignTask = async (data: Omit<WorkflowTask, 'id' | 'createdAt' | 'updatedAt' | 'assignedById' | 'assignedByName' | 'status' | 'templateName' | 'assigneeName' | 'assigneeAvatar'>): Promise<WorkflowTask | null> => {
    try {
      const task = await dataRepository.addTask(data);
      setTasks(prev => [task, ...prev]);

      // Creating the task is the primary operation. A failure to refresh
      // secondary dashboard data must not report assignment failure after the
      // server has already created the task (which could invite duplicates).
      const [logsResult, notificationsResult] = await Promise.allSettled([
        dataRepository.getActivityLogs(),
        dataRepository.getNotifications()
      ]);
      if (logsResult.status === 'fulfilled') setActivityLogs(logsResult.value);
      if (notificationsResult.status === 'fulfilled') setNotifications(notificationsResult.value);

      showToast('Task assigned successfully.', 'success');
      return task;
    } catch (err: any) {
      showToast(err.message || 'Failed to assign task.', 'error');
      return null;
    }
  };

  const updateTaskStatus = async (taskId: string, status: TaskStatus) => {
    try {
      await dataRepository.updateTask(taskId, { status });
      
      const fetchedTasks = await dataRepository.getTasks();
      setTasks(fetchedTasks);

      const fetchedLogs = await dataRepository.getActivityLogs();
      setActivityLogs(fetchedLogs);

      showToast(`Task status updated to ${status.replace('_', ' ').toUpperCase()}`, 'info');
    } catch (err: any) {
      showToast(err.message || 'Failed to update task status.', 'error');
    }
  };

  const sendAgreementToClient = async (taskId: string, documentId?: string) => {
    try {
      const res = await dataRepository.sendAgreementToClient(taskId, documentId);
      showToast(res.message || 'Agreement dispatched to client with attached PDF.', 'success');

      const [fetchedTasks, fetchedDocs, fetchedLogs, fetchedNotifs] = await Promise.all([
        dataRepository.getTasks(),
        dataRepository.getDocuments(),
        dataRepository.getActivityLogs(),
        dataRepository.getNotifications()
      ]);

      setTasks(fetchedTasks);
      setDocuments(fetchedDocs);
      setActivityLogs(fetchedLogs);
      setNotifications(fetchedNotifs);
    } catch (err: any) {
      showToast(err.message || 'Failed to dispatch agreement to client.', 'error');
      throw err;
    }
  };

  const deleteTask = async (taskId: string) => {
    try {
      await dataRepository.deleteTask(taskId);
      setTasks(prev => prev.filter(t => t.id !== taskId));
      const fetchedLogs = await dataRepository.getActivityLogs();
      setActivityLogs(fetchedLogs);
      showToast('Task deleted successfully.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to delete task.', 'error');
    }
  };

  const markDocumentDelivered = async (documentId: string) => {
    try {
      await api.post(`/documents/${documentId}/deliver`, {});

      const fetchedDocs = await dataRepository.getDocuments();
      setDocuments(fetchedDocs);

      const fetchedTasks = await dataRepository.getTasks();
      setTasks(fetchedTasks);

      const fetchedLogs = await dataRepository.getActivityLogs();
      setActivityLogs(fetchedLogs);

      const fetchedNotifs = await dataRepository.getNotifications();
      setNotifications(fetchedNotifs);

      showToast('Document marked as delivered and task completed!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to mark document as delivered.', 'error');
    }
  };

  const markNotificationRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      
      const fetchedNotifs = await dataRepository.getNotifications();
      setNotifications(fetchedNotifs);
    } catch (err: any) {
      console.error('Failed to mark notification read:', err);
    }
  };

  const clearAllNotifications = async () => {
    try {
      await api.delete('/notifications');
      setNotifications([]);
    } catch (err: any) {
      showToast(err.message || 'Failed to clear notifications.', 'error');
    }
  };

  // AI Extraction Simulation
  const simulateAIVariableExtraction = async (rawText: string) => {
    await new Promise(resolve => setTimeout(resolve, 800));

    return {
      title: 'Extracted Legal Agreement Template',
      category: 'Corporate' as const,
      variables: [
        { id: 'ev1', key: 'Party_A_Name', label: 'First Party Legal Name', type: 'text' as const, required: true, defaultValue: 'First Party Ltd' },
        { id: 'ev2', key: 'Party_B_Name', label: 'Second Party Legal Name', type: 'text' as const, required: true, defaultValue: 'Second Party Corp' },
        { id: 'ev3', key: 'Agreement_Value', label: 'Contract Amount (₹)', type: 'currency' as const, required: true, defaultValue: '500000' },
        { id: 'ev4', key: 'Effective_Date', label: 'Effective Date', type: 'date' as const, required: true, defaultValue: new Date().toISOString().split('T')[0] }
      ],
      templateHtml: `<h1>LEGAL AGREEMENT</h1><p>This Agreement is executed on <strong>{{Effective_Date}}</strong> by and between <strong>{{Party_A_Name}}</strong> and <strong>{{Party_B_Name}}</strong> for consideration of <strong>₹{{Agreement_Value}}</strong>.</p>`
    };
  };

  return (
    <AppContext.Provider value={{
      isAuthenticated,
      isAuthChecking,
      isLoggingOut,
      currentUser,
      users,
      updateUserActionPermissions,
      removeOrganizationLawyer,
      organization,
      updateLawyerLimit,
      theme,
      toggleTheme,
      isCommandPaletteOpen,
      setIsCommandPaletteOpen,
      toast,
      showToast,
      login,
      logout,
      clients,
      matters,
      templates,
      documents,
      tasks,
      activityLogs,
      notifications,
      activeTab,
      setActiveTab,
      selectedTemplateId,
      setSelectedTemplateId,
      selectedDocumentId,
      setSelectedDocumentId,
      selectDocument,
      refreshDocuments,
      selectedTaskId,
      setSelectedTaskId,
      createClient,
      updateClient,
      createMatter,
      createTemplate,
      updateTemplate,
      deleteTemplate,
      refreshTemplates,
      requestTemplateCustomization,
      approveTemplateCustomization,
      rejectTemplateCustomization,
      generateDocument,
      saveDocumentDraft,
      restoreDocumentVersion,
      submitDocumentForReview,
      approveDocument,
      rejectDocument,
      deleteDocument,
      addInlineComment,
      renewDocument,
      assignTask,
      updateTaskStatus,
      sendAgreementToClient,
      deleteTask,
      markDocumentDelivered,
      markNotificationRead,
      clearAllNotifications,
      simulateAIVariableExtraction
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
