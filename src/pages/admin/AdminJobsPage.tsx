import React, { useCallback, useEffect, useState } from 'react';
import { Edit2, Plus, Search, Star, Trash2, X } from 'lucide-react';
import { apiDelete, apiGet, apiPost, apiPut } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import type { Job } from '../../types';
import { StatusBadge, formatSalary } from '../../components/StatusBadge';

const EMPTY = {
  title: '', description: '', requirements: '', salary_min: '', salary_max: '',
  experience_level: '', job_type: 'full-time', work_mode: 'remote', location: '', tech_stack: '', status: 'active', featured: false,
};

export function AdminJobsPage() {
  const { notify } = useApp();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    const p = new URLSearchParams();
    if (search.trim()) p.set('search', search.trim());
    if (status) p.set('status', status);
    const data = await apiGet<{ jobs: Job[] }>(`/api/admin/jobs?${p.toString()}`);
    setJobs(data.jobs || []);
  }, [search, status]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const openEdit = (j: Job) => {
    setEditingId(j.id);
    setForm({
      title: j.title, description: j.description, requirements: j.requirements,
      salary_min: j.salary_min ? String(j.salary_min) : '', salary_max: j.salary_max ? String(j.salary_max) : '',
      experience_level: j.experience_level || '', job_type: j.job_type, work_mode: j.work_mode,
      location: j.location || '', tech_stack: j.tech_stack || '', status: j.status, featured: j.featured,
    });
    setModalOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiPut(`/api/admin/jobs/${editingId}`, form);
        notify('Job updated.', 'success');
      } else {
        await apiPost('/api/admin/jobs', form);
        notify('Job created.', 'success');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const remove = async (id: number) => {
    if (!confirm('Delete this job posting?')) return;
    await apiDelete(`/api/admin/jobs/${id}`);
    notify('Job deleted.', 'success');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Job Management</h1>
          <p className="text-sm text-slate-500 mt-1">{jobs.length} total listing(s)</p>
        </div>
        <button type="button" onClick={() => { setEditingId(null); setForm(EMPTY); setModalOpen(true); }} className="btn-primary">
          <Plus className="h-4 w-4" /> Create Job
        </button>
      </div>

      <div className="card p-4 grid gap-3 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input className="input !pl-10" placeholder="Search job title, company, or location..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Position</th>
                <th className="px-6 py-3">Company</th>
                <th className="px-6 py-3">Salary</th>
                <th className="px-6 py-3">Applicants</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.map((j) => (
                <tr key={j.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-4">
                    <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                      {j.title}
                      {j.featured && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />}
                    </div>
                    <div className="text-xs text-slate-500">{j.location || 'Remote'} · {j.work_mode}</div>
                  </td>
                  <td className="px-6 py-4 text-slate-700">{j.company_name}</td>
                  <td className="px-6 py-4 text-slate-700">{formatSalary(j.salary_min, j.salary_max)}</td>
                  <td className="px-6 py-4 text-slate-700">{j.applications_count}</td>
                  <td className="px-6 py-4"><StatusBadge status={j.status} /></td>
                  <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                    <button type="button" onClick={() => openEdit(j)} className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"><Edit2 className="h-4 w-4" /></button>
                    <button type="button" onClick={() => remove(j.id)} className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onClick={() => setModalOpen(false)}>
          <form className="card max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{editingId ? 'Edit Job' : 'Create Job'}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div><label className="label">Title *</label><input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div><label className="label">Type</label><select className="input" value={form.job_type} onChange={(e) => setForm({ ...form, job_type: e.target.value })}><option value="full-time">Full-time</option><option value="part-time">Part-time</option><option value="contract">Contract</option><option value="freelance">Freelance</option></select></div>
              <div><label className="label">Work Mode</label><select className="input" value={form.work_mode} onChange={(e) => setForm({ ...form, work_mode: e.target.value })}><option value="remote">Remote</option><option value="hybrid">Hybrid</option><option value="on-site">On-site</option></select></div>
              <div><label className="label">Status</label><select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="active">Active</option><option value="inactive">Inactive</option><option value="closed">Closed</option></select></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div><label className="label">Min Salary</label><input type="number" className="input" value={form.salary_min} onChange={(e) => setForm({ ...form, salary_min: e.target.value })} /></div>
              <div><label className="label">Max Salary</label><input type="number" className="input" value={form.salary_max} onChange={(e) => setForm({ ...form, salary_max: e.target.value })} /></div>
              <div><label className="label">Location</label><input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label">Experience</label><input className="input" value={form.experience_level} onChange={(e) => setForm({ ...form, experience_level: e.target.value })} /></div>
              <div><label className="label">Tech Stack</label><input className="input" value={form.tech_stack} onChange={(e) => setForm({ ...form, tech_stack: e.target.value })} /></div>
            </div>
            <div><label className="label">Description *</label><textarea className="input min-h-[90px]" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div><label className="label">Requirements *</label><textarea className="input min-h-[80px]" required value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} /></div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} /> Featured on homepage
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
