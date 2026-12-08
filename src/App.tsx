/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import {
  BarChart3,
  Building2,
  Download,
  FilePlus2,
  Flag,
  History,
  LayoutDashboard,
  SlidersHorizontal,
  UserCheck,
  UserCog,
} from 'lucide-react';
import { apiRequest, setAuthToken } from './api.ts';
import { TopNav } from './components/TopNav.tsx';
import { AdminDashboardPage, AdminReportsPage, AdminRulesPage, AdminUsersPage } from './pages/AdminPages.tsx';
import { LoginPage, RegisterPage } from './pages/AuthPages.tsx';
import { AboutProjectPage, LandingPage } from './pages/LandingAndAboutPages.tsx';
import {
  AnalysisResultPage,
  AnalyzeJobPage,
  DetectionHistoryPage,
  UserDashboardPage,
} from './pages/UserWorkspacePages.tsx';
import {
  CompanyVerificationPage,
  ReportSuspiciousJobPage,
  UserProfilePage,
} from './pages/VerificationAndReportingPages.tsx';
import type { AnalysisReport, AuthUser, PageId } from './types.ts';

const WORKSPACE_PAGES = new Set<PageId>([
  'dashboard',
  'analyze',
  'result',
  'history',
  'report',
  'profile',
  'admin-dashboard',
  'admin-users',
  'admin-reports',
  'admin-rules',
]);

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageId>('landing');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeReport, setActiveReport] = useState<AnalysisReport | null>(null);

  const navigate = (page: PageId) => {
    if (WORKSPACE_PAGES.has(page) && !user) {
      setCurrentPage('login');
      return;
    }
    if (page.startsWith('admin-') && user?.role !== 'ROLE_ADMIN') {
      setCurrentPage('dashboard');
      return;
    }
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthSuccess = (loggedInUser: AuthUser) => {
    setUser(loggedInUser);
    setCurrentPage(loggedInUser.role === 'ROLE_ADMIN' ? 'admin-dashboard' : 'dashboard');
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setActiveReport(null);
    setCurrentPage('landing');
  };

  const openSavedResult = async (resultId: number) => {
    try {
      const report = await apiRequest<AnalysisReport>(`/api/history/${resultId}`);
      setActiveReport(report);
      setCurrentPage('result');
    } catch {
      setCurrentPage('history');
    }
  };

  const isWorkspaceView = user !== null && WORKSPACE_PAGES.has(currentPage);

  const sidebarItems: Array<{ id: PageId; label: string; icon: typeof LayoutDashboard; adminOnly?: boolean }> = [
    { id: 'dashboard', label: 'User Dashboard', icon: LayoutDashboard },
    { id: 'analyze', label: 'Analyze a Job', icon: FilePlus2 },
    { id: 'history', label: 'Detection History', icon: History },
    { id: 'report', label: 'Report Scam', icon: Flag },
    { id: 'companies', label: 'Company Registry', icon: Building2 },
    { id: 'profile', label: 'Profile & Alerts', icon: UserCog },
    { id: 'admin-dashboard', label: 'Admin Analytics', icon: BarChart3, adminOnly: true },
    { id: 'admin-reports', label: 'Manage Reports', icon: UserCheck, adminOnly: true },
    { id: 'admin-users', label: 'Manage Users', icon: UserCog, adminOnly: true },
    { id: 'admin-rules', label: 'Detection Rules', icon: SlidersHorizontal, adminOnly: true },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <TopNav currentPage={currentPage} user={user} onNavigate={navigate} onLogout={handleLogout} />

      {isWorkspaceView ? (
        <div className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 flex flex-col lg:flex-row gap-8">
          <aside className="lg:w-60 shrink-0">
            <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/70 space-y-1">
              <div className="px-2 pb-3 mb-2 border-b border-slate-200">
                <p className="text-xs font-semibold text-slate-900 truncate">{user.fullName}</p>
                <p className="text-[11px] font-mono text-slate-500 truncate">{user.role}</p>
              </div>
              {sidebarItems
                .filter((item) => !item.adminOnly || user.role === 'ROLE_ADMIN')
                .map((item) => {
                  const Icon = item.icon;
                  const active = currentPage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-md transition-colors text-left cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-700 hover:bg-slate-200/70 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              <div className="pt-3 mt-3 border-t border-slate-200">
                <a
                  href="/api/download-project-zip"
                  download="FakeJobScamDetectionPortal-JavaSpringBoot.zip"
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-50 rounded-md whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Java Source (.zip)</span>
                </a>
              </div>
            </div>
          </aside>

          <main className="flex-1 min-w-0">
            {currentPage === 'dashboard' && (
              <UserDashboardPage onNavigate={navigate} onOpenResult={openSavedResult} />
            )}
            {currentPage === 'analyze' && (
              <AnalyzeJobPage
                onAnalysisComplete={(report) => {
                  setActiveReport(report);
                  setCurrentPage('result');
                }}
              />
            )}
            {currentPage === 'result' && <AnalysisResultPage report={activeReport} onNavigate={navigate} />}
            {currentPage === 'history' && (
              <DetectionHistoryPage onOpenResult={openSavedResult} onNavigate={navigate} />
            )}
            {currentPage === 'report' && <ReportSuspiciousJobPage />}
            {currentPage === 'profile' && (
              <UserProfilePage
                user={user}
                onProfileUpdated={(newName) => setUser((prev) => (prev ? { ...prev, fullName: newName } : prev))}
              />
            )}
            {currentPage === 'admin-dashboard' && user.role === 'ROLE_ADMIN' && <AdminDashboardPage />}
            {currentPage === 'admin-users' && user.role === 'ROLE_ADMIN' && <AdminUsersPage />}
            {currentPage === 'admin-reports' && user.role === 'ROLE_ADMIN' && <AdminReportsPage />}
            {currentPage === 'admin-rules' && user.role === 'ROLE_ADMIN' && <AdminRulesPage />}
          </main>
        </div>
      ) : (
        <main className="flex-1">
          {currentPage === 'landing' && <LandingPage user={user} onNavigate={navigate} />}
          {currentPage === 'about' && <AboutProjectPage onNavigate={navigate} />}
          {currentPage === 'companies' && <CompanyVerificationPage />}
          {currentPage === 'register' && (
            <RegisterPage onAuthSuccess={handleAuthSuccess} onNavigate={navigate} />
          )}
          {currentPage === 'login' && (
            <LoginPage onAuthSuccess={handleAuthSuccess} onNavigate={navigate} />
          )}
        </main>
      )}

      <footer className="border-t border-slate-200 bg-slate-50 py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-semibold text-slate-900">VeriJob Shield</span>
            <span>Fake Job &amp; Recruitment Scam Detection Portal</span>
            <span>·</span>
            <span>Risk assessments only; not definitive legal verification</span>
          </div>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => navigate('about')} className="hover:text-slate-900 cursor-pointer">
              About Project
            </button>
            <button type="button" onClick={() => navigate('companies')} className="hover:text-slate-900 cursor-pointer">
              Company Registry
            </button>
            <a
              href="/api/download-project-zip"
              download="FakeJobScamDetectionPortal-JavaSpringBoot.zip"
              className="font-semibold text-blue-800 hover:underline"
            >
              Download Java Spring Boot (.zip)
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
