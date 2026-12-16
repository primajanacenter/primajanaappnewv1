/**
 * Migrate.gs — pindahkan data dari server-server lama ke database super app.
 *
 * Isi Script Property ID spreadsheet LAMA yang ingin dipindah, lalu jalankan fungsinya dari editor:
 *   OLD_CPNS_SPREADSHEET_ID    → migrateSiapCpns()     pengguna, profil, tryout, transaksi, afiliasi, dll.
 *   OLD_MENTOR_SPREADSHEET_ID  → migrateMentoring()    akun klien/mentor (sandi lama tetap berlaku), sesi, saldo
 *   OLD_STATS_SPREADSHEET_ID   → migrateStats()        pengguna & Premium Primajana Stats
 *   OLD_Q_SPREADSHEET_ID       → migrateQ()            pengguna & Premium Primajana Q
 *   OLD_ORDER_SPREADSHEET_ID   → migrateOrders()       order jasa lama (sheet berisi kolom id, jenis, deadline, ...)
 *
 * Semua fungsi aman diulang (data yang sudah ada dilewati). Jalankan dengan urutan di atas.
 * Setelah selesai dan diperiksa, hapus Script Property OLD_*.
 */

function oldRows_(ssId, sheetName) {
  var sh = SpreadsheetApp.openById(ssId).getSheetByName(sheetName);
  if (!sh || sh.getLastRow() < 2) return [];
  var vals = sh.getDataRange().getValues();
  var head = vals[0].map(function (h) { return String(h).trim(); });
  return vals.slice(1).map(function (r) {
    var o = {};
    head.forEach(function (h, i) { var v = r[i]; o[h] = v instanceof Date ? v.toISOString() : v; });
    return o;
  }).filter(function (o) { return Object.keys(o).some(function (k) { return o[k] !== ''; }); });
}

function existingSet_(name, field) {
  var s = {};
  try { readAll_(name).forEach(function (r) { s[String(r[field])] = true; }); } catch (e) { /* abaikan */ }
  return s;
}

/* ================= Siap CPNS ================= */

function migrateSiapCpns() {
  var id = getConfig_('OLD_CPNS_SPREADSHEET_ID');
  var report = {};
  var keyOf = { users: 'user_id', profiles: 'user_id', assessments: 'assessment_id', attempts: 'attempt_id', transactions: 'trx_id', referrals: 'referee_id',
    affiliates: 'user_id', commissions: 'commission_id', payouts: 'payout_id', entitlements: 'ent_id', akbar_events: 'event_id', skd_results: 'user_id',
    mentoring_sessions: 'session_id', consult_slots: 'slot_id', interviews: 'session_id', notif_prefs: 'user_id' };
  var copyAll = ['practice_answers', 'akbar_results', 'consult_messages', 'webhook_log'];
  Object.keys(keyOf).concat(copyAll).forEach(function (name) {
    var rows = oldRows_(id, name);
    if (!rows.length) return;
    var key = keyOf[name];
    var seen = key ? existingSet_(name, key) : {};
    var add = rows.filter(function (r) { return !key || !seen[String(r[key])]; }).map(function (r) {
      if (name === 'users') { r.role = r.role || 'user'; r.status = r.status || 'active'; r.source = r.source || 'siapcpns'; r.email = String(r.email).toLowerCase(); }
      if (name === 'transactions') { r.module = r.module || 'cpns'; r.channel = r.channel || 'in_app'; r.product_code = r.product_code || r.plan_id; }
      return r;
    });
    if (!key && readAll_(name).length) add = [];   // tabel tanpa kunci: salin hanya bila tabel baru masih kosong
    if (add.length) insertMany_(name, add);
    report[name] = add.length;
  });
  // Hak akses dari kolom premium_until / skb_until
  var n = 0;
  withLock_(function () {
    readAll_('users').forEach(function (u) {
      if (u.premium_until && msOf_(u.premium_until) > Date.now()) { grantScopeLocked_(u.user_id, 'cpns.premium', { periodEnd: isoOf_(u.premium_until), source: 'migrasi', ref: 'siapcpns' }); n++; }
      if (u.skb_until && msOf_(u.skb_until) > Date.now()) { grantScopeLocked_(u.user_id, 'cpns.skb', { periodEnd: isoOf_(u.skb_until), source: 'migrasi', ref: 'siapcpns' }); n++; }
    });
    // Pemasukan historis ke buku besar
    readAll_('transactions').forEach(function (t) { if (t.status === 'paid' && !t.ledger_id) { try { recordIncomeLocked_(t); } catch (e) { /* abaikan */ } } });
  });
  report.access = n;
  Logger.log('migrateSiapCpns: ' + JSON.stringify(report));
}

/* ================= Mentoring ================= */

function migrateMentoring() {
  var id = getConfig_('OLD_MENTOR_SPREADSHEET_ID');
  var map = {};   // id lama → user_id baru
  var users = oldRows_(id, 'Users');
  withLock_(function () {
    users.forEach(function (u) {
      var email = String(u.email || '').toLowerCase();
      if (!email) return;
      var row = findOne_('users', 'email', email);
      var role = u.role === 'mentor' ? 'mentor' : 'user';
      if (!row) {
        row = createUserRow_({ email: email, name: u.name, phone: u.phone, picture: u.photoUrl, role: role, status: u.status === 'suspended' ? 'suspended' : 'active',
          source: 'mentoring', pass_hash: u.passHash, salt: u.salt });
      } else {
        var p = {};
        if (!row.pass_hash && u.passHash) { p.pass_hash = u.passHash; p.salt = u.salt; }   // algoritma sandi sama → sandi lama tetap berlaku
        if (role === 'mentor' && row.role === 'user') p.role = 'mentor';
        if (!row.phone && u.phone) p.phone = u.phone;
        if (Object.keys(p).length) row = update_('users', row._row, p);
      }
      if (role === 'mentor') update_('users', row._row, { mentor_status: u.status === 'active' ? 'active' : u.status === 'suspended' ? 'suspended' : 'pending' });
      map[u.id] = row.user_id;
    });
  });
  var mapId = function (v) { return map[v] || v; };
  var mapList = function (v) { return String(v || '').split(',').map(function (x) { return mapId(x.trim()); }).filter(Boolean).join(','); };
  var conv = {
    Mentors: function (r) { r.userId = mapId(r.userId); return r; },
    Orders: function (r) { ['clientId', 'mentorId', 'currentMentorId', 'preferredMentorId'].forEach(function (k) { r[k] = mapId(r[k]); }); r.tried = mapList(r.tried); return r; },
    Messages: function (r) { r.senderId = r.senderId === 'system' ? 'system' : mapId(r.senderId); return r; },
    CreditLedger: function (r) { r.userId = mapId(r.userId); return r; },
    MentorLedger: function (r) { r.mentorId = mapId(r.mentorId); return r; },
    Withdrawals: function (r) { r.mentorId = mapId(r.mentorId); r.processedBy = mapId(r.processedBy); return r; },
    Categories: function (r) { return r; }, Settings: function (r) { return r; }
  };
  var report = { users: Object.keys(map).length };
  _resetMemo_();
  Object.keys(conv).forEach(function (name) {
    var rows = oldRows_(id, name);
    var t = T_(name);
    var have = {}; t.rows().forEach(function (r) { have[String(r[t.cols[0]])] = true; });
    var n = 0;
    rows.forEach(function (r) { var c = conv[name](r); if (have[String(c[t.cols[0]])]) return; t.insert(c); n++; });
    report[name] = n;
  });
  // Pembayaran lama yang disetujui → riwayat transaksi & buku besar
  var pays = oldRows_(id, 'Payments').filter(function (p) { return p.status === 'APPROVED'; });
  var seen = existingSet_('transactions', 'trx_id');
  withLock_(function () {
    pays.forEach(function (p) {
      var tid = 'old_' + p.id;
      if (seen[tid]) return;
      var t = { trx_id: tid, user_id: mapId(p.userId), email: String(p.payerEmail || '').toLowerCase(), plan_id: p.type === 'video' ? 'MENTOR-VIDEO' : 'MENTOR-CHAT',
        plan_name: 'Kredit ' + p.type + ' × ' + p.qty + ' (lama)', amount: Number(p.amount) || 0, status: 'paid', mayar_trx_id: String(p.mayarRef || ''),
        created_at: p.createdAt, paid_at: p.verifiedAt || p.createdAt, processed: 'ya', kind: 'legacy', product_code: p.type === 'video' ? 'MENTOR-VIDEO' : 'MENTOR-CHAT',
        module: 'mentoring', channel: 'legacy', qty: p.qty, source: 'migrasi' };
      insert_('transactions', t);
      try { recordIncomeLocked_(findOne_('transactions', 'trx_id', tid)); } catch (e) { /* abaikan */ }
    });
  });
  report.payments = pays.length;
  Logger.log('migrateMentoring: ' + JSON.stringify(report));
}

/* ================= Primajana Stats & Q ================= */

function migrateStats() { migrateLegacyApp_('stats', getConfig_('OLD_STATS_SPREADSHEET_ID')); }
function migrateQ() { migrateLegacyApp_('q', getConfig_('OLD_Q_SPREADSHEET_ID')); }

function migrateLegacyApp_(app, ssId) {
  var scope = LEGACY_APPS[app];
  var report = { users: 0, premium: 0, payments: 0 };
  var users = oldRows_(ssId, 'pengguna');
  withLock_(function () {
    users.forEach(function (u) {
      var email = String(u.email || '').toLowerCase();
      if (!email) return;
      var row = findOne_('users', 'email', email);
      if (!row) { row = createUserRow_({ email: email, name: u.nama, picture: u.foto, google_sub: String(u.google_id || ''), source: app, status: u.google_id ? 'active' : 'invited' }); report.users++; }
      if (String(u.paket) === 'premium' && msOf_(u.premium_sampai) > Date.now()) {
        grantScopeLocked_(row.user_id, scope, { periodEnd: isoOf_(u.premium_sampai), source: 'migrasi', ref: app });
        report.premium++;
      }
    });
    var seen = existingSet_('transactions', 'mayar_trx_id');
    oldRows_(ssId, 'pembayaran').forEach(function (p) {
      if (String(p.status) !== 'diterapkan' || seen[String(p.id_transaksi)]) return;
      var row = findOne_('users', 'email', String(p.email).toLowerCase());
      var tid = newId_('trx');
      insert_('transactions', { trx_id: tid, user_id: row ? row.user_id : '', email: String(p.email).toLowerCase(), plan_id: String(p.kode_paket), plan_name: String(p.nama_produk || 'Premium ' + app),
        amount: Number(p.jumlah) || 0, status: 'paid', mayar_id: String(p.id_produk || ''), mayar_trx_id: String(p.id_transaksi), created_at: isoOf_(p.waktu), paid_at: isoOf_(p.waktu),
        processed: 'ya', kind: 'legacy', product_code: String(p.kode_paket || '').toUpperCase(), module: app, channel: 'legacy', source: 'migrasi' });
      try { recordIncomeLocked_(findOne_('transactions', 'trx_id', tid)); } catch (e) { /* abaikan */ }
      report.payments++;
    });
    // Statistik kunjungan
    var tot = oldRows_(ssId, 'totals');
    tot.forEach(function (r) {
      var k = String(r.kunci);
      if (['visits', 'visitors', 'shares', 'cites'].indexOf(k) >= 0 && !findAll_('app_counters', 'app', app).some(function (x) { return x.key === k; })) insert_('app_counters', { app: app, key: k, value: Number(r.nilai) || 0, updated_at: nowIso_() });
      if (k === 'since' && r.nilai) setAppSetting_(app + '_since', String(isoOf_(r.nilai)).slice(0, 10), 'tanggal mulai statistik ' + app);
    });
  });
  Logger.log('migrate ' + app + ': ' + JSON.stringify(report));
}

/* ================= Order jasa lama ================= */

function migrateOrders() {
  var id = getConfig_('OLD_ORDER_SPREADSHEET_ID');
  var ss = SpreadsheetApp.openById(id);
  var sheetName = getConfigOptional_('OLD_ORDER_SHEET', '') || (ss.getSheetByName('orders') ? 'orders' : ss.getSheetByName('Orders') ? 'Orders' : ss.getSheets()[0].getName());
  var rows = oldRows_(id, sheetName);
  var pick = function (r, names) { var keys = Object.keys(r); for (var i = 0; i < names.length; i++) { var k = keys.filter(function (x) { return x.toLowerCase() === names[i].toLowerCase(); })[0]; if (k && r[k] !== '') return r[k]; } return ''; };
  var statusMap = function (s) {
    s = String(s || '').toLowerCase();
    if (/selesai|done|complete/.test(s)) return 'selesai';
    if (/revisi/.test(s)) return 'revisi';
    if (/batal|cancel/.test(s)) return 'dibatalkan';
    if (/proses|kerja|progress/.test(s)) return 'dikerjakan';
    return 'baru';
  };
  var seen = existingSet_('service_orders', 'order_id');
  var n = 0;
  withLock_(function () {
    rows.forEach(function (r) {
      var oid = String(pick(r, ['id', 'order_id', 'kode']) || '');
      if (!oid || seen['OLD-' + oid]) return;
      var st = statusMap(pick(r, ['status']));
      var price = Number(String(pick(r, ['biaya', 'nominal', 'harga'])).replace(/[^\d]/g, '')) || 0;
      var o = { order_id: 'OLD-' + oid, user_id: '', email: '', name: '', whatsapp: String(pick(r, ['whatsapp', 'wa', 'no_wa'])).replace(/[^\d]/g, ''),
        service_code: 'LAMA', service_name: String(pick(r, ['jenis', 'jenis_order', 'layanan']) || 'Order lama'), details: String(pick(r, ['catatan', 'keterangan']) || ''),
        deadline: String(isoOf_(pick(r, ['deadline'])) || '').slice(0, 10), price: price, status: st, internal_note: String(pick(r, ['catatanInternal', 'catatan_internal']) || ''),
        created_at: isoOf_(pick(r, ['createdAt', 'created_at', 'tanggal'])) || nowIso_(), updated_at: nowIso_(), paid_at: price ? isoOf_(pick(r, ['createdAt', 'created_at', 'tanggal'])) : '',
        completed_at: st === 'selesai' ? isoOf_(pick(r, ['completedAt', 'completed_at'])) : '' };
      insert_('service_orders', o);
      if (price && st !== 'dibatalkan' && !findOne_('ledger', 'ref', o.order_id)) {
        insert_('ledger', { entry_id: newId_('led'), date: o.paid_at || o.created_at, type: 'income', category: 'Layanan Jasa', module: 'jasa', amount: price, ref: o.order_id,
          counterparty: 'WA ' + o.whatsapp, note: o.service_name + ' (order lama)', method: 'legacy', created_by: 'migrasi', created_at: nowIso_(), void: '' });
      }
      if (['baru', 'dikerjakan', 'revisi'].indexOf(st) >= 0) {
        insert_('cards', { card_id: newId_('card'), board_id: ORDER_BOARD_ID, column: st, title: o.service_name + ' (' + o.order_id + ')', description: o.details,
          due: o.deadline, labels: 'order,lama', priority: 'normal', order: Date.now() + n, checklist_json: '[]', link_type: 'order', link_id: o.order_id, status: 'open',
          created_by: 'migrasi', created_at: nowIso_(), updated_at: nowIso_() });
      }
      n++;
    });
  });
  Logger.log('migrateOrders: ' + n + ' order dari sheet "' + sheetName + '"');
}
