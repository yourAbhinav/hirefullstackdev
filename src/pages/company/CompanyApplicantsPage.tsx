import React, { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Download, Eye, X } from 'lucide-react';
import { apiGet, apiPatch } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import type { ApplicationRecord, Pagination } from '../../types';
import { StatusBadge, formatDate } from '../../components/StatusBadge';

export function CompanyApplicantsPage() {
  const { user, loading, notify } = useApp();
  const [applicants, setApplicants] = useState<ApplicationRecord[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ApplicationRecord | null>(null);
  const [reviewForm, setReviewForm] = useState({ status: 'pending', interview_date: '', rating: '', feedback: '' });

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), limit: '10' });
    if (statusFilter) params.set('status', statusFilter);
    const data = await apiGet<{ applicants: ApplicationRecord[]; pagination: Pagination }>(`/api/company/applicants?${params.toString()}`);
    setApplicants(data.applicants || []);
    setPagination(data.pagination);
  }, [page, statusFilter]);

  useEffect(() => {
    if (user?.role === 'company') load().catch(() => {});
  }, [user, load]);

  if (loading) return <div className="p-12 text-center text-sm text-slate-500">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'company') return <Navigate to="/profile" replace />;

  const openReview = (app: ApplicationRecord) => {
    setSelected(app);
    setReviewForm({
      status: app.status,
      interview_date: app.interview_date ? app.interview_date.slice(0, 16) : '',
      rating: app.rating ? String(app.rating) : '',
      feedback: app.feedback || '',
    });
  };

  const saveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    try {
      await apiPatch(`/api/company/applicants/${selected.id}`, reviewForm);
      notify('Applicant status updated.', 'success');
      setSelected(null);
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Applicants</h1>
          <p className="text-sm text-slate-500 mt-1">Review candidates who applied to your company's roles.</p>
        </div>
        <select className="input !w-auto" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="reviewed">Reviewed</option>
          <option value="shortlisted">Shortlisted</option>
          <option value="interview">Interview</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Applicant</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Applied</th>
                <th className="px-6 py-3">Resume</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {applicants.length === 0 ? (
                <tr><td colSpan={6} className="px-6 py-10 text-center text-slate-500">No applicants found.</td></tr>
              ) : (
                applicants.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{a.full_name}</div>
                      <div className="text-xs text-slate-500">{a.email}</div>
                    </td>
                    <td className="px-6 py-4 text-slate-700">{a.job_title || a.job_position}</td>
                    <td className="px-6 py-4 text-slate-500">{formatDate(a.created_at)}</td>
                    <td className="px-6 py-4">
                      {a.resume_path ? (
                        <div className="flex gap-2">
                          <a href={`/api/company/applicants/${a.id}/resume?preview=1`} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline inline-flex items-center gap-1 text-xs"><Eye className="h-3.5 w-3.5" /> View</a>
                          <a href={`/api/company/applicants/${a.id}/resume`} className="text-slate-600 hover:underline inline-flex items-center gap-1 text-xs"><Download className="h-3.5 w-3.5" /> File</a>
                        </div>
                      ) : <span className="text-xs text-slate-400">None</span>}
                    </td>
                    <td className="px-6 py-4"><StatusBadge status={a.status} /></td>
                    <td className="px-6 py-4 text-right">
                      <button type="button" onClick={() => openReview(a)} className="btn-secondary !py-1.5 !px-3 !text-xs">Review</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {pagination.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-3">
          <button type="button" className="btn-secondary !py-1.5 !px-3" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <span className="text-sm text-slate-600">Page {pagination.page} of {pagination.totalPages}</span>
          <button type="button" className="btn-secondary !py-1.5 !px-3" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onClick={() => setSelected(null)}>
          <form className="card max-w-lg w-full p-6 sm:p-8 space-y-4" onClick={(e) => e.stopPropagation()} onSubmit={saveReview}>
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">{selected.full_name}</h2>
                <p className="text-xs text-slate-500">{selected.email} · {selected.job_title || selected.job_position}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            {selected.message && <p className="text-sm text-slate-600 bg-slate-50 rounded-xl p-3 border border-slate-200">{selected.message}</p>}
            <div>
              <label className="label">Status</label>
              <select className="input" value={reviewForm.status} onChange={(e) => setReviewForm({ ...reviewForm, status: e.target.value })}>
                <option value="pending">Pending</option>
                <option value="reviewed">Reviewed</option>
                <option value="shortlisted">Shortlisted</option>
                <option value="interview">Interview</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Interview Date</label>
                <input type="datetime-local" className="input" value={reviewForm.interview_date} onChange={(e) => setReviewForm({ ...reviewForm, interview_date: e.target.value })} />
              </div>
              <div>
                <label className="label">Rating (1-5)</label>
                <input type="number" min={1} max={5} className="input" value={reviewForm.rating} onChange={(e) => setReviewForm({ ...reviewForm, rating: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="label">Feedback</label>
              <textarea className="input min-h-[90px]" value={reviewForm.feedback} onChange={(e) => setReviewForm({ ...reviewForm, feedback: e.target.value })} />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setSelected(null)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Save Review</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
