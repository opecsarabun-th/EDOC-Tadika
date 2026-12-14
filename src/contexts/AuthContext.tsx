import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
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
  loginWithGoogle: () => Promise<void>;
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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [bootstrap, setBootstrap] = useState<BootstrapStatus | null>(null);

  // Tokens held strictly in memory (never localStorage/sessionStorage)
  const localTokenRef = useRef<string | null>(null);
  const firebaseUserRef = useRef<FirebaseUser | null>(null);

  const refreshBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/bootstrap-status');
      if (res.ok) {
        const data = (await res.json()) as BootstrapStatus;
        setBootstrap(data);
      }
    } catch (err) {
      console.error('Bootstrap fetch error:', err);
    }
  }, []);

  const getToken = useCallback(async (): Promise<string | null> => {
    if (localTokenRef.current) return localTokenRef.current;
    if (firebaseUserRef.current) {
      return await firebaseUserRef.current.getIdToken();
    }
    return null;
  }, []);

  const apiFetch = useCallback(
    async (url: string, options: RequestInit = {}) => {
      const token = await getToken();
      const headers = new Headers(options.headers);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(url, { ...options, headers });
    },
    [getToken]
  );

  useEffect(() => {
    refreshBootstrap();
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      firebaseUserRef.current = fbUser;
      if (fbUser && !localTokenRef.current) {
        try {
          const idToken = await fbUser.getIdToken();
          const res = await fetch('/api/auth/google', {
            method: 'POST',
            headers: { Authorization: `Bearer ${idToken}` },
          });
          if (res.ok) {
            const data = await res.json();
            setUser(data.user);
          } else {
            await signOut(auth);
            setUser(null);
          }
        } catch (err) {
          console.error('Auth sync error:', err);
          setUser(null);
        }
      } else if (!fbUser && !localTokenRef.current) {
        setUser(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [refreshBootstrap]);

  const loginWithGoogle = useCallback(async () => {
    localTokenRef.current = null;
    const result = await signInWithPopup(auth, googleAuthProvider);
    firebaseUserRef.current = result.user;
    const idToken = await result.user.getIdToken();
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const data = await res.json();
    if (!res.ok) {
      await signOut(auth);
      throw new Error(data.error || 'ไม่สามารถเข้าสู่ระบบด้วย Google ได้');
    }
    setUser(data.user);
  }, []);

  const loginWithCredentials = useCallback(async (username: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง');
    }
    localTokenRef.current = data.token;
    setUser(data.user);
  }, []);

  const claimInitialAdmin = useCallback(
    async (payload: {
      username: string;
      password: string;
      fullName: string;
      email: string;
    }) => {
      const res = await fetch('/api/auth/claim-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ไม่สามารถตั้งค่าผู้ดูแลระบบได้');
      }
      localTokenRef.current = data.token;
      setUser(data.user);
      await refreshBootstrap();
    },
    [refreshBootstrap]
  );

  const logout = useCallback(async () => {
    localTokenRef.current = null;
    firebaseUserRef.current = null;
    try {
      await signOut(auth);
    } catch {
      // ignore if not signed into firebase
    }
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        bootstrap,
        apiFetch,
        loginWithGoogle,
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
