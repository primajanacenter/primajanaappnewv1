/*
 * Primajana Q: query and visualisation definitions shown as result cards.
 * Each definition: { id, cat, title: {id,en}, help: {id,en}, fields: [...], run(project, options, lang) -> output }
 * output = { tables: [{ title, cols, rows, aligns, notes, cellRanges? }], charts: [{ title, svg }], interp: [paragraphs],
 *            extracts?: { src: [[s,e]] }, save?: { name, ranges } }
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  var C = function () { return P.core; }, A = function () { return P.analysis; }, T = function () { return P.text; }, V = function () { return P.viz; };
  function L(id, en) { return { id: id, en: en }; }
  function tr(o, lang) { return o && typeof o === 'object' && 'id' in o ? (lang === 'en' ? o.en : o.id) : o; }
  function num(v, lang, d) { if (v === null || v === undefined || isNaN(v)) return '—'; var s = Number(v).toFixed(d === undefined ? 2 : d); return lang === 'en' ? s : s.replace('.', ','); }
  function pct(v, lang, d) { return num(v * 100, lang, d === undefined ? 1 : d) + '%'; }
  function codeItems(p, ids) { return (ids || []).filter(function (id) { return C().byId(p.codes, id); }); }
  function topCodes(p) { return p.codes.filter(function (c) { return !c.parent; }).map(function (c) { return c.id; }); }
  function allCodeIds(p) { return p.codes.map(function (c) { return c.id; }); }
  function extractCount(r) { return C().refCount(r); }
  var F = {
    scope: { key: 'scope', type: 'scope', label: L('Cakupan data', 'Data scope') },
    codes: function (key, label, req) { return { key: key || 'codes', type: 'codes', label: label || L('Kode', 'Codes'), required: req !== false }; },
    deep: { key: 'deep', type: 'check', label: L('Sertakan kode anak', 'Include child codes'), def: true }
  };
  function scopeNote(p, o, lang) {
    var s = o.scope || {}, parts = [];
    if (s.sources && s.sources.length) parts.push(s.sources.length + (lang === 'en' ? ' selected sources' : ' sumber terpilih'));
    if (s.set) parts.push((lang === 'en' ? 'set ' : 'set ') + C().itemName(p, { type: 'set', id: s.set }));
    (s.cases || []).filter(function (c) { return c && c.attr; }).forEach(function (c) { var a = C().attrById(p, c.attr); parts.push((a ? a.name : '?') + ' ' + (c.op || '=') + ' ' + c.value); });
    return parts.length ? (lang === 'en' ? 'Scope: ' : 'Cakupan: ') + parts.join(s.caseMode === 'any' ? (lang === 'en' ? ' or ' : ' atau ') : '; ') : '';
  }

  // ranges of "Name:" labels at the start of lines (transcript speakers)
  function speakerLabels(srcs) {
    var out = {};
    srcs.forEach(function (s) { var re = /^[ \t]*([A-Za-zÀ-ÿ][\w .'-]{0,30}?):(?=\s)/gm, m, r = []; while ((m = re.exec(s.text))) r.push([m.index, m.index + m[0].length]); if (r.length > 1) out[s.id] = r; });
    return out;
  }
  var defs = [];
  function def(d) { defs.push(d); }
  var cats = [
    { id: 'explore', title: L('Eksplorasi teks', 'Text exploration'), icon: 'search' },
    { id: 'coding', title: L('Kueri coding', 'Coding queries'), icon: 'grid' },
    { id: 'summary', title: L('Ringkasan dan saturasi', 'Summaries and saturation'), icon: 'list' },
    { id: 'reliab', title: L('Reliabilitas antar-coder', 'Inter-coder reliability'), icon: 'users' },
    { id: 'viz', title: L('Visualisasi', 'Visualisations'), icon: 'chart' }
  ];

  // ================================================================== exploration
  def({ id: 'wordfreq', cat: 'explore', title: L('Frekuensi kata & awan kata', 'Word frequency & word cloud'),
    help: L('Kata yang paling sering muncul tanpa kata umum. Pilih pengelompokan kata dasar untuk menggabungkan "obat", "pengobatan", "berobat".', 'Most frequent words excluding stop words. Group by stem to merge related forms.'),
    fields: [F.scope, { key: 'within', type: 'code', label: L('Hanya teks yang dikode di (opsional)', 'Only text coded at (optional)'), optional: true },
      { key: 'group', type: 'select', label: L('Pengelompokan', 'Grouping'), def: 'stem', options: [['exact', L('Kata persis', 'Exact words')], ['stem', L('Kata dasar (stemming)', 'Stemmed words')], ['synonym', L('Kata dasar + daftar sinonim proyek', 'Stems + project synonyms')]] },
      { key: 'minLength', type: 'number', label: L('Panjang kata minimum', 'Minimum word length'), def: 3, min: 1, max: 20 },
      { key: 'top', type: 'number', label: L('Jumlah kata ditampilkan', 'Words to show'), def: 50, min: 5, max: 500 },
      { key: 'stop', type: 'text', label: L('Kata yang dikecualikan (pisahkan koma)', 'Extra stop words (comma separated)'), def: '' },
      { key: 'skipSpeakers', type: 'check', label: L('Abaikan label pembicara (mis. "Pewawancara:")', 'Ignore speaker labels (e.g. "Interviewer:")'), def: true },
      { key: 'cloud', type: 'check', label: L('Awan kata', 'Word cloud'), def: true }, { key: 'bars', type: 'check', label: L('Grafik batang', 'Bar chart'), def: true }, { key: 'tmap', type: 'check', label: L('Tree map kata', 'Word tree map'), def: false }],
    run: function (p, o, lang) {
      var srcs = A().scopeSources(p, o.scope), ranges = A().scopeRanges(p, o.scope), extra = {};
      String(o.stop || '').split(/[,;\n]/).forEach(function (w) { w = w.trim().toLowerCase(); if (w) extra[w] = 1; });
      if (o.within) ranges = C().R.and(ranges, C().rangesOf(p, o.within, { deep: true }));
      if (o.skipSpeakers !== false) ranges = C().R.not(ranges, speakerLabels(srcs));
      var syn = (p.settings.synonyms || []).filter(function (g) { return g && g.length > 1; });
      var wf = T().wordFrequency(srcs, { group: o.group, minLength: +o.minLength || 3, top: +o.top || 50, extraStop: extra, ranges: ranges, synonyms: syn });
      var rows = wf.items.map(function (it, i) { return [String(i + 1), it.word, String(it.count), pct(it.pct / 100, lang, 2), String(it.sources), it.forms.slice(0, 6).join(', ')]; });
      var out = { tables: [{ title: tr(L('Frekuensi kata', 'Word frequency'), lang), cols: ['#', tr(L('Kata', 'Word'), lang), tr(L('Jumlah', 'Count'), lang), tr(L('% kata', '% of words'), lang), tr(L('Sumber', 'Sources'), lang), tr(L('Bentuk kata', 'Word forms'), lang)],
        aligns: ['right', 'left', 'right', 'right', 'right', 'left'], rows: rows, wordCol: 1,
        notes: [tr(L('Persentase dihitung terhadap ', 'Percentages are of '), lang) + wf.total + tr(L(' kata bermakna (setelah kata umum dikecualikan).', ' content words (after stop words).'), lang), scopeNote(p, o, lang)] }], charts: [], interp: [] };
      if (o.cloud !== false) out.charts.push({ title: tr(L('Awan kata', 'Word cloud'), lang), svg: V().wordCloud(wf.items.map(function (x) { return { word: x.word, count: x.count }; }), { max: Math.min(+o.top || 50, 100) }) });
      if (o.bars !== false) out.charts.push({ title: tr(L('Kata terbanyak', 'Top words'), lang), svg: V().bars(wf.items.slice(0, 20).map(function (x) { return { label: x.word, value: x.count }; }), { title: tr(L('20 kata terbanyak', 'Top 20 words'), lang), fmt: function (v) { return Math.round(v); } }) });
      if (o.tmap) out.charts.push({ title: 'Tree map', svg: V().treemap(wf.items.slice(0, 40).map(function (x) { return { label: x.word, value: x.count }; })) });
      var it = wf.items;
      if (it.length) out.interp.push(lang === 'en'
        ? 'The most frequent ' + (o.group === 'exact' ? 'word' : 'word group') + ' is "' + it[0].word + '" (' + it[0].count + ' times, ' + num(it[0].pct, lang, 2) + '% of ' + wf.total + ' content words, in ' + it[0].sources + ' of ' + srcs.length + ' sources)' + (it.length > 2 ? ', followed by "' + it[1].word + '" (' + it[1].count + ') and "' + it[2].word + '" (' + it[2].count + ').' : '.')
        : (o.group === 'exact' ? 'Kata' : 'Kelompok kata') + ' yang paling sering muncul adalah "' + it[0].word + '" (' + it[0].count + ' kali, ' + num(it[0].pct, lang, 2) + '% dari ' + wf.total + ' kata bermakna, di ' + it[0].sources + ' dari ' + srcs.length + ' sumber)' + (it.length > 2 ? ', disusul "' + it[1].word + '" (' + it[1].count + ') dan "' + it[2].word + '" (' + it[2].count + ').' : '.'));
      out.interp.push(tr(L('Frekuensi tinggi menunjukkan topik yang sering dibicarakan, belum tentu yang paling bermakna. Klik kata di tabel untuk membaca konteksnya, lalu gunakan temuan ini untuk memandu coding.', 'Frequency shows what is talked about often, not necessarily what is most meaningful. Click a word in the table to read its context, and use this to guide coding.'), lang));
      out.words = wf.items.slice(0, 200).map(function (x) { return x.forms; });
      return out;
    } });

  def({ id: 'textsearch', cat: 'explore', title: L('Pencarian teks', 'Text search'),
    help: L('Contoh: obat*  ·  "minum obat"  ·  biaya OR mahal  ·  obat AND habis  ·  obat NEAR/5 lupa  ·  kontrol~ (kata mirip)', 'Examples: drug*  ·  "take medicine"  ·  cost OR expensive  ·  drug AND ran  ·  drug NEAR/5 forget  ·  control~ (similar words)'),
    fields: [{ key: 'q', type: 'text', label: L('Kata atau ekspresi pencarian', 'Search words or expression'), required: true, def: '' }, F.scope,
      { key: 'stem', type: 'check', label: L('Sertakan kata turunan (kata dasar sama)', 'Include derived words (same stem)'), def: true },
      { key: 'syn', type: 'check', label: L('Sertakan sinonim proyek', 'Include project synonyms'), def: false },
      { key: 'spread', type: 'select', label: L('Perluas ke', 'Spread to'), def: 'sentence', options: [['none', L('Kata yang ditemukan saja', 'Matched words only')], ['words', L('± 10 kata', '± 10 words')], ['sentence', L('Kalimat', 'Sentence')], ['paragraph', L('Paragraf', 'Paragraph')], ['source', L('Seluruh sumber', 'Whole source')]] }],
    run: function (p, o, lang) {
      if (!String(o.q || '').trim()) return { empty: true };
      var srcs = A().scopeSources(p, o.scope), res = T().search(srcs, o.q, { stem: o.stem, synonyms: o.syn ? p.settings.synonyms : null, spread: { type: o.spread || 'sentence', n: 10 }, ranges: A().scopeRanges(p, o.scope) });
      var per = srcs.filter(function (s) { return res.matches[s.id]; }).map(function (s) { return [s.name, String(res.matches[s.id].length), String(C().union(res.hits[s.id]).length)]; });
      var kw = []; srcs.forEach(function (s) { if (res.matches[s.id]) T().kwic(s, res.matches[s.id], 50).slice(0, 40).forEach(function (k) { kw.push([s.name, k.left, k.hit, k.right]); }); });
      var out = { tables: [
        { title: tr(L('Kecocokan per sumber', 'Matches per source'), lang), cols: [tr(L('Sumber', 'Source'), lang), tr(L('Kecocokan', 'Matches'), lang), tr(L('Kutipan', 'Extracts'), lang)], aligns: ['left', 'right', 'right'], rows: per },
        { title: tr(L('Kata dalam konteks', 'Keyword in context'), lang), cols: [tr(L('Sumber', 'Source'), lang), '', tr(L('Kata', 'Match'), lang), ''], aligns: ['left', 'right', 'left', 'left'], rows: kw.slice(0, 200), kwic: true }],
        charts: [], interp: [], extracts: res.hits, save: { name: o.q, ranges: res.hits } };
      out.interp.push(lang === 'en' ? '"' + o.q + '" was found ' + res.count + ' times in ' + per.length + ' of ' + srcs.length + ' sources. The extracts below can be saved as a code (button "Save as code") to continue coding them.'
        : '"' + o.q + '" ditemukan ' + res.count + ' kali di ' + per.length + ' dari ' + srcs.length + ' sumber. Kutipan di bawah dapat disimpan sebagai kode (tombol "Simpan sebagai kode") untuk dilanjutkan coding-nya.');
      return out;
    } });

  def({ id: 'wordtree', cat: 'explore', title: L('Pohon kata', 'Word tree'),
    help: L('Lihat kata-kata yang mengikuti atau mendahului suatu kata atau frasa.', 'See the words that follow or precede a word or phrase.'),
    fields: [{ key: 'term', type: 'text', label: L('Kata atau frasa', 'Word or phrase'), required: true, def: '' }, F.scope,
      { key: 'dir', type: 'select', label: L('Arah', 'Direction'), def: '1', options: [['1', L('Kata sesudahnya', 'Following words')], ['-1', L('Kata sebelumnya', 'Preceding words')]] },
      { key: 'depth', type: 'number', label: L('Kedalaman', 'Depth'), def: 4, min: 1, max: 8 }],
    run: function (p, o, lang) {
      if (!String(o.term || '').trim()) return { empty: true };
      var tree = T().wordTree(A().scopeSources(p, o.scope), o.term, +o.dir || 1, +o.depth || 4);
      return { tables: [], charts: [{ title: tr(L('Pohon kata', 'Word tree'), lang) + ': ' + o.term, svg: V().wordTree(tree, { dir: +o.dir || 1 }) }],
        interp: [lang === 'en' ? '"' + o.term + '" occurs ' + tree.count + ' times.' + (tree.children[0] ? ' The most common ' + (+o.dir < 0 ? 'preceding' : 'following') + ' word is "' + tree.children[0].word + '" (' + tree.children[0].count + ').' : '')
          : '"' + o.term + '" muncul ' + tree.count + ' kali.' + (tree.children[0] ? ' Kata ' + (+o.dir < 0 ? 'sebelum' : 'sesudah') + 'nya yang paling sering adalah "' + tree.children[0].word + '" (' + tree.children[0].count + ').' : '')] };
    } });

  // ================================================================== coding queries
  def({ id: 'codingquery', cat: 'coding', title: L('Kueri coding', 'Coding query'),
    help: L('Temukan teks yang dikode dengan kombinasi kode/kasus, misalnya Hambatan DAN Biaya, dibatasi atribut seperti Jenis kelamin = Perempuan.', 'Find text coded with combinations of codes/cases, e.g. Barriers AND Cost, restricted by attributes such as Gender = Female.'),
    fields: [{ key: 'items', type: 'items', label: L('Kriteria', 'Criteria'), required: true },
      { key: 'near', type: 'select', label: L('Untuk DAN, cocokkan bila', 'For AND, match when'), def: 'intersect', options: [['intersect', L('Teks yang sama dikode keduanya (irisan)', 'The same text is coded at both (intersection)')], ['overlap', L('Coding tumpang tindih (ambil seluruh coding)', 'Codings overlap (whole coding)')], ['words', L('Berdekatan dalam 20 kata', 'Within 20 words')], ['paragraph', L('Dalam paragraf yang sama', 'In the same paragraph')], ['source', L('Dalam sumber yang sama', 'In the same source')]] },
      F.scope, F.deep, { key: 'coder', type: 'coder', label: L('Coding oleh', 'Coded by'), optional: true }],
    run: function (p, o, lang) {
      var items = (o.items || []).filter(function (x) { return x && x.code && (C().byId(p.codes, x.code) || C().byId(p.cases, x.code)); });
      if (!items.length) return { empty: true };
      var res = A().codingQuery(p, items, { near: { type: o.near || 'intersect', n: 20 }, scope: o.scope, deep: o.deep !== false, coder: o.coder || '' });
      var per = Object.keys(res).map(function (sid) { var s = C().byId(p.sources, sid); return [s.name, String(res[sid].length), pct(C().totalLen(res[sid]) / Math.max(1, s.text.length), lang)]; });
      var desc = items.map(function (it, i) { return (i ? ' ' + ({ AND: lang === 'en' ? 'AND' : 'DAN', OR: lang === 'en' ? 'OR' : 'ATAU', NOT: lang === 'en' ? 'NOT' : 'KECUALI' }[it.op || 'AND']) + ' ' : (it.op === 'NOT' ? (lang === 'en' ? 'NOT ' : 'KECUALI ') : '')) + '[' + (it.kind === 'case' ? C().itemName(p, { type: 'case', id: it.code }) : C().codePath(p, it.code)) + ']'; }).join('');
      var n = extractCount(res);
      return { tables: [{ title: tr(L('Hasil per sumber', 'Results per source'), lang), cols: [tr(L('Sumber', 'Source'), lang), tr(L('Referensi', 'References'), lang), tr(L('Cakupan', 'Coverage'), lang)], aligns: ['left', 'right', 'right'], rows: per, notes: [desc, scopeNote(p, o, lang)] }],
        charts: [], extracts: res, save: { name: desc.replace(/[[\]]/g, '').slice(0, 120), ranges: res },
        interp: [lang === 'en' ? 'The query ' + desc + ' found ' + n + ' references in ' + per.length + ' sources. Read the extracts to see what the combination means in context; save the result as a code to use it in other queries.'
          : 'Kueri ' + desc + ' menemukan ' + n + ' referensi di ' + per.length + ' sumber. Baca kutipannya untuk memahami makna kombinasi ini dalam konteks; simpan hasil sebagai kode agar dapat dipakai pada kueri lain.'] };
    } });

  def({ id: 'matrix', cat: 'coding', title: L('Matriks coding', 'Matrix coding query'),
    help: L('Tabel silang: baris kode, kolom kode/kasus/nilai atribut/sumber. Klik sel untuk membaca kutipannya.', 'Cross-table: code rows, columns of codes/cases/attribute values/sources. Click a cell to read its extracts.'),
    fields: [{ key: 'rows', type: 'codes', label: L('Baris (kode)', 'Rows (codes)'), required: true },
      { key: 'colType', type: 'select', label: L('Kolom', 'Columns'), def: 'attr', options: [['attr', L('Nilai atribut', 'Attribute values')], ['code', L('Kode', 'Codes')], ['case', L('Kasus', 'Cases')], ['source', L('Sumber', 'Sources')]] },
      { key: 'colAttr', type: 'attr', label: L('Atribut', 'Attribute'), showIf: { colType: 'attr' } },
      { key: 'colCodes', type: 'codes', label: L('Kode kolom', 'Column codes'), showIf: { colType: 'code' } },
      { key: 'colCases', type: 'cases', label: L('Kasus', 'Cases'), showIf: { colType: 'case' } },
      { key: 'colSources', type: 'sources', label: L('Sumber', 'Sources'), showIf: { colType: 'source' } },
      { key: 'measure', type: 'select', label: L('Isi sel', 'Cell content'), def: 'refs', options: [['refs', L('Jumlah referensi', 'References')], ['sources', L('Jumlah sumber', 'Sources')], ['cases', L('Jumlah kasus', 'Cases')], ['words', L('Kata yang dikode', 'Words coded')]] },
      { key: 'pct', type: 'select', label: L('Persentase', 'Percentages'), def: 'none', options: [['none', L('Tidak', 'None')], ['row', L('Per baris', 'Row %')], ['col', L('Per kolom', 'Column %')]] },
      F.scope, F.deep, { key: 'heat', type: 'check', label: L('Peta panas', 'Heat map'), def: true }, { key: 'chart', type: 'check', label: L('Grafik batang berkelompok', 'Grouped bar chart'), def: false }],
    run: function (p, o, lang) {
      var rows = codeItems(p, o.rows).map(function (id) { return { type: 'code', id: id }; }), cols = [];
      if (o.colType === 'code') cols = codeItems(p, o.colCodes).map(function (id) { return { type: 'code', id: id }; });
      else if (o.colType === 'case') cols = (o.colCases && o.colCases.length ? o.colCases : p.cases.map(function (k) { return k.id; })).filter(function (id) { return C().byId(p.cases, id); }).map(function (id) { return { type: 'case', id: id }; });
      else if (o.colType === 'source') cols = (o.colSources && o.colSources.length ? o.colSources : p.sources.map(function (s) { return s.id; })).filter(function (id) { return C().byId(p.sources, id); }).map(function (id) { return { type: 'source', id: id }; });
      else if (o.colAttr) cols = C().attrValues(p, o.colAttr).map(function (v) { return { type: 'attr', id: o.colAttr, value: v }; });
      if (!rows.length || !cols.length) return { empty: true };
      var m = A().matrix(p, rows, cols, { measure: o.measure, scope: o.scope, deep: o.deep !== false });
      var fmtCell = function (v, i, j) {
        if (o.pct === 'row') return v + ' (' + pct(m.rowTotals[i] ? v / m.rowTotals[i] : 0, lang, 0) + ')';
        if (o.pct === 'col') return v + ' (' + pct(m.colTotals[j] ? v / m.colTotals[j] : 0, lang, 0) + ')';
        return String(v);
      };
      var trows = m.rows.map(function (r, i) { return [r].concat(m.cells[i].map(function (v, j) { return fmtCell(v, i, j); })).concat([String(m.rowTotals[i])]); });
      trows.push([tr(L('Total', 'Total'), lang)].concat(m.colTotals.map(String)).concat([String(m.colTotals.reduce(function (a, b) { return a + b; }, 0))]));
      var mlabel = tr({ refs: L('referensi', 'references'), sources: L('sumber', 'sources'), cases: L('kasus', 'cases'), words: L('kata', 'words') }[m.measure], lang);
      var out = { tables: [{ title: tr(L('Matriks coding', 'Matrix coding'), lang) + ' (' + mlabel + ')', cols: [''].concat(m.cols).concat(['Total']), aligns: ['left'].concat(m.cols.map(function () { return 'right'; })).concat(['right']), rows: trows, boldRows: [trows.length - 1],
        cellRanges: m.ranges, notes: [tr(L('Klik angka untuk membaca kutipan di sel itu.', 'Click a number to read the extracts in that cell.'), lang), scopeNote(p, o, lang)] }], charts: [], interp: [] };
      if (o.heat !== false) out.charts.push({ title: tr(L('Peta panas', 'Heat map'), lang), svg: V().heatmap(m.rows, m.cols, m.cells) });
      if (o.chart) out.charts.push({ title: tr(L('Grafik', 'Chart'), lang), svg: V().groupedBars(m.rows, m.cols, m.cells) });
      var best = { v: -1 }; m.cells.forEach(function (r, i) { r.forEach(function (v, j) { if (v > best.v) best = { v: v, i: i, j: j }; }); });
      var empty = []; m.cells.forEach(function (r, i) { r.forEach(function (v, j) { if (!v) empty.push(m.rows[i] + ' × ' + m.cols[j]); }); });
      if (best.v > 0) out.interp.push(lang === 'en' ? 'The largest cell is ' + m.rows[best.i] + ' × ' + m.cols[best.j] + ' (' + best.v + ' ' + mlabel + ').' + (empty.length ? ' ' + empty.length + ' cell(s) are empty, e.g. ' + empty.slice(0, 3).join('; ') + '.' : '')
        : 'Sel terbesar adalah ' + m.rows[best.i] + ' × ' + m.cols[best.j] + ' (' + best.v + ' ' + mlabel + ').' + (empty.length ? ' Ada ' + empty.length + ' sel kosong, misalnya ' + empty.slice(0, 3).join('; ') + '.' : ''));
      if (o.colType === 'attr') out.interp.push(tr(L('Bila jumlah kasus per kelompok berbeda, bandingkan dengan persentase per kolom atau isi sel "jumlah kasus". Sel kosong juga bermakna: tema itu tidak muncul pada kelompok tersebut.', 'When groups differ in size, compare column percentages or the "cases" measure. Empty cells matter too: the theme did not appear in that group.'), lang));
      out.interp.push(tr(L('Angka hanya penunjuk. Baca kutipan pada sel-sel yang menonjol untuk memahami perbedaan makna antar kelompok.', 'Numbers are pointers only. Read the extracts in notable cells to understand how meaning differs between groups.'), lang));
      return out;
    } });

  def({ id: 'crosstab', cat: 'coding', title: L('Tabulasi silang (kode × atribut)', 'Crosstab (codes × attribute)'),
    help: L('Berapa kasus pada setiap nilai atribut yang memiliki coding pada setiap kode.', 'How many cases with each attribute value were coded at each code.'),
    fields: [F.codes('codes'), { key: 'attr', type: 'attr', label: L('Atribut kasus', 'Case attribute'), required: true },
      { key: 'measure', type: 'select', label: L('Hitung', 'Count'), def: 'cases', options: [['cases', L('Kasus', 'Cases')], ['refs', L('Referensi', 'References')], ['sources', L('Sumber', 'Sources')]] }, F.deep,
      { key: 'chart', type: 'check', label: L('Grafik', 'Chart'), def: true }],
    run: function (p, o, lang) {
      var ids = codeItems(p, o.codes); if (!ids.length || !o.attr) return { empty: true };
      var x = A().crosstab(p, ids, o.attr, { measure: o.measure, deep: o.deep !== false }), a = C().attrById(p, o.attr);
      var rows = x.rows.map(function (r, i) { return [r].concat(x.cells[i].map(function (v, j) { return o.measure === 'cases' || !o.measure ? v + ' (' + pct(x.n[j] ? v / x.n[j] : 0, lang, 0) + ')' : String(v); })); });
      rows.push(['n'].concat(x.n.map(String)));
      var out = { tables: [{ title: tr(L('Tabulasi silang', 'Crosstab'), lang) + ': ' + (a ? a.name : ''), cols: [''].concat(x.cols), aligns: ['left'].concat(x.cols.map(function () { return 'right'; })), rows: rows, boldRows: [rows.length - 1],
        notes: [o.measure === 'cases' || !o.measure ? tr(L('Angka dalam kurung: persentase kasus dalam kelompok kolom yang memiliki coding pada kode tersebut.', 'Percentages: share of cases in the column group coded at the code.'), lang) : ''] }], charts: [], interp: [] };
      if (o.chart !== false) {
        var vals = x.cells.map(function (r) { return r.map(function (v, j) { return o.measure === 'cases' || !o.measure ? Math.round((x.n[j] ? v / x.n[j] : 0) * 1000) / 10 : v; }); });
        out.charts.push({ title: tr(L('Grafik', 'Chart'), lang), svg: V().groupedBars(x.rows, x.cols, vals, { title: (o.measure === 'cases' || !o.measure) ? tr(L('% kasus per kelompok', '% of cases per group'), lang) : '' }) });
      }
      if (o.measure === 'cases' || !o.measure) {
        var diffs = x.rows.map(function (r, i) { var ps = x.cells[i].map(function (v, j) { return x.n[j] ? v / x.n[j] : 0; }); var mx = Math.max.apply(null, ps), mn = Math.min.apply(null, ps); return { r: r, d: mx - mn, hi: x.cols[ps.indexOf(mx)], lo: x.cols[ps.indexOf(mn)], mx: mx, mn: mn }; }).sort(function (a, b) { return b.d - a.d; });
        if (diffs[0] && diffs[0].d > 0) out.interp.push(lang === 'en' ? 'The largest difference is for ' + diffs[0].r + ': ' + pct(diffs[0].mx, lang, 0) + ' of cases with ' + (a ? a.name : '') + ' = ' + diffs[0].hi + ' versus ' + pct(diffs[0].mn, lang, 0) + ' with ' + diffs[0].lo + '.'
          : 'Perbedaan terbesar terdapat pada ' + diffs[0].r + ': ' + pct(diffs[0].mx, lang, 0) + ' kasus dengan ' + (a ? a.name : '') + ' = ' + diffs[0].hi + ' dibanding ' + pct(diffs[0].mn, lang, 0) + ' pada ' + diffs[0].lo + '.');
      }
      out.interp.push(tr(L('Dalam penelitian kualitatif, persentase menggambarkan seberapa luas tema muncul di setiap kelompok, bukan generalisasi ke populasi. Telusuri kutipan untuk menjelaskan perbedaannya.', 'In qualitative research percentages describe how widely a theme appears in each group, not population estimates. Explore the extracts to explain differences.'), lang));
      return out;
    } });

  def({ id: 'compound', cat: 'coding', title: L('Kueri gabungan (teks + kode)', 'Compound query (text + code)'),
    help: L('Cari kata di dalam, di luar, atau bersinggungan dengan coding suatu kode.', 'Search words inside, outside or overlapping the coding of a code.'),
    fields: [{ key: 'q', type: 'text', label: L('Pencarian teks', 'Text search'), required: true, def: '' },
      { key: 'op', type: 'select', label: L('Hubungan', 'Relation'), def: 'AND', options: [['AND', L('Di dalam kode', 'Inside the code')], ['NOT', L('Di luar kode', 'Outside the code')], ['OVERLAP', L('Bersinggungan dengan kode', 'Overlapping the code')]] },
      { key: 'code', type: 'code', label: L('Kode', 'Code'), required: true }, { key: 'stem', type: 'check', label: L('Sertakan kata turunan', 'Include derived words'), def: true }, F.scope, F.deep],
    run: function (p, o, lang) {
      if (!String(o.q || '').trim() || !o.code) return { empty: true };
      var r = A().compound(p, o.q, o.code, o.op, { stem: o.stem, scope: o.scope, deep: o.deep !== false }), n = extractCount(r);
      var opl = tr({ AND: L('di dalam', 'inside'), NOT: L('di luar', 'outside'), OVERLAP: L('bersinggungan dengan', 'overlapping') }[o.op || 'AND'], lang);
      return { tables: [{ title: tr(L('Hasil per sumber', 'Results per source'), lang), cols: [tr(L('Sumber', 'Source'), lang), tr(L('Kutipan', 'Extracts'), lang)], aligns: ['left', 'right'], rows: Object.keys(r).map(function (sid) { return [C().byId(p.sources, sid).name, String(r[sid].length)]; }) }],
        charts: [], extracts: r, save: { name: o.q + ' ' + opl + ' ' + C().codePath(p, o.code), ranges: r },
        interp: [lang === 'en' ? n + ' extracts contain "' + o.q + '" ' + opl + ' [' + C().codePath(p, o.code) + '].' + (o.op === 'NOT' ? ' These may be passages that were missed during coding.' : '')
          : 'Ada ' + n + ' kutipan yang memuat "' + o.q + '" ' + opl + ' kode [' + C().codePath(p, o.code) + '].' + (o.op === 'NOT' ? ' Bagian ini mungkin terlewat saat coding.' : '')] };
    } });

  def({ id: 'group', cat: 'coding', title: L('Kueri kelompok', 'Group query'),
    help: L('Item yang terkait dengan setiap kode: sumber, kasus, kode yang tumpang tindih, memo, dan relasi.', 'Items related to each code: sources, cases, overlapping codes, memos and relationships.'),
    fields: [F.codes('codes'), F.deep],
    run: function (p, o, lang) {
      var ids = codeItems(p, o.codes); if (!ids.length) return { empty: true };
      var g = A().groupQuery(p, ids, { deep: o.deep !== false });
      return { tables: [{ title: tr(L('Item terkait', 'Related items'), lang), cols: [tr(L('Kode', 'Code'), lang), tr(L('Sumber', 'Sources'), lang), tr(L('Kasus', 'Cases'), lang), tr(L('Kode yang tumpang tindih', 'Overlapping codes'), lang), tr(L('Memo', 'Memos'), lang), tr(L('Relasi', 'Relationships'), lang)],
        aligns: ['left', 'left', 'left', 'left', 'left', 'right'], wrap: true, rows: g.map(function (x) { return [x.name, x.sources.map(function (s) { return s.name; }).join('; '), x.cases.map(function (k) { return k.name; }).join('; '), x.codes.map(function (c) { return c.name; }).join('; '), x.memos.map(function (m) { return m.name; }).join('; '), String(x.relations.length)]; }) }],
        charts: [], interp: g.map(function (x) { return lang === 'en' ? x.name + ': ' + x.sources.length + ' sources, ' + x.cases.length + ' cases, overlaps with ' + x.codes.length + ' other codes.' : x.name + ': ' + x.sources.length + ' sumber, ' + x.cases.length + ' kasus, tumpang tindih dengan ' + x.codes.length + ' kode lain.'; }) };
    } });

  def({ id: 'cooccur', cat: 'coding', title: L('Ko-okurensi kode', 'Code co-occurrence'),
    help: L('Seberapa sering dua kode muncul bersama, sebagai matriks dan jaringan.', 'How often two codes occur together, as a matrix and a network.'),
    fields: [F.codes('codes', L('Kode (kosong = semua kode induk)', 'Codes (empty = all top-level codes)'), false),
      { key: 'unit', type: 'select', label: L('Muncul bersama bila', 'Co-occur when'), def: 'overlap', options: [['overlap', L('Coding tumpang tindih', 'Codings overlap')], ['paragraph', L('Dalam paragraf yang sama', 'In the same paragraph')], ['source', L('Dalam sumber yang sama', 'In the same source')]] }, F.deep,
      { key: 'net', type: 'check', label: L('Jaringan', 'Network'), def: true }],
    run: function (p, o, lang) {
      var ids = codeItems(p, o.codes); if (!ids.length) ids = topCodes(p);
      if (ids.length < 2) return { empty: true };
      var r = A().cooccurrence(p, ids, { unit: o.unit, deep: o.deep !== false });
      var pairs = [];
      r.matrix.forEach(function (row, i) { row.forEach(function (v, j) { if (j > i && v) pairs.push({ a: i, b: j, v: v }); }); });
      pairs.sort(function (a, b) { return b.v - a.v; });
      var out = { tables: [{ title: tr(L('Matriks ko-okurensi', 'Co-occurrence matrix'), lang), cols: [''].concat(r.labels), aligns: ['left'].concat(r.labels.map(function () { return 'right'; })), rows: r.labels.map(function (l, i) { return [l].concat(r.matrix[i].map(String)); }),
        notes: [tr(L('Diagonal: jumlah referensi (atau sumber/paragraf) kode itu sendiri.', 'Diagonal: the code\'s own references (or sources/paragraphs).'), lang)] }], charts: [], interp: [] };
      if (o.net !== false) out.charts.push({ title: tr(L('Jaringan kode', 'Code network'), lang), svg: V().network(ids.map(function (id, i) { var c = C().byId(p.codes, id); return { id: id, label: c.name, size: r.matrix[i][i], color: c.color }; }), pairs.map(function (x) { return { a: ids[x.a], b: ids[x.b], w: x.v }; })) });
      if (pairs.length) out.interp.push(lang === 'en' ? 'The strongest co-occurrence is between ' + r.labels[pairs[0].a] + ' and ' + r.labels[pairs[0].b] + ' (' + pairs[0].v + ')' + (pairs[1] ? ', followed by ' + r.labels[pairs[1].a] + ' – ' + r.labels[pairs[1].b] + ' (' + pairs[1].v + ').' : '.') + ' Codes that often occur together may describe one theme or a relationship worth exploring.'
        : 'Ko-okurensi terkuat adalah antara ' + r.labels[pairs[0].a] + ' dan ' + r.labels[pairs[0].b] + ' (' + pairs[0].v + ')' + (pairs[1] ? ', disusul ' + r.labels[pairs[1].a] + ' – ' + r.labels[pairs[1].b] + ' (' + pairs[1].v + ').' : '.') + ' Kode yang sering muncul bersama mungkin menggambarkan satu tema atau hubungan yang perlu ditelusuri.');
      else out.interp.push(tr(L('Belum ada kode yang muncul bersama.', 'No codes co-occur yet.'), lang));
      return out;
    } });

  // ================================================================== summaries
  def({ id: 'codesummary', cat: 'summary', title: L('Ringkasan kode (codebook)', 'Code summary (codebook)'),
    help: L('Semua kode dengan deskripsi, jumlah sumber, referensi, dan kasus.', 'All codes with description, sources, references and cases.'),
    fields: [{ key: 'chart', type: 'select', label: L('Grafik', 'Chart'), def: 'treemap', options: [['none', L('Tanpa grafik', 'None')], ['treemap', 'Tree map'], ['sunburst', L('Sunburst (hierarki)', 'Sunburst (hierarchy)')], ['bars', L('Batang', 'Bars')]] },
      { key: 'by', type: 'select', label: L('Ukuran menurut', 'Size by'), def: 'refs', options: [['refs', L('Referensi', 'References')], ['sources', L('Sumber', 'Sources')]] }],
    run: function (p, o, lang) {
      if (!p.codes.length) return { empty: true };
      var rows = [], st = {};
      function walk(parent, depth) {
        C().children(p.codes, parent).forEach(function (c) {
          var s = C().codeStats(p, c.id), cases = p.cases.filter(function (k) { return Object.keys(C().R.and(C().caseRanges(p, k.id), C().rangesOf(p, c.id, { deep: false }))).length; }).length;
          st[c.id] = s; rows.push([new Array(depth + 1).join('    ') + c.name, c.desc || '', String(s.sources), String(s.refs), String(cases)]);
          walk(c.id, depth + 1);
        });
      }
      walk('', 0);
      function node(c) { var kids = C().children(p.codes, c.id).map(node); return { label: c.name, value: st[c.id] ? st[c.id][o.by === 'sources' ? 'sources' : 'refs'] : 0, color: c.color, children: kids }; }
      var tree = C().children(p.codes, '').map(node), charts = [];
      function flat(n) { return n.value + n.children.reduce(function (a, c) { return a + flat(c); }, 0); }
      if (o.chart === 'treemap' || !o.chart) charts.push({ title: 'Tree map', svg: V().treemap(tree.map(function (n) { return { label: n.label, value: flat(n), color: n.color, children: n.children.map(function (k) { return { label: k.label, value: flat(k) }; }).concat(n.value ? [{ label: n.label, value: n.value }] : []) }; })) });
      if (o.chart === 'sunburst') charts.push({ title: 'Sunburst', svg: V().sunburst(tree) });
      if (o.chart === 'bars') charts.push({ title: tr(L('Kode', 'Codes'), lang), svg: V().bars(p.codes.map(function (c) { return { label: c.name, value: st[c.id][o.by === 'sources' ? 'sources' : 'refs'], color: c.color }; }).sort(function (a, b) { return b.value - a.value; })) });
      var sorted = p.codes.slice().sort(function (a, b) { return st[b.id].refs - st[a.id].refs; });
      var unused = p.codes.filter(function (c) { return !C().codeStats(p, c.id).refs && !C().codingsOf(p, c.id, { deep: true }).length; }).map(function (c) { return c.name; });
      return { tables: [{ title: 'Codebook', cols: [tr(L('Kode', 'Code'), lang), tr(L('Deskripsi', 'Description'), lang), tr(L('Sumber', 'Sources'), lang), tr(L('Referensi', 'References'), lang), tr(L('Kasus', 'Cases'), lang)], aligns: ['left', 'left', 'right', 'right', 'right'], rows: rows, wrap: true, pre: true }],
        charts: charts, interp: [lang === 'en' ? 'The project has ' + p.codes.length + ' codes (' + C().children(p.codes, '').length + ' top-level). The most used code is ' + C().codePath(p, sorted[0].id) + ' (' + st[sorted[0].id].refs + ' references in ' + st[sorted[0].id].sources + ' sources).' + (unused.length ? ' ' + unused.length + ' code(s) have no coding yet: ' + unused.slice(0, 6).join(', ') + '.' : '')
          : 'Proyek memiliki ' + p.codes.length + ' kode (' + C().children(p.codes, '').length + ' kode induk). Kode yang paling banyak dipakai adalah ' + C().codePath(p, sorted[0].id) + ' (' + st[sorted[0].id].refs + ' referensi di ' + st[sorted[0].id].sources + ' sumber).' + (unused.length ? ' Ada ' + unused.length + ' kode yang belum memiliki coding: ' + unused.slice(0, 6).join(', ') + '.' : '')] };
    } });

  def({ id: 'sourcesummary', cat: 'summary', title: L('Kepadatan coding per sumber', 'Coding density by source'),
    help: L('Berapa kode dan referensi di setiap sumber, dan berapa persen teks yang sudah dikode.', 'How many codes and references each source has, and how much of its text is coded.'),
    fields: [{ key: 'chart', type: 'check', label: L('Grafik cakupan', 'Coverage chart'), def: true }],
    run: function (p, o, lang) {
      if (!p.sources.length) return { empty: true };
      var rows = p.sources.map(function (s) {
        var cs = p.codings.filter(function (c) { return c.src === s.id && c.kind === 'code' && !c.ai; }), codes = {}, r = [];
        cs.forEach(function (c) { codes[c.code] = 1; if (c.s !== undefined) r.push([c.s, c.e]); });
        var cov = s.text.length ? C().totalLen(r) / s.text.length : 0;
        return { s: s, codes: Object.keys(codes).length, refs: cs.length, cov: cov };
      });
      var out = { tables: [{ title: tr(L('Sumber', 'Sources'), lang), cols: [tr(L('Sumber', 'Source'), lang), tr(L('Jenis', 'Type'), lang), tr(L('Kata', 'Words'), lang), tr(L('Kode', 'Codes'), lang), tr(L('Referensi', 'References'), lang), tr(L('Cakupan', 'Coverage'), lang)], aligns: ['left', 'left', 'right', 'right', 'right', 'right'],
        rows: rows.map(function (x) { return [x.s.name, x.s.kind, String(x.s.words || 0), String(x.codes), String(x.refs), pct(x.cov, lang)]; }) }], charts: [], interp: [] };
      if (o.chart !== false) out.charts.push({ title: tr(L('Cakupan coding', 'Coding coverage'), lang), svg: V().bars(rows.map(function (x) { return { label: x.s.name, value: Math.round(x.cov * 1000) / 10 }; }), { xLabel: tr(L('% teks yang dikode', '% of text coded'), lang), fmt: function (v) { return v + '%'; } }) });
      var low = rows.filter(function (x) { return x.s.text.length && x.cov < 0.05; });
      out.interp.push(lang === 'en' ? 'On average ' + pct(rows.reduce(function (a, x) { return a + x.cov; }, 0) / rows.length, lang) + ' of the text is coded.' + (low.length ? ' ' + low.length + ' source(s) have less than 5% coded: ' + low.slice(0, 5).map(function (x) { return x.s.name; }).join(', ') + '.' : '')
        : 'Rata-rata ' + pct(rows.reduce(function (a, x) { return a + x.cov; }, 0) / rows.length, lang) + ' teks sudah dikode.' + (low.length ? ' Ada ' + low.length + ' sumber dengan cakupan di bawah 5%: ' + low.slice(0, 5).map(function (x) { return x.s.name; }).join(', ') + '.' : ''));
      return out;
    } });

  def({ id: 'casesummary', cat: 'summary', title: L('Ringkasan kasus dan atribut', 'Case and attribute summary'),
    help: L('Tabel kasus dengan atributnya dan jumlah kode, serta sebaran setiap atribut.', 'Cases with their attributes and number of codes, plus the distribution of each attribute.'),
    fields: [],
    run: function (p, o, lang) {
      if (!p.cases.length) return { empty: true };
      var attrs = C().allAttrs(p), tables = [];
      tables.push({ title: tr(L('Kasus', 'Cases'), lang), cols: [tr(L('Kasus', 'Case'), lang)].concat(attrs.map(function (a) { return a.name; })).concat([tr(L('Kode', 'Codes'), lang), tr(L('Referensi', 'References'), lang)]),
        aligns: ['left'].concat(attrs.map(function () { return 'left'; })).concat(['right', 'right']),
        rows: p.cases.map(function (k) {
          var cr = C().caseRanges(p, k.id), codes = 0, refs = 0;
          p.codes.forEach(function (c) { var x = C().R.and(cr, C().rangesOf(p, c.id, { deep: false })), n = C().refCount(x); if (n) { codes++; refs += n; } });
          return [k.name].concat(attrs.map(function (a) { return String(k.attrs[a.id] === undefined ? '' : k.attrs[a.id]); })).concat([String(codes), String(refs)]);
        }) });
      attrs.forEach(function (a) {
        var vals = C().attrValues(p, a.id); if (!vals.length || vals.length > 25) return;
        tables.push({ title: a.name, cols: [tr(L('Nilai', 'Value'), lang), 'n', '%'], aligns: ['left', 'right', 'right'], rows: vals.map(function (v) { var n = p.cases.filter(function (k) { return String(k.attrs[a.id]) === v; }).length; return [v, String(n), pct(n / p.cases.length, lang)]; }) });
      });
      return { tables: tables, charts: [], interp: [lang === 'en' ? p.cases.length + ' cases with ' + attrs.length + ' attributes.' : p.cases.length + ' kasus dengan ' + attrs.length + ' atribut.'] };
    } });

  def({ id: 'saturation', cat: 'summary', title: L('Kurva saturasi kode', 'Code saturation curve'),
    help: L('Jumlah kode baru per dokumen menurut urutan pengumpulan data, untuk menilai saturasi kode.', 'New codes per document in data collection order, to judge code saturation.'),
    fields: [{ key: 'order', type: 'select', label: L('Urutan dokumen', 'Document order'), def: 'created', options: [['created', L('Urutan impor', 'Import order')], ['name', L('Nama (abjad)', 'Name (alphabetical)')], ['firstcoded', L('Urutan coding pertama', 'Order of first coding')]] },
      { key: 'kinds', type: 'select', label: L('Jenis sumber', 'Source types'), def: 'interview', options: [['interview', L('Dokumen, transkrip, dan media', 'Documents, transcripts and media')], ['all', L('Semua', 'All')]] },
      { key: 'window', type: 'number', label: L('Ambang: tidak ada kode baru dalam n dokumen terakhir', 'Threshold: no new codes in the last n documents'), def: 2, min: 1, max: 10 }],
    run: function (p, o, lang) {
      var srcs = p.sources.filter(function (s) { return o.kinds === 'all' || /^(text|pdf|media)$/.test(s.kind); });
      if (o.order === 'name') srcs = srcs.slice().sort(function (a, b) { return a.name.localeCompare(b.name, undefined, { numeric: true }); });
      else if (o.order === 'firstcoded') { var first = {}; p.codings.forEach(function (c) { if (c.kind === 'code' && (!first[c.src] || c.at < first[c.src])) first[c.src] = c.at; }); srcs = srcs.filter(function (s) { return first[s.id]; }).sort(function (a, b) { return first[a.id] - first[b.id]; }); }
      if (!srcs.length) return { empty: true };
      var seen = {}, rows = [], cum = 0, news = [];
      srcs.forEach(function (s, i) {
        var codes = {}; p.codings.forEach(function (c) { if (c.src === s.id && c.kind === 'code' && !c.ai) codes[c.code] = 1; });
        var nw = Object.keys(codes).filter(function (id) { return !seen[id]; }); nw.forEach(function (id) { seen[id] = 1; }); cum += nw.length; news.push(nw.length);
        rows.push([String(i + 1), s.name, String(Object.keys(codes).length), String(nw.length), String(cum), nw.slice(0, 6).map(function (id) { return C().byId(p.codes, id).name; }).join(', ') + (nw.length > 6 ? ' …' : '')]);
      });
      var W = 640, H = 300, left = 46, top = 30, bottom = 60, pw = W - left - 20, ph = H - top - bottom, n = srcs.length, max = Math.max(1, cum), bw = pw / n;
      var body = '<text x="' + W / 2 + '" y="20" text-anchor="middle" font-size="14" font-weight="600" fill="#1f1b2d">' + V().esc(tr(L('Kode baru dan kumulatif', 'New and cumulative codes'), lang)) + '</text>';
      for (var t = 0; t <= 4; t++) { var y = top + ph - ph * t / 4; body += '<line x1="' + left + '" y1="' + y + '" x2="' + (left + pw) + '" y2="' + y + '" stroke="#ece9f3"/><text x="' + (left - 6) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11" fill="#6b6480">' + Math.round(max * t / 4) + '</text>'; }
      var path = '', c2 = 0;
      news.forEach(function (v, i) { var h = ph * v / max, x = left + i * bw; body += '<rect x="' + (x + bw * 0.15).toFixed(1) + '" y="' + (top + ph - h).toFixed(1) + '" width="' + (bw * 0.7).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="#b9aedb"><title>' + V().esc(srcs[i].name + ': ' + v) + '</title></rect>'; c2 += v; path += (i ? 'L' : 'M') + (x + bw / 2).toFixed(1) + ',' + (top + ph - ph * c2 / max).toFixed(1); body += '<text transform="translate(' + (x + bw / 2) + ',' + (top + ph + 12) + ') rotate(-35)" text-anchor="end" font-size="10.5" fill="#1f1b2d">' + V().esc(V().trunc(srcs[i].name, 10.5, 90)) + '</text>'; });
      body += '<path d="' + path + '" fill="none" stroke="#5b3fb5" stroke-width="2.2"/>';
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" class="pjq-chart" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" font-family="Segoe UI, Arial, sans-serif"><rect width="' + W + '" height="' + H + '" fill="#fff"/>' + body + '</svg>';
      var win = Math.max(1, +o.window || 2), tail = news.slice(-win), sat = news.length > win && tail.every(function (v) { return v === 0; });
      var lastNew = -1; news.forEach(function (v, i) { if (v) lastNew = i; });
      return { tables: [{ title: tr(L('Kode per dokumen', 'Codes per document'), lang), cols: ['#', tr(L('Sumber', 'Source'), lang), tr(L('Kode', 'Codes'), lang), tr(L('Kode baru', 'New codes'), lang), tr(L('Kumulatif', 'Cumulative'), lang), tr(L('Kode baru (contoh)', 'New codes (examples)'), lang)], aligns: ['right', 'left', 'right', 'right', 'right', 'left'], rows: rows, wrap: true }],
        charts: [{ title: tr(L('Kurva saturasi', 'Saturation curve'), lang), svg: svg }],
        interp: [lang === 'en' ? cum + ' distinct codes were created across ' + n + ' documents. ' + (lastNew >= 0 ? 'The last new code appeared in document ' + (lastNew + 1) + ' (' + srcs[lastNew].name + '). ' : '') + (sat ? 'The last ' + win + ' documents added no new codes, which suggests code saturation.' : 'New codes still appear in the last ' + win + ' documents, so code saturation has not been reached by this criterion.')
          : 'Sebanyak ' + cum + ' kode berbeda tercipta dari ' + n + ' dokumen. ' + (lastNew >= 0 ? 'Kode baru terakhir muncul pada dokumen ke-' + (lastNew + 1) + ' (' + srcs[lastNew].name + '). ' : '') + (sat ? win + ' dokumen terakhir tidak menambah kode baru, yang mengarah pada saturasi kode.' : 'Kode baru masih muncul dalam ' + win + ' dokumen terakhir, sehingga menurut kriteria ini saturasi kode belum tercapai.'),
          tr(L('Saturasi kode (tidak ada kode baru) berbeda dengan saturasi makna (pemahaman tema sudah lengkap). Laporkan keduanya beserta alasannya (Hennink, Kaiser & Marconi, 2017; Braun & Clarke, 2021).', 'Code saturation (no new codes) differs from meaning saturation (full understanding of themes). Report both with your reasoning (Hennink, Kaiser & Marconi, 2017; Braun & Clarke, 2021).'), lang)] };
    } });

  // ================================================================== reliability
  def({ id: 'kappa', cat: 'reliab', title: L('Perbandingan coding (kappa Cohen)', 'Coding comparison (Cohen\'s kappa)'),
    help: L('Kesepakatan dua peneliti per kode dan sumber, dihitung per karakter seperti NVivo, atau per paragraf.', 'Agreement between two researchers per code and source, per character as in NVivo, or per paragraph.'),
    fields: [{ key: 'a', type: 'coder', label: L('Peneliti A', 'Researcher A'), required: true }, { key: 'b', type: 'coder', label: L('Peneliti B', 'Researcher B'), required: true, second: true },
      F.codes('codes', L('Kode (kosong = semua kode)', 'Codes (empty = all codes)'), false), F.scope,
      { key: 'unit', type: 'select', label: L('Unit', 'Unit'), def: 'char', options: [['char', L('Karakter (seperti NVivo)', 'Characters (as NVivo)')], ['paragraph', L('Paragraf', 'Paragraphs')]] },
      { key: 'detail', type: 'check', label: L('Tampilkan per sumber', 'Show per source'), def: true }],
    run: function (p, o, lang) {
      if (!o.a || !o.b || o.a === o.b) return { empty: true, msg: tr(L('Pilih dua peneliti yang berbeda.', 'Choose two different researchers.'), lang) };
      var ids = codeItems(p, o.codes); if (!ids.length) ids = allCodeIds(p);
      var r = A().compare(p, o.a, o.b, ids, { unit: o.unit, scope: o.scope, deep: false }), na = (C().byId(p.coders, o.a) || {}).name, nb = (C().byId(p.coders, o.b) || {}).name;
      if (!r.rows.length) return { empty: true, msg: tr(L('Belum ada coding yang bisa dibandingkan untuk kedua peneliti ini.', 'No coding to compare for these two researchers yet.'), lang) };
      var lab = function (k) { return tr({ poor: L('buruk', 'poor'), slight: L('sangat rendah', 'slight'), fair: L('rendah', 'fair'), moderate: L('sedang', 'moderate'), substantial: L('substansial', 'substantial'), almost: L('hampir sempurna', 'almost perfect') }[A().kappaLabel(k)], lang); };
      var tables = [{ title: tr(L('Ringkasan per kode', 'Summary per code'), lang), cols: [tr(L('Kode', 'Code'), lang), tr(L('Sumber', 'Sources'), lang), tr(L('Kesepakatan', 'Agreement'), lang), tr(L('Kappa (gabungan)', 'Kappa (pooled)'), lang), tr(L('Kappa rerata', 'Mean kappa'), lang), tr(L('Kappa tertimbang ukuran', 'Size-weighted kappa'), lang), tr(L('Kategori', 'Level'), lang)],
        aligns: ['left', 'right', 'right', 'right', 'right', 'right', 'left'], rows: r.summary.map(function (s) { return [s.codeName, String(s.sources), pct(s.agree, lang), num(s.kappaPooled, lang, 3), num(s.kappaMean, lang, 3), num(s.kappaWeighted, lang, 3), lab(s.kappaPooled)]; }),
        notes: [tr(L('Kappa gabungan menjumlahkan unit semua sumber. Kategori menurut Landis & Koch (1977).', 'Pooled kappa sums units over sources. Levels after Landis & Koch (1977).'), lang)] }];
      if (o.detail !== false) tables.push({ title: tr(L('Per kode dan sumber', 'Per code and source'), lang), cols: [tr(L('Kode', 'Code'), lang), tr(L('Sumber', 'Source'), lang), 'κ', tr(L('Kesepakatan', 'Agreement'), lang), 'A∩B', tr(L('Hanya A', 'A only'), lang), tr(L('Hanya B', 'B only'), lang), tr(L('Unit', 'Units'), lang)],
        aligns: ['left', 'left', 'right', 'right', 'right', 'right', 'right', 'right'], rows: r.rows.map(function (x) { return [x.codeName, x.srcName, num(x.kappa, lang, 3), pct(x.agree, lang), String(x.a), String(x.b), String(x.c), String(x.size)]; }) });
      var all = r.summary.reduce(function (acc, s) { return acc + s.kappaPooled; }, 0) / r.summary.length, weak = r.summary.filter(function (s) { return s.kappaPooled <= 0.6; });
      return { tables: tables, charts: [{ title: 'Kappa', svg: V().bars(r.summary.map(function (s) { return { label: s.codeName, value: Math.max(0, s.kappaPooled), color: s.kappaPooled > 0.8 ? '#2e7d32' : s.kappaPooled > 0.6 ? '#5d8a3a' : s.kappaPooled > 0.4 ? '#e9a23b' : '#d9534f' }; }), { title: tr(L('Kappa per kode', 'Kappa per code'), lang) + ' (' + na + ' vs ' + nb + ')', fmt: function (v) { return num(v, lang, 2); } }) }],
        interp: [lang === 'en' ? 'Across ' + r.summary.length + ' codes the average pooled kappa between ' + na + ' and ' + nb + ' is ' + num(all, lang, 3) + ' (' + lab(all) + ').' + (weak.length ? ' Codes with kappa ≤ 0.60: ' + weak.map(function (s) { return s.codeName; }).slice(0, 8).join(', ') + '. Discuss their definitions and examples, then recode.' : ' All codes show substantial agreement or better.')
          : 'Pada ' + r.summary.length + ' kode, rerata kappa gabungan antara ' + na + ' dan ' + nb + ' adalah ' + num(all, lang, 3) + ' (' + lab(all) + ').' + (weak.length ? ' Kode dengan kappa ≤ 0,60: ' + weak.map(function (s) { return s.codeName; }).slice(0, 8).join(', ') + '. Diskusikan definisi dan contoh kode tersebut, lalu lakukan coding ulang.' : ' Semua kode menunjukkan kesepakatan substansial atau lebih baik.'),
          tr(L('Persentase kesepakatan bisa tinggi hanya karena sebagian besar teks tidak dikode oleh keduanya; kappa mengoreksi kesepakatan karena kebetulan.', 'Percentage agreement can be high just because most text is uncoded by both; kappa corrects for chance agreement.'), lang)] };
    } });

  def({ id: 'alpha', cat: 'reliab', title: L('Alfa Krippendorff', 'Krippendorff\'s alpha'),
    help: L('Keandalan untuk dua peneliti atau lebih (nominal), per kode.', 'Reliability for two or more researchers (nominal), per code.'),
    fields: [{ key: 'coders', type: 'coders', label: L('Peneliti (minimal 2)', 'Researchers (at least 2)'), required: true }, F.codes('codes', L('Kode (kosong = semua kode)', 'Codes (empty = all codes)'), false), F.scope,
      { key: 'unit', type: 'select', label: L('Unit', 'Unit'), def: 'char', options: [['char', L('Karakter', 'Characters')], ['paragraph', L('Paragraf', 'Paragraphs')]] }],
    run: function (p, o, lang) {
      var us = (o.coders || []).filter(function (id) { return C().byId(p.coders, id); }); if (us.length < 2) return { empty: true, msg: tr(L('Pilih minimal dua peneliti.', 'Choose at least two researchers.'), lang) };
      var ids = codeItems(p, o.codes); if (!ids.length) ids = allCodeIds(p);
      var rows = A().alphaTable(p, ids, us, { unit: o.unit, scope: o.scope, deep: false }).filter(function (r) { return r.units; });
      if (!rows.length) return { empty: true };
      var ok = rows.filter(function (r) { return r.alpha >= 0.8; }).length, tent = rows.filter(function (r) { return r.alpha >= 0.667 && r.alpha < 0.8; }).length;
      return { tables: [{ title: tr(L('Alfa Krippendorff per kode', 'Krippendorff\'s alpha per code'), lang), cols: [tr(L('Kode', 'Code'), lang), 'α', tr(L('Unit', 'Units'), lang), tr(L('Penilaian', 'Judgement'), lang)], aligns: ['left', 'right', 'right', 'left'],
        rows: rows.map(function (r) { return [r.codeName, num(r.alpha, lang, 3), String(r.units), isNaN(r.alpha) ? '—' : r.alpha >= 0.8 ? tr(L('dapat diandalkan', 'reliable'), lang) : r.alpha >= 0.667 ? tr(L('kesimpulan sementara', 'tentative'), lang) : tr(L('kurang', 'insufficient'), lang)]; }),
        notes: [tr(L('Peneliti: ', 'Researchers: '), lang) + us.map(function (id) { return C().byId(p.coders, id).name; }).join(', ') + '. ' + tr(L('Unit karakter digabung menjadi rentang berbobot (hasil identik dengan perhitungan per karakter).', 'Character units are merged into weighted runs (identical to a per-character computation).'), lang)] }],
        charts: [], interp: [lang === 'en' ? ok + ' of ' + rows.length + ' codes reach α ≥ 0.800 (reliable) and ' + tent + ' reach 0.667–0.800 (tentative conclusions only; Krippendorff, 2004).' : ok + ' dari ' + rows.length + ' kode mencapai α ≥ 0,800 (dapat diandalkan) dan ' + tent + ' berada di 0,667–0,800 (hanya untuk kesimpulan sementara; Krippendorff, 2004).'] };
    } });

  // ================================================================== visualisations
  def({ id: 'cluster', cat: 'viz', title: L('Analisis klaster', 'Cluster analysis'),
    help: L('Mengelompokkan kode atau sumber yang mirip (dendrogram).', 'Groups similar codes or sources (dendrogram).'),
    fields: [{ key: 'items', type: 'select', label: L('Kelompokkan', 'Cluster'), def: 'codes', options: [['codes', L('Kode', 'Codes')], ['sources', L('Sumber', 'Sources')]] },
      { key: 'codes', type: 'codes', label: L('Kode (kosong = semua)', 'Codes (empty = all)'), showIf: { items: 'codes' } },
      { key: 'similarity', type: 'select', label: L('Kemiripan', 'Similarity'), def: 'words', options: [['words', L('Kemiripan kata (Pearson)', 'Word similarity (Pearson)')], ['coding', L('Kemiripan coding (Jaccard)', 'Coding similarity (Jaccard)')], ['codingS', L('Kemiripan coding (Sørensen)', 'Coding similarity (Sørensen)')], ['attributes', L('Kemiripan nilai atribut', 'Attribute value similarity')]] },
      { key: 'method', type: 'select', label: L('Metode', 'Linkage'), def: 'complete', options: [['complete', L('Complete linkage (seperti NVivo)', 'Complete linkage (as NVivo)')], ['average', 'Average linkage (UPGMA)'], ['single', 'Single linkage']] },
      { key: 'k', type: 'number', label: L('Jumlah klaster untuk diwarnai', 'Number of clusters to colour'), def: 3, min: 1, max: 12 }],
    run: function (p, o, lang) {
      var items = o.items === 'sources' ? p.sources.map(function (s) { return { type: 'source', id: s.id }; }) : (codeItems(p, o.codes).length ? codeItems(p, o.codes) : allCodeIds(p).filter(function (id) { return C().codingsOf(p, id, { deep: false }).length; })).map(function (id) { return { type: 'code', id: id }; });
      if (items.length < 3) return { empty: true, msg: tr(L('Butuh minimal 3 item.', 'Needs at least 3 items.'), lang) };
      var sim = o.similarity === 'codingS' ? 'coding' : o.similarity || 'words', r = A().cluster(p, items, { similarity: sim, metric: o.similarity === 'codingS' ? 'sorensen' : undefined, method: o.method, deep: false });
      var n = items.length, k = Math.max(1, Math.min(n, +o.k || 3)), colors = {}, groups = [];
      // cut the tree into k clusters: apply the first n-k merges (union-find); colour each applied merge by its cluster
      var parent = []; for (var i = 0; i < n + r.linkage.length; i++) parent[i] = i;
      function find(x) { while (parent[x] !== x) x = parent[x] = parent[parent[x]]; return x; }
      var applied = Math.max(0, n - k);
      r.linkage.forEach(function (z, j) { if (j < applied) { parent[find(z[0])] = n + j; parent[find(z[1])] = n + j; } });
      var roots = {}, groups = [];
      for (var q = 0; q < n; q++) { var rt = find(q); if (roots[rt] === undefined) { roots[rt] = groups.length; groups.push([]); } groups[roots[rt]].push(q); }
      var linkColor = {}; r.linkage.forEach(function (z, j) { if (j < applied) linkColor[j] = V().PAL[roots[find(n + j)] % V().PAL.length]; });
      var pairs = []; for (var a = 0; a < n; a++) for (var b = a + 1; b < n; b++) pairs.push([a, b, r.sim[a][b]]);
      pairs.sort(function (x, y) { return y[2] - x[2]; });
      var metricName = r.metric === 'pearson' ? 'Pearson r' : r.metric === 'sorensen' ? 'Sørensen' : 'Jaccard';
      return { tables: [{ title: tr(L('Pasangan paling mirip', 'Most similar pairs'), lang), cols: [tr(L('Item A', 'Item A'), lang), tr(L('Item B', 'Item B'), lang), metricName], aligns: ['left', 'left', 'right'], rows: pairs.slice(0, 15).map(function (x) { return [r.labels[x[0]], r.labels[x[1]], num(x[2], lang, 3)]; }) },
        { title: tr(L('Anggota klaster', 'Cluster members'), lang), cols: [tr(L('Klaster', 'Cluster'), lang), tr(L('Anggota', 'Members'), lang)], aligns: ['left', 'left'], wrap: true, rows: groups.map(function (g, i) { return [String(i + 1), g.map(function (x) { return r.labels[x]; }).join('; ')]; }) }],
        charts: [{ title: tr(L('Dendrogram', 'Dendrogram'), lang), svg: V().dendrogram(r.labels, r.linkage, { colors: linkColor, title: metricName + ', ' + (o.method || 'complete') + ' linkage' }) }],
        interp: [lang === 'en' ? 'The most similar pair is ' + r.labels[pairs[0][0]] + ' and ' + r.labels[pairs[0][1]] + ' (' + metricName + ' = ' + num(pairs[0][2], lang, 3) + '). Cutting the tree into ' + k + ' clusters gives the groups listed above; consider whether each group forms a meaningful theme.'
          : 'Pasangan paling mirip adalah ' + r.labels[pairs[0][0]] + ' dan ' + r.labels[pairs[0][1]] + ' (' + metricName + ' = ' + num(pairs[0][2], lang, 3) + '). Memotong pohon menjadi ' + k + ' klaster menghasilkan kelompok di atas; pertimbangkan apakah setiap kelompok membentuk tema yang bermakna.'] };
    } });

  def({ id: 'comparison', cat: 'viz', title: L('Diagram perbandingan', 'Comparison diagram'),
    help: L('Kode yang dimiliki bersama dan yang khas pada dua kasus atau dua sumber.', 'Codes shared by and unique to two cases or two sources.'),
    fields: [{ key: 'type', type: 'select', label: L('Bandingkan', 'Compare'), def: 'case', options: [['case', L('Dua kasus', 'Two cases')], ['source', L('Dua sumber', 'Two sources')]] },
      { key: 'caseA', type: 'case', label: L('Kasus A', 'Case A'), showIf: { type: 'case' } }, { key: 'caseB', type: 'case', label: L('Kasus B', 'Case B'), showIf: { type: 'case' }, second: true },
      { key: 'srcA', type: 'source', label: L('Sumber A', 'Source A'), showIf: { type: 'source' } }, { key: 'srcB', type: 'source', label: L('Sumber B', 'Source B'), showIf: { type: 'source' }, second: true }],
    run: function (p, o, lang) {
      var ra, rb, la, lb;
      if (o.type === 'source') { if (!o.srcA || !o.srcB) return { empty: true }; ra = C().wholeSources(p, [o.srcA]); rb = C().wholeSources(p, [o.srcB]); la = C().itemName(p, { type: 'source', id: o.srcA }); lb = C().itemName(p, { type: 'source', id: o.srcB }); }
      else { if (!o.caseA || !o.caseB) return { empty: true }; ra = C().caseRanges(p, o.caseA); rb = C().caseRanges(p, o.caseB); la = C().itemName(p, { type: 'case', id: o.caseA }); lb = C().itemName(p, { type: 'case', id: o.caseB }); }
      var sh = [], oa = [], ob = [];
      p.codes.forEach(function (c) { var cr = C().rangesOf(p, c.id, { deep: false }), inA = C().refCount(C().R.and(cr, ra)) > 0, inB = C().refCount(C().R.and(cr, rb)) > 0; if (inA && inB) sh.push(c.name); else if (inA) oa.push(c.name); else if (inB) ob.push(c.name); });
      return { tables: [{ title: tr(L('Kode', 'Codes'), lang), cols: [tr(L('Hanya ', 'Only '), lang) + la, tr(L('Keduanya', 'Both'), lang), tr(L('Hanya ', 'Only '), lang) + lb], aligns: ['left', 'left', 'left'], wrap: true, rows: [[oa.join('; '), sh.join('; '), ob.join('; ')]] }],
        charts: [{ title: tr(L('Diagram perbandingan', 'Comparison diagram'), lang), svg: V().comparison({ label: la }, { label: lb }, sh.slice(0, 18), oa.slice(0, 18), ob.slice(0, 18)) }],
        interp: [lang === 'en' ? la + ' and ' + lb + ' share ' + sh.length + ' codes; ' + oa.length + ' codes appear only for ' + la + ' and ' + ob.length + ' only for ' + lb + '.' : la + ' dan ' + lb + ' memiliki ' + sh.length + ' kode yang sama; ' + oa.length + ' kode hanya ada pada ' + la + ' dan ' + ob.length + ' hanya pada ' + lb + '.'] };
    } });

  def({ id: 'projectmap', cat: 'viz', title: L('Peta proyek (jaringan)', 'Project map (network)'),
    help: L('Jaringan kode dan kasus, dihubungkan oleh coding dan relasi yang Anda buat.', 'A network of codes and cases, linked by coding and the relationships you created.'),
    fields: [F.codes('codes', L('Kode (kosong = kode induk)', 'Codes (empty = top-level codes)'), false), { key: 'withCases', type: 'check', label: L('Tampilkan kasus', 'Show cases'), def: true }, { key: 'withRel', type: 'check', label: L('Tampilkan relasi', 'Show relationships'), def: true }],
    run: function (p, o, lang) {
      var ids = codeItems(p, o.codes); if (!ids.length) ids = topCodes(p);
      if (!ids.length) return { empty: true };
      var nodes = ids.map(function (id) { var c = C().byId(p.codes, id); return { id: id, label: c.name, color: c.color, size: C().codeStats(p, id).refs + 1 }; }), edges = [];
      if (o.withCases !== false) p.cases.slice(0, 40).forEach(function (k) {
        var cr = C().caseRanges(p, k.id), any = false;
        ids.forEach(function (id) { var n = C().refCount(C().R.and(cr, C().rangesOf(p, id, { deep: true }))); if (n) { edges.push({ a: k.id, b: id, w: n }); any = true; } });
        if (any) nodes.push({ id: k.id, label: k.name, color: '#9e9e9e', size: 1 });
      });
      if (o.withRel !== false) p.relations.forEach(function (r) { if (ids.indexOf(r.from.id) >= 0 && ids.indexOf(r.to.id) >= 0) edges.push({ a: r.from.id, b: r.to.id, w: 3, label: r.label, dir: r.dir === '->' }); });
      return { tables: [], charts: [{ title: tr(L('Peta proyek', 'Project map'), lang), svg: V().network(nodes, edges, { height: 520 }) }],
        interp: [lang === 'en' ? nodes.length + ' items and ' + edges.length + ' links. Grey nodes are cases; line width shows the number of references.' : nodes.length + ' item dan ' + edges.length + ' hubungan. Simpul abu-abu adalah kasus; tebal garis menunjukkan jumlah referensi.'] };
    } });

  def({ id: 'sentiment', cat: 'viz', title: L('Analisis sentimen', 'Sentiment analysis'),
    help: L('Sentimen kalimat atau paragraf per sumber atau per kasus, dengan kamus bahasa Indonesia dan Inggris.', 'Sentence or paragraph sentiment per source or case, with Indonesian and English word lists.'),
    fields: [F.scope, { key: 'unit', type: 'select', label: L('Unit', 'Unit'), def: 'sentence', options: [['sentence', L('Kalimat', 'Sentence')], ['paragraph', L('Paragraf', 'Paragraph')]] },
      { key: 'by', type: 'select', label: L('Ringkas per', 'Summarise by'), def: 'source', options: [['source', L('Sumber', 'Source')], ['case', L('Kasus', 'Case')]] },
      { key: 'within', type: 'code', label: L('Hanya teks yang dikode di (opsional)', 'Only text coded at (optional)'), optional: true }],
    run: function (p, o, lang) {
      var srcs = A().scopeSources(p, o.scope).filter(function (s) { return s.text.length; }); if (!srcs.length) return { empty: true };
      var within = o.within ? C().rangesOf(p, o.within, { deep: true }) : null, units = [];
      srcs.forEach(function (s) { T().sentiment(s, o.unit, p.settings.sentimentLexicon).forEach(function (u) { if (within && !(within[s.id] || []).some(function (r) { return C().overlaps(r, [u.s, u.e]); })) return; u.src = s.id; units.push(u); }); });
      var groups = [];
      if (o.by === 'case') p.cases.forEach(function (k) { var cr = C().caseRanges(p, k.id); var us = units.filter(function (u) { return (cr[u.src] || []).some(function (r) { return C().overlaps(r, [u.s, u.e]); }); }); if (us.length) groups.push({ label: k.name, us: us }); });
      else srcs.forEach(function (s) { groups.push({ label: s.name, us: units.filter(function (u) { return u.src === s.id; }) }); });
      var rows = groups.map(function (g) { var v = [-2, -1, 1, 2].map(function (c) { return g.us.filter(function (u) { return u.cls === c; }).length; }); return { label: g.label, values: v, neutral: g.us.filter(function (u) { return !u.cls; }).length }; });
      var tot = [0, 0, 0, 0]; rows.forEach(function (r) { r.values.forEach(function (v, i) { tot[i] += v; }); });
      var cats = [tr(L('Sangat negatif', 'Very negative'), lang), tr(L('Agak negatif', 'Moderately negative'), lang), tr(L('Agak positif', 'Moderately positive'), lang), tr(L('Sangat positif', 'Very positive'), lang)];
      var neg = units.filter(function (u) { return u.cls < 0; }).sort(function (a, b) { return a.score - b.score; }).slice(0, 5), pos = units.filter(function (u) { return u.cls > 0; }).sort(function (a, b) { return b.score - a.score; }).slice(0, 5);
      var ex = {}; neg.concat(pos).forEach(function (u) { (ex[u.src] = ex[u.src] || []).push([u.s, u.e]); });
      var negN = tot[0] + tot[1], posN = tot[2] + tot[3];
      return { tables: [{ title: tr(L('Sebaran sentimen', 'Sentiment distribution'), lang), cols: [o.by === 'case' ? tr(L('Kasus', 'Case'), lang) : tr(L('Sumber', 'Source'), lang)].concat(cats).concat([tr(L('Netral', 'Neutral'), lang)]), aligns: ['left', 'right', 'right', 'right', 'right', 'right'],
        rows: rows.map(function (r) { return [r.label].concat(r.values.map(String)).concat([String(r.neutral)]); }) }],
        charts: [{ title: tr(L('Sentimen', 'Sentiment'), lang), svg: V().sentimentBars(rows, { cats: cats }) }], extracts: ex,
        interp: [lang === 'en' ? 'Of ' + units.length + ' ' + (o.unit === 'paragraph' ? 'paragraphs' : 'sentences') + ', ' + posN + ' were scored positive and ' + negN + ' negative. The extracts below are the strongest examples on each side.' : 'Dari ' + units.length + ' ' + (o.unit === 'paragraph' ? 'paragraf' : 'kalimat') + ', ' + posN + ' dinilai positif dan ' + negN + ' negatif. Kutipan di bawah adalah contoh terkuat dari masing-masing sisi.',
          tr(L('Penilaian berbasis kamus tidak memahami sarkasme dan istilah klinis netral (mis. "tekanan darah tinggi"). Gunakan sebagai penunjuk, tinjau kutipannya, dan sesuaikan kamus di Pengaturan proyek bila perlu.', 'Lexicon scoring cannot read sarcasm or neutral clinical terms (e.g. "high blood pressure"). Use it as a pointer, review the extracts and adjust the word list in project settings when needed.'), lang)] };
    } });

  P.queries = { defs: defs, cats: cats, byId: function (id) { return defs.filter(function (d) { return d.id === id; })[0] || null; }, tr: tr, num: num, pct: pct, L: L };
})(PJQ);
if (typeof module !== 'undefined' && module.exports) module.exports = PJQ;
