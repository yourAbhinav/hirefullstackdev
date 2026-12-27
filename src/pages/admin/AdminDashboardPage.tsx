import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, FileArchive, FileText, Users, BarChart3, Settings, Inbox } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell } from 'recharts';
import { apiGet } from '../../lib/api';
import { StatusBadge, formatDate } from '../../components/StatusBadge';

const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export function AdminDashboardPage() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiGet('/api/admin/dashboard').then(setData).catch(() => {});
  }, []);

  const stats = data?.stats || {
    totalUsers: 0, activeUsers: 0, totalApplications: 0, pendingApplications: 0, totalJobs: 0, activeJobs: 0, totalResumes: 0,
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Dashboard Overview</h1>
        <p className="text-sm text-slate-500 mt-1">Real-time platform metrics powered by MySQL.</p>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { to: '/admin/users', label: 'Users', icon: Users },
          { to: '/admin/applications', label: 'Applications', icon: Inbox },
          { to: '/admin/jobs', label: 'Jobs', icon: Briefcase },
          { to: '/admin/resumes', label: 'Resumes', icon: FileArchive },
          { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
          { to: '/admin/settings', label: 'Settings', icon: Settings },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <Link key={q.to} to={q.to} className="card p-4 flex flex-col items-center gap-2 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition">
              <Icon className="h-5 w-5 text-indigo-600" />
              {q.label}
            </Link>
          );
        })}
      </div>

      {/* Stats */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Users', val: stats.totalUsers, sub: `${stats.activeUsers} verified`, icon: Users, cls: 'bg-indigo-50 text-indigo-600' },
          { label: 'Applications', val: stats.totalApplications, sub: `${stats.pendingApplications} pending`, icon: FileText, cls: 'bg-emerald-50 text-emerald-600' },
          { label: 'Jobs', val: stats.totalJobs, sub: `${stats.activeJobs} active`, icon: Briefcase, cls: 'bg-blue-50 text-blue-600' },
          { label: 'Resumes', val: stats.totalResumes, sub: 'Uploaded files', icon: FileArchive, cls: 'bg-amber-50 text-amber-600' },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="card p-6 flex items-center gap-4">
              <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${s.cls}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <div className="text-2xl font-extrabold text-slate-900">{s.val.toLocaleString()}</div>
                <div className="text-xs font-medium text-slate-600">{s.label}</div>
                <div className="text-[11px] text-slate-400">{s.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="text-base font-bold text-slate-900 mb-4">User Growth (6 Months)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.monthlyUsers || []}>
                <XAxis dataKey="month" fontSize={12} />
                <YAxis fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card p-6">
          <h2 className="text-base font-bold text-slate-900 mb-4">Application Status Breakdown</h2>
          <div className="h-64 flex items-center justify-center">
            {(data?.statusBreakdown || []).length === 0 ? (
              <p className="text-sm text-slate-400">No applications recorded yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.statusBreakdown} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={85} label>
                    {data.statusBreakdown.map((_: any, i: number) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Recent lists */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Recent Applications</h2>
            <Link to="/admin/applications" className="text-xs font-semibold text-indigo-600 hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {(data?.recentApplications || []).length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-400">No applications yet.</div>
            ) : data.recentApplications.map((a: any) => (
              <div key={a.id} className="px-6 py-3.5 flex items-center justify-between gap-2 text-sm">
                <div>
                  <div className="font-semibold text-slate-900">{a.full_name}</div>
                  <div className="text-xs text-slate-500">{a.job_position} · {formatDate(a.created_at)}</div>
                </div>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Recent Users</h2>
            <Link to="/admin/users" className="text-xs font-semibold text-indigo-600 hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {(data?.recentUsers || []).map((u: any) => (
              <div key={u.id} className="px-6 py-3.5 flex items-center justify-between gap-2 text-sm">
                <div>
                  <div className="font-semibold text-slate-900">{u.fullName}</div>
                  <div className="text-xs text-slate-500">{u.email}</div>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">{u.role}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
