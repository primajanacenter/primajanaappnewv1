/**
 * ServiceOrders.gs — order jasa (konsultan, layanan beasiswa/lomba/tugas akhir, review, press).
 * Menggantikan aplikasi "order/" lama. Alur:
 *
 *   klien isi formulir → harga tetap? ── ya → status menunggu_pembayaran → tagihan Mayar otomatis
 *                                    └─ tidak (harga "mulai"/0) → menunggu_harga → admin isi harga → klien bayar
 *   lunas (webhook) → status baru + kartu otomatis di papan "Order Jasa" → tim kerjakan
 *   kartu dipindah (Dikerjakan / Revisi / Selesai) → status order ikut berubah + push ke klien
 *   layanan dari bundel → status perlu_detail → klien mengisi detail → baru
 */

var ORDER_STATUSES = ['menunggu_harga', 'menunggu_pembayaran', 'perlu_detail', 'baru', 'dikerjakan', 'revisi', 'selesai', 'dibatalkan'];
var ORDER_STATUS_LABEL = {
  menunggu_harga: 'Menunggu harga dari admin', menunggu_pembayaran: 'Menunggu pembayaran', perlu_detail: 'Perlu detail dari Anda',
  baru: 'Diterima, antre dikerjakan', dikerjakan: 'Sedang dikerjakan', revisi: 'Revisi', selesai: 'Selesai', dibatalkan: 'Dibatalkan'
};
var COLUMN_TO_STATUS = { baru: 'baru', dikerjakan: 'dikerjakan', revisi: 'revisi', review: 'dikerjakan', selesai: 'selesai' };

function needsQuote_(p) { return !(p.price > 0) || /ditentukan admin/i.test(p.description || ''); }

function svcOrderView_(o, staffView) {
  var v = {
    orderId: o.order_id, serviceCode: o.service_code, serviceName: o.service_name, details: o.details, deadline: o.deadline ? String(isoOf_(o.deadline)).slice(0, 10) : '',
    price: toNum_(o.price), status: o.status, statusLabel: ORDER_STATUS_LABEL[o.status] || o.status, trxId: o.trx_id, files: parseJsonSafe_(o.files_json, []),
    resultUrl: o.result_url, createdAt: isoOf_(o.created_at), updatedAt: isoOf_(o.updated_at), paidAt: isoOf_(o.paid_at), completedAt: isoOf_(o.completed_at),
    whatsapp: o.whatsapp, source: o.source || 'app', paidAmount: toNum_(o.paid_amount)
  };
  if (staffView) Object.assign(v, { email: o.email, name: o.name, userId: o.user_id, cardId: o.card_id, assigneeId: o.assignee_id, internalNote: o.internal_note, clientPaid: hasClientPaid_(o) ? toNum_(o.client_paid) : null });
  return v;
}

/* ================= Klien ================= */

/** getServices (none): katalog jasa dikelompokkan. */
function handleGetServices_() {
  var list = allProducts_().filter(function (p) { return p.status === 'active' && p.type === 'service'; }).sort(function (a, b) { return a.order - b.order; });
  var groups = {};
  list.forEach(function (p) {
    var g = /^BEA-/.test(p.code) ? 'Beasiswa' : /^LMB-/.test(p.code) ? 'Lomba' : /^TA-/.test(p.code) ? 'Tugas Akhir' : /^KOL-/.test(p.code) ? 'Kolaborasi' : /^PRS-/.test(p.code) ? 'Penerbitan Buku' : 'Konsultan & Desain';
    (groups[g] = groups[g] || []).push(Object.assign(publicProduct_(p), { quote: needsQuote_(p) }));
  });
  return { groups: Object.keys(groups).map(function (k) { return { name: k, services: groups[k] }; }) };
}

/** createServiceOrder (required): { serviceCode, details, deadline, whatsapp, qty?, files?: [{name,mime,b64}] } */
function handleCreateServiceOrder_(payload, user) {
  var p = productByCode_(payload.serviceCode);
  if (!p || p.status !== 'active' || p.type !== 'service') throw new AppError_('NOT_FOUND', 'Layanan tidak ditemukan.');
  var details = cleanLong_(payload.details, 4000);
  if (details.length < 10) throw new AppError_('BAD_REQUEST', 'Ceritakan kebutuhan Anda minimal 10 karakter.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(payload.deadline || ''))) throw new AppError_('BAD_REQUEST', 'Pilih tanggal deadline.');
  if (msOf_(payload.deadline + 'T23:59:59+07:00') < Date.now()) throw new AppError_('BAD_REQUEST', 'Deadline tidak boleh di masa lalu.');
  var wa = String(payload.whatsapp || '').replace(/[^\d]/g, '').replace(/^0/, '62');
  if (wa.length < 9) throw new AppError_('BAD_REQUEST', 'Isi nomor WhatsApp yang aktif.');
  var files = (payload.files || []).slice(0, 3).map(function (f) { return saveUploadToDrive_(f, 'Order Jasa', false); });
  var qty = Math.max(1, Math.min(p.qtyMax, Math.round(toNum_(payload.qty) || 1)));
  var quote = needsQuote_(p);
  var id = 'ORD-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyMMdd') + '-' + Utilities.getUuid().slice(0, 4).toUpperCase();
  withLock_(function () {
    insert_('service_orders', {
      order_id: id, user_id: user.userId, email: user.email, name: user.name, whatsapp: wa, service_code: p.code, service_name: p.name + (qty > 1 ? ' × ' + qty : ''),
      details: details, deadline: payload.deadline, price: quote ? '' : p.price * qty, status: quote ? 'menunggu_harga' : 'menunggu_pembayaran',
      files_json: JSON.stringify(files), created_at: nowIso_(), updated_at: nowIso_()
    });
    if (!user.phone) update_('users', user._row, { phone: wa });
  });
  if (quote) {
    notifyStaff_('orders.manage', 'Order baru perlu harga', p.name + ' dari ' + (user.name || user.email), '/#/admin/order', 'jasa');
    return { order: svcOrderView_(findOne_('service_orders', 'order_id', id)), next: 'quote' };
  }
  var pay = handleCheckoutProduct_({ code: p.code, orderId: id }, user);
  withLock_(function () { var o = findOne_('service_orders', 'order_id', id); update_('service_orders', o._row, { trx_id: pay.trxId || '' }); });
  return { order: svcOrderView_(findOne_('service_orders', 'order_id', id)), payment: pay, next: 'pay' };
}

/** payServiceOrder (required): { orderId } → tagihan (untuk order yang sudah diberi harga). */
function handlePayServiceOrder_(payload, user) {
  var o = findOne_('service_orders', 'order_id', String(payload.orderId || ''));
  if (!o || o.user_id !== user.userId) throw new AppError_('NOT_FOUND', 'Order tidak ditemukan.');
  var pay = handleCheckoutProduct_({ code: o.service_code, orderId: o.order_id }, user);
  withLock_(function () { var r = findOne_('service_orders', 'order_id', o.order_id); update_('service_orders', r._row, { trx_id: pay.trxId || r.trx_id }); });
  return { payment: pay };
}

/** myServiceOrders (required) */
function handleMyServiceOrders_(payload, user) {
  return { orders: findAll_('service_orders', 'user_id', user.userId).reverse().map(function (o) { return svcOrderView_(o, false); }) };
}

/** submitOrderDetails (required): { orderId, details, deadline, whatsapp, files? } — untuk order dari bundel. */
function handleSubmitOrderDetails_(payload, user) {
  var o = findOne_('service_orders', 'order_id', String(payload.orderId || ''));
  if (!o || o.user_id !== user.userId || o.status !== 'perlu_detail') throw new AppError_('NOT_FOUND', 'Order tidak ditemukan.');
  var details = cleanLong_(payload.details, 4000);
  if (details.length < 10) throw new AppError_('BAD_REQUEST', 'Ceritakan kebutuhan Anda minimal 10 karakter.');
  var files = (payload.files || []).slice(0, 3).map(function (f) { return saveUploadToDrive_(f, 'Order Jasa', false); });
  withLock_(function () {
    var r = findOne_('service_orders', 'order_id', o.order_id);
    update_('service_orders', r._row, { details: details, deadline: /^\d{4}-\d{2}-\d{2}$/.test(String(payload.deadline || '')) ? payload.deadline : r.deadline,
      whatsapp: String(payload.whatsapp || r.whatsapp).replace(/[^\d]/g, ''), files_json: JSON.stringify(files), updated_at: nowIso_() });
    startOrderWorkLocked_(findOne_('service_orders', 'order_id', o.order_id));
  });
  return { order: svcOrderView_(findOne_('service_orders', 'order_id', o.order_id)) };
}

/** cancelServiceOrder (required): hanya sebelum dibayar. */
function handleCancelServiceOrder_(payload, user) {
  var o = withLock_(function () {
    var r = findOne_('service_orders', 'order_id', String(payload.orderId || ''));
    if (!r || r.user_id !== user.userId) throw new AppError_('NOT_FOUND', 'Order tidak ditemukan.');
    if (['menunggu_harga', 'menunggu_pembayaran'].indexOf(r.status) < 0) throw new AppError_('BAD_REQUEST', 'Order yang sudah dibayar tidak bisa dibatalkan sendiri. Hubungi admin.');
    return update_('service_orders', r._row, { status: 'dibatalkan', updated_at: nowIso_() });
  });
  return { order: svcOrderView_(o) };
}

/* ================= Dipanggil saat lunas ================= */

/** Tandai order dibayar (dipanggil di dalam lock fulfillTransaction_). */
function markServiceOrderPaidLocked_(orderId, trxId) {
  var o = findOne_('service_orders', 'order_id', orderId);
  if (!o || o.paid_at) return false;
  update_('service_orders', o._row, { paid_at: nowIso_(), trx_id: trxId || o.trx_id, updated_at: nowIso_() });
  startOrderWorkLocked_(findOne_('service_orders', 'order_id', orderId));
  return true;
}

/** Order dari bundel (layanan gratis sebagai bagian paket). */
function createVoucherOrderLocked_(userId, serviceCode, ctx) {
  var p = productByCode_(serviceCode);
  var u = findOne_('users', 'user_id', userId);
  if (!p || !u) return null;
  var id = 'ORD-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyMMdd') + '-' + Utilities.getUuid().slice(0, 4).toUpperCase();
  insert_('service_orders', {
    order_id: id, user_id: userId, email: u.email, name: u.name, whatsapp: u.phone || '', service_code: p.code, service_name: p.name + ' (bundel)',
    details: '', price: 0, status: 'perlu_detail', trx_id: ctx.ref || '', paid_at: nowIso_(), created_at: nowIso_(), updated_at: nowIso_()
  });
  try { pushNotify_(userId, 'Lengkapi detail layanan', p.name + ' dari bundel siap dikerjakan. Isi detail kebutuhan Anda.', '/#/order/' + id); } catch (e) { /* abaikan */ }
  return { order_id: id };
}

/** Status → baru, buat kartu di papan Order Jasa, beri tahu staf. */
function startOrderWorkLocked_(o) {
  var cardId = o.card_id;
  if (!cardId) {
    cardId = newId_('card');
    insert_('cards', {
      card_id: cardId, board_id: ORDER_BOARD_ID, column: 'baru', title: o.service_name + ' (' + o.order_id + ')',
      description: 'Klien: ' + (o.name || '') + ' (' + o.email + ', WA ' + o.whatsapp + ')\nDeadline: ' + String(isoOf_(o.deadline)).slice(0, 10) +
        (hasClientPaid_(o) ? '\nHarga yang dibayarkan (isian klien): ' + rp_(o.client_paid) : '') + '\n\n' + o.details,
      due: String(isoOf_(o.deadline)).slice(0, 10), labels: 'order', priority: daysUntil_(o.deadline) <= 3 ? 'tinggi' : 'normal', order: Date.now(),
      checklist_json: '[]', link_type: 'order', link_id: o.order_id, status: 'open', created_by: 'system', created_at: nowIso_(), updated_at: nowIso_()
    });
  }
  update_('service_orders', o._row, { status: 'baru', card_id: cardId, updated_at: nowIso_() });
  try { notifyStaff_('orders.manage', 'Order jasa masuk', o.service_name + ' (' + o.order_id + ')', '/#/admin/proyek/' + ORDER_BOARD_ID, 'jasa'); } catch (e) { /* abaikan */ }
  try { pushNotify_(o.user_id, 'Order diterima', o.service_name + ' sudah kami terima dan segera dikerjakan.', '/#/order/' + o.order_id); } catch (e) { /* abaikan */ }
}

function daysUntil_(d) { return Math.round((msOf_(String(d).slice(0, 10) + 'T23:59:59+07:00') - Date.now()) / 86400000); }

/** Kartu order dipindah di papan → ubah status order & beri tahu klien. */
function syncOrderFromCard_(card, user) {
  var status = COLUMN_TO_STATUS[card.column];
  withLock_(function () {
    var o = findOne_('service_orders', 'order_id', card.link_id);
    if (!o) return;
    var patch = { assignee_id: card.assignee_id || o.assignee_id, updated_at: nowIso_() };
    var changed = status && status !== o.status && ['dibatalkan', 'perlu_detail', 'menunggu_harga', 'menunggu_pembayaran'].indexOf(o.status) < 0;
    if (changed) { patch.status = status; if (status === 'selesai') patch.completed_at = nowIso_(); }
    update_('service_orders', o._row, patch);
    if (changed) pushNotify_(o.user_id, 'Status order ' + o.order_id, ORDER_STATUS_LABEL[status] + ': ' + o.service_name, '/#/order/' + o.order_id);
  });
}

/* ================= Admin ================= */

/** adminServiceOrders (orders.manage): { status?, q? } */
function handleAdminServiceOrders_(payload, user) {
  requirePerm_(user, 'orders.manage', 'jasa');
  var q = String(payload.q || '').toLowerCase();
  var list = readAll_('service_orders').filter(function (o) {
    if (payload.status && o.status !== payload.status) return false;
    if (q && (o.order_id + ' ' + o.email + ' ' + o.name + ' ' + o.service_name).toLowerCase().indexOf(q) < 0) return false;
    return true;
  }).reverse();
  var counts = {};
  readAll_('service_orders').forEach(function (o) { counts[o.status] = (counts[o.status] || 0) + 1; });
  return { orders: list.slice(0, 300).map(function (o) { return svcOrderView_(o, true); }), counts: counts, statuses: ORDER_STATUS_LABEL };
}

/** adminUpdateServiceOrder (orders.manage): { orderId, price?, status?, assigneeId?, internalNote?, resultUrl?, deadline? } */
function handleAdminUpdateServiceOrder_(payload, user) {
  requirePerm_(user, 'orders.manage', 'jasa');
  var notifyMsg = '';
  var o = withLock_(function () {
    var r = findOne_('service_orders', 'order_id', String(payload.orderId || ''));
    if (!r) throw new AppError_('NOT_FOUND', 'Order tidak ditemukan.');
    var patch = { updated_at: nowIso_() };
    var manual = r.source === 'wa';
    if (manual) notifyMsg = applyManualPaymentLocked_(r, payload, patch, user);
    if (!manual && payload.price !== undefined && payload.price !== '' && ['menunggu_harga', 'menunggu_pembayaran'].indexOf(r.status) >= 0) {
      var price = Math.round(toNum_(payload.price));
      if (!(price > 0)) throw new AppError_('BAD_REQUEST', 'Harga harus lebih dari 0.');
      patch.price = price; patch.status = 'menunggu_pembayaran';
      notifyMsg = 'Harga ' + r.service_name + ': ' + rp_(price) + '. Silakan bayar untuk mulai dikerjakan.';
    }
    if (payload.status && ORDER_STATUSES.indexOf(payload.status) >= 0 && payload.status !== r.status && (manual || !patch.status)) {
      patch.status = payload.status;
      if (payload.status === 'selesai') patch.completed_at = nowIso_();
      notifyMsg = ORDER_STATUS_LABEL[payload.status] + ': ' + r.service_name;
    }
    if (payload.assigneeId !== undefined) patch.assignee_id = cleanText_(payload.assigneeId, 40);
    if (payload.internalNote !== undefined) patch.internal_note = cleanLong_(payload.internalNote, 2000);
    if (payload.resultUrl !== undefined) {
      patch.result_url = /^https:\/\//.test(String(payload.resultUrl)) ? cleanText_(payload.resultUrl, 400) : '';
      if (patch.result_url && !notifyMsg) notifyMsg = 'Hasil ' + r.service_name + ' sudah tersedia.';
    }
    if (payload.deadline && /^\d{4}-\d{2}-\d{2}$/.test(payload.deadline)) patch.deadline = payload.deadline;
    var saved = update_('service_orders', r._row, patch);
    // Sinkron balik ke kartu
    if (saved.card_id) {
      var c = findOne_('cards', 'card_id', saved.card_id);
      if (c) {
        var col = { baru: 'baru', dikerjakan: 'dikerjakan', revisi: 'revisi', selesai: 'selesai' }[saved.status];
        var cp = { assignee_id: saved.assignee_id, updated_at: nowIso_() };
        if (col) cp.column = col;
        if (patch.deadline) cp.due = patch.deadline;
        update_('cards', c._row, cp);
      }
    }
    return saved;
  });
  if (notifyMsg) pushNotify_(o.user_id, 'Update order ' + o.order_id, notifyMsg, '/#/order/' + o.order_id);
  audit_(user, 'update_order', o.order_id, payload);
  return { order: svcOrderView_(o, true) };
}
