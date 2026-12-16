/** main.js: shell aplikasi utama (router hash, header, tab bawah, sesi, notifikasi). */
import { api, session, PJ_CONFIG } from '/assets/pj/pj.js';
import { h, $, toast, errorBox, iconHtml, skeleton } from './ui.js';
import { state, refreshSession } from './state.js';
import { enablePush } from './push.js';

const svg = name => iconHtml(name, 22);

const FEATURES = 'konsultan|pendampingan|review|event|produk|pelatihan|kolaborasi|sewa|kids|sekolah|pengembangan|mentor';
const ROUTES = [
  [/^$/, () => import('./views/home.js'), 'home'],
  [/^masuk$/, () => import('./views/auth.js'), 'masuk'],
  // Tampilan baru (portal)
  [/^peluang$/, () => import('./views/opps.js'), 'peluang'],
  [/^peluang\/unggah$/, () => import('./views/opps.js'), 'opp-upload'],
  [/^peluang\/([\w-]+)$/, () => import('./views/opps.js'), 'opp'],
  [/^riset$/, () => import('./views/research.js'), 'riset'],
  [/^riset\/pasang$/, () => import('./views/research.js'), 'riset-pasang'],
  [/^komunitas$/, () => import('./views/community.js'), 'komunitas'],
  [/^hadiah$/, () => import('./views/rewards.js'), 'hadiah'],
  [/^aktivitas$/, () => import('./views/activity.js'), 'aktivitas'],
  [new RegExp('^(' + FEATURES + ')$'), () => import('./views/features.js'), 'fitur'],
  [/^profil$/, () => import('./views/account.js'), 'akun'],
  // Halaman yang sudah ada
  [/^pusat-tes$/, () => import('./views/hub.js'), 'pusat-tes'],
  [/^press$/, () => import('./views/hub.js'), 'press'],
  [/^syarat$/, () => import('./views/legal.js'), 'syarat'],
  [/^privasi$/, () => import('./views/legal.js'), 'privasi'],
  [/^kelas$/, () => import('./views/classes.js'), 'kelas'],
  [/^kelas\/([\w-]+)$/, () => import('./views/classes.js'), 'course'],
  [/^pelajaran\/([\w-]+)$/, () => import('./views/classes.js'), 'lesson'],
  [/^toko$/, () => import('./views/shop.js'), 'toko'],
  [/^beli\/([\w-]+)$/, () => import('./views/shop.js'), 'beli'],
  [/^status\/([\w-]+)$/, () => import('./views/shop.js'), 'status'],
  [/^akses$/, () => import('./views/access.js'), 'akses'],
  [/^pesan-jasa$/, () => import('./views/order-guest.js'), 'pesan-jasa'],
  [/^cek-order$/, () => import('./views/order-guest.js'), 'cek-order'],
  [/^layanan$/, () => import('./views/services.js'), 'layanan'],
  [/^layanan\/([\w-]+)$/, () => import('./views/services.js'), 'pesan'],
  [/^order$/, () => import('./views/services.js'), 'orders'],
  [/^order\/([\w-]+)$/, () => import('./views/services.js'), 'order'],
  [/^akun$/, () => import('./views/account.js'), 'akun'],
  [/^notifikasi$/, () => import('./views/account.js'), 'inbox'],
  [/^admin(?:\/([\w-]+))?(?:\/([\w-]+))?$/, () => import('./admin/shell.js'), 'admin']
];
const NEED_LOGIN = new Set(['akses', 'orders', 'order', 'akun', 'inbox', 'admin', 'status', 'aktivitas', 'hadiah', 'opp-upload', 'riset-pasang']);
window.pjNavDepth = 0;

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  return { path: path.replace(/\/+$/, ''), query: Object.fromEntries(new URLSearchParams(qs || '')) };
}

let renderSeq = 0;
async function render() {
  const seq = ++renderSeq;
  const { path, query } = parseHash();
  const view = $('#view');
  const match = ROUTES.map(([re, load, name]) => ({ m: path.match(re), load, name })).find(x => x.m);
  drawChrome(match ? match.name : '');
  document.body.classList.remove('has-bar');
  if (!match) { view.replaceChildren(h('div', { class: 'pj-empty' }, h('h2', { text: 'Halaman tidak ditemukan' }), h('a', { href: '#/', class: 'btn btn-primary', text: 'Ke beranda' }))); return; }
  if (NEED_LOGIN.has(match.name) && !session.get()) { location.replace('#/masuk?next=' + encodeURIComponent('#/' + path)); return; }
  // Kerangka halaman muncul bila memuat lebih dari 120 ms (menghindari kedip pada halaman yang cepat)
  const skT = setTimeout(() => { if (seq === renderSeq) { view.replaceChildren(skeleton(skeletonKind(match.name, match.m))); view.setAttribute('aria-busy', 'true'); } }, 120);
  window.pjNet?.start();
  try {
    const mod = await match.load();
    if (seq !== renderSeq) return;
    const node = await mod.render(match.name, match.m.slice(1), query);
    if (seq !== renderSeq) return;
    node.classList?.add('view-enter');
    view.replaceChildren(node);
    document.body.classList.toggle('has-bar', Boolean(node.querySelector?.('.pa-bar, [data-bar]')));
    window.scrollTo(0, 0);
    view.focus({ preventScroll: true });
  } catch (e) {
    if (seq !== renderSeq) return;
    if (e.code === 'UNAUTHENTICATED') { location.replace('#/masuk?next=' + encodeURIComponent('#/' + path)); return; }
    view.replaceChildren(errorBox(e, render));
  } finally {
    clearTimeout(skT);
    view.removeAttribute('aria-busy');
    window.pjNet?.done();
  }
}

const TABLE_ADMIN = new Set(['buku-besar', 'transaksi', 'produk', 'pengguna', 'order']);
function skeletonKind(name, m) {
  if (name === 'home') return 'home';
  if (['opp-upload', 'riset-pasang'].includes(name)) return 'form';
  if (name === 'admin') return !m[1] || m[1] === 'keuangan' ? 'dashboard' : TABLE_ADMIN.has(m[1]) ? 'table' : 'page';
  if (['lesson', 'syarat', 'privasi'].includes(name)) return 'article';
  if (['masuk', 'akun', 'beli', 'status', 'pesan'].includes(name)) return 'form';
  if (['akses', 'orders', 'inbox'].includes(name)) return 'table';
  return 'page';
}

function drawChrome(active) {
  const s = session.get();
  const u = state.session?.user || s?.user;
  document.body.dataset.route = active || '';
  const tabs = [
    ['#/', 'Beranda', 'home', ['home', 'fitur', 'riset', 'riset-pasang', 'pusat-tes', 'kelas', 'course', 'lesson', 'toko', 'beli', 'layanan', 'pesan', 'press']],
    ['#/peluang', 'Peluang', 'compass', ['peluang', 'opp', 'opp-upload']],
    ['#/komunitas', 'Komunitas', 'users', ['komunitas']],
    [s ? '#/aktivitas' : '#/masuk?next=' + encodeURIComponent('#/aktivitas'), 'Aktivitas', 'clipboardCheck', ['aktivitas', 'orders', 'order', 'status']],
    [s ? '#/akun' : '#/masuk', 'Profil', 'user', ['akun', 'masuk', 'akses', 'inbox', 'hadiah']]
  ];
  const nav = tabs.slice();
  if (state.session?.staff) nav.push(['#/admin', 'Dashboard', 'chart', ['admin']]);
  $('#nav').replaceChildren(...nav.map(([href, label, , names]) => h('a', { href, class: names.includes(active) ? 'active' : '', text: label })));
  $('#tabbar').replaceChildren(...tabs.map(([href, label, ico, names]) => h('a', { href, class: names.includes(active) ? 'active' : '', 'aria-current': names.includes(active) ? 'page' : null, html: '<span class="tb-ico">' + svg(ico) + '</span><span>' + label + '</span>' })));
  const right = $('#hdr-right');
  if (!s) { right.replaceChildren(h('a', { class: 'btn btn-accent btn-sm', href: '#/masuk', text: 'Masuk' })); return; }
  const unread = state.session?.unread || 0;
  const bell = h('a', { class: 'icon-btn hdr-bell', href: '#/notifikasi', 'aria-label': 'Notifikasi' + (unread ? ' (' + unread + ' baru)' : ''), html: svg('bell') });
  if (unread) bell.appendChild(h('span', { class: 'badge-dot', text: unread > 9 ? '9+' : unread }));
  const av = h('span', { class: 'avatar' }, u?.picture ? h('img', { src: u.picture, alt: '', referrerpolicy: 'no-referrer' }) : (u?.name || u?.email || '?').charAt(0).toUpperCase());
  const pop = h('div', { class: 'menu-pop', hidden: true },
    h('div', { class: 'who' }, h('b', { text: u?.name || 'Akun' }), h('div', { class: 'small muted', text: u?.email || '' })),
    h('a', { href: '#/akun', text: 'Profil saya' }), h('a', { href: '#/aktivitas', text: 'Aktivitas & pesanan' }), h('a', { href: '#/hadiah', text: 'Hadiah Primajana' }), h('a', { href: '#/akses', text: 'Langganan & akses saya' }),
    state.session?.staff ? h('a', { href: '#/admin', text: 'Dashboard admin' }) : null,
    h('button', { text: 'Keluar', onclick: logout }));
  const btn = h('button', { class: 'icon-btn', 'aria-label': 'Menu akun', 'aria-expanded': 'false', onclick: e => { e.stopPropagation(); pop.hidden = !pop.hidden; btn.setAttribute('aria-expanded', String(!pop.hidden)); } }, av);
  document.addEventListener('click', () => { pop.hidden = true; }, { once: true });
  right.replaceChildren(bell, h('div', { class: 'menu' }, btn, pop));
  const ann = $('#announce');
  ann.replaceChildren(state.session?.announcement ? h('div', { class: 'notice-bar' }, h('div', { class: 'container' }, h('strong', { text: 'Info' }), h('span', { text: state.session.announcement }))) : '');
}

export async function logout() {
  try { await api('logout', {}); } catch { /* abaikan */ }
  session.clear(); state.session = null;
  try { window.google?.accounts?.id?.disableAutoSelect(); } catch { /* abaikan */ }
  toast('Anda sudah keluar.');
  location.hash = '#/';
  render();
}

window.addEventListener('hashchange', () => { window.pjNavDepth++; render(); });
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.pjInstall = e; window.dispatchEvent(new Event('pj:installable')); });
window.addEventListener('pj:session', () => drawChrome(parseHash().path.split('/')[0] || 'home'));

(async function start() {
  labelTables();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  // Bersihkan service worker lama dari masa aplikasi masih di /app/
  navigator.serviceWorker?.getRegistrations?.().then(rs => rs.filter(r => /\/app\/$/.test(r.scope)).forEach(r => r.unregister())).catch(() => {});
  // Kode ajakan ?ref= dari tautan afiliasi disimpan untuk dipakai saat login
  const ref = new URLSearchParams(location.search).get('ref');
  if (ref) try { localStorage.setItem('pj.ref', ref); } catch { /* abaikan */ }
  if (!location.hash || location.hash === '#/' ) { try { const sp = await import('./splash.js'); sp.maybeShowSplash(); } catch { /* abaikan */ } }
  if (session.get()) {
    try { await refreshSession(); if (Notification?.permission === 'granted') enablePush(true); } catch (e) { if (e.code === 'UNAUTHENTICATED') session.clear(); }
  }
  render();
})();

export { render, PJ_CONFIG };

/* Tabel responsif: di HP setiap baris tampil sebagai kartu. Label kolom diambil dari judul tabel. */
function labelTables() {
  const apply = root => root.querySelectorAll('table.table').forEach(tb => {
    const heads = [...tb.querySelectorAll('thead th')].map(th => th.textContent.trim());
    if (!heads.length) return;
    tb.classList.add('table-cards');
    tb.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => { if (heads[i] && !td.dataset.label) td.dataset.label = heads[i]; }));
  });
  const view = document.getElementById('view');
  if (!view) return;
  let queued = false;
  new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; apply(view); }); }).observe(view, { childList: true, subtree: true });
}
