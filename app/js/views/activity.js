/** activity.js: tab Aktivitas: pesanan & pengajuan, info yang saya bagikan, penelitian, dan info tersimpan. */
import { api, fmt } from '/assets/pj/pj.js';
import { h, icon, fill, toast, busyButton } from '../ui.js';
import { appbar, chips, emptyIll, waUrl } from '../portal-ui.js';
import { oppCard, deleteDraft } from './opps.js';

const REQ_TAG = { baru: 'warn', dihubungi: '', diproses: 'violet', selesai: 'ok', dibatalkan: 'bad' };
const ORDER_TAG = { menunggu_harga: 'warn', menunggu_pembayaran: 'warn', perlu_detail: 'warn', baru: '', dikerjakan: 'violet', revisi: 'violet', selesai: 'ok', dibatalkan: 'bad' };
const OPP_TAG = { draft: '', pending: 'warn', approved: 'ok', rejected: 'bad', archived: '' };
const RS_TAG = { menunggu_pembayaran: 'warn', pending: 'warn', approved: 'ok', rejected: 'bad', closed: '' };
const FEAT_ICON = { konsultan: 'message', pendampingan: 'users', review: 'clipboard', event: 'calendar', produk: 'bag', pelatihan: 'chart', kolaborasi: 'users', sewa: 'external', kids: 'sparkle', sekolah: 'building', pengembangan: 'grid', komunitas: 'heart', relawan: 'heart', mentor: 'cap' };

export async function render(name, params, query) {
  const d = await api('myActivity', {});
  let tab = query.tab || 'pesanan';
  const box = h('div', { class: 'pa-list' });
  const draw = () => {
    if (tab === 'pesanan') {
      const rows = d.requests.map(r => ({ at: r.createdAt, el: h('div', { class: 'pa-li' }, h('span', { class: 'ico' }, icon(FEAT_ICON[r.feature] || 'receipt', 20)),
        h('div', { class: 'grow' }, h('b', { text: r.itemName }), h('small', { text: r.featureLabel + ' · ' + r.id + ' · ' + fmt.date(r.createdAt) })),
        h('div', { class: 'end' }, h('span', { class: 'pa-tag ' + (REQ_TAG[r.status] || ''), text: r.statusLabel }),
          h('a', { class: 'small', style: { fontWeight: 700, color: 'var(--pg)' }, href: waUrl('Halo Admin Primajana, saya ingin menanyakan pengajuan ' + r.id + ' (' + r.itemName + ').'), target: '_blank', rel: 'noopener', text: 'Tanya admin' }))) }))
        .concat(d.orders.map(o => ({ at: o.createdAt, el: h('a', { class: 'pa-li', href: '#/order/' + o.orderId }, h('span', { class: 'ico' }, icon('receipt', 20)),
          h('div', { class: 'grow' }, h('b', { text: o.serviceName }), h('small', { text: 'Order jasa · ' + o.orderId + ' · ' + fmt.date(o.createdAt) })),
          h('div', { class: 'end' }, h('span', { class: 'pa-tag ' + (ORDER_TAG[o.status] || ''), text: o.statusLabel }), o.price ? h('small', { text: fmt.rp(o.price) }) : null)) })))
        .sort((a, b) => (b.at || '') < (a.at || '') ? -1 : 1);
      fill(box, rows.length ? rows.map(r => r.el) : [emptyIll('folder', 'Belum ada pesanan', 'Pesanan layanan dan pengajuanmu akan muncul di sini.', h('a', { class: 'pa-btn', href: '#/konsultan', text: 'Lihat Layanan' }))]);
    } else if (tab === 'info') {
      fill(box, d.opportunities.length ? d.opportunities.map(o => h('div', { class: 'pa-li' }, h('span', { class: 'ico' }, icon('upload', 20)),
        h('div', { class: 'grow' }, h('b', { text: o.title }), h('small', { text: o.typeLabel + ' · ' + fmt.date(o.createdAt) + (o.status === 'rejected' && o.rejectReason ? ' · Alasan: ' + o.rejectReason : '') })),
        h('div', { class: 'end' }, h('span', { class: 'pa-tag ' + (OPP_TAG[o.status] || ''), text: o.statusLabel }),
          h('div', { class: 'row', style: { gap: '10px' } },
            o.status === 'approved' || o.status === 'pending' ? h('a', { class: 'small', style: { fontWeight: 700 }, href: '#/peluang/' + o.id, text: 'Lihat' }) : h('a', { class: 'small', style: { fontWeight: 700 }, href: '#/peluang/unggah?id=' + o.id, text: 'Ubah' }),
            ['draft', 'rejected'].includes(o.status) ? h('button', { class: 'link-btn small', style: { color: 'var(--bad)' }, text: 'Hapus', onclick: () => deleteDraft(o.id, () => { d.opportunities = d.opportunities.filter(x => x.id !== o.id); draw(); }) }) : null))))
        : [emptyIll('poster', 'Belum ada info yang kamu bagikan', 'Bagikan info lomba, beasiswa, atau magang untuk Sahabat Primajana.', h('a', { class: 'pa-btn', href: '#/peluang/unggah', text: 'Upload Info' }))]);
    } else if (tab === 'riset') {
      const mine = d.research.map(p => {
        const pay = h('button', { class: 'pa-btn pa-btn-sm pa-btn-o', type: 'button', text: 'Bayar' });
        pay.addEventListener('click', busyButton(pay, async () => { const r = await api('payResearch', { id: p.id }); location.href = r.payment.paymentUrl; }));
        return h('div', { class: 'pa-li' }, h('span', { class: 'ico' }, icon('clipboardCheck', 20)),
          h('div', { class: 'grow' }, h('b', { text: p.title }), h('small', { text: p.kindLabel + ' · dibutuhkan ' + p.needed + ' · ' + p.joined + ' sudah ikut' + (p.rejectReason && p.status === 'rejected' ? ' · Alasan: ' + p.rejectReason : '') })),
          h('div', { class: 'end' }, h('span', { class: 'pa-tag ' + (RS_TAG[p.status] || ''), text: p.statusLabel }),
            p.status === 'menunggu_pembayaran' ? pay : p.status === 'rejected' ? h('a', { class: 'small', style: { fontWeight: 700 }, href: '#/riset/pasang?id=' + p.id, text: 'Perbaiki' }) : null));
      });
      const joined = d.joined.map(p => h('div', { class: 'pa-li' }, h('span', { class: 'ico', style: { background: 'var(--pg-soft)', color: 'var(--pg)' } }, icon('check', 20)),
        h('div', { class: 'grow' }, h('b', { text: p.title }), h('small', { text: 'Kamu ikut sebagai ' + p.kindLabel.toLowerCase() + (p.endsAt ? ' · berakhir ' + fmt.date(p.endsAt) : '') }))));
      fill(box, mine.length || joined.length ? [mine.length ? h('h3', { class: 'pa-card-title', text: 'Kebutuhan penelitian saya' }) : null, ...mine, joined.length ? h('h3', { class: 'pa-card-title', style: { marginTop: '8px' }, text: 'Penelitian yang saya ikuti' }) : null, ...joined]
        : [emptyIll('enumerator', 'Belum ada aktivitas penelitian', 'Pasang kebutuhan responden atau ikut membantu penelitian Sahabat Primajana.', h('a', { class: 'pa-btn', href: '#/riset', text: 'Lihat Penelitian' }))]);
    } else {
      fill(box, d.saved.length ? [h('div', { class: 'pa-opps' }, d.saved.map(oppCard))] : [emptyIll('calendar', 'Belum ada info tersimpan', 'Ketuk ikon simpan pada info peluang agar mudah ditemukan lagi.', h('a', { class: 'pa-btn', href: '#/peluang', text: 'Cari Info' }))]);
    }
  };
  draw();
  return h('div', { class: 'pa-page narrow' },
    appbar('Aktivitas'),
    chips([['pesanan', 'Pesanan'], ['info', 'Info Saya'], ['riset', 'Penelitian'], ['simpan', 'Tersimpan']], tab, v => { tab = v; history.replaceState(null, '', '#/aktivitas?tab=' + v); draw(); }),
    box);
}
