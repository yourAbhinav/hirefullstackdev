import React, { useEffect, useState } from 'react';
import { Check, KeyRound, Plus, Shield, X } from 'lucide-react';
import { apiGet, apiPatch, apiPost, apiPut } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import type { AdminUser } from '../../types';
import { StatusBadge, formatDate, timeAgo } from '../../components/StatusBadge';

export function AdminAccountsPage() {
  const { admin, notify } = useApp();
  const [data, setData] = useState<{ admins: AdminUser[]; pendingRequests: any[]; activity: any[] }>({
    admins: [], pendingRequests: [], activity: [],
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ name: '', email: '', password: '', role: 'admin' });
  const [pwTarget, setPwTarget] = useState<AdminUser | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const load = () => {
    apiGet<any>('/api/admin/admins').then(setData).catch((e) => notify(e.message, 'error'));
  };

  useEffect(() => {
    if (admin?.role === 'super_admin') load();
  }, [admin]);

  if (admin?.role !== 'super_admin') {
    return (
      <div className="card p-12 text-center">
        <Shield className="h-10 w-10 text-slate-300 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900">Super Admin Access Required</h2>
        <p className="text-sm text-slate-500 mt-1">Only Super Admins can manage administrator accounts.</p>
      </div>
    );
  }

  const createAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiPost('/api/admin/admins', createForm);
      notify('Admin account created.', 'success');
      setCreateOpen(false);
      setCreateForm({ name: '', email: '', password: '', role: 'admin' });
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const toggleStatus = async (a: AdminUser) => {
    const nextStatus = a.status === 'active' ? 'inactive' : 'active';
    try {
      await apiPut(`/api/admin/admins/${a.id}`, { role: a.role, status: nextStatus });
      notify(`Admin marked ${nextStatus}.`, 'success');
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwTarget) return;
    try {
      await apiPatch(`/api/admin/admins/${pwTarget.id}/password`, { password: newPassword });
      notify('Password updated.', 'success');
      setPwTarget(null);
      setNewPassword('');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const decideRequest = async (token: string, action: 'approve' | 'reject') => {
    try {
      const res = await apiPost<{ message: string }>(`/api/admin/access-requests/${token}/${action}`);
      notify(res.message, 'success');
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Admin Accounts</h1>
          <p className="text-sm text-slate-500 mt-1">Super Admin only — manage administrators and pending access requests.</p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> Add New Admin
        </button>
      </div>

      {/* Pending requests */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Pending Access Requests ({data.pendingRequests.length})</h2>
        </div>
        {data.pendingRequests.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No pending admin access requests.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Email</th>
                  <th className="px-6 py-3">Requested</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.pendingRequests.map((r) => (
                  <tr key={r.id}>
                    <td className="px-6 py-4 font-semibold">{r.full_name}</td>
                    <td className="px-6 py-4 text-slate-600">{r.email}</td>
                    <td className="px-6 py-4 text-slate-500">{timeAgo(r.created_at)}</td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <button type="button" onClick={() => decideRequest(r.approval_token, 'approve')} className="btn-primary !py-1.5 !px-3 !text-xs"><Check className="h-3.5 w-3.5" /> Approve</button>
                      <button type="button" onClick={() => decideRequest(r.approval_token, 'reject')} className="btn-danger !py-1.5 !px-3 !text-xs"><X className="h-3.5 w-3.5" /> Reject</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Admins table */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Administrator Directory ({data.admins.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Admin</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Last Login</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.admins.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-4">
                    <div className="font-semibold text-slate-900">{a.name}</div>
                    <div className="text-xs text-slate-500">{a.email}</div>
                  </td>
                  <td className="px-6 py-4 capitalize text-slate-700">{a.role.replace('_', ' ')}</td>
                  <td className="px-6 py-4"><StatusBadge status={a.status} /></td>
                  <td className="px-6 py-4 text-slate-500">{a.last_login_at ? formatDate(a.last_login_at) : 'Never'}</td>
                  <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                    <button type="button" onClick={() => setPwTarget(a)} className="btn-secondary !py-1.5 !px-3 !text-xs"><KeyRound className="h-3.5 w-3.5" /> Password</button>
                    {a.id !== admin.id && (
                      <button type="button" onClick={() => toggleStatus(a)} className="btn-secondary !py-1.5 !px-3 !text-xs">
                        {a.status === 'active' ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onClick={() => setCreateOpen(false)}>
          <form className="card max-w-md w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()} onSubmit={createAdmin}>
            <h2 className="text-lg font-bold">Add New Admin</h2>
            <div><label className="label">Name</label><input className="input" required value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} /></div>
            <div><label className="label">Email</label><input type="email" className="input" required value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} /></div>
            <div><label className="label">Password (10+ chars)</label><input type="password" className="input" required minLength={10} value={createForm.password} onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })} /></div>
            <div>
              <label className="label">Role</label>
              <select className="input" value={createForm.role} onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}>
                <option value="admin">Admin</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </div>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">Cancel</button><button type="submit" className="btn-primary">Create</button></div>
          </form>
        </div>
      )}

      {pwTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onClick={() => setPwTarget(null)}>
          <form className="card max-w-md w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()} onSubmit={savePassword}>
            <h2 className="text-lg font-bold">Change Password — {pwTarget.name}</h2>
            <div><label className="label">New Password (10+ chars)</label><input type="password" className="input" required minLength={10} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></div>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setPwTarget(null)} className="btn-secondary">Cancel</button><button type="submit" className="btn-primary">Update Password</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
