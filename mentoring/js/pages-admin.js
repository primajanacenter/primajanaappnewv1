/* Dashboard admin: ringkasan, verifikasi pembayaran, penarikan honor, mentor & performa, pesanan, keuangan, klien, pengaturan. */
(function () {
  'use strict';
  const A = window.App;
  const { esc, rp, avatar, TYPE, ic, $, $$ } = A;
  const AD = ['admin'];

  /* ---------- helper tabel + ekspor CSV ---------- */
  function table(cols, rows, opt) {
    opt = opt || {};
    if (!rows.length) return `<div class="empty"><div class="ico">${ic('inbox')}</div>${opt.empty || 'Belum ada data.'}</div>`;
    return `<div class="tablewrap"><table><thead><tr>${cols.map(c => `<th class="${c.num ? 'num' : ''}">${esc(c.label)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r => `<tr>${cols.map(c => `<td class="${c.num ? 'num' : ''}">${c.html ? c.html(r) : esc(c.get ? c.get(r) : r[c.key])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  function csv(name, cols, rows) {
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const body = [cols.map(c => q(c.label)).join(',')].concat(rows.map(r => cols.map(c => q(c.csv ? c.csv(r) : c.get ? c.get(r) : r[c.key])).join(','))).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + body], { type: 'text/csv;charset=utf-8' }));
    a.download = name + '-' + new Date().toISOString().slice(0, 10) + '.csv';
    a.click();
  }
  const kpi = (v, l, alert, href) => `<${href ? 'a href="' + href + '"' : 'div'} class="stat ${alert ? 'alert' : ''}" style="color:inherit"><div class="v">${v}</div><div class="l">${esc(l)}</div></${href ? 'a' : 'div'}>`;
  const ICON_NAMES = { trophy: 'Piala', graduation: 'Toga', coins: 'Koin', briefcase: 'Tas kerja', book: 'Buku', bulb: 'Lampu ide', target: 'Target', globe: 'Globe', users: 'Orang', chart: 'Grafik', tool: 'Perkakas', idcard: 'Kartu identitas' };
  const pct = v => v == null ? '-' : v + '%';
  const filterBar = (opts, cur) => `<div class="filters" id="fb" style="margin-bottom:12px">${opts.map(o => `<button data-v="${o[0]}" class="${cur === o[0] ? 'on' : ''}">${esc(o[1])}</button>`).join('')}</div>`;
  function bindFilter(view, cb) { const fb = $('#fb', view); if (fb) fb.onclick = e => { const b = e.target.closest('button'); if (!b) return; $$('#fb button', view).forEach(x => x.classList.toggle('on', x === b)); cb(b.dataset.v); }; }

  /* ---------- Ringkasan ---------- */
  A.route('#/a/overview', { roles: AD }, async ({ view }) => {
    A.setTitle('Dashboard Admin');
    const d = await A.api('adminOverview');
    const k = d.kpi, f = d.finance;
    const max = Math.max(1, ...d.daily.map(x => x.revenue));
    view.innerHTML = `
      ${k.pendingPayments || k.pendingWithdrawals || k.mentorsPending ? `<div class="stack" style="margin-bottom:14px">
        ${k.pendingPayments ? `<a class="note warn" href="#/a/payments">${ic('receipt')}<div><b>${k.pendingPayments} pembayaran</b> menunggu verifikasi</div><span class="act">Periksa</span></a>` : ''}
        ${k.pendingWithdrawals ? `<a class="note warn" href="#/a/withdrawals">${ic('wallet')}<div><b>${k.pendingWithdrawals} penarikan honor</b> perlu ditransfer</div><span class="act">Proses</span></a>` : ''}
        ${k.mentorsPending ? `<a class="note info" href="#/a/mentors">${ic('users')}<div><b>${k.mentorsPending} mentor baru</b> menunggu verifikasi</div><span class="act">Tinjau</span></a>` : ''}</div>` : ''}
      <h3>Operasional</h3>
      <div class="stats">
        ${kpi(k.ordersToday, 'Pesanan hari ini')}${kpi(k.completedToday, 'Sesi selesai hari ini')}${kpi(k.activeNow, 'Sesi berlangsung')}
        ${kpi(k.searchingNow, 'Sedang mencari mentor')}${kpi(k.upcoming, 'Sesi terjadwal')}${kpi(pct(k.matchRate), 'Pesanan dapat mentor', k.matchRate != null && k.matchRate < 80)}
        ${kpi(k.avgMatchSec == null ? '-' : k.avgMatchSec + ' detik', 'Rata-rata waktu dapat mentor')}${kpi(k.mentorsOnline + ' / ' + k.mentorsActive, 'Mentor online / aktif', false, '#/a/mentors')}
        ${kpi(k.avgRating == null ? '-' : k.avgRating + ' / 5', 'Rata-rata rating')}${kpi(k.clients, 'Klien terdaftar', false, '#/a/users')}
      </div>
      <h3 style="margin-top:22px">Keuangan</h3>
      <div class="stats">
        ${kpi(rp(f.cashIn), 'Kas masuk terverifikasi')}${kpi(rp(f.revenueRecognized), 'Pendapatan diakui dari sesi selesai')}
        ${kpi(rp(f.platformShare), 'Bagian Primajana')}${kpi(rp(f.mentorBalances), 'Honor mentor yang belum ditarik')}
        ${kpi(rp(f.unusedCreditsValue), 'Kredit klien belum dipakai')}${kpi(rp(f.paidOut), 'Honor sudah ditransfer', false, '#/a/finance')}
      </div>
      <div class="panel" style="margin-top:22px"><div class="row between"><h3 style="margin:0">Pendapatan 14 hari terakhir</h3><a class="small" href="#/a/finance">Detail keuangan</a></div>
        <div class="bars">${d.daily.map(x => `<div class="b" style="height:${Math.round(x.revenue / max * 100)}%" title="${x.day}: ${rp(x.revenue)}, ${x.completed} sesi">${x.completed ? `<span>${x.completed}</span>` : ''}</div>`).join('')}</div>
        <div class="bars-x">${d.daily.map(x => `<div>${x.day.slice(8)}</div>`).join('')}</div>
        <div class="small muted" style="margin-top:6px">Tinggi batang = pendapatan sesi selesai; angka = jumlah sesi.</div></div>`;
  });

  /* ---------- Verifikasi pembayaran ---------- */
  A.route('#/a/payments', { roles: AD }, async ({ view }) => {
    A.setTitle('Verifikasi Pembayaran');
    let status = 'PAID';
    const cols = [
      { label: 'Tanggal', get: p => A.fmtDT(p.createdAt) },
      { label: 'Klien', html: p => `<b>${esc(p.userName)}</b><div class="small muted">${esc(p.userEmail)}</div>`, csv: p => p.userName + ' <' + p.userEmail + '>' },
      { label: 'Paket', get: p => p.qty + '× ' + TYPE[p.type].label },
      { label: 'Jumlah', num: true, get: p => rp(p.amount), csv: p => p.amount },
      { label: 'Ref. Mayar', html: p => `<b>${esc(p.mayarRef)}</b><div class="small muted">${esc(p.payerEmail)}</div>${p.proofUrl ? `<a class="small" href="${esc(p.proofUrl)}" target="_blank" rel="noopener">Bukti ↗</a>` : ''}`, csv: p => p.mayarRef },
      { label: 'Status', html: p => A.chipStatus(p.status) + (p.note ? `<div class="small muted">${esc(p.note)}</div>` : '') + (p.status === 'PENDING' && p.creditGranted ? '<div class="small muted">kredit sudah aktif</div>' : ''), csv: p => p.status },

    ];
    let rows = [];
    const load = async () => {
      rows = await A.api('adminPayments', { status: status === 'ALL' ? '' : status });
      $('#tbl').innerHTML = table(cols, rows, { empty: status === 'PENDING' ? 'Tidak ada pembayaran yang menunggu verifikasi.' : 'Belum ada data.' });
    };
    view.innerHTML = `<div class="note info" style="margin-bottom:12px">${ic('info')}<div>Pembelian kredit diverifikasi otomatis lewat webhook Mayar. Laporan lengkap ada di Dashboard Primajana → Keuangan.</div></div>
      ${filterBar([['PAID', 'Lunas'], ['PENDING', 'Menunggu bayar'], ['EXPIRED', 'Kedaluwarsa'], ['ALL', 'Semua']], status)}
      <div class="row between" style="margin-bottom:8px"><span></span><button class="btn sm soft" id="exp">${ic('download', 'sm')} Unduh CSV</button></div><div id="tbl"><div class="spinner"></div></div>`;
    bindFilter(view, v => { status = v; load(); });
    $('#exp').onclick = () => csv('pembayaran', cols, rows);
    view.addEventListener('click', async e => {
      const ok = e.target.closest('[data-ok]'), no = e.target.closest('[data-no]');

    });
    load();
  });

  /* ---------- Penarikan honor ---------- */
  A.route('#/a/withdrawals', { roles: AD }, async ({ view }) => {
    A.setTitle('Penarikan Honor Mentor');
    let status = 'REQUESTED', rows = [];
    const cols = [
      { label: 'Diajukan', get: w => A.fmtDT(w.createdAt) },
      { label: 'Mentor', get: w => w.mentorName },
      { label: 'Jumlah', num: true, get: w => rp(w.amount), csv: w => w.amount },
      { label: 'PPh', num: true, get: w => rp(w.pph), csv: w => w.pph },
      { label: 'Ditransfer', num: true, html: w => `<b>${rp(w.net)}</b>`, csv: w => w.net },
      { label: 'Rekening', html: w => `<span class="small">${esc(w.bankInfo)}</span>`, csv: w => w.bankInfo },
      { label: 'Status', html: w => A.chipStatus(w.status) + (w.transferRef ? `<div class="small">Ref ${esc(w.transferRef)}</div>` : '') + (w.processedAt ? `<div class="small muted">${A.fmtDT(w.processedAt)}</div>` : ''), csv: w => w.status + ' ' + (w.transferRef || '') },
      { label: 'Aksi', html: w => w.status === 'REQUESTED' ? `<div class="row"><button class="btn sm green" data-pay="${w.id}">Sudah transfer</button><button class="btn sm outline" data-rej="${w.id}">Tolak</button></div>` : '', csv: () => '' },
    ];
    const load = async () => { rows = await A.api('adminWithdrawals', { status: status === 'ALL' ? '' : status }); $('#tbl').innerHTML = table(cols, rows, { empty: 'Tidak ada penarikan.' }); };
    view.innerHTML = `<div class="note info" style="margin-bottom:12px">${ic('info')}<div>Transfer kolom Ditransfer (setelah PPh) ke rekening mentor lewat internet banking, lalu klik "Sudah transfer" dan isi nomor referensinya.</div></div>
      ${filterBar([['REQUESTED', 'Perlu diproses'], ['PAID', 'Sudah ditransfer'], ['REJECTED', 'Ditolak'], ['ALL', 'Semua']], status)}
      <div class="row between" style="margin-bottom:8px"><span></span><button class="btn sm soft" id="exp">${ic('download', 'sm')} Unduh CSV</button></div><div id="tbl"><div class="spinner"></div></div>`;
    bindFilter(view, v => { status = v; load(); });
    $('#exp').onclick = () => csv('penarikan-honor', cols, rows);
    view.addEventListener('click', async e => {
      const p = e.target.closest('[data-pay]'), r = e.target.closest('[data-rej]');
      if (p) { const w = rows.find(x => x.id === p.dataset.pay);
        const v = await A.formModal('Konfirmasi transfer', [{ name: 'transferRef', label: 'Nomor referensi transfer', required: true }, { name: 'note', label: 'Catatan (opsional)' }], 'Simpan',
          `Transfer <b>${rp(w.net)}</b> ke ${esc(w.bankInfo)}.`);
        if (v) A.busy(p, async () => { await A.api('adminProcessWithdraw', { id: w.id, paid: true, transferRef: v.transferRef, note: v.note }); A.toast('Tercatat', 'ok'); load(); A.doSync(); }); }
      if (r) { const v = await A.formModal('Tolak penarikan', [{ name: 'note', label: 'Alasan', type: 'textarea', required: true }], 'Tolak', 'Saldo akan dikembalikan ke mentor.');
        if (v) A.busy(r, async () => { await A.api('adminProcessWithdraw', { id: r.dataset.rej, paid: false, note: v.note }); A.toast('Ditolak'); load(); A.doSync(); }); }
    });
    load();
  });

  /* ---------- Mentor & performa ---------- */
  A.route('#/a/mentors', { roles: AD }, async ({ view }) => {
    A.setTitle('Mentor & Performa');
    let filter = 'all', rows = [];
    const cols = [
      { label: 'Mentor', html: m => `<div class="row" style="min-width:200px">${avatar(m.photoUrl, m.name, 'sm', m.online)}<div><b>${esc(m.name)}</b> ${m.verified ? '<span class="verified">' + ic('verified', 'sm') + '</span>' : ''}<div class="small muted">${esc(m.email)}</div></div></div>`, csv: m => m.name },
      { label: 'Status', html: m => A.chipStatus(m.status), csv: m => m.status },
      { label: 'Rating', num: true, get: m => m.ratingCount ? m.ratingAvg.toFixed(1) + ' (' + m.ratingCount + ')' : '-' },
      { label: 'Sesi selesai', num: true, get: m => m.completed },
      { label: 'Ditawari', num: true, get: m => m.offered },
      { label: 'Diterima', num: true, get: m => pct(m.acceptanceRate) },
      { label: 'Terlewat', num: true, get: m => m.missed },
      { label: 'Ditolak', num: true, get: m => m.rejected },
      { label: 'Respons', num: true, get: m => m.avgResponseSec == null ? '-' : m.avgResponseSec + ' dtk' },
      { label: 'Pendapatan', num: true, get: m => rp(m.revenue), csv: m => m.revenue },
      { label: 'Saldo', num: true, get: m => rp(m.balance), csv: m => m.balance },
      { label: 'Terakhir aktif', get: m => m.lastSeen && new Date(m.lastSeen).getTime() > 0 ? A.ago(m.lastSeen) : '-' },
      { label: 'Catatan', html: m => `<span class="tag ${m.health === 'Baik' ? 'green' : 'amber'}">${esc(m.health)}</span>`, csv: m => m.health },
      { label: '', html: m => `<button class="btn sm soft" data-det="${m.id}">Kelola</button>`, csv: () => '' },
    ];
    const draw = () => {
      const arr = rows.filter(m => filter === 'all' || m.status === filter || (filter === 'online' && m.online));
      $('#tbl').innerHTML = table(cols, arr);
    };
    view.innerHTML = `${filterBar([['all', 'Semua'], ['pending', 'Menunggu verifikasi'], ['active', 'Aktif'], ['online', 'Online'], ['suspended', 'Ditangguhkan']], filter)}
      <div class="row between" style="margin-bottom:8px"><span class="small muted">Diterima: persentase permintaan yang diterima. Respons: rata-rata detik sampai menerima.</span><button class="btn sm soft" id="exp">${ic('download', 'sm')} Unduh CSV</button></div>
      <div id="tbl"><div class="spinner"></div></div>`;
    bindFilter(view, v => { filter = v; draw(); });
    $('#exp').onclick = () => csv('performa-mentor', cols, rows);
    view.addEventListener('click', e => {
      const b = e.target.closest('[data-det]'); if (!b) return;
      const m = rows.find(x => x.id === b.dataset.det);
      const f = (l, v) => v ? `<div style="margin-top:10px"><div class="small muted">${l}</div><div class="pre">${esc(v)}</div></div>` : '';
      A.modal(`<div class="row">${avatar(m.photoUrl, m.name, 'lg')}<div><h2 style="margin:0">${esc(m.name)}</h2><div class="muted">${esc(m.headline || '')}</div>${A.chipStatus(m.status)}</div></div>
        <div style="margin-top:12px"><div class="kv"><span>Email</span><span>${esc(m.email)}</span></div><div class="kv"><span>WhatsApp</span><span>${esc(m.phone || '–')}</span></div>
        <div class="kv"><span>Kota</span><span>${esc(m.city || '–')}</span></div><div class="kv"><span>Pengalaman</span><span>${m.yearsExp || 0} tahun</span></div></div>
        <div class="tags" style="margin-top:8px">${m.categories.map(c => `<span class="tag">${esc(A.catName(c))}</span>`).join('')}${m.services.map(s => `<span class="tag grey">${TYPE[s].label}</span>`).join('')}</div>
        ${f('Tentang', m.bio)}${f('Pendidikan', m.education)}${f('Pengalaman', m.experience)}${f('Prestasi', m.achievements)}
        <div style="margin-top:10px"><div class="small muted">Rekening</div>${esc(m.bankName ? m.bankName + ' ' + m.bankAccount + ' a.n. ' + m.bankHolder : 'Belum diisi')}${m.npwp ? ', NPWP ' + esc(m.npwp) : ''}</div>
        ${m.docUrl ? `<a class="btn sm soft" style="margin-top:10px" href="${esc(m.docUrl)}" target="_blank" rel="noopener">${ic('file', 'sm')} Lihat CV atau dokumen</a>` : '<div class="small muted" style="margin-top:10px">Belum mengunggah dokumen.</div>'}
        <a class="btn sm outline" style="margin-top:10px" href="#/mentor/${esc(m.id)}" data-close>Profil publik</a>
        <div class="row wrap" style="margin-top:18px">
          ${m.status !== 'active' ? `<button class="btn ok grow" data-st="active">${m.status === 'pending' ? 'Setujui mentor' : 'Aktifkan kembali'}</button>` : `<button class="btn danger grow" data-st="suspended">Tangguhkan</button>`}
          <button class="btn soft grow" data-ver="${m.verified ? '0' : '1'}">${m.verified ? 'Cabut lencana terverifikasi' : 'Beri lencana terverifikasi'}</button></div>`,
      (sheet, close) => {
        sheet.addEventListener('click', ev => {
          const st = ev.target.closest('[data-st]'), ver = ev.target.closest('[data-ver]');
          if (st) A.busy(st, async () => { await A.api('adminUpdateMentor', { id: m.id, status: st.dataset.st }); close(); A.toast('Status diperbarui', 'ok'); load(); A.doSync(); });
          if (ver) A.busy(ver, async () => { await A.api('adminUpdateMentor', { id: m.id, verified: ver.dataset.ver === '1' }); close(); load(); });
        });
      });
    });
    const load = async () => { rows = await A.api('adminMentors'); draw(); };
    load();
  });

  /* ---------- Pesanan ---------- */
  A.route('#/a/orders', { roles: AD }, async ({ view }) => {
    A.setTitle('Semua Pesanan');
    let status = '', rows = [];
    const cols = [
      { label: 'ID', html: o => `<span class="small">${esc(o.id)}</span>`, csv: o => o.id },
      { label: 'Dibuat', get: o => A.fmtDT(o.createdAt) },
      { label: 'Layanan', get: o => TYPE[o.type].label + ', ' + (o.mode === 'scheduled' ? 'terjadwal' : 'langsung') },
      { label: 'Klien', get: o => o.client ? o.client.name : '-' },
      { label: 'Mentor', get: o => o.mentor ? o.mentor.name : '-' },
      { label: 'Jadwal', get: o => o.startAt ? A.fmtDT(o.startAt) : (o.scheduledAt ? A.fmtDT(o.scheduledAt) : '-') },
      { label: 'Status', html: o => A.chipStatus(o.status) + (o.failReason ? `<div class="small muted">${esc(o.failReason)}</div>` : ''), csv: o => o.status },
      { label: 'Percobaan', num: true, get: o => o.attempts },
      { label: 'Harga', num: true, get: o => rp(o.price), csv: o => o.price },
      { label: 'Rating', get: o => o.rating ? o.rating + ' / 5' : '' },
      { label: '', html: o => ['FAILED', 'CANCELLED'].indexOf(o.status) < 0 ? `<button class="btn sm outline" data-ref="${o.id}">Refund</button>` : '', csv: () => '' },
    ];
    const load = async () => { rows = await A.api('adminOrders', { status }); $('#tbl').innerHTML = table(cols, rows); };
    view.innerHTML = `${filterBar([['', 'Semua'], ['SEARCHING', 'Mencari'], ['OFFERED', 'Ditawarkan'], ['ACCEPTED', 'Terjadwal'], ['ACTIVE', 'Berlangsung'], ['COMPLETED', 'Selesai'], ['FAILED', 'Gagal'], ['CANCELLED', 'Batal']], status)}
      <div class="row between" style="margin-bottom:8px"><span class="small muted">Isi chat bersifat privat dan tidak ditampilkan ke admin.</span><button class="btn sm soft" id="exp">${ic('download', 'sm')} Unduh CSV</button></div><div id="tbl"><div class="spinner"></div></div>`;
    bindFilter(view, v => { status = v; load(); });
    $('#exp').onclick = () => csv('pesanan', cols, rows);
    view.addEventListener('click', async e => {
      const b = e.target.closest('[data-ref]'); if (!b) return;
      const o = rows.find(x => x.id === b.dataset.ref);
      const v = await A.formModal('Kembalikan kredit klien', [
        { name: 'note', label: 'Alasan', type: 'textarea', required: true, placeholder: 'Contoh: mentor tidak hadir / kendala teknis' },
        { name: 'reverseEarning', label: 'Tarik kembali honor mentor (' + rp(o.mentorShare) + ')', type: 'checkbox', value: false }],
        'Kembalikan 1 kredit', o.status === 'COMPLETED' ? 'Sesi sudah selesai. Kredit dikembalikan ke klien.' : 'Pesanan akan dibatalkan dan 1 kredit dikembalikan.');
      if (v) A.busy(b, async () => { await A.api('adminRefundOrder', { id: o.id, note: v.note, reverseEarning: v.reverseEarning }); A.toast('Kredit dikembalikan', 'ok'); load(); });
    });
    load();
  });

  /* ---------- Keuangan ---------- */
  A.route('#/a/finance', { roles: AD }, async ({ view }) => {
    A.setTitle('Keuangan');
    const d = await A.api('adminFinance');
    const s = d.summary;
    const mCols = [
      { label: 'Bulan', key: 'month' }, { label: 'Kas masuk', num: true, get: r => rp(r.cashIn), csv: r => r.cashIn },
      { label: 'Sesi', num: true, get: r => r.sessions + ' (' + r.chat + ' chat, ' + r.video + ' video)', csv: r => r.sessions },
      { label: 'Pendapatan diakui', num: true, get: r => rp(r.revenue), csv: r => r.revenue }, { label: 'Bagian Primajana', num: true, get: r => rp(r.platformShare), csv: r => r.platformShare },
      { label: 'Honor mentor', num: true, get: r => rp(r.mentorShare), csv: r => r.mentorShare }, { label: 'Ditransfer ke mentor', num: true, get: r => rp(r.paidOut), csv: r => r.paidOut },
      { label: 'PPh dipotong', num: true, get: r => rp(r.pph), csv: r => r.pph }];
    const pCols = [
      { label: 'Mentor', key: 'name' }, { label: 'Sesi', num: true, key: 'sessions' }, { label: 'Pendapatan', num: true, get: r => rp(r.revenue), csv: r => r.revenue },
      { label: 'Honor mentor', num: true, get: r => rp(r.earned), csv: r => r.earned }, { label: 'Sudah ditransfer', num: true, get: r => rp(r.paidOut), csv: r => r.paidOut },
      { label: 'Saldo', num: true, html: r => `<b>${rp(r.balance)}</b>`, csv: r => r.balance }, { label: 'Rekening', html: r => `<span class="small">${esc(r.bank)}</span>`, csv: r => r.bank }];
    const tCols = [
      { label: 'Waktu', get: r => A.fmtDT(r.at) }, { label: 'Jenis', key: 'kind' }, { label: 'Referensi', html: r => `<span class="small">${esc(r.ref)}</span>`, csv: r => r.ref },
      { label: 'Pihak', get: r => r.who || '-' }, { label: 'Nominal', num: true, html: r => `<b style="color:${r.amount < 0 ? 'var(--danger)' : 'inherit'}">${rp(r.amount)}</b>`, csv: r => r.amount },
      { label: 'Keterangan', html: r => STATUS_TXT(r.status), csv: r => r.status }];
    function STATUS_TXT(st) { return A.STATUS[st] ? A.chipStatus(st) : `<span class="small">${esc(st)}</span>`; }
    view.innerHTML = `
      <div class="stats">
        ${kpi(rp(s.cashIn), 'Kas masuk terverifikasi')}${kpi(rp(s.pendingVerification), 'Menunggu verifikasi', s.pendingVerification > 0, '#/a/payments')}
        ${kpi(rp(s.revenueRecognized), 'Pendapatan diakui')}${kpi(rp(s.platformShare), 'Bagian Primajana (' + (100 - (A.S.pub.mentorSharePct || 70)) + '%)')}
        ${kpi(rp(s.mentorShare), 'Total honor mentor (' + (A.S.pub.mentorSharePct || 70) + '%)')}${kpi(rp(s.mentorBalances), 'Saldo mentor belum ditarik')}
        ${kpi(rp(s.withdrawRequested), 'Penarikan diajukan', s.withdrawRequested > 0, '#/a/withdrawals')}${kpi(rp(s.paidOut), 'Sudah ditransfer ke mentor')}
        ${kpi(rp(s.pphWithheld), 'PPh 21 dipotong (setor ke negara)')}${kpi(rp(s.unusedCreditsValue), 'Kredit klien belum dipakai (' + s.unusedCredits.chat + ' chat, ' + s.unusedCredits.video + ' video)')}
      </div>
      <div class="panel tint small" style="margin-top:12px;color:var(--ink-2)"><b>Cara membaca.</b> Kas masuk = uang dari klien yang sudah diverifikasi. Pendapatan diakui = nilai sesi yang sudah selesai.
        Selisihnya adalah kredit yang belum dipakai klien (masih kewajiban). Saldo mentor = honor yang belum ditarik. PPh yang dipotong wajib disetor & dilaporkan (konsultasikan dengan konsultan pajak).</div>
      <div class="sec"><h2>Laporan bulanan</h2><button class="btn sm soft" data-exp="m">${ic('download', 'sm')} Unduh CSV</button></div>${table(mCols, d.months)}
      <div class="sec"><h2>Per mentor</h2><button class="btn sm soft" data-exp="p">${ic('download', 'sm')} Unduh CSV</button></div>${table(pCols, d.perMentor)}
      <div class="sec"><h2>Jurnal transaksi</h2><button class="btn sm soft" data-exp="t">${ic('download', 'sm')} Unduh CSV</button></div>${table(tCols, d.transactions)}`;
    view.addEventListener('click', e => {
      const b = e.target.closest('[data-exp]'); if (!b) return;
      if (b.dataset.exp === 'm') csv('laporan-bulanan', mCols, d.months);
      if (b.dataset.exp === 'p') csv('keuangan-per-mentor', pCols, d.perMentor);
      if (b.dataset.exp === 't') csv('jurnal-transaksi', tCols, d.transactions);
    });
  });

  /* ---------- Klien ---------- */
  A.route('#/a/users', { roles: AD }, async ({ view }) => {
    A.setTitle('Klien');
    let rows = [], q = '';
    const cols = [
      { label: 'Nama', html: u => `<b>${esc(u.name)}</b><div class="small muted">${esc(u.email)}${u.phone ? '<br>' + esc(u.phone) : ''}</div>`, csv: u => u.name },
      { label: 'Daftar', get: u => A.fmtD(u.createdAt) },
      { label: 'Login terakhir', get: u => u.lastLoginAt ? A.ago(u.lastLoginAt) : '-' },
      { label: 'Kredit chat', num: true, get: u => u.credits ? u.credits.chat : 0 },
      { label: 'Kredit video', num: true, get: u => u.credits ? u.credits.video : 0 },
      { label: 'Status', html: u => A.chipStatus(u.status), csv: u => u.status },
      { label: '', html: u => `<div class="row"><button class="btn sm soft" data-cr="${u.id}">Ubah kredit</button></div>`, csv: () => '' },
    ];
    const draw = () => { const s = q.toLowerCase(); $('#tbl').innerHTML = table(cols, rows.filter(u => !s || (u.name + ' ' + u.email + ' ' + u.phone).toLowerCase().includes(s))); };
    view.innerHTML = `<div class="row" style="margin-bottom:10px"><input id="q" type="search" placeholder="Cari nama / email / HP" class="grow"><button class="btn sm soft" id="exp">${ic('download', 'sm')} Unduh CSV</button></div><div id="tbl"><div class="spinner"></div></div>
      <div class="sec"><h3>Admin</h3><p class="small muted">Admin & staf diatur di <a href="/#/admin/pengguna">Dashboard Primajana, menu Pengguna & peran</a>.</p></div>`;
    $('#q').oninput = e => { q = e.target.value; draw(); };
    $('#exp').onclick = () => csv('klien', cols.concat([{ label: 'Email', get: u => u.email }, { label: 'HP', get: u => u.phone }]), rows);

    view.addEventListener('click', async e => {
      const cr = e.target.closest('[data-cr]'), sus = e.target.closest('[data-sus]');
      if (cr) { const v = await A.formModal('Sesuaikan kredit', [{ name: 'type', label: 'Jenis', type: 'select', options: [['chat', 'Chat'], ['video', 'Video']], value: 'chat' },
          { name: 'delta', label: 'Jumlah (+ menambah, − mengurangi)', type: 'number', value: 1, required: true }, { name: 'note', label: 'Alasan', required: true }], 'Simpan');
        if (v) A.busy(cr, async () => { await A.api('adminAdjustCredit', { userId: cr.dataset.cr, type: v.type, delta: Number(v.delta), note: v.note }); A.toast('Kredit diperbarui', 'ok'); load(); }); }
      if (sus) { const u = rows.find(x => x.id === sus.dataset.sus); const to = u.status === 'suspended' ? 'active' : 'suspended';
        if (await A.confirmModal(to === 'suspended' ? 'Tangguhkan klien?' : 'Aktifkan klien?', esc(u.name), 'Ya', to === 'suspended')) A.busy(sus, async () => { await A.api('adminSetUserStatus', { id: u.id, status: to }); load(); }); }
    });
    const load = async () => { rows = await A.api('adminUsers', { role: 'client' }); draw(); };
    load();
  });

  /* ---------- Pengaturan ---------- */
  A.route('#/a/settings', { roles: AD }, async ({ view }) => {
    A.setTitle('Pengaturan');
    const pub = await A.loadPublic(true);
    const fields = [
      ['mentor_share_pct', 'Bagian mentor (%)', 'number', pub.mentorSharePct], ['offer_timeout_sec', 'Batas respons mentor (detik)', 'number', pub.offerTimeoutSec],
      ['max_attempts', 'Jumlah mentor yang dicoba', 'number', pub.maxAttempts], ['session_minutes', 'Durasi sesi (menit)', 'number', pub.sessionMinutes],
      ['min_withdraw', 'Minimum penarikan (Rp)', 'number', pub.minWithdraw], ['pph_rate_pct', 'Potongan PPh 21 (%)', 'number', pub.pphRatePct],
      ['cancel_hours_before', 'Batas pembatalan jadwal (jam sebelum)', 'number', pub.cancelHoursBefore], ['support_whatsapp', 'WhatsApp bantuan (format 628xx)', 'text', pub.supportWhatsapp],
    ];
    view.innerHTML = `
      <form class="panel" id="sf"><h2>Harga, Mayar, dan aturan</h2>
        <div class="note warn">${ic('alert')}<div>Harga di sini harus sama dengan harga produk di Mayar.</div></div>
        <div class="grid2">${fields.map(f => `<div><label class="f">${esc(f[1])}</label><input name="${f[0]}" type="${f[2]}" ${f[2] === 'number' ? 'step="any" min="0"' : ''} value="${esc(f[3] == null ? '' : f[3])}"></div>`).join('')}</div>
        <label class="row" style="margin-top:16px"><input type="checkbox" name="mentor_auto_approve" value="true" ${pub.mentorAutoApprove ? 'checked' : ''}> Mentor baru langsung aktif tanpa verifikasi admin</label>
        <p class="small muted" style="margin-top:8px">Harga sesi diatur di Dashboard Primajana → Produk (MENTOR-CHAT & MENTOR-VIDEO). Pembayaran kredit diverifikasi otomatis lewat webhook Mayar.</p>
        <button class="btn" style="margin-top:16px">Simpan pengaturan</button></form>
      <div class="panel"><div class="row between"><h2 style="margin:0">Bidang mentoring</h2><button class="btn sm soft" id="addCat">${ic('plus', 'sm')} Tambah bidang</button></div>
        <div class="list" id="cats" style="margin-top:8px"></div></div>
      <div class="panel"><h2>Perawatan data</h2><p class="small muted">Chat & notifikasi berumur lebih dari 90 hari dipindah ke sheet arsip (otomatis tiap tanggal 1). Jalankan manual bila aplikasi terasa lambat.</p>
        <button class="btn soft" id="arc">Arsipkan sekarang</button></div>`;
    const catsEl = $('#cats');
    const drawCats = cats => { catsEl.innerHTML = cats.map(c => `<div class="item"><span style="color:var(--blue)">${A.catIcon(c.id, 'lg')}</span><div class="grow"><div class="t">${esc(c.name)}</div><div class="small muted">${esc(c.description || '')}</div></div>
      <button class="btn sm outline" data-cat="${esc(c.id)}">Ubah</button></div>`).join(''); };
    drawCats(pub.allCategories || pub.categories);
    $('#sf').onsubmit = e => {
      e.preventDefault();
      const d = A.formData(e.target);
      d.mentor_auto_approve = !!d.mentor_auto_approve;
      A.busy($('#sf button'), async () => { await A.api('adminSaveSettings', { settings: d }); await A.loadPublic(true); A.toast('Pengaturan disimpan', 'ok'); });
    };
    const editCat = async c => {
      c = c || {};
      const v = await A.formModal(c.id ? 'Ubah bidang' : 'Bidang baru', [
        { name: 'name', label: 'Nama', value: c.name, required: true }, { name: 'icon', label: 'Ikon', type: 'select', value: c.icon || 'target', options: A.CAT_ICONS.map(n => [n, ICON_NAMES[n] || n]) },
        { name: 'description', label: 'Deskripsi singkat', value: c.description }, { name: 'sort', label: 'Urutan', type: 'number', value: c.sort || 99 },
        { name: 'active', label: 'Aktif (tampil ke klien)', type: 'checkbox', value: c.active !== false }], 'Simpan');
      if (!v) return;
      A.busy(null, async () => { await A.api('adminSaveCategory', Object.assign({ id: c.id }, v)); const p = await A.loadPublic(true); drawCats(p.allCategories || p.categories); A.toast('Tersimpan', 'ok'); });
    };
    $('#addCat').onclick = () => editCat(null);
    catsEl.onclick = e => { const b = e.target.closest('[data-cat]'); if (b) editCat((A.S.pub.allCategories || A.S.pub.categories).find(c => c.id === b.dataset.cat)); };
    $('#arc').onclick = e => A.busy(e.currentTarget, async () => { const r = await A.api('adminArchive'); A.toast('Diarsipkan: ' + Object.keys(r).map(k => k + ' ' + r[k]).join(', '), 'ok'); });
  });
})();
