import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, BookmarkCheck, Briefcase, Clock, MapPin, Search, X } from 'lucide-react';
import { apiDelete, apiGet, apiPost } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import type { Job, Pagination } from '../../types';
import { formatSalary } from '../../components/StatusBadge';

export function JobsPage() {
  const { user, notify } = useApp();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [jobType, setJobType] = useState('');
  const [workMode, setWorkMode] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [savedIds, setSavedIds] = useState<Set<number>>(new Set());
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '9' });
      if (search.trim()) params.set('search', search.trim());
      if (jobType) params.set('job_type', jobType);
      if (workMode) params.set('work_mode', workMode);
      const data = await apiGet<{ jobs: Job[]; pagination: Pagination }>(`/api/jobs?${params.toString()}`);
      setJobs(data.jobs || []);
      setPagination(data.pagination);
    } finally {
      setLoading(false);
    }
  }, [page, search, jobType, workMode]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    if (user?.role === 'developer') {
      apiGet<{ savedJobs: Array<{ id: number }> }>('/api/developer/saved-jobs')
        .then((d) => setSavedIds(new Set((d.savedJobs || []).map((j) => j.id))))
        .catch(() => {});
    }
  }, [user]);

  const toggleSave = async (jobId: number) => {
    if (user?.role !== 'developer') {
      notify('Sign in as a developer to save jobs.', 'info');
      return;
    }
    try {
      if (savedIds.has(jobId)) {
        await apiDelete(`/api/developer/saved-jobs/${jobId}`);
        setSavedIds((prev) => {
          const next = new Set(prev);
          next.delete(jobId);
          return next;
        });
        notify('Removed from saved jobs.', 'info');
      } else {
        await apiPost(`/api/developer/saved-jobs/${jobId}`);
        setSavedIds((prev) => new Set(prev).add(jobId));
        notify('Job saved!', 'success');
      }
    } catch (e: any) {
      notify(e.message, 'error');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Careers</span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mt-1">Open Developer Roles</h1>
        <p className="text-sm text-slate-600 mt-2">Browse verified full-time, contract, and remote engineering positions.</p>
      </div>

      {/* Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          loadJobs();
        }}
        className="card p-4 mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
      >
        <div className="relative lg:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="input !pl-10"
            placeholder="Search role, company, or skill..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input" value={jobType} onChange={(e) => { setJobType(e.target.value); setPage(1); }}>
          <option value="">All Job Types</option>
          <option value="full-time">Full-time</option>
          <option value="part-time">Part-time</option>
          <option value="contract">Contract</option>
          <option value="freelance">Freelance</option>
        </select>
        <select className="input" value={workMode} onChange={(e) => { setWorkMode(e.target.value); setPage(1); }}>
          <option value="">All Work Modes</option>
          <option value="remote">Remote</option>
          <option value="hybrid">Hybrid</option>
          <option value="on-site">On-site</option>
        </select>
        <button type="submit" className="btn-primary">Search</button>
      </form>

      {loading ? (
        <div className="text-center py-16 text-sm text-slate-500">Loading positions...</div>
      ) : jobs.length === 0 ? (
        <div className="card p-12 text-center">
          <Briefcase className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900">No jobs matched your filters</h3>
          <button
            type="button"
            onClick={() => { setSearch(''); setJobType(''); setWorkMode(''); setPage(1); }}
            className="btn-secondary mt-4"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {jobs.map((job) => (
            <div key={job.id} className="card p-6 flex flex-col hover:border-indigo-300 transition">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-indigo-600">{job.company_name}</div>
                  <button
                    type="button"
                    onClick={() => setSelectedJob(job)}
                    className="text-left text-lg font-bold text-slate-900 hover:text-indigo-700 mt-0.5 cursor-pointer"
                  >
                    {job.title}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => toggleSave(job.id)}
                  className={`rounded-lg p-1.5 border transition cursor-pointer ${
                    savedIds.has(job.id)
                      ? 'border-indigo-200 bg-indigo-50 text-indigo-600'
                      : 'border-slate-200 text-slate-400 hover:text-slate-700'
                  }`}
                  title={savedIds.has(job.id) ? 'Saved' : 'Save job'}
                >
                  {savedIds.has(job.id) ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {job.location || 'Remote'}</span>
                <span className="inline-flex items-center gap-1 capitalize"><Clock className="h-3.5 w-3.5" /> {job.job_type}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 capitalize font-medium text-slate-700">{job.work_mode}</span>
              </div>

              <p className="mt-3 text-sm text-slate-600 line-clamp-3">{job.description}</p>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {job.tech_stack_list.slice(0, 4).map((tech) => (
                  <span key={tech} className="rounded-md bg-indigo-50/70 px-2 py-0.5 text-xs font-medium text-indigo-700">
                    {tech}
                  </span>
                ))}
              </div>

              <div className="mt-auto pt-5 flex items-center justify-between border-t border-slate-100">
                <span className="text-sm font-bold text-slate-900">{formatSalary(job.salary_min, job.salary_max)}</span>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setSelectedJob(job)} className="btn-secondary !py-1.5 !px-3 !text-xs">
                    Details
                  </button>
                  <Link to={`/apply?job_id=${job.id}`} className="btn-primary !py-1.5 !px-3 !text-xs">
                    Apply
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            type="button"
            className="btn-secondary !py-1.5 !px-3"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </button>
          <span className="text-sm text-slate-600">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            className="btn-secondary !py-1.5 !px-3"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      )}

      {/* Job Details Modal */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onClick={() => setSelectedJob(null)}>
          <div className="card max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-semibold text-indigo-600">{selectedJob.company_name}</span>
                <h2 className="text-2xl font-bold text-slate-900 mt-1">{selectedJob.title}</h2>
                <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-600">
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 capitalize">{selectedJob.job_type}</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 capitalize">{selectedJob.work_mode}</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1">{selectedJob.location || 'Remote'}</span>
                  <span className="rounded-full bg-emerald-50 text-emerald-700 px-2.5 py-1 font-semibold">
                    {formatSalary(selectedJob.salary_min, selectedJob.salary_max)}
                  </span>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedJob(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-6 space-y-5 text-sm text-slate-700 leading-relaxed">
              <div>
                <h3 className="font-bold text-slate-900 mb-1.5">Description</h3>
                <p className="whitespace-pre-line">{selectedJob.description}</p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 mb-1.5">Requirements</h3>
                <p className="whitespace-pre-line">{selectedJob.requirements}</p>
              </div>
              {selectedJob.tech_stack_list.length > 0 && (
                <div>
                  <h3 className="font-bold text-slate-900 mb-2">Tech Stack</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedJob.tech_stack_list.map((t) => (
                      <span key={t} className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">{t}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="mt-8 pt-5 border-t border-slate-200 flex justify-end gap-3">
              <button type="button" onClick={() => setSelectedJob(null)} className="btn-secondary">Close</button>
              <Link to={`/apply?job_id=${selectedJob.id}`} className="btn-primary">Apply for this role</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
