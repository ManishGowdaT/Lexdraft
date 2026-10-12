import type { NavTab } from './context/AppContext';

export const TAB_PATHS: Partial<Record<NavTab, string>> = {
  boss_dashboard: '/partner-dashboard',
  employee_dashboard: '/my-workbench',
  lawyer_workbench: '/lawyer-workbench',
  template_studio: '/template-studio',
  document_generator: '/document-generator',
  house_rental_wizard: '/document-generator/house-rental-wizard',
  agreement_of_sale_wizard: '/document-generator/agreement-of-sale-wizard',
  release_deed_wizard: '/document-generator/release-deed-wizard',
  gift_deed_wizard: '/document-generator/gift-deed-wizard',
  mortgage_deed_wizard: '/document-generator/mortgage-deed-wizard',
  trust_deed_wizard: '/document-generator/trust-deed-wizard',
  will_wizard: '/document-generator/will-wizard',
  lease_agreement_wizard: '/document-generator/lease-agreement-wizard',
  special_power_of_attorney_wizard: '/document-generator/special-power-of-attorney-wizard',
  documents: '/document-vault',
  payments_delivery: '/payments-delivery',
  workflow: '/workflow-kanban',
  activity: '/activity-logs',
  analytics: '/firm-analytics',
  settings: '/settings',
  client_requests: '/partner/client-requests',
};

const WIZARD_PATHS: Record<string, NavTab> = {
  '/document-generator/house-rental-wizard': 'house_rental_wizard',
  '/document-generator/agreement-of-sale-wizard': 'agreement_of_sale_wizard',
  '/document-generator/release-deed-wizard': 'release_deed_wizard',
  '/document-generator/gift-deed-wizard': 'gift_deed_wizard',
  '/document-generator/mortgage-deed-wizard': 'mortgage_deed_wizard',
  '/document-generator/trust-deed-wizard': 'trust_deed_wizard',
  '/document-generator/will-wizard': 'will_wizard',
  '/document-generator/lease-agreement-wizard': 'lease_agreement_wizard',
  '/document-generator/special-power-of-attorney-wizard': 'special_power_of_attorney_wizard',
};

const LEGACY_REDIRECTS: Record<string, string> = {
  '/house-rental-wizard': '/document-generator/house-rental-wizard',
  '/agreement-of-sale-wizard': '/document-generator/agreement-of-sale-wizard',
  '/release-deed-wizard': '/document-generator/release-deed-wizard',
  '/gift-deed-wizard': '/document-generator/gift-deed-wizard',
  '/mortgage-deed-wizard': '/document-generator/mortgage-deed-wizard',
  '/trust-deed-wizard': '/document-generator/trust-deed-wizard',
  '/will-wizard': '/document-generator/will-wizard',
  '/lease-agreement-wizard': '/document-generator/lease-agreement-wizard',
  '/special-power-of-attorney-wizard': '/document-generator/special-power-of-attorney-wizard',
};

const STATIC_PATH_TABS = new Map(
  Object.entries(TAB_PATHS).map(([tab, path]) => [path, tab as NavTab]),
);

const isSafeRouteId = (encodedId: string): boolean => {
  try {
    return /^[A-Za-z0-9_-]{1,128}$/.test(decodeURIComponent(encodedId));
  } catch {
    return false;
  }
};

export function getNavTabFromPath(pathname: string): NavTab | null {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  const staticTab = STATIC_PATH_TABS.get(path);
  if (staticTab) return staticTab;
  if (WIZARD_PATHS[path]) return WIZARD_PATHS[path];
  if (path === '/document-editor') return 'document_editor';
  const documentEdit = path.match(/^\/document-vault\/([^/]+)\/edit$/);
  if (documentEdit && isSafeRouteId(documentEdit[1])) return 'document_editor';
  const documentDetail = path.match(/^\/document-vault\/([^/]+)$/);
  if (documentDetail && isSafeRouteId(documentDetail[1])) return 'documents';
  if (path === '/template-review') return 'template_partner_review';
  const templateReview = path.match(/^\/template-studio\/review\/([^/]+)$/);
  if (templateReview && isSafeRouteId(templateReview[1])) return 'template_partner_review';
  return null;
}

export function getLegacyRedirect(pathname: string): string | null {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  return LEGACY_REDIRECTS[path] ?? null;
}

export function getPathForTab(
  tab: NavTab,
  selection: { documentId?: string | null; templateId?: string | null; taskId?: string | null } = {},
): string {
  if (tab === 'document_editor') {
    return selection.documentId
      ? `/document-vault/${encodeURIComponent(selection.documentId)}/edit`
      : '/document-vault';
  }
  if (tab === 'documents' && selection.documentId) {
    return `/document-vault/${encodeURIComponent(selection.documentId)}`;
  }
  if (tab === 'template_partner_review') {
    return selection.templateId
      ? `/template-studio/review/${encodeURIComponent(selection.templateId)}`
      : '/template-studio';
  }

  const path = TAB_PATHS[tab] ?? '/my-workbench';
  if (selection.taskId && WIZARD_PATHS[path]) {
    return `${path}?taskId=${encodeURIComponent(selection.taskId)}`;
  }
  return path;
}

/** Accept only same-origin, known application routes as post-login destinations. */
export function getSafeReturnTo(candidate: string | null | undefined): string | null {
  if (!candidate || candidate.startsWith('//') || candidate.includes('\\')) return null;

  try {
    const url = new URL(candidate, 'https://lexdraft.invalid');
    if (url.origin !== 'https://lexdraft.invalid') return null;
    const clientRoutes = new Set(['/client', '/client/account', '/client/help', '/client/services', '/client/requests', '/client/matters', '/client/documents', '/services']);
    if (clientRoutes.has(url.pathname)) return url.pathname;
    if (/^\/client\/(matters|documents|signatures)\/[A-Za-z0-9_-]{1,128}$/.test(url.pathname) || /^\/client\/claim\/[a-f0-9]{64}$/.test(url.pathname)) return url.pathname;
    const pathname = getLegacyRedirect(url.pathname) ?? url.pathname;
    if (getNavTabFromPath(pathname) === null || pathname === '/document-editor' || pathname === '/template-review') return null;

    const params = new URLSearchParams();
    const taskId = url.searchParams.get('taskId');
    if (taskId && /^[A-Za-z0-9_-]{1,128}$/.test(taskId)) params.set('taskId', taskId);
    const search = params.toString();
    return `${pathname}${search ? `?${search}` : ''}`;
  } catch {
    return null;
  }
}

/** Keep valid return destinations within the authenticated role's workspace. */
export function getRoleSafeReturnTo(candidate: string | null | undefined, role: 'boss' | 'employee' | 'client'): string | null {
  const destination = getSafeReturnTo(candidate);
  if (!destination) return null;
  const pathname = destination.split('?')[0];
  if (role === 'client') return pathname === '/services' || pathname.startsWith('/client') ? destination : null;
  if (pathname.startsWith('/client')) return null;
  if (role === 'employee' && ['/partner-dashboard', '/partner/client-requests', '/lawyer-workbench', '/template-studio/review', '/firm-analytics', '/settings'].some(path => pathname === path || pathname.startsWith(`${path}/`))) return null;
  return destination;
}

export function getWizardPathWithTaskId(pathname: string, taskId: string | null): string {
  const tab = getNavTabFromPath(pathname);
  if (!tab || !WIZARD_PATHS[pathname]) return pathname;
  const canonical = TAB_PATHS[tab]!;
  return taskId ? `${canonical}?taskId=${encodeURIComponent(taskId)}` : canonical;
}
