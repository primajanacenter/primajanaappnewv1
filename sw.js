/* sw.js: service worker aplikasi Primajana di root situs. Notifikasi push (FCM) dan cache shell sederhana. */
const CACHE = 'pj-shell-v8';
const SHELL = ['/', '/app/css/app.css', '/assets/pj/base.css', '/assets/pj/components.css', '/assets/pj/pj.js', '/app/js/main.js', '/app/js/ui.js', '/app/css/portal.css', '/app/js/portal-ui.js', '/app/js/illus.js', '/app/js/views/home.js', '/assets/pj/primajana-logo.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });

// Jaringan dulu, cache sebagai cadangan (hanya file shell aplikasi; permintaan API tidak pernah di-cache)
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !(u.pathname === '/' || u.pathname === '/index.html' || u.pathname.startsWith('/app/') || u.pathname.startsWith('/assets/pj/'))) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});

// Push dari Firebase Cloud Messaging (payload: { notification, data })
self.addEventListener('push', e => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch { p = { notification: { title: 'Primajana', body: e.data && e.data.text() } }; }
  const n = p.notification || {}, d = p.data || {};
  const title = n.title || d.title || 'Primajana';
  e.waitUntil(self.registration.showNotification(title, {
    body: n.body || d.body || '', icon: '/app/icons/icon-192.png', badge: '/app/icons/badge-72.png',
    tag: d.tag || undefined, renotify: d.urgent === '1', requireInteraction: d.urgent === '1',
    data: { link: d.link || (p.fcmOptions && p.fcmOptions.link) || '/' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const link = (e.notification.data && e.notification.data.link) || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if (c.url.split('#')[0] === new URL(link, location.origin).href.split('#')[0] && 'focus' in c) { c.navigate(link); return c.focus(); } }
    return self.clients.openWindow(link);
  }));
});
