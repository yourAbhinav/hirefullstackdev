import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { PublicLayout } from './components/PublicLayout';
import { AdminLayout } from './components/AdminLayout';
import { HomePage } from './pages/public/HomePage';
import { JobsPage } from './pages/public/JobsPage';
import { DevelopersPage } from './pages/public/DevelopersPage';
import { ContactPage, HowItWorksPage, LegalPage, PricingPage, TestimonialsPage } from './pages/public/StaticPages';
import { LoginPage } from './pages/public/LoginPage';
import { RegisterPage } from './pages/public/RegisterPage';
import { ApplyPage } from './pages/developer/ApplyPage';
import { ProfilePage } from './pages/developer/ProfilePage';
import { MyApplicationsPage } from './pages/developer/MyApplicationsPage';
import { SavedJobsPage } from './pages/developer/SavedJobsPage';
import { CompanyDashboardPage } from './pages/company/CompanyDashboardPage';
import { CompanyJobsPage } from './pages/company/CompanyJobsPage';
import { CompanyApplicantsPage } from './pages/company/CompanyApplicantsPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminJobsPage } from './pages/admin/AdminJobsPage';
import { AdminApplicationsPage } from './pages/admin/AdminApplicationsPage';
import { AdminResumesPage } from './pages/admin/AdminResumesPage';
import { AdminAccountsPage } from './pages/admin/AdminAccountsPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminLogsPage } from './pages/admin/AdminLogsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          {/* Public + Developer + Company layout */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/jobs" element={<JobsPage />} />
            <Route path="/developers" element={<DevelopersPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/testimonials" element={<TestimonialsPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/privacy" element={<LegalPage title="Privacy Policy" summary="How we collect, store, and protect developer and company information." />} />
            <Route path="/terms" element={<LegalPage title="Terms of Service" summary="Guidelines governing account usage, job postings, and applications." />} />
            <Route path="/cookies" element={<LegalPage title="Cookie Policy" summary="How HTTP-only session cookies keep your account signed in securely." />} />

            {/* Developer portal */}
            <Route path="/apply" element={<ApplyPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/applications" element={<MyApplicationsPage />} />
            <Route path="/saved-jobs" element={<SavedJobsPage />} />

            {/* Company portal */}
            <Route path="/company/dashboard" element={<CompanyDashboardPage />} />
            <Route path="/company/jobs" element={<CompanyJobsPage />} />
            <Route path="/company/applicants" element={<CompanyApplicantsPage />} />
          </Route>

          {/* Admin portal */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="jobs" element={<AdminJobsPage />} />
            <Route path="applications" element={<AdminApplicationsPage />} />
            <Route path="resumes" element={<AdminResumesPage />} />
            <Route path="admins" element={<AdminAccountsPage />} />
            <Route path="analytics" element={<AdminAnalyticsPage />} />
            <Route path="logs" element={<AdminLogsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
