/* Service worker Primajana Mentor: cache tampilan aplikasi (offline-ready) + push notification FCM. */
const VERSION = 'pm-v6';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css?v=6',
  'js/config.js?v=6', 'js/core.js?v=6', 'js/pages-public.js?v=6', 'js/pages-client.js?v=6',
  'js/pages-mentor.js?v=6', 'js/session.js?v=6', 'js/pages-admin.js?v=6',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/badge-72.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Hanya file aplikasi (asal yang sama) yang di-cache; panggilan API selalu langsung ke server.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});

/* ---------- Push notification (Firebase Cloud Messaging) ---------- */
try {
  importScripts('js/config.js?v=6');
  if (self.PM_CONFIG && PM_CONFIG.FIREBASE && PM_CONFIG.FIREBASE.apiKey) {
    importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
      'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');
    firebase.initializeApp(PM_CONFIG.FIREBASE);
    firebase.messaging(); // notifikasi dengan payload "notification" ditampilkan otomatis
  }
} catch (err) { /* push tidak aktif */ }

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const data = (e.notification.data && (e.notification.data.FCM_MSG ? e.notification.data.FCM_MSG.data : e.notification.data)) || {};
  const target = new URL('./' + (data.link || '#/'), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if (c.url.startsWith(self.registration.scope)) { c.navigate(target).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(target);
  }));
});
