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

function MainApp() {
  const { user, loading } = useAuth();
  const [activeModule, setActiveModule] = useState<AppModule>('dashboard');

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <img
          src="/assets/aistudio/image_ac7d958d.png"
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
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
