#!/usr/bin/env node
// Builds src/Samples.js (sample data + project builders) and the files in contoh-data/ from web/sample-texts.js.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

function build() {
  const data = require('./sample-texts.js');
  const builder = function (P) {
    'use strict';
    var D = P.samples.data;
    function sentenceAround(text, i, j) {
      var s = i, e = j;
      while (s > 0 && !/[.!?\n]/.test(text[s - 1])) s--;
      while (s < i && /\s/.test(text[s])) s++;
      // skip a speaker label at the start of the line
      var line = text.lastIndexOf('\n', s - 1) + 1, lab = text.slice(line, s).match(/^[^:\n]{1,30}:\s*$/);
      if (s === line) { var lab2 = text.slice(line, i).match(/^[^:\n]{1,30}:\s*/); if (lab2) s = line + lab2[0].length; }
      while (e < text.length && !/[.!?\n]/.test(text[e])) e++;
      if (e < text.length && text[e] !== '\n') e++;
      return [s, e];
    }
    function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
    function addTranscripts(p, coded) {
      var C = P.core;
      var cls = C.addClassification(p, 'Partisipan', [{ name: 'Umur', type: 'number' }, { name: 'Jenis kelamin' }, { name: 'Pendidikan' }, { name: 'Lama hipertensi (tahun)', type: 'number' }, { name: 'Wilayah' }, { name: 'Kepatuhan' }]);
      var srcs = [];
      D.interviews.forEach(function (it) {
        var s = C.addSource(p, { name: 'Wawancara ' + it.id, kind: 'text', text: it.text, folder: 'Wawancara mendalam', meta: { sample: 1 } });
        var attrs = {}; cls.attrs.forEach(function (a) { attrs[a.id] = String(it.attrs[a.name]); });
        var k = C.addCase(p, it.id, cls.id, attrs); C.assignCase(p, s.id, k.id); srcs.push(s);
      });
      var f = C.addSource(p, { name: D.fgd.name, kind: 'text', text: D.fgd.text, folder: 'FGD', meta: { sample: 1 } });
      srcs.push(f);
      // the FGD speakers become cases of a second classification
      var kcls = C.addClassification(p, 'Kader', [{ name: 'Peran' }]);
      P.analysis.speakers(f) && Object.keys(P.analysis.speakers(f)).forEach(function (name) {
        if (name === 'Moderator') return;
        var k = C.addCase(p, name, kcls.id, {}); k.attrs[kcls.attrs[0].id] = 'Kader posyandu';
        P.analysis.speakers(f)[name].forEach(function (r) { C.code(p, { kind: 'case', code: k.id, src: f.id, s: r[0], e: r[1], coder: '' }); });
      });
      return srcs;
    }
    function codebook(p, withCoding, coder2) {
      var C = P.core, made = 0, all = p.sources.filter(function (s) { return s.kind === 'text'; });
      D.codebook.forEach(function (top) {
        var t = C.addCode(p, top.name, '', { desc: top.desc });
        top.children.forEach(function (ch) {
          var c = C.addCode(p, ch.name, t.id, { desc: ch.desc });
          if (!withCoding) return;
          (ch.phrases || []).forEach(function (ph) {
            all.forEach(function (s) {
              var i = s.text.indexOf(ph); if (i < 0) return;
              var r = sentenceAround(s.text, i, i + ph.length);
              C.code(p, { code: c.id, src: s.id, s: r[0], e: r[1], coder: p.coders[0].id }); made++;
              if (coder2) {
                var h = hash(ch.name + ph);
                if (h % 9 === 0) return;                                        // researcher B missed this one
                var s2 = r[0], e2 = r[1];
                if (h % 4 === 1) { e2 = s.text.indexOf('\n', r[1]); if (e2 < 0) e2 = s.text.length; } // B coded to the end of the turn
                if (h % 5 === 2) s2 = i;                                        // B coded only from the key phrase
                C.code(p, { code: c.id, src: s.id, s: s2, e: e2, coder: coder2 });
              }
            });
          });
        });
      });
      return made;
    }
    var builders = {
      hipertensi: function () {
        var C = P.core, p = C.newProject('Contoh: Pengalaman pasien hipertensi', { sample: true, coder: 'Peneliti A' });
        p.description = 'Proyek contoh (data sintetis): 6 wawancara mendalam pasien hipertensi dan 1 FGD kader posyandu lansia di Bali, sudah dikode oleh dua peneliti.';
        addTranscripts(p);
        var b = C.addCoder(p, 'Peneliti B');
        codebook(p, true, b.id);
        D.memos.forEach(function (m) { C.addMemo(p, m.name, m.text); });
        var find = function (n) { return p.codes.filter(function (c) { return c.name === n; })[0]; };
        C.addRelation(p, { type: 'code', id: find('Merasa sembuh bila tanpa gejala').id }, { type: 'code', id: find('Hambatan akses').id }, 'diperkuat oleh', '->');
        C.addRelation(p, { type: 'code', id: find('Dukungan').id }, { type: 'code', id: find('Strategi kepatuhan').id }, 'mendorong', '->');
        C.addRelation(p, { type: 'code', id: find('Takut komplikasi').id }, { type: 'code', id: find('Strategi kepatuhan').id }, 'memotivasi', '->');
        C.addSet(p, 'Wawancara desa', p.sources.filter(function (s) { return C.casesOfSource(p, s.id).some(function (k) { return k.attrs[p.classifications[0].attrs[4].id] === 'Desa'; }); }).map(function (s) { return { type: 'source', id: s.id }; }));
        var tops = p.codes.filter(function (c) { return !c.parent; }).slice(0, 4).map(function (c) { return c.id; });
        p.frameworks.push({ id: C.uid('fw'), name: 'Matriks framework: tema utama', rows: p.cases.filter(function (k) { return /^P0/.test(k.name); }).map(function (k) { return k.id; }), cols: tops, cells: {} });
        var nodes = [{ id: 'n0', x: 380, y: 220, label: 'Kepatuhan minum obat', color: '#5b3fb5' }], edges = [];
        ['Persepsi tentang penyakit', 'Hambatan akses', 'Dukungan', 'Faktor budaya dan gaya hidup', 'Strategi kepatuhan'].forEach(function (n, i) {
          var a = Math.PI * 2 * i / 5 - Math.PI / 2, c = find(n);
          nodes.push({ id: 'n' + (i + 1), x: Math.round(380 + 230 * Math.cos(a)), y: Math.round(220 + 160 * Math.sin(a)), label: n, ref: { type: 'code', id: c.id }, color: c.color });
          edges.push({ from: 'n0', to: 'n' + (i + 1), label: '' });
        });
        p.maps.push({ id: C.uid('map'), name: 'Peta pikiran: kepatuhan', kind: 'mind', nodes: nodes, edges: edges });
        p.navigator.method = 'thematic';
        p.settings.synonyms = [['obat', 'pil', 'tablet', 'amlodipin'], ['puskesmas', 'pustu', 'posyandu'], ['tensi', 'tekanan', 'tensimeter']];
        p.audit = []; C.log(p, 'sample', 'hipertensi');
        return p;
      },
      latihan: function () {
        var C = P.core, p = C.newProject('Latihan: transkrip belum dikode', { sample: true });
        p.description = 'Transkrip contoh tanpa coding untuk berlatih. Codebook awal tersedia tanpa coding.';
        addTranscripts(p); codebook(p, false);
        p.audit = []; C.log(p, 'sample', 'latihan');
        return p;
      },
      survei: function () {
        var C = P.core, p = C.newProject('Contoh: Survei kepuasan puskesmas', { sample: true });
        p.description = 'Jawaban terbuka survei kepuasan (data sintetis, 20 responden). Coba analisis sentimen, tema otomatis, dan tabulasi silang menurut wilayah.';
        var tbl = { cols: D.survey.cols, rows: D.survey.rows.map(function (r) { return r.map(String); }) };
        P.importer.buildSurvey(p, tbl, { idCol: 0, attrCols: [1, 2, 3, 4], openCols: [5, 6], types: { 1: 'number', 4: 'number' }, name: 'Survei', className: 'Responden' });
        p.audit = []; C.log(p, 'sample', 'survei');
        return p;
      }
    };
    P.samples.build = function (key) { return builders[key] ? builders[key]() : null; };
    P.samples.list = [
      { key: 'hipertensi', title: { id: 'Pengalaman pasien hipertensi (sudah dikode)', en: 'Hypertension patient experiences (coded)' }, desc: { id: '6 wawancara + 1 FGD, 2 peneliti, codebook, memo, matriks framework, peta pikiran', en: '6 interviews + 1 focus group, 2 coders, codebook, memos, framework matrix, mind map' } },
      { key: 'latihan', title: { id: 'Latihan coding (belum dikode)', en: 'Coding practice (uncoded)' }, desc: { id: 'Transkrip yang sama tanpa coding, dengan codebook awal', en: 'The same transcripts without coding, with a starting codebook' } },
      { key: 'survei', title: { id: 'Survei kepuasan puskesmas', en: 'Health centre satisfaction survey' }, desc: { id: '20 responden, 2 pertanyaan terbuka, atribut umur/jenis kelamin/wilayah', en: '20 respondents, 2 open questions, age/sex/area attributes' } },
      { key: 'audio', title: { id: 'Wawancara audio (bahasa Inggris, suara sintetis)', en: 'Audio interview (English, synthetic voice)' }, desc: { id: 'Coba pemutar media, transkrip bertanda waktu, dan coding pada garis waktu', en: 'Try the media player, time-stamped transcript and timeline coding' } }
    ];
  };
  const js = '/*\n * Primajana Q: sample data (synthetic, written for the app) and sample project builders.\n * Generated by web/build-samples.js from web/sample-texts.js — edit those files, then run: npm run build\n */\n' +
    'var PJQ = globalThis.PJQ = globalThis.PJQ || {};\n(function (P) {\n  P.samples = { data: ' + JSON.stringify(data) + ' };\n})(PJQ);\n(' + builder.toString() + ')(PJQ);\n' +
    "if (typeof module !== 'undefined' && module.exports) module.exports = PJQ;\n";
  fs.writeFileSync(path.join(ROOT, 'src', 'Samples.js'), js);

  // contoh-data/: plain files to practise importing
  const out = path.join(ROOT, 'contoh-data');
  fs.mkdirSync(out, { recursive: true });
  data.interviews.forEach(it => fs.writeFileSync(path.join(out, 'wawancara_' + it.id + '.txt'), it.text + '\n'));
  fs.writeFileSync(path.join(out, 'fgd_kader_posyandu.txt'), data.fgd.text + '\n');
  const csvCell = v => { v = String(v); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  fs.writeFileSync(path.join(out, 'survei_kepuasan_puskesmas.csv'), [data.survey.cols].concat(data.survey.rows).map(r => r.map(csvCell).join(',')).join('\n') + '\n');
  const keys = ['Umur', 'Jenis kelamin', 'Pendidikan', 'Lama hipertensi (tahun)', 'Wilayah', 'Kepatuhan'];
  fs.writeFileSync(path.join(out, 'atribut_partisipan.csv'), ['Kasus,' + keys.map(csvCell).join(',')].concat(data.interviews.map(it => [it.id].concat(keys.map(k => it.attrs[k])).map(csvCell).join(','))).join('\n') + '\n');
  const cb = ['Kode,Kode induk,Deskripsi'];
  data.codebook.forEach(t => { cb.push([t.name, '', t.desc || ''].map(csvCell).join(',')); t.children.forEach(c => cb.push([c.name, t.name, c.desc || ''].map(csvCell).join(','))); });
  fs.writeFileSync(path.join(out, 'codebook_awal.csv'), cb.join('\n') + '\n');
  return js;
}
module.exports = { build };
if (require.main === module) { build(); console.log('Wrote src/Samples.js and contoh-data/'); }
