import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck, Layers, Zap } from 'lucide-react';
import { apiPost } from '../../lib/api';
import { useApp } from '../../context/AppContext';

export function LoginPage() {
  const { user, site, refreshAuth, notify } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  if (user) {
    return <Navigate to={user.role === 'company' ? '/company/dashboard' : '/profile'} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiPost<{ user: { role: string } }>('/api/auth/login', { email, password, remember });
      await refreshAuth();
      notify('Welcome back!', 'success');
      navigate(res.user.role === 'company' ? '/company/dashboard' : '/profile');
    } catch (err: any) {
      setError(err.message || 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-14">
      <div className="card overflow-hidden grid lg:grid-cols-2">
        <div className="bg-slate-900 text-white p-8 sm:p-10 flex flex-col justify-between">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-semibold text-indigo-300">
              <ShieldCheck className="h-3.5 w-3.5" /> Secure Authentication
            </span>
            <h1 className="text-3xl font-extrabold mt-5">Sign in to {site.siteName}</h1>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              Access your dashboard to manage applications, save positions, and connect with engineering teams.
            </p>
          </div>
          <div className="mt-10 space-y-4 text-sm">
            {[
              { icon: ShieldCheck, title: 'Protected Sessions', desc: 'HTTP-only signed cookies backed by MySQL.' },
              { icon: Layers, title: 'Unified Identity', desc: 'One account synced directly with the platform database.' },
              { icon: Zap, title: 'Fast Access', desc: 'Jump straight to your applications or hiring pipeline.' },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="flex items-start gap-3">
                  <div className="rounded-lg bg-slate-800 p-2 text-indigo-400"><Icon className="h-4 w-4" /></div>
                  <div>
                    <div className="font-semibold text-white">{f.title}</div>
                    <div className="text-xs text-slate-400">{f.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-8 sm:p-10">
          <h2 className="text-2xl font-bold text-slate-900">Welcome back</h2>
          <p className="text-sm text-slate-500 mt-1">Sign in with your developer or company account.</p>

          {error && (
            <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="label">Email address</label>
              <input type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </div>
            <div>
              <label className="label">Password</label>
              <input type="password" className="input" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="rounded border-slate-300 text-indigo-600" />
              Remember me on this device
            </label>
            <button type="submit" disabled={submitting} className="btn-primary w-full !py-3">
              <Lock className="h-4 w-4" /> {submitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>New here? <Link to="/register" className="font-semibold text-indigo-600 hover:underline">Create an account</Link></span>
            <Link to="/admin/login" className="font-semibold text-slate-700 hover:text-indigo-600">Admin login &rarr;</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
