import { Loader2 } from 'lucide-react';
import { AppShell, ToastContainer } from './components/AppShell.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { AutoApplySettingsPage } from './pages/AutoApplySettingsPage.tsx';
import { DiscoverPage } from './pages/DiscoverPage.tsx';
import { InternshipDetailsPage } from './pages/InternshipDetailsPage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { MyApplicationsPage } from './pages/MyApplicationsPage.tsx';
import { NotificationsPage } from './pages/NotificationsPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { ResumeStudioPage } from './pages/ResumeStudioPage.tsx';
import { ResumeUploadOnboardingPage } from './pages/ResumeUploadOnboardingPage.tsx';
import { SelectedInternshipsPage } from './pages/SelectedInternshipsPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { SkillGapPage } from './pages/SkillGapPage.tsx';

function InternPilotRouter() {
  const { user, authReady, loadingData, page, uploadedResume } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-2 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Initializing InternPilot AI...</span>
        </div>
      </div>
    );
  }

  if (page === 'landing') {
    return <LandingPage />;
  }

  if (!user || page === 'auth') {
    return <AuthPage />;
  }

  if (loadingData && !uploadedResume) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-2 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading your verified student workspace...</span>
        </div>
      </div>
    );
  }

  // Mandatory Resume Upload Onboarding before entering workspace
  if (page === 'upload-resume' || !uploadedResume || !uploadedResume.verifiedByUser) {
    return <ResumeUploadOnboardingPage />;
  }

  return (
    <AppShell>
      {page === 'applications' && <MyApplicationsPage />}
      {page === 'discover' && <DiscoverPage />}
      {page === 'details' && <InternshipDetailsPage />}
      {page === 'selected' && <SelectedInternshipsPage />}
      {page === 'resume-studio' && <ResumeStudioPage />}
      {page === 'auto-apply' && <AutoApplySettingsPage />}
      {page === 'skills' && <SkillGapPage />}
      {page === 'notifications' && <NotificationsPage />}
      {page === 'profile' && <ProfilePage />}
      {page === 'settings' && <SettingsPage />}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <InternPilotRouter />
        <ToastContainer />
      </AppProvider>
    </ErrorBoundary>
  );
}
