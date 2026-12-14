import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { apiFetch, camel, setApiUser } from '../lib/api';
import { fixAssetUrls } from '../lib/assets';
import { GeneralSettings, LocationsSettings, UserProfile } from '../types/etadika';

interface BootstrapStatus {
  hasSuperAdmin: boolean;
  hasPasswordAdmin: boolean;
  settings: GeneralSettings;
  locations?: LocationsSettings;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  bootstrap: BootstrapStatus | null;
  apiFetch: (url: string, options?: RequestInit) => Promise<Response>;
  loginWithCredentials: (username: string, password: string) => Promise<void>;
  claimInitialAdmin: (payload: {
    username: string;
    password: string;
    fullName: string;
    email: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshBootstrap: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const BAD_CREDENTIALS = 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง';
const SUSPENDED = 'บัญชีผู้ใช้งานนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [bootstrap, setBootstrap] = useState<BootstrapStatus | null>(null);

  // ต้องตั้งค่า api user ทันทีที่ตั้ง state (ก่อน child effect ทำงาน)
  const applyUser = useCallback((profile: UserProfile | null) => {
    setApiUser(profile);
    setUserState(profile);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const { data, error } = await supabase.rpc('get_bootstrap');
      if (error) throw error;
      setBootstrap(fixAssetUrls(data) as BootstrapStatus);
    } catch (err) {
      console.error('Bootstrap fetch error:', err);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    refreshBootstrap();

    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const session = data.session;
        if (session) {
          const { data: row } = await supabase
            .from('users')
            .select('*')
            .eq('uid', session.user.id)
            .maybeSingle();
          const profile = row ? camel<UserProfile>(row) : null;
          if (!cancelled) {
            if (profile && profile.isActive) {
              applyUser(profile);
            } else {
              await supabase.auth.signOut();
              applyUser(null);
            }
          }
        }
      } catch (err) {
        console.error('Session restore error:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') applyUser(null);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [applyUser, refreshBootstrap]);

  const loginWithCredentials = useCallback(
    async (identifier: string, password: string) => {
      const { data: email, error: resolveError } = await supabase.rpc('resolve_login_email', {
        p_identifier: identifier,
      });
      if (resolveError) throw new Error('ไม่สามารถเข้าสู่ระบบได้ กรุณาลองใหม่อีกครั้ง');
      if (!email) throw new Error(BAD_CREDENTIALS);

      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        throw new Error(/banned/i.test(signInError.message) ? SUSPENDED : BAD_CREDENTIALS);
      }

      const { data, error } = await supabase.rpc('record_login', { p_method: 'password' });
      if (error) {
        await supabase.auth.signOut();
        throw new Error(error.message || SUSPENDED);
      }
      applyUser(camel<UserProfile>(data));
    },
    [applyUser]
  );

  const claimInitialAdmin = useCallback(
    async (payload: { username: string; password: string; fullName: string; email: string }) => {
      const { error } = await supabase.rpc('claim_initial_admin', {
        p_username: payload.username,
        p_password: payload.password,
        p_full_name: payload.fullName,
        p_email: payload.email,
      });
      if (error) throw new Error(error.message || 'ไม่สามารถตั้งค่าผู้ดูแลระบบได้');
      await loginWithCredentials(payload.username, payload.password);
      await refreshBootstrap();
    },
    [loginWithCredentials, refreshBootstrap]
  );

  const logout = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } finally {
      applyUser(null);
    }
  }, [applyUser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        bootstrap,
        apiFetch,
        loginWithCredentials,
        claimInitialAdmin,
        logout,
        refreshBootstrap,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
