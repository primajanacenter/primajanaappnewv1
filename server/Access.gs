/**
 * Access.gs — hak akses per lingkup (scope) untuk semua modul + masa tenggang.
 *
 * Satu baris sheet "access" per pengguna × scope:
 *   period_end   akhir masa aktif yang dibayar (dari durasi produk atau masa aktif membership Mayar)
 *   access_until period_end + GRACE_DAYS (masa tenggang 3 hari). Akses dicek terhadap kolom ini.
 *   Selamanya (sekali beli) → period_end = access_until = 2099-12-31.
 *
 * Scope yang dipakai: cpns.premium, cpns.skb, skd.*, stats.premium, q.premium, lpdp.tbs,
 *   tka.<mapel>, tka.all, tka.minat. Admin bisa membuat scope baru untuk kelas baru.
 *
 * Kompatibilitas Siap CPNS: cpns.premium & cpns.skb juga ditulis ke users.premium_until / skb_until agar
 * seluruh kode modul CPNS lama tetap bekerja tanpa diubah.
 */

var GRACE_DAYS = 3;

function graceDays_() { return Math.max(0, toNum_(appSetting_('grace_days', GRACE_DAYS))); }

function isLifetime_(iso) { return String(iso || '').indexOf('2099') === 0; }

/** Semua baris access milik pengguna (memo per permintaan). */
function accessRows_(userId) {
  var key = 'acc_' + userId;
  if (_memo[key]) return _memo[key];
  var list = [];
  try { list = findAll_('access', 'user_id', userId); } catch (e) { list = []; }
  _memo[key] = list;
  return list;
}

function clearAccessMemo_(userId) { delete _memo['acc_' + userId]; delete _memo['ent_' + userId]; }

/** Apakah pengguna punya salah satu scope (aktif atau dalam masa tenggang)? */
function hasAnyScope_(user, scopes) {
  if (!user) return false;
  if (isStaff_(user)) return true;   // staf boleh melihat semua konten untuk keperluan kurasi
  var now = Date.now();
  var list = (Array.isArray(scopes) ? scopes : String(scopes || '').split(',')).map(function (s) { return String(s).trim(); }).filter(Boolean);
  return accessRows_(user.userId).some(function (r) { return list.indexOf(r.scope) >= 0 && msOf_(r.access_until) > now; });
}

function hasScope_(user, scope) { return hasAnyScope_(user, [scope]); }

/** Tampilan hak akses untuk frontend. */
function myAccessView_(userId) {
  var now = Date.now();
  return accessRows_(userId).map(function (r) {
    var end = msOf_(r.period_end), until = msOf_(r.access_until);
    return {
      scope: r.scope, label: scopeLabel_(r.scope), periodEnd: isoOf_(r.period_end), accessUntil: isoOf_(r.access_until),
      lifetime: isLifetime_(isoOf_(r.period_end)), active: until > now, inGrace: end <= now && until > now,
      daysLeft: until > now ? Math.ceil((until - now) / 86400000) : 0, source: r.source, product: r.product_code
    };
  }).sort(function (a, b) { return (b.active - a.active) || (a.label < b.label ? -1 : 1); });
}

/**
 * Tambah/perpanjang satu scope. Dipanggil di dalam withLock_.
 * opts: { days (0 = selamanya), periodEnd (ISO, menimpa: dipakai membership), source, ref, product }
 */
function grantScopeLocked_(userId, scope, opts) {
  scope = String(scope || '').trim();
  if (!scope) return null;
  var now = Date.now();
  var rows = findAll_('access', 'user_id', userId).filter(function (r) { return r.scope === scope; });
  var cur = rows[0] || null;
  var periodEnd;
  if (opts.periodEnd) {
    periodEnd = isoOf_(opts.periodEnd);
  } else if (!opts.days) {
    periodEnd = LIFETIME_END;
  } else {
    var curEnd = cur ? msOf_(cur.period_end) : 0;
    if (cur && isLifetime_(isoOf_(cur.period_end))) periodEnd = isoOf_(cur.period_end);
    else periodEnd = new Date(Math.max(curEnd, now) + Number(opts.days) * 86400000).toISOString();
  }
  // Pembelian sekali-beli/selamanya tidak boleh dipendekkan oleh membership atau paket berdurasi.
  if (cur && isLifetime_(isoOf_(cur.period_end)) && !opts.force) periodEnd = isoOf_(cur.period_end);
  var accessUntil = isLifetime_(periodEnd) ? periodEnd : new Date(msOf_(periodEnd) + graceDays_() * 86400000).toISOString();
  var rec = { period_end: periodEnd, access_until: accessUntil, source: opts.source || '', ref: opts.ref || '', product_code: opts.product || '', updated_at: nowIso_() };
  var saved;
  if (cur) saved = update_('access', cur._row, rec);
  else { rec.user_id = userId; rec.scope = scope; rec.created_at = nowIso_(); insert_('access', rec); saved = rec; }
  mirrorCpnsScope_(userId, scope, accessUntil);
  clearAccessMemo_(userId);
  return saved;
}

/** Cabut/akhiri scope (admin atau refund): access_until = sekarang. */
function revokeScopeLocked_(userId, scope, note) {
  var row = findAll_('access', 'user_id', userId).filter(function (r) { return r.scope === scope; })[0];
  if (!row) return null;
  var now = nowIso_();
  var saved = update_('access', row._row, { period_end: now, access_until: now, source: 'revoked', ref: note || row.ref, updated_at: now });
  mirrorCpnsScope_(userId, scope, now);
  clearAccessMemo_(userId);
  return saved;
}

/** Salin cpns.premium / cpns.skb ke kolom users agar modul Siap CPNS tetap bekerja. */
function mirrorCpnsScope_(userId, scope, accessUntil) {
  if (scope !== 'cpns.premium' && scope !== 'cpns.skb') return;
  var u = findOne_('users', 'user_id', userId);
  if (!u) return;
  if (scope === 'cpns.premium') update_('users', u._row, { plan: msOf_(accessUntil) > Date.now() ? 'premium' : 'free', premium_until: accessUntil });
  else update_('users', u._row, { skb_until: accessUntil });
}

/**
 * Terapkan daftar grants dari produk/transaksi. Dipanggil di dalam withLock_ (fulfillTransaction_).
 * @returns {Array} ringkasan yang diterapkan (disimpan di transactions.note)
 */
function applyGrantsLocked_(userId, grants, ctx) {
  var applied = [];
  (grants || []).forEach(function (g) {
    try {
      if (g.scope) {
        var r = grantScopeLocked_(userId, g.scope, { days: toNum_(g.days), periodEnd: ctx.periodEnd || '', source: ctx.source || 'trx', ref: ctx.ref || '', product: ctx.product || '' });
        applied.push(g.scope + '→' + String(r.access_until).slice(0, 10));
      } else if (g.credit) {
        mtAddCredit_(userId, g.credit === 'video' ? 'video' : 'chat', Math.max(1, Math.round(toNum_(g.qty) || 1)), 'PURCHASE', ctx.ref || '', 'Pembelian ' + (ctx.product || ''));
        applied.push('kredit ' + g.credit + ' +' + (g.qty || 1));
      } else if (g.service) {
        var o = createVoucherOrderLocked_(userId, g.service, ctx);
        applied.push('order ' + (o ? o.order_id : g.service));
      } else if (g.research) {
        var ok = markResearchPaidLocked_(g.research, ctx.ref);
        applied.push('riset ' + g.research + (ok ? ' dibayar' : ''));
      } else if (g.order) {
        var paid = markServiceOrderPaidLocked_(g.order, ctx.ref);
        applied.push('order ' + g.order + (paid ? ' dibayar' : ''));
      }
    } catch (e) {
      console.error('Grant gagal ' + JSON.stringify(g) + ': ' + (e && e.stack || e));
      applied.push('GAGAL ' + JSON.stringify(g));
    }
  });
  return applied;
}

/* ================= Handler ================= */

/** getMyAccess (required): hak akses + langganan + transaksi terbaru. */
function handleGetMyAccess_(payload, user) {
  var trx = findAll_('transactions', 'user_id', user.userId).reverse().slice(0, 30).map(publicTrx_);
  var subs = findAll_('subscriptions', 'user_id', user.userId).map(function (s) {
    var p = productByCode_(s.product_code);
    return { product: s.product_code, name: p ? p.name : s.product_code, status: s.status, periodEnd: isoOf_(s.period_end), accessUntil: isoOf_(s.access_until), link: p ? p.mayarLink : '' };
  });
  return { access: myAccessView_(user.userId), subscriptions: subs, transactions: trx, graceDays: graceDays_() };
}

/** checkAccess (optional): { scopes } → dipakai halaman statis untuk memeriksa akses. */
function handleCheckAccess_(payload, user) {
  var scopes = Array.isArray(payload.scopes) ? payload.scopes : String(payload.scopes || '').split(',');
  if (!user) return { loggedIn: false, allowed: false };
  return { loggedIn: true, allowed: hasAnyScope_(user, scopes), user: publicUser_(user), access: myAccessView_(user.userId) };
}

/** adminGrantAccess (users.manage atau finance.edit): { email, scope, days, note } */
function handleAdminGrantAccess_(payload, user) {
  if (!can_(user, 'users.manage') && !can_(user, 'finance.edit')) throw new AppError_('FORBIDDEN', 'Anda tidak punya akses untuk fitur ini.');
  var email = String(payload.email || '').toLowerCase().trim();
  var scope = String(payload.scope || '').trim();
  if (!scope) throw new AppError_('BAD_REQUEST', 'Pilih hak akses.');
  var res = withLock_(function () {
    var row = ensureUserByEmail_(email, '', '');
    if (!row) throw new AppError_('BAD_REQUEST', 'Email tidak valid.');
    if (payload.revoke) return revokeScopeLocked_(row.user_id, scope, 'admin: ' + cleanText_(payload.note, 80));
    return grantScopeLocked_(row.user_id, scope, { days: Math.max(0, Math.round(toNum_(payload.days))), source: 'admin', ref: cleanText_(payload.note, 80), force: Boolean(payload.force) });
  });
  audit_(user, payload.revoke ? 'revoke_access' : 'grant_access', email, { scope: scope, days: payload.days, note: payload.note });
  return { ok: true, access: res };
}
