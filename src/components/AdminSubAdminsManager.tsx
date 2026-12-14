import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Edit3,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { AdminTabKey, SubAdminRecord } from '../types';

interface AdminSubAdminsManagerProps {
  authToken: string | null;
  adminPin: string;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const PERMISSION_META: { key: AdminTabKey; label: string; group: string }[] = [
  { key: 'users', label: 'Users & Balances', group: 'Operations' },
  { key: 'orders', label: 'User Orders & Contracts', group: 'Operations' },
  { key: 'recharges', label: 'Add Money / Recharges', group: 'Finance' },
  { key: 'withdrawals', label: 'Withdrawals & Payouts', group: 'Finance' },
  { key: 'p2p', label: 'P2P Transfers History', group: 'Finance' },
  { key: 'kyc', label: 'KYC Verification', group: 'Compliance' },
  { key: 'antifraud', label: 'Fake ID / IP Detector', group: 'Compliance' },
  { key: 'products', label: 'Investment Plans & Flash Sales', group: 'Catalog' },
  { key: 'shop', label: 'E-Commerce Shop', group: 'Catalog' },
  { key: 'banners', label: 'Home Banners Slider', group: 'Marketing' },
  { key: 'admob', label: 'Google AdSense', group: 'Marketing' },
  { key: 'notices', label: 'Official Notices', group: 'Communications' },
  { key: 'notifications', label: 'Push Notification Center', group: 'Communications' },
  { key: 'promos', label: 'Gift Cards & Promos', group: 'Marketing' },
  { key: 'helpcenter', label: 'Help Desk & Tickets', group: 'Communications' },
  { key: 'otp', label: 'OTP & SMS Settings', group: 'System' },
  { key: 'settings', label: 'Financial & System Toggles', group: 'System' },
];

const ROLE_PRESETS: { name: string; perms: AdminTabKey[] }[] = [
  {
    name: 'Finance & Payout Officer',
    perms: ['recharges', 'withdrawals', 'p2p', 'orders'],
  },
  {
    name: 'KYC & Fraud Officer',
    perms: ['users', 'kyc', 'antifraud'],
  },
  {
    name: 'Support & Notifications Staff',
    perms: ['helpcenter', 'notices', 'notifications', 'users'],
  },
  {
    name: 'Catalog & Marketing Manager',
    perms: ['products', 'shop', 'banners', 'admob', 'promos', 'notifications'],
  },
  {
    name: 'Operations Manager (All Staff Tabs)',
    perms: PERMISSION_META.map((p) => p.key),
  },
];

interface SubAdminFormState {
  id: string;
  username: string;
  displayName: string;
  roleName: string;
  password: string;
  permissions: AdminTabKey[];
  isActive: boolean;
}

const EMPTY_FORM: SubAdminFormState = {
  id: '',
  username: '',
  displayName: '',
  roleName: 'Staff',
  password: '',
  permissions: ['users', 'helpcenter', 'notifications'],
  isActive: true,
};

export const AdminSubAdminsManager: React.FC<AdminSubAdminsManagerProps> = ({
  authToken,
  adminPin,
  showToast,
}) => {
  const [subAdmins, setSubAdmins] = useState<SubAdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<SubAdminFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const buildAuthHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    } else if (adminPin) {
      headers['x-admin-pin'] = adminPin;
    }
    return headers;
  };

  const loadSubAdmins = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/subadmins?t=${Date.now()}`, {
        headers: buildAuthHeaders(),
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to load sub-admins');
      }
      setSubAdmins(Array.isArray(data.subAdmins) ? data.subAdmins : []);
    } catch (err: any) {
      showToast(err?.message || 'Could not load sub-admins', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubAdmins();
  }, [authToken]);

  const togglePerm = (perm: AdminTabKey) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(perm)
        ? prev.permissions.filter((p) => p !== perm)
        : [...prev.permissions, perm],
    }));
  };

  const handleOpenCreate = () => {
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const handleOpenEdit = (sa: SubAdminRecord) => {
    setForm({
      id: sa.id,
      username: sa.username,
      displayName: sa.displayName,
      roleName: sa.roleName,
      password: '',
      permissions: [...sa.permissions],
      isActive: sa.isActive,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.id && form.username.trim().length < 3) {
      showToast('Username must be at least 3 characters (letters, numbers, _, .)', 'error');
      return;
    }
    if (!form.id && form.password.trim().length < 4) {
      showToast('Password must be at least 4 characters', 'error');
      return;
    }
    if (form.permissions.length === 0) {
      showToast('Select at least 1 tab permission for this Sub-Admin', 'error');
      return;
    }

    setSaving(true);
    try {
      const url = form.id
        ? `/api/admin/subadmins/${encodeURIComponent(form.id)}`
        : '/api/admin/subadmins';
      const method = form.id ? 'PUT' : 'POST';
      const payload: Record<string, any> = {
        displayName: form.displayName.trim() || form.username.trim(),
        roleName: form.roleName.trim() || 'Staff',
        permissions: form.permissions,
        isActive: form.isActive,
      };
      if (!form.id) {
        payload.username = form.username.trim();
        payload.password = form.password.trim();
      } else if (form.password.trim()) {
        payload.password = form.password.trim();
      }

      const res = await fetch(url, {
        method,
        headers: buildAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not save sub-admin');
      }
      if (Array.isArray(data.subAdmins)) setSubAdmins(data.subAdmins);
      setShowForm(false);
      setForm(EMPTY_FORM);
      showToast(
        form.id ? 'Sub-Admin permissions & profile updated!' : 'Sub-Admin account created securely!',
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Failed to save Sub-Admin', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (sa: SubAdminRecord) => {
    setBusyId(sa.id);
    try {
      const res = await fetch(`/api/admin/subadmins/${encodeURIComponent(sa.id)}`, {
        method: 'PUT',
        headers: buildAuthHeaders(),
        body: JSON.stringify({ isActive: !sa.isActive }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Update failed');
      if (Array.isArray(data.subAdmins)) setSubAdmins(data.subAdmins);
      showToast(
        !sa.isActive ? `${sa.displayName} activated` : `${sa.displayName} suspended`,
        'info'
      );
    } catch (err: any) {
      showToast(err?.message || 'Status update failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (sa: SubAdminRecord) => {
    setBusyId(sa.id);
    try {
      const res = await fetch(`/api/admin/subadmins/${encodeURIComponent(sa.id)}`, {
        method: 'DELETE',
        headers: buildAuthHeaders(),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Delete failed');
      if (Array.isArray(data.subAdmins)) setSubAdmins(data.subAdmins);
      showToast(`Sub-Admin "${sa.username}" deleted`, 'info');
    } catch (err: any) {
      showToast(err?.message || 'Delete failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Header */}
      <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-violet-500/15 border border-violet-500/30 text-violet-400">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-white">
              Role-Based Sub-Admins & Staff Permissions
            </h2>
            <p className="text-xs text-slate-400">
              Create staff logins with encrypted passwords and restrict access to exact Admin tabs
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadSubAdmins}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-lg shadow-violet-900/30 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Sub-Admin</span>
          </button>
        </div>
      </div>

      {/* Dedicated Agent Login URL Banner */}
      <div className="p-4 rounded-2xl bg-violet-500/10 border border-violet-500/30 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-extrabold text-violet-200 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-violet-400 shrink-0" />
            <span>Separate Sub-Admin / Agent Portal Route (/agent)</span>
          </div>
          <p className="text-[11px] text-slate-300 mt-0.5">
            Sub-Admins sign in ONLY at{' '}
            <span className="font-mono font-bold text-violet-300">
              {typeof window !== 'undefined' ? `${window.location.origin}/agent` : '/agent'}
            </span>{' '}
            (completely separated from Master Admin <span className="font-mono text-slate-400">/admin</span>).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (typeof window !== 'undefined') {
              const agentUrl = `${window.location.origin}/agent`;
              navigator.clipboard?.writeText(agentUrl);
              showToast(`Copied Agent Portal link: ${agentUrl}`, 'success');
            }
          }}
          className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" />
          <span>Copy /agent Link</span>
        </button>
      </div>

      {/* Create / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="p-5 rounded-3xl bg-slate-900/95 border border-violet-500/40 shadow-2xl space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <h3 className="text-sm font-black text-violet-300 flex items-center gap-2">
              <KeyRound className="w-4 h-4" />
              <span>{form.id ? `Edit Sub-Admin (@${form.username})` : 'Create New Sub-Admin'}</span>
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setForm(EMPTY_FORM);
              }}
              className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Login Username *
              </label>
              <input
                type="text"
                required={!form.id}
                disabled={Boolean(form.id)}
                value={form.username}
                onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
                placeholder="e.g. payout_rahul"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white disabled:opacity-60 focus:outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Display Name *
              </label>
              <input
                type="text"
                required
                value={form.displayName}
                onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
                placeholder="e.g. Rahul Sharma"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Role Title
              </label>
              <input
                type="text"
                value={form.roleName}
                onChange={(e) => setForm((p) => ({ ...p, roleName: e.target.value }))}
                placeholder="e.g. Withdrawal Manager"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                {form.id ? 'New Password (Leave blank to keep)' : 'Login Password *'}
              </label>
              <input
                type="password"
                required={!form.id}
                minLength={4}
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                placeholder={form.id ? '•••••• (optional)' : 'Min 4 characters'}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-500"
              />
            </div>
          </div>

          {/* Quick Role Presets */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-slate-400">Quick Role Presets:</div>
            <div className="flex flex-wrap gap-2">
              {ROLE_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      roleName: preset.name,
                      permissions: [...preset.perms],
                    }))
                  }
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-violet-500/20 border border-slate-700 hover:border-violet-500/40 text-[11px] font-bold text-slate-200 cursor-pointer transition-colors"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          {/* Granular Tab Permissions */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-300">
                Allowed Admin Tabs ({form.permissions.length} selected)
              </span>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({ ...p, permissions: PERMISSION_META.map((m) => m.key) }))
                  }
                  className="text-violet-400 hover:text-violet-300 font-bold cursor-pointer"
                >
                  Select All
                </button>
                <span className="text-slate-600">•</span>
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, permissions: [] }))}
                  className="text-slate-400 hover:text-slate-200 font-bold cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {PERMISSION_META.map((perm) => {
                const active = form.permissions.includes(perm.key);
                return (
                  <button
                    key={perm.key}
                    type="button"
                    onClick={() => togglePerm(perm.key)}
                    className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      active
                        ? 'bg-violet-500/15 border-violet-500/45 text-white'
                        : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{perm.label}</div>
                      <div className="text-[10px] text-slate-500">{perm.group}</div>
                    </div>
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${active ? 'text-violet-400' : 'text-slate-700'}`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-800">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="accent-violet-500 w-4 h-4 rounded"
              />
              <span>Account Active (Can Sign In)</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setForm(EMPTY_FORM);
                }}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-extrabold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : form.id ? 'Update Sub-Admin' : 'Create Sub-Admin'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Existing Sub-Admins List */}
      <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-violet-400" />
            <span>Staff Accounts ({subAdmins.length})</span>
          </h3>
          <span className="text-[11px] text-slate-400">
            Sub-Admins sign in at <span className="font-mono text-violet-300">/admin</span> with their Username + Password
          </span>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-400">Loading staff accounts...</div>
        ) : subAdmins.length === 0 ? (
          <div className="p-8 rounded-2xl bg-slate-950/70 border border-dashed border-slate-800 text-center space-y-2">
            <ShieldCheck className="w-8 h-8 text-slate-600 mx-auto" />
            <div className="text-xs font-bold text-slate-300">No Sub-Admins Created Yet</div>
            <p className="text-[11px] text-slate-500 max-w-md mx-auto">
              Add staff members (e.g. Withdrawal Officer, KYC Reviewer, Support Agent) so they can handle daily operations without knowing your Master Admin PIN.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {subAdmins.map((sa) => (
              <div
                key={sa.id}
                className={`p-4 rounded-2xl border space-y-3 ${
                  sa.isActive
                    ? 'bg-slate-950/85 border-slate-800'
                    : 'bg-slate-950/45 border-rose-500/25 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-white">{sa.displayName}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                          sa.isActive
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {sa.isActive ? 'ACTIVE' : 'SUSPENDED'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2">
                      <span className="font-mono text-violet-300">@{sa.username}</span>
                      <span>•</span>
                      <span>{sa.roleName}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === sa.id}
                      onClick={() => handleToggleActive(sa)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                        sa.isActive
                          ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300'
                          : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300'
                      }`}
                    >
                      {sa.isActive ? <Lock className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                      <span>{sa.isActive ? 'Suspend' : 'Activate'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenEdit(sa)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                      title="Edit Sub-Admin"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={busyId === sa.id}
                      onClick={() => handleDelete(sa)}
                      className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 cursor-pointer"
                      title="Delete Sub-Admin"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {sa.permissions.map((perm) => {
                    const label = PERMISSION_META.find((m) => m.key === perm)?.label || perm;
                    return (
                      <span
                        key={perm}
                        className="px-2 py-0.5 rounded-md bg-violet-500/10 border border-violet-500/25 text-[10px] font-semibold text-violet-200"
                      >
                        {label}
                      </span>
                    );
                  })}
                </div>

                <div className="text-[10px] text-slate-500 pt-1.5 border-t border-slate-800/80 flex items-center justify-between">
                  <span>
                    Last login:{' '}
                    {sa.lastLoginAt ? new Date(sa.lastLoginAt).toLocaleString() : 'Never logged in'}
                  </span>
                  <span>Created: {new Date(sa.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
