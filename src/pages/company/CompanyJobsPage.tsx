import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Edit2, Plus, Trash2, X } from 'lucide-react';
import { apiDelete, apiGet, apiPost, apiPut } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import type { Job } from '../../types';
import { StatusBadge, formatSalary } from '../../components/StatusBadge';

const EMPTY_FORM = {
  title: '',
  description: '',
  requirements: '',
  salary_min: '',
  salary_max: '',
  experience_level: '',
  job_type: 'full-time',
  work_mode: 'remote',
  location: '',
  tech_stack: '',
  status: 'active',
};

export function CompanyJobsPage() {
  const { user, loading, notify } = useApp();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = () => {
    apiGet<{ jobs: Job[] }>('/api/company/jobs').then((d) => setJobs(d.jobs || [])).catch(() => {});
  };

  useEffect(() => {
    if (user?.role === 'company') load();
  }, [user]);

  if (loading) return <div className="p-12 text-center text-sm text-slate-500">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'company') return <Navigate to="/profile" replace />;

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (j: Job) => {
    setEditingId(j.id);
    setForm({
      title: j.title,
      description: j.description,
      requirements: j.requirements,
      salary_min: j.salary_min ? String(j.salary_min) : '',
      salary_max: j.salary_max ? String(j.salary_max) : '',
      experience_level: j.experience_level || '',
      job_type: j.job_type,
      work_mode: j.work_mode,
      location: j.location || '',
      tech_stack: j.tech_stack || '',
      status: j.status,
    });
    setModalOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiPut(`/api/company/jobs/${editingId}`, form);
        notify('Job updated!', 'success');
      } else {
        await apiPost('/api/company/jobs', form);
        notify('Job posted!', 'success');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const remove = async (id: number) => {
    if (!confirm('Delete this job posting?')) return;
    try {
      await apiDelete(`/api/company/jobs/${id}`);
      setJobs((prev) => prev.filter((j) => j.id !== id));
      notify('Job deleted.', 'success');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Manage Jobs</h1>
          <p className="text-sm text-slate-500 mt-1">Create, edit, and manage your open developer roles.</p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" /> Post New Job
        </button>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Title</th>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Salary</th>
                <th className="px-6 py-3">Applicants</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.length === 0 ? (
                <tr><td colSpan={6} className="px-6 py-10 text-center text-slate-500">No jobs posted yet.</td></tr>
              ) : (
                jobs.map((j) => (
                  <tr key={j.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{j.title}</div>
                      <div className="text-xs text-slate-500">{j.location || 'Remote'} · {j.work_mode}</div>
                    </td>
                    <td className="px-6 py-4 capitalize text-slate-600">{j.job_type}</td>
                    <td className="px-6 py-4 text-slate-700 font-medium">{formatSalary(j.salary_min, j.salary_max)}</td>
                    <td className="px-6 py-4 text-slate-700">{j.applications_count}</td>
                    <td className="px-6 py-4"><StatusBadge status={j.status} /></td>
                    <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                      <button type="button" onClick={() => openEdit(j)} className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"><Edit2 className="h-4 w-4" /></button>
                      <button type="button" onClick={() => remove(j.id)} className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onClick={() => setModalOpen(false)}>
          <form className="card max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-4" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">{editingId ? 'Edit Job' : 'Post New Job'}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div>
              <label className="label">Job Title *</label>
              <input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label">Job Type</label>
                <select className="input" value={form.job_type} onChange={(e) => setForm({ ...form, job_type: e.target.value })}>
                  <option value="full-time">Full-time</option>
                  <option value="part-time">Part-time</option>
                  <option value="contract">Contract</option>
                  <option value="freelance">Freelance</option>
                </select>
              </div>
              <div>
                <label className="label">Work Mode</label>
                <select className="input" value={form.work_mode} onChange={(e) => setForm({ ...form, work_mode: e.target.value })}>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="on-site">On-site</option>
                </select>
              </div>
              <div>
                <label className="label">Status</label>
                <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div><label className="label">Min Salary ($)</label><input type="number" className="input" value={form.salary_min} onChange={(e) => setForm({ ...form, salary_min: e.target.value })} /></div>
              <div><label className="label">Max Salary ($)</label><input type="number" className="input" value={form.salary_max} onChange={(e) => setForm({ ...form, salary_max: e.target.value })} /></div>
              <div><label className="label">Location</label><input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Remote" /></div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className="label">Experience Level</label><input className="input" value={form.experience_level} onChange={(e) => setForm({ ...form, experience_level: e.target.value })} placeholder="3-5 Years" /></div>
              <div><label className="label">Tech Stack</label><input className="input" value={form.tech_stack} onChange={(e) => setForm({ ...form, tech_stack: e.target.value })} placeholder="React, Node.js, MySQL" /></div>
            </div>
            <div><label className="label">Description *</label><textarea className="input min-h-[100px]" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div><label className="label">Requirements *</label><textarea className="input min-h-[90px]" required value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} /></div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">{editingId ? 'Save Changes' : 'Publish Job'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
