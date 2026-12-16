/**
 * Push.gs — notifikasi push ke HP (Firebase Cloud Messaging HTTP v1, gratis) + kotak masuk di aplikasi.
 *
 * Script Properties:
 *   FCM_PROJECT_ID       ID project Firebase
 *   FCM_SERVICE_ACCOUNT  isi lengkap file JSON service account (Firebase Console → Project settings → Service accounts)
 * Bila belum diisi, push dilewati tanpa error; notifikasi tetap masuk ke kotak masuk aplikasi.
 */

function fcmAccessToken_() {
  var cache = CacheService.getScriptCache();
  var c = cache.get('fcm_at');
  if (c) return c;
  var sa = parseJsonSafe_(PropertiesService.getScriptProperties().getProperty('FCM_SERVICE_ACCOUNT'), null);
  if (!sa || !sa.private_key || !sa.client_email) return null;
  var now = Math.floor(Date.now() / 1000);
  var enc = function (o) { return Utilities.base64EncodeWebSafe(JSON.stringify(o)).replace(/=+$/, ''); };
  var head = enc({ alg: 'RS256', typ: 'JWT' });
  var claim = enc({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  var sig = Utilities.base64EncodeWebSafe(Utilities.computeRsaSha256Signature(head + '.' + claim, sa.private_key)).replace(/=+$/, '');
  var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post', muteHttpExceptions: true,
    payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + claim + '.' + sig }
  });
  var j = parseJsonSafe_(res.getContentText(), {});
  if (!j.access_token) { console.warn('FCM token gagal: ' + res.getContentText()); return null; }
  cache.put('fcm_at', j.access_token, 3000);
  return j.access_token;
}

/**
 * Kirim notifikasi ke satu pengguna: simpan di kotak masuk + push ke semua perangkatnya.
 * link: path di situs (mis. "/#/akses" atau "/mentoring/#/session/O123").
 */
function pushNotify_(userId, title, body, link, opt) {
  if (!userId) return;
  opt = opt || {};
  if (!opt.noInbox) {
    try { insert_('notifications', { notif_id: newId_('ntf'), user_id: userId, title: cleanText_(title, 120), body: cleanText_(body, 300), link: cleanText_(link || '', 300), read: '', created_at: nowIso_() }); }
    catch (e) { console.warn('inbox gagal: ' + e); }
  }
  var project = getConfigOptional_('FCM_PROJECT_ID', '');
  if (!project) return;
  var tokens = [];
  try { tokens = findAll_('push_tokens', 'user_id', userId); } catch (e) { tokens = []; }
  if (!tokens.length) return;
  var at = fcmAccessToken_();
  if (!at) return;
  var base = appBaseUrl_();
  var url = link ? (/^https?:/.test(link) ? link : base + (link.charAt(0) === '/' ? '' : '/') + link) : base + '/';
  var reqs = tokens.map(function (t) {
    return {
      url: 'https://fcm.googleapis.com/v1/projects/' + project + '/messages:send', method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + at },
      payload: JSON.stringify({ message: {
        token: t.token,
        data: { title: String(title), body: String(body || ''), link: url, tag: String(opt.tag || ''), urgent: opt.urgent ? '1' : '0' },
        webpush: {
          headers: { Urgency: opt.urgent ? 'high' : 'normal', TTL: opt.urgent ? '60' : '86400' },
          notification: { title: String(title), body: String(body || ''), icon: base + '/app/icons/icon-192.png', badge: base + '/app/icons/badge-72.png',
            tag: opt.tag || undefined, renotify: Boolean(opt.urgent), requireInteraction: Boolean(opt.urgent) },
          fcm_options: { link: url }
        }
      } })
    };
  });
  var res = UrlFetchApp.fetchAll(reqs);
  res.forEach(function (r, i) {
    var code = r.getResponseCode();
    if (code === 404 || code === 400) {   // token tidak berlaku lagi → hapus
      try { withLock_(function () { var row = findOne_('push_tokens', 'token', tokens[i].token); if (row) deleteRow_('push_tokens', row._row); }); } catch (e) { /* abaikan */ }
    }
  });
}

/** Kirim ke semua staf dengan izin tertentu. */
function notifyStaff_(perm, title, body, link, module) {
  readAll_('users').forEach(function (r) {
    if (STAFF_ROLES.indexOf(String(r.role)) < 0 && superadminEmails_().indexOf(String(r.email).toLowerCase()) < 0) return;
    var u = toUser_(r, false);
    if (can_(u, perm, module)) pushNotify_(u.userId, title, body, link);
  });
}

/* ================= Handler ================= */

/** savePushToken (required): { token, ua } */
function handleSavePushToken_(payload, user) {
  var token = String(payload.token || '').slice(0, 400);
  if (token.length < 20) throw new AppError_('BAD_REQUEST', 'Token tidak valid.');
  withLock_(function () { upsertBy_('push_tokens', 'token', token, { user_id: user.userId, ua: cleanText_(payload.ua, 200), updated_at: nowIso_() }); });
  return { ok: true };
}

/** getInbox (required): { since? } */
function handleGetInbox_(payload, user) {
  var list = findAll_('notifications', 'user_id', user.userId).sort(function (a, b) { return msOf_(b.created_at) - msOf_(a.created_at); });
  return {
    unread: list.filter(function (n) { return !isTrueish_(n.read); }).length,
    items: list.slice(0, 50).map(function (n) { return { id: n.notif_id, title: n.title, body: n.body, link: n.link, read: isTrueish_(n.read), createdAt: isoOf_(n.created_at) }; })
  };
}

/** markInboxRead (required) */
function handleMarkInboxRead_(payload, user) {
  withLock_(function () {
    findAll_('notifications', 'user_id', user.userId).forEach(function (n) { if (!isTrueish_(n.read)) update_('notifications', n._row, { read: 'ya' }); });
  });
  return { ok: true };
}

/** getPushConfig (none): konfigurasi publik Firebase untuk frontend (bukan rahasia). */
function handleGetPushConfig_() {
  return parseJsonSafe_(getConfigOptional_('FIREBASE_WEB_CONFIG', ''), null);
}
