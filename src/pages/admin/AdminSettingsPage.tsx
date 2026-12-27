import React, { useEffect, useState } from 'react';
import { Bell, Cog, Save, Shield } from 'lucide-react';
import { apiGet, apiPut } from '../../lib/api';
import { useApp } from '../../context/AppContext';

export function AdminSettingsPage() {
  const { refreshSite, notify } = useApp();
  const [tab, setTab] = useState<'general' | 'security' | 'notifications'>('general');
  const [settings, setSettings] = useState<any>({
    site_name: 'DevHire',
    site_description: '',
    contact_email: '',
    maintenance_mode: false,
    min_password_length: 8,
    require_uppercase: true,
    require_lowercase: true,
    require_numbers: true,
    require_special_chars: false,
    session_timeout: 3600,
    max_login_attempts: 5,
    email_notifications: true,
    new_user_alerts: true,
    application_alerts: true,
    security_alerts: true,
  });

  useEffect(() => {
    apiGet<{ settings: any }>('/api/admin/settings').then((d) => setSettings(d.settings)).catch(() => {});
  }, []);

  const save = async (section: 'general' | 'security' | 'notifications', e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiPut<{ message: string }>(`/api/admin/settings/${section}`, settings);
      if (section === 'general') await refreshSite();
      notify(res.message, 'success');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Platform Settings</h1>
        <p className="text-sm text-slate-500 mt-1">Changes to Site Name update live across the whole React app.</p>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        {[
          { id: 'general', label: 'General', icon: Cog },
          { id: 'security', label: 'Security', icon: Shield },
          { id: 'notifications', label: 'Notifications', icon: Bell },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition cursor-pointer ${
                tab === t.id ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'general' && (
        <form onSubmit={(e) => save('general', e)} className="card p-6 sm:p-8 space-y-4">
          <div><label className="label">Site Name</label><input className="input" required value={settings.site_name} onChange={(e) => setSettings({ ...settings, site_name: e.target.value })} /></div>
          <div><label className="label">Site Description</label><textarea className="input" rows={3} value={settings.site_description} onChange={(e) => setSettings({ ...settings, site_description: e.target.value })} /></div>
          <div><label className="label">Contact Email</label><input type="email" className="input" required value={settings.contact_email} onChange={(e) => setSettings({ ...settings, contact_email: e.target.value })} /></div>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input type="checkbox" checked={settings.maintenance_mode} onChange={(e) => setSettings({ ...settings, maintenance_mode: e.target.checked })} /> Maintenance Mode
          </label>
          <div className="pt-2"><button type="submit" className="btn-primary"><Save className="h-4 w-4" /> Save Changes</button></div>
        </form>
      )}

      {tab === 'security' && (
        <form onSubmit={(e) => save('security', e)} className="card p-6 sm:p-8 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Min Password Length</label><input type="number" min={6} max={32} className="input" value={settings.min_password_length} onChange={(e) => setSettings({ ...settings, min_password_length: Number(e.target.value) })} /></div>
            <div><label className="label">Max Login Attempts</label><input type="number" min={3} max={10} className="input" value={settings.max_login_attempts} onChange={(e) => setSettings({ ...settings, max_login_attempts: Number(e.target.value) })} /></div>
          </div>
          <div><label className="label">Session Timeout (seconds)</label><input type="number" min={300} max={86400} className="input" value={settings.session_timeout} onChange={(e) => setSettings({ ...settings, session_timeout: Number(e.target.value) })} /></div>
          <div className="grid sm:grid-cols-2 gap-3 text-sm text-slate-700">
            {[
              ['require_uppercase', 'Require Uppercase'],
              ['require_lowercase', 'Require Lowercase'],
              ['require_numbers', 'Require Numbers'],
              ['require_special_chars', 'Require Special Chars'],
            ].map(([k, label]) => (
              <label key={k} className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={Boolean(settings[k])} onChange={(e) => setSettings({ ...settings, [k]: e.target.checked })} /> {label}
              </label>
            ))}
          </div>
          <div className="pt-2"><button type="submit" className="btn-primary"><Save className="h-4 w-4" /> Save Security</button></div>
        </form>
      )}

      {tab === 'notifications' && (
        <form onSubmit={(e) => save('notifications', e)} className="card p-6 sm:p-8 space-y-4 text-sm text-slate-700">
          {[
            ['email_notifications', 'Enable Email Notifications'],
            ['new_user_alerts', 'New User Registration Alerts'],
            ['application_alerts', 'New Job Application Alerts'],
            ['security_alerts', 'Security Alerts'],
          ].map(([k, label]) => (
            <label key={k} className="flex items-center gap-2.5 cursor-pointer">
              <input type="checkbox" checked={Boolean(settings[k])} onChange={(e) => setSettings({ ...settings, [k]: e.target.checked })} /> {label}
            </label>
          ))}
          <div className="pt-2"><button type="submit" className="btn-primary"><Save className="h-4 w-4" /> Save Notifications</button></div>
        </form>
      )}
    </div>
  );
}
