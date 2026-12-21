import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AppProvider, useApp } from '@/context/AppContext';
import { AuthProvider } from '@/context/AuthContext';
import { TimeTravelProvider } from '@/context/TimeTravelContext';
import { TimeTravelPortal } from '@/components/cinematic/TimeTravelPortal';
import { AppShell } from '@/components/layout/AppShell';
import { ErrorBoundary, LoadingScreen, ToastContainer } from '@/components/common/CommonUI';
import { WelcomeModal } from '@/components/common/WelcomeModal';
import { CommandPalette } from '@/components/common/CommandPalette';
import { QuickAddModal } from '@/components/common/QuickAddModal';
import { GuestExpiredBanner, NotFoundPage, OfflineFallbackPage } from '@/pages/FallbackPages';
import { TOOL_BY_ID } from '@/constants/tools';

// Route-based code splitting so initial Explore & Dashboard load stay fast
const ExplorePage = lazy(() =>
  import('@/pages/ExplorePage').then((m) => ({ default: m.ExplorePage })),
);
const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const ToolsIndexPage = lazy(() =>
  import('@/pages/ToolsIndexPage').then((m) => ({ default: m.ToolsIndexPage })),
);
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const AuthPage = lazy(() =>
  import('@/pages/AuthPage').then((m) => ({ default: m.AuthPage })),
);

const StudyPlannerPage = lazy(() =>
  import('@/pages/tools/StudyPlannerPage').then((m) => ({ default: m.StudyPlannerPage })),
);
const ExamCountdownPage = lazy(() =>
  import('@/pages/tools/ExamCountdownPage').then((m) => ({ default: m.ExamCountdownPage })),
);
const FocusTimerPage = lazy(() =>
  import('@/pages/tools/FocusTimerPage').then((m) => ({ default: m.FocusTimerPage })),
);
const AttendancePage = lazy(() =>
  import('@/pages/tools/AttendancePage').then((m) => ({ default: m.AttendancePage })),
);
const CgpaPage = lazy(() =>
  import('@/pages/tools/CgpaPage').then((m) => ({ default: m.CgpaPage })),
);
const QuizFlashcardsPage = lazy(() =>
  import('@/pages/tools/QuizFlashcardsPage').then((m) => ({ default: m.QuizFlashcardsPage })),
);
const MathToolkitPage = lazy(() =>
  import('@/pages/tools/MathToolkitPage').then((m) => ({ default: m.MathToolkitPage })),
);
const PdfToolkitPage = lazy(() =>
  import('@/pages/tools/PdfToolkitPage').then((m) => ({ default: m.PdfToolkitPage })),
);
const ResumeBuilderPage = lazy(() =>
  import('@/pages/tools/ResumeBuilderPage').then((m) => ({ default: m.ResumeBuilderPage })),
);
const ExpenseTrackerPage = lazy(() =>
  import('@/pages/tools/ExpenseTrackerPage').then((m) => ({ default: m.ExpenseTrackerPage })),
);

const StartupRedirectHandler: React.FC = () => {
  const { preferences, ready } = useApp();
  const navigate = useNavigate();
  const [checked, setChecked] = React.useState(false);

  useEffect(() => {
    if (!ready || checked) return;
    setChecked(true);
    if (window.location.pathname === '/' || window.location.pathname === import.meta.env.BASE_URL) {
      if (preferences.startupScreen === 'dashboard') {
        navigate('/dashboard', { replace: true });
      } else if (preferences.startupScreen === 'last-tool' && preferences.lastTool) {
        const meta = TOOL_BY_ID[preferences.lastTool];
        if (meta) navigate(meta.route, { replace: true });
      }
    }
  }, [ready, checked, preferences.startupScreen, preferences.lastTool, navigate]);

  return null;
};

export const App: React.FC = () => {
  const basename = import.meta.env.BASE_URL === '/' ? '/' : import.meta.env.BASE_URL.replace(/\/$/, '');

  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppProvider>
          <BrowserRouter basename={basename}>
            <TimeTravelProvider>
              <StartupRedirectHandler />
              <AppShell>
                <Suspense fallback={<LoadingScreen />}>
                  <Routes>
                    <Route path="/" element={<ExplorePage />} />
                    <Route path="/explore" element={<Navigate to="/" replace />} />
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/tools" element={<ToolsIndexPage />} />
                    <Route path="/tools/planner" element={<StudyPlannerPage />} />
                    <Route path="/tools/exams" element={<ExamCountdownPage />} />
                    <Route path="/tools/focus" element={<FocusTimerPage />} />
                    <Route path="/tools/attendance" element={<AttendancePage />} />
                    <Route path="/tools/cgpa" element={<CgpaPage />} />
                    <Route path="/tools/flashcards" element={<QuizFlashcardsPage />} />
                    <Route path="/tools/math" element={<MathToolkitPage />} />
                    <Route path="/tools/pdf" element={<PdfToolkitPage />} />
                    <Route path="/tools/resume" element={<ResumeBuilderPage />} />
                    <Route path="/tools/expenses" element={<ExpenseTrackerPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="/auth" element={<AuthPage />} />
                    <Route path="/offline" element={<OfflineFallbackPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Suspense>
              </AppShell>
              <TimeTravelPortal />
              <WelcomeModal />
              <CommandPalette />
              <QuickAddModal />
              <GuestExpiredBanner />
              <ToastContainer />
            </TimeTravelProvider>
          </BrowserRouter>
        </AppProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
};

export default App;
