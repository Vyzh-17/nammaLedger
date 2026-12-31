import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { setCsrfToken } from '../api/client';
import { authApi } from '../api/endpoints';
import type { ThemePreference, User } from '../types';

interface AuthContextValue {
  user: User | null;
  twoFactorPending: boolean;
  isLoading: boolean;
  refreshUser: () => Promise<void>;
  setAuthData: (user: User, csrfToken: string, twoFactorPending?: boolean) => void;
  logout: () => Promise<void>;
  applyTheme: (theme: ThemePreference) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function applyThemeToDom(theme: ThemePreference) {
  const root = document.documentElement;
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const shouldBeDark = theme === 'dark' || (theme === 'system' && prefersDark);
  root.classList.toggle('dark', shouldBeDark);
  localStorage.setItem('famcalc_theme', theme);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [twoFactorPending, setTwoFactorPending] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const applyTheme = useCallback((theme: ThemePreference) => {
    applyThemeToDom(theme);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await authApi.me();
      setCsrfToken(data.csrfToken);
      setUser(data.user);
      setTwoFactorPending(Boolean(data.twoFactorPending));
      applyThemeToDom(data.user.themePreference);
    } catch {
      setCsrfToken(null);
      setUser(null);
      setTwoFactorPending(false);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const savedTheme = (localStorage.getItem('famcalc_theme') as ThemePreference | null) ?? 'light';
    applyThemeToDom(savedTheme);
    void refreshUser();
  }, [refreshUser]);

  const setAuthData = useCallback(
    (nextUser: User, csrfToken: string, pending2fa = false) => {
      setCsrfToken(csrfToken);
      setUser(nextUser);
      setTwoFactorPending(pending2fa);
      applyThemeToDom(nextUser.themePreference);
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setCsrfToken(null);
      setUser(null);
      setTwoFactorPending(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        twoFactorPending,
        isLoading,
        refreshUser,
        setAuthData,
        logout,
        applyTheme,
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
