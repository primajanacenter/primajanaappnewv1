// Uji formulir order jasa tanpa login (GuestOrders.gs):   node server/test/order.js
'use strict';
const assert = require('assert');
const { create } = require('./harness');

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n      ' + (e && e.stack || e).split('\n').slice(0, 5).join('\n      ')); }
}
function throws(fn, code) {
  try { fn(); } catch (e) { if (code) assert.strictEqual(e.code || (e.error && e.error.code), code, e.message); return e; }
  throw new Error('seharusnya gagal');
}
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

const T = create();
const { g, call, googleLogin, rows, mail } = T;
g.setupSheets();
const owner = googleLogin('owner@primajana.com', 'Pemilik');
const base = { name: 'Rina Wulandari', whatsapp: '0812-3456-7890', serviceCode: 'KON-PPT', details: 'Desain 15 slide untuk seminar proposal, tema biru.', deadline: day(5) };
let orderId;

console.log('\nFormulir order tanpa login');
test('klien tanpa akun bisa mengirim order', () => {
  const r = call('guestCreateOrder', base);
  orderId = r.orderId;
  assert(/^ORD-\d{6}-[A-Z0-9]{4}$/.test(orderId), orderId);
  assert.strictEqual(r.serviceName, 'Design PPT');
  const o = rows('service_orders').find(x => x.order_id === orderId);
  assert.strictEqual(o.status, 'baru');
  assert.strictEqual(o.source, 'wa');
  assert.strictEqual(o.whatsapp, '6281234567890');
  assert.strictEqual(o.user_id, '');
});
test('order langsung jadi kartu di papan Order Jasa', () => {
  const o = rows('service_orders').find(x => x.order_id === orderId);
  const c = rows('cards').find(x => x.card_id === o.card_id);
  assert(c, 'kartu ada');
  assert.strictEqual(c.column, 'baru');
  assert.strictEqual(c.link_id, orderId);
});
test('admin dapat notifikasi di kotak masuk dan email', () => {
  const n = rows('notifications').filter(x => x.user_id === owner.user.userId && /Order jasa masuk/.test(x.title));
  assert(n.length >= 1, 'notifikasi kotak masuk');
  const m = mail.find(x => /\[Order baru\]/.test(x.subject));
  assert(m, 'email terkirim');
  assert(/owner@primajana\.com/.test(m.to));
  assert(m.body.includes(orderId) && m.body.includes('wa.me/6281234567890'));
});
test('layanan "Lainnya" dengan nama bebas', () => {
  const r = call('guestCreateOrder', Object.assign({}, base, { whatsapp: '081299990000', serviceCode: 'LAINNYA', serviceName: 'Desain sertifikat webinar' }));
  assert.strictEqual(r.serviceName, 'Desain sertifikat webinar');
});
test('validasi: nama, WA, detail, deadline lampau, layanan kosong', () => {
  throws(() => call('guestCreateOrder', Object.assign({}, base, { name: '' })), 'BAD_REQUEST');
  throws(() => call('guestCreateOrder', Object.assign({}, base, { whatsapp: '123' })), 'BAD_REQUEST');
  throws(() => call('guestCreateOrder', Object.assign({}, base, { details: 'pendek' })), 'BAD_REQUEST');
  throws(() => call('guestCreateOrder', Object.assign({}, base, { deadline: day(-2) })), 'BAD_REQUEST');
  throws(() => call('guestCreateOrder', Object.assign({}, base, { serviceCode: 'LAINNYA', serviceName: '' })), 'BAD_REQUEST');
});
test('isian jebakan bot ditolak', () => {
  throws(() => call('guestCreateOrder', Object.assign({}, base, { hp: 'http://spam' })), 'BAD_REQUEST');
});
test('batas 5 order per nomor WA per jam', () => {
  const wa = '085700001111';
  for (let i = 0; i < 5; i++) call('guestCreateOrder', Object.assign({}, base, { whatsapp: wa }));
  throws(() => call('guestCreateOrder', Object.assign({}, base, { whatsapp: wa })), 'RATE_LIMITED');
});
test('klien yang sedang login: order ikut masuk akunnya', () => {
  const ani = googleLogin('ani@gmail.com', 'Ani');
  const r = call('guestCreateOrder', Object.assign({}, base, { whatsapp: '081311112222' }), ani.session);
  const mine = call('myServiceOrders', {}, ani.session).orders;
  assert(mine.some(o => o.orderId === r.orderId));
});
test('harga yang dibayarkan: tersimpan, tampil di kartu/email/admin, tidak mengubah status bayar', () => {
  const r = call('guestCreateOrder', Object.assign({}, base, { whatsapp: '081277770001', pricePaid: '150000' }));
  const o = rows('service_orders').find(x => x.order_id === r.orderId);
  assert.strictEqual(Number(o.client_paid), 150000);
  assert.strictEqual(Number(o.paid_amount), 0);
  assert(rows('cards').find(x => x.card_id === o.card_id).description.includes('Rp150.000'));
  assert(mail.find(x => x.subject.includes(r.orderId)).body.includes('Rp150.000'));
  assert.strictEqual(call('adminServiceOrders', { q: r.orderId }, owner.session).orders[0].clientPaid, 150000);
  assert.strictEqual(call('checkOrderStatus', { orderId: r.orderId, whatsapp: '081277770001' }).order.paid, 0);
  assert.strictEqual(rows('ledger').filter(x => String(x.ref).indexOf(r.orderId) === 0).length, 0);
});
test('harga yang dibayarkan: 0 & kosong diterima, bukan angka ditolak', () => {
  const wa = '081277770002';
  const zero = call('guestCreateOrder', Object.assign({}, base, { whatsapp: wa, pricePaid: '0' }));
  assert.strictEqual(call('adminServiceOrders', { q: zero.orderId }, owner.session).orders[0].clientPaid, 0);
  assert.strictEqual(call('adminServiceOrders', { q: orderId }, owner.session).orders[0].clientPaid, null);
  ['-5000', 'abc', '1.5'].forEach(v => throws(() => call('guestCreateOrder', Object.assign({}, base, { whatsapp: '08127777000' + (3 + v.length), pricePaid: v })), 'BAD_REQUEST'));
});

console.log('\nCek status (ID + WA)');
test('ID + WA benar → status tampil', () => {
  const r = call('checkOrderStatus', { orderId: orderId.toLowerCase(), whatsapp: '6281234567890' });
  assert.strictEqual(r.order.status, 'baru');
  assert.strictEqual(r.order.payState, 'Biaya belum disepakati');
  assert.strictEqual(r.steps.length, 4);
});
test('WA salah → tidak ditemukan (data orang lain tidak bocor)', () => {
  throws(() => call('checkOrderStatus', { orderId, whatsapp: '081200000000' }), 'NOT_FOUND');
});

console.log('\nKelola oleh admin (pembayaran manual)');
test('admin isi biaya disepakati & catat DP → status DP, masuk buku besar', () => {
  call('adminUpdateServiceOrder', { orderId, agreedPrice: 200000, payAmount: 100000, payMethod: 'Transfer BCA', status: 'dikerjakan' }, owner.session);
  const r = call('checkOrderStatus', { orderId, whatsapp: '081234567890' });
  assert.strictEqual(r.order.price, 200000);
  assert.strictEqual(r.order.paid, 100000);
  assert.strictEqual(r.order.remaining, 100000);
  assert.strictEqual(r.order.payState, 'DP');
  assert.strictEqual(r.order.status, 'dikerjakan');
  const led = rows('ledger').filter(x => String(x.ref).indexOf(orderId + ':bayar') === 0);
  assert.strictEqual(led.length, 1);
  assert.strictEqual(Number(led[0].amount), 100000);
  assert.strictEqual(led[0].method, 'Transfer BCA');
});
test('status order tetap ikut kartu papan', () => {
  const o = rows('service_orders').find(x => x.order_id === orderId);
  assert.strictEqual(rows('cards').find(x => x.card_id === o.card_id).column, 'dikerjakan');
});
test('pelunasan → Lunas, paid_at terisi, hasil tampil saat selesai', () => {
  call('adminUpdateServiceOrder', { orderId, payAmount: 100000, payMethod: 'QRIS', status: 'selesai', resultUrl: 'https://drive.google.com/hasil' }, owner.session);
  const r = call('checkOrderStatus', { orderId, whatsapp: '081234567890' });
  assert.strictEqual(r.order.payState, 'Lunas');
  assert.strictEqual(r.order.remaining, 0);
  assert.strictEqual(r.order.resultUrl, 'https://drive.google.com/hasil');
  assert(rows('service_orders').find(x => x.order_id === orderId).paid_at);
  assert.strictEqual(rows('ledger').filter(x => String(x.ref).indexOf(orderId + ':bayar') === 0).length, 2);
});
test('daftar admin menampilkan sumber & nominal dibayar', () => {
  const d = call('adminServiceOrders', { q: orderId }, owner.session);
  assert.strictEqual(d.orders[0].source, 'wa');
  assert.strictEqual(d.orders[0].paidAmount, 200000);
});
test('pengguna biasa tidak bisa mengelola order', () => {
  const budi = googleLogin('budi@gmail.com', 'Budi');
  throws(() => call('adminUpdateServiceOrder', { orderId, payAmount: 5000 }, budi.session));
});
test('order lewat aplikasi (Mayar) tidak terpengaruh', () => {
  const ani = googleLogin('ani@gmail.com', 'Ani');
  const r = call('createServiceOrder', { serviceCode: 'KON-ANALISIS', details: 'Analisis regresi data survei 200 responden.', deadline: day(7), whatsapp: '081311112222' }, ani.session);
  assert.strictEqual(r.next, 'quote');
  call('adminUpdateServiceOrder', { orderId: r.order.orderId, price: 300000 }, owner.session);
  assert.strictEqual(rows('service_orders').find(x => x.order_id === r.order.orderId).status, 'menunggu_pembayaran');
});

console.log('\n' + passed + ' lulus, ' + failed + ' gagal');
process.exit(failed ? 1 : 0);
