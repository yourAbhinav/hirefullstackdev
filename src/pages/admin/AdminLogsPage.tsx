import React, { useCallback, useEffect, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { apiGet } from '../../lib/api';

export function AdminLogsPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    const data = await apiGet<{ logs: any[] }>(`/api/admin/logs${q}`);
    setLogs(data.logs || []);
  }, [search]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Audit Logs</h1>
          <p className="text-sm text-slate-500 mt-1">Track administrative actions across the platform.</p>
        </div>
        <a href="/api/admin/logs/export" className="btn-secondary"><Download className="h-4 w-4" /> Export CSV</a>
      </div>

      <div className="card p-4">
        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input className="input !pl-10" placeholder="Search action, entity, or admin..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Timestamp</th>
                <th className="px-6 py-3">Admin</th>
                <th className="px-6 py-3">Action</th>
                <th className="px-6 py-3">Target</th>
                <th className="px-6 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr><td colSpan={5} className="px-6 py-10 text-center text-slate-500">No audit events recorded yet.</td></tr>
              ) : logs.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3.5 text-xs text-slate-500 whitespace-nowrap">{new Date(l.created_at).toLocaleString()}</td>
                  <td className="px-6 py-3.5">
                    <div className="font-semibold text-slate-900">{l.admin_name || 'Unknown'}</div>
                    <div className="text-xs text-slate-500">{l.admin_email}</div>
                  </td>
                  <td className="px-6 py-3.5 font-mono text-xs text-indigo-700">{l.action}</td>
                  <td className="px-6 py-3.5 text-slate-600">{l.entity_type || '—'}{l.entity_id ? ` #${l.entity_id}` : ''}</td>
                  <td className="px-6 py-3.5 text-xs font-mono text-slate-500">{l.ip_address || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
