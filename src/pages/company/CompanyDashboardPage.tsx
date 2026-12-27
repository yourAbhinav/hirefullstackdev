import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Briefcase, CheckCircle2, Clock, FileText, Plus, Users } from 'lucide-react';
import { apiGet } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import { StatusBadge, formatDate } from '../../components/StatusBadge';

export function CompanyDashboardPage() {
  const { user, loading } = useApp();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (user?.role === 'company') {
      apiGet('/api/company/dashboard').then(setData).catch(() => {});
    }
  }, [user]);

  if (loading) return <div className="p-12 text-center text-sm text-slate-500">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'company') return <Navigate to="/profile" replace />;

  const stats = data?.stats || { totalJobs: 0, activeJobs: 0, totalApplications: 0, pendingApplications: 0 };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Company Portal</span>
          <h1 className="text-3xl font-extrabold text-slate-900 mt-1">{user.company_name || user.fullName}</h1>
          <p className="text-sm text-slate-500">{user.email}</p>
        </div>
        <div className="flex gap-2.5">
          <Link to="/company/applicants" className="btn-secondary"><Users className="h-4 w-4" /> View Applicants</Link>
          <Link to="/company/jobs" className="btn-primary"><Plus className="h-4 w-4" /> Manage Jobs</Link>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 mb-10">
        {[
          { label: 'Total Jobs', value: stats.totalJobs, icon: Briefcase, color: 'text-indigo-600 bg-indigo-50' },
          { label: 'Active Jobs', value: stats.activeJobs, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
          { label: 'Total Applications', value: stats.totalApplications, icon: FileText, color: 'text-blue-600 bg-blue-50' },
          { label: 'Pending Review', value: stats.pendingApplications, icon: Clock, color: 'text-amber-600 bg-amber-50' },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="card p-6 flex items-center gap-4">
              <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${s.color}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <div className="text-2xl font-extrabold text-slate-900">{s.value}</div>
                <div className="text-xs text-slate-500">{s.label}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Recent Jobs</h2>
            <Link to="/company/jobs" className="text-xs font-semibold text-indigo-600 hover:underline">Manage all</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {(data?.recentJobs || []).length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No jobs posted yet.</div>
            ) : (
              data.recentJobs.map((j: any) => (
                <div key={j.id} className="px-6 py-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{j.title}</div>
                    <div className="text-xs text-slate-500">{j.location || 'Remote'} · {j.applications_count} applicants</div>
                  </div>
                  <StatusBadge status={j.status} />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Recent Applicants</h2>
            <Link to="/company/applicants" className="text-xs font-semibold text-indigo-600 hover:underline">Review all</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {(data?.recentApplications || []).length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No applications yet.</div>
            ) : (
              data.recentApplications.map((a: any) => (
                <div key={a.id} className="px-6 py-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{a.full_name}</div>
                    <div className="text-xs text-slate-500">{a.job_title || a.job_position} · {formatDate(a.created_at)}</div>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
