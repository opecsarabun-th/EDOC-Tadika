/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { asset } from './lib/assets';
import React, { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { isSupabaseConfigured } from './lib/supabase';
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
          src={asset('/assets/aistudio/image_ac7d958d.png')}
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
  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-amber-200 bg-white p-6 shadow-sm text-center">
          <h1 className="text-lg font-bold text-slate-800">ยังไม่ได้ตั้งค่า Supabase</h1>
          <p className="mt-2 text-sm text-slate-600">
            กรุณากำหนด <code>VITE_SUPABASE_URL</code> และ <code>VITE_SUPABASE_ANON_KEY</code>{' '}
            (ไฟล์ <code>.env</code> หรือ GitHub Secrets) แล้ว build ใหม่
          </p>
        </div>
      </div>
    );
  }
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
