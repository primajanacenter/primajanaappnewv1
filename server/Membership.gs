/**
 * Membership.gs — sinkronisasi langganan Membership Mayar (perpanjangan, ganti tier, berhenti, kedaluwarsa).
 *
 * Sumber kebenaran masa aktif = API Mayar:
 *   GET /hl/v2/memberships/members?productId=..&searchTerm=<email>   (daftar anggota, cari per email)
 *   GET /hl/v2/memberships/members/{memberId}?productId=..           (detail: expiredAt, nextPayment, status, tier)
 *
 * Hak akses = akhir periode dari Mayar + masa tenggang 3 hari. Anggota yang berhenti (unsubscribe) tetap bisa
 * memakai sampai akhir periode yang sudah dibayar + 3 hari.
 *
 * Pemicu:
 *   - webhook membership.* & payment.received (Webhook.gs)
 *   - syncAllMemberships() setiap hari pukul 02.00 WIB (Triggers.gs) — menangkap perubahan yang terlewat
 */

function processMembershipEvent_(event, d) {
  var productId = String(d.productId || d.paymentLinkId || (d.paymentLink && d.paymentLink.id) || '');
  var email = String(d.customerEmail || (d.customer && d.customer.email) || '').toLowerCase().trim();
  if (!productsByMayarId_(productId).length) return 'unmapped_membership:' + productId;
  if (!email) return 'no_email';
  var r = syncMembershipForEmail_(productId, email, 'webhook:' + event.replace('membership.', ''));
  return 'membership:' + r.result;
}

/** Ambil data anggota dari API Mayar lalu terapkan ke subscriptions & access. */
function syncMembershipForEmail_(mayarProductId, email, source) {
  var res;
  try {
    res = mayarRequest_('get', '/memberships/members?productId=' + encodeURIComponent(mayarProductId) + '&searchTerm=' + encodeURIComponent(email) + '&limit=50');
  } catch (err) {
    return { result: 'api_error:' + (err.httpCode || err.message), periodEnd: '' };
  }
  var members = (res.data || []).filter(function (m) {
    var em = String((m.customer && m.customer.email) || m['customer.email'] || '').toLowerCase();
    return em === email;
  });
  if (!members.length) return { result: 'member_not_found', periodEnd: '' };
  // Ambil yang paling baru diperbarui
  members.sort(function (a, b) { return msOf_(b.updatedAt) - msOf_(a.updatedAt); });
  return applyMember_(mayarProductId, members[0], source);
}

function applyMember_(mayarProductId, m, source) {
  var email = String((m.customer && m.customer.email) || m['customer.email'] || '').toLowerCase();
  var detail = m;
  if (m.memberId && !m.expiredAt) {
    try { detail = mayarRequest_('get', '/memberships/members/' + encodeURIComponent(m.memberId) + '?productId=' + encodeURIComponent(mayarProductId)).data || m; }
    catch (e) { detail = m; }
  }
  var status = String(detail.status || m.status || '').toLowerCase();
  var tierId = String(detail.membershipTierId || m.membershipTierId || '');
  var product = pickProductForTier_(productsByMayarId_(mayarProductId), tierId);
  if (!product) return { result: 'unmapped', periodEnd: '' };
  var periodEnd = isoOf_(detail.expiredAt) || isoOf_(detail.nextPayment) || isoOf_(m.nextPayment);
  if (detail.isLifetimePeriod) periodEnd = LIFETIME_END;
  var now = Date.now();
  if (!periodEnd) periodEnd = status === 'active' ? new Date(now + (product.durationDays || 30) * 86400000).toISOString() : new Date(now).toISOString();
  var normStatus = status === 'active' ? 'active' : msOf_(periodEnd) + graceDays_() * 86400000 > now ? 'grace' : 'ended';

  var out = withLock_(function () {
    var urow = ensureUserByEmail_(email, (detail.customer && detail.customer.name) || '', (detail.customer && detail.customer.mobile) || '');
    if (!urow) return { result: 'bad_email', periodEnd: '' };
    var applied = [];
    product.grants.forEach(function (g) {
      if (!g.scope) return;
      // Jangan memendekkan hak dari pembelian lain (paket berdurasi / bundel) untuk scope yang sama.
      var cur = findAll_('access', 'user_id', urow.user_id).filter(function (r) { return r.scope === g.scope; })[0];
      var end = periodEnd;
      if (cur && String(cur.source || '').indexOf('membership') !== 0 && msOf_(cur.period_end) > msOf_(end)) end = isoOf_(cur.period_end);
      var r = grantScopeLocked_(urow.user_id, g.scope, { periodEnd: end, source: 'membership', ref: String(m.memberId || ''), product: product.code });
      applied.push(g.scope + '→' + String(r.access_until).slice(0, 10));
    });
    var accessUntil = isLifetime_(periodEnd) ? periodEnd : new Date(msOf_(periodEnd) + graceDays_() * 86400000).toISOString();
    var subs = findAll_('subscriptions', 'user_id', urow.user_id).filter(function (s) { return s.mayar_product_id === mayarProductId; })[0];
    var rec = {
      user_id: urow.user_id, email: email, product_code: product.code, mayar_product_id: mayarProductId, mayar_member_id: String(m.memberId || ''),
      mayar_tier_id: tierId, status: normStatus, period_end: periodEnd, access_until: accessUntil, last_event: cleanText_(source, 60),
      last_synced_at: nowIso_(), updated_at: nowIso_()
    };
    if (subs) update_('subscriptions', subs._row, rec);
    else { rec.sub_id = newId_('sub'); rec.created_at = nowIso_(); insert_('subscriptions', rec); }
    if (m.memberId && urow.mayar_member_id !== String(m.memberId)) update_('users', urow._row, { mayar_member_id: String(m.memberId) });
    return { result: normStatus + ' ' + applied.join(','), periodEnd: periodEnd, userId: urow.user_id, status: normStatus, product: product };
  });
  return out;
}

/**
 * Sinkronisasi semua anggota semua produk membership. Dipanggil harian (Triggers.gs).
 * Batas: 50 anggota per halaman; berhenti aman sebelum 5 menit dan melanjutkan besok dari kursor terakhir.
 */
function syncAllMemberships() {
  var started = Date.now();
  var props = PropertiesService.getScriptProperties();
  var ids = {};
  allProducts_().forEach(function (p) { if (p.billing === 'membership' && p.mayarProductId) ids[p.mayarProductId] = true; });
  var stats = { products: 0, members: 0, errors: 0 };
  Object.keys(ids).forEach(function (pid) {
    if (Date.now() - started > 270000) return;
    stats.products++;
    var cursor = props.getProperty('MSYNC_' + pid) || '';
    for (var page = 0; page < 40; page++) {
      if (Date.now() - started > 270000) { props.setProperty('MSYNC_' + pid, cursor); return; }
      var res;
      try { res = mayarRequest_('get', '/memberships/members?productId=' + encodeURIComponent(pid) + '&limit=50' + (cursor ? '&startingAfter=' + encodeURIComponent(cursor) : '')); }
      catch (err) { stats.errors++; break; }
      (res.data || []).forEach(function (m) {
        try { applyMember_(pid, m, 'daily'); stats.members++; } catch (e) { stats.errors++; }
        Utilities.sleep(150);   // jaga di bawah batas laju API Mayar
      });
      if (!res.hasMore || !res.nextStartingAfter) { cursor = ''; break; }
      cursor = String(res.nextStartingAfter);
    }
    props.setProperty('MSYNC_' + pid, cursor);
  });
  expireSubscriptions_();
  Logger.log('syncAllMemberships: ' + JSON.stringify(stats));
  return stats;
}

/** Tandai langganan yang lewat masa tenggang & kirim pengingat 3 hari / hari terakhir. */
function expireSubscriptions_() {
  var now = Date.now();
  readAll_('subscriptions').forEach(function (s) {
    var end = msOf_(s.period_end), until = msOf_(s.access_until);
    var st = until <= now ? 'ended' : end <= now ? 'grace' : s.status === 'ended' ? 'active' : s.status;
    if (st !== s.status) update_('subscriptions', s._row, { status: st, updated_at: nowIso_() });
  });
  remindExpiringAccess_();
}

/** Push pengingat: akses berakhir 3 hari lagi, masuk masa tenggang, dan hari terakhir masa tenggang. */
function remindExpiringAccess_() {
  var now = Date.now(), today = dayKey_(now);
  readAll_('access').forEach(function (a) {
    if (isLifetime_(isoOf_(a.period_end))) return;
    var end = msOf_(a.period_end), until = msOf_(a.access_until);
    var daysToEnd = Math.round((end - now) / 86400000), daysToUntil = Math.round((until - now) / 86400000);
    var kind = '';
    if (daysToEnd === 3) kind = 'h3';
    else if (end <= now && until > now && daysToUntil === graceDays_() - 1) kind = 'grace';
    else if (end <= now && until > now && daysToUntil === 0) kind = 'last';
    if (!kind) return;
    var key = 'rem:' + a.user_id + ':' + a.scope + ':' + kind + ':' + today;
    if (findOne_('notif_log', 'key', key)) return;
    var label = scopeLabel_(a.scope);
    var msg = kind === 'h3' ? label + ' berakhir 3 hari lagi. Perpanjang agar tidak terputus.'
      : kind === 'grace' ? label + ' sudah berakhir. Kamu masih bisa memakai selama masa tenggang ' + graceDays_() + ' hari.'
      : 'Hari terakhir masa tenggang ' + label + '. Perpanjang sekarang agar akses tidak tertutup.';
    pushNotify_(a.user_id, 'Masa aktif langganan', msg, '/#/toko');
    insert_('notif_log', { at: nowIso_(), user_id: a.user_id, kind: 'access', key: key, status: 'sent' });
  });
}

/** syncMyMembership (required): pengguna menekan "Periksa status langganan" di aplikasi. */
function handleSyncMyMembership_(payload, user) {
  var cache = CacheService.getScriptCache();
  var key = 'msy_' + user.userId;
  if (cache.get(key)) return handleGetMyAccess_({}, user);
  cache.put(key, '1', 60);
  var ids = {};
  allProducts_().forEach(function (p) { if (p.billing === 'membership' && p.mayarProductId) ids[p.mayarProductId] = true; });
  Object.keys(ids).forEach(function (pid) { try { syncMembershipForEmail_(pid, user.email, 'manual'); } catch (e) { /* abaikan */ } });
  clearAccessMemo_(user.userId);
  return handleGetMyAccess_({}, user);
}
