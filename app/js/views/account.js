/** account.js: Pengaturan akun & kotak masuk notifikasi. */
import { api, session, fmt } from '/assets/pj/pj.js';
import { h, toast, busyButton, field, empty, icon } from '../ui.js';
import { appbar } from '../portal-ui.js';
import { installHelp } from '../splash.js';
import { state, refreshSession } from '../state.js';
import { enablePush } from '../push.js';
import { logout } from '../main.js';

export async function render(name) {
  return name === 'inbox' ? inbox() : account();
}

async function account() {
  const s = state.session || await refreshSession();
  const u = s.user;
  const name = h('input', { class: 'input', value: u.name || '' });
  const phone = h('input', { class: 'input', type: 'tel', value: u.phone || '' });
  const save = h('button', { class: 'btn btn-primary', text: 'Simpan profil' });
  const prof = h('form', { class: 'panel stack' }, h('h3', { text: 'Profil' }), h('p', { class: 'small muted', text: u.email + (u.hasGoogle ? ' · terhubung dengan Google' : '') }),
    h('div', { class: 'form-grid' }, field('Nama', name), field('Nomor WhatsApp', phone)), h('div', null, save));
  prof.addEventListener('submit', e => { e.preventDefault(); busyButton(save, async () => { await api('updateAccount', { name: name.value, phone: phone.value }); await refreshSession(); toast('Profil disimpan.', 'ok'); })(); });

  const old = h('input', { class: 'input', type: 'password', autocomplete: 'current-password' });
  const pw = h('input', { class: 'input', type: 'password', minlength: '8', autocomplete: 'new-password' });
  const pwBtn = h('button', { class: 'btn btn-secondary', text: u.hasPassword ? 'Ganti kata sandi' : 'Buat kata sandi' });
  const pwf = h('form', { class: 'panel stack' }, h('h3', { text: 'Kata sandi' }),
    h('p', { class: 'small muted', text: u.hasPassword ? 'Ganti kata sandi untuk masuk dengan email.' : 'Opsional: buat kata sandi agar bisa masuk dengan email selain lewat Google.' }),
    h('div', { class: 'form-grid' }, u.hasPassword ? field('Sandi lama', old) : null, field('Sandi baru', pw)), h('div', null, pwBtn));
  pwf.addEventListener('submit', e => { e.preventDefault(); busyButton(pwBtn, async () => { await api('setPassword', { password: pw.value, oldPassword: old.value }); toast('Kata sandi disimpan.', 'ok'); pw.value = old.value = ''; })(); });

  const pushState = h('span', { class: 'small muted', text: !('Notification' in window) ? 'Browser ini belum mendukung notifikasi.' : Notification.permission === 'granted' ? 'Notifikasi aktif di perangkat ini.' : 'Belum aktif di perangkat ini.' });
  const pushBtn = h('button', { class: 'btn btn-primary', text: 'Aktifkan notifikasi HP' });
  pushBtn.addEventListener('click', busyButton(pushBtn, async () => { await enablePush(false); pushState.textContent = 'Notifikasi aktif di perangkat ini.'; toast('Notifikasi aktif.', 'ok'); }));
  const push = h('div', { class: 'panel stack' }, h('h3', { text: 'Notifikasi push' }),
    h('p', { class: 'small muted', text: 'Dapatkan kabar pembayaran, masa aktif langganan, status order jasa, dan sesi mentoring langsung di HP. Di iPhone, pasang dulu aplikasi ke layar utama (menu Bagikan, lalu Tambahkan ke Layar Utama).' }),
    h('div', { class: 'row' }, pushBtn, pushState));

  const out = h('div', { class: 'panel stack' }, h('h3', { text: 'Keluar' }), h('div', { class: 'row' },
    h('button', { class: 'btn btn-secondary', text: 'Keluar dari perangkat ini', onclick: logout }),
    h('button', { class: 'btn btn-ghost', text: 'Keluar dari semua perangkat', onclick: async () => { try { await api('logout', { all: true }); } catch { /* abaikan */ } session.clear(); location.hash = '#/'; location.reload(); } })));

  const item = (href, ico, title, sub, extra = {}) => h(extra.onclick ? 'button' : 'a', Object.assign({ href: extra.onclick ? null : href, type: extra.onclick ? 'button' : null, target: extra.ext ? '_blank' : null, rel: extra.ext ? 'noopener' : null }, extra.onclick ? { onclick: extra.onclick } : {}),
    h('span', { class: 'ico' }, icon(ico, 20)), h('span', { class: 'grow' }, title, sub ? h('small', { text: sub }) : null), icon('right', 18));
  const av = h('span', { class: 'avatar' }, u.picture ? h('img', { src: u.picture, alt: '', referrerpolicy: 'no-referrer' }) : (u.name || u.email || '?').charAt(0).toUpperCase());
  return h('div', { class: 'pa-page narrow' },
    appbar('Profil'),
    h('section', { class: 'pa-card pp-head' }, av, h('div', null, h('h2', { text: u.name || 'Sahabat Primajana' }), h('p', { text: u.email }))),
    h('nav', { class: 'pa-card pp-menu', 'aria-label': 'Menu profil' },
      item('#/hadiah', 'gift', 'Hadiah Primajana', 'Ajak teman, dapat hadiah dari setiap layanan'),
      item('#/aktivitas', 'clipboardCheck', 'Aktivitas & pesanan', 'Pesanan, info yang dibagikan, penelitian'),
      item('#/akses', 'shield', 'Langganan & akses', 'Masa aktif produk digital dan riwayat pembayaran'),
      item('#/order', 'receipt', 'Order jasa', 'Order layanan yang dibayar lewat aplikasi'),
      item('#/notifikasi', 'bell', 'Notifikasi', s.unread ? s.unread + ' belum dibaca' : 'Kotak masuk'),
      item('#/pusat-tes', 'clipboard', 'Pusat Tes', 'CPNS, TKA, dan LPDP'),
      item('#/toko', 'bag', 'Toko & bundel', 'Semua produk dan paket hemat'),
      s.staff ? item('#/admin', 'chart', 'Dashboard admin', 'Kelola layanan, pesanan, dan keuangan') : null,
      item('', 'download', 'Pasang aplikasi di HP', 'Buka Primajana seperti aplikasi biasa', { onclick: () => window.pjInstall ? window.pjInstall.prompt() : installHelp() }),
      item('#/syarat', 'file', 'Syarat Layanan'), item('#/privasi', 'lock', 'Kebijakan Privasi')),
    h('div', { class: 'stack' }, prof, push, pwf, out));
}

async function inbox() {
  const r = await api('getInbox', {});
  if (r.unread) api('markInboxRead', {}).then(() => { if (state.session) { state.session.unread = 0; window.dispatchEvent(new Event('pj:session')); } }).catch(() => {});
  return h('div', { style: { maxWidth: '760px' } },
    h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: 'Notifikasi' }), h('h1', { text: 'Kotak masuk' }))),
    r.items.length ? h('div', { class: 'list' }, r.items.map(n => h(n.link ? 'a' : 'div', { class: 'list-item', href: n.link ? toHref(n.link) : null, style: n.read ? null : { background: 'var(--primary-soft)' } },
      h('div', { class: 'grow' }, h('div', { class: 'title', text: n.title }), h('div', { class: 'sub', text: n.body })), h('span', { class: 'xsmall muted', text: fmt.ago(n.createdAt) })))) :
      empty('Belum ada notifikasi', 'Kabar pembayaran, langganan, order, dan mentoring akan muncul di sini.'));
}

function toHref(link) { if (link.startsWith('/app/')) link = link.slice(4); return link === '/' ? '#/' : link.startsWith('/#/') ? link.slice(1) : link; }
