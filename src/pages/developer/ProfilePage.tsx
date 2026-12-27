import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { BadgeCheck, Bookmark, FileText, Save } from 'lucide-react';
import { apiGet, apiPut } from '../../lib/api';
import { useApp } from '../../context/AppContext';

export function ProfilePage() {
  const { user, loading, refreshAuth, notify } = useApp();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    experience: '',
    techStack: '',
    portfolio_url: '',
    bio: '',
  });

  useEffect(() => {
    if (user?.role === 'developer') {
      apiGet<{ profile: any }>('/api/developer/profile').then((d) => {
        const p = d.profile;
        if (p) {
          setForm({
            fullName: p.fullName || '',
            phone: p.phone || '',
            experience: p.experience || '',
            techStack: p.techStack || '',
            portfolio_url: p.portfolio_url || '',
            bio: p.bio || '',
          });
        }
      });
    }
  }, [user]);

  if (loading) return <div className="p-12 text-center text-sm text-slate-500">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'developer') return <Navigate to="/company/dashboard" replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiPut('/api/developer/profile', form);
      await refreshAuth();
      notify('Profile updated!', 'success');
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-xl font-bold text-white">
            {user.fullName.charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              {user.fullName}
              {user.verified && <BadgeCheck className="h-5 w-5 text-indigo-600" />}
            </h1>
            <p className="text-sm text-slate-500">{user.email}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link to="/applications" className="btn-secondary !py-2"><FileText className="h-4 w-4" /> My Applications</Link>
          <Link to="/saved-jobs" className="btn-secondary !py-2"><Bookmark className="h-4 w-4" /> Saved Jobs</Link>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="card p-6 sm:p-8 space-y-5">
        <h2 className="text-lg font-bold text-slate-900">Developer Profile</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Full Name</label>
            <input className="input" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </div>
          <div>
            <label className="label">Phone</label>
            <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div>
            <label className="label">Experience</label>
            <input className="input" value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} placeholder="e.g. 5 Years" />
          </div>
          <div>
            <label className="label">Portfolio URL</label>
            <input type="url" className="input" value={form.portfolio_url} onChange={(e) => setForm({ ...form, portfolio_url: e.target.value })} placeholder="https://..." />
          </div>
        </div>
        <div>
          <label className="label">Tech Stack (comma separated)</label>
          <input className="input" value={form.techStack} onChange={(e) => setForm({ ...form, techStack: e.target.value })} placeholder="React, Node.js, TypeScript, MySQL" />
        </div>
        <div>
          <label className="label">Bio</label>
          <textarea className="input min-h-[120px]" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Tell companies about your experience..." />
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
