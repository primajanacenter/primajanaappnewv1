// Queries and statistics; agreement and clustering are checked against scikit-learn, krippendorff and SciPy (reference.json).
const test = require('node:test');
const assert = require('node:assert');
const P = require('./load')(), C = P.core, A = P.analysis;
const REF = require('./reference.json');
const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= (tol || 1e-9), (msg || '') + ' ' + a + ' vs ' + b);

function projectFrom(lens, coders) {
  const p = C.newProject('ref'), code = C.addCode(p, 'K');
  p.coders = coders.map((_, i) => ({ id: 'u' + i, name: 'C' + i }));
  const srcs = lens.map((n, j) => C.addSource(p, { name: 'S' + j, text: 'a'.repeat(n) }));
  coders.forEach((rs, i) => rs.forEach((list, j) => list.forEach(([s, e]) => C.code(p, { code: code.id, src: srcs[j].id, s, e, coder: 'u' + i }))));
  return { p, code };
}

test('Cohen\'s kappa per source and pooled equals scikit-learn', () => {
  REF.kappa.forEach((k, i) => {
    const { p, code } = projectFrom(k.lens, [k.A, k.B]), r = A.compare(p, 'u0', 'u1', [code.id]);
    r.rows.forEach((row, j) => close(row.kappa, k.perSource[j], 1e-9, 'case ' + i + ' source ' + j));
    close(r.summary[0].kappaPooled, k.pooled, 1e-9, 'case ' + i + ' pooled');
    close(r.summary[0].agree, k.agree, 1e-12, 'case ' + i + ' agreement');
  });
});

test('Krippendorff\'s alpha equals the krippendorff package', () => {
  REF.alpha.forEach((k, i) => {
    const { p, code } = projectFrom(k.lens, k.coders), r = A.alphaForCode(p, code.id, k.coders.map((_, c) => 'u' + c));
    close(r.alpha, k.alpha, 1e-9, 'case ' + i);
  });
});

test('hierarchical clustering equals SciPy linkage', () => {
  REF.linkage.forEach((k, i) => ['complete', 'average', 'single'].forEach(m => {
    const Z = A.linkage(k.D, m);
    Z.forEach((z, j) => { close(z[2], k[m][j][0], 1e-6, i + m + j); assert.strictEqual(z[3], k[m][j][1]); });
  }));
});

test('Pearson correlation equals NumPy', () => {
  REF.pearson.forEach(k => close(A.pearson(k.x, k.y), k.r, 1e-12));
});

test('coding query, matrix and crosstab on the sample project', () => {
  const p = P.samples.build('hipertensi'), find = n => p.codes.find(c => c.name === n);
  const area = C.allAttrs(p).find(a => a.name === 'Wilayah');
  const village = A.codingQuery(p, [{ code: find('Hambatan akses').id }], { scope: { cases: [{ attr: area.id, op: '=', value: 'Desa' }] }, deep: true });
  assert.ok(Object.keys(village).length >= 2);
  Object.keys(village).forEach(sid => assert.ok(C.casesOfSource(p, sid).some(k => k.attrs[area.id] === 'Desa')));
  const m = A.matrix(p, [{ type: 'code', id: find('Hambatan akses').id }], C.attrValues(p, area.id).map(v => ({ type: 'attr', id: area.id, value: v })), { deep: true });
  assert.strictEqual(m.cols.length, 2);
  assert.strictEqual(m.cells[0].reduce((a, b) => a + b, 0), m.rowTotals[0]);
  const adh = C.allAttrs(p).find(a => a.name === 'Kepatuhan');
  const x = A.crosstab(p, [find('Dukungan').id], adh.id, { deep: true });
  assert.deepStrictEqual(x.cols, ['Patuh', 'Tidak patuh']);
  assert.deepStrictEqual(x.n, [3, 3]);
  assert.ok(x.cells[0][0] >= x.cells[0][1]);
});

test('autocoding by speaker, themes, sentiment and patterns', () => {
  const p = P.samples.build('latihan');
  assert.ok(A.autocodeSpeakers(p, p.sources.map(s => s.id), 'code', '') > 20);
  assert.ok(p.codes.some(c => c.name === 'Pewawancara'));
  const th = A.themes(p, p.sources.map(s => s.id), { max: 8 });
  assert.ok(th.length >= 5 && th.some(t => /obat/.test(t.theme)));
  const q = P.samples.build('survei'), n = A.autocodeSentiment(q, q.sources.map(s => s.id), { unit: 'sentence' });
  assert.ok(n > 10);
  const h = P.samples.build('hipertensi'), sug = A.patternSuggest(h, h.codes.map(c => c.id), null, { threshold: 0.6 });
  assert.ok(Array.isArray(sug));
});

test('every query runs on the samples in both languages', () => {
  ['hipertensi', 'survei', 'latihan'].forEach(key => {
    const p = P.samples.build(key);
    P.queries.defs.forEach(d => ['id', 'en'].forEach(lang => {
      const o = {}; d.fields.forEach(f => { if (f.def !== undefined) o[f.key] = f.def; });
      o.codes = p.codes.filter(c => !c.parent).map(c => c.id); o.rows = o.codes; o.q = 'obat'; o.term = 'obat'; o.code = p.codes[0].id;
      o.a = p.coders[0].id; o.b = (p.coders[1] || p.coders[0]).id; o.coders = p.coders.map(u => u.id);
      o.attr = o.colAttr = (C.allAttrs(p)[1] || {}).id; o.items = [{ code: p.codes[0].id, kind: 'code' }];
      o.caseA = (p.cases[0] || {}).id; o.caseB = (p.cases[1] || {}).id;
      const r = d.run(p, o, lang);
      assert.ok(r, key + ' ' + d.id);
      if (!r.empty) assert.ok((r.tables || []).length + (r.charts || []).length > 0, key + ' ' + d.id + ' produced output');
    }));
  });
});
