/**
 * GuestOrders.gs — formulir order jasa TANPA LOGIN (pengganti folder order/ lama).
 *
 * Alur:
 *   klien chat WA admin → admin kirim tautan  https://primajana.com/#/pesan-jasa?layanan=KON-PPT
 *   → klien isi nama, WA, layanan, detail, deadline (+ lampiran) → order langsung berstatus "baru"
 *   → kartu otomatis di papan "Order Jasa" + notifikasi staf (kotak masuk/push) + email admin
 *   → biaya disepakati & pembayaran dicatat MANUAL oleh admin (transfer/QRIS/tunai), masuk buku besar
 *   → klien cek status di  #/cek-order  dengan ID order + nomor WA.
 *
 * Kolom tambahan di sheet service_orders: source ('wa' untuk order dari formulir ini), paid_amount,
 *   client_paid ("Harga yang dibayarkan" isian klien; hanya informasi, tidak mengubah status bayar / buku besar).
 * Jalankan setupSheets() sekali setelah memasang file ini agar kolom baru dibuat (aman dijalankan ulang).
 */

var GUEST_ORDER_STEPS = ['baru', 'dikerjakan', 'revisi', 'selesai'];

function guestOrderId_() {
  return 'ORD-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyMMdd') + '-' + Utilities.getUuid().slice(0, 4).toUpperCase();
}

/** Status bayar untuk order manual. */
function guestPayState_(price, paid) {
  if (price > 0 && paid >= price) return 'Lunas';
  if (paid > 0) return 'DP';
  return price > 0 ? 'Belum bayar' : 'Biaya belum disepakati';
}

/**
 * guestCreateOrder (optional): { name, whatsapp, serviceCode, serviceName?, details, deadline, pricePaid?, files?, hp? }
 *  - serviceCode = kode produk jasa aktif, atau 'LAINNYA' bersama serviceName (isian bebas).
 *  - pricePaid = harga yang dibayarkan menurut klien (rupiah, bilangan bulat, 0 bila belum membayar).
 *  - hp = isian jebakan bot (harus kosong).
 */
function handleGuestCreateOrder_(payload, user) {
  if (String(payload.hp || '')) throw new AppError_('BAD_REQUEST', 'Permintaan ditolak.');
  var name = cleanText_(payload.name, 80);
  if (name.length < 2) throw new AppError_('BAD_REQUEST', 'Isi nama Anda.');
  var wa = cleanWa_(payload.whatsapp);
  if (!wa) throw new AppError_('BAD_REQUEST', 'Isi nomor WhatsApp yang aktif.');
  rateLimit_('gord:' + wa, 5, 3600);
  rateLimit_('gord:all', 120, 3600);
  var details = cleanLong_(payload.details, 4000);
  if (details.length < 10) throw new AppError_('BAD_REQUEST', 'Ceritakan kebutuhan Anda minimal 10 karakter.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(payload.deadline || ''))) throw new AppError_('BAD_REQUEST', 'Pilih tanggal deadline.');
  if (msOf_(payload.deadline + 'T23:59:59+08:00') < Date.now()) throw new AppError_('BAD_REQUEST', 'Deadline tidak boleh di masa lalu.');
  // Kosong tetap diterima agar formulir versi lama yang masih terbuka di browser klien tidak gagal.
  var clientPaid = payload.pricePaid === undefined || payload.pricePaid === null ? '' : String(payload.pricePaid).trim();
  if (clientPaid !== '') {
    if (!/^\d{1,10}$/.test(clientPaid)) throw new AppError_('BAD_REQUEST', 'Harga yang dibayarkan harus berupa angka.');
    clientPaid = Number(clientPaid);
  }

  var code = String(payload.serviceCode || '').trim();
  var p = code && code !== 'LAINNYA' ? productByCode_(code) : null;
  var serviceName;
  if (p && p.status === 'active' && p.type === 'service') serviceName = p.name;
  else {
    serviceName = cleanText_(payload.serviceName, 100);
    if (serviceName.length < 3) throw new AppError_('BAD_REQUEST', 'Pilih layanan atau tulis jenis layanan yang Anda butuhkan.');
    code = 'LAINNYA';
  }
  var files = (payload.files || []).slice(0, 3).map(function (f) { return saveUploadToDrive_(f, 'Order Jasa', false); });

  var id = guestOrderId_();
  withLock_(function () {
    insert_('service_orders', {
      order_id: id, user_id: user ? user.userId : '', email: user ? user.email : '', name: name, whatsapp: wa,
      service_code: code, service_name: serviceName, details: details, deadline: payload.deadline, price: '',
      status: 'baru', files_json: JSON.stringify(files), created_at: nowIso_(), updated_at: nowIso_(), source: 'wa', paid_amount: 0, client_paid: clientPaid
    });
    startOrderWorkLocked_(findOne_('service_orders', 'order_id', id));
  });
  try { mailGuestOrder_(findOne_('service_orders', 'order_id', id)); } catch (e) { console.warn('email order gagal: ' + e); }
  return { orderId: id, serviceName: serviceName, deadline: payload.deadline, adminWhatsapp: getConfigOptional_('ADMIN_WHATSAPP', '6285935201571') };
}

/** Apakah klien mengisi "Harga yang dibayarkan" (0 tetap dianggap terisi). */
function hasClientPaid_(o) { return o.client_paid !== undefined && o.client_paid !== null && String(o.client_paid) !== ''; }

/** Email ke admin setiap ada order dari formulir (ORDER_NOTIFY_EMAIL, atau SUPERADMIN_EMAILS bila kosong). */
function mailGuestOrder_(o) {
  var to = String(getConfigOptional_('ORDER_NOTIFY_EMAIL', '') || superadminEmails_().join(',')).trim();
  if (!to || String(getConfigOptional_('ORDER_NOTIFY_EMAIL', '')).toLowerCase() === 'off') return;
  var base = appBaseUrl_();
  var body = [
    'Order baru masuk dari formulir:',
    '',
    'ID       : ' + o.order_id,
    'Layanan  : ' + o.service_name,
    'Nama     : ' + o.name,
    'WhatsApp : ' + o.whatsapp + '  (https://wa.me/' + o.whatsapp + ')',
    'Deadline : ' + String(isoOf_(o.deadline)).slice(0, 10),
    'Harga yang dibayarkan (isian klien): ' + (hasClientPaid_(o) ? rp_(o.client_paid) : '-'),
    '',
    'Detail:',
    o.details,
    '',
    'Kelola order: ' + base + '/#/admin/order?id=' + o.order_id
  ].join('\n');
  MailApp.sendEmail({ to: to, subject: '[Order baru] ' + o.service_name + ' · ' + o.order_id, body: body, name: 'Primajana' });
}

/** checkOrderStatus (none): { orderId, whatsapp } → status order untuk klien tanpa login. */
function handleCheckOrderStatus_(payload) {
  var id = String(payload.orderId || '').trim().toUpperCase();
  rateLimit_('cek:' + id, 30, 600);
  var wa = cleanWa_(payload.whatsapp);
  var o = id && wa ? findOne_('service_orders', 'order_id', id) : null;
  if (!o || cleanWa_(o.whatsapp) !== wa) throw new AppError_('NOT_FOUND', 'Order tidak ditemukan. Periksa ID order dan nomor WhatsApp.');
  var price = toNum_(o.price), paid = toNum_(o.paid_amount);
  if (o.source !== 'wa' && o.paid_at && !paid) paid = price;   // order berbayar Mayar
  return {
    order: {
      orderId: o.order_id, serviceName: o.service_name, status: o.status, statusLabel: ORDER_STATUS_LABEL[o.status] || o.status,
      deadline: o.deadline ? String(isoOf_(o.deadline)).slice(0, 10) : '', createdAt: isoOf_(o.created_at), completedAt: isoOf_(o.completed_at),
      price: price, paid: paid, remaining: Math.max(0, price - paid), payState: guestPayState_(price, paid),
      resultUrl: o.status === 'selesai' && (!price || paid >= price) ? o.result_url : ''
    },
    steps: GUEST_ORDER_STEPS.map(function (s) { return { key: s, label: ORDER_STATUS_LABEL[s] }; })
  };
}

/**
 * Bagian admin (dipanggil dari handleAdminUpdateServiceOrder_ di dalam lock) untuk order manual:
 *   agreedPrice → biaya disepakati;  payAmount + payMethod → catat pembayaran masuk (buku besar + paid_amount).
 * Mengembalikan pesan untuk klien (boleh kosong).
 */
function applyManualPaymentLocked_(r, payload, patch, user) {
  var msg = '';
  if (payload.agreedPrice !== undefined && payload.agreedPrice !== '') {
    var price = Math.round(toNum_(payload.agreedPrice));
    if (!(price >= 0)) throw new AppError_('BAD_REQUEST', 'Biaya tidak valid.');
    patch.price = price;
  }
  var add = Math.round(toNum_(payload.payAmount));
  if (add > 0) {
    var paid = toNum_(r.paid_amount) + add;
    patch.paid_amount = paid;
    var price2 = patch.price !== undefined ? patch.price : toNum_(r.price);
    if (!r.paid_at && price2 > 0 && paid >= price2) patch.paid_at = nowIso_();
    var n = findAllByPrefix_('ledger', 'ref', r.order_id + ':bayar').length + 1;
    insert_('ledger', {
      entry_id: newId_('led'), date: nowIso_(), type: 'income', category: 'Layanan Jasa', module: 'jasa', amount: add,
      ref: r.order_id + ':bayar' + n, counterparty: cleanText_((r.name || '') + ' ' + (r.whatsapp || ''), 120),
      note: cleanText_(r.service_name, 200), method: cleanText_(payload.payMethod || 'transfer manual', 60),
      created_by: user.email, created_at: nowIso_(), void: ''
    });
    msg = 'Pembayaran ' + rp_(add) + ' untuk ' + r.service_name + ' sudah kami terima.';
  }
  return msg;
}

/** Semua baris yang kolomnya diawali teks tertentu (dipakai untuk menomori pembayaran). */
function findAllByPrefix_(name, field, prefix) {
  return readAll_(name).filter(function (x) { return String(x[field] || '').indexOf(prefix) === 0; });
}
