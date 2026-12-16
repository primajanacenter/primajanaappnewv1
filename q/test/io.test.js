// Import readers, REFI-QDA round trip, Word report, RStudio package.
const test = require('node:test');
const assert = require('node:assert');
const P = require('./load')(), C = P.core, I = P.importer;

test('docx writer output is read back with headings', async () => {
  const u8 = P.docx.build({ title: 'Judul', blocks: [{ type: 'heading', text: 'Bagian A', level: 1 }, { type: 'para', text: 'Teks satu.' }, { type: 'heading', text: 'Bagian B', level: 2 }, { type: 'para', text: 'Teks dua & tiga <x>.' }] });
  const r = await I.readDocx(u8);
  assert.ok(r.text.includes('Teks dua & tiga <x>.'));
  assert.deepStrictEqual(r.paras.filter(p => p[2]).map(p => [r.text.slice(p[0], p[1]), p[2]]), [['Judul', 'h1'], ['Bagian A', 'h1'], ['Bagian B', 'h2']]);
});

test('RTF, HTML and Markdown readers', () => {
  assert.strictEqual(I.rtfToText('{\\rtf1\\ansi{\\fonttbl\\f0 Arial;}\\f0 Halo\\par Dunia \\u8212? ok\\par}'), 'Halo\nDunia — ok');
  const h = I.htmlToText('<h1>Judul</h1><p>Satu &amp; dua</p><script>x</script><ul><li>tiga</li></ul>');
  assert.strictEqual(h.text, 'Judul\nSatu & dua\ntiga');
  assert.strictEqual(h.paras[0][2], 'h1');
});

test('transcripts: VTT, SRT and time-stamped text', () => {
  const vtt = 'WEBVTT\n\n1\n00:00:01.000 --> 00:00:03.000\n<v Ani>Halo semua\n\n2\n00:00:03.500 --> 00:00:05.000\n<v Budi>Selamat pagi\n';
  assert.deepStrictEqual(I.parseVttSrt(vtt).map(r => [r.t0, r.speaker, r.text]), [[1, 'Ani', 'Halo semua'], [3.5, 'Budi', 'Selamat pagi']]);
  const srt = '1\n00:00:01,000 --> 00:00:02,500\nAni: Halo\n\n2\n00:00:02,600 --> 00:00:04,000\nBudi: Hai\n';
  assert.deepStrictEqual(I.parseVttSrt(srt).map(r => r.speaker), ['Ani', 'Budi']);
  const ts = '[00:00:05] Pewawancara: Apa kabar?\n[00:00:09] P01: Baik.\nlanjutan baris';
  assert.ok(I.looksTimestamped(ts));
  assert.deepStrictEqual(I.parseTimestamped(ts).map(r => [r.t0, r.speaker, r.text]), [[5, 'Pewawancara', 'Apa kabar?'], [9, 'P01', 'Baik. lanjutan baris']]);
});

test('CSV survey import creates cases, attributes and coded answer sources', () => {
  const t = I.parseCSV('ID;Umur;Saran\nR1;40;"Antrian lama; ruang panas"\nR2;55;Obat sering kosong\n');
  assert.strictEqual(t.delim, ';');
  const g = I.guessColumns(t); assert.strictEqual(g[0].role, 'id');
  const p = C.newProject('s'), r = I.buildSurvey(p, t, { idCol: 0, attrCols: [1], openCols: [2], types: { 1: 'number' } });
  assert.strictEqual(p.cases.length, 2);
  assert.strictEqual(r.sources.length, 1);
  const s = r.sources[0], q = p.codes.find(c => c.name === 'Saran');
  assert.strictEqual(C.codingsOf(p, q.id).length, 2);
  const k = p.cases.find(c => c.name === 'R1'), kr = C.caseRanges(p, k.id)[s.id][0];
  assert.strictEqual(s.text.slice(kr[0], kr[1]), 'Antrian lama; ruang panas');
});

test('reference managers: RIS, BibTeX, PubMed', () => {
  const ris = I.parseRIS('TY  - JOUR\nAU  - Sari, Dewi\nAU  - Putra, Agus\nTI  - Kepatuhan obat hipertensi\nPY  - 2023\nJO  - Jurnal Kesehatan\nAB  - Abstrak penelitian.\nKW  - hipertensi\nER  - \n');
  assert.strictEqual(ris[0].authors.length, 2); assert.strictEqual(ris[0].year, '2023');
  const bib = I.parseBib('@article{a1, author = {Sari, D. and Putra, A.}, title = {Judul {Penting}}, year = 2024, journal = {JK}}');
  assert.strictEqual(bib[0].title, 'Judul Penting'); assert.strictEqual(bib[0].authors.length, 2);
  const nb = I.parseNbib('PMID- 123\nTI  - A trial of\n      adherence\nAB  - Text.\nFAU - Doe, Jane\nDP  - 2022 Jan\nJT  - BMJ\n');
  assert.strictEqual(nb[0].title, 'A trial of adherence'); assert.strictEqual(nb[0].year, '2022');
  const p = C.newProject('r'); I.buildReferences(p, ris.concat(bib));
  assert.strictEqual(p.sources.length, 2); assert.strictEqual(p.cases.length, 2);
});

test('zip writer and reader (stored and deflated)', async () => {
  const files = [{ name: 'a.txt', data: 'halo '.repeat(300) }, { name: 'b/c.json', data: '{"x":1}' }];
  for (const u8 of [P.zip.write(files), await P.zip.writeDeflated(files)]) {
    const r = await P.zip.read(u8);
    assert.strictEqual(P.zip.text(r['a.txt']), 'halo '.repeat(300));
    assert.strictEqual(P.zip.text(r['b/c.json']), '{"x":1}');
  }
});

test('REFI-QDA (.qdpx) round trip keeps codes, codings, cases, attributes, memos, sets and Unicode offsets', async () => {
  const p = P.samples.build('hipertensi');
  const s0 = p.sources[0]; C.editSourceText(p, s0.id, '🙂 ' + s0.text);
  const u8 = await P.qdpx.exportProject(p, () => null);
  const files = await P.zip.read(u8), xml = P.zip.text(files['project.qde']);
  assert.ok(/^<\?xml/.test(xml) && xml.includes('urn:QDA-XML:project:1.0'));
  const r = await P.qdpx.importProject(u8), q = r.project;
  assert.strictEqual(q.sources.length, p.sources.length);
  assert.strictEqual(q.codes.length, p.codes.length);
  assert.deepStrictEqual(q.codes.map(c => C.codePath(q, c.id)).sort(), p.codes.map(c => C.codePath(p, c.id)).sort());
  const seg = x => C.codedSegments(x).map(s => s.code + '|' + s.coder + '|' + s.text).sort();
  assert.deepStrictEqual(seg(q), seg(p));
  assert.strictEqual(q.cases.length, p.cases.length);
  const age = C.allAttrs(q).find(a => a.name === 'Umur');
  assert.strictEqual(C.findCase(q, 'P03').attrs[age.id], '66');
  assert.strictEqual(q.memos.length, p.memos.length);
  assert.strictEqual(q.sets[0].items.length, p.sets[0].items.length);
  const fgd = q.sources.find(s => /FGD/.test(s.name)), kader = C.findCase(q, 'Kader Komang');
  assert.ok(C.caseRanges(q, kader.id)[fgd.id].length >= 3, 'partial case selections survive');
});

test('Word report contains the main sections and is a valid package', async () => {
  const p = P.samples.build('hipertensi'); p.checklists.coreq['27'] = { a: 'Primajana Q', page: '5' };
  const rep = P.report.blocks(p, { quotes: 2, attrIds: [C.allAttrs(p)[1].id] }, 'id');
  const heads = rep.blocks.filter(b => b.type === 'heading' && b.level === 1).map(b => b.text);
  ['Ringkasan proyek', 'Codebook', 'Tema, subtema, dan kutipan', 'Matriks framework', 'Memo', 'Ceklis COREQ'].forEach(h => assert.ok(heads.includes(h), h));
  assert.ok(rep.blocks.some(b => b.type === 'quote' && /\(P0\d, (Laki-laki|Perempuan)\)$/.test(b.text)));
  const files = await P.zip.read(P.docx.build(rep));
  assert.ok(P.zip.text(files['word/document.xml']).includes('Tema, subtema, dan kutipan'));
  assert.ok(P.report.html(rep).includes('<blockquote>'));
});

test('RStudio package: ASCII-only script, data files and expected numbers', async () => {
  const p = P.samples.build('hipertensi'), files = await P.zip.read(await P.rexport.build(p, 'id', () => null));
  ['analisis_kualitatif.R', 'primajana-q.Rproj', 'PANDUAN-R.docx', 'data/segmen_terkode.csv', 'data/kode.csv', 'data/kasus.csv', 'data/kasus_segmen.csv', 'data/proyek.qdpx'].forEach(n => assert.ok(files[n], n));
  const R = P.zip.text(files['analisis_kualitatif.R']);
  assert.ok(/^[\x09\x0a\x0d\x20-\x7e]*$/.test(R), 'R script must be ASCII');
  ['cek("Frekuensi kata', 'cek("Kappa Cohen', 'cek("Alfa Krippendorff', 'cek("Tabulasi silang'].forEach(s => assert.ok(R.includes(s), s));
});
