/**
 * Triggers.gs — semua tugas terjadwal super app. Pasang sekali: jalankan installTriggers() dari editor.
 *
 *   setiap 1 menit  : mentoringCron        — batas respons mentor 30 detik, mulai/akhiri sesi
 *   setiap 15 menit : reconcilePayments    — cek ulang tagihan pending + tarik transaksi lunas dari Mayar
 *                                            (menangkap pembelian lewat link bila webhook terlewat)
 *   setiap jam      : warmQuestionCache, publishAkbarResults, sendReminders (Siap CPNS)
 *   harian 02.00    : syncAllMemberships   — status membership Mayar + pengingat masa aktif (push)
 *   harian 05.00    : dailyOps             — metrik harian & ringkasan admin
 *   bulanan tgl 1   : mentoringArchive     — arsip pesan chat lama
 */

var RECONCILE_MAX_PER_RUN = 20;      // jaga di bawah batas 50 permintaan/menit Mayar
var RECONCILE_LOOKBACK_DAYS = 3;

function reconcilePayments() {
  var cutoff = Date.now() - RECONCILE_LOOKBACK_DAYS * 86400000;
  var pending = readAll_('transactions').filter(function (t) {
    return t.status === 'pending' && (t.channel || 'in_app') === 'in_app' && new Date(t.created_at).getTime() > cutoff;
  });
  var checked = 0, fulfilled = 0, expired = 0, errors = 0;
  pending.slice(0, RECONCILE_MAX_PER_RUN).forEach(function (t) {
    try {
      var after = syncTransaction_(t, 'reconcile');
      checked++;
      if (after.processed === 'ya') fulfilled++;
      if (after.status === 'expired') expired++;
    } catch (err) {
      errors++;
      console.warn('reconcile ' + t.trx_id + ': ' + (err.message || err));
    }
  });
  readAll_('transactions').forEach(function (t) {
    if (t.status === 'pending' && (t.channel || 'in_app') === 'in_app' && new Date(t.created_at).getTime() <= cutoff && isExpired_(t)) {
      update_('transactions', t._row, { status: 'expired', note: 'kedaluwarsa (rekonsiliasi)' });
      expired++;
    }
  });
  var pulled = { checked: 0, processed: 0 };
  try { pulled = pullPaidMayarTransactions_(); } catch (err) { errors++; console.warn('pullPaid: ' + (err.message || err)); }
  Logger.log('reconcilePayments: dicek ' + checked + ', aktif ' + fulfilled + ', kedaluwarsa ' + expired + ', galat ' + errors +
    ' · tarik Mayar: ' + pulled.checked + ' dicek, ' + pulled.processed + ' diproses');
  return { checked: checked, fulfilled: fulfilled, expired: expired, errors: errors, pulled: pulled };
}

/**
 * Tarik transaksi LUNAS dari Mayar sejak putaran terakhir (GET /hl/v2/transactions) dan proses yang belum
 * tercatat. Ini cadangan bila webhook pembelian lewat link produk tidak sampai.
 */
function pullPaidMayarTransactions_() {
  var props = PropertiesService.getScriptProperties();
  var since = Number(props.getProperty('PULL_SINCE') || 0) || Date.now() - 2 * 86400000;
  var startAt = since - 3600000;   // tumpang tindih 1 jam agar tidak ada yang terlewat
  var cursor = '', checked = 0, processed = 0, newest = since;
  for (var page = 0; page < 10; page++) {
    var res = mayarRequest_('get', '/transactions?status=paid&limit=50&startAt=' + startAt + (cursor ? '&startingAfter=' + encodeURIComponent(cursor) : ''));
    (res.data || []).forEach(function (t) {
      checked++;
      var id = String(t.id || '');
      if (!id) return;
      newest = Math.max(newest, Number(t.createdAt) || 0);
      if (findOne_('transactions', 'mayar_trx_id', id)) return;
      var pid = String(t.paymentLinkId || (t.paymentLink && t.paymentLink.id) || '');
      var d = { id: id, productId: pid, customerEmail: (t.customer && t.customer.email) || '', amount: t.amount, customerName: (t.customer && t.customer.name) || '' };
      if (!productsByMayarId_(pid).length && !matchTransaction_(d)) return;   // bukan produk super app (biarkan)
      try { processPaymentEvent_(d, 'pull'); processed++; } catch (e) { console.warn('pull ' + id + ': ' + e); }
    });
    if (!res.hasMore || !res.nextStartingAfter) break;
    cursor = String(res.nextStartingAfter);
  }
  props.setProperty('PULL_SINCE', String(Math.max(newest, Date.now() - 3600000)));
  return { checked: checked, processed: processed };
}

/** Tugas mentoring tiap menit (lihat Mentor_Domain.gs). */
function mentoringCron() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;
  try { _resetMemo_(); processTimeouts_(); SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
}

function installTriggers() {
  var want = {
    mentoringCron: function (b) { return b.everyMinutes(1); },
    reconcilePayments: function (b) { return b.everyMinutes(15); },
    warmQuestionCache: function (b) { return b.everyHours(1); },
    publishAkbarResults: function (b) { return b.everyHours(1); },
    sendReminders: function (b) { return b.everyHours(1); },
    syncAllMemberships: function (b) { return b.everyDays(1).atHour(2).inTimezone('Asia/Jakarta'); },
    dailyOps: function (b) { return b.everyDays(1).atHour(5).inTimezone('Asia/Jakarta'); },
    mentoringArchive: function (b) { return b.onMonthDay(1).atHour(3).inTimezone('Asia/Jakarta'); }
  };
  ScriptApp.getProjectTriggers().forEach(function (t) { if (want[t.getHandlerFunction()]) ScriptApp.deleteTrigger(t); });
  Object.keys(want).forEach(function (fn) {
    want[fn](ScriptApp.newTrigger(fn).timeBased()).create();
    Logger.log('Pemicu terpasang: ' + fn);
  });
}

/* Nama lama tetap ada agar panduan lama tidak membingungkan. */
function installPaymentTrigger() { installTriggers(); }
