import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminRoute } from '@/components/AdminRoute';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RecruiterRoute } from '@/components/RecruiterRoute';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { AppShell } from '@/layouts/AppShell';
import { AdminPage } from '@/pages/AdminPage';
import { ApplicationsPage } from '@/pages/ApplicationsPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { FindJobsPage } from '@/pages/FindJobsPage';
import { InboxPage } from '@/pages/InboxPage';
import { InterviewPrepPage } from '@/pages/InterviewPrepPage';
import { JobDetailsPage } from '@/pages/JobDetailsPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { QuickProfileSetupPage } from '@/pages/QuickProfileSetupPage';
import { RecruiterPage } from '@/pages/RecruiterPage';
import { ResumeAnalyzerPage } from '@/pages/ResumeAnalyzerPage';
import { SalaryNegotiatorPage } from '@/pages/SalaryNegotiatorPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter>
          <AuthProvider>
            <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/setup-profile" element={<QuickProfileSetupPage />} />
              <Route element={<AppShell />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/resume-analyzer" element={<ResumeAnalyzerPage />} />
                <Route path="/jobs" element={<FindJobsPage />} />
                <Route path="/jobs/:id" element={<JobDetailsPage />} />
                <Route path="/applications" element={<ApplicationsPage />} />
                <Route path="/interview-prep" element={<InterviewPrepPage />} />
                <Route path="/salary-negotiator" element={<SalaryNegotiatorPage />} />
                <Route path="/inbox" element={<InboxPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
              </Route>
            </Route>

            <Route element={<RecruiterRoute />}>
              <Route element={<AppShell />}>
                <Route path="/recruiter" element={<RecruiterPage />} />
              </Route>
            </Route>

            <Route element={<AdminRoute />}>
              <Route element={<AppShell />}>
                <Route path="/admin" element={<AdminPage />} />
              </Route>
            </Route>

            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
