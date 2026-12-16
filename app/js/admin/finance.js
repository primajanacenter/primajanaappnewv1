/** admin/finance.js: Laporan keuangan, buku besar & pengeluaran, daftar transaksi semua modul. */
import { api, fmt } from '/assets/pj/pj.js';
import { h, pending, fill, toast, modal, busyButton, field, readFile, barChart, rankBars, chip, promptBox, empty, skeleton } from '../ui.js';
import { can } from '../state.js';

const PRESETS = [['today', 'Hari ini'], ['7d', '7 hari'], ['30d', '30 hari'], ['month', 'Bulan ini'], ['year', 'Tahun ini'], ['all', 'Semua']];
const TYPE_LABEL = { income: 'Pemasukan', expense: 'Pengeluaran', payout: 'Pencairan', refund: 'Refund' };

function periodBar(state, onChange) {
  const from = h('input', { class: 'input', type: 'date', value: state.from || '' });
  const to = h('input', { class: 'input', type: 'date', value: state.to || '' });
  return h('div', { class: 'toolbar' },
    h('div', { class: 'filters', style: { margin: 0 } }, PRESETS.map(([k, l]) => h('button', { 'aria-pressed': String(!state.from && state.preset === k), text: l, onclick: () => { state.preset = k; state.from = state.to = ''; onChange(); } }))),
    from, to, h('button', { class: 'btn btn-secondary btn-sm', text: 'Terapkan', onclick: () => { if (from.value && to.value) { state.from = from.value; state.to = to.value; onChange(); } } }));
}

async function downloadCsv(what, st) {
  const r = await api('adminExportCsv', Object.assign({ what }, st));
  const a = h('a', { href: URL.createObjectURL(new Blob(['﻿' + r.csv], { type: 'text/csv;charset=utf-8' })), download: r.filename });
  document.body.appendChild(a); a.click(); a.remove();
}

export async function render(cur) {
  if (cur === 'buku-besar') return ledgerView();
  if (cur === 'transaksi') return trxView();
  return reportView();
}

/* ---------------- Laporan ---------------- */
async function reportView() {
  const st = { preset: 'month' };
  const wrap = h('div');
  const draw = async () => {
    pending(wrap, 'dashboard');
    const d = await api('adminFinance', st);
    const t = d.totals, s = d.subscriptions, L = d.liabilities;
    const bar = periodBar(st, draw);
    bar.appendChild(h('button', { class: 'btn btn-ghost btn-sm', text: 'Ekspor CSV', onclick: () => downloadCsv('ledger', st).catch(e => toast(e.message, 'error')) }));
    fill(wrap, 
      h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: 'Keuangan' }), h('h1', { text: 'Laporan keuangan' }),
        h('p', { text: fmt.date(d.range.from) + ' sampai ' + fmt.date(d.range.to) + ' · semua modul & kanal pembayaran' }))),
      bar,
      d.review.length ? h('div', { class: 'callout callout-warn', style: { marginBottom: '16px' } }, h('strong', { text: d.review.length + ' pembayaran Mayar perlu dipetakan' }),
        'Produk Mayar ini belum punya kode di katalog. Pilih produknya agar akses pembeli aktif otomatis.', reviewTable(d.review, draw)) : null,
      h('div', { class: 'kpis', style: { marginBottom: '16px' } },
        kpi('Pemasukan', fmt.rp(t.income), t.transactions + ' transaksi · rata-rata ' + fmt.rp(t.aov)), kpi('Pengeluaran', fmt.rp(t.expense)),
        kpi('Pencairan (mentor & afiliasi)', fmt.rp(t.payout)), kpi('Laba bersih', fmt.rp(t.net), t.refund ? 'refund ' + fmt.rp(t.refund) : '', t.net < 0),
        kpi('MRR membership', fmt.rp(s.mrr), s.activeMembers + ' member aktif'), kpi('Pelanggan aktif', String(s.activeSubscribers), (s.churnPct == null ? '' : 'churn ' + s.churnPct + '% · ') + s.inGrace + ' masa tenggang')),
      h('div', { class: 'cols-2', style: { marginBottom: '16px' } },
        h('div', { class: 'panel' }, h('h3', { text: 'Pemasukan per ' + (d.range.groupBy === 'month' ? 'bulan' : 'hari') }), d.series.length ? barChart(d.series.map(x => ({ label: x.period, short: x.period.slice(d.range.groupBy === 'month' ? 2 : 8), value: x.income })), { format: fmt.rp, label: 'Pemasukan' }) : empty('Belum ada data', '')),
        h('div', { class: 'panel' }, h('h3', { text: 'Pengeluaran + pencairan per ' + (d.range.groupBy === 'month' ? 'bulan' : 'hari') }), d.series.length ? barChart(d.series.map(x => ({ label: x.period, short: x.period.slice(d.range.groupBy === 'month' ? 2 : 8), value: x.expense + x.payout + x.refund })), { format: fmt.rp, label: 'Pengeluaran' }) : empty('Belum ada data', ''))),
      h('div', { class: 'cols-2', style: { marginBottom: '16px' } },
        h('div', { class: 'panel' }, h('h3', { text: 'Pemasukan per modul' }), d.incomeByModule.length ? rankBars(d.incomeByModule.map(x => ({ label: x.label, value: x.amount })), fmt.rp) : h('p', { class: 'muted small', text: '-' })),
        h('div', { class: 'panel' }, h('h3', { text: 'Pengeluaran per kategori' }), d.expenseByCategory.concat(d.payoutByCategory).length ? rankBars(d.expenseByCategory.concat(d.payoutByCategory).map(x => ({ label: x.label, value: x.amount })), fmt.rp) : h('p', { class: 'muted small', text: '-' }))),
      h('div', { class: 'panel', style: { marginBottom: '16px' } }, h('h3', { text: 'Penjualan per produk' }), h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, h('th', { text: 'Produk' }), h('th', { text: 'Modul' }), h('th', { class: 'num', text: 'Terjual' }), h('th', { class: 'num', text: 'Nilai' }))),
        h('tbody', null, d.byProduct.map(p => h('tr', null, h('td', { text: p.name }), h('td', { text: p.module }), h('td', { class: 'num', text: p.count }), h('td', { class: 'num', text: fmt.rp(p.amount) }))))))),
      h('div', { class: 'cols-2' },
        h('div', { class: 'panel' }, h('h3', { text: 'Kewajiban yang belum dibayar' }), h('div', { class: 'list' },
          li('Saldo honor mentor', fmt.rp(L.mentorBalance)), li('Penarikan mentor menunggu transfer', fmt.rp(L.mentorWithdrawRequested), '/mentoring/#/a/withdrawals'),
          li('Komisi afiliasi siap dicairkan', fmt.rp(L.affiliateAvailable)), li('Pengajuan pencairan afiliasi', fmt.rp(L.affiliateRequested), '/siapcpns/pages/admin.html'))),
        h('div', { class: 'panel' }, h('h3', { text: 'Kanal pembayaran' }), rankBars(d.byChannel.map(c => ({ label: { in_app: 'Tagihan dari aplikasi', link: 'Link produk Mayar', membership: 'Membership Mayar', legacy: 'Data lama' }[c.key] || c.key, value: c.amount })), fmt.rp))));
  };
  draw().catch(e => fill(wrap, h('div', { class: 'callout callout-warn', text: e.message })));
  return wrap;
}

function kpi(l, v, s, alert) { return h('div', { class: 'kpi' + (alert ? ' alert' : '') }, h('small', { text: l }), h('b', { text: v }), s ? h('span', { text: s }) : null); }
function li(l, v, href) { return h(href ? 'a' : 'div', { class: 'list-item', href }, h('div', { class: 'grow', text: l }), h('b', { class: 'num', text: v })); }

function reviewTable(list, reload) {
  return h('div', { class: 'table-wrap', style: { marginTop: '10px' } }, h('table', { class: 'table' },
    h('thead', null, h('tr', null, ['Tanggal', 'Email', 'Produk Mayar', 'Nominal', ''].map(x => h('th', { text: x })))),
    h('tbody', null, list.map(t => h('tr', null, h('td', { text: fmt.date(t.createdAt) }), h('td', { text: t.email }), h('td', null, t.product || '-', h('div', { class: 'xsmall muted code', text: t.mayarProductId })),
      h('td', { class: 'num', text: fmt.rp(t.amount) }),
      h('td', null, can('finance.edit') ? h('button', { class: 'btn btn-secondary btn-sm', text: 'Petakan', onclick: async () => {
        const code = await promptBox('Petakan ke produk', 'Kode produk di katalog (mis. TKA-BIOLOGI, BND-ASN)');
        if (!code) return;
        try { await api('adminResolveReview', { trxId: t.trxId, productCode: code.trim().toUpperCase() }); toast('Diproses. Akses pembeli aktif.', 'ok'); reload(); } catch (e) { toast(e.message, 'error'); }
      } }) : null))))));
}

/* ---------------- Buku besar ---------------- */
async function ledgerView() {
  const st = { preset: 'month', type: '', q: '' };
  const wrap = h('div');
  const draw = async () => {
    pending(wrap, 'table');
    const d = await api('adminLedger', st);
    const sum = t => d.entries.filter(e => e.type === t && !e.void).reduce((s, e) => s + e.amount, 0);
    const bar = periodBar(st, draw);
    const typeSel = h('select', { class: 'input', onchange: e => { st.type = e.target.value; draw(); } }, h('option', { value: '', text: 'Semua jenis' }), Object.keys(TYPE_LABEL).map(k => h('option', { value: k, text: TYPE_LABEL[k], selected: st.type === k })));
    const q = h('input', { class: 'input', type: 'search', placeholder: 'Cari catatan/email…', value: st.q, onchange: e => { st.q = e.target.value; draw(); } });
    bar.append(typeSel, q);
    fill(wrap, 
      h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: 'Keuangan' }), h('h1', { text: 'Buku besar & pengeluaran' }),
        h('p', { text: 'Pemasukan tercatat otomatis dari Mayar. Catat pengeluaran operasional di sini agar laba bersih akurat.' })),
        h('div', { class: 'row' }, can('finance.edit') ? h('button', { class: 'btn btn-primary', text: 'Catat pengeluaran', onclick: () => entryForm(d.categories, draw) }) : null,
          h('button', { class: 'btn btn-secondary', text: 'Ekspor CSV', onclick: () => downloadCsv('ledger', st).catch(e => toast(e.message, 'error')) }))),
      bar,
      h('div', { class: 'kpis', style: { marginBottom: '12px' } }, kpi('Pemasukan', fmt.rp(sum('income'))), kpi('Pengeluaran', fmt.rp(sum('expense'))), kpi('Pencairan', fmt.rp(sum('payout'))), kpi('Entri', String(d.total))),
      h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, ['Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Nominal', ''].map((x, i) => h('th', { class: i === 4 ? 'num' : '', text: x })))),
        h('tbody', null, d.entries.map(e => h('tr', { style: e.void ? { opacity: .5, textDecoration: 'line-through' } : null },
          h('td', { text: fmt.date(e.date) }), h('td', null, chip(TYPE_LABEL[e.type] || e.type, e.type === 'income' ? 'ok' : e.type === 'expense' ? 'warn' : 'primary')),
          h('td', { text: e.category }), h('td', null, h('div', { text: e.note || '-' }), h('div', { class: 'xsmall muted', text: [e.counterparty, e.method, e.by].filter(Boolean).join(' · ') }),
            e.attachment ? h('a', { href: e.attachment, target: '_blank', rel: 'noopener', class: 'xsmall', text: 'bukti' }) : null),
          h('td', { class: 'num', text: (e.type === 'income' ? '' : '-') + fmt.rp(e.amount) }),
          h('td', null, !e.void && can('finance.edit') && e.type !== 'income' ? h('button', { class: 'btn btn-ghost btn-sm', text: 'Batalkan', onclick: async () => {
            const reason = await promptBox('Batalkan entri', 'Alasan pembatalan');
            if (!reason) return;
            try { await api('adminVoidEntry', { id: e.id, reason }); toast('Entri dibatalkan.'); draw(); } catch (err) { toast(err.message, 'error'); }
          } }) : null)))))));
  };
  draw().catch(e => fill(wrap, h('div', { class: 'callout callout-warn', text: e.message })));
  return wrap;
}

function entryForm(categories, done) {
  const type = h('select', { class: 'input' }, h('option', { value: 'expense', text: 'Pengeluaran' }), h('option', { value: 'refund', text: 'Refund ke pelanggan' }), h('option', { value: 'income', text: 'Pemasukan lain (di luar Mayar)' }));
  const date = h('input', { class: 'input', type: 'date', value: new Date().toISOString().slice(0, 10) });
  const cat = h('select', { class: 'input' }, categories.map(c => h('option', { text: c })));
  const mod = h('select', { class: 'input' }, ['umum', 'cpns', 'tka', 'lpdp', 'stats', 'q', 'mentoring', 'jasa', 'press'].map(m => h('option', { value: m, text: m })));
  const amount = h('input', { class: 'input', type: 'number', min: '1', required: true });
  const note = h('input', { class: 'input', placeholder: 'mis. Iklan Instagram kampanye CPNS' });
  const party = h('input', { class: 'input', placeholder: 'Penerima / pihak' });
  const method = h('input', { class: 'input', placeholder: 'mis. transfer BCA, Mayar' });
  const file = h('input', { class: 'input', type: 'file', accept: 'image/*,.pdf' });
  const btn = h('button', { class: 'btn btn-primary', text: 'Simpan' });
  const f = h('form', { class: 'stack' }, h('div', { class: 'form-grid' }, field('Jenis', type), field('Tanggal', date), field('Kategori', cat), field('Modul', mod), field('Nominal (Rp)', amount), field('Metode', method)),
    field('Keterangan', note), field('Pihak', party), field('Bukti (opsional)', file), h('div', null, btn));
  const m = modal('Catat transaksi manual', f);
  f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, async () => {
    const att = file.files[0] ? await readFile(file.files[0], 8) : null;
    await api('adminSaveEntry', { type: type.value, date: date.value, category: cat.value, module: mod.value, amount: amount.value, note: note.value, counterparty: party.value, method: method.value, attachment: att }, { timeout: 60000 });
    toast('Tersimpan.', 'ok'); m.close(); done();
  })(); });
}

/* ---------------- Transaksi ---------------- */
async function trxView() {
  const st = { preset: '30d', status: '', module: '', q: '' };
  const wrap = h('div');
  const draw = async () => {
    pending(wrap, 'table');
    const d = await api('adminTransactionsAll', st);
    const bar = periodBar(st, draw);
    bar.append(
      h('select', { class: 'input', onchange: e => { st.status = e.target.value; draw(); } }, [['', 'Semua status'], ['paid', 'Lunas'], ['pending', 'Menunggu'], ['expired', 'Kedaluwarsa'], ['review', 'Perlu dicek']].map(([v, l]) => h('option', { value: v, text: l, selected: st.status === v }))),
      h('select', { class: 'input', onchange: e => { st.module = e.target.value; draw(); } }, [['', 'Semua modul'], ['cpns', 'Siap CPNS'], ['tka', 'TKA'], ['lpdp', 'LPDP'], ['stats', 'Stats'], ['q', 'Q'], ['mentoring', 'Mentoring'], ['jasa', 'Jasa'], ['press', 'Press'], ['bundle', 'Bundel']].map(([v, l]) => h('option', { value: v, text: l, selected: st.module === v }))),
      h('input', { class: 'input', type: 'search', placeholder: 'Email / ID…', value: st.q, onchange: e => { st.q = e.target.value; draw(); } }),
      h('button', { class: 'btn btn-ghost btn-sm', text: 'Ekspor CSV', onclick: () => downloadCsv('transactions', st).catch(e => toast(e.message, 'error')) }));
    fill(wrap, 
      h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: 'Keuangan' }), h('h1', { text: 'Transaksi' }), h('p', { text: d.total + ' transaksi pada periode ini' }))),
      bar,
      h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, ['Waktu', 'Pembeli', 'Produk', 'Kanal', 'Status', 'Nominal'].map((x, i) => h('th', { class: i === 5 ? 'num' : '', text: x })))),
        h('tbody', null, d.transactions.map(t => h('tr', null, h('td', { text: fmt.dateTime(t.createdAt) }), h('td', { text: t.email }),
          h('td', null, h('div', { text: t.planName }), h('div', { class: 'xsmall muted code', text: t.trxId + (t.mayarTrxId ? ' · ' + t.mayarTrxId : '') })),
          h('td', { text: t.channel }), h('td', null, chip(t.status, t.status === 'paid' ? 'ok' : t.status === 'pending' || t.status === 'review' ? 'warn' : '')),
          h('td', { class: 'num', text: fmt.rp(t.amount) })))))));
  };
  draw().catch(e => fill(wrap, h('div', { class: 'callout callout-warn', text: e.message })));
  return wrap;
}
