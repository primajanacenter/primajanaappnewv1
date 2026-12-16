/**
 * Mentor_Finance.gs — kredit sesi, saldo & penarikan honor mentor, dashboard admin mentoring.
 */


/* ===================== KREDIT KLIEN ===================== */

function addCredit_(userId, type, delta, reason, refId, note) {
  T_('CreditLedger').insert({ id: id_('K'), userId: userId, type: type, delta: delta, reason: reason, refId: refId || '', note: note || '', createdAt: nowIso_() });
}

function creditBalance_(userId) {
  const b = { chat: 0, video: 0 };
  T_('CreditLedger').findBy('userId', userId).forEach(r => { if (b[r.type] !== undefined) b[r.type] += num_(r.delta); });
  return b;
}

function api_myWallet(d, user) {
  return {
    credits: creditBalance_(user.id),
    payments: findAll_('transactions', 'user_id', user.id).filter(t => t.module === 'mentoring').reverse().map(t => ({
      id: t.trx_id, type: /VIDEO/.test(t.product_code) ? 'video' : 'chat', qty: num_(t.qty) || 1, amount: num_(t.amount), mayarRef: t.mayar_trx_id || '',
      status: t.status === 'paid' ? 'APPROVED' : t.status === 'pending' ? 'PENDING' : String(t.status).toUpperCase(), paymentUrl: t.status === 'pending' ? t.payment_url : '',
      creditGranted: t.processed === 'ya', createdAt: isoOf_(t.created_at), verifiedAt: isoOf_(t.paid_at) })),
    ledger: T_('CreditLedger').findBy('userId', user.id).sort((a, b) => ms_(b.createdAt) - ms_(a.createdAt)).slice(0, 100)
      .map(r => ({ id: r.id, type: r.type, delta: num_(r.delta), reason: r.reason, refId: r.refId, note: r.note, createdAt: r.createdAt })),
  };
}

/* ===================== PEMBAYARAN (otomatis lewat katalog & webhook Mayar) ===================== */

function api_adminPayments(d) {
  return readAll_('transactions').filter(t => t.module === 'mentoring' && (!d.status || t.status === String(d.status).toLowerCase()))
    .reverse().slice(0, 300).map(t => ({ id: t.trx_id, userId: t.user_id, userEmail: t.email, type: /VIDEO/.test(t.product_code) ? 'video' : 'chat',
      qty: num_(t.qty) || 1, amount: num_(t.amount), mayarRef: t.mayar_trx_id || t.mayar_id, status: String(t.status).toUpperCase(),
      creditGranted: t.processed === 'ya', createdAt: isoOf_(t.created_at), verifiedAt: isoOf_(t.paid_at) }));
}

/* ===================== SALDO & PENARIKAN MENTOR ===================== */

function mentorBalance_(mentorId) {
  return T_('MentorLedger').findBy('mentorId', mentorId).reduce((s, r) => s + num_(r.amount), 0);
}

function withdrawView_(w) {
  return { id: w.id, mentorId: w.mentorId, amount: num_(w.amount), pph: num_(w.pph), net: num_(w.net), bankInfo: w.bankInfo,
    status: w.status, transferRef: w.transferRef, note: w.note, createdAt: w.createdAt, processedAt: w.processedAt };
}

function api_mentorWallet(d, user) {
  const s = settings_();
  const ledger = T_('MentorLedger').findBy('mentorId', user.id).sort((a, b) => ms_(b.createdAt) - ms_(a.createdAt));
  const startMonth = new Date(); startMonth.setDate(1); startMonth.setHours(0, 0, 0, 0);
  const earnings = ledger.filter(r => r.kind === 'EARNING');
  return {
    balance: ledger.reduce((a, r) => a + num_(r.amount), 0),
    totalEarned: earnings.reduce((a, r) => a + num_(r.amount), 0),
    monthEarned: earnings.filter(r => ms_(r.createdAt) >= startMonth.getTime()).reduce((a, r) => a + num_(r.amount), 0),
    minWithdraw: num_(s.min_withdraw), pphRatePct: num_(s.pph_rate_pct),
    ledger: ledger.slice(0, 100).map(r => ({ id: r.id, kind: r.kind, amount: num_(r.amount), refId: r.refId, note: r.note, createdAt: r.createdAt })),
    withdrawals: T_('Withdrawals').findBy('mentorId', user.id).sort((a, b) => ms_(b.createdAt) - ms_(a.createdAt)).map(withdrawView_),
  };
}

function api_requestWithdraw(d, user) {
  const s = settings_();
  const m = T_('Mentors').get(user.id);
  if (!m.bankName || !m.bankAccount || !m.bankHolder) fail_('Lengkapi data rekening bank di menu Profil terlebih dahulu.');
  const amount = Math.round(num_(d.amount));
  const bal = mentorBalance_(user.id);
  if (amount < num_(s.min_withdraw)) fail_('Minimum penarikan ' + mtRupiah_(s.min_withdraw) + '.');
  if (amount > bal) fail_('Saldo tidak mencukupi.');
  if (T_('Withdrawals').findBy('mentorId', user.id).some(w => w.status === 'REQUESTED')) fail_('Masih ada penarikan yang sedang diproses.');
  const pph = Math.round(amount * num_(s.pph_rate_pct) / 100);
  const w = T_('Withdrawals').insert({
    id: id_('W'), mentorId: user.id, amount: amount, pph: pph, net: amount - pph,
    bankInfo: m.bankName + ' ' + m.bankAccount + ' a.n. ' + m.bankHolder + (m.npwp ? ', NPWP ' + m.npwp : ''),
    status: 'REQUESTED', createdAt: nowIso_(),
  });
  T_('MentorLedger').insert({ id: id_('L'), mentorId: user.id, kind: 'WITHDRAW', amount: -amount, refId: w.id, note: 'Penarikan saldo', createdAt: nowIso_() });
  admins_().forEach(a => notify_(a.id, 'Permintaan penarikan honor', user.name + ', ' + mtRupiah_(amount), '#/a/withdrawals'));
  return withdrawView_(w);
}

function api_adminWithdrawals(d) {
  const users = userMap_();
  return T_('Withdrawals').rows().slice().sort((a, b) => ms_(b.createdAt) - ms_(a.createdAt))
    .filter(w => !d.status || w.status === d.status)
    .map(w => Object.assign(withdrawView_(w), { mentorName: (users[w.mentorId] || {}).name }));
}

function api_adminProcessWithdraw(d, admin) {
  const w = T_('Withdrawals').get(d.id);
  if (!w || w.status !== 'REQUESTED') fail_('Penarikan tidak ditemukan atau sudah diproses.');
  if (bool_(d.paid)) {
    const ref = str_(d.transferRef, 100);
    if (!ref) fail_('Isi nomor referensi transfer (mis. ID disbursement Mayar).');
    T_('Withdrawals').update(w, { status: 'PAID', transferRef: ref, note: str_(d.note, 300), processedAt: nowIso_(), processedBy: admin.id });
    const mu = T_('Users').get(w.mentorId);
    try { recordPayoutLocked_('Honor Mentor', 'mentoring', num_(w.net), w.id, mu ? mu.name + ' <' + mu.email + '>' : w.mentorId, 'Ref ' + ref + ' · PPh ' + num_(w.pph), admin._core); } catch (e) { console.warn(e); }
    notify_(w.mentorId, 'Honor sudah ditransfer', mtRupiah_(w.net) + ' (setelah PPh ' + mtRupiah_(w.pph) + '). Referensi ' + ref, '#/m/wallet');
  } else {
    T_('Withdrawals').update(w, { status: 'REJECTED', note: str_(d.note, 300) || 'Ditolak admin', processedAt: nowIso_(), processedBy: admin.id });
    T_('MentorLedger').insert({ id: id_('L'), mentorId: w.mentorId, kind: 'ADJUST', amount: num_(w.amount), refId: w.id, note: 'Pengembalian penarikan ditolak', createdAt: nowIso_() });
    notify_(w.mentorId, 'Penarikan ditolak', w.note, '#/m/wallet');
  }
  return withdrawView_(w);
}

/* ===================== ADMIN: RINGKASAN, KEUANGAN, PERFORMA ===================== */

function userMap_() { const m = {}; T_('Users').rows().forEach(u => { m[u.id] = u; }); return m; }

function mtMonthKey_(iso) { return Utilities.formatDate(new Date(ms_(iso)), settings_().timezone || 'Asia/Makassar', 'yyyy-MM'); }
function mtDayKey_(iso) { return Utilities.formatDate(new Date(ms_(iso)), settings_().timezone || 'Asia/Makassar', 'yyyy-MM-dd'); }

function api_adminOverview() {
  const orders = T_('Orders').rows();
  const today = mtDayKey_(nowIso_());
  const todayOrders = orders.filter(o => mtDayKey_(o.createdAt) === today);
  const decided = orders.filter(o => ['COMPLETED', 'ACTIVE', 'ACCEPTED', 'FAILED'].indexOf(o.status) >= 0);
  const matched = decided.filter(o => o.status !== 'FAILED');
  const matchTimes = matched.filter(o => o.acceptedAt).map(o => ms_(o.acceptedAt) - ms_(o.createdAt)).filter(x => x >= 0);
  const mentors = activeMentors_();
  const rated = orders.filter(o => num_(o.rating) > 0);
  const fin = financeSummary_();
  return {
    kpi: {
      ordersToday: todayOrders.length,
      completedToday: orders.filter(o => o.status === 'COMPLETED' && mtDayKey_(o.completedAt) === today).length,
      activeNow: orders.filter(o => o.status === 'ACTIVE').length,
      searchingNow: orders.filter(o => o.status === 'SEARCHING' || o.status === 'OFFERED').length,
      upcoming: orders.filter(o => o.status === 'ACCEPTED').length,
      matchRate: decided.length ? Math.round(matched.length / decided.length * 100) : null,
      avgMatchSec: matchTimes.length ? Math.round(matchTimes.reduce((a, b) => a + b, 0) / matchTimes.length / 1000) : null,
      mentorsActive: mentors.length,
      mentorsOnline: mentors.filter(x => isOnline_(x.m)).length,
      mentorsPending: T_('Users').filter(u => u.role === 'mentor' && u.status === 'pending').length,
      clients: T_('Users').filter(u => u.role === 'client').length,
      avgRating: rated.length ? Math.round(rated.reduce((a, o) => a + num_(o.rating), 0) / rated.length * 10) / 10 : null,
      pendingPayments: 0,
      pendingWithdrawals: T_('Withdrawals').filter(w => w.status === 'REQUESTED').length,
    },
    finance: fin,
    daily: last14Days_(orders),
  };
}

function last14Days_(orders) {
  const out = [];
  for (let i = 13; i >= 0; i--) {
    const k = mtDayKey_(new Date(Date.now() - i * 864e5).toISOString());
    const done = orders.filter(o => o.status === 'COMPLETED' && mtDayKey_(o.completedAt) === k);
    out.push({ day: k, orders: orders.filter(o => mtDayKey_(o.createdAt) === k).length, completed: done.length,
      revenue: done.reduce((a, o) => a + num_(o.price), 0) });
  }
  return out;
}

function financeSummary_() {
  const approved = readAll_('transactions').filter(t => t.module === 'mentoring' && t.status === 'paid').map(t => ({ amount: t.amount, createdAt: isoOf_(t.paid_at || t.created_at), verifiedAt: isoOf_(t.paid_at) }));
  const done = T_('Orders').filter(o => o.status === 'COMPLETED');
  const ledger = T_('MentorLedger').rows();
  const wds = T_('Withdrawals').rows();
  const credits = T_('CreditLedger').rows();
  const outstanding = { chat: 0, video: 0 };
  credits.forEach(c => { if (outstanding[c.type] !== undefined) outstanding[c.type] += num_(c.delta); });
  return {
    cashIn: approved.reduce((a, p) => a + num_(p.amount), 0),
    pendingVerification: 0,
    revenueRecognized: done.reduce((a, o) => a + num_(o.price), 0),
    platformShare: done.reduce((a, o) => a + num_(o.platformShare), 0),
    mentorShare: done.reduce((a, o) => a + num_(o.mentorShare), 0),
    mentorBalances: ledger.reduce((a, r) => a + num_(r.amount), 0),
    withdrawRequested: wds.filter(w => w.status === 'REQUESTED').reduce((a, w) => a + num_(w.amount), 0),
    paidOut: wds.filter(w => w.status === 'PAID').reduce((a, w) => a + num_(w.net), 0),
    pphWithheld: wds.filter(w => w.status === 'PAID').reduce((a, w) => a + num_(w.pph), 0),
    unusedCredits: outstanding,
    unusedCreditsValue: outstanding.chat * price_('chat') + outstanding.video * price_('video'),
  };
}

function api_adminFinance(d) {
  const users = userMap_();
  const pays = readAll_('transactions').filter(t => t.module === 'mentoring' && t.status === 'paid').map(t => ({ id: t.trx_id, userId: t.user_id, mayarRef: t.mayar_trx_id || '', amount: t.amount, status: 'APPROVED', createdAt: isoOf_(t.created_at), verifiedAt: isoOf_(t.paid_at) }));
  const done = T_('Orders').filter(o => o.status === 'COMPLETED');
  const wds = T_('Withdrawals').rows();
  const months = {};
  const mk = k => months[k] || (months[k] = { month: k, cashIn: 0, sessions: 0, chat: 0, video: 0, revenue: 0, platformShare: 0, mentorShare: 0, paidOut: 0, pph: 0 });
  pays.forEach(p => { mk(mtMonthKey_(p.verifiedAt || p.createdAt)).cashIn += num_(p.amount); });
  done.forEach(o => { const r = mk(mtMonthKey_(o.completedAt)); r.sessions++; r[o.type]++; r.revenue += num_(o.price); r.platformShare += num_(o.platformShare); r.mentorShare += num_(o.mentorShare); });
  wds.filter(w => w.status === 'PAID').forEach(w => { const r = mk(mtMonthKey_(w.processedAt)); r.paidOut += num_(w.net); r.pph += num_(w.pph); });

  const perMentor = activeMentorsAll_().map(x => {
    const mine = done.filter(o => o.mentorId === x.u.id);
    return { mentorId: x.u.id, name: x.u.name, sessions: mine.length, revenue: mine.reduce((a, o) => a + num_(o.price), 0),
      earned: mine.reduce((a, o) => a + num_(o.mentorShare), 0), balance: mentorBalance_(x.u.id),
      paidOut: wds.filter(w => w.mentorId === x.u.id && w.status === 'PAID').reduce((a, w) => a + num_(w.net), 0),
      bank: x.m.bankName ? x.m.bankName + ' ' + x.m.bankAccount + ' a.n. ' + x.m.bankHolder : '-' };
  }).sort((a, b) => b.revenue - a.revenue);

  // Jurnal transaksi gabungan
  const tx = [];
  pays.forEach(p => tx.push({ at: p.createdAt, kind: 'Pembayaran klien', ref: p.id + ' / ' + p.mayarRef, who: (users[p.userId] || {}).name, amount: num_(p.amount), status: p.status }));
  done.forEach(o => tx.push({ at: o.completedAt, kind: 'Sesi selesai (' + o.type + ')', ref: o.id, who: (users[o.mentorId] || {}).name, amount: num_(o.price), status: 'Primajana ' + mtRupiah_(o.platformShare) + ', mentor ' + mtRupiah_(o.mentorShare) }));
  wds.forEach(w => tx.push({ at: w.processedAt || w.createdAt, kind: 'Penarikan honor', ref: w.id + (w.transferRef ? ' / ' + w.transferRef : ''), who: (users[w.mentorId] || {}).name, amount: -num_(w.net), status: w.status }));
  tx.sort((a, b) => ms_(b.at) - ms_(a.at));

  return {
    summary: financeSummary_(),
    months: Object.keys(months).sort().reverse().map(k => months[k]),
    perMentor: perMentor,
    transactions: tx.slice(0, 500),
  };
}

function activeMentorsAll_() {
  const users = userMap_();
  return T_('Mentors').rows().filter(m => users[m.userId]).map(m => ({ m: m, u: users[m.userId] }));
}

function api_adminMentors() {
  const orders = T_('Orders').rows();
  const today = mtDayKey_(nowIso_());
  return activeMentorsAll_().map(x => {
    const p = mentorPublic_(x.m, x.u, true);
    const mine = orders.filter(o => o.mentorId === x.u.id);
    const done = mine.filter(o => o.status === 'COMPLETED');
    p.completed = done.length;
    p.completedToday = done.filter(o => mtDayKey_(o.completedAt) === today).length;
    p.revenue = done.reduce((a, o) => a + num_(o.price), 0);
    p.earned = done.reduce((a, o) => a + num_(o.mentorShare), 0);
    p.upcoming = mine.filter(o => o.status === 'ACCEPTED').length;
    p.balance = mentorBalance_(x.u.id);
    p.lastSeen = new Date(lastSeenMs_(x.m) || 0).toISOString();
    p.createdAt = x.u.createdAt;
    p.health = mentorHealth_(p);
    return p;
  }).sort((a, b) => (a.status === 'pending' ? -1 : 0) - (b.status === 'pending' ? -1 : 0) || b.completed - a.completed);
}

/** Label sederhana untuk membantu admin membaca performa mentor. */
function mentorHealth_(p) {
  const issues = [];
  if (p.acceptanceRate != null && p.offered >= 5 && p.acceptanceRate < 70) issues.push('Penerimaan rendah');
  if (p.ratingCount >= 3 && p.ratingAvg < 4) issues.push('Rating rendah');
  if (p.avgResponseSec != null && p.avgResponseSec > 20) issues.push('Respons lambat');
  if (p.missed >= 5 && p.offered && p.missed / p.offered > 0.3) issues.push('Sering melewatkan');
  return issues.length ? issues.join(', ') : 'Baik';
}

function api_adminUpdateMentor(d, admin) {
  const u = T_('Users').get(d.id);
  if (!u || u.role !== 'mentor') fail_('Mentor tidak ditemukan.');
  const m = T_('Mentors').get(u.id);
  if (d.status && ['active', 'pending', 'suspended'].indexOf(d.status) >= 0 && d.status !== u.status) {
    const wasPending = u.status === 'pending';
    T_('Users').update(u, { status: d.status });
    if (d.status === 'active' && wasPending) {
      T_('Mentors').update(m, { approvedAt: nowIso_() });
      notify_(u.id, 'Akun mentor Anda aktif', 'Atur jadwal mingguan, lalu nyalakan status online untuk mulai menerima konsultasi.', '#/m/home');
    }
    if (d.status === 'suspended') T_('Mentors').update(m, { isOnline: false });
  }
  if (d.verified !== undefined) T_('Mentors').update(m, { verified: bool_(d.verified) });
  return true;
}

function api_adminOrders(d) {
  const admin = { role: 'admin' };
  let arr = T_('Orders').rows().slice().sort((a, b) => ms_(b.createdAt) - ms_(a.createdAt));
  if (d.status) arr = arr.filter(o => o.status === d.status);
  return arr.slice(0, 300).map(o => orderView_(o, admin));
}

function api_adminRefundOrder(d, admin) {
  const o = T_('Orders').get(d.id);
  if (!o) fail_('Pesanan tidak ditemukan.');
  if (['FAILED', 'CANCELLED'].indexOf(o.status) >= 0) fail_('Kredit pesanan ini sudah dikembalikan otomatis.');
  if (o.status === 'SEARCHING' || o.status === 'OFFERED' || o.status === 'ACCEPTED' || o.status === 'ACTIVE') {
    T_('Orders').update(o, { status: 'CANCELLED', currentMentorId: '', failReason: 'Dibatalkan admin: ' + str_(d.note, 200), updatedAt: nowIso_() });
  } else {
    T_('Orders').update(o, { failReason: 'Refund admin: ' + str_(d.note, 200), updatedAt: nowIso_() });
  }
  addCredit_(o.clientId, o.type, 1, 'ADMIN_REFUND', o.id, str_(d.note, 200) || 'Pengembalian oleh admin');
  if (bool_(d.reverseEarning) && num_(o.mentorShare) && o.mentorId) {
    T_('MentorLedger').insert({ id: id_('L'), mentorId: o.mentorId, kind: 'ADJUST', amount: -num_(o.mentorShare), refId: o.id, note: 'Koreksi honor (refund klien)', createdAt: nowIso_() });
  }
  notify_(o.clientId, 'Kredit dikembalikan', '1 kredit ' + o.type + ' dikembalikan oleh admin.', '#/wallet');
  return true;
}

function api_adminUsers(d) {
  return T_('Users').rows().filter(u => !d.role || u.role === d.role)
    .sort((a, b) => ms_(b.createdAt) - ms_(a.createdAt)).slice(0, 500)
    .map(u => Object.assign(mtPublicUser_(u), { createdAt: u.createdAt, lastLoginAt: u.lastLoginAt, credits: u.role === 'client' ? creditBalance_(u.id) : null }));
}

function api_adminAdjustCredit(d) {
  const u = T_('Users').get(d.userId);
  if (!u) fail_('Pengguna tidak ditemukan.');
  const delta = Math.round(num_(d.delta));
  if (!delta) fail_('Jumlah tidak boleh 0.');
  addCredit_(u.id, d.type === 'video' ? 'video' : 'chat', delta, 'ADMIN_ADJUST', '', str_(d.note, 200) || 'Penyesuaian admin');
  return creditBalance_(u.id);
}

function api_adminSaveSettings(d) {
  const t = T_('Settings');
  Object.keys(d.settings || {}).forEach(k => {
    if (!DEFAULT_SETTINGS[k]) return;
    let v = d.settings[k];
    const def = DEFAULT_SETTINGS[k][0];
    if (typeof def === 'number') { v = num_(v); if (v < 0) fail_('Nilai ' + k + ' tidak boleh negatif.'); }
    else if (typeof def === 'boolean') v = bool_(v);
    else v = str_(v, 500);
    const row = t.find(r => r.key === k);
    if (row) t.update(row, { value: v }); else t.insert({ key: k, value: v, note: DEFAULT_SETTINGS[k][1] });
  });
  CacheService.getScriptCache().remove('mt_settings');
  _settings = null;
  return settings_();
}

function api_adminSaveCategory(d) {
  const t = T_('Categories');
  const name = str_(d.name, 60);
  if (!name) fail_('Nama bidang wajib diisi.');
  const rec = { name: name, icon: str_(d.icon, 20), description: str_(d.description, 200), active: d.active === undefined ? true : bool_(d.active), sort: num_(d.sort) };
  const ex = d.id ? t.get(d.id) : null;
  if (ex) t.update(ex, rec);
  else t.insert(Object.assign({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || id_('cat') }, rec));
  return categories_(false);
}

/** Memindahkan chat & notifikasi lama (> 90 hari) ke sheet arsip agar aplikasi tetap cepat. */
function api_adminArchive() { return archiveOld_(90); }

function archiveOld_(days) {
  const cutoff = Date.now() - days * 864e5;
  const ss = ss_();
  const moved = {};
  // Catatan: sheet Orders/Payments/Ledger TIDAK diarsipkan karena dipakai laporan keuangan.
  [['Messages', m => ms_(m.createdAt) < cutoff]].forEach(([name, test]) => {
    const t = T_(name);
    const old = t.rows().filter(test);
    if (!old.length) { moved[name] = 0; return; }
    {
      let arc = ss.getSheetByName('mt_' + name + '_Arsip');
      if (!arc) { arc = ss.insertSheet('mt_' + name + '_Arsip'); arc.appendRow(MT_SCHEMA[name]); }
      arc.getRange(arc.getLastRow() + 1, 1, old.length, MT_SCHEMA[name].length).setValues(old.map(r => MT_SCHEMA[name].map(c => cell_(r[c]))));
    }
    old.map(r => r._row).sort((a, b) => b - a).forEach(r => t.sh.deleteRow(r));
    moved[name] = old.length;
  });
  _resetMemo_();
  return moved;
}
