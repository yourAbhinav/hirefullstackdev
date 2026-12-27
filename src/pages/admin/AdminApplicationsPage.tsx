import React, { useCallback, useEffect, useState } from 'react';
import { Download, Eye, Search, Trash2, Edit2, X, FileSpreadsheet } from 'lucide-react';
import { apiDelete, apiGet, apiPatch, apiPost } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import type { ApplicationRecord, Pagination } from '../../types';
import { StatusBadge, formatDate, timeAgo } from '../../components/StatusBadge';

export function AdminApplicationsPage() {
  const { notify } = useApp();
  const [apps, setApps] = useState<ApplicationRecord[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [jobs, setJobs] = useState<Array<{ id: number; title: string }>>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 25, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [jobFilter, setJobFilter] = useState('');
  const [dateRange, setDateRange] = useState('');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkAction, setBulkAction] = useState('');
  const [detailApp, setDetailApp] = useState<ApplicationRecord | null>(null);
  const [editApp, setEditApp] = useState<ApplicationRecord | null>(null);
  const [editForm, setEditForm] = useState({ status: 'pending', interview_date: '', admin_notes: '' });
  const [exportModal, setExportModal] = useState(false);

  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page), limit: '25' });
    if (search.trim()) p.set('search', search.trim());
    if (statusFilter) p.set('status', statusFilter);
    if (jobFilter) p.set('job_id', jobFilter);
    if (dateRange) p.set('date_range', dateRange);
    const data = await apiGet<any>(`/api/admin/applications?${p.toString()}`);
    setApps(data.applications || []);
    setStatusCounts(data.statusCounts || {});
    setJobs(data.jobs || []);
    setPagination(data.pagination);
    setSelectedIds([]);
  }, [page, search, statusFilter, jobFilter, dateRange]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const exportParams = new URLSearchParams();
  if (search.trim()) exportParams.set('search', search.trim());
  if (statusFilter) exportParams.set('status', statusFilter);
  if (jobFilter) exportParams.set('job_id', jobFilter);
  if (dateRange) exportParams.set('date_range', dateRange);
  const filteredExportUrl = `/api/admin/applications/export${exportParams.toString() ? `?${exportParams.toString()}` : ''}`;

  const toggleAll = (checked: boolean) => {
    setSelectedIds(checked ? apps.map((a) => a.id) : []);
  };

  const applyBulk = async () => {
    if (!bulkAction || selectedIds.length === 0) {
      notify('Select an action and at least one application.', 'info');
      return;
    }
    if (!confirm(`Apply "${bulkAction}" to ${selectedIds.length} application(s)?`)) return;
    try {
      const res = await apiPost<{ message: string }>('/api/admin/applications/bulk', { action: bulkAction, ids: selectedIds });
      notify(res.message, 'success');
      setBulkAction('');
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const openEdit = (a: ApplicationRecord) => {
    setEditApp(a);
    setEditForm({
      status: a.status,
      interview_date: a.interview_date ? a.interview_date.slice(0, 16) : '',
      admin_notes: a.admin_notes || '',
    });
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editApp) return;
    try {
      await apiPatch(`/api/admin/applications/${editApp.id}`, editForm);
      notify('Application updated.', 'success');
      setEditApp(null);
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const remove = async (id: number) => {
    if (!confirm('Delete this application?')) return;
    await apiDelete(`/api/admin/applications/${id}`);
    notify('Application deleted.', 'success');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Application Management</h1>
          <p className="text-sm text-slate-500 mt-1">Review, update, and export all candidate applications.</p>
        </div>
        <div className="flex gap-2">
          <a href={filteredExportUrl} className="btn-secondary"><Download className="h-4 w-4" /> Export CSV</a>
          <button type="button" onClick={() => setExportModal(true)} className="btn-primary"><FileSpreadsheet className="h-4 w-4" /> Export Options</button>
        </div>
      </div>

      {/* Status overview */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {['pending', 'approved', 'rejected', 'interview', 'reviewed', 'shortlisted'].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => { setStatusFilter(statusFilter === s ? '' : s); setPage(1); }}
            className={`card p-4 text-left transition cursor-pointer ${statusFilter === s ? 'ring-2 ring-indigo-500 border-indigo-400' : 'hover:border-slate-300'}`}
          >
            <div className="text-2xl font-extrabold text-slate-900">{statusCounts[s] ?? 0}</div>
            <div className="text-xs font-medium text-slate-500 capitalize mt-0.5">{s}</div>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="card p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input className="input !pl-10" placeholder="Search name, email, position..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <select className="input" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
          <option value="">All Status</option>
          {['pending', 'approved', 'rejected', 'interview', 'reviewed', 'shortlisted'].map((s) => (
            <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
          ))}
        </select>
        <select className="input" value={jobFilter} onChange={(e) => { setJobFilter(e.target.value); setPage(1); }}>
          <option value="">All Jobs</option>
          {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
        </select>
        <select className="input" value={dateRange} onChange={(e) => { setDateRange(e.target.value); setPage(1); }}>
          <option value="">All Time</option>
          <option value="today">Today</option>
          <option value="week">Last 7 Days</option>
          <option value="month">Last 30 Days</option>
          <option value="quarter">Last 3 Months</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
          <span className="text-xs font-semibold text-slate-600">{pagination.total} total application(s)</span>
          <div className="flex items-center gap-2">
            <select className="input !py-1.5 !text-xs !w-auto" value={bulkAction} onChange={(e) => setBulkAction(e.target.value)}>
              <option value="">Bulk Actions</option>
              <option value="approve">Approve Selected</option>
              <option value="reject">Reject Selected</option>
              <option value="interview">Schedule Interview</option>
              <option value="review">Mark as Reviewed</option>
              <option value="shortlist">Add to Shortlist</option>
              <option value="delete">Delete Selected</option>
            </select>
            <button type="button" onClick={applyBulk} className="btn-secondary !py-1.5 !px-3 !text-xs">Apply</button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 w-10"><input type="checkbox" checked={apps.length > 0 && selectedIds.length === apps.length} onChange={(e) => toggleAll(e.target.checked)} /></th>
                <th className="px-4 py-3">Applicant</th>
                <th className="px-4 py-3">Position</th>
                <th className="px-4 py-3">Applied</th>
                <th className="px-4 py-3">Resume</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {apps.length === 0 ? (
                <tr><td colSpan={7} className="px-6 py-10 text-center text-slate-500">No applications found.</td></tr>
              ) : apps.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(a.id)}
                      onChange={(e) => setSelectedIds((prev) => (e.target.checked ? [...prev, a.id] : prev.filter((id) => id !== a.id)))}
                    />
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-slate-900">{a.full_name}</div>
                    <div className="text-xs text-slate-500">{a.email}</div>
                  </td>
                  <td className="px-4 py-3.5 text-slate-700">{a.job_title || a.job_position}</td>
                  <td className="px-4 py-3.5">
                    <div className="text-slate-700">{formatDate(a.created_at)}</div>
                    <div className="text-xs text-slate-400">{timeAgo(a.created_at)}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    {a.has_resume_file ? (
                      <div className="flex gap-2">
                        <a href={`/api/admin/resumes/${a.id}/file?preview=1`} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline text-xs inline-flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> View</a>
                        <a href={`/api/admin/resumes/${a.id}/file`} className="text-slate-600 hover:underline text-xs inline-flex items-center gap-1"><Download className="h-3.5 w-3.5" /> DL</a>
                      </div>
                    ) : <span className="text-xs text-slate-400">{a.resume_path ? 'Missing' : 'None'}</span>}
                  </td>
                  <td className="px-4 py-3.5"><StatusBadge status={a.status} /></td>
                  <td className="px-4 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                    <button type="button" onClick={() => setDetailApp(a)} className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer" title="Details"><Eye className="h-4 w-4" /></button>
                    <button type="button" onClick={() => openEdit(a)} className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer" title="Update status"><Edit2 className="h-4 w-4" /></button>
                    <button type="button" onClick={() => remove(a.id)} className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer" title="Delete"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Export Modal */}
      {exportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onClick={() => setExportModal(false)}>
          <div className="card max-w-md w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Export Applications</h2>
              <button type="button" onClick={() => setExportModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <p className="text-sm text-slate-500">Choose whether to export only your current filtered view or every application.</p>
            <div className="flex flex-wrap gap-3">
              <a href={filteredExportUrl} className="btn-primary"><Download className="h-4 w-4" /> Export Current View</a>
              <a href="/api/admin/applications/export?all=1" className="btn-secondary"><FileSpreadsheet className="h-4 w-4" /> Export All</a>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onClick={() => setDetailApp(null)}>
          <div className="card max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 text-sm" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">{detailApp.full_name}</h2>
                <p className="text-slate-500">{detailApp.email}</p>
              </div>
              <StatusBadge status={detailApp.status} />
            </div>
            <div className="grid sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div><strong>Position:</strong> {detailApp.job_title || detailApp.job_position}</div>
              <div><strong>Phone:</strong> {detailApp.phone || 'Not provided'}</div>
              <div><strong>Experience:</strong> {detailApp.experience || 'Not specified'}</div>
              <div><strong>Tech Stack:</strong> {detailApp.tech_stack || 'Not specified'}</div>
            </div>
            {detailApp.message && <div><h3 className="font-bold mb-1">Cover Letter</h3><p className="text-slate-700 whitespace-pre-line">{detailApp.message}</p></div>}
            {detailApp.admin_notes && <div><h3 className="font-bold mb-1">Admin Notes</h3><p className="text-slate-700 whitespace-pre-line">{detailApp.admin_notes}</p></div>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setDetailApp(null)} className="btn-secondary">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Status Modal */}
      {editApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onClick={() => setEditApp(null)}>
          <form className="card max-w-md w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()} onSubmit={saveEdit}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Update Status — {editApp.full_name}</h2>
              <button type="button" onClick={() => setEditApp(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div>
              <label className="label">New Status</label>
              <select className="input" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
                {['pending', 'approved', 'rejected', 'interview', 'reviewed', 'shortlisted'].map((s) => (
                  <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                ))}
              </select>
            </div>
            {editForm.status === 'interview' && (
              <div><label className="label">Interview Date</label><input type="datetime-local" className="input" value={editForm.interview_date} onChange={(e) => setEditForm({ ...editForm, interview_date: e.target.value })} /></div>
            )}
            <div><label className="label">Admin Notes</label><textarea className="input min-h-[100px]" value={editForm.admin_notes} onChange={(e) => setEditForm({ ...editForm, admin_notes: e.target.value })} /></div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditApp(null)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Update</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
