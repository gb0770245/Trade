import { useEffect, useState } from 'react';
import type { LiveAdCampaign, LiveAdsRuntimeConfig } from '../types';

export interface LiveAdsSnapshot {
  config: LiveAdsRuntimeConfig | null;
  ads: LiveAdCampaign[];
  activeViewers: number;
  connected: boolean;
  lastUpdatedAt: number;
}

const initialState: LiveAdsSnapshot = {
  config: null,
  ads: [],
  activeViewers: 0,
  connected: false,
  lastUpdatedAt: 0,
};

let currentState: LiveAdsSnapshot = { ...initialState };
const listeners = new Set<(snap: LiveAdsSnapshot) => void>();
let eventSource: EventSource | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let fallbackPollTimer: ReturnType<typeof setInterval> | null = null;
let reconnectAttempt = 0;
let lifecycleBound = false;

function emit(patch: Partial<LiveAdsSnapshot>) {
  currentState = {
    ...currentState,
    ...patch,
  };
  for (const fn of listeners) {
    try {
      fn(currentState);
    } catch {}
  }
}

export async function fetchLiveAdsSnapshot(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const res = await fetch(`/api/ads/live?t=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.success) {
      emit({
        config: data.config || currentState.config,
        ads: Array.isArray(data.ads) ? data.ads : currentState.ads,
        activeViewers: Number(data.activeViewers || 0),
        lastUpdatedAt: Number(data.ts) || Date.now(),
      });
    }
  } catch {}
}

function closeStream() {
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
  if (fallbackPollTimer) {
    clearInterval(fallbackPollTimer);
    fallbackPollTimer = null;
  }
  emit({ connected: false });
}

function connectStream() {
  if (typeof window === 'undefined' || listeners.size === 0) return;
  if (eventSource) return;

  if (typeof EventSource === 'undefined') {
    fetchLiveAdsSnapshot();
    if (!fallbackPollTimer) {
      fallbackPollTimer = setInterval(fetchLiveAdsSnapshot, 15000);
    }
    return;
  }

  try {
    const es = new EventSource('/api/ads/stream?role=user');
    eventSource = es;

    es.onopen = () => {
      reconnectAttempt = 0;
      emit({ connected: true });
    };

    es.addEventListener('ads_update', (ev: MessageEvent) => {
      try {
        const parsed = JSON.parse(ev.data);
        emit({
          config: parsed.config || currentState.config,
          ads: Array.isArray(parsed.ads) ? parsed.ads : currentState.ads,
          activeViewers: Number(parsed.activeViewers || 0),
          connected: true,
          lastUpdatedAt: Number(parsed.ts) || Date.now(),
        });
      } catch {}
    });

    es.addEventListener('ping', () => {
      if (!currentState.connected) {
        emit({ connected: true });
      }
    });

    es.onerror = () => {
      try {
        es.close();
      } catch {}
      eventSource = null;
      emit({ connected: false });
      if (listeners.size === 0) return;
      const delayMs = Math.min(15000, 1500 * Math.pow(2, Math.min(reconnectAttempt, 4)));
      reconnectAttempt += 1;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        fetchLiveAdsSnapshot();
        connectStream();
      }, delayMs);
    };
  } catch {
    fetchLiveAdsSnapshot();
  }

  if (!fallbackPollTimer) {
    fallbackPollTimer = setInterval(() => {
      if (!currentState.connected && listeners.size > 0) {
        fetchLiveAdsSnapshot();
      }
    }, 25000);
  }
}

function bindLifecycleOnce() {
  if (lifecycleBound || typeof window === 'undefined') return;
  lifecycleBound = true;

  const handleResume = () => {
    if (document.visibilityState === 'visible' && listeners.size > 0) {
      fetchLiveAdsSnapshot();
      if (!eventSource) {
        connectStream();
      }
    }
  };

  document.addEventListener('visibilitychange', handleResume);
  window.addEventListener('online', handleResume);
}

export function useLiveAdsFeed(): LiveAdsSnapshot {
  const [snap, setSnap] = useState<LiveAdsSnapshot>(currentState);

  useEffect(() => {
    listeners.add(setSnap);
    bindLifecycleOnce();

    if (currentState.lastUpdatedAt === 0) {
      fetchLiveAdsSnapshot();
    }
    connectStream();

    return () => {
      listeners.delete(setSnap);
      if (listeners.size === 0) {
        closeStream();
      }
    };
  }, []);

  return snap;
}

export function trackLiveAdEvent(params: {
  adId: string;
  eventType: 'impression' | 'click';
  placement: string;
  source: 'sponsored' | 'adsense' | 'admob' | 'fallback';
  userId?: string;
}): void {
  if (typeof window === 'undefined') return;
  const payload = JSON.stringify({
    adId: params.adId,
    eventType: params.eventType,
    placement: params.placement,
    source: params.source,
    userId: params.userId || '',
  });

  try {
    if (params.eventType === 'click' && typeof navigator !== 'undefined' && navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' });
      if (navigator.sendBeacon('/api/ads/track', blob)) {
        return;
      }
    }
  } catch {}

  fetch('/api/ads/track', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
    keepalive: true,
  }).catch(() => {});
}
