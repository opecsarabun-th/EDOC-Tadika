/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AppModule } from './types/etadika';
import { LoginView } from './components/LoginView';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { CentersView } from './components/CentersView';
import { DocumentsView } from './components/DocumentsView';
import { UsersView } from './components/UsersView';
import { NewsView } from './components/NewsView';
import { ActivitiesView } from './components/ActivitiesView';
import { ChatView } from './components/ChatView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'เกิดข้อผิดพลาดในการแสดงผล' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm space-y-3">
            <img
              src="./assets/aistudio/image_ac7d958d.png"
              alt="โลโก้ สช."
              className="h-12 w-12 object-contain mx-auto"
            />
            <h1 className="font-display text-lg font-bold text-slate-900">
              ไม่สามารถแสดงผลหน้าเว็บได้ชั่วคราว
            </h1>
            <p className="text-xs text-slate-600">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
            >
              โหลดหน้าใหม่
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function MainApp() {
  const { user, loading } = useAuth();
  const [activeModule, setActiveModule] = useState<AppModule>('dashboard');

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <img
          src="./assets/aistudio/image_ac7d958d.png"
          alt="โลโก้ สช."
          className="h-14 w-14 object-contain mb-3 animate-pulse"
        />
        <div className="h-8 w-8 rounded-full border-3 border-emerald-700 border-t-transparent animate-spin" />
        <p className="mt-3 text-sm font-medium text-slate-600">
          กำลังเตรียมระบบสารสนเทศ E-TADIKA...
        </p>
      </div>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  const handleNavigate = (module: AppModule) => {
    // Client-side route guard aligned with backend RBAC
    if (module === 'users' && !['super_admin', 'agency_admin'].includes(user.role)) {
      setActiveModule('dashboard');
      return;
    }
    if (module === 'settings' && user.role !== 'super_admin') {
      setActiveModule('dashboard');
      return;
    }
    setActiveModule(module);
  };

  return (
    <AppShell activeModule={activeModule} onNavigate={handleNavigate}>
      {activeModule === 'dashboard' && <DashboardView onNavigate={handleNavigate} />}
      {activeModule === 'centers' && <CentersView />}
      {activeModule === 'documents' && <DocumentsView />}
      {activeModule === 'users' && <UsersView />}
      {activeModule === 'news' && <NewsView />}
      {activeModule === 'activities' && <ActivitiesView />}
      {activeModule === 'chat' && <ChatView />}
      {activeModule === 'reports' && <ReportsView />}
      {activeModule === 'settings' && <SettingsView />}
    </AppShell>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </AppErrorBoundary>
  );
}
