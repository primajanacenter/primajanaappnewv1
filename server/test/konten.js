/**
 * konten.js — uji penguncian SEMUA konten premium hasil impor private/konten-premium.zip.
 *   node server/test/konten.js
 * Untuk setiap pelajaran: tamu & pengguna tanpa pembelian hanya bisa membuka yang "free".
 * Untuk setiap kelas: ada produk aktif di katalog yang memberi scope pembukanya,
 * dan setelah pembayaran Mayar lunas (webhook) pelajaran premium kelas itu terbuka.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { create } = require('./harness');

const zipPath = path.join(__dirname, '..', '..', 'private', 'konten-premium.zip');
if (!fs.existsSync(zipPath)) { console.log('Lewati: private/konten-premium.zip tidak ada. Jalankan scripts/build_konten_premium.py dulu.'); process.exit(0); }

const T = create();
const { g, call, googleLogin, rows, mayar, props } = T;
g.setupSheets();
T.drive.files.ZIP1 = { bytes: Array.from(fs.readFileSync(zipPath)), name: 'konten-premium.zip' };
props.KONTEN_ZIP_ID = 'ZIP1';
g.importKontenAwal();

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + String(e.message).split('\n').join('\n      ')); }
}

const courses = rows('courses');
const lessons = rows('lessons');
const products = rows('products').map(p => ({ code: p.code, status: p.status, grants: JSON.parse(p.grants_json || '[]') }))
  .filter(p => p.status === 'active');

console.log('\nKonten premium: ' + courses.length + ' kelas, ' + lessons.length + ' pelajaran');

test('tamu (tanpa login) hanya bisa membuka pelajaran gratis', () => {
  const bocor = [];
  lessons.forEach(l => {
    let ok = true;
    try { call('getLesson', { lessonId: l.lesson_id }); } catch (e) { ok = false; }
    if (ok !== (l.access === 'free')) bocor.push(l.lesson_id + ' (' + l.access + ')');
  });
  assert.deepStrictEqual(bocor, []);
});

const umum = googleLogin('belum-bayar@gmail.com');
test('pengguna login yang belum membayar tidak bisa membuka pelajaran premium', () => {
  const bocor = lessons.filter(l => l.access !== 'free').filter(l => {
    try { call('getLesson', { lessonId: l.lesson_id }, umum.session); return true; } catch (e) { return false; }
  }).map(l => l.lesson_id);
  assert.deepStrictEqual(bocor, []);
});

test('setiap kelas punya produk aktif yang membukanya', () => {
  const tanpaProduk = courses.filter(c => {
    const scopes = [c.scope].concat(String(c.alt_scopes || '').split(',')).map(s => s.trim()).filter(Boolean);
    return !products.some(p => p.grants.some(gr => scopes.includes(gr.scope)));
  }).map(c => c.course_id);
  assert.deepStrictEqual(tanpaProduk, []);
});

// Untuk setiap kelas: beli produk termurah yang memberi scope utamanya, bayar lunas lewat webhook, lalu buka semua pelajarannya.
courses.forEach((c, i) => {
  test('beli produk ' + c.course_id + ' lewat Mayar → pelajarannya terbuka', () => {
    const prod = rows('products').filter(p => p.status === 'active' && JSON.parse(p.grants_json || '[]').some(gr => gr.scope === c.scope))
      .sort((a, b) => Number(a.price) - Number(b.price))[0];
    assert(prod, 'tidak ada produk dengan scope ' + c.scope);
    const u = googleLogin('pembeli' + i + '@gmail.com');
    const pay = call('checkoutProduct', { code: prod.code }, u.session);
    const trx = Object.values(mayar.payments).pop(); trx.status = 'paid';
    call('getPaymentStatus', { trxId: pay.trxId }, u.session);
    const terkunci = lessons.filter(l => l.course_id === c.course_id && !/^scope:/.test(l.access)).filter(l => {
      try { call('getLesson', { lessonId: l.lesson_id }, u.session); return false; } catch (e) { return true; }
    }).map(l => l.lesson_id);
    assert.deepStrictEqual(terkunci, []);
  });
});

console.log('\n' + pass + ' lulus, ' + fail + ' gagal');
process.exit(fail ? 1 : 0);
