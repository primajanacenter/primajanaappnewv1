// Uji modul Portal (tampilan baru) tanpa Google/Mayar sungguhan:   node server/test/portal.js
'use strict';
const assert = require('assert');
const { create } = require('./harness');

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n      ' + (e && e.stack || e).split('\n').slice(0, 5).join('\n      ')); }
}
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

const T = create();
const { g, call, googleLogin, rows, mayar } = T;
g.setupSheets();
const owner = googleLogin('owner@primajana.com', 'Pemilik');
const ani = googleLogin('ani@gmail.com', 'Ani');
const budi = googleLogin('budi@gmail.com', 'Budi');
const PNG = { name: 'poster.png', mime: 'image/png', b64: Buffer.from('89504e47', 'hex').toString('base64') };

console.log('\nFitur & item');
test('setupPortal mengisi item fitur & produk riset', () => {
  assert(rows('portal_items').length >= 60, 'item awal: ' + rows('portal_items').length);
  assert(rows('products').some(p => p.code === 'RISET-RESPONDEN'));
  const k = call('portalItems', { feature: 'konsultan' });
  assert.strictEqual(k.items.length, 27);
  assert.strictEqual(k.items[0].name, 'Pengajuan HKI');
  assert.strictEqual(k.whatsapp, '6285935201571');
  assert.strictEqual(g.setupPortal().items, 0, 'tidak mengisi dua kali');
});
test('admin menambah, mengubah, menghapus item; pengguna biasa ditolak', () => {
  assert.throws(() => call('adminPortalSaveItem', { item: { feature: 'event', name: 'x' } }, ani.session), /FORBIDDEN/);
  call('remindMe', { feature: 'event' }, ani.session);
  const r = call('adminPortalSaveItem', { item: { feature: 'event', name: 'Webinar Beasiswa 2027', subtitle: 'Online via Zoom', startsAt: new Date(Date.now() + 3 * 864e5).toISOString() }, image: PNG }, owner.session);
  assert.strictEqual(r.item.phase, 'akan_datang');
  assert(/lh3\.googleusercontent/.test(r.item.imageUrl));
  assert.strictEqual(r.notified, 1, 'pengingat terkirim');
  const ev = call('portalItems', { feature: 'event' }, ani.session);
  assert.strictEqual(ev.items.length, 1); assert.strictEqual(ev.reminded, true);
  call('adminPortalSaveItem', { item: Object.assign({}, r.item, { price: 15000 }) }, owner.session);
  assert.strictEqual(call('portalItems', { feature: 'event' }).items[0].price, 15000);
  call('adminPortalDeleteItem', { id: r.item.id }, owner.session);
  assert.strictEqual(call('portalItems', { feature: 'event' }).items.length, 0);
});

console.log('\nPermintaan');
let reqId;
test('pesan cepat tanpa login tidak dicatat; formulir wajib login', () => {
  assert.strictEqual(call('portalRequest', { feature: 'konsultan', itemId: 'itm_0001' }).logged, false);
  assert.throws(() => call('portalRequest', { feature: 'sewa', form: true }), /UNAUTHENTICATED/);
});
test('formulir tersimpan, muncul di admin & aktivitas', () => {
  const sewa = call('portalItems', { feature: 'sewa' }).items[0];
  const r = call('portalRequest', { feature: 'sewa', itemId: sewa.id, form: true, whatsapp: '081234567890', details: { Tanggal: day(5), Keperluan: 'Seminar proposal' } }, budi.session);
  reqId = r.request.id;
  assert.strictEqual(r.request.itemName, 'Sewa Proyektor');
  const a = call('adminPortal', { section: 'permintaan' }, owner.session);
  assert.strictEqual(a.counts.permintaan, 1);
  assert.strictEqual(a.requests[0].whatsapp, '6281234567890');
  assert.strictEqual(call('myActivity', {}, budi.session).requests.length, 1);
});

console.log('\nInfo peluang');
let oppId;
test('draf → kirim → admin setujui → tayang & bisa disimpan', () => {
  const d = call('saveOpportunity', { opp: { type: 'lomba', title: 'Lomba' } }, ani.session);
  assert.strictEqual(d.item.status, 'draft');
  assert.throws(() => call('saveOpportunity', { opp: { id: d.item.id, type: 'lomba', title: 'Lomba Esai Nasional 2027' }, submit: true }, ani.session), /penyelenggara/);
  const s = call('saveOpportunity', { submit: true, poster: PNG, opp: { id: d.item.id, type: 'lomba', title: 'Lomba Esai Nasional 2027', organizer: 'Universitas Udayana', level: 'Nasional', target: 'Mahasiswa',
    deadline: day(10), fee: 'gratis', mode: 'online', detail: { 'Bidang lomba': 'Esai', Hadiah: 'Rp5 juta' }, description: 'Lomba esai untuk mahasiswa seluruh Indonesia dengan tema inovasi.', link: 'https://contoh.ac.id/lomba', agree: true } }, ani.session);
  oppId = s.item.id;
  assert.strictEqual(s.item.status, 'pending');
  assert.strictEqual(call('listOpportunities', {}).items.length, 0, 'belum tayang');
  assert.throws(() => call('adminReviewOpportunity', { id: oppId, action: 'reject' }, owner.session), /alasan/);
  call('adminReviewOpportunity', { id: oppId, action: 'approve' }, owner.session);
  const l = call('listOpportunities', { type: 'lomba' }, budi.session);
  assert.strictEqual(l.items.length, 1); assert.strictEqual(l.items[0].closingSoon, true); assert.strictEqual(l.items[0].isNew, true);
  assert.strictEqual(call('toggleBookmark', { kind: 'opp', id: oppId }, budi.session).saved, true);
  assert.strictEqual(call('listOpportunities', { saved: true }, budi.session).items.length, 1);
  assert.strictEqual(call('portalHome', {}, budi.session).opportunities[0].saved, true);
  assert.throws(() => call('saveOpportunity', { opp: { id: oppId, title: 'ubah' } }, ani.session), /sudah tayang/);
});

console.log('\nInforman & responden');
test('pasang kebutuhan → bayar Mayar → menunggu admin → tayang → ikut', () => {
  const r = call('saveResearch', { post: { kind: 'responden', title: 'Pengaruh Media Sosial terhadap Minat Baca', researcher: 'Ani — Universitas Udayana', purpose: 'Mengetahui pengaruh media sosial terhadap minat baca mahasiswa.',
    needed: 100, ageRange: '18-25 tahun', profile: 'Mahasiswa', domicile: 'Bali', method: 'online', link: 'https://forms.gle/abc', endsAt: day(20), duration: '10 menit', agree: true } }, ani.session);
  assert.strictEqual(r.next, 'pay'); assert(r.payment.paymentUrl);
  assert.strictEqual(r.post.price, 10000);
  const pr = Object.values(mayar.payments).pop(); pr.status = 'paid';
  call('getPaymentStatus', { trxId: r.payment.trxId }, ani.session);
  const post = rows('research_posts')[0];
  assert.strictEqual(post.status, 'pending');
  assert.strictEqual(call('listResearch', {}).items.length, 0);
  call('adminReviewResearch', { id: post.post_id, action: 'approve' }, owner.session);
  const l = call('listResearch', { kind: 'responden' }, budi.session);
  assert.strictEqual(l.items.length, 1); assert.strictEqual(l.prices.responden, 10000);
  const j = call('joinResearch', { id: post.post_id }, budi.session);
  assert.strictEqual(j.link, 'https://forms.gle/abc');
  call('joinResearch', { id: post.post_id }, budi.session);
  assert.strictEqual(call('listResearch', {}, budi.session).items[0].joined, 1);
  assert.strictEqual(call('myActivity', {}, budi.session).joined.length, 1);
  assert(rows('ledger').some(e => e.module === 'riset' && Number(e.amount) === 10000), 'pemasukan tercatat');
});

console.log('\nHadiah Primajana (2%)');
test('teman yang diajak membayar → pengajak dapat 2%, juga dari order WA yang ditandai lunas', () => {
  const rw = call('getRewards', {}, ani.session);
  assert.strictEqual(rw.ratePct, 2);
  const cita = googleLogin('cita@gmail.com', 'Cita');
  call('claimReferral', { code: rw.code }, cita.session);
  const p = call('checkoutProduct', { code: 'STATS-3M' }, cita.session);
  const pr = Object.values(mayar.payments).pop(); pr.status = 'paid';
  call('getPaymentStatus', { trxId: p.trxId }, cita.session);
  let after = call('getRewards', {}, ani.session);
  assert.strictEqual(after.stats.total, 1580);
  assert(after.stats.total > 0, 'komisi masuk');
  const r = call('portalRequest', { feature: 'konsultan', itemId: 'itm_0002' }, cita.session);
  const u = call('adminPortalUpdateRequest', { id: r.request.id, status: 'selesai', amountPaid: 100000, recordLedger: true }, owner.session);
  assert.strictEqual(u.extra.commission, 2000);
  assert(u.extra.ledgerId);
  after = call('getRewards', {}, ani.session);
  assert.strictEqual(after.commissions.length, 2);
  // otomatis terdaftar walau belum membuka halaman Hadiah
  const dedi = googleLogin('dedi@gmail.com', 'Dedi');
  const code = call('getReferral', {}, budi.session).code;
  call('claimReferral', { code }, dedi.session);
  const p2 = call('checkoutProduct', { code: 'Q-1M' }, dedi.session);
  Object.values(mayar.payments).pop().status = 'paid';
  call('getPaymentStatus', { trxId: p2.trxId }, dedi.session);
  assert(rows('commissions').some(c => c.referee_id === dedi.user.userId), 'komisi Budi tercatat otomatis');
});
test('admin hadiah & pencairan', () => {
  const h = call('adminPortal', { section: 'hadiah' }, owner.session);
  assert(h.members >= 2);
  assert.throws(() => call('rewardWithdraw', { method: 'bank', provider: 'BCA', accountNo: '1234567890', accountName: 'Ani', phone: '081234567890' }, ani.session), /minimal/);
});

console.log('\n' + passed + ' lulus, ' + failed + ' gagal\n');
process.exit(failed ? 1 : 0);
