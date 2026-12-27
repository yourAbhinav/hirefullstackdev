import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Shield, Lock, UserPlus, X } from 'lucide-react';
import { apiPost } from '../../lib/api';
import { useApp } from '../../context/AppContext';

export function AdminLoginPage() {
  const { admin, site, refreshAuth, notify } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [reqForm, setReqForm] = useState({ name: '', email: '', password: '', confirm: '', note: '' });
  const navigate = useNavigate();

  if (admin) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiPost('/api/auth/admin/login', { email, password, remember });
      await refreshAuth();
      notify('Signed in to admin panel.', 'success');
      navigate('/admin/dashboard');
    } catch (err: any) {
      setError(err.message || 'Admin login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reqForm.password !== reqForm.confirm) {
      notify('Password confirmation does not match.', 'error');
      return;
    }
    try {
      const res = await apiPost<{ message: string }>('/api/auth/admin/request-access', {
        name: reqForm.name,
        email: reqForm.email,
        password: reqForm.password,
        note: reqForm.note,
      });
      notify(res.message, 'success');
      setRequestOpen(false);
      setReqForm({ name: '', email: '', password: '', confirm: '', note: '' });
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-800/80 p-8 shadow-2xl text-white">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg mb-4">
            <Shield className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold">{site.siteName} Admin</h1>
          <p className="text-sm text-slate-400 mt-1">Sign in to manage the platform</p>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@devhire.com"
              className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="rounded border-slate-600" />
              Remember me
            </label>
            <Link to="/" className="hover:text-white">&larr; Back to Home</Link>
          </div>
          <button type="submit" disabled={submitting} className="btn-primary w-full !py-3">
            <Lock className="h-4 w-4" /> {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => setRequestOpen(true)}
          className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/50 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-700/60 transition cursor-pointer"
        >
          <UserPlus className="h-4 w-4" /> Request Admin Account
        </button>
      </div>

      {requestOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4" onClick={() => setRequestOpen(false)}>
          <form className="card max-w-md w-full p-6 sm:p-8 space-y-4 text-slate-900" onClick={(e) => e.stopPropagation()} onSubmit={handleRequestAccess}>
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold">Request Admin Access</h2>
                <p className="text-xs text-slate-500 mt-1">An existing administrator must approve your request.</p>
              </div>
              <button type="button" onClick={() => setRequestOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div><label className="label">Full Name</label><input className="input" required value={reqForm.name} onChange={(e) => setReqForm({ ...reqForm, name: e.target.value })} /></div>
            <div><label className="label">Work Email</label><input type="email" className="input" required value={reqForm.email} onChange={(e) => setReqForm({ ...reqForm, email: e.target.value })} /></div>
            <div>
              <label className="label">Password (12+ chars, upper/lower/number)</label>
              <input type="password" className="input" required minLength={12} value={reqForm.password} onChange={(e) => setReqForm({ ...reqForm, password: e.target.value })} />
            </div>
            <div><label className="label">Confirm Password</label><input type="password" className="input" required minLength={12} value={reqForm.confirm} onChange={(e) => setReqForm({ ...reqForm, confirm: e.target.value })} /></div>
            <div><label className="label">Reason (optional)</label><input className="input" value={reqForm.note} onChange={(e) => setReqForm({ ...reqForm, note: e.target.value })} /></div>
            <button type="submit" className="btn-primary w-full">Submit Request</button>
          </form>
        </div>
      )}
    </div>
  );
}
