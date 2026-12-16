/** access.js: Langganan & akses saya, riwayat transaksi, periksa membership, klaim pembelian. */
import { api, fmt } from '/assets/pj/pj.js';
import { h, fill, toast, empty, busyButton, chip, field } from '../ui.js';
import { refreshSession } from '../state.js';

const STATUS = { paid: ['Lunas', 'ok'], pending: ['Menunggu', 'warn'], expired: ['Kedaluwarsa', ''], failed: ['Gagal', 'bad'], review: ['Diperiksa admin', 'warn'] };

export async function render() {
  const wrap = h('div');
  const draw = data => {
    const accessList = data.access.length ? h('div', { class: 'list' }, data.access.map(a => h('div', { class: 'list-item' },
      h('div', { class: 'grow' }, h('div', { class: 'title', text: a.label }),
        h('div', { class: 'sub', text: a.lifetime ? 'Akses selamanya' : a.active ? (a.inGrace ? 'Periode berakhir ' + fmt.date(a.periodEnd) + ' · masa tenggang sampai ' + fmt.date(a.accessUntil) : 'Aktif sampai ' + fmt.date(a.periodEnd)) : 'Berakhir ' + fmt.date(a.accessUntil) })),
      a.active ? (a.inGrace ? chip('Masa tenggang', 'warn') : chip(a.lifetime ? 'Selamanya' : a.daysLeft + ' hari lagi', 'ok')) : chip('Tidak aktif'),
      !a.lifetime ? h('a', { class: 'btn btn-secondary btn-sm', href: '#/toko', text: 'Perpanjang' }) : null))) : empty('Belum ada langganan', 'Pilih produk atau bundel di toko.', h('a', { class: 'btn btn-primary', href: '#/toko', text: 'Buka toko' }));

    const subs = data.subscriptions.length ? h('div', { class: 'list' }, data.subscriptions.map(s => h('div', { class: 'list-item' },
      h('div', { class: 'grow' }, h('div', { class: 'title', text: s.name }), h('div', { class: 'sub', text: 'Membership Mayar · periode s.d. ' + fmt.date(s.periodEnd) })),
      chip(s.status === 'active' ? 'Berjalan' : s.status === 'grace' ? 'Masa tenggang' : 'Berakhir', s.status === 'active' ? 'ok' : s.status === 'grace' ? 'warn' : '')))) : null;

    const trx = data.transactions.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
      h('thead', null, h('tr', null, ['Tanggal', 'Produk', 'Nominal', 'Status', ''].map(x => h('th', { text: x })))),
      h('tbody', null, data.transactions.map(t => h('tr', null, h('td', { text: fmt.date(t.createdAt) }), h('td', { text: t.planName }), h('td', { class: 'num', text: fmt.rp(t.amount) }),
        h('td', null, chip(...(STATUS[t.status] || [t.status]))),
        h('td', null, t.status === 'pending' && t.paymentUrl ? h('a', { class: 'btn btn-ghost btn-sm', href: '#/status/' + t.trxId, text: 'Bayar / cek' }) : null)))))) : h('p', { class: 'muted small', text: 'Belum ada transaksi.' });

    const syncBtn = h('button', { class: 'btn btn-secondary btn-sm', text: 'Periksa status langganan' });
    syncBtn.addEventListener('click', busyButton(syncBtn, async () => { draw(await api('syncMyMembership', {})); refreshSession().catch(() => {}); toast('Status langganan diperbarui.', 'ok'); }));

    const idIn = h('input', { class: 'input', placeholder: 'ID transaksi dari email bukti bayar Mayar' });
    const emIn = h('input', { class: 'input', type: 'email', placeholder: 'email yang dipakai saat membayar' });
    const claimBtn = h('button', { class: 'btn btn-primary', text: 'Klaim' });
    const claim = h('form', { class: 'panel stack' }, h('h3', { text: 'Bayar dengan email lain?' }),
      h('p', { class: 'small muted', text: 'Bila Anda membayar lewat link Mayar memakai email yang berbeda dari email akun ini, klaim pembelian di sini. Pembayaran berikutnya dengan email itu juga otomatis masuk ke akun ini.' }),
      h('div', { class: 'form-grid' }, field('ID transaksi Mayar', idIn), field('Email pembayar', emIn)), h('div', null, claimBtn));
    claim.addEventListener('submit', e => { e.preventDefault(); busyButton(claimBtn, async () => { draw(await api('claimPurchase', { mayarTrxId: idIn.value, payerEmail: emIn.value })); refreshSession().catch(() => {}); toast('Pembelian berhasil diklaim.', 'ok'); })(); });

    fill(wrap, 
      h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: 'Akun' }), h('h1', { text: 'Langganan & akses saya' }),
        h('p', { text: 'Akses tetap terbuka ' + data.graceDays + ' hari setelah periode berakhir (masa tenggang).' })), syncBtn),
      h('div', { class: 'stack-lg' }, h('section', { class: 'stack' }, accessList),
        subs ? h('section', { class: 'stack' }, h('h2', { class: 'section-title', text: 'Membership Mayar' }), subs) : null,
        h('section', { class: 'stack' }, h('h2', { class: 'section-title', text: 'Riwayat transaksi' }), trx), claim));
  };
  draw(await api('getMyAccess', {}));
  return wrap;
}
