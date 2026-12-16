/** admin/settings.js: Pengaturan aplikasi, status konfigurasi, webhook Mayar, log webhook, jejak audit. */
import { api, fmt } from '/assets/pj/pj.js';
import { h, fill, toast, busyButton, field, chip, loading } from '../ui.js';

export async function render() {
  const d = await api('adminSettings', {});
  const inputs = {};
  const form = h('form', { class: 'panel stack' }, h('h3', { text: 'Pengaturan aplikasi' }),
    Object.entries(d.settings).map(([k, v]) => { inputs[k] = h('input', { class: 'input', value: v.value || '' }); return field(v.note, inputs[k]); }),
    h('div', null, h('button', { class: 'btn btn-primary', text: 'Simpan' })));
  form.addEventListener('submit', e => { e.preventDefault(); busyButton(form.querySelector('button'), async () => {
    await api('adminSettings', { save: Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value])) }); toast('Pengaturan disimpan.', 'ok');
  })(); });

  const cfg = h('div', { class: 'panel stack' }, h('h3', { text: 'Status konfigurasi server (Script Properties)' }),
    h('p', { class: 'small muted', text: 'Nilai rahasia tidak pernah ditampilkan. Ubah lewat Apps Script, menu Project Settings, bagian Script Properties.' }),
    h('div', { class: 'list' }, Object.entries(d.config).map(([k, ok]) => h('div', { class: 'list-item' }, h('span', { class: 'grow code', text: k }), chip(ok ? 'terisi' : 'kosong', ok ? 'ok' : 'warn')))),
    h('p', { class: 'small', text: 'Mode pembayaran: ' + d.paymentEnv }));

  const reg = h('button', { class: 'btn btn-primary btn-sm', text: 'Daftarkan & uji webhook' });
  reg.addEventListener('click', busyButton(reg, async () => { const r = await api('adminTestWebhook', { register: true }); toast('Webhook terdaftar di Mayar & uji dikirim: ' + r.result, 'ok'); }));
  const hook = h('div', { class: 'panel stack' }, h('h3', { text: 'Webhook Mayar (satu untuk semua produk)' }),
    h('p', { class: 'small' }, 'URL: ', h('span', { class: 'code', text: d.webhookUrl })),
    h('p', { class: 'small muted', text: 'Tombol di bawah mendaftarkan URL ini ke akun Mayar Anda lewat API, lalu meminta Mayar mengirim webhook uji. Cek hasilnya di log di bawah.' }), h('div', null, reg));

  const logBox = h('div', { class: 'panel stack' }, h('h3', { text: 'Log webhook terbaru' }), loading('Memuat log webhook'));
  api('adminWebhookLog', {}).then(r => fill(logBox, h('h3', { text: 'Log webhook terbaru' }), r.items.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
    h('thead', null, h('tr', null, ['Waktu', 'Event', 'Hasil', 'Ref'].map(x => h('th', { text: x })))),
    h('tbody', null, r.items.map(x => h('tr', { title: x.raw }, h('td', { text: fmt.dateTime(x.at) }), h('td', { class: 'code', text: x.event }), h('td', null, chip(x.result, /fulfilled|membership:active|already/.test(x.result) ? 'ok' : /error|unmapped|no_/.test(x.result) ? 'warn' : '')), h('td', { class: 'xsmall code', text: x.trxId || x.mayarRef }))))))
    : h('p', { class: 'muted small', text: 'Belum ada webhook masuk.' }))).catch(e => fill(logBox, h('p', { class: 'muted', text: e.message })));

  const auditBox = h('details', { class: 'panel' }, h('summary', { style: { cursor: 'pointer', fontWeight: 700 }, text: 'Jejak audit admin' }));
  auditBox.addEventListener('toggle', () => { if (!auditBox.open || auditBox.dataset.loaded) return; auditBox.dataset.loaded = '1';
    api('adminAudit', {}).then(r => auditBox.appendChild(h('div', { class: 'list', style: { marginTop: '10px' } }, r.items.map(x => h('div', { class: 'list-item' },
      h('div', { class: 'grow' }, h('div', { class: 'title', text: x.action + ' · ' + x.target }), h('div', { class: 'sub', text: x.email + ' · ' + fmt.dateTime(x.at) + ' · ' + String(x.detail).slice(0, 160) }))))))).catch(e => toast(e.message, 'error'));
  });

  return h('div', null,
    h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: 'Sistem' }), h('h1', { text: 'Pengaturan & log' }))),
    h('div', { class: 'cols-2' }, h('div', { class: 'stack' }, form, hook), cfg), h('div', { class: 'stack', style: { marginTop: '16px' } }, logBox, auditBox));
}
