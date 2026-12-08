const DEVICE_ID_STORAGE_KEY = 'nexa_device_id_v1';

export type ClientSecurityEventType =
  | 'register'
  | 'login'
  | 'session'
  | 'bank_save'
  | 'kyc_submit'
  | 'promo_redeem';

function fnv1aHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${part1}${part2}`;
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.length >= 12) {
      return existing;
    }
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 10)}`;
    const nextId = `dev-${randomPart.slice(0, 24)}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, nextId);
    return nextId;
  } catch {
    return `dev-ephemeral-${getBrowserFingerprint().slice(0, 12)}`;
  }
}

export function getBrowserFingerprint(): string {
  try {
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    const scr = typeof screen !== 'undefined' ? screen : null;
    const tz =
      typeof Intl !== 'undefined'
        ? Intl.DateTimeFormat().resolvedOptions().timeZone || ''
        : '';

    const parts = [
      nav?.userAgent || '',
      nav?.language || '',
      Array.isArray(nav?.languages) ? nav.languages.join(',') : '',
      String(nav?.hardwareConcurrency || ''),
      String((nav as any)?.deviceMemory || ''),
      String(nav?.maxTouchPoints || ''),
      String(nav?.platform || ''),
      scr ? `${scr.width}x${scr.height}x${scr.colorDepth}x${scr.pixelDepth}` : '',
      String(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1),
      tz,
    ];

    return `fp-${fnv1aHex(parts.join('|'))}`;
  } catch {
    return 'fp-unknown';
  }
}

export function getDeviceTrackingHeaders(): Record<string, string> {
  return {
    'x-device-id': getOrCreateDeviceId(),
    'x-device-fp': getBrowserFingerprint(),
  };
}

export async function checkIpSecurityAccess(
  action: 'login' | 'register',
  phone?: string
): Promise<{ allowed: boolean; error?: string; code?: string }> {
  try {
    const deviceId = getOrCreateDeviceId();
    const deviceFingerprint = getBrowserFingerprint();
    const res = await fetch('/api/security/check-access', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'x-device-id': deviceId,
        'x-device-fp': deviceFingerprint,
      },
      body: JSON.stringify({
        action,
        phone: phone || '',
        deviceId,
        deviceFingerprint,
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || data?.allowed === false) {
      return {
        allowed: false,
        code: data?.code || 'IP_BLOCKED',
        error: data?.error || 'Access restricted for your network IP address. Please contact customer support.',
      };
    }
    return { allowed: true };
  } catch {
    return { allowed: true };
  }
}

export async function sendLiveIpHeartbeat(payload: {
  userId?: string;
  phone?: string;
  nickname?: string;
  activeScreen?: string;
}): Promise<{ ipBlocked?: boolean; blockReason?: string } | null> {
  try {
    if (!payload.userId && !payload.phone) return null;
    const deviceId = getOrCreateDeviceId();
    const deviceFingerprint = getBrowserFingerprint();
    const res = await fetch('/api/security/heartbeat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'x-device-id': deviceId,
        'x-device-fp': deviceFingerprint,
      },
      body: JSON.stringify({
        userId: payload.userId || '',
        phone: payload.phone || '',
        nickname: payload.nickname || '',
        activeScreen: payload.activeScreen || 'home',
        deviceId,
        deviceFingerprint,
      }),
    });
    const data = await res.json().catch(() => null);
    return data ? { ipBlocked: Boolean(data.ipBlocked), blockReason: String(data.blockReason || '') } : null;
  } catch {
    return null;
  }
}

export async function trackSecurityEvent(payload: {
  userId?: string;
  phone?: string;
  nickname?: string;
  eventType: ClientSecurityEventType;
  activeScreen?: string;
}): Promise<void> {
  try {
    if (!payload.userId && !payload.phone) return;
    const deviceId = getOrCreateDeviceId();
    const deviceFingerprint = getBrowserFingerprint();
    await fetch('/api/security/track', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'x-device-id': deviceId,
        'x-device-fp': deviceFingerprint,
      },
      body: JSON.stringify({
        userId: payload.userId || '',
        phone: payload.phone || '',
        nickname: payload.nickname || '',
        eventType: payload.eventType,
        activeScreen: payload.activeScreen || 'home',
        deviceId,
        deviceFingerprint,
      }),
    });
  } catch {
    // Non-blocking telemetry
  }
}
