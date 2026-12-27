import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { apiGet } from '../../lib/api';

export function AdminAnalyticsPage() {
  const [data, setData] = useState<any>(null);
  const [startDate, setStartDate] = useState(() => new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));

  useEffect(() => {
    apiGet(`/api/admin/analytics?start_date=${startDate}&end_date=${endDate}`).then(setData).catch(() => {});
  }, [startDate, endDate]);

  const stats = data?.stats || {
    totalUsers: 0, totalApplications: 0, approvalRate: 0, rejectionRate: 0, activeJobs: 0, interviewApplications: 0,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Analytics & Reports</h1>
          <p className="text-sm text-slate-500 mt-1">Platform growth, job performance, and tech stack trends.</p>
        </div>
        <div className="flex items-center gap-2">
          <input type="date" className="input !w-auto" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <span className="text-xs text-slate-400">to</span>
          <input type="date" className="input !w-auto" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Users', val: stats.totalUsers },
          { label: 'Total Applications', val: stats.totalApplications },
          { label: 'Approval Rate', val: `${stats.approvalRate}%` },
          { label: 'Active Jobs', val: stats.activeJobs },
        ].map((k) => (
          <div key={k.label} className="card p-6">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">{k.label}</div>
            <div className="text-3xl font-extrabold text-slate-900 mt-1">{k.val}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="text-base font-bold text-slate-900 mb-4">User Growth</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.userGrowth || []}>
                <XAxis dataKey="month" fontSize={12} />
                <YAxis fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="text-base font-bold text-slate-900 mb-4">Job Performance (Applications)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.jobPerformance || []} layout="vertical">
                <XAxis type="number" fontSize={12} allowDecimals={false} />
                <YAxis type="category" dataKey="title" width={140} fontSize={11} />
                <Tooltip />
                <Bar dataKey="application_count" fill="#7c3aed" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Top Developer Tech Stacks</h2>
        </div>
        {(data?.topTechStacks || []).length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No tech stack data recorded yet.</div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr><th className="px-6 py-3">Tech Stack</th><th className="px-6 py-3 text-right">Users</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.topTechStacks.map((t: any, i: number) => (
                <tr key={i}><td className="px-6 py-3 text-slate-800">{t.tech_stack}</td><td className="px-6 py-3 text-right font-semibold">{t.count}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
