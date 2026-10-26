import { TemplateAccessBoundary } from './components/common/TemplateAccessBoundary';
import React from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useParams } from 'react-router';
import { AppProvider, useApp } from './context/AppContext';
import { LandingPage } from './components/auth/LandingPage';
import { LoginPage } from './components/auth/LoginPage';
import { Header } from './components/common/Header';
import { Sidebar } from './components/common/Sidebar';
import { CommandPalette } from './components/common/CommandPalette';
import { Toast } from './components/common/Toast';
import { PageLoading } from './components/common/PageLoading';
import { BossDashboard } from './components/dashboard/BossDashboard';
import { EmployeeDashboard } from './components/dashboard/EmployeeDashboard';
import { TemplateStudio } from './components/templates/TemplateStudio';
import { DocumentGenerator } from './components/generation/DocumentGenerator';
import { DocumentsList } from './components/documents/DocumentsList';
import { LegalDocumentEditor } from './components/editor/LegalDocumentEditor';
import { WorkflowKanban } from './components/workflow/WorkflowKanban';
import { LawyerWorkbench } from './components/workflow/LawyerWorkbench';
import { ActivityLogView } from './components/activity/ActivityLogView';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { SettingsView } from './components/settings/SettingsView';
import { HouseRentalWizard } from './components/agreements/HouseRentalWizard';
import { AgreementOfSaleWizard } from './components/agreements/AgreementOfSaleWizard';
import { ReleaseDeedWizard } from './components/agreements/ReleaseDeedWizard';
import { GiftDeedWizard } from './components/agreements/GiftDeedWizard';
import { MortgageDeedWizard } from './components/agreements/MortgageDeedWizard';
import { TrustDeedWizard } from './components/agreements/TrustDeedWizard';
import { WillWizard } from './components/agreements/WillWizard';
import { LeaseAgreementWizard } from './components/agreements/LeaseAgreementWizard';
import { SpecialPowerOfAttorneyWizard } from './components/agreements/SpecialPowerOfAttorneyWizard';
import { PaymentsDeliveryPage } from './components/delivery/PaymentsDeliveryPage';
import { TemplatePartnerReview } from './components/templates/TemplatePartnerReview';

const MainContent: React.FC = () => {
  const { activeTab, theme, currentUser, selectedTaskId, selectedTemplateId, templates } = useApp();
  const isDark = theme === 'dark';

  const renderView = () => {
    const isBoss = currentUser.role === 'boss';

    switch (activeTab) {
      case 'boss_dashboard':
        return isBoss ? <BossDashboard /> : <EmployeeDashboard />;
      case 'lawyer_workbench':
        return isBoss ? <LawyerWorkbench /> : <EmployeeDashboard />;
      case 'employee_dashboard':
        return <EmployeeDashboard />;
      case 'template_studio':
        return <TemplateStudio />;
      case 'document_generator':
        return <DocumentGenerator key={selectedTaskId || 'unassigned'} />;
      case 'house_rental_wizard':
        return <TemplateAccessBoundary key={currentUser.id + ':' + (selectedTaskId || 'unassigned') + ':tpl_house_rental'} templateId="tpl_house_rental"><HouseRentalWizard key={selectedTaskId || 'unassigned'} /></TemplateAccessBoundary>;
      case 'agreement_of_sale_wizard':
        return <TemplateAccessBoundary key={currentUser.id + ':' + (selectedTaskId || 'unassigned') + ':tpl_agreement_of_sale'} templateId="tpl_agreement_of_sale"><AgreementOfSaleWizard key={selectedTaskId || 'unassigned'} /></TemplateAccessBoundary>;
      case 'release_deed_wizard':
        return <TemplateAccessBoundary key={currentUser.id + ':' + (selectedTaskId || 'unassigned') + ':tpl_release_deed'} templateId="tpl_release_deed"><ReleaseDeedWizard key={selectedTaskId || 'unassigned'} /></TemplateAccessBoundary>;
      case 'gift_deed_wizard':
        return <TemplateAccessBoundary key={currentUser.id + ':' + (selectedTaskId || 'unassigned') + ':tpl_gift_deed'} templateId="tpl_gift_deed"><GiftDeedWizard key={selectedTaskId || 'unassigned'} /></TemplateAccessBoundary>;
      case 'mortgage_deed_wizard':
        return <TemplateAccessBoundary key={currentUser.id + ':' + (selectedTaskId || 'unassigned') + ':tpl_simple_mortgage_deed'} templateId="tpl_simple_mortgage_deed"><MortgageDeedWizard key={selectedTaskId || 'unassigned'} /></TemplateAccessBoundary>;
      case 'trust_deed_wizard':
        return <TemplateAccessBoundary key={currentUser.id + ':' + (selectedTaskId || 'unassigned') + ':tpl_trust_deed'} templateId="tpl_trust_deed"><TrustDeedWizard key={selectedTaskId || 'unassigned'} /></TemplateAccessBoundary>;
      case 'will_wizard':
        return <TemplateAccessBoundary key={currentUser.id + ':' + (selectedTaskId || 'unassigned') + ':tpl_will'} templateId="tpl_will"><WillWizard key={selectedTaskId || 'unassigned'} /></TemplateAccessBoundary>;
      case 'lease_agreement_wizard':
        return <TemplateAccessBoundary key={currentUser.id + ':' + (selectedTaskId || 'unassigned') + ':tpl_lease_agreement'} templateId="tpl_lease_agreement"><LeaseAgreementWizard key={selectedTaskId || 'unassigned'} /></TemplateAccessBoundary>;
      case 'special_power_of_attorney_wizard':
        return <TemplateAccessBoundary key={currentUser.id + ':' + (selectedTaskId || 'unassigned') + ':spa'} templateId={selectedTemplateId || templates.find(template => template.documentType === 'special_power_of_attorney')?.id || null}><SpecialPowerOfAttorneyWizard key={selectedTaskId || 'unassigned'} /></TemplateAccessBoundary>;
      case 'template_partner_review':
        return <TemplatePartnerReview />;
      case 'documents':
        return <DocumentsList />;
      case 'payments_delivery':
        return <PaymentsDeliveryPage />;
      case 'document_editor':
        return <LegalDocumentEditor />;
      case 'workflow':
        return <WorkflowKanban />;
      case 'activity':
        return <ActivityLogView />;
      case 'analytics':
        return isBoss ? (
          <AnalyticsView />
        ) : (
          <div className="flex flex-col items-center justify-center min-h-[70vh] space-y-3">
            <div className="px-3 py-1 bg-rose-500/10 text-rose-600 border border-rose-500/20 text-[10px] font-bold rounded uppercase">Access Denied</div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">Senior Partner Authorization Required</h2>
            <p className="text-xs text-slate-500 max-w-sm text-center">Analytics reports and metric insights are restricted to Partners.</p>
          </div>
        );
      case 'settings':
        return isBoss ? (
          <SettingsView />
        ) : (
          <div className="flex flex-col items-center justify-center min-h-[70vh] space-y-3">
            <div className="px-3 py-1 bg-rose-500/10 text-rose-600 border border-rose-500/20 text-[10px] font-bold rounded uppercase">Access Denied</div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">Senior Partner Authorization Required</h2>
            <p className="text-xs text-slate-500 max-w-sm text-center">System and tenant configurations are restricted to Partners.</p>
          </div>
        );
      case 'client_requests':
        return isBoss ? <PartnerClientRequestsPage /> : <EmployeeDashboard />;
      default:
        return isBoss ? <BossDashboard /> : <EmployeeDashboard />;
    }
  };

  const isSelfScrolling = ['house_rental_wizard', 'agreement_of_sale_wizard', 'release_deed_wizard', 'gift_deed_wizard', 'mortgage_deed_wizard', 'trust_deed_wizard', 'will_wizard', 'lease_agreement_wizard', 'special_power_of_attorney_wizard', 'template_partner_review', 'document_editor'].includes(activeTab);

  return (
    <div className={`flex-1 ${isSelfScrolling ? 'overflow-hidden flex flex-col h-full' : 'overflow-y-auto'} transition-colors ${
      isDark ? 'bg-[#0a0b0d] text-slate-100' : 'bg-[#F4F6F8] text-ink-black'
    }`}>
      {renderView()}
    </div>
  );
};

import { AcceptInvitationPage } from './pages/AcceptInvitationPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { ClientRegistrationPage } from './pages/ClientRegistrationPage';
import { ClientEmailVerificationPage } from './pages/ClientEmailVerificationPage';
import { ClientLayout } from './components/client/ClientLayout';
import { ClientDocumentPage, ClientDocumentsPage, ClientMattersPage } from './pages/client/ClientMatterPages';
import { ClientCasePage, ClientClaimPage, ClientSigningPage } from './pages/client/ClientWorkspacePages';
import { ClientDashboardPage } from './pages/client/ClientDashboardPage';
import { ClientAccountPage } from './pages/client/ClientAccountPage';
import { ClientHelpPage } from './pages/client/ClientHelpPage';
import { ClientServicesPage } from './pages/client/ClientServicesPage';
import { ClientRequestsPage } from './pages/client/ClientRequestsPage';
import { PartnerClientRequestsPage } from './pages/PartnerClientRequestsPage';
import { getLegacyRedirect, getNavTabFromPath, getRoleSafeReturnTo, getSafeReturnTo } from './routing';

const LoadingScreen: React.FC = () => <PageLoading message="Checking your session…" fullScreen />;

const RequireAuth: React.FC = () => {
  const { isAuthenticated, isAuthChecking, isLoggingOut } = useApp();
  const location = useLocation();
  if (isAuthChecking) return <LoadingScreen />;
  if (!isAuthenticated) {
    if (isLoggingOut) return <Navigate to="/login" replace />;
    const returnTo = getSafeReturnTo(`${location.pathname}${location.search}`);
    const search = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : '';
    return <Navigate to={`/login${search}`} replace />;
  }
  return <Outlet />;
};

const PublicEntry: React.FC = () => {
  const { isAuthenticated, isAuthChecking, currentUser } = useApp();
  const location = useLocation();
  if (isAuthChecking) return <LoadingScreen />;
  if (isAuthenticated) {
    const returnTo = getRoleSafeReturnTo(new URLSearchParams(location.search).get('returnTo'), currentUser.role);
    return <Navigate to={returnTo ?? (currentUser.role === 'boss' ? '/partner-dashboard' : currentUser.role === 'client' ? '/client' : '/my-workbench')} replace />;
  }
  return <LandingPage />;
};

const LoginEntry: React.FC = () => {
  const { isAuthenticated, isAuthChecking, currentUser } = useApp();
  const location = useLocation();
  if (isAuthChecking) return <LoadingScreen />;
  if (isAuthenticated) {
    const returnTo = getRoleSafeReturnTo(new URLSearchParams(location.search).get('returnTo'), currentUser.role);
    return <Navigate to={returnTo ?? (currentUser.role === 'boss' ? '/partner-dashboard' : currentUser.role === 'client' ? '/client' : '/my-workbench')} replace />;
  }
  return <LoginPage />;
};

const LegacyLoginRedirect: React.FC = () => {
  const location = useLocation();
  const returnTo = getSafeReturnTo(new URLSearchParams(location.search).get('returnTo'));
  const query = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : '';
  return <Navigate to={`/login${query}`} replace />;
};

const TokenRoute: React.FC<{ type: 'invite' | 'reset' }> = ({ type }) => {
  const { token = '' } = useParams();
  const { theme } = useApp();
  return <div className={theme === 'dark' ? 'dark' : ''}>
    {type === 'invite' ? <AcceptInvitationPage token={token} /> : <ResetPasswordPage token={token} />}
  </div>;
};

const RouteContent: React.FC = () => {
  const location = useLocation();
  return getNavTabFromPath(location.pathname) ? <MainContent /> : <Navigate to="/my-workbench" replace />;
};

const RoleRoute: React.FC<{ role: 'boss' }> = ({ role }) => {
  const { currentUser } = useApp();
  if (currentUser.role !== role) {
    return <div className="flex min-h-[70vh] flex-col items-center justify-center space-y-3">
      <div className="rounded border border-rose-500/20 bg-rose-500/10 px-3 py-1 text-[10px] font-bold uppercase text-rose-600">Access Denied</div>
      <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">Senior Partner Authorization Required</h2>
      <p className="max-w-sm text-center text-xs text-slate-500">This area is restricted to authorized Partners.</p>
    </div>;
  }
  return <RouteContent />;
};

const LegacyEditorRedirect: React.FC = () => {
  const { selectedDocumentId } = useApp();
  const target = selectedDocumentId
    ? `/document-vault/${encodeURIComponent(selectedDocumentId)}/edit`
    : '/document-vault';
  return <Navigate to={target} replace />;
};

const LegacyWizardRedirect: React.FC = () => {
  const location = useLocation();
  const target = getLegacyRedirect(location.pathname);
  return <Navigate to={`${target ?? '/document-generator'}${location.search}`} replace />;
};

const WorkspaceLayout: React.FC = () => {
  const { theme, currentUser } = useApp();
  const isDark = theme === 'dark';
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = React.useState(false);
  if (currentUser.role === 'client') return <Navigate to="/client" replace />;
  return (
    <div className={`h-screen flex flex-col selection:bg-blue-900/30 selection:text-blue-900 transition-colors ${
      isDark ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>
      <Header onToggleMobileSidebar={() => setIsMobileSidebarOpen(prev => !prev)} />
      <div className="flex-1 flex overflow-hidden relative">
        {isMobileSidebarOpen && (
          <div className="fixed inset-0 bg-black/30 z-35 md:hidden" onClick={() => setIsMobileSidebarOpen(false)} />
        )}
        <Sidebar isOpen={isMobileSidebarOpen} onClose={() => setIsMobileSidebarOpen(false)} />
        <Outlet />
      </div>
      <CommandPalette />
      <Toast />
    </div>
  );
};

const RequireClient: React.FC = () => {
  const { currentUser } = useApp();
  if (currentUser.role !== 'client') {
    return <Navigate to={currentUser.role === 'boss' ? '/partner-dashboard' : '/my-workbench'} replace />;
  }
  return <Outlet />;
};

export function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <Routes>
          <Route path="/" element={<PublicEntry />} />
          <Route path="/login" element={<LoginEntry />} />
          <Route path="/login/partner" element={<LegacyLoginRedirect />} />
          <Route path="/login/lawyer" element={<LegacyLoginRedirect />} />
          <Route path="/client/login" element={<LegacyLoginRedirect />} />
          <Route path="/client/register" element={<ClientRegistrationPage />} />
          <Route path="/client/verify-email" element={<ClientEmailVerificationPage />} />
          <Route path="/services" element={<ClientServicesPage />} />
          <Route path="/accept-invitation/:token" element={<TokenRoute type="invite" />} />
          <Route path="/reset-password/:token" element={<TokenRoute type="reset" />} />
          <Route element={<RequireAuth />}>
            <Route element={<RequireClient />}>
              <Route path="/client" element={<ClientLayout />}>
                <Route index element={<ClientDashboardPage />} />
                <Route path="account" element={<ClientAccountPage />} />
                <Route path="help" element={<ClientHelpPage />} />
                <Route path="services" element={<ClientServicesPage />} />
                <Route path="requests" element={<ClientRequestsPage />} />
                <Route path="matters" element={<ClientMattersPage />} />
                <Route path="matters/:matterId" element={<ClientCasePage />} />
                <Route path="claim/:token" element={<ClientClaimPage />} /><Route path="signatures/:signerId" element={<ClientSigningPage />} /><Route path="documents" element={<ClientDocumentsPage />} />
                <Route path="documents/:releaseId" element={<ClientDocumentPage />} />
                <Route path="*" element={<Navigate to="/client" replace />} />
              </Route>
            </Route>
            <Route element={<WorkspaceLayout />}>
              <Route path="partner-dashboard" element={<RoleRoute role="boss" />} />
              <Route path="partner/client-requests" element={<RoleRoute role="boss" />} />
              <Route path="my-workbench" element={<RouteContent />} />
              <Route path="lawyer-workbench" element={<RoleRoute role="boss" />} />
              <Route path="template-studio" element={<RouteContent />} />
              <Route path="template-studio/review/:templateId" element={<RoleRoute role="boss" />} />
              <Route path="document-generator">
                <Route index element={<RouteContent />} />
                <Route path="house-rental-wizard" element={<RouteContent />} />
                <Route path="agreement-of-sale-wizard" element={<RouteContent />} />
                <Route path="release-deed-wizard" element={<RouteContent />} />
                <Route path="gift-deed-wizard" element={<RouteContent />} />
                <Route path="mortgage-deed-wizard" element={<RouteContent />} />
                <Route path="trust-deed-wizard" element={<RouteContent />} />
                <Route path="will-wizard" element={<RouteContent />} />
                <Route path="lease-agreement-wizard" element={<RouteContent />} />
                <Route path="special-power-of-attorney-wizard" element={<RouteContent />} />
              </Route>
              <Route path="document-vault" element={<RouteContent />} />
              <Route path="document-vault/:documentId" element={<RouteContent />} />
              <Route path="document-vault/:documentId/edit" element={<RouteContent />} />
              <Route path="document-editor" element={<LegacyEditorRedirect />} />
              <Route path="template-review" element={<Navigate to="/template-studio" replace />} />
              <Route path="payments-delivery" element={<RouteContent />} />
              <Route path="workflow-kanban" element={<RouteContent />} />
              <Route path="activity-logs" element={<RouteContent />} />
              <Route path="firm-analytics" element={<RoleRoute role="boss" />} />
              <Route path="settings" element={<RoleRoute role="boss" />} />
              <Route path="house-rental-wizard" element={<LegacyWizardRedirect />} />
              <Route path="agreement-of-sale-wizard" element={<LegacyWizardRedirect />} />
              <Route path="release-deed-wizard" element={<LegacyWizardRedirect />} />
              <Route path="gift-deed-wizard" element={<LegacyWizardRedirect />} />
              <Route path="mortgage-deed-wizard" element={<LegacyWizardRedirect />} />
              <Route path="trust-deed-wizard" element={<LegacyWizardRedirect />} />
              <Route path="will-wizard" element={<LegacyWizardRedirect />} />
              <Route path="lease-agreement-wizard" element={<LegacyWizardRedirect />} />
              <Route path="special-power-of-attorney-wizard" element={<LegacyWizardRedirect />} />
              <Route path="*" element={<Navigate to="/my-workbench" replace />} />
            </Route>
          </Route>
        </Routes>
      </AppProvider>
    </BrowserRouter>
  );
}

export default App;
