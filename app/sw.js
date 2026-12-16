/* Service worker lama (/app/). Aplikasi sudah pindah ke root situs: worker ini menghapus dirinya dan cache lama. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k))))
    .then(() => self.registration.unregister())
    .then(() => self.clients.matchAll({ type: 'window' }))
    .then(list => list.forEach(c => c.navigate('/' + new URL(c.url).hash))));
});
