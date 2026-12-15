import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { AdminUser, NormalUser } from '../types';

interface AuthContextValue {
  user: NormalUser | null;
  admin: AdminUser | null;
  adminLoading: boolean;
  loginUser: (identifier: string, password: string) => Promise<void>;
  logoutUser: () => void;
  loginAdmin: (email: string, password: string) => Promise<void>;
  logoutAdmin: () => Promise<void>;
  refreshAdmin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const USER_STORAGE_KEY = 'farm2price_user_session';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<NormalUser | null>(() => {
    try {
      const raw = localStorage.getItem(USER_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.role === 'user' && parsed.displayName) {
        return parsed as NormalUser;
      }
    } catch {
      // ignore invalid storage
    }
    return null;
  });

  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [adminLoading, setAdminLoading] = useState(true);

  const refreshAdmin = useCallback(async () => {
    setAdminLoading(true);
    try {
      const res = await api.getAdminMe();
      if (res.authenticated && res.admin) {
        setAdmin(res.admin);
      } else {
        setAdmin(null);
      }
    } catch {
      setAdmin(null);
    } finally {
      setAdminLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAdmin();
  }, [refreshAdmin]);

  const loginUser = async (identifier: string, password: string) => {
    const res = await api.loginUser(identifier, password);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
    setUser(res.user);
  };

  const logoutUser = () => {
    localStorage.removeItem(USER_STORAGE_KEY);
    setUser(null);
  };

  const loginAdmin = async (email: string, password: string) => {
    const res = await api.loginAdmin(email, password);
    setAdmin(res.admin);
  };

  const logoutAdmin = async () => {
    await api.logoutAdmin();
    setAdmin(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        admin,
        adminLoading,
        loginUser,
        logoutUser,
        loginAdmin,
        logoutAdmin,
        refreshAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
