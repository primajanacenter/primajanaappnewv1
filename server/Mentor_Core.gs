/**
 * Mentor_Core.gs — modul Mentoring (chat & video call klien–mentor) di dalam super app.
 * Diporting dari backend "Primajana Mentor" lama. Perubahan utama:
 *   - Akun memakai akun terpadu super app (users). Tidak ada login/daftar terpisah lagi.
 *       klien  = pengguna biasa, mentor = users.role "mentor" (status di users.mentor_status),
 *       admin  = staf dengan izin mentoring.admin.
 *   - Pembelian kredit sesi lewat katalog (MENTOR-CHAT / MENTOR-VIDEO) dan aktif OTOMATIS dari webhook Mayar.
 *   - Notifikasi memakai Push.gs (kotak masuk + push HP terpadu).
 *   - Sheet modul ini diberi awalan "mt_" di database yang sama.
 *
 * Frontend mengirim action dengan awalan "mentor.", mis. { action: "mentor.createOrder", token, data }.
 */

/* ===================== ROUTER MODUL ===================== */

var _mtRoutes = null;
function mtRoutes_() {
  if (_mtRoutes) return _mtRoutes;
  _mtRoutes = {
    ping:              { auth: false, fn: function () { return { time: nowIso_() }; } },
    getPublicConfig:   { auth: false, fn: api_getPublicConfig },
    listMentors:       { auth: false, fn: api_listMentors },
    getMentor:         { auth: false, fn: api_getMentor },
    availableMentors:  { auth: false, fn: api_availableMentors },

    me:                { auth: 'any', fn: api_me },
    registerMentor:    { auth: 'any', write: true, fn: api_registerMentor },
    sync:              { auth: 'any', write: true, fn: api_sync },
    updateAccount:     { auth: 'any', write: true, fn: api_updateAccount },
    uploadFile:        { auth: 'any', fn: api_uploadFile },
    savePushToken:     { auth: 'any', write: true, fn: function (d, user) { return handleSavePushToken_(d, user._core); } },
    getNotifications:  { auth: 'any', fn: api_getNotifications },
    markNotifsRead:    { auth: 'any', write: true, fn: function (d, user) { return handleMarkInboxRead_(d, user._core); } },

    getOrder:          { auth: 'any', fn: api_getOrder },
    getMessages:       { auth: 'any', fn: api_getMessages },
    sendMessage:       { auth: 'any', write: true, fn: api_sendMessage },
    endSession:        { auth: 'any', write: true, fn: api_endSession },
    putSignal:         { auth: 'any', write: true, fn: api_putSignal },

    createOrder:       { auth: ['client'], write: true, fn: api_createOrder },
    cancelOrder:       { auth: ['client', 'mentor'], write: true, fn: api_cancelOrder },
    rateOrder:         { auth: ['client'], write: true, fn: api_rateOrder },
    myOrders:          { auth: ['client', 'mentor'], fn: api_myOrders },
    myWallet:          { auth: ['client'], fn: api_myWallet },
    buyCredits:        { auth: ['client'], fn: api_buyCredits },

    setOnline:         { auth: ['mentor'], write: true, fn: api_setOnline },
    respondOffer:      { auth: ['mentor'], write: true, fn: api_respondOffer },
    getMyMentorProfile:{ auth: ['mentor'], fn: api_getMyMentorProfile },
    updateMentorProfile:{ auth: ['mentor'], write: true, fn: api_updateMentorProfile },
    setAvailability:   { auth: ['mentor'], write: true, fn: api_setAvailability },
    mentorWallet:      { auth: ['mentor'], fn: api_mentorWallet },
    requestWithdraw:   { auth: ['mentor'], write: true, fn: api_requestWithdraw },

    adminOverview:     { auth: ['admin'], fn: api_adminOverview },
    adminMentors:      { auth: ['admin'], fn: api_adminMentors },
    adminUpdateMentor: { auth: ['admin'], write: true, fn: api_adminUpdateMentor },
    adminOrders:       { auth: ['admin'], fn: api_adminOrders },
    adminRefundOrder:  { auth: ['admin'], write: true, fn: api_adminRefundOrder },
    adminPayments:     { auth: ['admin'], fn: api_adminPayments },
    adminWithdrawals:  { auth: ['admin'], fn: api_adminWithdrawals },
    adminProcessWithdraw:{ auth: ['admin'], write: true, fn: api_adminProcessWithdraw },
    adminFinance:      { auth: ['admin'], fn: api_adminFinance },
    adminUsers:        { auth: ['admin'], fn: api_adminUsers },
    adminAdjustCredit: { auth: ['admin'], write: true, fn: api_adminAdjustCredit },
    adminSaveSettings: { auth: ['admin'], write: true, fn: api_adminSaveSettings },
    adminSaveCategory: { auth: ['admin'], write: true, fn: api_adminSaveCategory },
    adminArchive:      { auth: ['admin'], write: true, fn: api_adminArchive }
  };
  return _mtRoutes;
}

/** Dipanggil Router.gs untuk action berawalan "mentor.". */
function mtHandle_(req) {
  var def = Object.prototype.hasOwnProperty.call(mtRoutes_(), req.action) ? mtRoutes_()[req.action] : null;
  if (!def) return { ok: false, error: { code: 'UNKNOWN_ACTION', message: 'Aksi mentoring tidak dikenal.' } };
  var lock = null;
  _resetMemo_();
  try {
    var user = null;
    if (def.auth) user = mtRequireUser_(req.token, def.auth);
    else if (req.token) { try { user = mtUserFromToken_(req.token); } catch (e) { user = null; } }
    if (def.write) {
      lock = LockService.getScriptLock();
      if (!lock.tryLock(20000)) throw AppError('Server sedang sibuk, coba lagi sebentar.', 'BUSY');
      _resetMemo_();
      if (user) { var fresh = T_('Users').get(user.id); if (fresh) { fresh._core = user._core; user = fresh; } }
    }
    var data = def.fn(req.data || {}, user, req);
    if (def.write) SpreadsheetApp.flush();
    return { ok: true, data: data === undefined ? null : data };
  } catch (err) {
    var known = err && (err.isApp || err instanceof AppError_);
    if (!known) { console.error('ERR mentor.' + req.action + ': ' + (err && err.stack || err)); logServerError_('mentor.' + req.action, err); }
    return { ok: false, error: { code: known ? err.code : 'SERVER_ERROR', message: known ? err.message : 'Terjadi kesalahan di server. Coba lagi.' } };
  } finally {
    if (lock) try { lock.releaseLock(); } catch (e) { /* abaikan */ }
  }
}

/* ===================== UTILITAS ===================== */

function AppError(message, code) {
  var e = new Error(message);
  e.isApp = true;
  e.code = code || 'ERROR';
  return e;
}
function fail_(msg, code) { throw AppError(msg, code); }
function ms_(iso) { var t = Date.parse(iso); return isNaN(t) ? 0 : t; }
function bool_(v) { return v === true || v === 'true' || v === 'TRUE' || v === 1 || v === '1'; }
function str_(v, max) { v = v == null ? '' : String(v).trim(); return max ? v.slice(0, max) : v; }
function id_(prefix) { return prefix + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase(); }
function parseJson_(s, def) { if (!s) return def; if (typeof s === 'object') return s; try { return JSON.parse(s); } catch (e) { return def; } }
function emailOk_(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
function list_(s) { return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
function pick_(o, keys) { var r = {}; keys.forEach(function (k) { if (o[k] !== undefined) r[k] = o[k]; }); return r; }

/* ===================== DATABASE (sheet mt_*) ===================== */

var MT_SCHEMA = {
  Settings:     ['key', 'value', 'note'],
  Mentors:      ['userId', 'headline', 'bio', 'categories', 'services', 'education', 'experience', 'achievements',
                 'skills', 'languages', 'city', 'yearsExp', 'linkedin', 'docUrl', 'verified',
                 'bankName', 'bankAccount', 'bankHolder', 'npwp',
                 'isOnline', 'lastSeen', 'availability',
                 'ratingAvg', 'ratingCount', 'sessionsDone', 'offered', 'accepted', 'rejected', 'missed',
                 'consecutiveMissed', 'totalResponseMs', 'approvedAt', 'updatedAt'],
  Categories:   ['id', 'name', 'icon', 'description', 'active', 'sort'],
  Orders:       ['id', 'clientId', 'type', 'categoryId', 'mode', 'scheduledAt', 'topic', 'preferredMentorId',
                 'status', 'currentMentorId', 'offerAt', 'attempts', 'tried', 'mentorId',
                 'acceptedAt', 'startAt', 'endAt', 'completedAt', 'endedBy',
                 'price', 'mentorShare', 'platformShare', 'rating', 'review', 'ratedAt',
                 'failReason', 'reminded', 'createdAt', 'updatedAt'],
  Messages:     ['id', 'orderId', 'senderId', 'kind', 'text', 'fileUrl', 'fileName', 'createdAt'],
  CreditLedger: ['id', 'userId', 'type', 'delta', 'reason', 'refId', 'note', 'createdAt'],
  MentorLedger: ['id', 'mentorId', 'kind', 'amount', 'refId', 'note', 'createdAt'],
  Withdrawals:  ['id', 'mentorId', 'amount', 'pph', 'net', 'bankInfo', 'status', 'transferRef', 'note',
                 'createdAt', 'processedAt', 'processedBy']
};

var _mtTables = {};
var _settings = null;
function _resetMemo_() { _mtTables = {}; _settings = null; try { resetMemo_(); } catch (e) { /* abaikan */ } }

function ss_() { return db_(); }

function T_(name) {
  if (name === 'Users') return MT_USERS;
  if (!_mtTables[name]) _mtTables[name] = new MtTable_(name);
  return _mtTables[name];
}

function MtTable_(name) {
  this.name = name;
  this.cols = MT_SCHEMA[name];
  this.sh = ss_().getSheetByName('mt_' + name);
  if (!this.sh) fail_('Sheet "mt_' + name + '" tidak ditemukan. Jalankan setupSheets().', 'SETUP');
  this._rows = null;
}
MtTable_.prototype._obj = function (vals, rowNum) {
  var o = { _row: rowNum };
  for (var i = 0; i < this.cols.length; i++) {
    var v = vals[i];
    if (v instanceof Date) v = v.toISOString();
    o[this.cols[i]] = v;
  }
  return o;
};
MtTable_.prototype.rows = function () {
  if (this._rows) return this._rows;
  var n = this.sh.getLastRow();
  if (n < 2) { this._rows = []; return this._rows; }
  var self = this;
  var vals = this.sh.getRange(2, 1, n - 1, this.cols.length).getValues();
  this._rows = vals.map(function (r, i) { return self._obj(r, i + 2); }).filter(function (o) { return o[self.cols[0]] !== ''; });
  return this._rows;
};
MtTable_.prototype.filter = function (fn) { return this.rows().filter(fn); };
MtTable_.prototype.find = function (fn) { var r = this.rows().filter(fn); return r[0] || null; };
MtTable_.prototype.get = function (id) {
  if (id === '' || id == null) return null;
  var c0 = this.cols[0];
  if (this._rows) return this.find(function (r) { return String(r[c0]) === String(id); });
  return this.findBy(c0, id)[0] || null;
};
MtTable_.prototype.findBy = function (col, value) {
  if (this._rows) return this.filter(function (r) { return String(r[col]) === String(value); });
  var ci = this.cols.indexOf(col) + 1;
  var n = this.sh.getLastRow();
  if (n < 2 || ci < 1) return [];
  var self = this;
  var cells = this.sh.getRange(2, ci, n - 1, 1).createTextFinder(String(value)).matchEntireCell(true).findAll();
  return cells.map(function (c) { var r = c.getRow(); return self._obj(self.sh.getRange(r, 1, 1, self.cols.length).getValues()[0], r); });
};
MtTable_.prototype.insert = function (obj) {
  var row = this.cols.map(function (c) { return cell_(obj[c]); });
  this.sh.appendRow(row);
  var rec = { _row: this.sh.getLastRow() };
  this.cols.forEach(function (c) { rec[c] = obj[c] === undefined || obj[c] === null ? '' : obj[c]; });
  if (this._rows) this._rows.push(rec);
  return rec;
};
MtTable_.prototype.update = function (rec, patch) {
  Object.assign(rec, patch || {});
  var row = this.cols.map(function (c) { return cell_(rec[c]); });
  this.sh.getRange(rec._row, 1, 1, this.cols.length).setValues([row]);
  return rec;
};

/** Mengamankan nilai sebelum ditulis ke Sheets (mencegah formula injection & konversi otomatis). */
function cell_(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'boolean' || typeof v === 'number') return v;
  if (typeof v === 'object') v = JSON.stringify(v);
  v = String(v);
  if (/^[=+\-@\d]/.test(v)) return "'" + v;
  return v;
}

/* ===================== ADAPTER PENGGUNA (users terpadu ↔ objek mentoring) ===================== */

function mtRoleOf_(row) {
  var core = toUser_(row, false);
  if (isStaff_(core) && can_(core, 'mentoring.admin', 'mentoring')) return 'admin';
  if (String(row.role) === 'mentor') return 'mentor';
  return 'client';
}

function mtUserObj_(row) {
  if (!row) return null;
  var role = mtRoleOf_(row);
  var status = row.status === 'suspended' ? 'suspended' : role === 'mentor' ? (row.mentor_status || 'pending') : 'active';
  return {
    _row: row._row, id: row.user_id, role: role, name: row.name || row.email, email: row.email, phone: row.phone || '',
    status: status, photoUrl: row.picture || '', createdAt: isoOf_(row.created_at), lastLoginAt: isoOf_(row.last_login_at)
  };
}

var MT_USERS = {
  _cache: null,
  rows: function () {
    if (!this._cache || this._cache._at !== _mtTables) { this._cache = readAll_('users').map(mtUserObj_); this._cache._at = _mtTables; }
    return this._cache;
  },
  filter: function (fn) { return this.rows().filter(fn); },
  find: function (fn) { return this.rows().filter(fn)[0] || null; },
  get: function (id) { if (!id) return null; return mtUserObj_(findOne_('users', 'user_id', id)); },
  findBy: function (col, value) {
    if (col === 'email') { var r = findOne_('users', 'email', String(value).toLowerCase()); return r ? [mtUserObj_(r)] : []; }
    return this.filter(function (u) { return String(u[col]) === String(value); });
  },
  update: function (u, patch) {
    var p = {};
    if (patch.name !== undefined) p.name = cleanText_(patch.name, 120);
    if (patch.phone !== undefined) p.phone = cleanText_(patch.phone, 20);
    if (patch.photoUrl !== undefined) p.picture = cleanText_(patch.photoUrl, 500);
    if (patch.lastLoginAt !== undefined) p.last_login_at = patch.lastLoginAt;
    if (patch.status !== undefined) {
      if (patch.status === 'suspended') p.status = 'suspended';
      else if (u.role === 'mentor') { p.mentor_status = patch.status; p.status = 'active'; }
      else p.status = patch.status;
    }
    if (patch.role !== undefined) p.role = patch.role === 'client' ? 'user' : patch.role;
    var row = findOne_('users', 'user_id', u.id);
    if (row && Object.keys(p).length) update_('users', row._row, p);
    Object.assign(u, patch);
    this._cache = null;
    return u;
  },
  insert: function () { fail_('Akun dibuat lewat login super app.'); }
};

/* ===================== AUTENTIKASI ===================== */

function mtUserFromToken_(token) {
  var core = verifyUser_(token);
  var u = mtUserObj_(findOne_('users', 'user_id', core.userId));
  u._core = core;
  return u;
}

function mtRequireUser_(token, auth) {
  var u;
  try { u = mtUserFromToken_(token); } catch (e) { fail_('Sesi login berakhir. Silakan masuk lagi.', 'AUTH'); }
  if (u.status === 'suspended') fail_('Akun Anda dinonaktifkan. Hubungi admin.', 'FORBIDDEN');
  if (Array.isArray(auth) && auth.indexOf(u.role) < 0) fail_('Anda tidak punya akses untuk fitur ini.', 'FORBIDDEN');
  return u;
}

function mtPublicUser_(u) {
  return u ? { id: u.id, role: u.role, name: u.name, email: u.email, phone: u.phone, status: u.status, photoUrl: u.photoUrl } : null;
}

function api_me(d, user) {
  var r = { user: mtPublicUser_(user) };
  r.credits = creditBalance_(user.id);
  if (user.role === 'mentor') r.mentor = mentorPublic_(T_('Mentors').get(user.id), user, true);
  return r;
}

function api_updateAccount(d, user) {
  var patch = {};
  if (d.name !== undefined) { var n = str_(d.name, 80); if (n.length < 2) fail_('Nama terlalu pendek.'); patch.name = n; }
  if (d.phone !== undefined) { var p = str_(d.phone, 20); if (p && !/^[0-9+ ]{8,20}$/.test(p)) fail_('Nomor HP tidak valid.'); patch.phone = p; }
  if (d.photoUrl !== undefined) patch.photoUrl = str_(d.photoUrl, 500);
  T_('Users').update(user, patch);
  return mtPublicUser_(user);
}

/* ===================== PENGATURAN ===================== */

var DEFAULT_SETTINGS = {
  app_name: ['Primajana Mentor', 'Nama aplikasi'],
  price_chat: [50000, 'Cadangan harga sesi chat bila produk MENTOR-CHAT tidak ada (harga utama di sheet products)'],
  price_video: [100000, 'Cadangan harga sesi video bila produk MENTOR-VIDEO tidak ada'],
  mentor_share_pct: [70, 'Persentase bagian mentor (sisanya untuk Primajana)'],
  offer_timeout_sec: [30, 'Batas waktu mentor merespons permintaan (detik)'],
  max_attempts: [3, 'Berapa mentor dicoba sebelum pesanan gagal'],
  session_minutes: [60, 'Durasi satu sesi (menit)'],
  min_withdraw: [100000, 'Minimum penarikan saldo mentor (Rp)'],
  pph_rate_pct: [2.5, 'Tarif potongan PPh 21 atas honor (%), konfirmasi ke konsultan pajak'],
  mentor_auto_approve: [false, 'true = mentor baru langsung aktif, false = perlu verifikasi admin'],
  cancel_hours_before: [2, 'Pesanan terjadwal bisa dibatalkan paling lambat X jam sebelum mulai'],
  timezone: ['Asia/Makassar', 'Zona waktu jadwal mentor'],
  support_whatsapp: ['', 'Nomor WhatsApp bantuan (format 628xxx)']
};

function settings_() {
  if (_settings) return _settings;
  var cache = CacheService.getScriptCache();
  var c = cache.get('mt_settings');
  if (c) { _settings = JSON.parse(c); return _settings; }
  var s = {};
  Object.keys(DEFAULT_SETTINGS).forEach(function (k) { s[k] = DEFAULT_SETTINGS[k][0]; });
  T_('Settings').rows().forEach(function (r) {
    if (!r.key) return;
    var v = r.value;
    var def = DEFAULT_SETTINGS[r.key] ? DEFAULT_SETTINGS[r.key][0] : undefined;
    if (typeof def === 'number') v = num_(v);
    else if (typeof def === 'boolean') v = bool_(v);
    else v = v === '' || v == null ? '' : String(v);
    s[r.key] = v;
  });
  cache.put('mt_settings', JSON.stringify(s), 120);
  _settings = s;
  return s;
}

/** Harga sesi: dari katalog terpadu (MENTOR-CHAT / MENTOR-VIDEO), cadangan dari pengaturan modul. */
function price_(type) {
  var p = productByCode_(type === 'video' ? 'MENTOR-VIDEO' : 'MENTOR-CHAT');
  if (p && p.price > 0) return p.price;
  var s = settings_();
  return type === 'video' ? num_(s.price_video) : num_(s.price_chat);
}

/* ===================== KONFIGURASI PUBLIK ===================== */

function api_getPublicConfig(d, user) {
  var s = settings_();
  var r = {
    appName: s.app_name,
    prices: { chat: price_('chat'), video: price_('video') },
    products: { chat: 'MENTOR-CHAT', video: 'MENTOR-VIDEO' },
    offerTimeoutSec: num_(s.offer_timeout_sec), maxAttempts: num_(s.max_attempts), sessionMinutes: num_(s.session_minutes),
    minWithdraw: num_(s.min_withdraw), mentorSharePct: num_(s.mentor_share_pct), pphRatePct: num_(s.pph_rate_pct),
    cancelHoursBefore: num_(s.cancel_hours_before), timezone: s.timezone, supportWhatsapp: s.support_whatsapp,
    mentorAutoApprove: bool_(s.mentor_auto_approve), categories: categories_(true)
  };
  if (user && user.role === 'admin') r.allCategories = categories_(false);
  return r;
}

function categories_(activeOnly) {
  return T_('Categories').rows()
    .filter(function (c) { return !activeOnly || bool_(c.active); })
    .sort(function (a, b) { return num_(a.sort) - num_(b.sort); })
    .map(function (c) { return { id: c.id, name: c.name, icon: c.icon, description: c.description, active: bool_(c.active), sort: num_(c.sort) }; });
}

/* ===================== UNGGAH FILE ===================== */

function api_uploadFile(d, user) {
  if (d.orderId) orderForUser_(d.orderId, user);
  var f = saveUploadToDrive_({ name: d.name, mime: d.mime, b64: d.b64 }, 'Mentoring', true);
  return { id: f.id, name: f.name, mime: f.mime, url: f.url, imgUrl: /^image\//.test(f.mime) ? 'https://lh3.googleusercontent.com/d/' + f.id + '=w800' : '' };
}

/* ===================== NOTIFIKASI (lewat Push.gs) ===================== */

function notify_(userId, title, body, link, opt) {
  if (!userId) return;
  var path = link ? (String(link).charAt(0) === '#' ? '/mentoring/' + link : link) : '/mentoring/';
  try { pushNotify_(userId, title, body, path, { urgent: opt && opt.urgent, tag: opt && opt.orderId }); } catch (e) { console.warn('notify gagal: ' + e); }
}

function admins_() {
  return readAll_('users').map(function (r) { return mtUserObj_(r); }).filter(function (u) { return u.role === 'admin'; });
}

function api_getNotifications(d, user) {
  return handleGetInbox_({}, user._core).items.map(function (n) {
    return { id: n.id, title: n.title, body: n.body, link: String(n.link || '').replace(/^\/mentoring\//, ''), read: n.read, createdAt: n.createdAt };
  });
}

/** Beli kredit: arahkan ke checkout katalog (tagihan Mayar otomatis). { type: chat|video, qty } */
function api_buyCredits(d, user) {
  var code = d.type === 'video' ? 'MENTOR-VIDEO' : 'MENTOR-CHAT';
  return handleCheckoutProduct_({ code: code, qty: d.qty }, user._core);
}

/** Dipakai Access.gs saat pembelian kredit lunas. */
function mtAddCredit_(userId, type, delta, reason, refId, note) {
  addCredit_(userId, type, delta, reason, refId, note);
  try { notify_(userId, 'Kredit konsultasi bertambah', delta + ' kredit ' + (type === 'video' ? 'video call' : 'chat') + ' siap dipakai.', '#/home'); } catch (e) { /* abaikan */ }
}

/* ===================== SETUP ===================== */

var DEFAULT_CATEGORIES = [
  ['lomba', 'Lomba dan kompetisi', 'trophy', 'Persiapan lomba karya tulis, debat, bisnis, dan kompetisi lainnya'],
  ['beasiswa', 'Beasiswa', 'graduation', 'Strategi beasiswa dalam dan luar negeri, esai, wawancara'],
  ['pendanaan', 'Pendanaan dan hibah', 'coins', 'Proposal hibah, pendanaan riset, dan program pemerintah'],
  ['karier', 'Karier', 'briefcase', 'CV, LinkedIn, wawancara kerja, dan pengembangan karier'],
  ['studi-lanjut', 'Studi lanjut', 'book', 'Pemilihan kampus, LoA, dan persiapan S2/S3'],
  ['bisnis', 'Bisnis dan startup', 'bulb', 'Model bisnis, pitching, dan pengembangan usaha'],
  ['cpns', 'CPNS & ASN', 'flag', 'Strategi SKD/SKB dan formasi CPNS']
];

function setupMentoringSheets_(ss) {
  Object.keys(MT_SCHEMA).forEach(function (name) {
    var sh = ss.getSheetByName('mt_' + name) || ss.insertSheet('mt_' + name);
    var cols = MT_SCHEMA[name];
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#163e72').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  });
  _resetMemo_();
  var st = T_('Settings');
  Object.keys(DEFAULT_SETTINGS).forEach(function (k) {
    if (!st.find(function (r) { return r.key === k; })) st.insert({ key: k, value: DEFAULT_SETTINGS[k][0], note: DEFAULT_SETTINGS[k][1] });
  });
  var cat = T_('Categories');
  if (!cat.rows().length) DEFAULT_CATEGORIES.forEach(function (c, i) { cat.insert({ id: c[0], name: c[1], icon: c[2], description: c[3], active: true, sort: i + 1 }); });
  CacheService.getScriptCache().remove('mt_settings');
}

function mentoringArchive() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(60000)) return;
  try { _resetMemo_(); Logger.log(JSON.stringify(archiveOld_(90))); } finally { lock.releaseLock(); }
}
