import { useEffect, useState } from 'react';
import type { UserNotificationItem } from '../types';

export interface InAppNotificationState {
  notifications: UserNotificationItem[];
  unreadCount: number;
  latestPopup: UserNotificationItem | null;
  drawerOpen: boolean;
  connected: boolean;
}

let state: InAppNotificationState = {
  notifications: [],
  unreadCount: 0,
  latestPopup: null,
  drawerOpen: false,
  connected: false,
};

const listeners = new Set<(s: InAppNotificationState) => void>();
let activeStreamKey = '';
let eventSource: EventSource | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let popupAutoHideTimer: ReturnType<typeof setTimeout> | null = null;
let currentUserId = '';
let currentPhone = '';
const seenPopupIds = new Set<string>();

function emit(patch: Partial<InAppNotificationState>) {
  state = { ...state, ...patch };
  for (const fn of listeners) {
    try {
      fn(state);
    } catch {}
  }
}

export function openNotificationCenterDrawer(): void {
  emit({ drawerOpen: true, latestPopup: null });
}

export function closeNotificationCenterDrawer(): void {
  emit({ drawerOpen: false });
}

export function dismissLatestNotificationPopup(): void {
  if (popupAutoHideTimer) {
    clearTimeout(popupAutoHideTimer);
    popupAutoHideTimer = null;
  }
  emit({ latestPopup: null });
}

export async function refreshInAppNotifications(userId?: string, phone?: string): Promise<void> {
  if (typeof window === 'undefined') return;
  const uid = userId !== undefined ? userId : currentUserId;
  const ph = phone !== undefined ? phone : currentPhone;
  try {
    const qs = new URLSearchParams();
    if (uid) qs.set('userId', uid);
    if (ph) qs.set('phone', ph);
    qs.set('t', String(Date.now()));
    const res = await fetch(`/api/notifications?${qs.toString()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.success) {
      emit({
        notifications: Array.isArray(data.notifications) ? data.notifications : [],
        unreadCount: Number(data.unreadCount || 0),
      });
    }
  } catch {}
}

export async function markInAppNotificationRead(notificationId?: string, markAll = false): Promise<void> {
  if (typeof window === 'undefined') return;
  const key = currentUserId || currentPhone;
  if (!key) {
    // Guest local optimistic read
    const updated = state.notifications.map((n) =>
      markAll || n.id === notificationId ? { ...n, isRead: true } : n
    );
    emit({
      notifications: updated,
      unreadCount: updated.filter((n) => !n.isRead).length,
    });
    return;
  }
  try {
    const res = await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: currentUserId,
        phone: currentPhone,
        notificationId,
        markAll,
      }),
    });
    const data = await res.json();
    if (data && data.success) {
      emit({
        notifications: Array.isArray(data.notifications) ? data.notifications : state.notifications,
        unreadCount: Number(data.unreadCount ?? 0),
      });
    }
  } catch {}
}

export async function dismissInAppNotification(notificationId: string): Promise<void> {
  if (typeof window === 'undefined') return;
  const key = currentUserId || currentPhone;
  if (!key) {
    const updated = state.notifications.filter((n) => n.id !== notificationId);
    emit({
      notifications: updated,
      unreadCount: updated.filter((n) => !n.isRead).length,
    });
    return;
  }
  try {
    const res = await fetch('/api/notifications/dismiss', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: currentUserId,
        phone: currentPhone,
        notificationId,
      }),
    });
    const data = await res.json();
    if (data && data.success) {
      emit({
        notifications: Array.isArray(data.notifications) ? data.notifications : state.notifications,
        unreadCount: Number(data.unreadCount ?? 0),
      });
    }
  } catch {}
}

function closeNotifStream() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (eventSource) {
    try {
      eventSource.close();
    } catch {}
    eventSource = null;
  }
  activeStreamKey = '';
  emit({ connected: false });
}

function connectNotifStream(userId: string, phone: string) {
  if (typeof window === 'undefined' || listeners.size === 0) return;
  const key = `${userId}|${phone}`;
  if (eventSource && activeStreamKey === key) return;

  closeNotifStream();
  activeStreamKey = key;

  if (typeof EventSource === 'undefined') {
    refreshInAppNotifications(userId, phone);
    return;
  }

  try {
    const qs = new URLSearchParams();
    if (userId) qs.set('userId', userId);
    if (phone) qs.set('phone', phone);
    const es = new EventSource(`/api/notifications/stream?${qs.toString()}`);
    eventSource = es;

    es.onopen = () => {
      emit({ connected: true });
    };

    es.addEventListener('snapshot', (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data);
        const list = Array.isArray(data.notifications) ? data.notifications : [];
        // Mark existing items as seen so initial page load doesn't popup old alerts
        for (const n of list) {
          if (n?.id) seenPopupIds.add(n.id);
        }
        emit({
          notifications: list,
          unreadCount: Number(data.unreadCount || 0),
          connected: true,
        });
      } catch {}
    });

    es.addEventListener('notification', (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data);
        const item = data.notification as UserNotificationItem | undefined;
        const list = Array.isArray(data.notifications) ? data.notifications : state.notifications;
        const unread = Number(data.unreadCount ?? state.unreadCount);

        let nextPopup = state.latestPopup;
        if (item && item.id && !seenPopupIds.has(item.id)) {
          seenPopupIds.add(item.id);
          nextPopup = item;
          if (popupAutoHideTimer) clearTimeout(popupAutoHideTimer);
          popupAutoHideTimer = setTimeout(() => {
            emit({ latestPopup: null });
          }, 7500);
        }

        emit({
          notifications: list,
          unreadCount: unread,
          latestPopup: nextPopup,
          connected: true,
        });
      } catch {}
    });

    es.onerror = () => {
      try {
        es.close();
      } catch {}
      eventSource = null;
      activeStreamKey = '';
      emit({ connected: false });
      if (listeners.size === 0) return;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connectNotifStream(currentUserId, currentPhone);
      }, 4000);
    };
  } catch {
    refreshInAppNotifications(userId, phone);
  }
}

export function useInAppNotifications(userId?: string, phone?: string): InAppNotificationState {
  const [snap, setSnap] = useState<InAppNotificationState>(state);

  useEffect(() => {
    const cleanUid = String(userId || '').trim();
    const cleanPhone = String(phone || '').trim();
    currentUserId = cleanUid;
    currentPhone = cleanPhone;

    listeners.add(setSnap);
    connectNotifStream(cleanUid, cleanPhone);

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        refreshInAppNotifications(cleanUid, cleanPhone);
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      listeners.delete(setSnap);
      if (listeners.size === 0) {
        closeNotifStream();
      }
    };
  }, [userId, phone]);

  return snap;
}
