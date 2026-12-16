/** services.js: Layanan jasa: katalog, formulir order, daftar & detail order klien. */
import { api, session, fmt, goLogin, PJ_CONFIG } from '/assets/pj/pj.js';
import { h, fill, toast, empty, busyButton, chip, field, readFile, confirmBox, backLink } from '../ui.js';

const KIND = { menunggu_harga: 'warn', menunggu_pembayaran: 'warn', perlu_detail: 'warn', baru: 'primary', dikerjakan: 'primary', revisi: 'accent', selesai: 'ok', dibatalkan: '' };
let servicesCache = null;

export async function render(name, params, query) {
  if (name === 'pesan') return orderForm(params[0]);
  if (name === 'orders') return myOrders();
  if (name === 'order') return orderDetail(params[0]);
  return catalog(query);
}

async function services() { if (!servicesCache) servicesCache = await api('getServices', {}); return servicesCache; }

async function catalog(query) {
  const data = await services();
  let cur = query.g || data.groups[0]?.name;
  const q = h('input', { class: 'input', type: 'search', placeholder: 'Cari layanan, misalnya poster, esai, HKI', style: { maxWidth: '420px', width: '100%' } });
  const filt = h('div', { class: 'filters' });
  const list = h('div', { class: 'products' });
  const draw = () => {
    const term = q.value.trim().toLowerCase();
    [...filt.children].forEach(b => b.setAttribute('aria-pressed', String(!term && b.dataset.g === cur)));
    const items = data.groups.flatMap(g => g.services.map(s => Object.assign({ group: g.name }, s))).filter(s => term ? (s.name + ' ' + s.description).toLowerCase().includes(term) : s.group === cur);
    fill(list, ...(items.length ? items.map(s => h('article', { class: 'product' },
      h('div', { class: 'eyebrow', text: s.group }), h('h3', { text: s.name }),
      h('div', { class: 'price' }, s.quote ? (s.price ? 'Mulai ' + fmt.rp(s.price) : 'Harga sesuai kebutuhan') : fmt.rp(s.price), s.qtyMax > 1 ? h('small', { class: 'muted', style: { fontSize: 'var(--fs-sm)', marginLeft: '6px' }, text: '/satuan' }) : null),
      s.description ? h('p', { class: 'small muted', text: s.description }) : null,
      h('a', { class: 'btn btn-primary', href: '#/layanan/' + s.code, text: 'Pesan' }))) : [empty('Tidak ditemukan', 'Coba kata lain atau hubungi kami lewat WhatsApp.')]));
  };
  data.groups.forEach(g => filt.appendChild(h('button', { dataset: { g: g.name }, text: g.name, onclick: () => { cur = g.name; q.value = ''; draw(); } })));
  q.addEventListener('input', draw);
  draw();
  return h('div', null,
    h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: 'Layanan jasa' }), h('h1', { text: 'Dikerjakan tim Primajana' }),
      h('p', { text: 'Pesan, bayar, dan pantau progres order Anda di satu tempat. Notifikasi dikirim ke HP setiap ada perubahan status.' })),
      h('div', { class: 'row' }, session.get() ? h('a', { class: 'btn btn-secondary', href: '#/order', text: 'Order saya' }) : null,
        h('a', { class: 'btn btn-ghost', href: '#/cek-order', text: 'Cek status order' }))),
    h('div', { class: 'toolbar' }, q), filt, list,
    h('p', { class: 'small muted', style: { marginTop: '24px' } }, 'Ada pertanyaan sebelum memesan? ', h('a', { href: 'https://wa.me/' + PJ_CONFIG.WHATSAPP, target: '_blank', rel: 'noopener', text: 'Chat WhatsApp admin' }), '.'));
}

async function orderForm(code) {
  if (!session.get()) { goLogin('#/layanan/' + code); return h('div'); }
  const data = await services();
  const s = data.groups.flatMap(g => g.services).find(x => x.code === code);
  if (!s) return empty('Layanan tidak ditemukan', '', h('a', { class: 'btn btn-primary', href: '#/layanan', text: 'Kembali' }));
  const u = session.user() || {};
  const details = h('textarea', { class: 'input', required: true, placeholder: 'Jelaskan kebutuhan Anda: topik, jumlah halaman/slide, gaya, referensi, dll.' });
  const minDate = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const deadline = h('input', { class: 'input', type: 'date', min: minDate, required: true });
  const wa = h('input', { class: 'input', type: 'tel', value: u.phone || '', placeholder: '08xxxxxxxxxx', required: true });
  const qty = s.qtyMax > 1 ? h('input', { class: 'input', type: 'number', min: '1', max: String(s.qtyMax), value: '1' }) : null;
  const files = h('input', { class: 'input', type: 'file', multiple: true, accept: '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.txt,.csv,.zip' });
  const btn = h('button', { class: 'btn btn-accent btn-lg btn-block', text: s.quote ? 'Kirim permintaan harga' : 'Pesan & bayar' });
  const f = h('form', { class: 'product stack', style: { padding: 'var(--sp-6)' } },
    h('div', { class: 'eyebrow', text: 'Formulir order' }), h('h1', { style: { fontSize: 'var(--fs-2xl)' }, text: s.name }),
    h('div', { class: 'price' }, s.quote ? (s.price ? 'Mulai ' + fmt.rp(s.price) : 'Harga ditentukan admin') : fmt.rp(s.price) + (s.qtyMax > 1 ? ' /satuan' : '')),
    field('Detail kebutuhan', details), h('div', { class: 'form-grid' }, field('Deadline', deadline), field('Nomor WhatsApp', wa), qty ? field('Jumlah', qty) : null),
    field('Lampiran (opsional, maks. 3 file, masing-masing 10 MB)', files),
    s.quote ? h('p', { class: 'small muted', text: 'Admin akan menghitung harga sesuai kebutuhan Anda. Anda mendapat notifikasi saat harga siap, lalu bisa membayar dari halaman order.' }) : h('p', { class: 'small muted', text: 'Setelah membayar di Mayar, order otomatis masuk antrean tim dan Anda bisa memantau progresnya.' }),
    btn);
  f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, async () => {
    const fl = await Promise.all([...files.files].slice(0, 3).map(x => readFile(x)));
    const r = await api('createServiceOrder', { serviceCode: code, details: details.value, deadline: deadline.value, whatsapp: wa.value, qty: qty ? qty.value : 1, files: fl }, { timeout: 90000 });
    if (r.next === 'pay' && r.payment?.paymentUrl) { toast('Mengarahkan ke pembayaran…'); location.href = r.payment.paymentUrl; return; }
    toast('Permintaan terkirim. Kami kabari saat harga siap.', 'ok');
    location.hash = '#/order/' + r.order.orderId;
  })(); });
  return h('div', { style: { maxWidth: '700px' } }, backLink('#/layanan', 'Semua layanan'), f);
}

async function myOrders() {
  const r = await api('myServiceOrders', {});
  return h('div', null,
    h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: 'Layanan jasa' }), h('h1', { text: 'Order saya' })), h('a', { class: 'btn btn-primary', href: '#/layanan', text: 'Order baru' })),
    r.orders.length ? h('div', { class: 'list' }, r.orders.map(o => h('a', { class: 'list-item', href: '#/order/' + o.orderId },
      h('div', { class: 'grow' }, h('div', { class: 'title', text: o.serviceName }), h('div', { class: 'sub', text: o.orderId + ' · dibuat ' + fmt.date(o.createdAt) + (o.deadline ? ' · deadline ' + fmt.date(o.deadline) : '') })),
      o.price ? h('span', { class: 'num small', text: fmt.rp(o.price) }) : null, chip(o.statusLabel, KIND[o.status])))) : empty('Belum ada order', 'Pesan layanan pertama Anda.', h('a', { class: 'btn btn-primary', href: '#/layanan', text: 'Lihat layanan' })));
}

const STEPS = ['baru', 'dikerjakan', 'revisi', 'selesai'];

async function orderDetail(id) {
  const r = await api('myServiceOrders', {});
  const o = r.orders.find(x => x.orderId === id);
  if (!o) return empty('Order tidak ditemukan', '', h('a', { class: 'btn btn-primary', href: '#/order', text: 'Order saya' }));
  const actions = h('div', { class: 'row' });
  if (o.status === 'menunggu_pembayaran') {
    const b = h('button', { class: 'btn btn-accent', text: 'Bayar ' + fmt.rp(o.price) });
    b.addEventListener('click', busyButton(b, async () => { const p = await api('payServiceOrder', { orderId: id }); location.href = p.payment.paymentUrl; }));
    actions.appendChild(b);
  }
  if (['menunggu_harga', 'menunggu_pembayaran'].includes(o.status)) {
    actions.appendChild(h('button', { class: 'btn btn-ghost', text: 'Batalkan order', onclick: async () => {
      if (!await confirmBox('Batalkan order?', 'Order ' + id + ' akan dibatalkan.')) return;
      try { await api('cancelServiceOrder', { orderId: id }); toast('Order dibatalkan.'); location.reload(); } catch (e) { toast(e.message, 'error'); }
    } }));
  }
  let detailForm = null;
  if (o.status === 'perlu_detail') {
    const det = h('textarea', { class: 'input', required: true });
    const dl = h('input', { class: 'input', type: 'date', min: new Date(Date.now() + 864e5).toISOString().slice(0, 10) });
    const wa = h('input', { class: 'input', type: 'tel', value: o.whatsapp || '' });
    const files = h('input', { class: 'input', type: 'file', multiple: true });
    const b = h('button', { class: 'btn btn-primary', text: 'Kirim detail' });
    detailForm = h('form', { class: 'panel stack' }, h('h3', { text: 'Lengkapi detail agar segera dikerjakan' }), field('Detail kebutuhan', det), h('div', { class: 'form-grid' }, field('Deadline', dl), field('WhatsApp', wa)), field('Lampiran', files), h('div', null, b));
    detailForm.addEventListener('submit', e => { e.preventDefault(); busyButton(b, async () => {
      const fl = await Promise.all([...files.files].slice(0, 3).map(x => readFile(x)));
      await api('submitOrderDetails', { orderId: id, details: det.value, deadline: dl.value, whatsapp: wa.value, files: fl }, { timeout: 90000 });
      toast('Detail terkirim. Order masuk antrean tim.', 'ok'); location.reload();
    })(); });
  }
  const stepIdx = STEPS.indexOf(o.status);
  return h('div', { style: { maxWidth: '760px' } },
    backLink('#/order', 'Pesanan saya'),
    h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: o.orderId }), h('h1', { text: o.serviceName })), chip(o.statusLabel, KIND[o.status])),
    stepIdx >= 0 ? h('div', { class: 'row', style: { marginBottom: '16px' } }, STEPS.map((s, i) => chip(''+{ baru: 'Diterima', dikerjakan: 'Dikerjakan', revisi: 'Revisi', selesai: 'Selesai' }[s], i <= stepIdx ? 'primary' : ''))) : null,
    h('div', { class: 'panel stack' },
      h('div', { class: 'form-grid' }, info('Harga', o.price ? fmt.rp(o.price) : 'Menunggu admin'), info('Deadline', fmt.date(o.deadline)), info('Dibuat', fmt.dateTime(o.createdAt)), info('Dibayar', o.paidAt ? fmt.dateTime(o.paidAt) : '-')),
      o.details ? h('div', null, h('div', { class: 'small muted', text: 'Detail' }), h('p', { style: { whiteSpace: 'pre-wrap' }, text: o.details })) : null,
      o.files.length ? h('div', null, h('div', { class: 'small muted', text: 'Lampiran' }), o.files.map(f => h('div', null, h('a', { href: f.url, target: '_blank', rel: 'noopener', text: f.name })))) : null,
      o.resultUrl ? h('a', { class: 'btn btn-primary', href: o.resultUrl, target: '_blank', rel: 'noopener', text: 'Unduh hasil' }) : null,
      actions),
    detailForm,
    h('p', { class: 'small muted', style: { marginTop: '16px' } }, 'Butuh bantuan? ', h('a', { href: 'https://wa.me/' + PJ_CONFIG.WHATSAPP + '?text=' + encodeURIComponent('Halo, saya ingin bertanya tentang order ' + o.orderId), target: '_blank', rel: 'noopener', text: 'WhatsApp admin' }), '.'));
}

function info(k, v) { return h('div', null, h('div', { class: 'small muted', text: k }), h('b', { text: v })); }
