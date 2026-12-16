/**
 * Roles.gs — peran, izin, utilitas umum, dan jejak audit.
 *
 * Peran (kolom users.role):
 *   user            pengguna biasa (pembeli/pelajar/klien)
 *   mentor          mentor konsultasi (aplikasi Mentoring); mentor_status = pending/active/rejected
 *   admin_konten    kelola konten, kelas, produk (tanpa harga), order jasa, papan proyek
 *   admin_keuangan  kelola keuangan, transaksi, pengeluaran, pencairan, produk & harga
 *   superadmin      semua akses, termasuk peran & pengaturan
 *
 * Kolom users.modules (opsional, dipisah koma) membatasi staf ke modul tertentu, mis. "cpns,tka".
 * Kosong = semua modul.
 */

var PERMS = {
  'dashboard.view':   ['admin_konten', 'admin_keuangan', 'superadmin'],
  'finance.view':     ['admin_keuangan', 'superadmin'],
  'finance.edit':     ['admin_keuangan', 'superadmin'],
  'products.view':    ['admin_konten', 'admin_keuangan', 'superadmin'],
  'products.edit':    ['admin_keuangan', 'superadmin'],
  'content.edit':     ['admin_konten', 'superadmin'],
  'orders.manage':    ['admin_konten', 'superadmin'],
  'projects.manage':  ['admin_konten', 'admin_keuangan', 'superadmin'],
  'users.view':       ['admin_konten', 'admin_keuangan', 'superadmin'],
  'users.manage':     ['superadmin'],
  'mentoring.admin':  ['admin_konten', 'admin_keuangan', 'superadmin'],
  'portal.manage':    ['admin_konten', 'superadmin'],
  'settings.edit':    ['superadmin']
};

var MODULES = {
  cpns: 'Siap CPNS', tka: 'Siap TKA', lpdp: 'LPDP', stats: 'Primajana Stats', q: 'Primajana Q',
  mentoring: 'Mentoring', jasa: 'Layanan Jasa', press: 'Primajana Press', bundle: 'Bundel', riset: 'Informan & Responden', portal: 'Layanan Portal', umum: 'Umum'
};

function can_(user, perm, module) {
  if (!user) return false;
  var roles = PERMS[perm] || ['superadmin'];
  if (roles.indexOf(user.role) < 0) return false;
  if (user.role === 'superadmin' || !module || !user.modules || !user.modules.length) return true;
  return user.modules.indexOf(module) >= 0;
}

function requirePerm_(user, perm, module) {
  if (!user) throw new AppError_('UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.');
  if (!can_(user, perm, module)) throw new AppError_('FORBIDDEN', 'Anda tidak punya akses untuk fitur ini.');
}

function isStaff_(user) { return Boolean(user && STAFF_ROLES.indexOf(user.role) >= 0); }

/** Kompatibilitas modul Siap CPNS (Admin.gs, Affiliate.gs, dll.). */
function isAdmin_(user) {
  if (!user) return false;
  if (isStaff_(user)) return true;
  var list = adminEmails_();
  return list.indexOf(String(user.email || '').toLowerCase()) >= 0;
}

function permsOf_(user) {
  var out = {};
  Object.keys(PERMS).forEach(function (p) { out[p] = can_(user, p); });
  return out;
}

/** Catat tindakan admin (tidak boleh menggagalkan aksi utamanya). */
function audit_(user, action, target, detail) {
  try {
    insert_('audit_log', {
      at: nowIso_(), user_id: user ? user.userId : 'system', email: user ? user.email : '', action: action,
      target: cleanText_(target || '', 120), detail: cleanText_(typeof detail === 'string' ? detail : JSON.stringify(detail || {}), 900)
    });
  } catch (e) { console.warn('audit gagal: ' + e); }
}

/* ================= Utilitas umum ================= */

/** Array atau teks dipisah koma → teks dipisah koma. */
function csv_(v) { return (Array.isArray(v) ? v : String(v || '').split(',')).map(function (s) { return String(s).trim(); }).filter(Boolean).join(','); }

function toNum_(v) { var n = Number(v); return isNaN(n) ? 0 : n; }
function isTrueish_(v) { return v === true || v === 1 || /^(true|ya|yes|1|aktif|active)$/i.test(String(v || '').trim()); }
function parseJsonSafe_(s, def) { if (!s) return def; if (typeof s === 'object') return s; try { return JSON.parse(s); } catch (e) { return def; } }
function rp_(n) { return 'Rp' + String(Math.round(toNum_(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function msOf_(v) { if (!v) return 0; if (typeof v === 'number') return v; var t = v instanceof Date ? v.getTime() : Date.parse(v); return isNaN(t) ? 0 : t; }
function isoOf_(v) { var t = msOf_(v); return t ? new Date(t).toISOString() : ''; }
function dayKey_(v) { return Utilities.formatDate(new Date(msOf_(v) || Date.now()), 'Asia/Jakarta', 'yyyy-MM-dd'); }
function monthKey_(v) { return Utilities.formatDate(new Date(msOf_(v) || Date.now()), 'Asia/Jakarta', 'yyyy-MM'); }

/** Teks panjang (deskripsi, konten) tanpa merapatkan baris baru. */
function cleanLong_(value, maxLen) {
  var s = String(value === null || value === undefined ? '' : value).replace(/\r\n/g, '\n').trim();
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s.slice(0, maxLen || 5000);
}

/** Hapus satu baris sheet (dipanggil di dalam withLock_). */
function deleteRow_(name, rowIndex) { sheet_(name).deleteRow(rowIndex); }

/** Upsert berdasar satu kolom kunci. */
function upsertBy_(name, field, value, obj) {
  var row = findOne_(name, field, value);
  if (row) return update_(name, row._row, obj);
  var rec = Object.assign({}, obj); rec[field] = value;
  insert_(name, rec);
  return findOne_(name, field, value);
}

/* ================= Pengaturan kunci–nilai (sheet settings) ================= */

function appSetting_(key, fallback) {
  var cache = CacheService.getScriptCache();
  var all = cache.get('app_settings');
  var map;
  if (all) map = JSON.parse(all);
  else {
    map = {};
    try { readAll_('settings').forEach(function (r) { if (r.key) map[r.key] = r.value; }); } catch (e) { map = {}; }
    cache.put('app_settings', JSON.stringify(map), 300);
  }
  return map.hasOwnProperty(key) && map[key] !== '' ? map[key] : fallback;
}

function setAppSetting_(key, value, note) {
  withLock_(function () { upsertBy_('settings', 'key', key, { value: String(value), note: note || '', updated_at: nowIso_() }); });
  CacheService.getScriptCache().remove('app_settings');
}
