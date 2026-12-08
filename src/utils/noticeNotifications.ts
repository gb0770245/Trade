const ALERTS_ENABLED_KEY = 'nexa_notice_alerts_enabled_v1';
const SEEN_NOTICES_KEY = 'nexa_notified_notice_ids_v1';
const RING_DURATION_MS = 11000; // Minimum 10+ seconds continuous voice & alert ring
const VOICE_ALERT_PHRASE = 'Nexa AI new notification';

export type BrowserNotificationPermission = 'granted' | 'denied' | 'default' | 'unsupported';

export interface RingingNoticeState {
  id: string;
  title: string;
  content: string;
  tag?: string;
  secondsLeft: number;
}

type RingListener = (state: RingingNoticeState | null) => void;

const ringListeners = new Set<RingListener>();
let activeRingState: RingingNoticeState | null = null;
let sharedAudioCtx: AudioContext | null = null;
let ringLoopInterval: number | null = null;
let ringCountdownInterval: number | null = null;
let ringStopTimeout: number | null = null;
let voiceNextTimeout: number | null = null;
let isVoiceRingActive = false;
let audioUnlockAttached = false;
let cachedVoices: SpeechSynthesisVoice[] = [];

function emitRingState(next: RingingNoticeState | null): void {
  activeRingState = next;
  for (const listener of ringListeners) {
    try {
      listener(next);
    } catch {}
  }
}

export function subscribeToRingingNotice(listener: RingListener): () => void {
  ringListeners.add(listener);
  listener(activeRingState);
  return () => {
    ringListeners.delete(listener);
  };
}

function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

function loadSpeechVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) return [];
  try {
    const voices = window.speechSynthesis.getVoices();
    if (voices && voices.length > 0) {
      cachedVoices = voices;
    }
    return cachedVoices;
  } catch {
    return cachedVoices;
  }
}

function pickBestEnglishVoice(): SpeechSynthesisVoice | null {
  const voices = loadSpeechVoices();
  if (!voices.length) return null;

  const preferredLangs = ['en-in', 'en-us', 'en-gb', 'en'];
  for (const langPrefix of preferredLangs) {
    const match = voices.find((v) =>
      String(v.lang || '').toLowerCase().startsWith(langPrefix)
    );
    if (match) return match;
  }
  return voices[0] || null;
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function unlockNoticeAudio(): void {
  const ctx = getOrCreateAudioContext();
  if (ctx) {
    try {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      // Play a silent 1-sample buffer to unlock mobile/desktop audio policy without audible sound
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    } catch {}
  }

  // Silently preload browser speech voices so voice announcement starts immediately when Admin sends a notice
  if (isSpeechSupported()) {
    try {
      loadSpeechVoices();
      if (typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
        window.speechSynthesis.onvoiceschanged = () => {
          loadSpeechVoices();
        };
      }
    } catch {}
  }
}

export function attachGlobalAudioUnlock(): void {
  if (typeof window === 'undefined' || audioUnlockAttached) return;
  audioUnlockAttached = true;
  const handleUnlock = () => {
    unlockNoticeAudio();
  };
  window.addEventListener('pointerdown', handleUnlock, { passive: true });
  window.addEventListener('keydown', handleUnlock, { passive: true });
}

function playSingleNoticeBellChime(volume = 0.24): void {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const notes = [
      { freq: 880, start: 0, dur: 0.2 },       // A5
      { freq: 1174.66, start: 0.18, dur: 0.2 }, // D6
      { freq: 1318.51, start: 0.36, dur: 0.32 }, // E6
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      gain.gain.setValueAtTime(0.0001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(volume, now + note.start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.dur + 0.03);
    }
  } catch {}
}

function speakNextVoiceAlert(): boolean {
  if (!isVoiceRingActive || !isSpeechSupported()) return false;
  try {
    const synth = window.speechSynthesis;
    if (synth.paused) {
      synth.resume();
    }
    const utterance = new window.SpeechSynthesisUtterance(VOICE_ALERT_PHRASE);
    const voice = pickBestEnglishVoice();
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang || 'en-IN';
    } else {
      utterance.lang = 'en-IN';
    }
    utterance.rate = 0.96;
    utterance.pitch = 1.05;
    utterance.volume = 1.0;

    utterance.onend = () => {
      if (!isVoiceRingActive) return;
      if (voiceNextTimeout !== null) {
        window.clearTimeout(voiceNextTimeout);
      }
      voiceNextTimeout = window.setTimeout(() => {
        if (isVoiceRingActive) {
          speakNextVoiceAlert();
        }
      }, 320);
    };

    utterance.onerror = () => {
      // Fallback chime if speech fails on a restricted device
      if (isVoiceRingActive) {
        playSingleNoticeBellChime(0.3);
      }
    };

    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function stopAdminNoticeRing(): void {
  isVoiceRingActive = false;
  if (voiceNextTimeout !== null) {
    window.clearTimeout(voiceNextTimeout);
    voiceNextTimeout = null;
  }
  if (ringLoopInterval !== null) {
    window.clearInterval(ringLoopInterval);
    ringLoopInterval = null;
  }
  if (ringCountdownInterval !== null) {
    window.clearInterval(ringCountdownInterval);
    ringCountdownInterval = null;
  }
  if (ringStopTimeout !== null) {
    window.clearTimeout(ringStopTimeout);
    ringStopTimeout = null;
  }
  try {
    if (isSpeechSupported()) {
      window.speechSynthesis.cancel();
    }
  } catch {}
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(0);
    }
  } catch {}
  emitRingState(null);
}

function startAdminNoticeRing(notice: {
  id: string;
  title: string;
  content: string;
  tag?: string;
}): void {
  stopAdminNoticeRing();

  const startedAt = Date.now();
  const totalSec = Math.ceil(RING_DURATION_MS / 1000);
  isVoiceRingActive = true;

  emitRingState({
    id: notice.id,
    title: notice.title,
    content: notice.content,
    tag: notice.tag,
    secondsLeft: totalSec,
  });

  // Play brief opening chime + immediately speak "Nexa AI new notification" repeatedly for 10+ seconds
  playSingleNoticeBellChime(0.22);
  const speechStarted = speakNextVoiceAlert();

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([450, 200, 450, 200, 450]);
    }
  } catch {}

  // Keep repeating smoothly for at least 10+ seconds:
  // - If SpeechSynthesis is active, act as a watchdog in case a browser drops `onend`
  // - If SpeechSynthesis is unsupported, repeat bell chime every 1.4s
  ringLoopInterval = window.setInterval(() => {
    if (!isVoiceRingActive) return;
    if (speechStarted && isSpeechSupported()) {
      try {
        const synth = window.speechSynthesis;
        if (!synth.speaking && !synth.pending) {
          speakNextVoiceAlert();
        }
      } catch {
        playSingleNoticeBellChime(0.28);
      }
    } else {
      playSingleNoticeBellChime(0.3);
    }
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([400, 200, 400]);
      }
    } catch {}
  }, 1600);

  ringCountdownInterval = window.setInterval(() => {
    const remainingMs = Math.max(0, RING_DURATION_MS - (Date.now() - startedAt));
    const remainingSec = Math.ceil(remainingMs / 1000);
    if (remainingSec <= 0) {
      stopAdminNoticeRing();
      return;
    }
    emitRingState({
      id: notice.id,
      title: notice.title,
      content: notice.content,
      tag: notice.tag,
      secondsLeft: remainingSec,
    });
  }, 500);

  ringStopTimeout = window.setTimeout(() => {
    stopAdminNoticeRing();
  }, RING_DURATION_MS);
}

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.Notification !== 'undefined';
}

export function getNotificationPermissionState(): BrowserNotificationPermission {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    const p = window.Notification.permission;
    if (p === 'granted' || p === 'denied' || p === 'default') return p;
    return 'default';
  } catch {
    return 'unsupported';
  }
}

export function isNoticeAlertsEnabled(): boolean {
  try {
    const raw = localStorage.getItem(ALERTS_ENABLED_KEY);
    if (raw === null) return true;
    return raw !== 'false';
  } catch {
    return true;
  }
}

export function setNoticeAlertsEnabled(
  enabled: boolean,
  userInfo?: { userId?: string; userPhone?: string }
): void {
  try {
    localStorage.setItem(ALERTS_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {}
  if (!enabled) {
    stopAdminNoticeRing();
    unsubscribeFromBackgroundWebPush().catch(() => {});
  } else if (getNotificationPermissionState() === 'granted') {
    subscribeToBackgroundWebPush(userInfo).catch(() => {});
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isBackgroundPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    isNotificationSupported()
  );
}

export async function isBackgroundPushSubscribed(): Promise<boolean> {
  if (!isBackgroundPushSupported()) return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return false;
    const sub = await reg.pushManager.getSubscription();
    return Boolean(sub);
  } catch {
    return false;
  }
}

export async function subscribeToBackgroundWebPush(userInfo?: {
  userId?: string;
  userPhone?: string;
}): Promise<{ ok: boolean; reason?: string }> {
  if (!isBackgroundPushSupported()) {
    return { ok: false, reason: 'unsupported' };
  }
  if (getNotificationPermissionState() !== 'granted' || !isNoticeAlertsEnabled()) {
    return { ok: false, reason: 'not_permitted' };
  }

  try {
    let registration = await navigator.serviceWorker.getRegistration();
    if (!registration) {
      registration = await navigator.serviceWorker.register('/sw.js');
    }
    const readyReg = await navigator.serviceWorker.ready;
    const activeReg = readyReg || registration;
    if (!activeReg || !activeReg.pushManager) {
      return { ok: false, reason: 'no_push_manager' };
    }

    const keyRes = await fetch('/api/push/public-key');
    if (!keyRes.ok) return { ok: false, reason: 'key_fetch_failed' };
    const keyJson = await keyRes.json();
    const publicKey = String(keyJson?.publicKey || '').trim();
    if (!publicKey) return { ok: false, reason: 'missing_key' };

    let subscription = await activeReg.pushManager.getSubscription();
    if (!subscription) {
      const appServerKey = urlBase64ToUint8Array(publicKey);
      subscription = await activeReg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey as unknown as BufferSource,
      });
    }

    const subJson = subscription.toJSON();
    const saveRes = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: subJson,
        userId: userInfo?.userId || '',
        userPhone: userInfo?.userPhone || '',
      }),
    });
    if (!saveRes.ok) {
      return { ok: false, reason: 'save_failed' };
    }
    return { ok: true };
  } catch (err: any) {
    return { ok: false, reason: err?.message || 'subscribe_error' };
  }
}

export async function unsubscribeFromBackgroundWebPush(): Promise<void> {
  if (!isBackgroundPushSupported()) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    const endpoint = sub.endpoint;
    await fetch('/api/push/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint }),
    }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  } catch {}
}

export function handleIncomingServiceWorkerPushNotice(notice: {
  id?: string;
  title?: string;
  content?: string;
  tag?: string;
}): void {
  if (!notice) return;
  const noticeId = String(notice.id || `push-${Date.now()}`);
  seedSeenNoticeIds([noticeId]);

  if (getNotificationPermissionState() !== 'granted' || !isNoticeAlertsEnabled()) {
    return;
  }

  startAdminNoticeRing({
    id: noticeId,
    title: String(notice.title || 'New Official Notice'),
    content: String(notice.content || 'New official announcement from Admin.'),
    tag: notice.tag,
  });
}

async function sendBrowserNoticeNotification(
  title: string,
  body: string,
  tag?: string
): Promise<boolean> {
  if (getNotificationPermissionState() !== 'granted') return false;
  if (!isNoticeAlertsEnabled()) return false;

  const options: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body: String(body || '').slice(0, 200),
    icon: '/logo.png',
    badge: '/logo.png',
    tag: tag || `nexa-notice-${Date.now()}`,
    requireInteraction: true,
    silent: false,
    renotify: true,
    vibrate: [450, 200, 450, 200, 450, 200, 450],
  };

  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    }
  } catch {}

  try {
    new window.Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

export async function requestNoticeNotificationPermission(userInfo?: {
  userId?: string;
  userPhone?: string;
}): Promise<BrowserNotificationPermission> {
  unlockNoticeAudio();
  if (!isNotificationSupported()) return 'unsupported';
  try {
    const result = await window.Notification.requestPermission();
    const state: BrowserNotificationPermission =
      result === 'granted' || result === 'denied' ? result : 'default';
    if (state === 'granted') {
      try {
        localStorage.setItem(ALERTS_ENABLED_KEY, 'true');
      } catch {}
      // Register device for background Web Push (delivers alerts even when the website is closed)
      await subscribeToBackgroundWebPush(userInfo);
    }
    // Intentionally does NOT ring or speak on Allow;
    // speaks & rings ONLY when Admin actually publishes a new official notice.
    return state;
  } catch {
    return getNotificationPermissionState();
  }
}

export function seedSeenNoticeIds(noticeIds: string[]): void {
  if (!Array.isArray(noticeIds) || noticeIds.length === 0) return;
  try {
    const existingRaw = localStorage.getItem(SEEN_NOTICES_KEY);
    const existing: string[] = existingRaw ? JSON.parse(existingRaw) : [];
    const merged = Array.from(new Set([...existing, ...noticeIds.filter(Boolean)])).slice(-200);
    localStorage.setItem(SEEN_NOTICES_KEY, JSON.stringify(merged));
  } catch {}
}

export async function notifyNewOfficialNotices(
  notices: Array<{
    id: string;
    title: string;
    content: string;
    tag?: string;
    attachments?: Array<{ type: 'image' | 'video'; url: string }>;
    mediaType?: 'image' | 'video';
  }>
): Promise<void> {
  if (!Array.isArray(notices) || notices.length === 0) return;

  let seenIds: string[] = [];
  let hasBaseline = false;
  try {
    const raw = localStorage.getItem(SEEN_NOTICES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        seenIds = parsed;
        hasBaseline = parsed.length > 0;
      }
    }
  } catch {}

  const allIds = notices.map((n) => String(n.id || '')).filter(Boolean);

  // Baseline on first visit: store existing notice IDs without ringing
  if (!hasBaseline) {
    seedSeenNoticeIds(allIds);
    return;
  }

  const seenSet = new Set(seenIds);
  const unseen = notices.filter((n) => n?.id && !seenSet.has(String(n.id)));
  if (unseen.length === 0) return;

  seedSeenNoticeIds(allIds);

  if (getNotificationPermissionState() !== 'granted' || !isNoticeAlertsEnabled()) {
    return;
  }

  const latest = unseen[0];
  if (latest) {
    const hasVideo =
      latest.mediaType === 'video' ||
      Boolean(latest.attachments?.some((a) => a.type === 'video'));
    const hasImage =
      latest.mediaType === 'image' ||
      Boolean(latest.attachments?.some((a) => a.type === 'image'));
    const mediaSuffix = hasVideo && hasImage
      ? 'Photo & Video attached'
      : hasVideo
      ? 'Video attached'
      : hasImage
      ? 'Photo attached'
      : '';
    const displayContent =
      latest.content && latest.content.trim()
        ? latest.content.trim()
        : mediaSuffix || 'New official announcement from Admin.';

    startAdminNoticeRing({ ...latest, content: displayContent });
    await sendBrowserNoticeNotification(
      `Nexa AI New Notification — ${latest.title}`,
      displayContent,
      `nexa-notice-${latest.id}`
    );
  }
}
