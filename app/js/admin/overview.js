/** admin/overview.js: Ringkasan lintas modul. */
import { api, fmt } from '/assets/pj/pj.js';
import { h, barChart, rankBars, chip } from '../ui.js';

function kpi(label, value, sub, alert, href) {
  const el = h(href ? 'a' : 'div', { class: 'kpi' + (alert ? ' alert' : ''), href, style: href ? { textDecoration: 'none', color: 'inherit' } : null },
    h('small', { text: label }), h('b', { text: value }), sub ? h('span', { text: sub }) : null);
  return el;
}

export async function render() {
  const d = await api('adminHub', {});
  const m = d.money, u = d.users;
  const parts = [h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: 'Dashboard' }), h('h1', { text: 'Ringkasan bisnis' }),
    h('p', { text: 'Diperbarui ' + fmt.dateTime(d.generatedAt) + (d.lastWebhook ? ' · webhook terakhir ' + fmt.ago(d.lastWebhook.at) : ' · belum ada webhook masuk') })))];
  const k = [];
  if (m) k.push(kpi('Pemasukan hari ini', fmt.rp(m.incomeToday)), kpi('Pemasukan bulan ini', fmt.rp(m.incomeMonth), 'keluar ' + fmt.rp(m.outMonth), false, '#/admin/keuangan'), kpi('MRR membership', fmt.rp(m.mrr)));
  k.push(kpi('Pelanggan aktif', u.subscribers.toLocaleString('id-ID'), u.inGrace + ' dalam masa tenggang'), kpi('Pengguna', u.total.toLocaleString('id-ID'), '+' + u.today + ' hari ini · +' + u.d7 + ' 7 hari'),
    kpi('Order jasa berjalan', String(d.orders.inProgress), d.orders.needQuote ? d.orders.needQuote + ' menunggu harga' : 'semua sudah berharga', d.orders.needQuote > 0, '#/admin/order'));
  if (m && m.reviewTrx) k.push(kpi('Transaksi perlu dicek', String(m.reviewTrx), 'produk Mayar belum dipetakan', true, '#/admin/keuangan'));
  if (d.mentoring.pendingMentors || d.mentoring.pendingWithdrawals) k.push(kpi('Mentoring', d.mentoring.pendingMentors + ' mentor baru', d.mentoring.pendingWithdrawals + ' penarikan honor menunggu', true, '/mentoring/#/a/home'));
  parts.push(h('div', { class: 'kpis', style: { marginBottom: 'var(--sp-5)' } }, k));
  const row = [];
  if (m) row.push(h('div', { class: 'panel' }, h('h3', { text: 'Pemasukan 14 hari terakhir' }),
    barChart(d.series.map(s => ({ label: fmt.date(s.day), short: s.day.slice(8), value: s.income })), { format: fmt.rp, label: 'Pemasukan harian' })));
  row.push(h('div', { class: 'panel' }, h('h3', { text: 'Pengguna baru 14 hari terakhir' }),
    barChart(d.series.map(s => ({ label: fmt.date(s.day), short: s.day.slice(8), value: s.users })), { format: v => v + ' pengguna', label: 'Pengguna baru harian' })));
  parts.push(h('div', { class: 'cols-2', style: { marginBottom: 'var(--sp-5)' } }, row));
  const row2 = [];
  if (m && m.byModuleMonth.length) row2.push(h('div', { class: 'panel' }, h('h3', { text: 'Pemasukan bulan ini per modul' }), rankBars(m.byModuleMonth.map(x => ({ label: x.label, value: x.amount })), fmt.rp)));
  if (u.byScope.length) row2.push(h('div', { class: 'panel' }, h('h3', { text: 'Pelanggan aktif per layanan' }), rankBars(u.byScope.map(x => ({ label: x.label, value: x.count })), v => v)));
  if (row2.length) parts.push(h('div', { class: 'cols-2', style: { marginBottom: 'var(--sp-5)' } }, row2));
  const row3 = [];
  if (d.recentTrx) row3.push(h('div', { class: 'panel' }, h('h3', { text: 'Transaksi terbaru' }), d.recentTrx.length ? h('div', { class: 'list' }, d.recentTrx.map(t => h('div', { class: 'list-item' },
    h('div', { class: 'grow' }, h('div', { class: 'title', text: t.name }), h('div', { class: 'sub', text: t.email + ' · ' + fmt.ago(t.at) + ' · ' + t.channel })), h('b', { class: 'num', text: fmt.rp(t.amount) })))) : h('p', { class: 'muted small', text: 'Belum ada.' })));
  row3.push(h('div', { class: 'panel' }, h('h3', { text: 'Tugas saya' }), d.myCards.length ? h('div', { class: 'list' }, d.myCards.map(c => h('a', { class: 'list-item', href: '#/admin/proyek/' + c.boardId },
    h('div', { class: 'grow' }, h('div', { class: 'title', text: c.title }), h('div', { class: 'sub', text: c.column + (c.due ? ' · deadline ' + fmt.date(c.due) : '') })),
    c.priority !== 'normal' ? chip(c.priority, c.priority === 'rendah' ? '' : 'bad') : null))) : h('p', { class: 'muted small', text: 'Tidak ada tugas yang ditugaskan kepada Anda.' })));
  parts.push(h('div', { class: 'cols-2' }, row3));
  return h('div', null, parts);
}
