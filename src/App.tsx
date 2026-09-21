import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { LandingPage } from './components/auth/LandingPage';
import { Header } from './components/common/Header';
import { Sidebar } from './components/common/Sidebar';
import { CommandPalette } from './components/common/CommandPalette';
import { Toast } from './components/common/Toast';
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
  const { activeTab, theme, currentUser } = useApp();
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
        return <DocumentGenerator />;
      case 'house_rental_wizard':
        return <HouseRentalWizard />;
      case 'agreement_of_sale_wizard':
        return <AgreementOfSaleWizard />;
      case 'release_deed_wizard':
        return <ReleaseDeedWizard />;
      case 'gift_deed_wizard':
        return <GiftDeedWizard />;
      case 'mortgage_deed_wizard':
        return <MortgageDeedWizard />;
      case 'trust_deed_wizard':
        return <TrustDeedWizard />;
      case 'will_wizard':
        return <WillWizard />;
      case 'lease_agreement_wizard':
        return <LeaseAgreementWizard />;
      case 'special_power_of_attorney_wizard':
        return <SpecialPowerOfAttorneyWizard />;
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

const AppShellContent: React.FC = () => {
  const { isAuthenticated, theme } = useApp();
  const isDark = theme === 'dark';
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = React.useState(false);

  const path = window.location.pathname;
  const isAcceptInvitation = path.startsWith('/accept-invitation/');
  const isResetPassword = path.startsWith('/reset-password/');

  if (isAcceptInvitation) {
    const token = path.substring('/accept-invitation/'.length);
    return (
      <div className={isDark ? 'dark' : ''}>
        <AcceptInvitationPage token={token} />
      </div>
    );
  }

  if (isResetPassword) {
    const token = path.substring('/reset-password/'.length);
    return (
      <div className={isDark ? 'dark' : ''}>
        <ResetPasswordPage token={token} />
      </div>
    );
  }

  return (
    <div className={`h-screen flex flex-col selection:bg-blue-900/30 selection:text-blue-900 transition-colors ${
      isDark ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>
      {!isAuthenticated ? (
        <LandingPage />
      ) : (
        <>
          <Header onToggleMobileSidebar={() => setIsMobileSidebarOpen(prev => !prev)} />
          <div className="flex-1 flex overflow-hidden relative">
            {isMobileSidebarOpen && (
              <div 
                className="fixed inset-0 bg-black/30 z-35 md:hidden" 
                onClick={() => setIsMobileSidebarOpen(false)}
              />
            )}
            <Sidebar isOpen={isMobileSidebarOpen} onClose={() => setIsMobileSidebarOpen(false)} />
            <MainContent />
          </div>
          <CommandPalette />
          <Toast />
        </>
      )}
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppShellContent />
    </AppProvider>
  );
}

export default App;
