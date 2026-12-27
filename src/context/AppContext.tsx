import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiGet, apiPost } from '../lib/api';
import type { AdminUser, SiteInfo, User } from '../types';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

interface Toast {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  site: SiteInfo;
  user: User | null;
  admin: AdminUser | null;
  loading: boolean;
  refreshAuth: () => Promise<void>;
  refreshSite: () => Promise<void>;
  logoutUser: () => Promise<void>;
  logoutAdmin: () => Promise<void>;
  notify: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const DEFAULT_SITE: SiteInfo = {
  siteName: 'DevHire',
  siteDescription: 'Connect with talented full stack developers.',
  contactEmail: 'support@devhire.com',
  maintenanceMode: false,
  phone: '+1 (234) 567-8900',
  address: '123 Tech Street, San Francisco, CA 94102, United States',
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [site, setSite] = useState<SiteInfo>(DEFAULT_SITE);
  const [user, setUser] = useState<User | null>(null);
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const notify = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const refreshSite = useCallback(async () => {
    try {
      const data = await apiGet<{ site: SiteInfo }>('/api/site');
      if (data.site) {
        setSite(data.site);
        document.title = `${data.site.siteName} - Hire Top Full Stack Developers`;
      }
    } catch {
      // keep default site info
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await apiGet<{ user: User | null; admin: AdminUser | null }>('/api/auth/me');
      setUser(data.user || null);
      setAdmin(data.admin || null);
    } catch {
      setUser(null);
      setAdmin(null);
    }
  }, []);

  useEffect(() => {
    Promise.all([refreshSite(), refreshAuth()]).finally(() => setLoading(false));
  }, [refreshSite, refreshAuth]);

  const logoutUser = useCallback(async () => {
    await apiPost('/api/auth/logout');
    setUser(null);
    notify('Signed out successfully.', 'success');
  }, [notify]);

  const logoutAdmin = useCallback(async () => {
    await apiPost('/api/auth/admin/logout');
    setAdmin(null);
    notify('Signed out from admin panel.', 'success');
  }, [notify]);

  return (
    <AppContext.Provider
      value={{
        site,
        user,
        admin,
        loading,
        refreshAuth,
        refreshSite,
        logoutUser,
        logoutAdmin,
        notify,
      }}
    >
      {children}

      {/* Toast stack */}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg bg-white ${
              toast.type === 'success'
                ? 'border-emerald-200 text-emerald-900'
                : toast.type === 'error'
                  ? 'border-rose-200 text-rose-900'
                  : 'border-indigo-200 text-slate-900'
            }`}
          >
            {toast.type === 'success' && <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />}
            {toast.type === 'error' && <AlertCircle className="h-4 w-4 text-rose-600 mt-0.5 shrink-0" />}
            {toast.type === 'info' && <Info className="h-4 w-4 text-indigo-600 mt-0.5 shrink-0" />}
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
