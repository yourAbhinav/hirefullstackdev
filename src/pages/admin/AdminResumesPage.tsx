import React, { useCallback, useEffect, useState } from 'react';
import { Download, Eye, FileText, Search } from 'lucide-react';
import { apiGet } from '../../lib/api';
import { StatusBadge, formatDate } from '../../components/StatusBadge';

export function AdminResumesPage() {
  const [resumes, setResumes] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');

  const load = useCallback(async () => {
    const p = new URLSearchParams();
    if (search.trim()) p.set('search', search.trim());
    if (status) p.set('status', status);
    const data = await apiGet<{ resumes: any[] }>(`/api/admin/resumes?${p.toString()}`);
    setResumes(data.resumes || []);
  }, [search, status]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Resume Library</h1>
        <p className="text-sm text-slate-500 mt-1">Preview and download candidate resumes directly.</p>
      </div>

      <div className="card p-4 grid gap-3 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input className="input !pl-10" placeholder="Search applicant, email, or role..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All Status</option>
          {['pending', 'approved', 'rejected', 'interview', 'reviewed', 'shortlisted'].map((s) => (
            <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
          ))}
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Applicant</th>
                <th className="px-6 py-3">File</th>
                <th className="px-6 py-3">Size</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Uploaded</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {resumes.length === 0 ? (
                <tr><td colSpan={6} className="px-6 py-10 text-center text-slate-500">No resumes uploaded yet.</td></tr>
              ) : resumes.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-4">
                    <div className="font-semibold text-slate-900">{r.full_name}</div>
                    <div className="text-xs text-slate-500">{r.job_position}</div>
                  </td>
                  <td className="px-6 py-4 font-mono text-xs text-slate-700 inline-flex items-center gap-1.5">
                    <FileText className="h-4 w-4 text-indigo-500" /> {r.filename}
                  </td>
                  <td className="px-6 py-4 text-slate-600">{r.exists ? r.file_size : <span className="text-rose-600 text-xs font-semibold">Missing on disk</span>}</td>
                  <td className="px-6 py-4"><StatusBadge status={r.status} /></td>
                  <td className="px-6 py-4 text-slate-500">{formatDate(r.created_at)}</td>
                  <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                    {r.exists && (
                      <>
                        <a href={`/api/admin/resumes/${r.id}/file?preview=1`} target="_blank" rel="noreferrer" className="btn-secondary !py-1.5 !px-3 !text-xs"><Eye className="h-3.5 w-3.5" /> View</a>
                        <a href={`/api/admin/resumes/${r.id}/file`} className="btn-primary !py-1.5 !px-3 !text-xs"><Download className="h-3.5 w-3.5" /> Download</a>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
