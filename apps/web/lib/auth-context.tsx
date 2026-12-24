'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, setAccessToken } from './api';

interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  initializing: boolean;
  /** The app could not be reached, so we do not know yet whether there is a session. */
  offline: boolean;
  retry: () => void;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [initializing, setInitializing] = useState(true);

  const [offline, setOffline] = useState(false);

  const restore = useCallback(async () => {
    setInitializing(true);
    try {
      const session = await authApi.refresh();
      setOffline(false);
      if (session) {
        setUser(session.user);
        document.cookie = 'logged_in=1; path=/; max-age=604800; SameSite=Lax';
      }
    } catch {
      setOffline(true);
    } finally {
      setInitializing(false);
    }
  }, []);

  useEffect(() => {
    void restore();
  }, [restore]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    setAccessToken(res.accessToken);
    setUser(res.user);
    setOffline(false);
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setAccessToken(null);
    setUser(null);
    document.cookie = 'logged_in=; path=/; max-age=0';
  }, []);

  return (
    <AuthContext.Provider value={{ user, initializing, offline, retry: restore, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
