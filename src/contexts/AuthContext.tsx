import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { GeneralSettings, LocationsSettings, UserProfile } from '../types/etadika';

import { isStaticMode, enableStaticMode, staticApiFetch } from '../lib/staticBackend';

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
  const userRef = useRef<UserProfile | null>(null);
  userRef.current = user;

  const refreshBootstrap = useCallback(async () => {
    try {
      if (!isStaticMode()) {
        const res = await fetch('./api/auth/bootstrap-status');
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const data = (await res.json()) as BootstrapStatus;
          setBootstrap(data);
          return;
        }
        enableStaticMode();
      }
    } catch {
      enableStaticMode();
    }

    const fallbackRes = await staticApiFetch('/api/auth/bootstrap-status');
    if (fallbackRes.ok) {
      const data = (await fallbackRes.json()) as BootstrapStatus;
      setBootstrap(data);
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
      if (isStaticMode()) {
        return staticApiFetch(url, options, userRef.current);
      }
      const token = await getToken();
      const headers = new Headers(options.headers);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const normalizedUrl = url.startsWith('/') ? `.${url}` : url;
      try {
        const res = await fetch(normalizedUrl, { ...options, headers });
        const ct = res.headers.get('content-type') || '';
        if (
          !res.ok &&
          (ct.includes('text/html') || res.status === 404 || res.status === 405)
        ) {
          enableStaticMode();
          return staticApiFetch(url, options, userRef.current);
        }
        return res;
      } catch {
        enableStaticMode();
        return staticApiFetch(url, options, userRef.current);
      }
    },
    [getToken]
  );

  useEffect(() => {
    let active = true;
    const safetyTimer = window.setTimeout(() => {
      if (active) setLoading(false);
    }, 3000);

    refreshBootstrap().finally(() => {
      if (active && isStaticMode()) {
        setLoading(false);
      }
    });

    const unsubscribe = onAuthStateChanged(
      auth,
      async (fbUser) => {
        firebaseUserRef.current = fbUser;
        if (fbUser && !localTokenRef.current && !isStaticMode()) {
          try {
            const idToken = await fbUser.getIdToken();
            const res = await fetch('./api/auth/google', {
              method: 'POST',
              headers: { Authorization: `Bearer ${idToken}` },
            });
            const ct = res.headers.get('content-type') || '';
            if (res.ok && ct.includes('application/json')) {
              const data = await res.json();
              if (active) setUser(data.user);
            } else {
              await signOut(auth);
              if (active) setUser(null);
            }
          } catch (err) {
            console.error('Auth sync error:', err);
            if (active) setUser(null);
          }
        } else if (!fbUser && !localTokenRef.current) {
          if (active) setUser(null);
        }
        if (active) setLoading(false);
      },
      (err) => {
        console.error('Firebase Auth state error:', err);
        if (active) setLoading(false);
      }
    );

    return () => {
      active = false;
      window.clearTimeout(safetyTimer);
      unsubscribe();
    };
  }, [refreshBootstrap]);

  const loginWithGoogle = useCallback(async () => {
    if (isStaticMode()) {
      throw new Error(
        'โหมด GitHub Pages (Static) ไม่รองรับการเชื่อมเซิร์ฟเวอร์ Google Auth กรุณาใช้แท็บ "ตั้งค่า Super Admin แรกเริ่ม" หรือเข้าสู่ระบบด้วยชื่อผู้ใช้งานและรหัสผ่านด้านล่าง'
      );
    }
    localTokenRef.current = null;
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      firebaseUserRef.current = result.user;
      const idToken = await result.user.getIdToken();
      const res = await fetch('./api/auth/google', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        await signOut(auth);
        enableStaticMode();
        throw new Error(
          'โหมด GitHub Pages (Static) ไม่รองรับ Google Auth กรุณาตั้งค่าบัญชีหรือเข้าสู่ระบบด้วยชื่อผู้ใช้งานและรหัสผ่าน'
        );
      }
      const data = await res.json();
      if (!res.ok) {
        await signOut(auth);
        throw new Error(data.error || 'ไม่สามารถเข้าสู่ระบบด้วย Google ได้');
      }
      setUser(data.user);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/unauthorized-domain') {
        throw new Error(
          'โดเมนนี้ยังไม่ได้เพิ่มใน Firebase Authorized Domains กรุณาเข้าสู่ระบบด้วยชื่อผู้ใช้งานและรหัสผ่าน'
        );
      }
      throw err;
    }
  }, []);

  const loginWithCredentials = useCallback(async (username: string, password: string) => {
    let res: Response;
    if (isStaticMode()) {
      res = await staticApiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
    } else {
      try {
        res = await fetch('./api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
      } catch {
        enableStaticMode();
        res = await staticApiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username, password }),
        });
      }
    }

    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      enableStaticMode();
      const fallbackRes = await staticApiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      const fbData = await fallbackRes.json();
      if (!fallbackRes.ok) {
        throw new Error(fbData.error || 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง');
      }
      localTokenRef.current = fbData.token;
      setUser(fbData.user);
      return;
    }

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
      let res: Response;
      if (isStaticMode()) {
        res = await staticApiFetch('/api/auth/claim-admin', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      } else {
        try {
          res = await fetch('./api/auth/claim-admin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
        } catch {
          enableStaticMode();
          res = await staticApiFetch('/api/auth/claim-admin', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
        }
      }

      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        enableStaticMode();
        const fallbackRes = await staticApiFetch('/api/auth/claim-admin', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const fbData = await fallbackRes.json();
        if (!fallbackRes.ok) {
          throw new Error(fbData.error || 'ไม่สามารถตั้งค่าผู้ดูแลระบบได้');
        }
        localTokenRef.current = fbData.token;
        setUser(fbData.user);
        await refreshBootstrap();
        return;
      }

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
