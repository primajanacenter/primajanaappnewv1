/** portal-ui.js: komponen bersama tampilan baru (bilah atas halaman, hero, kartu layanan, langkah, WhatsApp, kosong). */
import { api, session, fmt, PJ_CONFIG, goLogin } from '/assets/pj/pj.js';
import { h, icon, toast, modal, field, busyButton } from './ui.js';
import { state } from './state.js';
import { illus, featIcon } from './illus.js';

export { illus, featIcon };

/** Nomor WhatsApp admin (pengaturan server bila ada, selain itu PJ_CONFIG.WHATSAPP). */
export function waNumber() { return String(state.session?.supportWhatsapp || PJ_CONFIG.WHATSAPP || '6285935201571').replace(/[^\d]/g, '') || '6285935201571'; }
export function waUrl(text) { return 'https://wa.me/' + waNumber() + (text ? '?text=' + encodeURIComponent(text) : ''); }

/** Pesan WhatsApp otomatis terisi. */
export function waText(item, featureLabel, extra) {
  const u = session.user();
  const lines = ['Halo Admin Primajana, saya ingin ' + (item ? 'memesan layanan ' + featureLabel + ':' : 'bertanya tentang ' + featureLabel + '.')];
  if (item) {
    lines.push('• Layanan: ' + item.name);
    if (item.price) lines.push('• Harga: ' + (item.priceLabel && /mulai/i.test(item.priceLabel) ? 'mulai ' : '') + fmt.rp(item.price) + (item.priceUnit ? '/' + item.priceUnit : ''));
  }
  if (extra) Object.entries(extra).forEach(([k, v]) => { if (v) lines.push('• ' + k + ': ' + v); });
  if (u?.name) lines.push('', 'Nama: ' + u.name + (u.email ? ' (' + u.email + ')' : ''));
  lines.push('', 'Mohon info selanjutnya. Terima kasih.');
  return lines.join('\n');
}

/**
 * Buka WhatsApp admin dengan pesan terisi, lalu catat permintaan bila pengguna sudah masuk (tidak menghambat).
 * Dipanggil langsung dari klik agar tidak diblokir browser.
 */
export function orderViaWa(feature, featureLabel, item, extra) {
  const text = item?.waText || waText(item, featureLabel, extra);
  window.open(waUrl(text), '_blank', 'noopener');
  if (session.get()) api('portalRequest', { feature, itemId: item?.id || '', itemName: item?.name || featureLabel, details: extra || {} }, { quiet: true }).catch(() => {});
}

/** Pastikan sudah masuk sebelum mengirim formulir. */
export function requireLogin(next) {
  if (session.get()) return true;
  toast('Masuk dulu untuk melanjutkan.');
  goLogin(next || location.hash);
  return false;
}

/** Bilah atas halaman: tombol kembali, judul, aksi kanan. */
export function appbar(title, { back = '#/', action = null, tone = '' } = {}) {
  const goBack = e => { if (window.pjNavDepth > 0) { e.preventDefault(); history.back(); } };
  return h('header', { class: 'pa-bar' + (tone ? ' pa-bar-' + tone : '') },
    h('a', { class: 'pa-back', href: back, 'aria-label': 'Kembali', onclick: back === '#/' ? null : goBack }, icon('left', 20)),
    h('h1', { class: 'pa-title', text: title }),
    h('div', { class: 'pa-bar-act' }, action));
}
export function barBtn(ico, label, opts = {}) {
  return h(opts.href ? 'a' : 'button', Object.assign({ class: 'pa-iconbtn' + (opts.tone ? ' ' + opts.tone : ''), 'aria-label': label, title: label, type: opts.href ? null : 'button' }, opts), icon(ico, 20));
}

/** Kartu hero navy: label pil, judul, teks, ikon kanan (opsional). */
export function hero({ eyebrow, title, text, ico, tone = 'navy', chips, ill, cls = '' }) {
  return h('section', { class: 'pa-hero pa-hero-' + tone + (ill ? ' has-ill' : '') + (cls ? ' ' + cls : '') },
    h('div', { class: 'pa-hero-body' },
      eyebrow ? h('span', { class: 'pa-eyebrow', text: eyebrow }) : null,
      h('h2', { text: title }), text ? h('p', { text }) : null,
      chips ? h('div', { class: 'pa-hero-chips' }, chips.map(c => h('span', null, icon('check', 14), c))) : null),
    ill ? h('div', { class: 'pa-hero-ill', html: illus(ill) }) : ico ? h('div', { class: 'pa-hero-ico', html: typeof ico === 'string' && ico.startsWith('<') ? ico : '' }, typeof ico === 'string' && ico.startsWith('<') ? null : icon(ico || 'sparkle', 30)) : null);
}

export function section(title, link, linkText = 'Lihat Semua', extra) {
  return h('div', { class: 'pa-sec-head' }, h('h2', { text: title }), extra || null, link ? h('a', { href: link, text: linkText }) : null);
}

/** Pencarian bergaya pil. */
export function searchBox(placeholder, { value = '', oninput, onsubmit } = {}) {
  const input = h('input', { type: 'search', class: 'pa-search-input', placeholder, value, 'aria-label': placeholder });
  if (oninput) input.addEventListener('input', () => oninput(input.value));
  const f = h('form', { class: 'pa-search', role: 'search', onsubmit: e => { e.preventDefault(); onsubmit && onsubmit(input.value); } }, icon('search', 20), input);
  f.input = input;
  return f;
}

/** Deretan pil pilihan. items: [[value,label]] */
export function chips(items, cur, onPick, cls = '') {
  const wrap = h('div', { class: 'pa-chips ' + cls, role: 'tablist' });
  const draw = v => [...wrap.children].forEach(b => b.setAttribute('aria-selected', String(b.dataset.v === v)));
  items.forEach(([v, label, ico]) => wrap.appendChild(h('button', { type: 'button', role: 'tab', dataset: { v }, onclick: () => { draw(v); onPick(v); } }, ico ? h('span', { class: 'pa-chip-ico', html: ico }) : null, label)));
  draw(cur);
  wrap.set = draw;
  return wrap;
}

/** Tab bergaris bawah. */
export function utabs(items, cur, onPick) {
  const wrap = h('div', { class: 'pa-utabs', role: 'tablist' });
  const draw = v => [...wrap.children].forEach(b => b.setAttribute('aria-selected', String(b.dataset.v === v)));
  items.forEach(([v, label]) => wrap.appendChild(h('button', { type: 'button', role: 'tab', dataset: { v }, text: label, onclick: () => { draw(v); onPick(v); } })));
  draw(cur);
  return wrap;
}

/** Langkah bernomor. vertical = daftar, selain itu deret horizontal. */
export function steps(list, { vertical = true, title, accentLast = true } = {}) {
  return h('div', { class: 'pa-card pa-steps-card' }, title ? h('h3', { class: 'pa-card-title', text: title }) : null,
    h('ol', { class: vertical ? 'pa-steps' : 'pa-steps-h' }, list.map((s, i) => {
      const [t, d] = Array.isArray(s) ? s : [s, ''];
      return h('li', { class: accentLast && i === list.length - 1 ? 'last' : '' }, h('span', { class: 'pa-step-n', text: String(i + 1) }), h('div', null, h('b', { text: t }), d ? h('p', { text: d }) : null));
    })));
}

export function priceText(it) {
  if (!it.price) return it.priceLabel && !/harga/i.test(it.priceLabel) ? it.priceLabel : 'Hubungi admin';
  return fmt.rp(it.price).replace('Rp', 'Rp');
}

/** Gambar item: foto dari admin bila ada, selain itu ilustrasi. */
export function itemArt(it, cls = '') {
  const box = h('div', { class: 'pa-art tone-' + (it.tone || 'blue') + (cls ? ' ' + cls : '') });
  if (it.imageUrl) box.appendChild(h('img', { src: it.imageUrl, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }));
  else box.innerHTML = illus(it.illus || 'bulb');
  return box;
}

/** Kartu layanan berharga (Konsultan, Review). */
export function serviceCard(it, onOrder, { compact = false } = {}) {
  return h('article', { class: 'pa-svc' + (compact ? ' compact' : '') },
    itemArt(it),
    h('div', { class: 'pa-svc-body' },
      h('h3', { text: it.name }),
      h('div', { class: 'pa-svc-price' }, h('small', { text: it.priceLabel || 'Harga' }), h('b', null, priceText(it), it.priceUnit ? h('span', { text: '/' + it.priceUnit }) : null)),
      h('button', { class: 'pa-btn pa-btn-block' + (compact ? ' pa-btn-sm' : ''), type: 'button', text: it.cta || 'Pesan', onclick: () => onOrder(it) })));
}

/** Kartu ajakan menghubungi admin (bawah halaman). */
export function helpCard(title, text, btn, onClick, tone = 'peach') {
  return h('div', { class: 'pa-help tone-' + tone }, h('div', null, h('b', { text: title }), h('p', { text })), h('button', { class: 'pa-btn pa-btn-o', type: 'button', text: btn, onclick: onClick }));
}

/** Keadaan kosong bergambar. */
export function emptyIll(ill, title, text, btn) {
  return h('div', { class: 'pa-card pa-empty' }, h('div', { class: 'pa-empty-ill', html: illus(ill) }), h('h3', { text: title }), text ? h('p', { text }) : null, btn || null);
}

/** Tombol pengingat (Ingatkan Saya / Kabari Saya). */
export function remindButton(feature, reminded, label) {
  const b = h('button', { class: 'pa-btn' + (feature === 'pelatihan' ? ' pa-btn-o' : ''), type: 'button' });
  const draw = on => { b.replaceChildren(icon(on ? 'check' : 'bell', 18), h('span', { text: on ? 'Pengingat aktif' : label })); b.classList.toggle('on', on); };
  draw(reminded);
  b.addEventListener('click', busyButton(b, async () => {
    if (!requireLogin()) return;
    const r = await api('remindMe', { feature });
    draw(r.reminded);
    toast(r.reminded ? 'Kami kabari lewat notifikasi saat ada yang baru.' : 'Pengingat dimatikan.', r.reminded ? 'ok' : 'info');
    if (r.reminded && 'Notification' in window && Notification.permission === 'default') import('./push.js').then(m => m.enablePush(false)).catch(() => {});
  }));
  return b;
}

/** Formulir pengajuan dalam modal → simpan ke dashboard lalu buka WhatsApp. fields: [{key,label,type,options,required,placeholder,value}] */
export function requestModal({ feature, featureLabel, item, title, fields, submitText = 'Kirim Pengajuan', note }) {
  if (!requireLogin()) return;
  const u = session.user() || {};
  const inputs = {};
  const body = h('form', { class: 'pa-form stack' });
  if (item) body.appendChild(h('div', { class: 'pa-picked' }, h('small', { text: 'Dipilih' }), h('b', { text: item.name }), item.price ? h('span', { text: fmt.rp(item.price) + (item.priceUnit ? '/' + item.priceUnit : '') }) : null));
  fields.concat([{ key: 'WhatsApp', type: 'tel', required: true, value: u.phone || '', placeholder: '08xxxxxxxxxx' }]).forEach(f => {
    let el;
    if (f.type === 'select') el = h('select', { class: 'input' }, f.options.map(o => h('option', { value: o, text: o, selected: o === f.value })));
    else if (f.type === 'textarea') el = h('textarea', { class: 'input', placeholder: f.placeholder || '', rows: 3 });
    else el = h('input', { class: 'input', type: f.type || 'text', placeholder: f.placeholder || '', value: f.value || '', min: f.min || null });
    if (f.required) el.required = true;
    inputs[f.key] = el;
    body.appendChild(field(f.label || f.key, el));
  });
  if (note) body.appendChild(h('p', { class: 'small muted', text: note }));
  const btn = h('button', { class: 'pa-btn pa-btn-block', text: submitText });
  body.appendChild(btn);
  const m = modal(title || ('Ajukan ' + featureLabel), body);
  body.addEventListener('submit', e => {
    e.preventDefault();
    const details = {};
    Object.entries(inputs).forEach(([k, el]) => { if (k !== 'WhatsApp') details[k] = el.value; });
    busyButton(btn, async () => { await submitRequest({ feature, featureLabel, item, details, whatsapp: inputs.WhatsApp.value, into: body, onClose: () => m.close() }); })();
  });
}

/** Simpan pengajuan ke dashboard, lalu tampilkan tombol lanjut ke WhatsApp admin (di modal baru atau di wadah `into`). */
export async function submitRequest({ feature, featureLabel, item, details, whatsapp, into, onClose }) {
  const r = await api('portalRequest', { feature, itemId: item?.id || '', itemName: item?.name || featureLabel, details, whatsapp, form: true });
  const text = waText(item, featureLabel, Object.assign({ 'No. pengajuan': r.request.id }, details));
  let m = null;
  const close = () => { if (m) m.close(); if (onClose) onClose(); };
  const done = h('div', { class: 'pa-done' }, h('span', { class: 'pa-done-ico' }, icon('checkCircle', 34)),
    h('h3', { text: 'Pengajuan tersimpan' }), h('p', { text: 'Nomor pengajuan ' + r.request.id + '. Lanjutkan ke WhatsApp admin agar segera diproses. Statusnya bisa dipantau di tab Aktivitas.' }),
    h('a', { class: 'pa-btn pa-btn-block pa-btn-wa', href: waUrl(text), target: '_blank', rel: 'noopener', onclick: () => setTimeout(close, 300) }, icon('message', 18), 'Lanjut ke WhatsApp'),
    h('a', { class: 'pa-btn pa-btn-ghost pa-btn-block', href: '#/aktivitas', onclick: close, text: 'Lihat Aktivitas' }));
  if (into) into.replaceChildren(done); else m = modal('Pengajuan terkirim', done);
  return r.request;
}

/** Grid ringkas info (label kecil + nilai tebal). */
export function infoGrid(pairs) {
  return h('div', { class: 'pa-infogrid' }, pairs.filter(Boolean).map(([k, v]) => h('div', null, h('small', { text: k }), h('b', { text: v || '-' }))));
}

export function shareLink(url, title) {
  if (navigator.share) { navigator.share({ title, url }).catch(() => {}); return; }
  navigator.clipboard?.writeText(url).then(() => toast('Tautan disalin.', 'ok')).catch(() => toast(url));
}

export const TONES = ['blue', 'peach', 'violet', 'teal', 'pink', 'green', 'yellow', 'navy'];
