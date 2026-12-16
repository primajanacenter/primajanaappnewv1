// Project model, interval arithmetic, coding, editing and merging.
const test = require('node:test');
const assert = require('node:assert');
const P = require('./load')(), C = P.core;

test('interval arithmetic', () => {
  assert.deepStrictEqual(C.union([[5, 8], [1, 3], [2, 4], [8, 9]]), [[1, 4], [5, 9]]);
  assert.deepStrictEqual(C.intersect([[0, 10]], [[2, 4], [8, 12]]), [[2, 4], [8, 10]]);
  assert.deepStrictEqual(C.subtract([[0, 10]], [[2, 4], [8, 12]]), [[0, 2], [4, 8]]);
  assert.strictEqual(C.totalLen([[0, 5], [3, 7]]), 7);
});

test('coding merges overlapping references and uncoding splits them', () => {
  const p = C.newProject('t'), s = C.addSource(p, { name: 'a', text: 'x'.repeat(100) }), c = C.addCode(p, 'K');
  C.code(p, { code: c.id, src: s.id, s: 10, e: 20 });
  C.code(p, { code: c.id, src: s.id, s: 15, e: 30 });
  assert.strictEqual(p.codings.length, 1);
  assert.deepStrictEqual([p.codings[0].s, p.codings[0].e], [10, 30]);
  C.uncode(p, c.id, s.id, 18, 22);
  assert.deepStrictEqual(p.codings.map(x => [x.s, x.e]).sort((a, b) => a[0] - b[0]), [[10, 18], [22, 30]]);
  assert.deepStrictEqual(C.codeStats(p, c.id), { sources: 1, refs: 2, chars: 16 });
});

test('child codes aggregate only when asked', () => {
  const p = C.newProject('t'), s = C.addSource(p, { name: 'a', text: 'y'.repeat(50) }), par = C.addCode(p, 'Parent'), ch = C.addCode(p, 'Child', par.id);
  C.code(p, { code: ch.id, src: s.id, s: 0, e: 10 });
  assert.strictEqual(C.codeStats(p, par.id).refs, 0);
  assert.strictEqual(C.codeStats(p, par.id, 'code', true).refs, 1);
  par.aggregate = true;
  assert.strictEqual(C.codeStats(p, par.id).refs, 1);
  assert.strictEqual(C.codePath(p, ch.id), 'Parent \\ Child');
  assert.strictEqual(C.moveCode(p, par.id, ch.id), false, 'a code cannot move under its own child');
});

test('editing text moves codings that follow the edit', () => {
  const p = C.newProject('t'), s = C.addSource(p, { name: 'a', text: 'Saya minum obat setiap pagi. Obatnya kadang habis.' }), c = C.addCode(p, 'K');
  const i = s.text.indexOf('Obatnya'); C.code(p, { code: c.id, src: s.id, s: i, e: s.text.length });
  C.addAnnotation(p, s.id, 0, 4, 'catatan');
  C.editSourceText(p, s.id, s.text.replace('setiap pagi', 'setiap pagi dan malam'));
  const cd = p.codings[0];
  assert.strictEqual(s.text.slice(cd.s, cd.e), 'Obatnya kadang habis.');
  assert.strictEqual(s.text.slice(p.annotations[0].s, p.annotations[0].e), 'Saya');
});

test('cases, attributes and conditions', () => {
  const p = P.samples.build('hipertensi');
  const sex = C.allAttrs(p).find(a => a.name === 'Jenis kelamin');
  const women = C.casesWhere(p, [{ attr: sex.id, op: '=', value: 'Perempuan' }]);
  assert.deepStrictEqual(women.map(k => k.name).sort(), ['P01', 'P04', 'P05']);
  const age = C.allAttrs(p).find(a => a.name === 'Umur');
  assert.deepStrictEqual(C.casesWhere(p, [{ attr: age.id, op: '>=', value: '60' }]).map(k => k.name).sort(), ['P03', 'P05']);
  assert.ok(C.casesOfSource(p, p.sources[0].id).some(k => k.name === 'P01'));
});

test('transcripts convert to text with time segments and back', () => {
  const tt = C.transcriptToText([{ t0: 0, speaker: 'A', text: 'Halo' }, { t0: 3.5, speaker: 'B', text: 'Selamat pagi' }]);
  assert.strictEqual(tt.text, 'A: Halo\nB: Selamat pagi');
  assert.strictEqual(tt.segments[0].t1, 3.5);
  const s = { text: tt.text, segments: tt.segments };
  assert.strictEqual(C.timeAt(s, tt.text.indexOf('pagi')), 3.5);
  assert.ok(C.timeAt(s, 3) > 0 && C.timeAt(s, 3) < 3.5);
  assert.deepStrictEqual(C.textToTranscript(s).map(r => r.speaker), ['A', 'B']);
  assert.strictEqual(C.parseTime('1:02:03'), 3723);
  assert.strictEqual(C.fmtTime(3723), '1:02:03');
});

test('merging a colleague\'s project keeps both researchers\' coding', () => {
  const a = P.samples.build('latihan'), b = JSON.parse(JSON.stringify(a));
  b.coders = [{ id: 'u9', name: 'Peneliti B', color: '#000' }]; b.currentCoder = 'u9';
  const code = b.codes[1];
  C.code(b, { code: code.id, src: b.sources[0].id, s: 5, e: 40, coder: 'u9' });
  const stats = C.mergeProject(a, b);
  assert.strictEqual(stats.sources, 0, 'identical sources are matched');
  assert.strictEqual(stats.codings, 1);
  assert.ok(a.coders.some(u => u.name === 'Peneliti B'));
  assert.strictEqual(a.codings.filter(c => c.kind === 'code').length, 1);
});
