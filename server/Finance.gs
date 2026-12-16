/**
 * Finance.gs — pusat keuangan bisnis (sheet "ledger").
 *
 * Isi buku besar:
 *   income   otomatis dari setiap transaksi lunas (semua modul, semua kanal: aplikasi, link, membership)
 *   expense  pengeluaran yang dicatat admin (gaji tim, iklan, server, operasional, pajak, dll.)
 *   payout   pencairan honor mentor & komisi afiliasi (dicatat saat admin menandai sudah ditransfer via Mayar)
 *   refund   pengembalian dana (dicatat admin)
 * Biaya payment gateway bisa dicatat otomatis bila pengaturan mayar_fee_pct diisi (mis. 0.7).
 */

var EXPENSE_CATEGORIES = ['Gaji & Honor Tim', 'Iklan & Pemasaran', 'Server & Software', 'Biaya Payment Gateway', 'Operasional',
  'Produksi Konten', 'Pajak', 'Penerbitan & Cetak', 'Lainnya'];

/** Dipanggil di dalam lock fulfillTransaction_. Idempoten per transaksi. */
function recordIncomeLocked_(trx) {
  if (!trx || trx.status !== 'paid') return null;
  var amount = Number(trx.amount) || 0;
  if (amount <= 0) return null;
  if (findOne_('ledger', 'ref', trx.trx_id)) return null;
  var module = String(trx.module || (isPremiumTrx_(trx) ? 'cpns' : 'cpns'));
  var entry = {
    entry_id: newId_('led'), date: isoOf_(trx.paid_at) || nowIso_(), type: 'income', category: MODULES[module] || module, module: module,
    amount: amount, ref: trx.trx_id, counterparty: trx.email, note: cleanText_(trx.plan_name || trx.product_code || '', 200),
    method: 'mayar:' + (trx.channel || 'in_app'), created_by: 'system', created_at: nowIso_(), void: ''
  };
  insert_('ledger', entry);
  var feePct = toNum_(appSetting_('mayar_fee_pct', 0));
  if (feePct > 0) {
    insert_('ledger', {
      entry_id: newId_('led'), date: entry.date, type: 'expense', category: 'Biaya Payment Gateway', module: module,
      amount: Math.round(amount * feePct / 100), ref: trx.trx_id + ':fee', counterparty: 'Mayar', note: 'Estimasi biaya ' + feePct + '%',
      method: 'otomatis', created_by: 'system', created_at: nowIso_(), void: ''
    });
  }
  try { update_('transactions', trx._row, { ledger_id: entry.entry_id }); } catch (e) { /* abaikan */ }
  return entry;
}

/** Catat pencairan (honor mentor / komisi afiliasi). Dipanggil di dalam lock. */
function recordPayoutLocked_(category, module, amount, ref, counterparty, note, user) {
  if (!(amount > 0)) return null;
  if (findOne_('ledger', 'ref', 'payout:' + ref)) return null;
  var e = {
    entry_id: newId_('led'), date: nowIso_(), type: 'payout', category: category, module: module || 'umum', amount: Math.round(amount),
    ref: 'payout:' + ref, counterparty: cleanText_(counterparty, 120), note: cleanText_(note, 200), method: 'transfer via Mayar',
    created_by: user ? user.email : 'system', created_at: nowIso_(), void: ''
  };
  insert_('ledger', e);
  return e;
}

/* ================= Laporan ================= */

function periodRange_(payload) {
  var now = new Date();
  var preset = String(payload.preset || 'month');
  // Sampai akhir hari ini (WIB): entri manual "hari ini" bertanggal pukul 12.00 dan harus tetap terhitung sejak pagi.
  var from, to = msOf_(dayKey_(now) + 'T23:59:59+07:00');
  if (payload.from && payload.to) { from = msOf_(payload.from + 'T00:00:00+07:00'); to = msOf_(payload.to + 'T23:59:59+07:00'); }
  else if (preset === 'today') from = msOf_(dayKey_(now) + 'T00:00:00+07:00');
  else if (preset === '7d') from = to - 7 * 86400000;
  else if (preset === '30d') from = to - 30 * 86400000;
  else if (preset === 'year') from = msOf_(Utilities.formatDate(now, 'Asia/Jakarta', 'yyyy') + '-01-01T00:00:00+07:00');
  else if (preset === 'all') from = 0;
  else from = msOf_(monthKey_(now) + '-01T00:00:00+07:00');   // bulan ini
  return { from: from, to: to };
}

/** adminFinance (finance.view): ringkasan keuangan lengkap. */
function handleAdminFinance_(payload, user) {
  requirePerm_(user, 'finance.view');
  var range = periodRange_(payload);
  var span = range.to - range.from;
  var byMonth = payload.groupBy === 'month' || span > 92 * 86400000;
  var rows = readAll_('ledger').filter(function (r) { return !isTrueish_(r.void); });
  var inRange = rows.filter(function (r) { var t = msOf_(r.date); return t >= range.from && t <= range.to; });
  var sum = function (arr) { return arr.reduce(function (s, r) { return s + toNum_(r.amount); }, 0); };
  var group = function (arr, key) {
    var m = {};
    arr.forEach(function (r) { var k = r[key] || '-'; m[k] = (m[k] || 0) + toNum_(r.amount); });
    return Object.keys(m).map(function (k) { return { key: k, label: key === 'module' ? (MODULES[k] || k) : k, amount: m[k] }; })
      .sort(function (a, b) { return b.amount - a.amount; });
  };
  var income = inRange.filter(function (r) { return r.type === 'income'; });
  var expense = inRange.filter(function (r) { return r.type === 'expense'; });
  var payout = inRange.filter(function (r) { return r.type === 'payout'; });
  var refund = inRange.filter(function (r) { return r.type === 'refund'; });

  // Deret waktu
  var series = {};
  inRange.forEach(function (r) {
    var k = byMonth ? monthKey_(r.date) : dayKey_(r.date);
    var s = series[k] || (series[k] = { period: k, income: 0, expense: 0, payout: 0, refund: 0 });
    s[r.type] = (s[r.type] || 0) + toNum_(r.amount);
  });
  var seriesArr = Object.keys(series).sort().map(function (k) { var s = series[k]; s.net = s.income - s.expense - s.payout - s.refund; return s; });

  // Penjualan per produk (dari transaksi lunas)
  var trx = readAll_('transactions');
  var paid = trx.filter(function (t) { var tt = msOf_(t.paid_at || t.created_at); return t.status === 'paid' && Number(t.amount) > 0 && tt >= range.from && tt <= range.to; });
  var prod = {};
  paid.forEach(function (t) {
    var k = t.product_code || t.plan_id || t.kind || '-';
    var p = prod[k] || (prod[k] = { code: k, name: t.plan_name || k, module: t.module || 'cpns', count: 0, amount: 0 });
    p.count++; p.amount += Number(t.amount) || 0;
  });
  var channels = {};
  paid.forEach(function (t) { var c = t.channel || 'in_app'; channels[c] = (channels[c] || 0) + (Number(t.amount) || 0); });

  // Langganan
  var subs = subscriptionMetrics_(range);
  // Kewajiban: saldo mentor & komisi afiliasi
  var liabilities = financeLiabilities_();

  return {
    range: { from: new Date(range.from).toISOString(), to: new Date(range.to).toISOString(), groupBy: byMonth ? 'month' : 'day' },
    totals: {
      income: sum(income), expense: sum(expense), payout: sum(payout), refund: sum(refund),
      net: sum(income) - sum(expense) - sum(payout) - sum(refund), transactions: paid.length,
      aov: paid.length ? Math.round(sum(income) / paid.length) : 0
    },
    incomeByModule: group(income, 'module'), expenseByCategory: group(expense, 'category'), payoutByCategory: group(payout, 'category'),
    byProduct: Object.keys(prod).map(function (k) { return prod[k]; }).sort(function (a, b) { return b.amount - a.amount; }).slice(0, 50),
    byChannel: Object.keys(channels).map(function (k) { return { key: k, amount: channels[k] }; }),
    series: seriesArr, subscriptions: subs, liabilities: liabilities,
    review: trx.filter(function (t) { return t.status === 'review'; }).map(function (t) {
      return { trxId: t.trx_id, email: t.email, amount: Number(t.amount) || 0, product: t.plan_name, mayarProductId: t.mayar_product_id, note: t.note, createdAt: t.created_at };
    }).slice(-50).reverse(),
    categories: EXPENSE_CATEGORIES
  };
}

function subscriptionMetrics_(range) {
  var now = Date.now();
  var access = readAll_('access');
  var activeUsers = {}, scopeCount = {};
  access.forEach(function (a) {
    if (isLifetime_(isoOf_(a.period_end))) return;
    if (msOf_(a.access_until) > now) { activeUsers[a.user_id] = true; scopeCount[a.scope] = (scopeCount[a.scope] || 0) + 1; }
  });
  var subs = readAll_('subscriptions');
  var mrr = 0, activeMembers = 0;
  subs.forEach(function (s) {
    if (s.status !== 'active') return;
    activeMembers++;
    var p = productByCode_(s.product_code);
    if (p && p.price) mrr += p.price / Math.max(1, (p.durationDays || 30) / 30);
  });
  var activeAtStart = subs.filter(function (s) { return msOf_(s.created_at) < range.from && msOf_(s.access_until) >= range.from; }).length;
  var endedInRange = subs.filter(function (s) { var t = msOf_(s.access_until); return t >= range.from && t <= Math.min(range.to, now); }).length;
  return {
    activeSubscribers: Object.keys(activeUsers).length, activeMembers: activeMembers, mrr: Math.round(mrr),
    churnPct: activeAtStart ? Math.round(endedInRange / activeAtStart * 1000) / 10 : null,
    byScope: Object.keys(scopeCount).map(function (k) { return { scope: k, label: scopeLabel_(k), count: scopeCount[k] }; }).sort(function (a, b) { return b.count - a.count; }),
    inGrace: access.filter(function (a) { return msOf_(a.period_end) <= now && msOf_(a.access_until) > now && !isLifetime_(isoOf_(a.period_end)); }).length
  };
}

function financeLiabilities_() {
  var out = { mentorBalance: 0, mentorWithdrawRequested: 0, affiliateAvailable: 0, affiliateRequested: 0 };
  try {
    T_('MentorLedger').rows().forEach(function (r) { out.mentorBalance += num_(r.amount); });
    T_('Withdrawals').rows().forEach(function (w) { if (w.status === 'REQUESTED') out.mentorWithdrawRequested += num_(w.net); });
  } catch (e) { /* sheet mentoring belum ada */ }
  try {
    var now = Date.now();
    readAll_('commissions').forEach(function (c) {
      if (c.status === 'void' || c.status === 'paid') return;
      if (c.payout_id) out.affiliateRequested += Number(c.commission) || 0;
      else if (msOf_(c.available_at) <= now) out.affiliateAvailable += Number(c.commission) || 0;
    });
  } catch (e) { /* abaikan */ }
  return out;
}

/* ================= Buku besar: daftar, pengeluaran, batal ================= */

/** adminLedger (finance.view): { preset|from,to, type?, q? } */
function handleAdminLedger_(payload, user) {
  requirePerm_(user, 'finance.view');
  var range = periodRange_(payload);
  var q = String(payload.q || '').toLowerCase();
  var list = readAll_('ledger').filter(function (r) {
    var t = msOf_(r.date);
    if (t < range.from || t > range.to) return false;
    if (payload.type && r.type !== payload.type) return false;
    if (q && (r.category + ' ' + r.note + ' ' + r.counterparty + ' ' + r.ref).toLowerCase().indexOf(q) < 0) return false;
    return true;
  }).sort(function (a, b) { return msOf_(b.date) - msOf_(a.date); });
  return {
    entries: list.slice(0, 1000).map(function (r) {
      return { id: r.entry_id, date: isoOf_(r.date), type: r.type, category: r.category, module: r.module, amount: toNum_(r.amount), ref: r.ref,
        counterparty: r.counterparty, note: r.note, method: r.method, attachment: r.attachment_url, by: r.created_by, void: isTrueish_(r.void) };
    }),
    categories: EXPENSE_CATEGORIES, total: list.length
  };
}

/** adminSaveEntry (finance.edit): { type: expense|refund|income, date, category, module, amount, note, method, counterparty, attachment? } */
function handleAdminSaveEntry_(payload, user) {
  requirePerm_(user, 'finance.edit');
  var type = ['expense', 'refund', 'income', 'payout'].indexOf(payload.type) >= 0 ? payload.type : 'expense';
  var amount = Math.round(toNum_(payload.amount));
  if (!(amount > 0)) throw new AppError_('BAD_REQUEST', 'Nominal harus lebih dari 0.');
  var date = /^\d{4}-\d{2}-\d{2}$/.test(String(payload.date || '')) ? payload.date + 'T12:00:00+07:00' : nowIso_();
  var att = '';
  if (payload.attachment && payload.attachment.b64) att = saveUploadToDrive_(payload.attachment, 'Bukti Keuangan').url;
  var e = {
    entry_id: newId_('led'), date: new Date(msOf_(date)).toISOString(), type: type, category: cleanText_(payload.category || 'Lainnya', 60),
    module: MODULES[payload.module] ? payload.module : 'umum', amount: amount, ref: cleanText_(payload.ref || 'manual', 80),
    counterparty: cleanText_(payload.counterparty, 120), note: cleanText_(payload.note, 300), method: cleanText_(payload.method, 60),
    attachment_url: att, created_by: user.email, created_at: nowIso_(), void: ''
  };
  withLock_(function () { insert_('ledger', e); });
  audit_(user, 'ledger_add', e.entry_id, { type: type, amount: amount, category: e.category });
  return { entry: e };
}

/** adminVoidEntry (finance.edit): { id, reason } — tidak menghapus, hanya menandai batal (jejak audit tetap ada). */
function handleAdminVoidEntry_(payload, user) {
  requirePerm_(user, 'finance.edit');
  var reason = cleanText_(payload.reason, 200);
  if (!reason) throw new AppError_('BAD_REQUEST', 'Tulis alasan pembatalan.');
  withLock_(function () {
    var r = findOne_('ledger', 'entry_id', String(payload.id || ''));
    if (!r) throw new AppError_('NOT_FOUND', 'Entri tidak ditemukan.');
    update_('ledger', r._row, { void: 'ya', note: cleanText_(r.note + ' [BATAL: ' + reason + ']', 300) });
  });
  audit_(user, 'ledger_void', payload.id, reason);
  return { ok: true };
}

/** adminExportCsv (finance.view): { what: ledger|transactions, preset|from,to } → { filename, csv } */
function handleAdminExportCsv_(payload, user) {
  requirePerm_(user, 'finance.view');
  var range = periodRange_(payload);
  var what = payload.what === 'transactions' ? 'transactions' : 'ledger';
  var cols = what === 'ledger'
    ? ['entry_id', 'date', 'type', 'category', 'module', 'amount', 'ref', 'counterparty', 'note', 'method', 'created_by', 'void']
    : ['trx_id', 'created_at', 'paid_at', 'status', 'email', 'module', 'product_code', 'plan_name', 'qty', 'amount', 'channel', 'mayar_trx_id', 'source'];
  var rows = readAll_(what).filter(function (r) { var t = msOf_(what === 'ledger' ? r.date : r.created_at); return t >= range.from && t <= range.to; });
  var esc = function (v) { v = v instanceof Date ? v.toISOString() : String(v === undefined || v === null ? '' : v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  var csv = [cols.join(',')].concat(rows.map(function (r) { return cols.map(function (c) { return esc(r[c]); }).join(','); })).join('\n');
  audit_(user, 'export_csv', what, { rows: rows.length });
  return { filename: 'primajana-' + what + '-' + dayKey_(range.from || Date.now()) + '_' + dayKey_(range.to) + '.csv', csv: csv };
}

/** adminTransactionsAll (finance.view): daftar transaksi semua modul dengan filter. */
function handleAdminTransactionsAll_(payload, user) {
  requirePerm_(user, 'finance.view');
  var range = periodRange_(payload);
  var q = String(payload.q || '').toLowerCase();
  var list = readAll_('transactions').filter(function (t) {
    var tt = msOf_(t.created_at);
    if (tt < range.from || tt > range.to) return false;
    if (payload.status && t.status !== payload.status) return false;
    if (payload.module && (t.module || 'cpns') !== payload.module) return false;
    if (q && (t.email + ' ' + t.trx_id + ' ' + t.plan_name + ' ' + t.mayar_trx_id).toLowerCase().indexOf(q) < 0) return false;
    return true;
  }).reverse();
  return { transactions: list.slice(0, 500).map(function (t) { var v = publicTrx_(t); v.email = t.email; v.note = t.note; v.mayarTrxId = t.mayar_trx_id; v.source = t.source; return v; }), total: list.length };
}

/** adminResolveReview (finance.edit): { trxId, productCode, email? } — petakan transaksi "review" ke produk lalu proses. */
function handleAdminResolveReview_(payload, user) {
  requirePerm_(user, 'finance.edit');
  var p = productByCode_(payload.productCode);
  if (!p) throw new AppError_('BAD_REQUEST', 'Pilih produk yang benar.');
  var id = withLock_(function () {
    var t = findOne_('transactions', 'trx_id', String(payload.trxId || ''));
    if (!t || t.status !== 'review') throw new AppError_('NOT_FOUND', 'Transaksi tidak ditemukan atau sudah diproses.');
    var email = String(payload.email || t.email || '').toLowerCase();
    var urow = ensureUserByEmail_(email, '', '');
    if (!urow) throw new AppError_('BAD_REQUEST', 'Email pembeli tidak valid.');
    update_('transactions', t._row, {
      user_id: urow.user_id, email: email, plan_id: p.code, plan_name: p.name, product_code: p.code, module: p.module, status: 'pending',
      grants_json: JSON.stringify(p.grants), duration_days: p.durationDays || 0, note: 'dipetakan admin ' + user.email
    });
    return t.trx_id;
  });
  var done = fulfillTransaction_(id, 'admin-review');
  audit_(user, 'resolve_review', id, { product: p.code });
  return { transaction: publicTrx_(done) };
}

/* ================= Unggah file ke Drive (dipakai keuangan, order jasa, konten) ================= */

var UPLOAD_MIME = /^(image\/(png|jpe?g|webp|gif)|application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|presentationml\.presentation|spreadsheetml\.sheet)|application\/vnd\.ms-(excel|powerpoint)|text\/(plain|html|csv)|application\/zip)$/;

function uploadRootFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('UPLOAD_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* buat ulang */ } }
  var f = DriveApp.createFolder('Primajana Super App, Unggahan');
  props.setProperty('UPLOAD_FOLDER_ID', f.getId());
  return f;
}

function subFolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

/**
 * Simpan file base64 ke Drive. file: { name, mime, b64 }. shared=true → bisa dilihat siapa pun yang punya tautan.
 */
function saveUploadToDrive_(file, folderName, shared) {
  var mime = String(file.mime || '').slice(0, 100);
  if (!UPLOAD_MIME.test(mime)) throw new AppError_('BAD_REQUEST', 'Jenis file tidak didukung.');
  var b64 = String(file.b64 || '');
  if (b64.length > 14 * 1024 * 1024) throw new AppError_('BAD_REQUEST', 'Ukuran file maksimal 10 MB.');
  var name = String(file.name || 'file').replace(/[^\w.\- ()]/g, '_').slice(0, 120);
  var blob = Utilities.newBlob(Utilities.base64Decode(b64), mime, Date.now() + '_' + name);
  var f = subFolder_(uploadRootFolder_(), folderName || 'Umum').createFile(blob);
  if (shared) f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { id: f.getId(), name: name, mime: mime, url: 'https://drive.google.com/file/d/' + f.getId() + '/view' };
}
