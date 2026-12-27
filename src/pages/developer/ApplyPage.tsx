import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Upload, Send, ArrowLeft } from 'lucide-react';
import { apiGet, apiPost } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import type { Job } from '../../types';

export function ApplyPage() {
  const { user, loading, notify } = useApp();
  const [searchParams] = useSearchParams();
  const jobIdParam = searchParams.get('job_id');
  const navigate = useNavigate();

  const [job, setJob] = useState<Job | null>(null);
  const [resume, setResume] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    experience: '',
    tech_stack: '',
    portfolio_url: '',
    job_position: 'General Application',
    message: '',
  });

  useEffect(() => {
    if (user?.role === 'developer') {
      apiGet<{ profile: any }>('/api/developer/profile')
        .then((d) => {
          const p = d.profile;
          if (p) {
            setForm((prev) => ({
              ...prev,
              full_name: p.fullName || '',
              email: p.email || '',
              phone: p.phone || '',
              experience: p.experience || '',
              tech_stack: p.techStack || '',
              portfolio_url: p.portfolio_url || '',
              message: prev.message || '',
            }));
          }
        })
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    if (jobIdParam) {
      apiGet<{ job: Job }>(`/api/jobs/${jobIdParam}`)
        .then((d) => {
          if (d.job) {
            setJob(d.job);
            setForm((prev) => ({ ...prev, job_position: d.job.title }));
          }
        })
        .catch(() => {});
    }
  }, [jobIdParam]);

  if (loading) return <div className="p-12 text-center text-sm text-slate-500">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'developer') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="card p-10">
          <h1 className="text-2xl font-bold text-slate-900">Developer Account Required</h1>
          <p className="text-sm text-slate-600 mt-2">Company accounts cannot submit job applications.</p>
          <Link to="/company/dashboard" className="btn-primary mt-6">Go to Company Dashboard</Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
      if (job) fd.append('job_id', String(job.id));
      if (resume) fd.append('resume', resume);

      await apiPost('/api/developer/applications', fd);
      notify('Application submitted successfully!', 'success');
      navigate('/applications');
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12">
      <Link to="/jobs" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600 mb-6">
        <ArrowLeft className="h-4 w-4" /> Back to Jobs
      </Link>
      <div className="card p-6 sm:p-10">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          {job ? `Apply for ${job.title}` : 'Submit Your Application'}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {job ? `${job.company_name} · ${job.location || 'Remote'}` : 'Complete your application details and attach your resume.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Full Name *</label>
              <input className="input" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            </div>
            <div>
              <label className="label">Email *</label>
              <input type="email" className="input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Phone</label>
              <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+1 (555) 123-4567" />
            </div>
            <div>
              <label className="label">Experience</label>
              <input className="input" value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} placeholder="e.g. 4 Years" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Position</label>
              <input className="input" required value={form.job_position} onChange={(e) => setForm({ ...form, job_position: e.target.value })} readOnly={Boolean(job)} />
            </div>
            <div>
              <label className="label">Portfolio URL</label>
              <input type="url" className="input" value={form.portfolio_url} onChange={(e) => setForm({ ...form, portfolio_url: e.target.value })} placeholder="https://yourportfolio.dev" />
            </div>
          </div>
          <div>
            <label className="label">Tech Stack</label>
            <input className="input" value={form.tech_stack} onChange={(e) => setForm({ ...form, tech_stack: e.target.value })} placeholder="React, TypeScript, Node.js, MySQL" />
          </div>
          <div>
            <label className="label">Resume (PDF, DOC, DOCX, TXT, RTF — max 5 MB)</label>
            <label className="flex items-center justify-center gap-3 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm text-slate-600 hover:border-indigo-400 cursor-pointer transition">
              <Upload className="h-5 w-5 text-indigo-600" />
              <span>{resume ? resume.name : 'Click to choose a resume file'}</span>
              <input
                type="file"
                className="hidden"
                accept=".pdf,.doc,.docx,.txt,.rtf"
                onChange={(e) => setResume(e.target.files?.[0] || null)}
              />
            </label>
          </div>
          <div>
            <label className="label">Cover Letter / Message</label>
            <textarea className="input min-h-[120px]" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Briefly describe why you're a great fit..." />
          </div>
          <button type="submit" disabled={submitting} className="btn-primary w-full !py-3">
            <Send className="h-4 w-4" /> {submitting ? 'Submitting...' : 'Submit Application'}
          </button>
        </form>
      </div>
    </div>
  );
}
