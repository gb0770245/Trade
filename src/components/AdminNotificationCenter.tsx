import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  Flame,
  Gift,
  RefreshCw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  User,
  Users,
  Wallet,
} from 'lucide-react';
import type { NotificationCategory, UserNotificationItem } from '../types';

interface AdminNotificationCenterProps {
  authToken: string | null;
  adminPin: string;
  adminUsers: { id: string; phone?: string; nickname?: string }[];
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const CATEGORY_OPTIONS: { value: NotificationCategory; label: string }[] = [
  { value: 'system', label: 'General / Announcement' },
  { value: 'flash_sale', label: 'Flash Sale / Countdown Alert' },
  { value: 'product', label: 'New Product / Offer' },
  { value: 'withdrawal', label: 'Withdrawal Update' },
  { value: 'recharge', label: 'Recharge / Deposit Update' },
  { value: 'order', label: 'Order / Dividend Update' },
  { value: 'kyc', label: 'KYC Status Update' },
  { value: 'p2p', label: 'P2P Transfer Alert' },
];

const ACTION_TAB_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'None (Info Only)' },
  { value: 'invest', label: 'Open Store / Flash Sale Plans' },
  { value: 'home', label: 'Open Home Dashboard' },
  { value: 'notice', label: 'Open Official Notices' },
  { value: 'rewards', label: 'Open Rewards / Check-in' },
  { value: 'recharge', label: 'Open Recharge Modal' },
  { value: 'withdraw', label: 'Open Withdraw Modal' },
  { value: 'p2p', label: 'Open P2P Transfer' },
  { value: 'orders', label: 'Open My Orders' },
  { value: 'kyc', label: 'Open KYC Verification' },
];

export const AdminNotificationCenter: React.FC<AdminNotificationCenterProps> = ({
  authToken,
  adminPin,
  adminUsers,
  showToast,
}) => {
  const [notifications, setNotifications] = useState<UserNotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [targetMode, setTargetMode] = useState<'ALL' | 'SINGLE'>('ALL');
  const [targetUserInput, setTargetUserInput] = useState('');
  const [category, setCategory] = useState<NotificationCategory>('system');
  const [actionTab, setActionTab] = useState('invest');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');

  const buildAuthHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    } else if (adminPin) {
      headers['x-admin-pin'] = adminPin;
    }
    return headers;
  };

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/notifications?t=${Date.now()}`, {
        headers: buildAuthHeaders(),
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to load notifications');
      }
      setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
    } catch (err: any) {
      showToast(err?.message || 'Could not load sent notifications', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [authToken]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      showToast('Enter both Title and Message', 'error');
      return;
    }
    const targetUserId = targetMode === 'ALL' ? 'ALL' : targetUserInput.trim();
    if (targetMode === 'SINGLE' && !targetUserId) {
      showToast('Enter a target User ID or 10-digit Phone number', 'error');
      return;
    }

    setSending(true);
    try {
      const res = await fetch('/api/admin/notifications/send', {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify({
          targetUserId,
          category,
          title: title.trim(),
          message: message.trim(),
          actionTab,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to send notification');
      }
      if (Array.isArray(data.notifications)) {
        setNotifications(data.notifications);
      }
      setTitle('');
      setMessage('');
      showToast(
        targetUserId === 'ALL'
          ? 'Instant push notification sent to ALL online users!'
          : `Instant push notification sent to ${targetUserId}!`,
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Failed to push notification', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/admin/notifications/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: buildAuthHeaders(),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Delete failed');
      if (Array.isArray(data.notifications)) setNotifications(data.notifications);
      showToast('Notification deleted', 'info');
    } catch (err: any) {
      showToast(err?.message || 'Delete failed', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const getCategoryIcon = (cat: NotificationCategory) => {
    switch (cat) {
      case 'flash_sale':
        return <Flame className="w-4 h-4 text-orange-400" />;
      case 'product':
        return <ShoppingBag className="w-4 h-4 text-cyan-400" />;
      case 'withdrawal':
      case 'recharge':
      case 'p2p':
        return <Wallet className="w-4 h-4 text-emerald-400" />;
      case 'kyc':
        return <ShieldCheck className="w-4 h-4 text-indigo-400" />;
      case 'order':
        return <Gift className="w-4 h-4 text-amber-400" />;
      default:
        return <BellRing className="w-4 h-4 text-teal-400" />;
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Header */}
      <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
            <BellRing className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-white">
              Instant In-App Push Notification Center
            </h2>
            <p className="text-xs text-slate-400">
              Send real-time popups & inbox alerts to all users or specific accounts (auto-alerts also fire on Flash Sales, Withdrawals & Recharges)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadNotifications}
          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh History</span>
        </button>
      </div>

      {/* Composer Card */}
      <form
        onSubmit={handleSend}
        className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Send className="w-4 h-4 text-emerald-400" />
            <span>Push New In-App Notification</span>
          </h3>
          <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => setTargetMode('ALL')}
              className={`px-3 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                targetMode === 'ALL'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>All Users</span>
            </button>
            <button
              type="button"
              onClick={() => setTargetMode('SINGLE')}
              className={`px-3 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                targetMode === 'SINGLE'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Specific User</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {targetMode === 'SINGLE' && (
            <div className="md:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Target User (Phone Number or User ID) *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={targetUserInput}
                  onChange={(e) => setTargetUserInput(e.target.value)}
                  placeholder="Enter 10-digit phone or User ID"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-500"
                />
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) setTargetUserInput(e.target.value);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                >
                  <option value="">-- Or quick-select registered user --</option>
                  {adminUsers.slice(0, 80).map((u) => (
                    <option key={u.id} value={u.phone || u.id}>
                      {u.nickname || 'User'} ({u.phone || u.id})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as NotificationCategory)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Tap Action Destination
            </label>
            <select
              value={actionTab}
              onChange={(e) => setActionTab(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              {ACTION_TAB_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Notification Headline *
            </label>
            <input
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Flash Sale Live Now — 50% Bonus!"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Message Body *
            </label>
            <textarea
              rows={2}
              required
              maxLength={600}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write the message users will see immediately inside their app..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={sending}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-extrabold flex items-center gap-2 shadow-lg shadow-emerald-900/30 disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>
              {sending
                ? 'Pushing Live...'
                : targetMode === 'ALL'
                ? 'Send Instant Broadcast to All Users'
                : 'Send Instant Push to User'}
            </span>
          </button>
        </div>
      </form>

      {/* Sent History */}
      <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-400" />
            <span>Recent Notifications Sent ({notifications.length})</span>
          </h3>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-400">Loading history...</div>
        ) : notifications.length === 0 ? (
          <div className="p-8 rounded-2xl bg-slate-950/70 border border-dashed border-slate-800 text-center text-xs text-slate-500">
            No in-app notifications sent yet. Send your first broadcast above!
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
            {notifications.map((n) => (
              <div
                key={n.id}
                className="p-3.5 rounded-2xl bg-slate-950/85 border border-slate-800 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                    {getCategoryIcon(n.category)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-extrabold text-white">{n.title}</span>
                      <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-slate-800 text-slate-300">
                        {n.category.replace('_', ' ')}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                          n.targetUserId === 'ALL'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-cyan-500/20 text-cyan-300 font-mono'
                        }`}
                      >
                        {n.targetUserId === 'ALL' ? 'ALL USERS' : `USER: ${n.targetUserId}`}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{n.message}</p>
                    <div className="text-[10px] text-slate-500 mt-1.5 flex items-center gap-2">
                      <span>{new Date(n.createdAt).toLocaleString()}</span>
                      {n.actionTab && (
                        <>
                          <span>•</span>
                          <span className="text-teal-400">Opens: {n.actionTab}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={deletingId === n.id}
                  onClick={() => handleDelete(n.id)}
                  className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 shrink-0 cursor-pointer"
                  title="Delete Notification"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
