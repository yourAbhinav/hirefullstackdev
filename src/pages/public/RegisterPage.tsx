import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Building2, Code2, UserPlus } from 'lucide-react';
import { apiPost } from '../../lib/api';
import { useApp } from '../../context/AppContext';

export function RegisterPage() {
  const { user, site, refreshAuth, notify } = useApp();
  const [role, setRole] = useState<'developer' | 'company'>('developer');
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  if (user) {
    return <Navigate to={user.role === 'company' ? '/company/dashboard' : '/profile'} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    if (!terms) {
      setError('Please accept the Terms of Service and Privacy Policy.');
      return;
    }
    setSubmitting(true);
    try {
      await apiPost('/api/auth/register', {
        role,
        fullName,
        company_name: role === 'company' ? companyName || fullName : undefined,
        email,
        password,
        termsAccepted: terms,
      });
      await refreshAuth();
      notify('Account created successfully!', 'success');
      navigate(role === 'company' ? '/company/dashboard' : '/profile');
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 sm:px-6 lg:px-8 py-14">
      <div className="card p-8 sm:p-10">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Join {site.siteName}</h1>
        <p className="text-sm text-slate-500 mt-1">Create a developer or company account in seconds.</p>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setRole('developer')}
            className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition cursor-pointer ${
              role === 'developer' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Code2 className="h-4 w-4" /> Developer
          </button>
          <button
            type="button"
            onClick={() => setRole('company')}
            className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition cursor-pointer ${
              role === 'company' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Building2 className="h-4 w-4" /> Company
          </button>
        </div>

        {error && (
          <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="label">{role === 'company' ? 'Your Full Name' : 'Full Name'}</label>
            <input className="input" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          {role === 'company' && (
            <div>
              <label className="label">Company Name</label>
              <input className="input" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
            </div>
          )}
          <div>
            <label className="label">Email Address</label>
            <input type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Password (8+ chars)</label>
              <input type="password" className="input" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div>
              <label className="label">Confirm Password</label>
              <input type="password" className="input" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </div>
          </div>
          <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
            <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5 rounded border-slate-300 text-indigo-600" />
            <span>
              I agree to the <Link to="/terms" className="text-indigo-600 hover:underline">Terms of Service</Link> and{' '}
              <Link to="/privacy" className="text-indigo-600 hover:underline">Privacy Policy</Link>.
            </span>
          </label>
          <button type="submit" disabled={submitting} className="btn-primary w-full !py-3">
            <UserPlus className="h-4 w-4" /> {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-600">
          Already have an account? <Link to="/login" className="font-semibold text-indigo-600 hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
