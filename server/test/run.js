// Uji alur utama server super app tanpa Google/Mayar sungguhan:   node server/test/run.js
'use strict';
const assert = require('assert');
const { create } = require('./harness');

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n      ' + (e && e.stack || e).split('\n').slice(0, 4).join('\n      ')); }
}
const DAY = 86400000;
const daysFromNow = iso => Math.round((Date.parse(iso) - Date.now()) / DAY);

const T = create();
const { g, call, mentor, webhook, googleLogin, rows, mayar, props } = T;
g.setupSheets();
g.installTriggers();

console.log('\nSetup & akun');
let owner, alice, bob;
test('setupSheets membuat sheet & katalog produk', () => {
  assert(rows('products').length > 80, 'produk awal terisi');
  assert(rows('boards').length === 4, 'papan proyek bawaan');
  assert(T.sheets['mt_Orders'], 'sheet mentoring');
});
test('login Google → sesi pj1 & superadmin otomatis', () => {
  owner = googleLogin('owner@primajana.com', 'Pemilik');
  assert(/^pj1\./.test(owner.session));
  assert.strictEqual(owner.user.role, 'superadmin');
  const s = call('getSession', {}, owner.session);
  assert.strictEqual(s.staff, true);
  assert.strictEqual(s.perms['finance.view'], true);
});
test('pengguna biasa tidak bisa membuka dashboard', () => {
  alice = googleLogin('alice@gmail.com', 'Alice');
  assert.strictEqual(alice.user.role, 'user');
  assert.throws(() => call('adminHub', {}, alice.session), /FORBIDDEN/);
});
test('token Google lama (Siap CPNS) tetap diterima', () => {
  const tok = Object.keys(T.googleTokens).find(k => T.googleTokens[k].email === 'alice@gmail.com');
  const me = call('login', {}, tok);
  assert.strictEqual(me.user.email, 'alice@gmail.com');
  assert(/^pj1\./.test(me.session), 'login Siap CPNS juga memberi sesi terpadu');
});
test('daftar email/sandi butuh kode verifikasi', () => {
  call('authRegister', { name: 'Bob', email: 'bob@x.com', password: 'rahasia123' });
  const code = (T.mail.pop().body.match(/\d{6}/) || [])[0];
  assert.throws(() => call('authPassword', { email: 'bob@x.com', password: 'rahasia123' }), /UNVERIFIED/);
  bob = call('authVerify', { email: 'bob@x.com', code });
  assert(bob.session);
  const again = call('authPassword', { email: 'bob@x.com', password: 'rahasia123' });
  assert.strictEqual(again.user.email, 'bob@x.com');
});

console.log('\nPembayaran dari aplikasi (Payment Request)');
test('checkout STATS-3M → webhook → akses aktif + masa tenggang 3 hari + buku besar + push', () => {
  const pay = call('checkoutProduct', { code: 'STATS-3M' }, alice.session);
  assert(pay.paymentUrl && pay.trxId);
  const pr = Object.values(mayar.payments).pop();
  assert.strictEqual(pr.amount, 79000);
  pr.status = 'paid';
  const r = webhook('payment.received', { id: pr.transactionId, transactionId: pr.transactionId, status: 'SUCCESS', amount: 79000, customerEmail: 'alice@gmail.com' });
  assert.strictEqual(r.received, true);
  const acc = call('getMyAccess', {}, alice.session).access.find(a => a.scope === 'stats.premium');
  assert(acc && acc.active);
  assert.strictEqual(daysFromNow(acc.periodEnd), 90);
  assert.strictEqual(daysFromNow(acc.accessUntil), 93);
  assert(rows('ledger').some(l => l.type === 'income' && Number(l.amount) === 79000 && l.module === 'stats'));
  assert(rows('notifications').some(n => /Pembayaran berhasil/.test(n.title)));
});
test('webhook ganda tidak memproses dua kali', () => {
  const pr = Object.values(mayar.payments).pop();
  webhook('payment.received', { id: pr.transactionId, transactionId: pr.transactionId, amount: 79000 });
  assert.strictEqual(rows('ledger').filter(l => Number(l.amount) === 79000).length, 1);
});
test('token webhook salah diabaikan', () => {
  const r = webhook('payment.received', { id: 'x' }, 'salah');
  assert.strictEqual(r.received, false);
});
test('Premium Siap CPNS (createCheckout planId) mengisi users.premium_until', () => {
  const pay = call('createCheckout', { planId: 'CPNS-P1M' }, alice.session);
  const pr = Object.values(mayar.payments).pop(); pr.status = 'paid';
  call('getPaymentStatus', { trxId: pay.trxId }, alice.session);
  const u = rows('users').find(x => x.email === 'alice@gmail.com');
  assert.strictEqual(u.plan, 'premium');
  assert.strictEqual(daysFromNow(u.premium_until), 33);
});
test('Bundel Pejuang ASN memberi 2 scope + 1 kredit chat mentor', () => {
  const pay = call('checkoutProduct', { code: 'BND-ASN' }, bob.session);
  const pr = Object.values(mayar.payments).pop(); pr.status = 'paid';
  call('getPaymentStatus', { trxId: pay.trxId }, bob.session);
  const acc = call('getMyAccess', {}, bob.session).access;
  assert(acc.find(a => a.scope === 'cpns.premium' && a.active));
  assert(acc.find(a => a.scope === 'cpns.skb' && a.active));
  const me = mentor('me', {}, bob.session);
  assert.strictEqual(me.credits.chat, 1);
});

console.log('\nPembelian lewat link produk Mayar');
test('produk digital (TKA) dibeli dengan email baru → akun "invited" dibuat & aktif saat login', () => {
  call('adminSaveProduct', { product: Object.assign(call('adminProducts', {}, owner.session).products.find(p => p.code === 'TKA-BIOLOGI'), { mayarProductId: 'prod-tka-bio', billing: 'link', mayarLink: 'https://primajana.myr.id/pl/tka-bio' }) }, owner.session);
  mayar.trx['mx1'] = { id: 'mx1', status: 'paid', amount: 50000, customer: { email: 'siswa@gmail.com', name: 'Siswa' }, paymentLink: { id: 'prod-tka-bio' } };
  webhook('payment.received', { id: 'mx1', productId: 'prod-tka-bio', customerEmail: 'siswa@gmail.com', amount: 50000 });
  const u = rows('users').find(x => x.email === 'siswa@gmail.com');
  assert.strictEqual(u.status, 'invited');
  const s = googleLogin('siswa@gmail.com');
  const acc = call('getMyAccess', {}, s.session).access;
  assert(acc.find(a => a.scope === 'tka.biologi' && a.lifetime));
  assert.strictEqual(rows('users').find(x => x.email === 'siswa@gmail.com').status, 'active');
});
test('produk Mayar yang belum dipetakan → ditandai "review" di keuangan', () => {
  mayar.trx['mx2'] = { id: 'mx2', status: 'paid', amount: 12345, customer: { email: 'x@y.com' }, paymentLink: { id: 'prod-unknown' } };
  webhook('payment.received', { id: 'mx2', productId: 'prod-unknown', customerEmail: 'x@y.com', amount: 12345, productName: 'Produk lama' });
  const f = call('adminFinance', { preset: 'month' }, owner.session);
  assert(f.review.some(t => t.amount === 12345));
  const res = call('adminResolveReview', { trxId: f.review[0].trxId, productCode: 'LPDP-TBS' }, owner.session);
  assert.strictEqual(res.transaction.status, 'paid');
});
test('rekonsiliasi menarik transaksi lunas yang webhook-nya terlewat', () => {
  mayar.trx['mx3'] = { id: 'mx3', status: 'paid', listed: true, amount: 50000, customer: { email: 'alice@gmail.com' }, paymentLink: { id: 'prod-tka-bio' } };
  g.reconcilePayments();
  assert(rows('transactions').some(t => t.mayar_trx_id === 'mx3' && t.status === 'paid'));
});

console.log('\nMembership Mayar (perpanjangan, berhenti, masa tenggang)');
test('member baru → akses = expiredAt Mayar + 3 hari', () => {
  call('adminSaveProduct', { product: Object.assign(call('adminProducts', {}, owner.session).products.find(p => p.code === 'Q-1M'), { mayarProductId: 'prod-q', billing: 'membership', mayarLink: 'https://primajana.myr.id/membership/primajana-q' }) }, owner.session);
  mayar.members.m1 = { memberId: 'MBR1', productId: 'prod-q', status: 'active', expiredAt: new Date(Date.now() + 30 * DAY).toISOString(), customer: { email: 'peneliti@unud.ac.id', name: 'Peneliti' }, updatedAt: new Date().toISOString() };
  webhook('membership.newMemberRegistered', { productId: 'prod-q', customerEmail: 'peneliti@unud.ac.id' });
  const a = rows('access').find(x => x.scope === 'q.premium');
  assert.strictEqual(daysFromNow(a.period_end), 30);
  assert.strictEqual(daysFromNow(a.access_until), 33);
  assert.strictEqual(rows('subscriptions')[0].status, 'active');
});
test('langganan berakhir → masih bisa dipakai selama masa tenggang, lalu tertutup', () => {
  mayar.members.m1.status = 'inactive'; mayar.members.m1.expiredAt = new Date(Date.now() - 1 * DAY).toISOString();
  webhook('membership.memberExpired', { productId: 'prod-q', customerEmail: 'peneliti@unud.ac.id' });
  let s = googleLogin('peneliti@unud.ac.id');
  assert.strictEqual(call('checkAccess', { scopes: ['q.premium'] }, s.session).allowed, true, 'dalam masa tenggang');
  assert.strictEqual(rows('subscriptions')[0].status, 'grace');
  mayar.members.m1.expiredAt = new Date(Date.now() - 5 * DAY).toISOString();
  g.syncAllMemberships();
  g.resetMemo_();
  assert.strictEqual(call('checkAccess', { scopes: ['q.premium'] }, s.session).allowed, false, 'lewat masa tenggang');
  assert.strictEqual(rows('subscriptions')[0].status, 'ended');
});
test('membership tidak memendekkan akses dari bundel yang lebih panjang', () => {
  g.withLock_(() => g.grantScopeLocked_(rows('users').find(u => u.email === 'peneliti@unud.ac.id').user_id, 'q.premium', { days: 180, source: 'trx' }));
  g.syncAllMemberships();
  const a = rows('access').find(x => x.scope === 'q.premium');
  assert(daysFromNow(a.period_end) >= 179);
});

console.log('\nOrder jasa + papan proyek');
let orderId;
test('order harga tetap → tagihan → lunas → kartu otomatis di papan Order Jasa', () => {
  const r = call('createServiceOrder', { serviceCode: 'KON-PPT', details: 'Desain 15 slide seminar hasil', deadline: new Date(Date.now() + 7 * DAY).toISOString().slice(0, 10), whatsapp: '081234567890' }, alice.session);
  orderId = r.order.orderId;
  assert.strictEqual(r.order.status, 'menunggu_pembayaran');
  const pr = Object.values(mayar.payments).pop(); pr.status = 'paid';
  call('getPaymentStatus', { trxId: r.payment.trxId }, alice.session);
  const o = call('myServiceOrders', {}, alice.session).orders.find(x => x.orderId === orderId);
  assert.strictEqual(o.status, 'baru');
  const b = call('adminBoards', { boardId: 'order-jasa' }, owner.session);
  assert(b.cards.some(c => c.linkId === orderId));
});
test('memindah kartu ke "Dikerjakan" mengubah status order & memberi tahu klien', () => {
  const card = call('adminBoards', { boardId: 'order-jasa' }, owner.session).cards.find(c => c.linkId === orderId);
  call('adminMoveCard', { cardId: card.cardId, column: 'dikerjakan' }, owner.session);
  const o = call('myServiceOrders', {}, alice.session).orders.find(x => x.orderId === orderId);
  assert.strictEqual(o.status, 'dikerjakan');
  assert(rows('notifications').some(n => n.title === 'Status order ' + orderId));
});
test('order "harga mulai" → admin isi harga → klien bayar', () => {
  const r = call('createServiceOrder', { serviceCode: 'KON-ANALISIS', details: 'Regresi logistik 300 responden', deadline: new Date(Date.now() + 10 * DAY).toISOString().slice(0, 10), whatsapp: '6281234' + '56789' }, bob.session);
  assert.strictEqual(r.order.status, 'menunggu_harga');
  call('adminUpdateServiceOrder', { orderId: r.order.orderId, price: 400000 }, owner.session);
  const pay = call('payServiceOrder', { orderId: r.order.orderId }, bob.session);
  assert.strictEqual(Object.values(mayar.payments).pop().amount, 400000);
  assert(pay.payment.paymentUrl);
});
test('kartu proyek biasa: buat, tugaskan, komentar', () => {
  const staff = call('adminCreateStaff', { email: 'editor@primajana.com', name: 'Editor', role: 'admin_konten', password: 'editor1234' }, owner.session);
  const c = call('adminSaveCard', { card: { boardId: 'konten-produk', title: 'Paket soal TKA Kimia 7', assigneeId: staff.user.userId, labels: ['tka'] } }, owner.session);
  call('adminCardComments', { cardId: c.card.cardId, text: 'Target terbit minggu depan' }, owner.session);
  const ed = call('authPassword', { email: 'editor@primajana.com', password: 'editor1234' });
  assert.strictEqual(call('adminCardComments', { cardId: c.card.cardId }, ed.session).comments.length, 1);
  assert.throws(() => call('adminFinance', {}, ed.session), /FORBIDDEN/, 'admin konten tidak boleh lihat keuangan');
});

console.log('\nMentoring');
let mentorS, mOrder;
test('pengguna mendaftar mentor → admin menyetujui', () => {
  mentorS = googleLogin('mentor@primajana.com', 'Mentor Rina');
  const r = mentor('registerMentor', { categories: ['beasiswa'], services: ['chat', 'video'], headline: 'Awardee LPDP' }, mentorS.session);
  assert.strictEqual(r.pending, true);
  const list = mentor('adminMentors', {}, owner.session);
  mentor('adminUpdateMentor', { id: list[0].id, status: 'active' }, owner.session);
  assert.strictEqual(mentor('me', {}, mentorS.session).user.status, 'active');
});
test('klien memakai kredit dari bundel → mentor menerima → sesi chat → honor masuk saldo', () => {
  mentor('setOnline', { online: true }, mentorS.session);
  mOrder = mentor('createOrder', { type: 'chat', mode: 'instant', topic: 'Strategi esai LPDP saya' }, bob.session);
  assert.strictEqual(mOrder.status, 'OFFERED');
  mentor('respondOffer', { orderId: mOrder.id, accept: true }, mentorS.session);
  mentor('sendMessage', { orderId: mOrder.id, text: 'Halo kak' }, bob.session);
  assert(mentor('getMessages', { orderId: mOrder.id }, mentorS.session).messages.length >= 2);
  mentor('endSession', { orderId: mOrder.id }, mentorS.session);
  const w = mentor('mentorWallet', {}, mentorS.session);
  assert.strictEqual(w.balance, 35000);   // 70% × 50.000
});
test('beli kredit mentoring dari aplikasi Mentoring → webhook → kredit bertambah otomatis', () => {
  const pay = mentor('buyCredits', { type: 'video', qty: 2 }, alice.session);
  assert.strictEqual(Object.values(mayar.payments).pop().amount, 200000);
  const pr = Object.values(mayar.payments).pop(); pr.status = 'paid';
  webhook('payment.received', { id: pr.transactionId, transactionId: pr.transactionId, amount: 200000 });
  assert.strictEqual(mentor('me', {}, alice.session).credits.video, 2);
  assert(pay.trxId);
});
test('pencairan honor mentor dicatat di buku besar', () => {
  g.withLock_(() => g.T_('MentorLedger').insert({ id: 'Ladj', mentorId: rows('users').find(u => u.email === 'mentor@primajana.com').user_id, kind: 'ADJUST', amount: 100000, note: 'uji', createdAt: new Date().toISOString() }));
  mentor('updateMentorProfile', { bankName: 'BRI', bankAccount: '1234567890', bankHolder: 'Rina' }, mentorS.session);
  const wd = mentor('requestWithdraw', { amount: 100000 }, mentorS.session);
  mentor('adminProcessWithdraw', { id: wd.id, paid: true, transferRef: 'MAYAR-DSB-1' }, owner.session);
  assert(rows('ledger').some(l => l.type === 'payout' && l.category === 'Honor Mentor'));
});

console.log('\nKelas & konten (CMS)');
test('admin membuat kelas & pelajaran, sunting isi (revisi), pelajaran premium terkunci', () => {
  call('adminSaveCourse', { course: { courseId: 'lpdp-tbs', module: 'lpdp', title: 'TBS LPDP', scope: 'lpdp.tbs', sections: ['Verbal'] } }, owner.session);
  const free = call('adminSaveLesson', { lesson: { courseId: 'lpdp-tbs', title: 'Pengantar', kind: 'article', access: 'free', section: 'Verbal' } }, owner.session);
  const prem = call('adminSaveLesson', { lesson: { courseId: 'lpdp-tbs', title: 'Latihan 1', kind: 'quiz', access: 'premium', section: 'Verbal' } }, owner.session);
  call('adminSaveLessonBody', { lessonId: prem.lessonId, body: JSON.stringify({ questions: [{ text: '2+2?', options: ['3', '4'], answer: 1, explanation: 'Dasar' }] }), note: 'isi soal' }, owner.session);
  assert.throws(() => call('adminSaveLessonBody', { lessonId: prem.lessonId, body: '{"questions":[{"text":"x","options":["a"],"answer":3}]}' }, owner.session), /BAD_REQUEST/);
  assert(call('getLesson', { lessonId: free.lessonId }).body.includes('Pengantar'), 'gratis tanpa login');
  assert.throws(() => call('getLesson', { lessonId: prem.lessonId }, alice.session), /LOCKED/);
  const s = googleLogin('siswa@gmail.com');
  // LPDP-TBS dibeli lewat review tadi oleh x@y.com, bukan siswa → tetap terkunci
  assert.throws(() => call('getLesson', { lessonId: prem.lessonId }, s.session), /LOCKED/);
  const src = call('adminGetLessonSource', { lessonId: prem.lessonId }, owner.session);
  assert.strictEqual(src.revisions.length, 2);
  call('adminRestoreRevision', { revId: src.revisions[1].revId }, owner.session);
  assert.strictEqual(call('adminGetLessonSource', { lessonId: prem.lessonId }, owner.session).lesson.version, 3);
});
test('pembeli LPDP bisa membuka pelajaran premium', () => {
  const s = googleLogin('x@y.com');
  const c = call('getCourse', { courseId: 'lpdp-tbs' }, s.session);
  assert.strictEqual(c.unlocked, true);
  assert(call('getLesson', { lessonId: c.lessons.find(l => l.access === 'premium').lessonId }, s.session).body.includes('questions'));
});

test('impor konten-premium.zip → kelas TKA: paket 1 gratis, paket 2 terkunci, pembeli TKA bisa buka', () => {
  const zipPath = require('path').join(__dirname, '..', '..', 'private', 'konten-premium.zip');
  if (!require('fs').existsSync(zipPath)) { console.log('    (lewati: private/konten-premium.zip tidak ada)'); return; }
  const fid = 'ZIP1';
  T.drive.files[fid] = { bytes: Array.from(require('fs').readFileSync(zipPath)), name: 'konten-premium.zip' };
  props.KONTEN_ZIP_ID = fid;
  g.importKontenAwal();
  const courses = call('getCourses', { module: 'tka' });
  assert.strictEqual(courses.courses.length, 22);   // 21 mapel + tes minat
  const c = call('getCourse', { courseId: 'tka-biologi' });
  const p1 = c.lessons.find(l => l.title === 'Paket 1'), p2 = c.lessons.find(l => l.title === 'Paket 2');
  assert(call('getLesson', { lessonId: p1.lessonId }).body.includes('QUESTIONS'));
  assert.throws(() => call('getLesson', { lessonId: p2.lessonId }), /UNAUTHENTICATED/);
  const s = googleLogin('siswa@gmail.com');
  const l2 = call('getLesson', { lessonId: p2.lessonId }, s.session);
  assert(l2.body.length > 10000 && l2.fileMap['tryout-biologi-paket-1.html']);
  assert.strictEqual(call('getCourse', { courseId: 'tka-kimia' }, s.session).unlocked, false, 'beli Biologi tidak membuka Kimia');
  // Kelas SKD dijual per bagian: beli 1 paket tryout hanya membuka Tryout 1
  const b = googleLogin('cpns@gmail.com');
  const pay = call('checkoutProduct', { code: 'SKD-TRYOUT-1' }, b.session);
  const prx = Object.values(mayar.payments).pop(); prx.status = 'paid'; call('getPaymentStatus', { trxId: pay.trxId }, b.session);
  const skd = call('getCourse', { courseId: 'skd-materi-inti' }, b.session);
  assert.strictEqual(skd.lessons.find(l => l.title === 'Tryout 1').locked, false);
  assert.strictEqual(skd.lessons.find(l => l.title === 'Tryout 2').locked, true);
  assert.strictEqual(skd.lessons.find(l => /Materi: UUD/.test(l.title)).locked, true);
  assert.throws(() => call('getLesson', { lessonId: skd.lessons.find(l => l.title === 'Tryout 2').lessonId }, b.session), /LOCKED/);
  const before = rows('lessons').length;
  g.importKontenAwal();
  assert.strictEqual(rows('lessons').length, before, 'impor ulang tidak menggandakan');
});

console.log('\nPrimajana Stats & Q (protokol lama)');
test('login access token → status premium dari akses terpadu + daftar paket dari katalog', () => {
  T.googleTokens['AT-stats'] = { aud: 'client-stats.apps.googleusercontent.com', email: 'alice@gmail.com', email_verified: 'true', sub: 'sub-alice' };
  const r = T.post({ a: 'login', accessToken: 'AT-stats' }, { app: 'stats' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.user.plan, 'premium');
  const p = T.post({ a: 'plans' }, { app: 'stats' });
  assert.strictEqual(p.plans.length, 4);
  assert(/\/#\/beli\/STATS-1M$/.test(p.plans[0].link));
  const q = T.post({ a: 'me', session: r.session }, { app: 'q' });
  assert.strictEqual(q.user.plan, 'free', 'Q premium terpisah');
  const h = g.doGet({ parameter: { app: 'stats', a: 'hit', type: 'visit', vid: 'abcdefgh12' } });
  assert(JSON.parse(h.text).ok);
});

console.log('\nKeuangan & dashboard');
test('ringkasan keuangan, pengeluaran, batal entri, ekspor CSV', () => {
  call('adminSaveEntry', { type: 'expense', category: 'Iklan & Pemasaran', amount: 150000, note: 'Iklan IG', date: new Date().toISOString().slice(0, 10) }, owner.session);
  let f = call('adminFinance', { preset: 'month' }, owner.session);
  assert(f.totals.income > 0 && f.totals.expense === 150000);
  assert(f.incomeByModule.length >= 3);
  const led = call('adminLedger', { preset: 'month', type: 'expense' }, owner.session).entries[0];
  call('adminVoidEntry', { id: led.id, reason: 'salah input' }, owner.session);
  f = call('adminFinance', { preset: 'month' }, owner.session);
  assert.strictEqual(f.totals.expense, 0);
  const csv = call('adminExportCsv', { what: 'transactions', preset: 'month' }, owner.session);
  assert(csv.csv.split('\n').length > 5);
});
test('dashboard pusat & pengguna', () => {
  const h = call('adminHub', { fresh: true }, owner.session);
  assert(h.money.incomeMonth > 0 && h.users.total >= 6);
  const u = call('adminUsersList', { q: 'alice' }, owner.session);
  const d = call('adminUserDetail', { userId: u.users[0].userId }, owner.session);
  assert(d.access.length >= 2);
  call('adminGrantAccess', { email: 'alice@gmail.com', scope: 'lpdp.tbs', days: 0, note: 'hadiah' }, owner.session);
  assert(call('checkAccess', { scopes: ['lpdp.tbs'] }, alice.session).allowed);
});
test('klaim pembelian dengan email pembayar berbeda', () => {
  mayar.trx['mx9xyz'] = { id: 'mx9xyz', status: 'paid', amount: 50000, customer: { email: 'ortu@yahoo.com' }, paymentLink: { id: 'prod-tka-bio' } };
  const s = googleLogin('anak@gmail.com');
  call('claimPurchase', { mayarTrxId: 'mx9xyz', payerEmail: 'ortu@yahoo.com' }, s.session);
  assert(call('checkAccess', { scopes: ['tka.biologi'] }, s.session).allowed);
});
test('batch membaca beberapa data sekaligus', () => {
  const r = call('batch', { calls: [{ action: 'getSession' }, { action: 'getCatalog', payload: { module: 'stats' } }] }, alice.session);
  assert(r[0].ok && r[1].ok && r[1].data.products.length === 4);
});

console.log('\n' + passed + ' lulus, ' + failed + ' gagal\n');
process.exit(failed ? 1 : 0);
