// Service Worker for Nexa AI PWA + Fast Static Asset Cache + Background Web Push Notifications
const CACHE_NAME = 'nexa-ai-v5';
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/logo.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_URLS).catch((err) => {
        console.warn('Precache error:', err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;
  // Never intercept or cache live API routes
  if (reqUrl.pathname.startsWith('/api/')) return;

  // Cache-first for Vite content-hashed production bundles and static icons
  if (
    reqUrl.pathname.startsWith('/assets/') ||
    reqUrl.pathname === '/logo.png' ||
    reqUrl.pathname === '/favicon.png'
  ) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        const networkResponse = await fetch(event.request);
        if (networkResponse && networkResponse.ok) {
          cache.put(event.request, networkResponse.clone()).catch(() => {});
        }
        return networkResponse;
      })
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => networkResponse)
      .catch(() => caches.match(event.request))
  );
});

// Background Web Push listener — delivers OS notifications even when the website/browser tab is CLOSED
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Nexa AI New Notification',
    noticeTitle: 'New Official Notice',
    body: 'A new official announcement has been posted by Admin.',
    tag: 'Official',
    noticeId: `notice-${Date.now()}`,
    url: '/?tab=notice',
    image: '',
  };

  try {
    if (event.data) {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          ...payload,
          ...parsed,
        };
      }
    }
  } catch {
    try {
      const text = event.data ? event.data.text() : '';
      if (text) payload.body = text;
    } catch {}
  }

  const notifOptions = {
    body: String(payload.body || 'New official announcement from Admin.').slice(0, 220),
    icon: '/logo.png',
    badge: '/logo.png',
    tag: `nexa-notice-${payload.noticeId || Date.now()}`,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [450, 200, 450, 200, 450, 200, 450],
    data: {
      url: payload.url || '/?tab=notice',
      noticeId: payload.noticeId,
      title: payload.noticeTitle || payload.title,
      body: payload.body,
      tag: payload.tag,
    },
  };

  if (payload.image && typeof payload.image === 'string') {
    notifOptions.image = payload.image;
  }

  event.waitUntil(
    (async () => {
      await self.registration.showNotification(
        payload.title || 'Nexa AI New Notification',
        notifOptions
      );
      // Notify any currently open tabs so in-app voice announcement ("Nexa AI new notification") plays immediately
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of windowClients) {
        try {
          client.postMessage({
            type: 'PUSH_NOTICE_RECEIVED',
            notice: {
              id: payload.noticeId,
              title: payload.noticeTitle || payload.title,
              content: payload.body,
              tag: payload.tag,
            },
          });
        } catch {}
      }
    })()
  );
});

// Clicking a background OS notification opens the website directly to Official Notices
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = data.url || '/?tab=notice';
  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of allClients) {
        if ('focus' in client) {
          await client.focus();
          try {
            client.postMessage({
              type: 'OPEN_NOTICE_FROM_PUSH',
              noticeId: data.noticeId || '',
            });
          } catch {}
          return;
        }
      }
      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })()
  );
});

// Auto-renew push subscription if the browser rotates keys in the background
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const res = await fetch('/api/push/public-key');
        const json = await res.json();
        if (!json || !json.publicKey) return;
        const base64 = json.publicKey.replace(/-/g, '+').replace(/_/g, '/');
        const pad = '='.repeat((4 - (base64.length % 4)) % 4);
        const raw = atob(base64 + pad);
        const keyBytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) keyBytes[i] = raw.charCodeAt(i);
        const newSub = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes,
        });
        await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscription: newSub.toJSON() }),
        });
      } catch {}
    })()
  );
});
