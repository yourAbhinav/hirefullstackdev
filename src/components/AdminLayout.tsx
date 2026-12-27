import React, { useEffect, useState, useCallback } from 'react';
import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  BarChart3,
  FileText,
  FileArchive,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Shield,
  Users,
  X,
  ExternalLink,
  CheckCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiGet, apiPost } from '../lib/api';
import type { AdminNotification } from '../types';
import { timeAgo } from './StatusBadge';

export function AdminLayout() {
  const { admin, loading, site, logoutAdmin } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingApps, setPendingApps] = useState(0);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const navigate = useNavigate();

  const loadMeta = useCallback(async () => {
    try {
      const [n, d] = await Promise.all([
        apiGet<{ unreadCount: number; notifications: AdminNotification[] }>('/api/admin/notifications'),
        apiGet<{ stats: { pendingApplications: number } }>('/api/admin/dashboard'),
      ]);
      setUnreadCount(n.unreadCount || 0);
      setNotifications(n.notifications || []);
      setPendingApps(d.stats?.pendingApplications || 0);
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    if (admin) {
      loadMeta();
    }
  }, [admin, loadMeta]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
        Loading admin panel...
      </div>
    );
  }

  if (!admin) {
    return <Navigate to="/admin/login" replace />;
  }

  const navItems = [
    { group: 'Main Menu', items: [
      { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/admin/users', label: 'Users', icon: Users },
      { to: '/admin/applications', label: 'Applications', icon: FileText, badge: pendingApps },
      { to: '/admin/jobs', label: 'Jobs', icon: Briefcase },
    ]},
    { group: 'Management', items: [
      { to: '/admin/resumes', label: 'Resumes', icon: FileArchive },
      ...(admin.role === 'super_admin'
        ? [{ to: '/admin/admins', label: 'Admin Accounts', icon: Shield }]
        : []),
    ]},
    { group: 'Analytics & Settings', items: [
      { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/admin/logs', label: 'Audit Logs', icon: History },
      { to: '/admin/settings', label: 'Settings', icon: Settings },
    ]},
  ];

  const handleMarkAllRead = async () => {
    await apiPost('/api/admin/notifications/read-all');
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const handleReadOne = async (n: AdminNotification) => {
    if (!n.is_read) {
      await apiPost(`/api/admin/notifications/${n.id}/read`);
      setUnreadCount((c) => Math.max(0, c - 1));
      setNotifications((prev) => prev.map((item) => (item.id === n.id ? { ...item, is_read: true } : item)));
    }
    if (n.action_url) {
      setNotifOpen(false);
      navigate(n.action_url);
    }
  };

  const handleLogout = async () => {
    await logoutAdmin();
    navigate('/admin/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-100">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-slate-300 flex flex-col transition-transform lg:translate-x-0 lg:static ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5 border-b border-slate-800">
          <Link to="/admin/dashboard" className="flex items-center gap-2.5 text-white font-display font-bold text-base">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
              <Shield className="h-4 w-4" />
            </span>
            <span className="truncate">{site.siteName} Admin</span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {navItems.map((section) => (
            <div key={section.group}>
              <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {section.group}
              </div>
              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                          isActive
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                        }`
                      }
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-slate-900">
                          {item.badge}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-1">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-white transition"
          >
            <ExternalLink className="h-4 w-4" />
            View Website
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-rose-300 hover:bg-slate-800 hover:text-rose-200 transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden lg:block text-sm text-slate-500">
            Signed in as <strong className="text-slate-800">{admin.email}</strong>
          </div>

          <div className="flex items-center gap-3">
            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                    <span className="text-sm font-semibold text-slate-900">Notifications</span>
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                    >
                      <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">No notifications yet.</div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleReadOne(n)}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition cursor-pointer ${
                            !n.is_read ? 'bg-indigo-50/40' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] text-slate-500 mb-0.5">
                            <span className="uppercase font-semibold text-indigo-600">{n.type}</span>
                            <span>{timeAgo(n.created_at)}</span>
                          </div>
                          <div className="text-xs font-semibold text-slate-900">{n.title}</div>
                          {n.message && <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{n.message}</p>}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5 pl-3 border-l border-slate-200">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-xs font-bold text-white">
                {admin.name.charAt(0).toUpperCase()}
              </div>
              <div className="hidden sm:block leading-tight">
                <div className="text-xs font-semibold text-slate-900">{admin.name}</div>
                <div className="text-[11px] text-slate-500 capitalize">{admin.role.replace('_', ' ')}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
