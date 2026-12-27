import React, { useCallback, useEffect, useState } from 'react';
import { Download, Plus, Search, Trash2, Edit2, X, BadgeCheck } from 'lucide-react';
import { apiDelete, apiGet, apiPost, apiPut } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import type { Pagination, User } from '../../types';
import { formatDate } from '../../components/StatusBadge';

export function AdminUsersPage() {
  const { notify } = useApp();
  const [users, setUsers] = useState<User[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState({ fullName: '', email: '', password: '', role: 'developer', phone: '', experience: '', verified: false });

  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page), limit: '20' });
    if (search.trim()) p.set('search', search.trim());
    if (role) p.set('role', role);
    if (status) p.set('status', status);
    const data = await apiGet<{ users: User[]; pagination: Pagination }>(`/api/admin/users?${p.toString()}`);
    setUsers(data.users || []);
    setPagination(data.pagination);
  }, [page, search, role, status]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const exportParams = new URLSearchParams();
  if (search) exportParams.set('search', search);
  if (role) exportParams.set('role', role);
  if (status) exportParams.set('status', status);

  const openAdd = () => {
    setEditing(null);
    setForm({ fullName: '', email: '', password: '', role: 'developer', phone: '', experience: '', verified: false });
    setModalOpen(true);
  };

  const openEdit = (u: User) => {
    setEditing(u);
    setForm({
      fullName: u.fullName,
      email: u.email,
      password: '',
      role: u.role,
      phone: u.phone || '',
      experience: u.experience || '',
      verified: u.verified,
    });
    setModalOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiPut(`/api/admin/users/${editing.id}`, form);
        notify('User updated.', 'success');
      } else {
        await apiPost('/api/admin/users', form);
        notify('User created.', 'success');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const remove = async (id: number) => {
    if (!confirm('Delete this user permanently?')) return;
    await apiDelete(`/api/admin/users/${id}`);
    notify('User deleted.', 'success');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">User Management</h1>
          <p className="text-sm text-slate-500 mt-1">{pagination.total} registered account(s)</p>
        </div>
        <div className="flex gap-2">
          <a href={`/api/admin/users/export?${exportParams.toString()}`} className="btn-secondary">
            <Download className="h-4 w-4" /> Export CSV
          </a>
          <button type="button" onClick={openAdd} className="btn-primary">
            <Plus className="h-4 w-4" /> Add User
          </button>
        </div>
      </div>

      <div className="card p-4 grid gap-3 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input className="input !pl-10" placeholder="Search name or email..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <select className="input" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
          <option value="">All Roles</option>
          <option value="developer">Developer</option>
          <option value="company">Company</option>
        </select>
        <select className="input" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All Verification</option>
          <option value="verified">Verified</option>
          <option value="unverified">Unverified</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">User</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Verified</th>
                <th className="px-6 py-3">Joined</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-4">
                    <div className="font-semibold text-slate-900">{u.fullName}</div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                  </td>
                  <td className="px-6 py-4"><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">{u.role}</span></td>
                  <td className="px-6 py-4">
                    {u.verified ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700"><BadgeCheck className="h-4 w-4" /> Verified</span>
                    ) : <span className="text-xs text-slate-400">Unverified</span>}
                  </td>
                  <td className="px-6 py-4 text-slate-500">{formatDate(u.created_at)}</td>
                  <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                    <button type="button" onClick={() => openEdit(u)} className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"><Edit2 className="h-4 w-4" /></button>
                    <button type="button" onClick={() => remove(u.id)} className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onClick={() => setModalOpen(false)}>
          <form className="card max-w-md w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{editing ? 'Edit User' : 'Add User'}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div><label className="label">Full Name</label><input className="input" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
            {!editing && (
              <>
                <div><label className="label">Email</label><input type="email" className="input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                <div><label className="label">Password (8+ chars)</label><input type="password" className="input" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
              </>
            )}
            <div>
              <label className="label">Role</label>
              <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="developer">Developer</option>
                <option value="company">Company</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div><label className="label">Experience</label><input className="input" value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} /></div>
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input type="checkbox" checked={form.verified} onChange={(e) => setForm({ ...form, verified: e.target.checked })} /> Verified Account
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
