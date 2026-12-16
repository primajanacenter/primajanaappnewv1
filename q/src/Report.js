/*
 * Primajana Q: project report (Word, PDF via print, HTML).
 *   PJQ.report.blocks(project, opts, lang) -> report { title, subtitle, blocks } (see Docx.js for block types; images carry svg)
 *   PJQ.report.html(report) -> standalone HTML string
 * Sections: summary, methods paragraph, codebook, themes with quotes, query results, framework matrices, memos,
 * COREQ/SRQR checklists, audit trail.
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  function L(id, en, lang) { return lang === 'en' ? en : id; }
  function dateStr(t, lang) { return new Date(t || Date.now()).toLocaleDateString(lang === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); }
  // attribution label for a quote: case name and up to two attributes
  function attribution(p, src, s, attrIds) {
    var C = P.core, ks = C.casesOfSource(p, src.id).filter(function (k) { var r = C.caseRanges(p, k.id)[src.id] || []; return r.some(function (x) { return s >= x[0] && s < x[1]; }); });
    if (!ks.length) return src.name;
    var k = ks[ks.length - 1], at = (attrIds || []).map(function (a) { return k.attrs[a]; }).filter(function (v) { return v !== undefined && v !== ''; });
    return k.name + (at.length ? ', ' + at.join(', ') : '');
  }
  function pickQuotes(p, codeId, n) {
    var C = P.core, cs = C.codingsOf(p, codeId, { deep: true }).filter(function (c) { return c.s !== undefined; }), bySrc = {}, out = [];
    cs.forEach(function (c) { var s = C.byId(p.sources, c.src); if (!s) return; var t = s.text.slice(c.s, c.e).replace(/^[^:\n]{1,30}:\s*/, '').replace(/\s+/g, ' ').trim(); if (t.length < 25) return; (bySrc[c.src] = bySrc[c.src] || []).push({ c: c, s: s, t: t, score: -Math.abs(t.length - 180) }); });
    var keys = Object.keys(bySrc); keys.forEach(function (k) { bySrc[k].sort(function (a, b) { return b.score - a.score; }); });
    for (var round = 0; out.length < n && round < 5; round++) keys.forEach(function (k) { if (out.length < n && bySrc[k][round]) out.push(bySrc[k][round]); });
    return out;
  }
  function blocks(p, opts, lang) {
    opts = opts || {}; var C = P.core, b = [], sec = opts.sections || {}, st = C.stats(p), ver = (P.about && P.about.version) || '';
    var on = function (k) { return sec[k] !== false; };
    var title = opts.title || p.name, subtitle = L('Laporan analisis kualitatif · ', 'Qualitative analysis report · ', lang) + dateStr(Date.now(), lang) + ' · Primajana Q ' + ver;
    if (on('summary')) {
      b.push({ type: 'heading', text: L('Ringkasan proyek', 'Project summary', lang), level: 1 });
      if (p.description) b.push({ type: 'para', text: p.description });
      var kinds = {}; p.sources.forEach(function (s) { kinds[s.kind] = (kinds[s.kind] || 0) + 1; });
      var kname = { text: L('dokumen', 'documents', lang), pdf: 'PDF', image: L('gambar', 'pictures', lang), media: L('audio/video', 'audio/video', lang), survey: L('jawaban survei', 'survey answers', lang), ref: L('referensi', 'references', lang) };
      b.push({ type: 'table', caption: L('Tabel 1. Isi proyek', 'Table 1. Project contents', lang), cols: [L('Unsur', 'Item', lang), L('Jumlah', 'Count', lang)], aligns: ['left', 'right'], rows: [
        [L('Sumber', 'Sources', lang) + ' (' + Object.keys(kinds).map(function (k) { return kinds[k] + ' ' + (kname[k] || k); }).join(', ') + ')', String(st.sources)],
        [L('Kata dalam sumber teks', 'Words in text sources', lang), String(st.words)], [L('Kasus', 'Cases', lang), String(st.cases)], [L('Kode', 'Codes', lang), String(st.codes)],
        [L('Referensi coding', 'Coding references', lang), String(st.codings)], [L('Memo', 'Memos', lang), String(st.memos)], [L('Peneliti (coder)', 'Researchers (coders)', lang), String(p.coders.length)]].concat(st.media ? [[L('Durasi audio/video', 'Audio/video duration', lang), C.fmtTime(st.media)]] : []) });
    }
    if (on('methods')) {
      var m = P.guide && p.navigator && p.navigator.method ? P.guide.method(p.navigator.method) : null;
      var coders = p.coders.filter(function (u) { return p.codings.some(function (c) { return c.coder === u.id && c.kind === 'code'; }); }).length;
      b.push({ type: 'heading', text: L('Pengelolaan dan analisis data', 'Data management and analysis', lang), level: 1 });
      b.push({ type: 'para', text: lang === 'en'
        ? 'Data were managed and analysed with Primajana Q version ' + ver + ' (Harjana, ' + ((P.about && P.about.year) || 2026) + ').' + (m ? ' The analysis followed ' + m.name.en + '.' : '') + ' The project contains ' + st.sources + ' sources and ' + st.cases + ' cases. ' + st.codings + ' coding references were made with ' + st.codes + ' codes by ' + coders + ' researcher(s).' + (opts.reliability ? ' ' + opts.reliability : '')
        : 'Data dikelola dan dianalisis menggunakan Primajana Q versi ' + ver + ' (Harjana, ' + ((P.about && P.about.year) || 2026) + ').' + (m ? ' Analisis mengikuti ' + m.name.id + '.' : '') + ' Proyek memuat ' + st.sources + ' sumber dan ' + st.cases + ' kasus. Sebanyak ' + st.codings + ' referensi coding dibuat dengan ' + st.codes + ' kode oleh ' + coders + ' peneliti.' + (opts.reliability ? ' ' + opts.reliability : '') });
      if (m) b.push({ type: 'para', text: L('Rujukan metode: ', 'Method reference: ', lang) + m.ref, style: 'Note' });
    }
    if (on('codebook') && p.codes.length) {
      b.push({ type: 'heading', text: 'Codebook', level: 1 });
      var rows = [];
      (function walk(parent, depth) { C.children(p.codes, parent).forEach(function (c) { var s = C.codeStats(p, c.id); rows.push([new Array(depth + 1).join('    ') + c.name, c.desc || '', String(s.sources), String(s.refs)]); walk(c.id, depth + 1); }); })('', 0);
      b.push({ type: 'table', caption: L('Tabel 2. Codebook', 'Table 2. Codebook', lang), cols: [L('Kode', 'Code', lang), L('Deskripsi', 'Description', lang), L('Sumber', 'Sources', lang), L('Referensi', 'References', lang)], aligns: ['left', 'left', 'right', 'right'], rows: rows });
    }
    if (on('themes') && p.codes.length) {
      var nq = opts.quotes || 3, attrIds = opts.attrIds || [];
      b.push({ type: 'heading', text: L('Tema, subtema, dan kutipan', 'Themes, subthemes and quotes', lang), level: 1 });
      var tRows = [];
      C.children(p.codes, '').forEach(function (t) {
        if (t.auto === 'survey' || t.auto === 'sentiment') return;
        b.push({ type: 'heading', text: t.name, level: 2 });
        if (t.desc) b.push({ type: 'para', text: t.desc });
        var kids = C.children(p.codes, t.id), list = kids.length ? kids : [t];
        list.forEach(function (sc) {
          var qs = pickQuotes(p, sc.id, nq); if (!qs.length) return;
          if (kids.length) b.push({ type: 'heading', text: sc.name, level: 3 });
          if (kids.length && sc.desc) b.push({ type: 'para', text: sc.desc });
          qs.forEach(function (q) { b.push({ type: 'quote', text: '“' + q.t + '” (' + attribution(p, q.s, q.c.s, attrIds) + ')' }); });
          tRows.push([t.name, kids.length ? sc.name : '—', '“' + qs[0].t + '” (' + attribution(p, qs[0].s, qs[0].c.s, attrIds) + ')']);
        });
      });
      if (tRows.length) b.push({ type: 'table', caption: L('Tabel 3. Ringkasan tema, subtema, dan kutipan pilihan', 'Table 3. Themes, subthemes and selected quotes', lang), cols: [L('Tema', 'Theme', lang), L('Subtema', 'Subtheme', lang), L('Kutipan pilihan', 'Selected quote', lang)], aligns: ['left', 'left', 'left'], rows: tRows });
    }
    if (on('results') && opts.results && opts.results.length) {
      b.push({ type: 'heading', text: L('Hasil kueri dan visualisasi', 'Query results and visualisations', lang), level: 1 });
      opts.results.forEach(function (r) { b = b.concat(r); });
    }
    if (on('framework') && p.frameworks.length) {
      b.push({ type: 'heading', text: L('Matriks framework', 'Framework matrices', lang), level: 1 });
      p.frameworks.forEach(function (f) {
        var cols = f.cols.filter(function (id) { return C.byId(p.codes, id); }), rws = f.rows.filter(function (id) { return C.byId(p.cases, id); });
        if (!cols.length || !rws.length) return;
        b.push({ type: 'table', caption: f.name, cols: [L('Kasus', 'Case', lang)].concat(cols.map(function (id) { return C.byId(p.codes, id).name; })), aligns: ['left'].concat(cols.map(function () { return 'left'; })),
          rows: rws.map(function (kid) { return [C.byId(p.cases, kid).name].concat(cols.map(function (cid) { return f.cells[kid + '|' + cid] || ''; })); }) });
      });
    }
    if (on('memos') && p.memos.length) {
      b.push({ type: 'heading', text: 'Memo', level: 1 });
      p.memos.forEach(function (m) { b.push({ type: 'heading', text: m.name, level: 3 }); String(m.text || '').split(/\n{2,}/).forEach(function (para) { if (para.trim()) b.push({ type: 'para', text: para.trim() }); }); });
    }
    ['coreq', 'srqr'].forEach(function (key) {
      if (!on(key) || !P.guide) return;
      var ans = (p.checklists && p.checklists[key]) || {}, any = Object.keys(ans).some(function (k) { return ans[k] && (ans[k].a || ans[k].page); });
      if (!any && sec[key] !== true) return;
      b.push({ type: 'heading', text: key === 'coreq' ? L('Ceklis COREQ', 'COREQ checklist', lang) : L('Ceklis SRQR', 'SRQR checklist', lang), level: 1 });
      var rows = [];
      P.guide[key].forEach(function (dom) { rows.push([dom.d[lang === 'en' ? 'en' : 'id'], '', '']); dom.items.forEach(function (it) { var a = ans[it[0]] || {}; rows.push([it[0] + '. ' + it[1][lang === 'en' ? 'en' : 'id'], a.a || '', a.page || '']); }); });
      b.push({ type: 'table', cols: [L('Butir', 'Item', lang), L('Uraian / jawaban', 'Description / answer', lang), L('Halaman', 'Page', lang)], aligns: ['left', 'left', 'left'], rows: rows,
        boldRows: rows.map(function (r, i) { return r[1] === '' && r[2] === '' && !/^\w+\. /.test(r[0]) ? i : -1; }).filter(function (i) { return i >= 0; }),
        notes: [key === 'coreq' ? 'Tong A, Sainsbury P, Craig J. Consolidated criteria for reporting qualitative research (COREQ). Int J Qual Health Care. 2007;19(6):349–57.' : "O'Brien BC, Harris IB, Beckman TJ, Reed DA, Cook DA. Standards for reporting qualitative research: a synthesis of recommendations. Acad Med. 2014;89(9):1245–51."] });
    });
    if (on('audit') && p.audit.length) {
      b.push({ type: 'heading', text: L('Jejak audit', 'Audit trail', lang), level: 1 });
      var counts = {}; p.audit.forEach(function (a) { counts[a.action] = (counts[a.action] || 0) + 1; });
      b.push({ type: 'para', text: L('Catatan tindakan pada proyek (', 'Record of actions on the project (', lang) + p.audit.length + L(' entri, sejak ', ' entries, since ', lang) + dateStr(p.audit[0].at, lang) + ').' });
      b.push({ type: 'table', cols: [L('Tindakan', 'Action', lang), L('Jumlah', 'Count', lang)], aligns: ['left', 'right'], rows: Object.keys(counts).sort().map(function (k) { return [k, String(counts[k])]; }) });
    }
    b.push({ type: 'para', text: L('Dibuat dengan Primajana Q. Kutipan dipilih otomatis sebagai bahan awal; periksa dan sesuaikan sebelum dipublikasikan.', 'Made with Primajana Q. Quotes were selected automatically as a starting point; check and adjust them before publication.', lang), style: 'Note' });
    return { title: title, subtitle: subtitle, blocks: b, lang: lang, creator: 'Primajana Q', footer: 'Primajana Q' };
  }
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function html(rep) {
    var h = '<!DOCTYPE html><html lang="' + (rep.lang || 'id') + '"><head><meta charset="utf-8"><title>' + esc(rep.title) + '</title><style>' +
      'body{font-family:Calibri,"Segoe UI",Arial,sans-serif;color:#1f1b2d;max-width:820px;margin:24px auto;padding:0 18px;line-height:1.55;font-size:14px}' +
      'h1.t{color:#4b32a0;font-size:26px;margin:0}.sub{color:#6b6480;margin:4px 0 24px}h1{color:#4b32a0;font-size:19px;border-bottom:1px solid #4b32a0;padding-bottom:2px;margin-top:30px}' +
      'h2{font-size:16px;margin:20px 0 6px}h3{font-size:14.5px;color:#4b32a0;margin:14px 0 4px}table{border-collapse:collapse;margin:6px 0 14px;font-size:12.5px}' +
      'th{border-top:1.5px solid #000;border-bottom:1px solid #000;text-align:left;padding:3px 8px}td{padding:3px 8px;vertical-align:top}tr:last-child td{border-bottom:1.5px solid #000}' +
      '.cap{font-weight:600;margin-top:12px}.note{font-style:italic;color:#555;font-size:12px}blockquote{margin:6px 0 10px 24px;padding-left:10px;border-left:3px solid #b9aedb;font-style:italic;color:#3a3350}' +
      'td.r,th.r{text-align:right}figure{margin:10px 0}figure svg{max-width:100%;height:auto}figcaption{font-weight:600;font-size:13px}@page{size:A4;margin:2cm}</style></head><body>';
    h += '<h1 class="t">' + esc(rep.title) + '</h1><div class="sub">' + esc(rep.subtitle) + '</div>';
    rep.blocks.forEach(function (b) {
      if (b.type === 'heading') h += '<h' + (b.level || 1) + '>' + esc(b.text) + '</h' + (b.level || 1) + '>';
      else if (b.type === 'para') h += '<p' + (b.style === 'Note' ? ' class="note"' : '') + '>' + esc(b.text).replace(/\n/g, '<br>') + '</p>';
      else if (b.type === 'quote') h += '<blockquote>' + esc(b.text) + '</blockquote>';
      else if (b.type === 'bullets') h += '<ul>' + b.items.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>';
      else if (b.type === 'table') {
        h += (b.caption ? '<div class="cap">' + esc(b.caption) + '</div>' : '') + '<table><thead><tr>' + b.cols.map(function (c, i) { return '<th' + (b.aligns && b.aligns[i] === 'right' ? ' class="r"' : '') + '>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          b.rows.map(function (r, ri) { return '<tr' + ((b.boldRows || []).indexOf(ri) >= 0 ? ' style="font-weight:700"' : '') + '>' + r.map(function (c, i) { return '<td' + (b.aligns && b.aligns[i] === 'right' ? ' class="r"' : '') + '>' + esc(c).replace(/^( {4})+/, function (m) { return new Array(m.length / 4 + 1).join('&emsp;'); }) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
        (b.notes || []).forEach(function (n) { if (n) h += '<p class="note">' + esc(n) + '</p>'; });
      } else if (b.type === 'image' && b.svg) h += '<figure>' + (b.caption ? '<figcaption>' + esc(b.caption) + '</figcaption>' : '') + b.svg + '</figure>';
      else if (b.type === 'pagebreak') h += '<div style="page-break-after:always"></div>';
    });
    return h + '</body></html>';
  }
  P.report = { blocks: blocks, html: html, pickQuotes: pickQuotes, attribution: attribution };
})(PJQ);
if (typeof module !== 'undefined' && module.exports) module.exports = PJQ;
