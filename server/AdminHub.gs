/**
 * AdminHub.gs — pusat dashboard super app: ringkasan lintas modul, pengguna & peran, pengaturan,
 * log webhook, jejak audit, dan bantuan pemetaan produk Mayar.
 */

/** adminHub (dashboard.view): angka utama semua modul. */
function handleAdminHub_(payload, user) {
  requirePerm_(user, 'dashboard.view');
  var cache = CacheService.getScriptCache();
  var key = 'hub_' + user.role;
  var hit = payload.fresh ? null : cache.get(key);
  var base;
  if (hit) base = JSON.parse(hit);
  else { base = computeHub_(); cache.put(key, JSON.stringify(base), 120); }
  // Bagian pribadi (tidak di-cache bersama)
  base.myCards = readAll_('cards').filter(function (c) { return c.assignee_id === user.userId && c.status !== 'archived' && c.column !== 'selesai' && c.column !== 'terbit'; })
    .slice(0, 20).map(function (c) { return cardView_(c, null); });
  base.perms = permsOf_(user);
  if (!can_(user, 'finance.view')) { delete base.money; delete base.recentTrx; }
  return base;
}

function computeHub_() {
  var now = Date.now();
  var today = dayKey_(now), month = monthKey_(now);
  var ledger = readAll_('ledger').filter(function (r) { return !isTrueish_(r.void); });
  var inc = function (fn) { return ledger.filter(function (r) { return r.type === 'income' && fn(r); }).reduce(function (s, r) { return s + toNum_(r.amount); }, 0); };
  var out = function (fn) { return ledger.filter(function (r) { return r.type !== 'income' && fn(r); }).reduce(function (s, r) { return s + toNum_(r.amount); }, 0); };
  var users = readAll_('users');
  var trx = readAll_('transactions');
  var orders = readAll_('service_orders');
  var subs = subscriptionMetrics_({ from: now - 30 * 86400000, to: now });
  var last14 = [];
  for (var i = 13; i >= 0; i--) {
    var k = dayKey_(now - i * 86400000);
    last14.push({ day: k, income: inc(function (r) { return dayKey_(r.date) === k; }), users: users.filter(function (u) { return dayKey_(u.created_at) === k; }).length });
  }
  var byModuleMonth = {};
  ledger.forEach(function (r) { if (r.type === 'income' && monthKey_(r.date) === month) byModuleMonth[r.module] = (byModuleMonth[r.module] || 0) + toNum_(r.amount); });
  var mentoring = { active: 0, searching: 0, mentorsOnline: 0, pendingMentors: 0, pendingWithdrawals: 0 };
  try {
    T_('Orders').rows().forEach(function (o) { if (o.status === 'ACTIVE') mentoring.active++; if (o.status === 'SEARCHING' || o.status === 'OFFERED') mentoring.searching++; });
    T_('Withdrawals').rows().forEach(function (w) { if (w.status === 'REQUESTED') mentoring.pendingWithdrawals++; });
    activeMentors_().forEach(function (x) { if (isOnline_(x.m)) mentoring.mentorsOnline++; });
    mentoring.pendingMentors = users.filter(function (u) { return u.role === 'mentor' && u.mentor_status === 'pending'; }).length;
  } catch (e) { /* sheet mentoring belum ada */ }
  var lastHook = null;
  try { var wl = sheet_('webhook_log'); var n = wl.getLastRow(); if (n > 1) { var v = wl.getRange(n, 1, 1, 5).getValues()[0]; lastHook = { at: isoOf_(v[0]), event: v[1], result: v[4] }; } } catch (e) { /* abaikan */ }
  var orderCounts = {};
  orders.forEach(function (o) { orderCounts[o.status] = (orderCounts[o.status] || 0) + 1; });
  return {
    generatedAt: nowIso_(),
    money: {
      incomeToday: inc(function (r) { return dayKey_(r.date) === today; }), incomeMonth: inc(function (r) { return monthKey_(r.date) === month; }),
      outMonth: out(function (r) { return monthKey_(r.date) === month; }), mrr: subs.mrr,
      byModuleMonth: Object.keys(byModuleMonth).map(function (k) { return { module: k, label: MODULES[k] || k, amount: byModuleMonth[k] }; }).sort(function (a, b) { return b.amount - a.amount; }),
      reviewTrx: trx.filter(function (t) { return t.status === 'review'; }).length,
      pendingTrx: trx.filter(function (t) { return t.status === 'pending' && !isExpired_(t); }).length
    },
    users: {
      total: users.length, today: users.filter(function (u) { return dayKey_(u.created_at) === today; }).length,
      d7: users.filter(function (u) { return msOf_(u.created_at) > now - 7 * 86400000; }).length,
      active7: users.filter(function (u) { return msOf_(u.last_login_at) > now - 7 * 86400000; }).length,
      subscribers: subs.activeSubscribers, inGrace: subs.inGrace, byScope: subs.byScope.slice(0, 8)
    },
    orders: { counts: orderCounts, needQuote: orderCounts.menunggu_harga || 0, inProgress: (orderCounts.baru || 0) + (orderCounts.dikerjakan || 0) + (orderCounts.revisi || 0) },
    mentoring: mentoring, series: last14, lastWebhook: lastHook,
    recentTrx: trx.filter(function (t) { return t.status === 'paid'; }).slice(-8).reverse().map(function (t) { return { email: t.email, name: t.plan_name, amount: Number(t.amount) || 0, at: isoOf_(t.paid_at), module: t.module || 'cpns', channel: t.channel || 'in_app' }; })
  };
}

/* ================= Pengguna & peran ================= */

/** adminUsersList (users.view): { q?, role?, page? } */
function handleAdminUsersList_(payload, user) {
  requirePerm_(user, 'users.view');
  var q = String(payload.q || '').toLowerCase().trim();
  var list = readAll_('users').filter(function (u) {
    if (payload.role && String(u.role || 'user') !== payload.role) return false;
    if (q && (u.email + ' ' + u.name + ' ' + u.phone).toLowerCase().indexOf(q) < 0) return false;
    return true;
  }).sort(function (a, b) { return msOf_(b.created_at) - msOf_(a.created_at); });
  var page = Math.max(0, Math.round(toNum_(payload.page)));
  return {
    total: list.length, page: page,
    users: list.slice(page * 50, page * 50 + 50).map(function (r) {
      var u = toUser_(r, false);
      return { userId: u.userId, email: u.email, name: u.name, phone: u.phone, role: u.role, modules: u.modules, status: u.status, mentorStatus: u.mentorStatus,
        createdAt: isoOf_(r.created_at), lastLoginAt: isoOf_(r.last_login_at), source: r.source || '' };
    })
  };
}

/** adminUserDetail (users.view): { userId | email } */
function handleAdminUserDetail_(payload, user) {
  requirePerm_(user, 'users.view');
  var row = payload.userId ? findOne_('users', 'user_id', payload.userId) : findOne_('users', 'email', String(payload.email || '').toLowerCase());
  if (!row) throw new AppError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
  var u = toUser_(row, false);
  var credits = { chat: 0, video: 0 };
  try { credits = creditBalance_(u.userId); } catch (e) { /* abaikan */ }
  return {
    user: Object.assign(publicUser_(u), { createdAt: isoOf_(row.created_at), lastLoginAt: isoOf_(row.last_login_at), source: row.source, note: row.note }),
    access: myAccessView_(u.userId), credits: credits,
    transactions: can_(user, 'finance.view') ? findAll_('transactions', 'user_id', u.userId).reverse().slice(0, 30).map(publicTrx_) : [],
    orders: findAll_('service_orders', 'user_id', u.userId).reverse().slice(0, 20).map(function (o) { return svcOrderView_(o, true); }),
    subscriptions: findAll_('subscriptions', 'user_id', u.userId).map(function (s) { return { product: s.product_code, status: s.status, periodEnd: isoOf_(s.period_end), accessUntil: isoOf_(s.access_until) }; })
  };
}

/** adminSetUser (users.manage): { userId, role?, modules?, status?, mentorStatus?, note? } */
function handleAdminSetUser_(payload, user) {
  requirePerm_(user, 'users.manage');
  if (payload.userId === user.userId && payload.role && payload.role !== user.role) throw new AppError_('BAD_REQUEST', 'Tidak bisa mengubah peran akun sendiri.');
  var saved = withLock_(function () {
    var r = findOne_('users', 'user_id', String(payload.userId || ''));
    if (!r) throw new AppError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    var p = {};
    if (payload.role && ROLES.indexOf(payload.role) >= 0) p.role = payload.role;
    if (payload.modules !== undefined) p.modules = (Array.isArray(payload.modules) ? payload.modules : String(payload.modules).split(',')).filter(function (m) { return MODULES[m]; }).join(',');
    if (payload.status && ['active', 'suspended'].indexOf(payload.status) >= 0) { p.status = payload.status; if (payload.status === 'suspended') p.session_ver = (Number(r.session_ver) || 0) + 1; }
    if (payload.mentorStatus && ['pending', 'active', 'rejected', 'suspended'].indexOf(payload.mentorStatus) >= 0) p.mentor_status = payload.mentorStatus;
    if (payload.note !== undefined) p.note = cleanText_(payload.note, 300);
    return update_('users', r._row, p);
  });
  audit_(user, 'set_user', saved.email, payload);
  return { user: publicUser_(toUser_(saved, false)) };
}

/** adminCreateStaff (users.manage): { email, name, role, modules?, password? } — staf/mentor dengan sandi. */
function handleAdminCreateStaff_(payload, user) {
  requirePerm_(user, 'users.manage');
  var email = String(payload.email || '').toLowerCase().trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError_('BAD_REQUEST', 'Email tidak valid.');
  var role = ROLES.indexOf(payload.role) >= 0 ? payload.role : 'admin_konten';
  if (payload.password) checkPasswordRule_(payload.password);
  var saved = withLock_(function () {
    var r = findOne_('users', 'email', email);
    var p = { role: role, modules: csv_(payload.modules), status: 'active' };
    if (role === 'mentor') p.mentor_status = 'active';
    if (payload.name) p.name = cleanText_(payload.name, 120);
    if (payload.password) { p.salt = Utilities.getUuid(); p.pass_hash = hashPassword_(String(payload.password), p.salt); }
    if (r) return update_('users', r._row, p);
    return createUserRow_(Object.assign(p, { email: email, source: 'admin' }));
  });
  audit_(user, 'create_staff', email, { role: role });
  return { user: publicUser_(toUser_(saved, false)) };
}

/* ================= Pengaturan, log, audit ================= */

var APP_SETTING_KEYS = {
  grace_days: 'Masa tenggang setelah langganan berakhir (hari)',
  mayar_fee_pct: 'Estimasi biaya Mayar (%), dicatat otomatis sebagai pengeluaran. 0 = tidak dicatat',
  support_whatsapp: 'Nomor WhatsApp bantuan (628…)',
  announcement: 'Pengumuman singkat di beranda aplikasi (kosongkan bila tidak ada)'
};

/** adminSettings (settings.edit): { save?: {key: value} } */
function handleAdminSettings_(payload, user) {
  requirePerm_(user, 'settings.edit');
  if (payload.save) {
    Object.keys(payload.save).forEach(function (k) { if (APP_SETTING_KEYS[k]) setAppSetting_(k, cleanText_(payload.save[k], 500), APP_SETTING_KEYS[k]); });
    audit_(user, 'settings', '', payload.save);
  }
  var props = PropertiesService.getScriptProperties().getProperties();
  var cfg = {};
  ['SPREADSHEET_ID', 'QUESTIONS_SPREADSHEET_ID', 'QUESTIONS_FOLDER_ID', 'MATERIALS_SPREADSHEET_ID', 'GOOGLE_CLIENT_ID', 'SUPERADMIN_EMAILS', 'MAYAR_API_KEY', 'MAYAR_BASE_URL',
   'WEBHOOK_TOKEN', 'WEBAPP_URL', 'APP_BASE_URL', 'FCM_PROJECT_ID', 'FCM_SERVICE_ACCOUNT', 'FIREBASE_WEB_CONFIG', 'ANTHROPIC_API_KEY', 'GEMINI_API_KEY'].forEach(function (k) { cfg[k] = Boolean(props[k]); });
  var values = {};
  Object.keys(APP_SETTING_KEYS).forEach(function (k) { values[k] = { value: appSetting_(k, k === 'grace_days' ? GRACE_DAYS : ''), note: APP_SETTING_KEYS[k] }; });
  return { settings: values, config: cfg, paymentEnv: paymentEnv_(),
    webhookUrl: props.WEBAPP_URL ? String(props.WEBAPP_URL).replace(/\?.*$/, '') + '?hook=mayar&token=•••' : '(isi WEBAPP_URL)' };
}

/** adminWebhookLog (finance.view) */
function handleAdminWebhookLog_(payload, user) {
  requirePerm_(user, 'finance.view');
  var sh = sheet_('webhook_log'), n = sh.getLastRow();
  if (n < 2) return { items: [] };
  var start = Math.max(2, n - 99);
  var rows = sh.getRange(start, 1, n - start + 1, 6).getValues().reverse();
  return { items: rows.map(function (v) { return { at: isoOf_(v[0]), event: v[1], trxId: v[2], mayarRef: v[3], result: v[4], raw: String(v[5]).slice(0, 600) }; }) };
}

/** adminAudit (users.manage) */
function handleAdminAudit_(payload, user) {
  requirePerm_(user, 'users.manage');
  var sh = sheet_('audit_log'), n = sh.getLastRow();
  if (n < 2) return { items: [] };
  var start = Math.max(2, n - 199);
  return { items: sh.getRange(start, 1, n - start + 1, 6).getValues().reverse().map(function (v) { return { at: isoOf_(v[0]), email: v[2], action: v[3], target: v[4], detail: v[5] }; }) };
}

/** adminMayarLookup (products.edit): { kind: products|tiers, productId?, search? } — bantu isi ID produk/tier. */
function handleAdminMayarLookup_(payload, user) {
  requirePerm_(user, 'products.edit');
  if (payload.kind === 'tiers') {
    var t = mayarRequest_('get', '/memberships/tiers?limit=50&productId=' + encodeURIComponent(String(payload.productId || '')));
    return { items: (t.data || []).map(function (x) { return { id: x.id, name: x.name, status: x.status, productId: x.paymentLinkId }; }) };
  }
  var res = mayarRequest_('get', '/products?limit=50' + (payload.search ? '&search=' + encodeURIComponent(payload.search) : '') + (payload.cursor ? '&startingAfter=' + encodeURIComponent(payload.cursor) : ''));
  return {
    items: (res.data || []).map(function (p) { return { id: p.id, name: p.name, type: p.type, amount: p.amount, link: p.link, mapped: productsByMayarId_(p.id).map(function (x) { return x.code; }) }; }),
    next: res.hasMore ? res.nextStartingAfter : ''
  };
}

/** adminTestWebhook (settings.edit): minta Mayar mengirim webhook uji ke URL terdaftar. */
function handleAdminTestWebhook_(payload, user) {
  requirePerm_(user, 'settings.edit');
  var url = getConfig_('WEBAPP_URL').replace(/\?.*$/, '') + '?hook=mayar&token=' + encodeURIComponent(getConfig_('WEBHOOK_TOKEN'));
  if (payload.register) mayarRequest_('post', '/webhooks/update', { urlHook: url });
  var r = mayarRequest_('post', '/webhooks/test', { urlHook: url });
  audit_(user, 'webhook_test', '', { register: Boolean(payload.register) });
  return { ok: true, result: r.messages || 'terkirim' };
}
