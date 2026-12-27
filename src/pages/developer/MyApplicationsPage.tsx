import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { FileText, Star, Trash2 } from 'lucide-react';
import { apiDelete, apiGet } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import type { ApplicationRecord } from '../../types';
import { StatusBadge, formatDate } from '../../components/StatusBadge';

export function MyApplicationsPage() {
  const { user, loading, notify } = useApp();
  const [apps, setApps] = useState<ApplicationRecord[]>([]);
  const [fetching, setFetching] = useState(true);

  const load = async () => {
    setFetching(true);
    try {
      const data = await apiGet<{ applications: ApplicationRecord[] }>('/api/developer/applications');
      setApps(data.applications || []);
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'developer') load();
  }, [user]);

  if (loading) return <div className="p-12 text-center text-sm text-slate-500">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'developer') return <Navigate to="/company/dashboard" replace />;

  const withdraw = async (id: number) => {
    if (!confirm('Withdraw this application?')) return;
    try {
      await apiDelete(`/api/developer/applications/${id}`);
      setApps((prev) => prev.filter((a) => a.id !== id));
      notify('Application withdrawn.', 'success');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">My Applications</h1>
          <p className="text-sm text-slate-500 mt-1">Track every position you've applied for.</p>
        </div>
        <Link to="/jobs" className="btn-primary">Browse Jobs</Link>
      </div>

      {fetching ? (
        <div className="text-center py-12 text-sm text-slate-500">Loading applications...</div>
      ) : apps.length === 0 ? (
        <div className="card p-12 text-center">
          <FileText className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900">No applications yet</h3>
          <Link to="/apply" className="btn-primary mt-4">Start Applying</Link>
        </div>
      ) : (
        <div className="space-y-4">
          {apps.map((app) => (
            <div key={app.id} className="card p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{app.job_title || app.job_position}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{app.company_name || 'General Application'} · Applied {formatDate(app.created_at)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={app.status} />
                  {app.status === 'pending' && (
                    <button type="button" onClick={() => withdraw(app.id)} className="text-rose-600 hover:text-rose-700 p-1 cursor-pointer" title="Withdraw">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
              {app.interview_date && (
                <div className="mt-3 rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-xs text-blue-800">
                  Interview scheduled: <strong>{new Date(app.interview_date).toLocaleString()}</strong>
                </div>
              )}
              {app.feedback && (
                <p className="mt-3 text-sm text-slate-600"><strong>Feedback:</strong> {app.feedback}</p>
              )}
              {app.rating && (
                <div className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                  <Star className="h-3.5 w-3.5 fill-amber-400" /> {app.rating}/5
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
