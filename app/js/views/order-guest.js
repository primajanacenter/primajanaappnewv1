/**
 * order-guest.js: formulir order jasa TANPA LOGIN (dikirim admin lewat WhatsApp) dan cek status order.
 *   #/pesan-jasa                 formulir umum
 *   #/pesan-jasa?layanan=KON-PPT layanan sudah terpilih (tautan dari admin)
 *   #/cek-order?id=ORD-…         cek status dengan ID order + nomor WhatsApp
 */
import { api, session, fmt, PJ_CONFIG } from '/assets/pj/pj.js';
import { h, fill, toast, busyButton, field, chip, readFile } from '../ui.js';

const KIND = { baru: 'primary', dikerjakan: 'primary', revisi: 'accent', selesai: 'ok', dibatalkan: '' };
const PAY_KIND = { 'Lunas': 'ok', 'DP': 'warn', 'Belum bayar': 'danger' };
const wrapStyle = { maxWidth: '640px', margin: '0 auto' };

export async function render(name, params, query) {
  return name === 'cek-order' ? checkStatus(query) : orderForm(query);
}

/* ---------------- Formulir ---------------- */

async function orderForm(query) {
  const data = await api('getServices', {});
  const u = session.user() || {};
  const all = data.groups.flatMap(g => g.services);
  const pre = all.find(s => s.code === query.layanan);

  const name = h('input', { class: 'input', autocomplete: 'name', required: true, value: u.name || '', placeholder: 'Nama lengkap' });
  const wa = h('input', { class: 'input', type: 'tel', inputmode: 'tel', autocomplete: 'tel', required: true, value: u.phone || '', placeholder: '081234567890' });
  const svc = h('select', { class: 'input', required: true },
    h('option', { value: '', text: 'Pilih layanan…' }),
    data.groups.map(g => h('optgroup', { label: g.name }, g.services.map(s => h('option', { value: s.code, text: s.name, selected: pre && s.code === pre.code })))),
    h('option', { value: 'LAINNYA', text: 'Lainnya (tulis sendiri)', selected: !pre && Boolean(query.jenis) }));
  const other = h('input', { class: 'input', maxlength: '100', value: query.jenis || '', placeholder: 'Contoh: Desain sertifikat webinar' });
  const otherField = field('Jenis layanan', other);
  const details = h('textarea', { class: 'input', required: true, rows: '5', placeholder: 'Jelaskan kebutuhan Anda: topik, jumlah halaman/slide, gaya, referensi, dan hal yang sudah disepakati di WhatsApp.' });
  const deadline = h('input', { class: 'input', type: 'date', required: true, min: new Date(Date.now() + 864e5).toISOString().slice(0, 10) });
  // Diformat 150.000 saat diketik; angka murninya dikirim ke server.
  const pricePaid = h('input', { class: 'input num', type: 'text', inputmode: 'numeric', required: true, autocomplete: 'off', maxlength: '13', placeholder: 'Contoh: 150.000' });
  const priceDigits = () => pricePaid.value.replace(/\D/g, '');
  pricePaid.addEventListener('input', () => { const d = priceDigits(); pricePaid.value = d ? Number(d).toLocaleString('id-ID') : ''; });
  const files = h('input', { class: 'input', type: 'file', multiple: true, accept: '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.txt,.csv,.zip' });
  // Jebakan bot: disembunyikan dari pengguna dan pembaca layar.
  const hp = h('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off' });
  const hpWrap = h('div', { 'aria-hidden': 'true', style: { position: 'absolute', left: '-9999px', width: '1px', height: '1px', overflow: 'hidden' } }, hp);
  const btn = h('button', { class: 'btn btn-accent btn-lg btn-block', type: 'submit', text: 'Kirim pesanan' });

  const syncOther = () => { otherField.hidden = svc.value !== 'LAINNYA'; other.required = svc.value === 'LAINNYA'; };
  svc.addEventListener('change', syncOther);
  syncOther();

  const form = h('form', { class: 'product stack', style: { padding: 'var(--sp-6)', position: 'relative' }, novalidate: true },
    h('div', { class: 'eyebrow', text: 'Formulir pemesanan' }),
    h('h1', { style: { fontSize: 'var(--fs-2xl)' }, text: pre ? pre.name : 'Pesan layanan Primajana' }),
    h('p', { class: 'small muted', text: 'Isi setelah berdiskusi dengan admin di WhatsApp. Tidak perlu membuat akun. Pembayaran mengikuti kesepakatan dengan admin.' }),
    h('div', { class: 'form-grid' }, field('Nama', name), field('Nomor WhatsApp', wa, 'Dipakai admin untuk menghubungi Anda dan untuk cek status.')),
    field('Layanan', svc), otherField,
    field('Detail kebutuhan', details),
    h('div', { class: 'form-grid' }, field('Deadline', deadline), field('Harga yang dibayarkan (Rp)', pricePaid, 'Total yang sudah Anda bayarkan. Isi 0 bila belum membayar.')),
    field('Lampiran (opsional, maks. 3 file, masing-masing 10 MB)', files),
    hpWrap,
    btn,
    h('p', { class: 'small muted', style: { textAlign: 'center' } }, 'Sudah pernah memesan? ', h('a', { href: '#/cek-order', text: 'Cek status order' })));

  const page = h('div', { style: wrapStyle }, form);
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    busyButton(btn, async () => {
      const fl = await Promise.all([...files.files].slice(0, 3).map(x => readFile(x)));
      const r = await api('guestCreateOrder', {
        name: name.value, whatsapp: wa.value, serviceCode: svc.value, serviceName: other.value,
        details: details.value, deadline: deadline.value, pricePaid: priceDigits(), files: fl, hp: hp.value
      }, { timeout: 90000 });
      try { localStorage.setItem('pj.lastOrder', JSON.stringify({ id: r.orderId, wa: wa.value })); } catch (err) { /* abaikan */ }
      fill(page, done(r, name.value, Number(priceDigits())));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    })();
  });
  return page;
}

function done(r, nama, pricePaid) {
  const adminWa = r.adminWhatsapp || PJ_CONFIG.WHATSAPP;
  const msg = 'Halo Admin Primajana, saya ' + nama + ' sudah mengisi formulir pesanan.\nID order: ' + r.orderId + '\nLayanan: ' + r.serviceName + '\nDeadline: ' + fmt.date(r.deadline) + '\nHarga yang dibayarkan: ' + fmt.rp(pricePaid);
  const copy = h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Salin ID', onclick: async () => {
    try { await navigator.clipboard.writeText(r.orderId); toast('ID order disalin.', 'ok'); } catch (e) { toast('Salin manual: ' + r.orderId); }
  } });
  return h('div', { class: 'product stack', style: { padding: 'var(--sp-6)', textAlign: 'center' } },
    h('div', { class: 'eyebrow', text: 'Pesanan terkirim' }),
    h('h1', { style: { fontSize: 'var(--fs-2xl)' }, text: 'Terima kasih, pesanan sudah kami terima' }),
    h('p', { class: 'muted', text: 'Simpan ID order ini untuk mengecek progres pengerjaan.' }),
    h('div', { class: 'row', style: { justifyContent: 'center', alignItems: 'center' } }, h('b', { class: 'code', style: { fontSize: 'var(--fs-xl)' }, text: r.orderId }), copy),
    h('a', { class: 'btn btn-accent btn-lg btn-block', href: 'https://wa.me/' + adminWa + '?text=' + encodeURIComponent(msg), target: '_blank', rel: 'noopener', text: 'Konfirmasi ke admin via WhatsApp' }),
    h('a', { class: 'btn btn-secondary btn-block', href: '#/cek-order?id=' + encodeURIComponent(r.orderId), text: 'Cek status order' }),
    h('a', { class: 'btn btn-ghost btn-block', href: '#/pesan-jasa', text: 'Buat pesanan lain' }));
}

/* ---------------- Cek status ---------------- */

function checkStatus(query) {
  let last = {};
  try { last = JSON.parse(localStorage.getItem('pj.lastOrder') || '{}'); } catch (e) { last = {}; }
  const id = h('input', { class: 'input', required: true, value: query.id || last.id || '', placeholder: 'ORD-261216-AB12', autocapitalize: 'characters', autocomplete: 'off' });
  const wa = h('input', { class: 'input', type: 'tel', inputmode: 'tel', required: true, value: (query.id && query.id !== last.id) ? '' : (last.wa || ''), placeholder: '081234567890', autocomplete: 'tel' });
  const btn = h('button', { class: 'btn btn-primary btn-block', type: 'submit', text: 'Cek status' });
  const result = h('div', { 'aria-live': 'polite' });
  const form = h('form', { class: 'product stack', style: { padding: 'var(--sp-6)' }, novalidate: true },
    h('div', { class: 'eyebrow', text: 'Order jasa' }), h('h1', { style: { fontSize: 'var(--fs-2xl)' }, text: 'Cek status order' }),
    h('p', { class: 'small muted', text: 'Masukkan ID order dan nomor WhatsApp yang Anda pakai saat memesan.' }),
    field('ID order', id), field('Nomor WhatsApp', wa), btn);
  const run = busyButton(btn, async () => {
    const r = await api('checkOrderStatus', { orderId: id.value.trim(), whatsapp: wa.value });
    fill(result, statusCard(r.order, r.steps));
    result.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  form.addEventListener('submit', e => { e.preventDefault(); if (form.reportValidity()) run(); });
  if (id.value && wa.value) setTimeout(run, 0);
  return h('div', { style: wrapStyle }, form, result,
    h('p', { class: 'small muted', style: { textAlign: 'center', marginTop: '16px' } }, 'Butuh bantuan? ',
      h('a', { href: 'https://wa.me/' + PJ_CONFIG.WHATSAPP, target: '_blank', rel: 'noopener', text: 'Chat admin via WhatsApp' }), '.'));
}

function statusCard(o, steps) {
  const idx = steps.findIndex(s => s.key === o.status);
  const late = o.deadline && o.status !== 'selesai' ? Math.round((Date.parse(o.deadline + 'T23:59:59+08:00') - Date.now()) / 864e5) : null;
  const dl = fmt.date(o.deadline) + (late === null ? '' : late < 0 ? ' (lewat deadline)' : late === 0 ? ' (hari ini)' : ' (' + late + ' hari lagi)');
  return h('div', { class: 'panel stack', style: { marginTop: '16px' } },
    h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } },
      h('div', null, h('div', { class: 'small muted code', text: o.orderId }), h('h2', { style: { margin: '2px 0 0', fontSize: 'var(--fs-xl)' }, text: o.serviceName })),
      chip(o.statusLabel, KIND[o.status])),
    h('p', { class: 'small muted', style: { margin: 0 } }, 'Dipesan ' + fmt.dateTime(o.createdAt), h('br'), 'Deadline ' + dl),
    o.status === 'dibatalkan' ? h('p', { class: 'small', text: 'Order ini dibatalkan. Hubungi admin bila ada pertanyaan.' }) :
      h('ol', { class: 'list', style: { listStyle: 'none', padding: 0, margin: 0 } }, steps.map((s, i) => {
        const doneStep = idx >= 0 && (i < idx || (i === idx && o.status === 'selesai'));
        const cur = i === idx && o.status !== 'selesai';
        return h('li', { class: 'list-item', style: { opacity: doneStep || cur ? 1 : 0.55 } },
          h('span', { class: 'chip' + (doneStep ? ' chip-ok' : cur ? ' chip-primary' : ''), text: doneStep ? '✓' : String(i + 1) }),
          h('div', { class: 'grow' }, h('b', { text: s.label }), cur ? h('small', { class: 'muted', style: { marginLeft: '6px' }, text: '(tahap saat ini)' }) : null));
      })),
    h('div', { class: 'stack', style: { borderTop: '1px solid var(--line, #e5e7eb)', paddingTop: '12px' } },
      h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('b', { text: 'Pembayaran' }), chip(o.payState, PAY_KIND[o.payState] || '')),
      payRow('Biaya disepakati', o.price ? fmt.rp(o.price) : 'Menunggu admin'),
      payRow('Sudah dibayar', fmt.rp(o.paid)),
      payRow('Sisa pembayaran', fmt.rp(o.remaining), true)),
    o.resultUrl ? h('a', { class: 'btn btn-primary', href: o.resultUrl, target: '_blank', rel: 'noopener', text: 'Unduh hasil' }) : null);
}

function payRow(k, v, bold) {
  return h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('span', { class: 'muted', text: k }), h(bold ? 'b' : 'span', { class: 'num', text: v }));
}
