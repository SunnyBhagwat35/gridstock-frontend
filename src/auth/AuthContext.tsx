import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, hasToken, setToken, setUnauthorizedHandler } from '@/lib/api';
import type { User } from '@/lib/types';


interface AuthState {
  user: User | null;
  ready: boolean;
  signIn: (username: string, password: string) => Promise<User>;
  signOut: () => Promise<void>;
}
const AuthCtx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!hasToken());

  const clear = useCallback(() => {
    setToken(null);
    setUser(null);
    qc.clear();
  }, [qc]);

  // Any 401 (token revoked: access removed, password reset, signed out elsewhere) ends the session here.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clear();
      toast.error('Signed out', { description: 'Your session ended. Sign in again.', id: 'session-ended' });
    });
    return () => setUnauthorizedHandler(null);
  }, [clear]);

  // Restore the session of this tab on reload.
  useEffect(() => {
    if (!hasToken()) return;
    api.me().then(setUser).catch(() => clear()).finally(() => setReady(true));
  }, [clear]);

  const signIn = useCallback(async (username: string, password: string) => {
    const res = await api.login(username, password);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const signOut = useCallback(async () => {
    try { await api.logout(); } catch { /* token already gone: still sign out locally */ }
    clear();
  }, [clear]);

  const value = useMemo(() => ({ user, ready, signIn, signOut }), [user, ready, signIn, signOut]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
