/** admin/shell.js: kerangka dashboard admin: menu samping + pemuat bagian. */
import { h, icon } from '../ui.js';

const SIDE_ICON = { portal: 'sparkle', '': 'grid', keuangan: 'chart', 'buku-besar': 'receipt', transaksi: 'list', produk: 'bag', order: 'briefcase', proyek: 'clipboard', konten: 'book', pengguna: 'user', pengaturan: 'shield', 'langganan': 'shield' };
import { state, refreshSession, can } from '../state.js';

const SECTIONS = [
  { group: 'Bisnis' },
  { id: '', label: 'Ringkasan', perm: 'dashboard.view', load: () => import('./overview.js') },
  { id: 'keuangan', label: 'Keuangan', perm: 'finance.view', load: () => import('./finance.js') },
  { id: 'buku-besar', label: 'Buku besar & pengeluaran', perm: 'finance.view', load: () => import('./finance.js') },
  { id: 'transaksi', label: 'Transaksi', perm: 'finance.view', load: () => import('./finance.js') },
  { id: 'produk', label: 'Produk & Mayar', perm: 'products.view', load: () => import('./products.js') },
  { group: 'Operasional' },
  { id: 'portal', label: 'Fitur & layanan', perm: 'portal.manage', load: () => import('./portal.js') },
  { id: 'order', label: 'Order jasa', perm: 'orders.manage', load: () => import('./orders.js') },
  { id: 'proyek', label: 'Papan proyek', perm: 'projects.manage', load: () => import('./projects.js') },
  { id: 'konten', label: 'Konten & kelas', perm: 'content.edit', load: () => import('./content.js') },
  { id: 'pengguna', label: 'Pengguna & peran', perm: 'users.view', load: () => import('./users.js') },
  { group: 'Modul' },
  { href: '/mentoring/#/a/home', label: 'Mentoring', ext: true, perm: 'mentoring.admin' },
  { href: '/siapcpns/pages/admin.html', label: 'Siap CPNS dan afiliasi', ext: true, perm: 'dashboard.view' },
  { group: 'Sistem' },
  { id: 'pengaturan', label: 'Pengaturan & log', perm: 'settings.edit', load: () => import('./settings.js') }
];

export async function render(name, params, query) {
  if (!state.session) await refreshSession();
  if (!state.session.staff) return h('div', { class: 'pj-empty' }, h('h2', { text: 'Khusus tim Primajana' }), h('p', { class: 'muted', text: 'Akun Anda tidak punya akses ke dashboard.' }), h('a', { class: 'btn btn-primary', href: '#/', text: 'Ke beranda' }));
  const cur = params[0] || '';
  const allowed = SECTIONS.filter(s => s.group || can(s.perm));
  const side = h('nav', { class: 'admin-side', 'aria-label': 'Menu dashboard' }, allowed.map(s => s.group ? h('div', { class: 'side-group', text: s.group })
    : h('a', { href: s.href || ('#/admin' + (s.id ? '/' + s.id : '')), class: !s.href && s.id === cur ? 'active' : '', target: s.href ? '_self' : null }, icon(s.ext ? 'external' : (SIDE_ICON[s.id] || 'file'), 18), h('span', { text: s.label }))));
  const sec = SECTIONS.find(s => !s.group && !s.href && s.id === cur);
  const main = h('div', { class: 'admin-main' });
  if (!sec || !can(sec.perm)) main.appendChild(h('div', { class: 'callout callout-warn' }, h('strong', { text: 'Tidak ada akses' }), 'Bagian ini tidak tersedia untuk peran Anda.'));
  else {
    const mod = await sec.load();
    main.appendChild(await mod.render(cur, params[1], query));
  }
  return h('div', { class: 'admin' }, side, main);
}
