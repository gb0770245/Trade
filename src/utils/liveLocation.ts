import { getDeviceTrackingHeaders } from './deviceFingerprint';

export type LiveLocationPermissionState =
  | 'granted'
  | 'denied'
  | 'prompt'
  | 'unsupported'
  | 'revoked'
  | 'unknown';

export interface AuthGpsLocation {
  latitude: number;
  longitude: number;
  accuracy: number;
}

export interface LiveLocationPayload {
  userId?: string;
  phone?: string;
  nickname?: string;
  activeScreen?: string;
  eventType?: 'login' | 'register';
  permissionStatus: LiveLocationPermissionState;
  latitude?: number | null;
  longitude?: number | null;
  accuracy?: number | null;
}

export interface LiveLocationServerResponse {
  success: boolean;
  locationUpdatedAt?: number;
  locationAddress?: string;
  locationPermission?: string;
  quotaExceeded?: boolean;
}

const LOCATION_REVOKED_STORAGE_KEY = 'nexa_location_revoked_v1';
const LOCATION_EXEMPT_PHONES = new Set(['7307112738']);

export function isLocationExemptPhone(phone?: string | null): boolean {
  if (!phone) return false;
  const cleaned = String(phone).replace(/\D/g, '').slice(-10);
  return LOCATION_EXEMPT_PHONES.has(cleaned);
}

export function isLocationRevokedByUser(): boolean {
  try {
    return localStorage.getItem(LOCATION_REVOKED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setLocationRevokedByUser(revoked: boolean): void {
  try {
    if (revoked) {
      localStorage.setItem(LOCATION_REVOKED_STORAGE_KEY, '1');
    } else {
      localStorage.removeItem(LOCATION_REVOKED_STORAGE_KEY);
    }
  } catch {}
}

export function isGeolocationSupported(): boolean {
  return typeof navigator !== 'undefined' && 'geolocation' in navigator;
}

export async function getLocationPermissionState(): Promise<LiveLocationPermissionState> {
  if (!isGeolocationSupported()) {
    return 'unsupported';
  }
  if (isLocationRevokedByUser()) {
    return 'revoked';
  }
  try {
    if (navigator.permissions && typeof navigator.permissions.query === 'function') {
      const status = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
      if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
        return status.state;
      }
    }
  } catch {
    // Fallback for Safari/iOS WebViews where navigator.permissions.query('geolocation') throws
  }
  return 'prompt';
}

function haversineDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function sendLiveLocationUpdate(
  payload: LiveLocationPayload
): Promise<LiveLocationServerResponse | null> {
  try {
    if (!payload.userId && !payload.phone) return null;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...getDeviceTrackingHeaders(),
    };
    const res = await fetch('/api/security/location', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        userId: payload.userId || '',
        phone: payload.phone || '',
        nickname: payload.nickname || '',
        activeScreen: payload.activeScreen || 'home',
        eventType: payload.eventType || '',
        permissionStatus: payload.permissionStatus,
        latitude: payload.latitude ?? null,
        longitude: payload.longitude ?? null,
        accuracy: payload.accuracy ?? null,
      }),
    });
    const data = (await res.json().catch(() => null)) as LiveLocationServerResponse | null;
    if (res.status === 429 || data?.quotaExceeded) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
    }
    return data;
  } catch {
    return null;
  }
}

export function requestSingleGpsPosition(): Promise<{
  latitude: number;
  longitude: number;
  accuracy: number;
}> {
  return new Promise((resolve, reject) => {
    if (!isGeolocationSupported()) {
      reject(new Error('Location services are not supported on this device.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 0),
        });
      },
      (err) => {
        reject(err);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 10000,
      }
    );
  });
}

export interface LiveLocationWatchOptions {
  getIdentity: () => {
    userId: string;
    phone: string;
    nickname: string;
    activeScreen: string;
  } | null;
  onStatusChange?: (status: LiveLocationPermissionState) => void;
  onPositionSynced?: (info: {
    latitude: number;
    longitude: number;
    accuracy: number;
    address: string;
  }) => void;
}

export function startLiveLocationWatch(options: LiveLocationWatchOptions): () => void {
  if (!isGeolocationSupported()) {
    options.onStatusChange?.('unsupported');
    return () => {};
  }

  let stopped = false;
  let lastSentAt = 0;
  let lastLat: number | null = null;
  let lastLng: number | null = null;

  const pushPosition = async (pos: GeolocationPosition) => {
    if (stopped) return;
    const identity = options.getIdentity();
    if (!identity) return;

    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    const accuracy = Math.round(pos.coords.accuracy || 0);
    const now = Date.now();

    const movedMeters =
      lastLat !== null && lastLng !== null
        ? haversineDistanceMeters(lastLat, lastLng, lat, lng)
        : Number.POSITIVE_INFINITY;

    // Report immediately on first fix, or when user moved >= 25m or >= 45s elapsed
    if (lastSentAt > 0 && movedMeters < 25 && now - lastSentAt < 45000) {
      return;
    }

    lastSentAt = now;
    lastLat = lat;
    lastLng = lng;

    options.onStatusChange?.('granted');
    const resp = await sendLiveLocationUpdate({
      userId: identity.userId,
      phone: identity.phone,
      nickname: identity.nickname,
      activeScreen: identity.activeScreen,
      permissionStatus: 'granted',
      latitude: lat,
      longitude: lng,
      accuracy,
    });
    if (!stopped) {
      options.onPositionSynced?.({
        latitude: lat,
        longitude: lng,
        accuracy,
        address: resp?.locationAddress || '',
      });
    }
  };

  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      void pushPosition(pos);
    },
    (err) => {
      if (stopped) return;
      if (err && err.code === 1) {
        // PERMISSION_DENIED
        options.onStatusChange?.('denied');
        const identity = options.getIdentity();
        if (identity) {
          void sendLiveLocationUpdate({
            userId: identity.userId,
            phone: identity.phone,
            nickname: identity.nickname,
            activeScreen: identity.activeScreen,
            permissionStatus: 'denied',
          });
        }
      }
    },
    {
      enableHighAccuracy: true,
      timeout: 20000,
      maximumAge: 15000,
    }
  );

  return () => {
    stopped = true;
    try {
      navigator.geolocation.clearWatch(watchId);
    } catch {}
  };
}
