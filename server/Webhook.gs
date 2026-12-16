/**
 * Webhook.gs — SATU webhook Mayar untuk seluruh super app.
 *
 * URL yang didaftarkan di Mayar (Integrasi → Webhook):
 *     <URL Web App /exec>?hook=mayar&token=<WEBHOOK_TOKEN>
 * (Apps Script tidak bisa membaca header dan Mayar tidak menandatangani webhook, jadi token rahasia ada di URL.)
 *
 * Event yang ditangani:
 *   payment.received                     → (a) tagihan dari aplikasi (Payment Request) ATAU
 *                                          (b) pembelian lewat link produk Mayar (produk digital / membership)
 *   membership.newMemberRegistered       ┐
 *   membership.changeTierMemberRegistered│→ sinkronisasi status membership dari API Mayar
 *   membership.memberUnsubscribed        │  (akses tetap sampai akhir periode + masa tenggang 3 hari)
 *   membership.memberExpired             ┘
 *   payment.reminder                     → hanya dicatat
 *
 * Prinsip keamanan:
 *  1. Token salah → diabaikan tanpa petunjuk.
 *  2. Isi webhook hanya PEMICU. Status lunas, nominal, email pembeli, dan masa membership selalu dicek ulang
 *     ke API Mayar sebelum hak akses diberikan.
 *  3. Idempoten: transaksi yang sama tidak pernah diproses dua kali.
 *  4. Semua webhook dicatat di sheet webhook_log. Yang tidak dikenali ditandai "review" di transactions
 *     agar terlihat di dashboard keuangan.
 *
 * Catatan: Apps Script membalas POST dengan redirect 302, sehingga riwayat webhook di dashboard Mayar bisa
 * tercatat gagal walau sudah diproses. Aman: rekonsiliasi otomatis tiap 15 menit menangkap yang terlewat.
 */

function handleMayarWebhook_(e) {
  var expected = getConfigOptional_('WEBHOOK_TOKEN', '');
  var given = String((e.parameter && e.parameter.token) || '');
  if (!expected || !safeEqual_(given, expected)) return { received: false };

  var raw = (e.postData && e.postData.contents) || '';
  var body = {};
  try { body = JSON.parse(raw); } catch (err) { body = {}; }
  var event = String(body.event || body['event.received'] || body.type || '');
  var d = body.data || {};
  var result = 'ignored', trxRef = '';

  try {
    if (/^membership\./.test(event)) {
      result = processMembershipEvent_(event, d);
    } else if (event === 'payment.received' || (!event && (d.transactionStatus || d.status))) {
      var r = processPaymentEvent_(d, 'webhook');
      result = r.result; trxRef = r.trxId || '';
    } else if (event === 'payment.reminder') {
      result = 'reminder';
    }
  } catch (err) {
    result = 'error:' + (err.code || '') + ' ' + String(err.message || err).slice(0, 120);
    console.error(err && err.stack ? err.stack : err);
  }

  try {
    insert_('webhook_log', {
      received_at: nowIso_(), event: cleanText_(event, 60), trx_id: trxRef,
      mayar_ref: cleanText_(String(d.transactionId || d.id || ''), 80), result: cleanText_(result, 200), raw_json: cleanText_(raw, 4000)
    });
  } catch (err) { console.error('Gagal mencatat webhook: ' + err); }
  return { received: true };
}

/**
 * Proses satu pembayaran (dari webhook atau rekonsiliasi). d = data webhook atau objek transaksi Mayar.
 * @returns {{result:string, trxId?:string}}
 */
function processPaymentEvent_(d, source) {
  // (a) Tagihan yang dibuat aplikasi
  var trx = matchTransaction_(d);
  if (trx) {
    if (trx.processed === 'ya') return { result: 'already_processed', trxId: trx.trx_id };
    var after = syncTransaction_(trx, source);
    return { result: after.processed === 'ya' ? 'fulfilled' : 'not_paid:' + after.status, trxId: trx.trx_id };
  }
  // (b) Pembelian lewat link produk Mayar
  var mayarTrxId = String(d.id || d.transactionId || '');
  var productId = String(d.productId || (d.paymentLink && d.paymentLink.id) || d.paymentLinkId || '');
  if (!mayarTrxId) return { result: 'no_id' };
  var dup = findOne_('transactions', 'mayar_trx_id', mayarTrxId);
  if (dup && dup.processed === 'ya') return { result: 'already_processed', trxId: dup.trx_id };

  var candidates = productsByMayarId_(productId);
  var verified = verifyMayarTransaction_(mayarTrxId);   // { paid, email, amount, name, mobile, paymentLinkId, status }
  if (!candidates.length && verified.paymentLinkId) candidates = productsByMayarId_(verified.paymentLinkId);
  var email = String(d.forceEmail || verified.email || d.customerEmail || '').toLowerCase().trim();

  if (!candidates.length) {
    var rid = recordReviewTrx_(d, verified, 'Produk Mayar belum dipetakan di sheet products (mayar_product_id ' + productId + ').');
    return { result: 'unmapped_product', trxId: rid };
  }
  if (!verified.paid) return { result: 'not_paid:' + verified.status };
  if (!email) { var rid2 = recordReviewTrx_(d, verified, 'Email pembeli kosong.'); return { result: 'no_email', trxId: rid2 }; }

  var product = pickProductForTier_(candidates, String(d.membershipTierId || ''));
  var isMembership = candidates.some(function (p) { return p.billing === 'membership'; });
  var amount = Number(verified.amount || d.amount) || 0;

  var trxId = withLock_(function () {
    var again = findOne_('transactions', 'mayar_trx_id', mayarTrxId);
    if (again) return again.trx_id;
    var urow = ensureUserByEmail_(email, verified.name || d.customerName, verified.mobile || d.customerMobile);
    var id = newId_('trx');
    insert_('transactions', {
      trx_id: id, user_id: urow.user_id, email: email, plan_id: product.code, plan_name: product.name, duration_days: product.durationDays || 0,
      amount: amount, status: 'pending', mayar_id: productId, mayar_trx_id: mayarTrxId, payment_url: '', created_at: nowIso_(),
      expires_at: '', processed: 'tidak', kind: isMembership ? 'membership' : 'catalog', ref_id: product.code, product_code: product.code,
      module: product.module, channel: isMembership ? 'membership' : 'link', qty: 1, mayar_product_id: productId,
      grants_json: JSON.stringify(isMembership ? [] : product.grants), source: source
    });
    return id;
  });

  if (isMembership) {
    // Masa aktif mengikuti data membership di Mayar
    var sync = syncMembershipForEmail_(productId, String(verified.email || email).toLowerCase(), source);
    withLock_(function () {
      var t = findOne_('transactions', 'trx_id', trxId);
      if (t.processed !== 'ya') {
        var done = update_('transactions', t._row, { status: 'paid', paid_at: nowIso_(), processed: 'ya', premium_until: sync.periodEnd || '', note: cleanText_('membership: ' + sync.result, 300) });
        try { creditAffiliateLocked_(done); } catch (e) { /* abaikan */ }
        try { recordIncomeLocked_(done); } catch (e) { console.warn('Buku besar gagal: ' + e); }
      }
    });
    try { pushNotify_(findOne_('transactions', 'trx_id', trxId).user_id, 'Langganan aktif', product.name + ' aktif. Terima kasih!', '/#/akses'); } catch (e) { /* abaikan */ }
    return { result: 'membership:' + sync.result, trxId: trxId };
  }
  var after2 = fulfillTransaction_(trxId, source);
  return { result: after2.processed === 'ya' ? 'fulfilled_link' : 'not_fulfilled', trxId: trxId };
}

/** Cek detail transaksi ke API Mayar. Tidak memakai isi webhook. */
function verifyMayarTransaction_(mayarTrxId) {
  var out = { paid: false, status: 'unknown', email: '', amount: 0, name: '', mobile: '', paymentLinkId: '' };
  try {
    var t = mayarRequest_('get', '/transactions/' + encodeURIComponent(mayarTrxId)).data || {};
    var cust = t.customer || t.givenCustomer || {};
    out.status = String(t.status || '').toLowerCase();
    out.paid = PAID_STATUSES.indexOf(out.status) >= 0;
    out.email = String(cust.email || t.customerEmail || '').toLowerCase();
    out.name = String(cust.name || ''); out.mobile = String(cust.mobile || '');
    out.amount = Number(t.amount) || 0;
    out.paymentLinkId = String((t.paymentLink && t.paymentLink.id) || t.paymentLinkId || '');
  } catch (err) {
    out.status = 'verify_error:' + (err.httpCode || err.message || '');
  }
  return out;
}

function recordReviewTrx_(d, verified, note) {
  var mayarTrxId = String(d.id || d.transactionId || '');
  return withLock_(function () {
    var ex = mayarTrxId ? findOne_('transactions', 'mayar_trx_id', mayarTrxId) : null;
    if (ex) return ex.trx_id;
    var id = newId_('trx');
    insert_('transactions', {
      trx_id: id, user_id: '', email: String(verified.email || d.customerEmail || '').toLowerCase(), plan_id: '', plan_name: String(d.productName || ''),
      amount: Number(verified.amount || d.amount) || 0, status: 'review', mayar_id: String(d.productId || ''), mayar_trx_id: mayarTrxId,
      created_at: nowIso_(), processed: 'tidak', kind: 'unknown', channel: 'link', mayar_product_id: String(d.productId || ''),
      note: cleanText_(note + ' Status Mayar: ' + verified.status, 300), source: 'webhook'
    });
    return id;
  });
}

/** Cocokkan webhook dengan tagihan dari aplikasi: id transaksi Mayar → id payment request → email + nominal. */
function matchTransaction_(d) {
  var ids = [d.transactionId, d.id, d.paymentLinkTransactionId].filter(Boolean).map(String);
  for (var i = 0; i < ids.length; i++) {
    var t = findOne_('transactions', 'mayar_trx_id', ids[i]);
    if (t && t.channel !== 'link' && t.channel !== 'membership') return t;
  }
  var refs = [d.productId, d.paymentLinkId, d.paymentRequestId, d.id].filter(Boolean).map(String);
  for (var j = 0; j < refs.length; j++) {
    var t2 = findOne_('transactions', 'mayar_id', refs[j]);
    if (t2 && (t2.channel || 'in_app') === 'in_app' && t2.payment_url) return t2;
  }
  // Cadangan terakhir: tagihan aplikasi yang masih pending dengan email & nominal sama
  var email = String(d.customerEmail || '').toLowerCase();
  if (email && !productsByMayarId_(d.productId).length) {
    var cands = findAll_('transactions', 'email', email).filter(function (t) {
      return t.status === 'pending' && Number(t.amount) === Number(d.amount) && t.mayar_id && (t.channel || 'in_app') === 'in_app';
    });
    if (cands.length) return cands[cands.length - 1];
  }
  return null;
}

/** Bandingkan string tanpa berhenti di karakter pertama yang berbeda. */
function safeEqual_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * claimPurchase (required): { mayarTrxId, payerEmail }
 * Untuk pembeli yang membayar lewat link Mayar dengan email BERBEDA dari email akunnya.
 * Syarat: transaksi lunas di Mayar, email pembayar cocok, dan email pembayar belum pernah login (akun "invited").
 */
function handleClaimPurchase_(payload, user) {
  var id = String(payload.mayarTrxId || '').trim();
  var payer = String(payload.payerEmail || '').toLowerCase().trim();
  if (id.length < 6 || !/@/.test(payer)) throw new AppError_('BAD_REQUEST', 'Isi ID transaksi Mayar (dari email bukti bayar) dan email yang dipakai saat membayar.');
  var guard = loginRateGuard_('claim_' + user.userId);
  var v = verifyMayarTransaction_(id);
  if (!v.paid || v.email !== payer) { guard.fail(); throw new AppError_('BAD_REQUEST', 'Transaksi tidak ditemukan, belum lunas, atau email pembayar tidak cocok.'); }
  guard.ok();
  if (payer !== user.email) {
    // Pembayaran berikutnya (mis. perpanjangan membership) dengan email ini otomatis masuk ke akun yang login
    setAppSetting_('alias:' + payer, user.userId, 'alias email pembayar → akun ' + user.email);
    withLock_(function () {
      var ph = findOne_('users', 'email', payer);
      if (ph && ph.status !== 'invited') throw new AppError_('FORBIDDEN', 'Email pembayar sudah punya akun sendiri. Masuk dengan email tersebut.');
      if (ph) {
        // Pindahkan hak & transaksi dari akun sementara ke akun yang login
        findAll_('access', 'user_id', ph.user_id).forEach(function (a) {
          grantScopeLocked_(user.userId, a.scope, { periodEnd: isoOf_(a.period_end), source: 'claim', ref: a.ref, product: a.product_code });
          update_('access', a._row, { user_id: 'merged:' + user.userId });
        });
        findAll_('transactions', 'user_id', ph.user_id).forEach(function (t) { update_('transactions', t._row, { user_id: user.userId, email: user.email, note: cleanText_((t.note || '') + ' [klaim dari ' + payer + ']', 300) }); });
        findAll_('subscriptions', 'user_id', ph.user_id).forEach(function (s) { update_('subscriptions', s._row, { user_id: user.userId }); });
        update_('users', ph._row, { status: 'suspended', note: 'digabung ke ' + user.email });
      }
    });
  }
  var t0 = findOne_('transactions', 'mayar_trx_id', id);
  if (!t0) processPaymentEvent_({ id: id, productId: v.paymentLinkId, customerEmail: user.email, forceEmail: user.email, amount: v.amount }, 'claim');
  audit_(user, 'claim_purchase', id, { payer: payer });
  clearAccessMemo_(user.userId);
  return handleGetMyAccess_({}, user);
}
