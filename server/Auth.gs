/**
 * Auth.gs — login & sesi untuk SELURUH super app.
 *
 * Cara masuk yang didukung:
 *   1. Google (ID token dari "Sign in with Google")      → action authGoogle / login
 *   2. Email + kata sandi (mentor, staf, atau pengguna yang tidak memakai Google) → authPassword
 *      Pendaftaran email/sandi wajib verifikasi kode 6 digit yang dikirim ke email.
 *   3. Google access token (khusus Primajana Stats & Q)   → Legacy.gs
 *
 * Setelah berhasil, server memberi SESI sendiri (token "pj1.<isi>.<tanda tangan>", berlaku 30 hari) yang
 * dipakai semua modul (aplikasi utama, Siap CPNS, Mentoring, Kelas). Token Google lama tetap diterima
 * agar halaman yang belum diperbarui tidak rusak.
 *
 * PENTING: identitas pengguna HANYA diambil dari token yang sudah diverifikasi server.
 */

var TOKENINFO_URL = 'https://oauth2.googleapis.com/tokeninfo?id_token=';
var SESSION_DAYS = 30;
var USER_CACHE_SEC = 300;
var ROLES = ['user', 'mentor', 'admin_konten', 'admin_keuangan', 'superadmin'];
var STAFF_ROLES = ['admin_konten', 'admin_keuangan', 'superadmin'];

/* ================= Verifikasi token ================= */

/** @returns {object} user (lihat toUser_) */
function verifyUser_(token) {
  if (!token || typeof token !== 'string') throw new AppError_('UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.');
  if (token.indexOf('pj1.') === 0) return userFromSession_(token);
  if (token.split('.').length !== 3) throw new AppError_('UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.');
  var claims = verifyGoogleToken_(token);
  return findOrCreateUser_(claims);
}

function googleClientIds_() {
  return String(getConfigOptional_('GOOGLE_CLIENT_ID', '') || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
}

function verifyGoogleToken_(token) {
  var cache = CacheService.getScriptCache();
  var key = 'tok_' + sha_(token).slice(0, 40);
  var cached = cache.get(key);
  if (cached) return JSON.parse(cached);

  var res = UrlFetchApp.fetch(TOKENINFO_URL + encodeURIComponent(token), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new AppError_('UNAUTHENTICATED', 'Sesi login tidak valid atau sudah berakhir. Silakan masuk lagi.');
  var c = JSON.parse(res.getContentText());
  var now = Math.floor(Date.now() / 1000);
  var validIss = c.iss === 'accounts.google.com' || c.iss === 'https://accounts.google.com';
  if (googleClientIds_().indexOf(c.aud) < 0 || !validIss) throw new AppError_('UNAUTHENTICATED', 'Token login bukan untuk aplikasi ini.');
  if (!c.exp || Number(c.exp) < now) throw new AppError_('UNAUTHENTICATED', 'Sesi login sudah berakhir. Silakan masuk lagi.');
  if (String(c.email_verified) !== 'true') throw new AppError_('UNAUTHENTICATED', 'Email akun Google belum terverifikasi.');

  var claims = { sub: c.sub, email: String(c.email).toLowerCase(), name: c.name || '', picture: c.picture || '' };
  var ttl = Math.min(3600, Number(c.exp) - now - 30);
  if (ttl > 30) cache.put(key, JSON.stringify(claims), ttl);
  return claims;
}

/* ================= Sesi pj1 (HMAC-SHA256) ================= */

function sessionSecret_() {
  var props = PropertiesService.getScriptProperties();
  var s = props.getProperty('SESSION_SECRET');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('SESSION_SECRET', s); }
  return s;
}

function b64url_(s) { return Utilities.base64EncodeWebSafe(s).replace(/=+$/, ''); }
function unb64url_(s) { return Utilities.newBlob(Utilities.base64DecodeWebSafe(s + '==='.slice((s.length + 3) % 4))).getDataAsString(); }
function sign_(payload) { return b64url_(Utilities.computeHmacSha256Signature(payload, sessionSecret_())); }
function sha_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s))); }

function makeSession_(row) {
  var payload = b64url_(JSON.stringify({ u: row.user_id, e: row.email, v: Number(row.session_ver) || 0, x: Date.now() + SESSION_DAYS * 86400000 }));
  return 'pj1.' + payload + '.' + sign_(payload);
}

function readSession_(token) {
  var p = String(token || '').split('.');
  if (p.length !== 3 || p[0] !== 'pj1' || !safeEqual_(sign_(p[1]), p[2])) throw new AppError_('UNAUTHENTICATED', 'Sesi tidak valid. Silakan masuk lagi.');
  var s;
  try { s = JSON.parse(unb64url_(p[1])); } catch (e) { throw new AppError_('UNAUTHENTICATED', 'Sesi tidak valid. Silakan masuk lagi.'); }
  if (!s.x || s.x < Date.now()) throw new AppError_('UNAUTHENTICATED', 'Sesi sudah berakhir. Silakan masuk lagi.');
  return s;
}

function userFromSession_(token) {
  var s = readSession_(token);
  var row = userRowById_(s.u);
  if (!row) throw new AppError_('UNAUTHENTICATED', 'Akun tidak ditemukan. Silakan masuk lagi.');
  if ((Number(row.session_ver) || 0) !== (Number(s.v) || 0)) throw new AppError_('UNAUTHENTICATED', 'Sesi sudah dikeluarkan. Silakan masuk lagi.');
  if (row.status === 'suspended') throw new AppError_('FORBIDDEN', 'Akun Anda dinonaktifkan. Hubungi admin.');
  return toUser_(row, false);
}

/* ================= Baris pengguna ================= */

function userCacheKey_(email) { return 'usr_' + sha_(String(email).toLowerCase()).slice(0, 32); }
function userIdCacheKey_(id) { return 'uid_' + String(id).slice(0, 60); }

function userRowById_(userId) {
  if (!userId) return null;
  var cache = CacheService.getScriptCache();
  var hit = cache.get(userIdCacheKey_(userId));
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* baca ulang */ } }
  var row = findOne_('users', 'user_id', userId);
  if (row) cache.put(userIdCacheKey_(userId), JSON.stringify(row), USER_CACHE_SEC);
  return row;
}

function userRowByEmail_(email) {
  email = String(email || '').toLowerCase().trim();
  if (!email) return null;
  var cache = CacheService.getScriptCache();
  var hit = cache.get(userCacheKey_(email));
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* baca ulang */ } }
  var row = findOne_('users', 'email', email);
  if (row) cache.put(userCacheKey_(email), JSON.stringify(row), USER_CACHE_SEC);
  return row;
}

/** Buat pengguna baru (dipanggil di dalam withLock_). */
function createUserRow_(fields) {
  var now = nowIso_();
  var row = {
    user_id: newId_('u'), email: String(fields.email).toLowerCase().trim(), name: cleanText_(fields.name || '', 120),
    picture: cleanText_(fields.picture || '', 500), phone: cleanText_(fields.phone || '', 20), plan: 'free',
    created_at: now, last_login_at: fields.loggedIn ? now : '', role: fields.role || 'user', modules: fields.modules || '',
    status: fields.status || 'active', google_sub: fields.google_sub || '', session_ver: 0, source: fields.source || '',
    pass_hash: fields.pass_hash || '', salt: fields.salt || ''
  };
  // Pemilik bisnis: email di SUPERADMIN_EMAILS otomatis menjadi superadmin.
  if (superadminEmails_().indexOf(row.email) >= 0) row.role = 'superadmin';
  insert_('users', row);
  return findOne_('users', 'email', row.email);
}

/** Cari atau buat pengguna dari klaim Google yang sudah diverifikasi. */
function findOrCreateUser_(claims) {
  var existing = userRowByEmail_(claims.email);
  if (existing && existing.google_sub && existing.status !== 'invited') return toUser_(existing, false);
  return withLock_(function () {
    var again = findOne_('users', 'email', claims.email);
    if (again) {
      var patch = {};
      if (!again.google_sub) {
        patch.google_sub = claims.sub;
        // Akun dibuat lewat email/sandi oleh orang lain sebelum pemilik email login dengan Google:
        // sandi yang belum terverifikasi dibatalkan agar akun tidak bisa diambil alih.
        if (again.pass_hash && again.status === 'unverified') { patch.pass_hash = ''; patch.salt = ''; patch.session_ver = (Number(again.session_ver) || 0) + 1; }
      }
      if (again.status === 'invited' || again.status === 'unverified') patch.status = 'active';   // dibuat dari pembayaran sebelum pernah login
      if (!again.name && claims.name) patch.name = cleanText_(claims.name, 120);
      if (claims.picture && claims.picture !== again.picture) patch.picture = cleanText_(claims.picture, 500);
      if (Object.keys(patch).length) again = update_('users', again._row, patch);
      return toUser_(again, false);
    }
    var created = createUserRow_({ email: claims.email, name: claims.name, picture: claims.picture, google_sub: claims.sub, loggedIn: true, source: 'google' });
    return toUser_(created, true);
  });
}

/**
 * Pastikan ada baris pengguna untuk email pembeli (pembelian lewat link Mayar sebelum pernah login).
 * Status "invited": hak akses langsung tercatat, aktif saat pemilik email login dengan email yang sama.
 */
function ensureUserByEmail_(email, name, phone) {
  email = String(email || '').toLowerCase().trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  var alias = appSetting_('alias:' + email, '');
  if (alias) { var ar = findOne_('users', 'user_id', alias); if (ar) return ar; }
  var row = findOne_('users', 'email', email);
  if (row) return row;
  return createUserRow_({ email: email, name: name, phone: phone, status: 'invited', source: 'mayar' });
}

function toUser_(row, isNew) {
  var role = ROLES.indexOf(String(row.role)) >= 0 ? String(row.role) : 'user';
  if (superadminEmails_().indexOf(String(row.email).toLowerCase()) >= 0) role = 'superadmin';
  return {
    _row: row._row,
    isNew: Boolean(isNew),
    userId: row.user_id,
    email: row.email,
    name: row.name,
    picture: row.picture,
    phone: row.phone || '',
    plan: isPremiumActive_(row) ? 'premium' : 'free',
    premiumUntil: row.premium_until ? toIsoDate_(row.premium_until) : '',
    skbUntil: isSkbRowActive_(row) ? toIsoDate_(row.skb_until) : '',
    role: role,
    modules: String(row.modules || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
    status: row.status || 'active',
    mentorStatus: row.mentor_status || '',
    hasPassword: Boolean(row.pass_hash),
    hasGoogle: Boolean(row.google_sub)
  };
}

function isPremiumActive_(row) {
  if (row.plan !== 'premium' || !row.premium_until) return false;
  return new Date(row.premium_until).getTime() > Date.now();
}

function toIsoDate_(v) {
  var d = v instanceof Date ? v : new Date(v);
  return isNaN(d.getTime()) ? '' : Utilities.formatDate(d, 'Asia/Jakarta', 'yyyy-MM-dd');
}

/** Data user yang aman dikirim ke frontend. */
function publicUser_(user) {
  return {
    userId: user.userId, email: user.email, name: user.name, picture: user.picture, phone: user.phone || '',
    plan: user.plan, premiumUntil: user.premiumUntil, skbUntil: user.skbUntil || '',
    role: user.role || 'user', modules: user.modules || [], status: user.status || 'active',
    mentorStatus: user.mentorStatus || '', hasPassword: Boolean(user.hasPassword), hasGoogle: Boolean(user.hasGoogle)
  };
}

function superadminEmails_() {
  return String(getConfigOptional_('SUPERADMIN_EMAILS', '') || getConfigOptional_('ADMIN_EMAILS', '') || '')
    .toLowerCase().split(',').map(function (s) { return s.trim(); }).filter(Boolean);
}

/* ================= Kata sandi ================= */

function hashPassword_(password, salt) {
  var h = salt + '|' + password;
  for (var i = 0; i < 200; i++) h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + salt, Utilities.Charset.UTF_8));
  return h;
}

function checkPasswordRule_(pw) {
  if (String(pw || '').length < 8) throw new AppError_('BAD_REQUEST', 'Kata sandi minimal 8 karakter.');
}

function loginRateGuard_(key) {
  var cache = CacheService.getScriptCache();
  var n = Number(cache.get('lf_' + key) || 0);
  if (n >= 6) throw new AppError_('RATE_LIMITED', 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.');
  return { fail: function () { cache.put('lf_' + key, String(n + 1), 900); }, ok: function () { cache.remove('lf_' + key); } };
}

/* ================= Handler ================= */

function sessionResponse_(row, extra) {
  var user = toUser_(row, Boolean(extra && extra.isNew));
  var out = { session: makeSession_(row), expiresAt: new Date(Date.now() + SESSION_DAYS * 86400000).toISOString(), user: publicUser_(user) };
  return Object.assign(out, extra || {});
}

/** authGoogle (none): { idToken } → sesi pj1 */
function handleAuthGoogle_(payload) {
  var claims = verifyGoogleToken_(String(payload.idToken || ''));
  var user = findOrCreateUser_(claims);
  var row = update_('users', user._row, { last_login_at: nowIso_() });
  if (payload.ref) { try { claimReferral_(toUser_(row, false), payload.ref); } catch (e) { /* abaikan */ } }
  return sessionResponse_(row, { isNew: user.isNew });
}

/** authPassword (none): { email, password } */
function handleAuthPassword_(payload) {
  var email = String(payload.email || '').toLowerCase().trim();
  var guard = loginRateGuard_(email);
  var row = findOne_('users', 'email', email);
  if (!row || !row.pass_hash || row.pass_hash !== hashPassword_(String(payload.password || ''), row.salt)) {
    guard.fail();
    throw new AppError_('BAD_REQUEST', 'Email atau kata sandi salah.');
  }
  if (row.status === 'suspended') throw new AppError_('FORBIDDEN', 'Akun Anda dinonaktifkan. Hubungi admin.');
  if (row.status === 'unverified') throw new AppError_('UNVERIFIED', 'Email belum diverifikasi. Masukkan kode yang kami kirim ke email Anda.');
  guard.ok();
  row = update_('users', row._row, { last_login_at: nowIso_() });
  return sessionResponse_(row);
}

/** authRegister (none): { name, email, password } → kirim kode verifikasi ke email. */
function handleAuthRegister_(payload) {
  var email = String(payload.email || '').toLowerCase().trim();
  var name = cleanText_(payload.name, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError_('BAD_REQUEST', 'Format email tidak valid.');
  if (name.length < 2) throw new AppError_('BAD_REQUEST', 'Nama wajib diisi.');
  checkPasswordRule_(payload.password);
  var guard = loginRateGuard_('reg_' + email);
  withLock_(function () {
    var row = findOne_('users', 'email', email);
    if (row && (row.google_sub || (row.pass_hash && row.status !== 'unverified'))) throw new AppError_('BAD_REQUEST', 'Email sudah terdaftar. Silakan masuk.');
    var salt = Utilities.getUuid();
    var patch = { name: name, salt: salt, pass_hash: hashPassword_(String(payload.password), salt) };
    if (row) {
      // Akun "invited" (dibuat dari pembayaran) tetap butuh bukti kepemilikan email lewat kode.
      update_('users', row._row, Object.assign(patch, { status: row.status === 'invited' ? 'invited' : 'unverified' }));
    } else {
      createUserRow_(Object.assign(patch, { email: email, status: 'unverified', source: 'password' }));
    }
  });
  guard.fail();   // hitung juga sebagai percobaan agar tidak dipakai untuk spam email
  sendEmailCode_(email, 'verify');
  return { sent: true, email: email };
}

/** authVerify (none): { email, code } → aktifkan akun & beri sesi. */
function handleAuthVerify_(payload) {
  var email = String(payload.email || '').toLowerCase().trim();
  checkEmailCode_(email, 'verify', payload.code);
  var row = withLock_(function () {
    var r = findOne_('users', 'email', email);
    if (!r) throw new AppError_('NOT_FOUND', 'Akun tidak ditemukan.');
    return update_('users', r._row, { status: 'active', last_login_at: nowIso_() });
  });
  return sessionResponse_(row, { isNew: true });
}

/** authForgot (none): { email } → kirim kode atur ulang sandi. Jawaban sama walau email tidak terdaftar. */
function handleAuthForgot_(payload) {
  var email = String(payload.email || '').toLowerCase().trim();
  loginRateGuard_('fg_' + email).fail();
  var row = findOne_('users', 'email', email);
  if (row && row.status !== 'suspended') sendEmailCode_(email, 'reset');
  return { sent: true };
}

/** authReset (none): { email, code, password } */
function handleAuthReset_(payload) {
  var email = String(payload.email || '').toLowerCase().trim();
  checkPasswordRule_(payload.password);
  checkEmailCode_(email, 'reset', payload.code);
  var row = withLock_(function () {
    var r = findOne_('users', 'email', email);
    if (!r) throw new AppError_('NOT_FOUND', 'Akun tidak ditemukan.');
    var salt = Utilities.getUuid();
    return update_('users', r._row, {
      salt: salt, pass_hash: hashPassword_(String(payload.password), salt), session_ver: (Number(r.session_ver) || 0) + 1,
      status: r.status === 'suspended' ? 'suspended' : 'active'
    });
  });
  return sessionResponse_(row);
}

/** setPassword (required): { password, oldPassword? } — tambah/ganti sandi untuk akun yang sudah login. */
function handleSetPassword_(payload, user) {
  checkPasswordRule_(payload.password);
  var row = findOne_('users', 'user_id', user.userId);
  if (row.pass_hash && row.pass_hash !== hashPassword_(String(payload.oldPassword || ''), row.salt)) throw new AppError_('BAD_REQUEST', 'Kata sandi lama salah.');
  var salt = Utilities.getUuid();
  update_('users', row._row, { salt: salt, pass_hash: hashPassword_(String(payload.password), salt) });
  return { ok: true };
}

/** logout (required): { all? } — all=true mengeluarkan semua perangkat. */
function handleLogout_(payload, user) {
  if (payload.all) {
    var row = findOne_('users', 'user_id', user.userId);
    update_('users', row._row, { session_ver: (Number(row.session_ver) || 0) + 1 });
  }
  return { ok: true };
}

/** updateAccount (required): { name?, phone?, picture? } */
function handleUpdateAccount_(payload, user) {
  var patch = {};
  if (payload.name !== undefined) { var n = cleanText_(payload.name, 120); if (n.length < 2) throw new AppError_('BAD_REQUEST', 'Nama terlalu pendek.'); patch.name = n; }
  if (payload.phone !== undefined) { var p = String(payload.phone || '').replace(/[^\d+]/g, '').slice(0, 20); if (p && p.length < 8) throw new AppError_('BAD_REQUEST', 'Nomor HP tidak valid.'); patch.phone = p; }
  if (payload.picture !== undefined) patch.picture = cleanText_(payload.picture, 500);
  var row = update_('users', user._row, patch);
  return { user: publicUser_(toUser_(row, false)) };
}

/* ================= Kode email (verifikasi & atur ulang sandi) ================= */

function sendEmailCode_(email, purpose) {
  var code = String(Math.floor(100000 + Math.random() * 900000));
  CacheService.getScriptCache().put('ec_' + purpose + '_' + sha_(email).slice(0, 30), JSON.stringify({ c: code, n: 0 }), 900);
  var subject = purpose === 'reset' ? 'Kode atur ulang kata sandi Primajana' : 'Kode verifikasi akun Primajana';
  var body = 'Kode Anda: ' + code + '\n\nBerlaku 15 menit. Abaikan email ini bila Anda tidak memintanya.\n\nSalam,\nPrimajana';
  try { MailApp.sendEmail({ to: email, subject: subject, body: body, name: 'Primajana' }); }
  catch (e) { console.warn('Gagal kirim kode ke ' + email + ': ' + e); throw new AppError_('SERVER_ERROR', 'Gagal mengirim email. Coba lagi nanti.'); }
}

function checkEmailCode_(email, purpose, code) {
  var cache = CacheService.getScriptCache();
  var key = 'ec_' + purpose + '_' + sha_(email).slice(0, 30);
  var raw = cache.get(key);
  if (!raw) throw new AppError_('BAD_REQUEST', 'Kode sudah tidak berlaku. Minta kode baru.');
  var rec = JSON.parse(raw);
  if (rec.n >= 5) { cache.remove(key); throw new AppError_('RATE_LIMITED', 'Terlalu banyak percobaan. Minta kode baru.'); }
  if (String(code || '').trim() !== rec.c) {
    rec.n++; cache.put(key, JSON.stringify(rec), 900);
    throw new AppError_('BAD_REQUEST', 'Kode salah.');
  }
  cache.remove(key);
}
