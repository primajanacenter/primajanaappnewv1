/*
 * Dompetku - membuat aplikasi tetap terbuka saat offline
 * Copyright (c) 2026 Rita Primayuni. Hak cipta dilindungi.
 * Hanya file aplikasi yang disimpan di sini. Data keuangan tidak pernah lewat cache ini.
 */
const CACHE = 'dompetku-v1';
const FILES = [
  './',
  'css/style.css',
  'js/config.js',
  'js/store.js',
  'js/app.js',
  'fonts/plus-jakarta-sans.woff2',
  'manifest.json',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) =>
        Promise.all(ks.filter((k) => k.startsWith('dompetku-') && k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});
// Utamakan versi terbaru dari internet. Bila lambat atau offline, pakai salinan tersimpan.
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const net = fetch(e.request).then((r) => {
    if (r.ok) {
      const copy = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
    }
    return r;
  });
  net.catch(() => {});
  const saved = () => caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true }));
  e.respondWith(
    Promise.race([net, new Promise((_, no) => setTimeout(no, 3000))]).catch(async () => (await saved()) || net),
  );
});
