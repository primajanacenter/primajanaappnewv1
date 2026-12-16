// Tokens, Indonesian stemming, text search, word frequency, word trees and sentiment.
const test = require('node:test');
const assert = require('node:assert');
const P = require('./load')(), T = P.text;

test('Indonesian stemming', () => {
  const cases = { pengobatan: 'obat', mengobati: 'obat', berobat: 'obat', keluhan: 'keluh', mengeluh: 'keluh', pelayanan: 'layan', dilayani: 'layan', kesehatan: 'sehat',
    perawatan: 'rawat', menunggu: 'tunggu', mendukung: 'dukung', dukungan: 'dukung', kunjungan: 'kunjung', diperiksakan: 'periksa', pemeriksaan: 'periksa', memberikan: 'beri', bantuan: 'bantu', kekhawatiran: 'khawatir' };
  Object.keys(cases).forEach(w => assert.strictEqual(T.stemId(w), cases[w], w));
});

test('text search operators', () => {
  const s = { id: 's', text: 'Obat saya habis. Saya lupa minum obat kemarin. Biaya transport mahal.' };
  const n = q => T.search([s], q, { spread: { type: 'none' } }).count;
  assert.strictEqual(n('obat'), 2);
  assert.strictEqual(n('"minum obat"'), 1);
  assert.strictEqual(n('ob*'), 2);
  assert.strictEqual(n('biaya OR mahal'), 2);
  assert.strictEqual(n('obat AND mahal'), 3);
  assert.strictEqual(n('obat NOT mahal'), 0);
  assert.strictEqual(n('lupa NEAR/2 obat'), 1);
  assert.strictEqual(n('trasport~'), 1);
  const sent = T.search([s], 'lupa', { spread: { type: 'sentence' } });
  assert.strictEqual(s.text.slice(...sent.hits.s[0]), 'Saya lupa minum obat kemarin.');
  assert.throws(() => T.parseQuery('(obat'), /QUERY_PAREN/);
});

test('word frequency groups word forms by stem', () => {
  const s = { id: 's', text: 'Pengobatan dan obat. Berobat ke puskesmas. Obatnya habis di puskesmas.' };
  const exact = T.wordFrequency([s], { group: 'exact' }), stem = T.wordFrequency([s], { group: 'stem' });
  assert.strictEqual(exact.items[0].word, 'puskesmas');
  assert.strictEqual(stem.items[0].count, 4);
  assert.deepStrictEqual(stem.items[0].forms.sort(), ['berobat', 'obat', 'obatnya', 'pengobatan']);
});

test('word tree follows a phrase', () => {
  const t = T.wordTree([{ text: 'minum obat pagi. minum obat malam. minum air' }], 'minum', 1, 2);
  assert.strictEqual(t.count, 3);
  assert.strictEqual(t.children[0].word, 'obat');
  assert.strictEqual(t.children[0].count, 2);
});

test('sentiment handles negation and intensifiers (Indonesian and English)', () => {
  const sc = x => T.sentimentScore(x).score;
  assert.ok(sc('Petugasnya ramah dan sabar') > 0);
  assert.ok(sc('Petugasnya tidak ramah') < 0);
  assert.ok(sc('Saya sangat kecewa') < sc('Saya kecewa'));
  assert.ok(sc('obatnya gak ada, saya kecewa banget') <= -1.5);
  assert.ok(sc('The nurse was very helpful') > 1);
  assert.ok(sc('not helpful at all') < 0);
  assert.strictEqual(T.sentimentClass(-3), -2);
});
