import React, { useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCheck,
  ChevronRight,
  Flame,
  Gift,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { NotificationCategory, UserNotificationItem } from '../types';
import {
  closeNotificationCenterDrawer,
  dismissInAppNotification,
  dismissLatestNotificationPopup,
  markInAppNotificationRead,
  useInAppNotifications,
} from '../utils/inAppNotificationsClient';

export const InAppNotificationCenter: React.FC = () => {
  const { user, setActiveTab, openModal } = useApp();
  const notifState = useInAppNotifications(user?.id, user?.phone);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const handleNavigateAction = (item: UserNotificationItem) => {
    if (!item.isRead) {
      markInAppNotificationRead(item.id, false);
    }
    dismissLatestNotificationPopup();
    closeNotificationCenterDrawer();

    const target = String(item.actionTab || '').trim().toLowerCase();
    if (!target) return;

    if (
      target === 'home' ||
      target === 'invest' ||
      target === 'notice' ||
      target === 'blog' ||
      target === 'account'
    ) {
      setActiveTab(target);
      return;
    }

    if (
      target === 'recharge' ||
      target === 'withdraw' ||
      target === 'p2p' ||
      target === 'orders' ||
      target === 'rewards' ||
      target === 'kyc' ||
      target === 'support' ||
      target === 'shop' ||
      target === 'download'
    ) {
      openModal(target);
    }
  };

  const getCategoryVisual = (cat: NotificationCategory) => {
    switch (cat) {
      case 'flash_sale':
        return {
          icon: <Flame className="w-4 h-4 text-orange-400" />,
          bg: 'bg-orange-500/15 border-orange-500/35',
          tag: 'Flash Sale',
        };
      case 'product':
        return {
          icon: <ShoppingBag className="w-4 h-4 text-cyan-400" />,
          bg: 'bg-cyan-500/15 border-cyan-500/35',
          tag: 'New Plan',
        };
      case 'withdrawal':
        return {
          icon: <Wallet className="w-4 h-4 text-emerald-400" />,
          bg: 'bg-emerald-500/15 border-emerald-500/35',
          tag: 'Withdrawal',
        };
      case 'recharge':
        return {
          icon: <Wallet className="w-4 h-4 text-teal-400" />,
          bg: 'bg-teal-500/15 border-teal-500/35',
          tag: 'Recharge',
        };
      case 'kyc':
        return {
          icon: <ShieldCheck className="w-4 h-4 text-indigo-400" />,
          bg: 'bg-indigo-500/15 border-indigo-500/35',
          tag: 'KYC',
        };
      case 'order':
        return {
          icon: <Gift className="w-4 h-4 text-amber-400" />,
          bg: 'bg-amber-500/15 border-amber-500/35',
          tag: 'Order',
        };
      default:
        return {
          icon: <BellRing className="w-4 h-4 text-teal-400" />,
          bg: 'bg-teal-500/15 border-teal-500/35',
          tag: 'Alert',
        };
    }
  };

  const formatTimeAgo = (ts: number) => {
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return new Date(ts).toLocaleDateString();
  };

  const filteredList =
    filter === 'unread'
      ? notifState.notifications.filter((n) => !n.isRead)
      : notifState.notifications;

  return (
    <>
      {/* Instant Floating Real-Time Push Toast Popup */}
      {notifState.latestPopup && !notifState.drawerOpen && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[65] w-[calc(100%-24px)] max-w-md rounded-2xl bg-slate-950/95 backdrop-blur-xl text-white border border-emerald-500/50 shadow-2xl shadow-black/60 p-3.5 animate-in fade-in slide-in-from-top-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                getCategoryVisual(notifState.latestPopup.category).bg
              }`}
            >
              {getCategoryVisual(notifState.latestPopup.category).icon}
            </div>
            <div
              className="min-w-0 flex-1 cursor-pointer"
              onClick={() => handleNavigateAction(notifState.latestPopup!)}
            >
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                  {getCategoryVisual(notifState.latestPopup.category).tag}
                </span>
                <span className="text-[10px] text-slate-400">Live Alert</span>
              </div>
              <h4 className="text-xs font-extrabold text-white mt-0.5 line-clamp-1">
                {notifState.latestPopup.title}
              </h4>
              <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-2 leading-snug">
                {notifState.latestPopup.message}
              </p>
            </div>
            <button
              type="button"
              onClick={dismissLatestNotificationPopup}
              className="p-1 rounded-lg text-slate-400 hover:text-white shrink-0 cursor-pointer"
              aria-label="Close popup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Slide-Over In-App Notification Center Modal */}
      {notifState.drawerOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeNotificationCenterDrawer();
          }}
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-950 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[86vh] flex flex-col">
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-900/90">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Notifications</span>
                    {notifState.unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white">
                        {notifState.unreadCount} new
                      </span>
                    )}
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Real-time alerts for Flash Sales, Payouts & Updates
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeNotificationCenterDrawer}
                className="p-1.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                aria-label="Close Notification Center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter & Mark All Read Bar */}
            <div className="px-4 py-2.5 border-b border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-2 bg-white dark:bg-slate-950">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    filter === 'all'
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  All ({notifState.notifications.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilter('unread')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    filter === 'unread'
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Unread ({notifState.unreadCount})
                </button>
              </div>

              {notifState.unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markInAppNotificationRead(undefined, true)}
                  className="text-[11px] font-bold text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
            </div>

            {/* Notification List */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
              {filteredList.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <Bell className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    {filter === 'unread' ? 'All caught up! No unread alerts.' : 'No notifications yet.'}
                  </p>
                </div>
              ) : (
                filteredList.map((item) => {
                  const vis = getCategoryVisual(item.category);
                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-2xl border transition-all ${
                        item.isRead
                          ? 'bg-slate-50/70 dark:bg-slate-900/50 border-slate-200/70 dark:border-slate-800/80'
                          : 'bg-teal-50/60 dark:bg-teal-950/30 border-teal-300/70 dark:border-teal-700/50 shadow-sm'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${vis.bg}`}
                        >
                          {vis.icon}
                        </div>

                        <div
                          className="min-w-0 flex-1 cursor-pointer"
                          onClick={() => handleNavigateAction(item)}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-black uppercase tracking-wider text-teal-600 dark:text-teal-400">
                              {vis.tag}
                            </span>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {formatTimeAgo(item.createdAt)}
                            </span>
                          </div>
                          <h4 className="text-xs font-extrabold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1.5">
                            {!item.isRead && (
                              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                            )}
                            <span className="line-clamp-1">{item.title}</span>
                          </h4>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                            {item.message}
                          </p>
                          {item.actionTab && (
                            <div className="mt-2 inline-flex items-center gap-0.5 text-[10px] font-extrabold text-teal-600 dark:text-teal-400">
                              <span>Open now</span>
                              <ChevronRight className="w-3 h-3" />
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => dismissInAppNotification(item.id)}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                          title="Dismiss"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
