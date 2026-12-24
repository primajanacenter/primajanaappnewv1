/**
 * Db.gs — helper akses Google Spreadsheet sebagai database.
 *
 * Aturan:
 *  - Baris 1 setiap sheet = nama kolom (lihat SCHEMA di bawah dan docs/sheet-schema.md).
 *  - Semua penulisan lewat insert_/update_ dan dibungkus withLock_() bila ada risiko bentrok.
 *  - Pencarian memakai TextFinder pada satu kolom agar tidak membaca seluruh sheet.
 */

/** Struktur kolom tiap sheet di database utama (SPREADSHEET_ID). */
var SCHEMA = {
  users: [
    'user_id', 'email', 'name', 'picture', 'phone', 'plan', 'premium_until',
    'mayar_member_id', 'created_at', 'last_login_at', 'ref_code',
    // Fase 14: Premium SKB & instansi pilihan
    'skb_until', 'skb_instansi',
    // Super app: peran, status akun, login email/sandi, mentor
    'role', 'modules', 'status', 'pass_hash', 'salt', 'google_sub', 'session_ver', 'mentor_status', 'source', 'note'
  ],
  profiles: [
    'user_id', 'education', 'major', 'target_formation', 'target_province', 'test_date',
    'target_type', 'minutes_per_day', 'days_per_week', 'reminder_time', 'updated_at'
  ],
  assessments: [
    'assessment_id', 'user_id', 'version', 'total', 'level_id', 'alur', 'dokumen',
    'kemampuan', 'waktu', 'duration_sec', 'answers_json', 'source', 'created_at'
  ],
  waitlist: ['email', 'source', 'created_at'],
  attempts: [
    'attempt_id', 'user_id', 'package_id', 'type', 'status', 'started_at', 'ends_at', 'submitted_at',
    'twk', 'tiu', 'tkp', 'total', 'passed_twk', 'passed_tiu', 'passed_tkp', 'passed_all',
    'answered', 'correct_json', 'topic_json', 'answers_json', 'duration_sec', 'finish_mode', 'event_id'
  ],
  practice_answers: [
    'user_id', 'date', 'question_id', 'package_id', 'topic_id', 'subtest', 'answer', 'points', 'answered_at'
  ],
  // Fase 5: pembayaran (paket Premium kini di sheet products)
  transactions: [
    'trx_id', 'user_id', 'email', 'plan_id', 'plan_name', 'duration_days', 'amount', 'status',
    'mayar_id', 'mayar_trx_id', 'payment_url', 'created_at', 'expires_at', 'paid_at', 'processed',
    'premium_until', 'source', 'note', 'ref_code', 'discount',
    // Fase 13: pembelian satuan. kind kosong/"premium" = langganan Premium.
    'kind', 'ref_id',
    // Super app: katalog terpadu
    'product_code', 'module', 'channel', 'qty', 'mayar_product_id', 'grants_json', 'ledger_id'
  ],
  webhook_log: ['received_at', 'event', 'trx_id', 'mayar_ref', 'result', 'raw_json'],
  // Fase 7: Tryout Akbar
  akbar_events: ['event_id', 'package_id', 'title', 'opens_at', 'closes_at', 'results_at', 'status', 'participants', 'created_at'],
  akbar_results: [
    'event_id', 'user_id', 'attempt_id', 'rank', 'total', 'twk', 'tiu', 'tkp', 'passed_all', 'percentile',
    'duration_sec', 'province', 'province_rank', 'province_total', 'education', 'display_name', 'published_at'
  ],
  loadtest_log: ['at', 'probe_id', 'note'],
  // Fase 8: pasca-SKD & referral
  skd_results: [
    'user_id', 'test_date', 'twk', 'tiu', 'tkp', 'total', 'passed_all', 'formation', 'skb_date',
    'created_at', 'updated_at'
  ],
  referrals: ['referee_id', 'referrer_id', 'code', 'status', 'trx_id', 'bonus_days', 'created_at', 'rewarded_at'],
  // Fase 9: operasional
  error_log: ['at', 'kind', 'action', 'code', 'message', 'detail', 'page', 'ua'],
  metrics_daily: [
    'date', 'users_total', 'new_users', 'active_7d', 'premium_active', 'paid_trx', 'revenue', 'revenue_30d',
    'attempts', 'practice', 'skd_results', 'referrals_rewarded', 'errors_24h'
  ],
  // Fase 10: pengingat email
  notif_prefs: ['user_id', 'daily', 'akbar', 'premium', 'token', 'created_at', 'updated_at'],
  notif_log: ['at', 'user_id', 'kind', 'key', 'status'],
  // Fase 13: produk satuan, mentoring, konsultasi
  entitlements: ['ent_id', 'user_id', 'kind', 'ref_id', 'trx_id', 'status', 'created_at', 'note'],
  mentoring_sessions: [
    'session_id', 'title', 'subtest', 'description', 'starts_at', 'ends_at', 'price', 'capacity',
    'zoom_url', 'zoom_passcode', 'status', 'recording_url', 'recording_price', 'recording_status', 'created_at'
  ],
  consult_slots: [
    'slot_id', 'starts_at', 'ends_at', 'consultant_name', 'consultant_email', 'price', 'status',
    'booked_by', 'trx_id', 'note', 'created_at'
  ],
  consult_messages: ['msg_id', 'slot_id', 'sender', 'user_id', 'text', 'at'],
  access_log: ['at', 'user_id', 'kind', 'ref_id', 'ua'],
  // Fase 14: latihan wawancara SKB
  interviews: ['session_id', 'user_id', 'instansi', 'status', 'started_at', 'submitted_at', 'q_ids', 'score', 'band', 'mode', 'detail_json'],
  // Fase 15: affiliate berkomisi
  affiliates: [
    'user_id', 'name', 'email', 'phone', 'status', 'rate_pct', 'method', 'provider', 'account_no', 'account_name',
    'channel', 'applied_at', 'approved_at', 'admin_note'
  ],
  commissions: [
    'commission_id', 'affiliate_id', 'referee_id', 'trx_id', 'kind', 'product', 'amount', 'rate_pct', 'commission',
    'status', 'created_at', 'available_at', 'payout_id', 'note'
  ],
  payouts: [
    'payout_id', 'affiliate_id', 'email', 'name', 'phone', 'gross', 'fee', 'net', 'count', 'status', 'requested_at',
    'method', 'provider', 'account_no', 'account_name', 'processed_at', 'processed_by', 'paid_via', 'ref_no', 'admin_note'
  ],

  /* ===================== SUPER APP ===================== */
  // Katalog produk terpadu (semua modul). grants_json = hak yang diberikan, lihat Catalog.gs.
  products: [
    'code', 'module', 'name', 'description', 'type', 'billing', 'price', 'price_before', 'duration_days', 'grants_json',
    'mayar_product_id', 'mayar_tier_id', 'mayar_link', 'badge', 'status', 'order', 'qty_max', 'created_at', 'updated_at'
  ],
  // Hak akses per lingkup (scope), satu baris per pengguna × scope. access_until sudah termasuk masa tenggang.
  access: ['user_id', 'scope', 'period_end', 'access_until', 'source', 'ref', 'product_code', 'updated_at', 'created_at'],
  // Langganan membership Mayar (diperbarui oleh webhook & sinkronisasi harian).
  subscriptions: [
    'sub_id', 'user_id', 'email', 'product_code', 'mayar_product_id', 'mayar_member_id', 'mayar_tier_id', 'status',
    'period_end', 'access_until', 'last_event', 'last_synced_at', 'created_at', 'updated_at'
  ],
  // Buku besar keuangan: pemasukan otomatis dari transaksi lunas, pengeluaran & pencairan dicatat admin.
  ledger: [
    'entry_id', 'date', 'type', 'category', 'module', 'amount', 'ref', 'counterparty', 'note', 'method', 'attachment_url',
    'created_by', 'created_at', 'void'
  ],
  /* ===================== PORTAL (tampilan baru) ===================== */
  // Isi setiap fitur di beranda (Konsultan, Pendampingan, Review, Event, Produk, Pelatihan, Kolaborasi, Disewa, Kids, Program Sekolah,
  // Pengembangan & Pengujian, Komunitas). Dikelola admin di Dashboard → Fitur & layanan.
  portal_items: [
    'item_id', 'feature', 'category', 'name', 'subtitle', 'description', 'price', 'price_unit', 'price_label', 'badge', 'tags', 'bullets',
    'illus', 'image_url', 'tone', 'action', 'link', 'cta', 'wa_text', 'location', 'mode', 'starts_at', 'ends_at', 'featured', 'status', 'order',
    'created_at', 'updated_at'
  ],
  // Permintaan/pengajuan dari aplikasi (tombol Pesan/Order WA, formulir Kolaborasi, Sewa, Kids, Program Sekolah, Pengembangan, relawan).
  portal_requests: [
    'request_id', 'user_id', 'email', 'name', 'whatsapp', 'feature', 'item_id', 'item_name', 'price', 'details_json', 'status', 'amount_paid',
    'admin_note', 'handled_by', 'commission_id', 'ledger_id', 'created_at', 'updated_at'
  ],
  // Info peluang (lomba, beasiswa, magang, call for paper, lowongan) kiriman pengguna, tayang setelah disetujui admin.
  opportunities: [
    'opp_id', 'user_id', 'email', 'author', 'type', 'title', 'organizer', 'level', 'target', 'deadline', 'event_date', 'fee', 'mode', 'detail_json',
    'description', 'link', 'contact', 'poster_url', 'poster_id', 'status', 'reject_reason', 'reviewed_by', 'reviewed_at', 'created_at', 'updated_at'
  ],
  bookmarks: ['user_id', 'kind', 'ref_id', 'created_at'],
  // Kebutuhan penelitian (responden, informan, peserta FGD): bayar lewat Mayar, tayang setelah disetujui admin.
  research_posts: [
    'post_id', 'user_id', 'email', 'kind', 'title', 'researcher', 'purpose', 'needed', 'age_range', 'profile', 'domicile', 'criteria', 'method',
    'link', 'starts_at', 'ends_at', 'duration', 'incentive', 'consent_url', 'price', 'trx_id', 'status', 'reject_reason', 'reviewed_by',
    'reviewed_at', 'paid_at', 'joined', 'created_at', 'updated_at'
  ],
  research_joins: ['post_id', 'user_id', 'created_at'],
  research_profiles: ['user_id', 'status', 'age', 'domicile', 'updated_at'],
  // Pengingat "Ingatkan Saya"/"Kabari Saya" per fitur (event, pelatihan, komunitas).
  reminders: ['user_id', 'feature', 'created_at'],

  // Order jasa (konsultan, layanan, review, press).
  service_orders: [
    'order_id', 'user_id', 'email', 'name', 'whatsapp', 'service_code', 'service_name', 'details', 'deadline', 'price',
    'status', 'trx_id', 'card_id', 'assignee_id', 'files_json', 'result_url', 'internal_note', 'created_at', 'updated_at',
    'paid_at', 'completed_at', 'source', 'paid_amount', 'client_paid'
  ],
  // Manajemen proyek ala Trello/Asana.
  boards: ['board_id', 'name', 'module', 'description', 'columns_json', 'members', 'status', 'order', 'created_by', 'created_at'],
  cards: [
    'card_id', 'board_id', 'column', 'title', 'description', 'assignee_id', 'due', 'labels', 'priority', 'order',
    'checklist_json', 'link_type', 'link_id', 'status', 'created_by', 'created_at', 'updated_at'
  ],
  card_comments: ['comment_id', 'card_id', 'user_id', 'text', 'created_at'],
  // Kelas & konten (TKA, LPDP, SKD, dan kelas baru dari dashboard).
  courses: [
    'course_id', 'module', 'title', 'description', 'scope', 'alt_scopes', 'base_path', 'sections', 'cover_url',
    'product_code', 'status', 'order', 'updated_at', 'created_at'
  ],
  lessons: [
    'lesson_id', 'course_id', 'section', 'title', 'kind', 'access', 'order', 'file_id', 'body', 'status', 'version',
    'updated_by', 'updated_at', 'created_at'
  ],
  content_revisions: ['rev_id', 'lesson_id', 'version', 'file_id', 'note', 'created_by', 'created_at'],
  lesson_progress: ['user_id', 'lesson_id', 'course_id', 'status', 'score', 'updated_at'],
  // Notifikasi (push HP + kotak masuk di aplikasi).
  push_tokens: ['token', 'user_id', 'ua', 'updated_at'],
  notifications: ['notif_id', 'user_id', 'title', 'body', 'link', 'read', 'created_at'],
  // Jejak tindakan admin.
  audit_log: ['at', 'user_id', 'email', 'action', 'target', 'detail'],
  // Kompatibilitas Primajana Stats & Q (aktivitas & statistik kunjungan).
  app_activity: ['at', 'app', 'email', 'type', 'detail'],
  app_counters: ['app', 'key', 'value', 'updated_at'],
  // Pengaturan aplikasi yang bisa diubah dari dashboard (kunci–nilai).
  settings: ['key', 'value', 'note', 'updated_at']
};

/** Struktur sheet di file BANK SOAL (QUESTIONS_SPREADSHEET_ID). Hanya bisa dibaca server. */
var QSCHEMA = {
  packages: [
    'package_id', 'title', 'type', 'description', 'duration_min', 'pg_twk', 'pg_tiu', 'pg_tkp',
    'free_attempts', 'status', 'order', 'instansi'
  ],
  questions: [
    'question_id', 'package_id', 'number', 'subtest', 'topic_id', 'level', 'text', 'context',
    'option_a', 'option_b', 'option_c', 'option_d', 'option_e', 'answer',
    'score_a', 'score_b', 'score_c', 'score_d', 'score_e', 'explanation', 'status', 'source'
  ]
};

var _ssCache = null;
var _qsCache = null;

function db_() {
  if (!_ssCache) _ssCache = SpreadsheetApp.openById(getConfig_('SPREADSHEET_ID'));
  return _ssCache;
}

function qdb_() {
  if (!_qsCache) _qsCache = SpreadsheetApp.openById(getConfig_('QUESTIONS_SPREADSHEET_ID'));
  return _qsCache;
}

function sheet_(name) {
  var isQ = QSCHEMA.hasOwnProperty(name);
  var sh = (isQ ? qdb_() : db_()).getSheetByName(name);
  if (!sh) {
    throw new AppError_('CONFIG_MISSING', 'Sheet "' + name + '" belum ada. Jalankan ' + (isQ ? 'setupQuestionSheets()' : 'setupSheets()') + '.');
  }
  return sh;
}

function headers_(name) {
  return SCHEMA[name] || QSCHEMA[name];
}

/** Baca semua baris sebuah sheet sebagai array objek (untuk sheet kecil/menengah). */
function readAll_(name) {
  var sh = sheet_(name);
  var last = sh.getLastRow();
  if (last < 2) return [];
  var h = headers_(name);
  var values = sh.getRange(2, 1, last - 1, h.length).getValues();
  return values.map(function (v, i) { return rowToObj_(name, v, i + 2); });
}

/** Semua baris dengan nilai persis di satu kolom (memakai TextFinder). */
function findAll_(name, field, value) {
  if (!value) return [];
  var sh = sheet_(name);
  var last = sh.getLastRow();
  if (last < 2) return [];
  var h = headers_(name);
  var col = h.indexOf(field) + 1;
  var cells = sh.getRange(2, col, last - 1, 1)
    .createTextFinder(String(value)).matchEntireCell(true).matchCase(true).findAll();
  return cells.map(function (c) {
    var r = c.getRow();
    return rowToObj_(name, sh.getRange(r, 1, 1, h.length).getValues()[0], r);
  });
}

/** Ubah satu baris (array) menjadi objek sesuai header. */
function rowToObj_(name, values, rowIndex) {
  var h = headers_(name);
  var o = { _row: rowIndex };
  for (var i = 0; i < h.length; i++) o[h[i]] = values[i] === undefined ? '' : values[i];
  return o;
}

/** Cari satu baris berdasarkan nilai persis di satu kolom. Mengembalikan objek atau null. */
function findOne_(name, field, value) {
  if (value === null || value === undefined || value === '') return null;
  var sh = sheet_(name);
  var last = sh.getLastRow();
  if (last < 2) return null;
  var col = headers_(name).indexOf(field) + 1;
  if (col < 1) throw new Error('Kolom ' + field + ' tidak ada di ' + name);
  var cell = sh.getRange(2, col, last - 1, 1)
    .createTextFinder(String(value))
    .matchEntireCell(true)
    .matchCase(true)
    .findNext();
  if (!cell) return null;
  var r = cell.getRow();
  var values = sh.getRange(r, 1, 1, headers_(name).length).getValues()[0];
  return rowToObj_(name, values, r);
}

/** Cari baris TERAKHIR (terbaru) dengan nilai persis di satu kolom. */
function findLast_(name, field, value) {
  if (!value) return null;
  var sh = sheet_(name);
  var last = sh.getLastRow();
  if (last < 2) return null;
  var col = headers_(name).indexOf(field) + 1;
  var cells = sh.getRange(2, col, last - 1, 1)
    .createTextFinder(String(value))
    .matchEntireCell(true)
    .matchCase(true)
    .findAll();
  if (!cells.length) return null;
  var r = cells[cells.length - 1].getRow();
  var values = sh.getRange(r, 1, 1, headers_(name).length).getValues()[0];
  return rowToObj_(name, values, r);
}

/** Tambah baris baru dari objek. Kolom yang tidak ada di objek dibiarkan kosong. */
function insert_(name, obj) {
  if (name === 'practice_answers' && typeof _memo !== 'undefined') delete _memo['ph:' + obj.user_id];
  var h = headers_(name);
  var row = h.map(function (k) { return obj[k] === undefined || obj[k] === null ? '' : obj[k]; });
  sheet_(name).appendRow(row);
  return obj;
}

/** Tambah banyak baris sekaligus (satu kali tulis). */
function insertMany_(name, objs) {
  if (!objs.length) return 0;
  var h = headers_(name);
  var sh = sheet_(name);
  var rows = objs.map(function (obj) { return h.map(function (k) { return obj[k] === undefined || obj[k] === null ? '' : obj[k]; }); });
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, h.length).setValues(rows);
  return rows.length;
}

/** Perbarui sebagian kolom pada baris tertentu. */
function update_(name, rowIndex, patch) {
  var sh = sheet_(name);
  var h = headers_(name);
  var range = sh.getRange(rowIndex, 1, 1, h.length);
  var values = range.getValues()[0];
  var oldEmail = name === 'users' ? values[h.indexOf('email')] : '';
  if (name === 'users') { try { CacheService.getScriptCache().remove(userIdCacheKey_(values[0])); } catch (e) { /* abaikan */ } }
  Object.keys(patch).forEach(function (k) {
    var i = h.indexOf(k);
    if (i >= 0) values[i] = patch[k] === null || patch[k] === undefined ? '' : patch[k];
  });
  range.setValues([values]);
  if (name === 'users') { invalidateUserCache_(oldEmail); invalidateUserCache_(values[h.indexOf('email')]); }
  return rowToObj_(name, values, rowIndex);
}

/** Hapus cache baris pengguna (lihat findOrCreateUser_) setelah baris users berubah. */
function invalidateUserCache_(email) {
  try { if (email) CacheService.getScriptCache().remove(userCacheKey_(email)); } catch (e) { /* abaikan */ }
}

/** Jalankan fn dengan kunci script agar penulisan bersamaan tidak saling menimpa. */
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new AppError_('BUSY', 'Server sedang sibuk. Coba lagi sebentar.');
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function nowIso_() {
  return new Date().toISOString();
}

function newId_(prefix) {
  return prefix + '_' + Utilities.getUuid().replace(/-/g, '').slice(0, 16);
}

/** Batasi teks dari pengguna: buang spasi berlebih dan potong panjangnya. */
function cleanText_(value, maxLen) {
  var s = String(value === null || value === undefined ? '' : value).replace(/\s+/g, ' ').trim();
  // Cegah formula injection di Spreadsheet.
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s.slice(0, maxLen || 200);
}
