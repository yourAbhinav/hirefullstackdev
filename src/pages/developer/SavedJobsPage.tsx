import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Bookmark, MapPin, Trash2 } from 'lucide-react';
import { apiDelete, apiGet } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import type { Job } from '../../types';
import { formatSalary } from '../../components/StatusBadge';

export function SavedJobsPage() {
  const { user, loading, notify } = useApp();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (user?.role === 'developer') {
      apiGet<{ savedJobs: Job[] }>('/api/developer/saved-jobs')
        .then((d) => setJobs(d.savedJobs || []))
        .finally(() => setFetching(false));
    }
  }, [user]);

  if (loading) return <div className="p-12 text-center text-sm text-slate-500">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'developer') return <Navigate to="/company/dashboard" replace />;

  const remove = async (jobId: number) => {
    await apiDelete(`/api/developer/saved-jobs/${jobId}`);
    setJobs((prev) => prev.filter((j) => j.id !== jobId));
    notify('Removed from saved jobs.', 'info');
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-extrabold text-slate-900 mb-2">Saved Jobs</h1>
      <p className="text-sm text-slate-500 mb-8">Positions you bookmarked to apply later.</p>

      {fetching ? (
        <div className="text-center py-12 text-sm text-slate-500">Loading saved jobs...</div>
      ) : jobs.length === 0 ? (
        <div className="card p-12 text-center">
          <Bookmark className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-600">You haven't saved any jobs yet.</p>
          <Link to="/jobs" className="btn-primary mt-4">Explore Open Roles</Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {jobs.map((job) => (
            <div key={job.id} className="card p-6 flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-indigo-600">{job.company_name}</span>
                  <h3 className="text-lg font-bold text-slate-900">{job.title}</h3>
                </div>
                <button type="button" onClick={() => remove(job.id)} className="text-slate-400 hover:text-rose-600 cursor-pointer">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-2 flex items-center gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {job.location || 'Remote'}</span>
                <span className="font-semibold text-slate-800">{formatSalary(job.salary_min, job.salary_max)}</span>
              </div>
              <div className="mt-auto pt-4 flex justify-end">
                <Link to={`/apply?job_id=${job.id}`} className="btn-primary !py-1.5 !px-3 !text-xs">Apply Now</Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
