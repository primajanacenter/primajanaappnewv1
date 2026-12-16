/**
 * Legacy.gs — kompatibilitas Primajana Stats & Primajana Q.
 *
 * Kedua aplikasi itu (folder stats/ dan q/) tetap memakai protokol lamanya ({ a: 'login' | 'me' | 'history' |
 * 'log' | 'plans' }), tetapi sekarang dilayani server tunggal ini. URL server di config.js kedua aplikasi:
 *     <URL /exec>?app=stats      dan      <URL /exec>?app=q
 *
 * Status Premium diambil dari hak akses terpadu (scope stats.premium / q.premium, termasuk dari bundel),
 * dan daftar paket dari sheet products (modul stats / q).
 */

var LEGACY_APPS = { stats: 'stats.premium', q: 'q.premium' };
var LEGACY_LOG_TYPES = { upload: 1, analysis: 1, export: 1, sample: 1, project: 1, rexport: 1, upgrade_click: 1, source: 1, coding: 1, query: 1, report: 1 };

function legacyApp_(e) {
  var a = String((e && e.parameter && e.parameter.app) || '').toLowerCase();
  return LEGACY_APPS[a] ? a : '';
}

function legacyOut_(obj, callback) {
  var s = JSON.stringify(obj);
  if (callback && /^[A-Za-z_$][\w$]{0,60}$/.test(callback)) return ContentService.createTextOutput(callback + '(' + s + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.JSON);
}

function legacyGet_(app, p) {
  try {
    if (p.a === 'hit') return legacyOut_(legacyHit_(app, p), p.callback);
    if (p.a === 'stats') return legacyOut_(legacyStats_(app), p.callback);
    if (p.a === 'plans') return legacyOut_(legacyPlans_(app), p.callback);
    return legacyOut_({ ok: true, app: 'Primajana ' + app + ' (super app)' }, p.callback);
  } catch (err) {
    return legacyOut_({ ok: false, error: String(err && err.message || err) }, p.callback);
  }
}

function legacyPost_(app, e) {
  var p = (e && e.parameter) || {};
  if (p.a === 'hit' || p.a === 'stats') return legacyGet_(app, p);
  var body = {};
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { return legacyOut_({ ok: false, error: 'BAD_JSON' }); }
  try {
    if (body.a === 'login') return legacyOut_(legacyLogin_(app, body));
    if (body.a === 'me') { var u = legacyUser_(body.session); return legacyOut_({ ok: true, user: legacyUserOut_(app, u) }); }
    if (body.a === 'history') return legacyOut_(legacyHistory_(app, body));
    if (body.a === 'log') return legacyOut_(legacyLog_(app, body));
    if (body.a === 'plans') return legacyOut_(legacyPlans_(app));
    return legacyOut_({ ok: false, error: 'UNKNOWN' });
  } catch (err) {
    var code = err instanceof AppError_ ? (err.code === 'UNAUTHENTICATED' ? 'SESSION_INVALID' : err.code) : 'SERVER';
    if (!(err instanceof AppError_)) console.error(err && err.stack || err);
    return legacyOut_({ ok: false, error: code });
  }
}

/** Login dengan Google access token (bukan ID token) seperti aplikasi lama. */
function legacyLogin_(app, body) {
  var tok = String(body.accessToken || '');
  if (!tok) throw new AppError_('AUTH_MISSING', 'Token kosong');
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(tok), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new AppError_('AUTH_INVALID', 'Token tidak valid');
  var info = JSON.parse(r.getContentText());
  var ids = googleClientIds_();
  if (ids.length && ids.indexOf(info.aud) < 0 && ids.indexOf(info.azp) < 0) throw new AppError_('AUTH_CLIENT', 'Client ID tidak dikenal');
  if (!info.email || String(info.email_verified) !== 'true') throw new AppError_('AUTH_EMAIL', 'Email belum terverifikasi');
  var prof = {};
  try {
    var pr = UrlFetchApp.fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true });
    if (pr.getResponseCode() === 200) prof = JSON.parse(pr.getContentText());
  } catch (x) { /* opsional */ }
  var user = findOrCreateUser_({ sub: String(info.sub || ''), email: String(info.email).toLowerCase(), name: prof.name || '', picture: prof.picture || '' });
  var row = update_('users', user._row, { last_login_at: nowIso_() });
  legacyAct_(app, row.email, 'login', (body.lang || '') + ' ' + (body.v || ''));
  return { ok: true, session: makeSession_(row), user: legacyUserOut_(app, toUser_(row, false)) };
}

function legacyUser_(session) { return userFromSession_(String(session || '')); }

function legacyUserOut_(app, user) {
  var row = accessRows_(user.userId).filter(function (r) { return r.scope === LEGACY_APPS[app]; })[0];
  var premium = hasScope_(user, LEGACY_APPS[app]);
  var created = findOne_('users', 'user_id', user.userId);
  return {
    email: user.email, name: user.name, picture: user.picture, created: created ? isoOf_(created.created_at) : '',
    plan: premium ? 'premium' : 'free', premiumUntil: row && premium ? isoOf_(row.access_until) : ''
  };
}

function legacyHistory_(app, body) {
  var user = legacyUser_(body.session);
  var items = findAll_('app_activity', 'email', user.email).filter(function (r) { return r.app === app; }).slice(-100).reverse()
    .map(function (r) { return { time: isoOf_(r.at), type: r.type, detail: r.detail }; });
  var pays = findAll_('transactions', 'user_id', user.userId).filter(function (t) { return t.module === app; }).reverse().map(function (t) {
    return { time: isoOf_(t.paid_at || t.created_at), id: t.trx_id, amount: Number(t.amount) || 0, plan: t.product_code, months: Math.round((Number(t.duration_days) || 30) / 30),
      status: t.status === 'paid' ? 'diterapkan' : t.status };
  });
  return { ok: true, items: items, payments: pays };
}

function legacyLog_(app, body) {
  var user = legacyUser_(body.session);
  var type = String(body.type || '');
  if (!LEGACY_LOG_TYPES[type]) return { ok: false, error: 'type' };
  var cache = CacheService.getScriptCache(), ck = 'l_' + app + '_' + user.userId, n = Number(cache.get(ck) || 0);
  if (n >= 120) return { ok: false, error: 'rate' };
  cache.put(ck, String(n + 1), 600);
  legacyAct_(app, user.email, type, body.detail);
  return { ok: true };
}

function legacyAct_(app, email, type, detail) {
  try { insert_('app_activity', { at: nowIso_(), app: app, email: email, type: type, detail: cleanText_(detail || '', 200) }); } catch (e) { /* abaikan */ }
}

function legacyPlans_(app) {
  var base = appBaseUrl_();
  var list = allProducts_().filter(function (p) {
    return p.status === 'active' && p.price > 0 && p.grants.some(function (g) { return g.scope === LEGACY_APPS[app]; }) && p.module === app;
  }).sort(function (a, b) { return a.order - b.order; }).map(function (p) {
    var billing = effectiveBilling_(p);
    var months = Math.max(1, Math.round((p.durationDays || 30) / 30));
    return {
      code: p.code.toLowerCase(), name: { id: p.name.replace(/^Primajana (Stats|Q) /, ''), en: 'Premium ' + months + (months > 1 ? ' months' : ' month') },
      months: months, price: p.price, was: p.priceBefore || 0, best: /hemat|populer/i.test(p.badge),
      link: billing === 'in_app' ? base + '/#/beli/' + encodeURIComponent(p.code) : p.mayarLink
    };
  });
  return { ok: true, plans: list };
}

/* Statistik kunjungan publik (dipakai halaman Tentang Stats/Q). */
function legacyHit_(app, p) {
  var type = String(p.type || '');
  if (['visit', 'share', 'cite'].indexOf(type) < 0) return { ok: false, error: 'type' };
  var vid = /^[a-z0-9]{8,40}$/.test(String(p.vid || '')) ? String(p.vid) : '';
  var cache = CacheService.getScriptCache(), ck = 'r_' + app + '_' + (vid || 'anon'), n = Number(cache.get(ck) || 0);
  if (n >= 30) return { ok: false, error: 'rate' };
  cache.put(ck, String(n + 1), 600);
  withLock_(function () {
    legacyCounterAdd_(app, type + 's', 1);
    if (type === 'visit' && vid && !cache.get('vv_' + app + '_' + vid)) {
      cache.put('vv_' + app + '_' + vid, '1', 21600);
      if (!findAll_('app_activity', 'email', 'vid:' + vid).some(function (r) { return r.app === app; })) {
        insert_('app_activity', { at: nowIso_(), app: app, email: 'vid:' + vid, type: 'visitor', detail: '' });
        legacyCounterAdd_(app, 'visitors', 1);
      }
    }
  });
  cache.remove('lstats_' + app);
  return { ok: true };
}

function legacyCounterAdd_(app, key, n) {
  var row = findAll_('app_counters', 'app', app).filter(function (r) { return r.key === key; })[0];
  if (row) update_('app_counters', row._row, { value: (Number(row.value) || 0) + n, updated_at: nowIso_() });
  else insert_('app_counters', { app: app, key: key, value: n, updated_at: nowIso_() });
}

function legacyStats_(app) {
  var cache = CacheService.getScriptCache(), hit = cache.get('lstats_' + app);
  if (hit) return JSON.parse(hit);
  var m = {}, since = '';
  findAll_('app_counters', 'app', app).forEach(function (r) { m[r.key] = Number(r.value) || 0; if (!since || String(r.updated_at) < since) since = String(r.updated_at).slice(0, 10); });
  var res = { ok: true, visits: m.visits || 0, visitors: m.visitors || 0, shares: m.shares || 0, cites: m.cites || 0, since: appSetting_(app + '_since', since) };
  cache.put('lstats_' + app, JSON.stringify(res), 60);
  return res;
}
