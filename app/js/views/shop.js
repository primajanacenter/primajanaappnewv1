/** shop.js: Toko (katalog semua produk & bundel), halaman beli, dan status pembayaran. */
import { api, session, fmt, goLogin } from '/assets/pj/pj.js';
import { h, fill, toast, empty, busyButton, chip, backLink, icon } from '../ui.js';
import { refreshSession } from '../state.js';

const MOD_ORDER = ['bundle', 'cpns', 'tka', 'lpdp', 'stats', 'q', 'mentoring'];

export async function render(name, params, query) {
  if (name === 'beli') return buy(params[0], query);
  if (name === 'status') return status(params[0]);
  return shop(query);
}

function priceBlock(p, qty = 1) {
  return h('div', { class: 'price' }, fmt.rp(p.price * qty), p.priceBefore ? h('s', { text: fmt.rp(p.priceBefore * qty) }) : null,
    h('small', { class: 'muted', style: { fontSize: 'var(--fs-sm)', fontWeight: 500, marginLeft: '6px' }, text: p.type === 'subscription' ? (p.billing === 'membership' ? '/periode' : '/' + p.durationDays + ' hari') : p.durationDays === 0 ? 'sekali bayar' : '' }));
}

function productCard(p, owned) {
  return h('article', { class: 'product' + (p.badge ? ' feature' : '') },
    p.badge ? h('span', { class: 'badge-corner', text: p.badge }) : null,
    h('div', null, h('div', { class: 'eyebrow', text: p.moduleName }), h('h3', { style: { marginTop: '4px' }, text: p.name })),
    priceBlock(p),
    p.description ? h('p', { class: 'small muted', text: p.description }) : null,
    p.includes.length ? h('ul', null, p.includes.map(i => h('li', { text: i }))) : null,
    owned ? chip('Aktif, bisa diperpanjang', 'ok') : null,
    h('a', { class: 'btn ' + (p.badge ? 'btn-accent' : 'btn-primary'), href: '#/beli/' + p.code, text: owned ? 'Perpanjang' : p.billing === 'membership' ? 'Berlangganan' : 'Beli' }));
}

async function shop(query) {
  const data = await api('getCatalog', {});
  const ownedScopes = new Set((data.access || []).filter(a => a.active).map(a => a.scope));
  const mods = MOD_ORDER.filter(m => data.products.some(p => p.module === m));
  let cur = query.m && mods.includes(query.m) ? query.m : 'bundle';
  const grid = h('div', { class: 'products' });
  const filt = h('div', { class: 'filters', role: 'group', 'aria-label': 'Filter modul' });
  const draw = () => {
    [...filt.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === cur)));
    let list = data.products.filter(p => p.module === cur);
    if (cur === 'tka') list = list.sort((a, b) => (b.module === 'bundle') - (a.module === 'bundle'));
    fill(grid, ...(list.length ? list.map(p => productCard(p, p.scopes.length > 0 && p.scopes.every(s => ownedScopes.has(s)))) : [empty('Belum ada produk', '')]));
  };
  mods.forEach(m => filt.appendChild(h('button', { dataset: { m }, text: m === 'bundle' ? 'Bundel hemat' : data.modules[m] || m, onclick: () => { cur = m; history.replaceState(null, '', '#/toko?m=' + m); draw(); } })));
  draw();
  return h('div', null,
    h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: 'Toko' }), h('h1', { text: 'Langganan & produk Primajana' }),
      h('p', { text: 'Bayar aman lewat Mayar (QRIS, transfer bank, e-wallet). Akses aktif otomatis setelah pembayaran terkonfirmasi.' }))),
    data.env === 'sandbox' ? h('div', { class: 'callout callout-warn', style: { marginBottom: '16px' } }, h('strong', { text: 'Mode uji (sandbox)' }), 'Pembayaran tidak sungguhan.') : null,
    filt, grid,
    h('p', { class: 'small muted', style: { marginTop: '24px' } }, 'Sudah bayar lewat link Mayar dengan email lain? ', h('a', { href: '#/akses', text: 'Klaim pembelian di sini' }), '.'));
}

async function buy(code, query) {
  const data = await api('getProduct', { code });
  const p = data.product;
  let qty = 1;
  const total = h('div');
  const updateTotal = () => fill(total, priceBlock(p, qty));
  updateTotal();
  const qtyInput = p.qtyMax > 1 ? h('input', { class: 'input', type: 'number', min: '1', max: String(p.qtyMax), value: '1', style: { maxWidth: '120px' }, oninput: e => { qty = Math.max(1, Math.min(p.qtyMax, Number(e.target.value) || 1)); updateTotal(); } }) : null;
  const btn = h('button', { class: 'btn btn-accent btn-lg btn-block', text: p.billing === 'membership' ? 'Lanjut berlangganan di Mayar' : 'Bayar sekarang' });
  btn.addEventListener('click', busyButton(btn, async () => {
    if (!session.get()) { goLogin('#/beli/' + code); return; }
    const r = await api('checkoutProduct', { code, qty });
    if (r.redirect) { toast(r.note, 'info'); setTimeout(() => { location.href = r.redirect; }, 900); return; }
    location.href = r.paymentUrl;
  }));
  const u = session.user();
  return h('div', { style: { maxWidth: '640px' } },
    backLink('#/toko?m=' + (p.module === 'jasa' ? 'bundle' : p.module), 'Kembali ke toko'),
    h('div', { class: 'product', style: { padding: 'var(--sp-6)' } },
      h('div', { class: 'eyebrow', text: p.moduleName }), h('h1', { style: { fontSize: 'var(--fs-2xl)' }, text: p.name }),
      p.description ? h('p', { class: 'muted', text: p.description }) : null,
      p.includes.length ? h('ul', null, p.includes.map(i => h('li', { text: i }))) : null,
      qtyInput ? h('div', { class: 'field' }, h('label', { text: 'Jumlah' }), qtyInput) : null,
      total,
      p.billing === 'membership' ? h('div', { class: 'callout' }, h('strong', { text: 'Langganan otomatis lewat Mayar' }),
        'Gunakan email ', h('b', { text: u ? u.email : 'akun Anda' }), ' saat membayar agar akses langsung aktif. Perpanjangan dan pembatalan diatur di Mayar; akses tetap aktif sampai akhir periode + masa tenggang 3 hari.') :
        h('p', { class: 'small muted', text: 'Tagihan dibuat atas nama akun Anda. Setelah membayar Anda kembali ke halaman status, dan akses aktif otomatis.' }),
      btn,
      !u ? h('p', { class: 'small muted', style: { textAlign: 'center' }, text: 'Anda akan diminta masuk terlebih dahulu.' }) : null));
}

async function status(trxId) {
  const box = h('div', { class: 'auth-wrap', style: { maxWidth: '520px' } });
  let tries = 0;
  async function check() {
    let r;
    try { r = await api('getPaymentStatus', { trxId }); } catch (e) { fill(box, h('div', { class: 'callout callout-warn' }, h('strong', { text: 'Gagal memeriksa' }), e.message)); return; }
    const t = r.transaction;
    const paid = t.status === 'paid';
    fill(box, h('div', { class: 'auth-card stack', style: { textAlign: 'center' } },
      h('div', { class: 'status-ico ' + (paid ? 'ok' : t.status === 'pending' ? 'wait' : 'bad') }, icon(paid ? 'checkCircle' : t.status === 'pending' ? 'clock' : 'alert', 30)),
      h('h1', { style: { fontSize: 'var(--fs-xl)' }, text: paid ? 'Pembayaran berhasil' : t.status === 'pending' ? 'Menunggu pembayaran' : 'Pembayaran ' + t.status }),
      h('p', { class: 'muted', text: t.planName + ' · ' + fmt.rp(t.amount) }),
      paid ? h('p', { text: 'Akses sudah aktif di akun Anda.' }) : t.status === 'pending' ? h('p', { class: 'small muted', text: 'Halaman ini memeriksa otomatis. Bila sudah membayar, tunggu sebentar.' }) : null,
      t.status === 'pending' && t.paymentUrl ? h('a', { class: 'btn btn-accent', href: t.paymentUrl, text: 'Buka halaman pembayaran' }) : null,
      paid ? h('a', { class: 'btn btn-primary', href: nextFor(t), text: 'Mulai pakai' }) : null,
      h('a', { class: 'btn btn-ghost', href: '#/akses', text: 'Lihat semua langganan' })));
    if (paid) { refreshSession().catch(() => {}); return; }
    if (t.status === 'pending' && tries++ < 40) setTimeout(() => { if (document.body.contains(box)) check(); }, tries < 6 ? 4000 : 10000);
  }
  check();
  return box;
}

function nextFor(t) {
  const map = { cpns: '/siapcpns/pages/dashboard.html', stats: '/stats/', q: '/q/', mentoring: '/mentoring/', tka: '#/kelas?m=tka', lpdp: '#/kelas/lpdp-tbs', jasa: '#/order', press: '#/order' };
  return map[t.module] || '#/akses';
}
