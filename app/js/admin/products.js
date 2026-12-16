/** admin/products.js: Katalog produk & pemetaan ke produk Mayar. */
import { api, fmt } from '/assets/pj/pj.js';
import { h, pending, fill, toast, modal, busyButton, field, chip } from '../ui.js';
import { can } from '../state.js';

const TYPES = { subscription: 'Langganan berdurasi', one_time: 'Sekali beli', credit: 'Kredit (mentoring)', service: 'Jasa', bundle: 'Bundel', item: 'Item satuan Siap CPNS' };
const BILLING = { in_app: 'Tagihan dari aplikasi (Payment Request)', membership: 'Membership Mayar (perpanjangan otomatis)', link: 'Link produk digital Mayar' };

export async function render() {
  const wrap = h('div');
  let filter = '', q = '';
  const load = async () => {
    pending(wrap, 'table');
    const d = await api('adminProducts', {});
    const mods = Object.keys(d.modules);
    const tbody = h('tbody');
    const drawRows = () => fill(tbody, ...d.products.filter(p => (!filter || p.module === filter) && (!q || (p.code + ' ' + p.name).toLowerCase().includes(q))).map(p => h('tr', { class: 'click', onclick: () => edit(p, d, load) },
      h('td', null, h('div', { class: 'code', text: p.code }), h('div', { text: p.name })),
      h('td', { text: d.modules[p.module] || p.module }), h('td', null, h('div', { text: TYPES[p.type] || p.type }), h('div', { class: 'xsmall muted', text: p.billing })),
      h('td', { class: 'num', text: fmt.rp(p.price) }),
      h('td', null, p.mayarProductId ? chip('terpetakan', 'ok') : p.billing === 'in_app' ? chip('tidak perlu', '') : chip('isi ID Mayar', 'warn')),
      h('td', null, chip(p.status === 'active' ? 'aktif' : 'nonaktif', p.status === 'active' ? 'ok' : '')))));
    drawRows();
    fill(wrap, 
      h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: 'Katalog' }), h('h1', { text: 'Produk & Mayar' }),
        h('p', { text: 'Harga, durasi, hak akses, dan pemetaan ID produk Mayar. Satu webhook menangani semua produk.' })),
        can('products.edit') ? h('button', { class: 'btn btn-primary', text: 'Produk baru', onclick: () => edit(null, d, load) }) : null),
      !d.webhookReady ? h('div', { class: 'callout callout-warn', style: { marginBottom: '12px' } }, h('strong', { text: 'Webhook belum disiapkan' }), 'Isi WEBHOOK_TOKEN di Script Properties, lalu daftarkan dari Pengaturan.') : null,
      h('div', { class: 'callout', style: { marginBottom: '12px' } }, h('strong', { text: 'Cara menyambungkan produk Mayar' }),
        'Produk dengan cara bayar "Tagihan dari aplikasi" langsung berfungsi tanpa setup. Untuk Membership atau produk digital yang dijual lewat link Mayar: buka produk, isi "ID produk Mayar" (klik Cari di Mayar), tier ID bila satu produk punya beberapa tier, dan link produk. Pembelian lewat link itu akan aktif otomatis.'),
      h('div', { class: 'toolbar' },
        h('select', { class: 'input', onchange: e => { filter = e.target.value; drawRows(); } }, h('option', { value: '', text: 'Semua modul' }), mods.map(m => h('option', { value: m, text: d.modules[m] }))),
        h('input', { class: 'input', type: 'search', placeholder: 'Cari kode/nama…', oninput: e => { q = e.target.value.toLowerCase(); drawRows(); } }),
        h('span', { class: 'small muted', text: d.products.length + ' produk' })),
      h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, ['Produk', 'Modul', 'Jenis', 'Harga', 'Mayar', 'Status'].map((x, i) => h('th', { class: i === 3 ? 'num' : '', text: x })))), tbody)));
  };
  await load();
  return wrap;
}

function edit(p, d, reload) {
  const isNew = !p;
  p = p || { code: '', module: 'umum', name: '', description: '', type: 'one_time', billing: 'in_app', price: 0, priceBefore: null, durationDays: 30, grants: [], mayarProductId: '', mayarTierId: '', mayarLink: '', badge: '', status: 'active', order: 999, qtyMax: 1 };
  const priceOk = can('products.edit');
  const i = (v, attrs = {}) => h('input', Object.assign({ class: 'input', value: v == null ? '' : v }, attrs));
  const sel = (opts, v) => h('select', { class: 'input' }, Object.entries(opts).map(([k, l]) => h('option', { value: k, text: l, selected: k === v })));
  const F = {
    code: i(p.code, { disabled: !isNew, placeholder: 'mis. BND-SKRIPSI' }), module: sel(d.modules, p.module), name: i(p.name), description: h('textarea', { class: 'input', text: p.description }),
    type: sel(TYPES, p.type), billing: sel(BILLING, p.billing), price: i(p.price, { type: 'number', min: '0', disabled: !priceOk }), priceBefore: i(p.priceBefore, { type: 'number', min: '0', disabled: !priceOk }),
    durationDays: i(p.durationDays, { type: 'number', min: '0', placeholder: '0 = selamanya' }), grants: h('textarea', { class: 'input code', text: JSON.stringify(p.grants, null, 1), style: { minHeight: '140px' } }),
    mayarProductId: i(p.mayarProductId, { class: 'input code' }), mayarTierId: i(p.mayarTierId, { class: 'input code' }), mayarLink: i(p.mayarLink, { placeholder: 'https://primajana.myr.id/…' }),
    badge: i(p.badge), status: sel({ active: 'Aktif', inactive: 'Nonaktif' }, p.status), order: i(p.order, { type: 'number' }), qtyMax: i(p.qtyMax, { type: 'number', min: '1' })
  };
  const scopeHelp = h('div', { class: 'xsmall muted' }, 'Contoh hak: ', h('code', { text: '[{"scope":"stats.premium","days":90},{"credit":"chat","qty":1},{"service":"BEA-REV-ESAI"}]' }),
    ' · scope yang dipakai: ', Object.keys(d.scopes).join(', '), '. days 0 = selamanya.');
  const lookup = h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: 'Cari di Mayar' });
  lookup.addEventListener('click', busyButton(lookup, async () => {
    const r = await api('adminMayarLookup', { kind: 'products', search: F.name.value.split(' ').slice(0, 2).join(' ') });
    pickList('Produk di Mayar', r.items.map(x => ({ label: x.name, sub: x.type + ' · ' + fmt.rp(x.amount) + (x.mapped.length ? ' · dipakai ' + x.mapped.join(', ') : ''), value: x })), x => {
      F.mayarProductId.value = x.id; if (!F.mayarLink.value && x.link) F.mayarLink.value = 'https://primajana.myr.id/' + (x.type === 'membership' ? 'membership/' : '') + x.link;
    });
  }));
  const tierBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: 'Pilih tier' });
  tierBtn.addEventListener('click', busyButton(tierBtn, async () => {
    if (!F.mayarProductId.value) throw new Error('Isi ID produk Mayar dulu.');
    const r = await api('adminMayarLookup', { kind: 'tiers', productId: F.mayarProductId.value });
    pickList('Tier membership', r.items.map(x => ({ label: x.name, sub: x.status, value: x })), x => { F.mayarTierId.value = x.id; });
  }));
  const btn = h('button', { class: 'btn btn-primary', text: 'Simpan produk' });
  const f = h('form', { class: 'stack' },
    h('div', { class: 'form-grid' }, field('Kode', F.code), field('Modul', F.module), field('Status', F.status), field('Urutan', F.order)),
    field('Nama produk', F.name), field('Deskripsi', F.description),
    h('div', { class: 'form-grid' }, field('Jenis', F.type), field('Cara bayar', F.billing), field('Harga (Rp)', F.price), field('Harga coret', F.priceBefore), field('Durasi (hari)', F.durationDays), field('Maks. jumlah per beli', F.qtyMax), field('Lencana', F.badge)),
    field('Hak yang diberikan (JSON)', F.grants), scopeHelp,
    h('div', { class: 'panel stack' }, h('b', { text: 'Pemetaan Mayar' }),
      h('div', { class: 'form-grid' }, h('div', { class: 'field' }, h('label', { text: 'ID produk Mayar' }), F.mayarProductId, lookup), h('div', { class: 'field' }, h('label', { text: 'ID tier (membership)' }), F.mayarTierId, tierBtn)),
      field('Link produk Mayar', F.mayarLink, 'Wajib untuk cara bayar Membership / Link. Tombol beli di aplikasi akan membuka link ini.')),
    h('div', null, btn));
  const m = modal(isNew ? 'Produk baru' : 'Ubah ' + p.code, f, { wide: true });
  f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, async () => {
    let grants;
    try { grants = JSON.parse(F.grants.value || '[]'); } catch { throw new Error('Format hak (JSON) tidak valid.'); }
    await api('adminSaveProduct', { product: { code: F.code.value, module: F.module.value, name: F.name.value, description: F.description.value, type: F.type.value, billing: F.billing.value,
      price: F.price.value, priceBefore: F.priceBefore.value, durationDays: F.durationDays.value, grants, mayarProductId: F.mayarProductId.value, mayarTierId: F.mayarTierId.value,
      mayarLink: F.mayarLink.value, badge: F.badge.value, status: F.status.value, order: F.order.value, qtyMax: F.qtyMax.value } });
    toast('Produk disimpan.', 'ok'); m.close(); reload();
  })(); });
}

function pickList(title, items, onPick) {
  const m = modal(title, items.length ? h('div', { class: 'list' }, items.map(it => h('button', { class: 'list-item', style: { width: '100%', textAlign: 'left', background: 'none', border: 0, borderBottom: '1px solid var(--line)', cursor: 'pointer' }, onclick: () => { onPick(it.value); m.close(); } },
    h('div', { class: 'grow' }, h('div', { class: 'title', text: it.label }), h('div', { class: 'sub code', text: it.sub + ' · ' + it.value.id }))))) : h('p', { class: 'muted', text: 'Tidak ada data.' }));
}
