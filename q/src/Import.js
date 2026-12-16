/*
 * Primajana Q: file import.
 *   Documents: .docx (paragraph styles kept for heading autocoding), .txt/.md, .rtf, .html, .odt, .pdf (pdf.js from CDN)
 *   Pictures: .png .jpg .jpeg .gif .webp     Audio/video: .mp3 .wav .m4a .ogg .webm .mp4 .mov
 *   Transcripts: .vtt .srt, or text with [hh:mm:ss] time stamps
 *   Surveys: .csv .tsv .xlsx .xls .ods (SheetJS from CDN for Excel)     References: .ris .bib .nbib
 * Every reader returns { kind, name, text, paras?, pages?, segments?, mime, data?(Uint8Array|Blob), meta? } or a table/records for surveys and references.
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  var EXT = {
    doc: ['docx', 'txt', 'md', 'rtf', 'html', 'htm', 'odt'], pdf: ['pdf'], image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'],
    media: ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'oga', 'opus', 'flac', 'webm', 'mp4', 'm4v', 'mov', 'ogv'], transcript: ['vtt', 'srt'],
    survey: ['csv', 'tsv', 'xlsx', 'xls', 'ods'], ref: ['ris', 'bib', 'nbib', 'enw'], project: ['qdpx', 'pjq', 'json']
  };
  function ext(name) { var m = String(name).toLowerCase().match(/\.([a-z0-9]+)$/); return m ? m[1] : ''; }
  function kindOf(name) { var e = ext(name); for (var k in EXT) if (EXT[k].indexOf(e) >= 0) return k; return ''; }
  function baseName(name) { return String(name).replace(/\.[^.]+$/, ''); }
  function readBytes(file) {
    if (file instanceof Uint8Array) return Promise.resolve(file);
    if (file.arrayBuffer) return file.arrayBuffer().then(function (b) { return new Uint8Array(b); });
    return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(new Uint8Array(fr.result)); }; fr.onerror = function () { rej(fr.error); }; fr.readAsArrayBuffer(file); });
  }
  function decode(u8) {
    var s;
    try { s = new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch (e) { s = new TextDecoder('windows-1252').decode(u8); }
    return s.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  }
  function cleanText(s) { return String(s).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); }
  function xmlUnescape(s) { return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, function (m, d) { return String.fromCodePoint(+d); }).replace(/&#x([0-9a-f]+);/gi, function (m, h) { return String.fromCodePoint(parseInt(h, 16)); }).replace(/&amp;/g, '&'); }

  // ------------------------------------------------------------------ DOCX
  function headingLevel(style, styleNames) {
    var nm = (styleNames && styleNames[style]) || style || '';
    var m = String(nm).match(/(?:heading|judul|título|titre|überschrift)\s*([1-6])/i) || String(style).match(/^(?:Heading|Judul)([1-6])$/i);
    if (m) return 'h' + m[1];
    if (/^(title|judul)$/i.test(nm)) return 'h1';
    return '';
  }
  function parseDocxXml(xml, styleNames) {
    var text = '', paras = [], body = xml.replace(/<w:del\b[\s\S]*?<\/w:del>/g, '');
    var re = /<w:p[ >][\s\S]*?<\/w:p>|<w:tbl>|<\/w:tr>/g, m;
    while ((m = re.exec(body))) {
      var px = m[0];
      if (px === '<w:tbl>' || px === '</w:tr>') continue;
      var st = (px.match(/<w:pStyle w:val="([^"]+)"/) || [])[1] || '';
      var t = '';
      px.replace(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\/>|<w:cr\/>|<w:noBreakHyphen\/>|<\/w:tc>/g, function (all, txt) {
        if (txt !== undefined) t += xmlUnescape(txt); else if (all === '<w:tab/>' || all === '</w:tc>') t += '\t'; else if (all === '<w:noBreakHyphen/>') t += '-'; else t += '\n';
        return '';
      });
      t = t.replace(/\t+$/, '').replace(/[ \t]+$/g, '');
      if (!t.trim()) continue;
      if (text) text += '\n';
      var s = text.length; text += t;
      var h = headingLevel(st, styleNames);
      paras.push([s, text.length, h || '']);
    }
    return { text: text, paras: paras };
  }
  function readDocx(u8) {
    return P.zip.read(u8).then(function (files) {
      var doc = files['word/document.xml']; if (!doc) throw new Error('DOCX_INVALID');
      var styleNames = {};
      if (files['word/styles.xml']) P.zip.text(files['word/styles.xml']).replace(/<w:style\b[^>]*w:styleId="([^"]+)"[\s\S]*?<w:name w:val="([^"]+)"/g, function (a, id, name) { styleNames[id] = name; return ''; });
      return parseDocxXml(P.zip.text(doc), styleNames);
    });
  }
  function readOdt(u8) {
    return P.zip.read(u8).then(function (files) {
      var xml = P.zip.text(files['content.xml'] || new Uint8Array()), text = '', paras = [];
      xml.replace(/<text:(h|p)\b([^>]*)>([\s\S]*?)<\/text:\1>/g, function (all, tag, attrs, inner) {
        var t = xmlUnescape(inner.replace(/<text:tab\/>/g, '\t').replace(/<text:line-break\/>/g, '\n').replace(/<text:s(?: text:c="(\d+)")?\/>/g, function (m, n) { return new Array((+n || 1) + 1).join(' '); }).replace(/<[^>]+>/g, ''));
        if (!t.trim()) return '';
        if (text) text += '\n';
        var s = text.length; text += t;
        var lv = tag === 'h' ? 'h' + ((attrs.match(/outline-level="(\d)"/) || [])[1] || 1) : '';
        paras.push([s, text.length, lv]); return '';
      });
      return { text: text, paras: paras };
    });
  }
  // ------------------------------------------------------------------ RTF / HTML
  function rtfToText(rtf) {
    var out = '', i = 0, depth = 0, skip = [], uc = 1;
    var dest = /^(fonttbl|colortbl|stylesheet|info|pict|object|header|footer|headerl|headerr|footerl|footerr|fldinst|themedata|datastore|latentstyles|listtable|listoverridetable|rsidtbl|generator|xmlnstbl|mmathPr)$/;
    while (i < rtf.length) {
      var c = rtf[i];
      if (c === '{') { depth++; skip.push(skip.length ? skip[skip.length - 1] : false); i++; continue; }
      if (c === '}') { depth--; skip.pop(); i++; continue; }
      var sk = skip.length && skip[skip.length - 1];
      if (c === '\\') {
        var m = rtf.slice(i).match(/^\\([a-zA-Z]+)(-?\d+)? ?|^\\'([0-9a-fA-F]{2})|^\\(.)/);
        if (!m) { i++; continue; }
        i += m[0].length;
        if (m[3]) { if (!sk) out += String.fromCharCode(parseInt(m[3], 16)); continue; }
        if (m[4]) { if (m[4] === '*') { skip[skip.length - 1] = true; } else if (!sk && /[\\{}]/.test(m[4])) out += m[4]; else if (!sk && m[4] === '~') out += ' '; continue; }
        var w = m[1];
        if (dest.test(w)) { skip[skip.length - 1] = true; continue; }
        if (sk) continue;
        if (w === 'par' || w === 'line' || w === 'sect' || w === 'page') out += '\n';
        else if (w === 'tab' || w === 'cell') out += '\t';
        else if (w === 'row') out += '\n';
        else if (w === 'uc') uc = +m[2];
        else if (w === 'u') { var cp = +m[2]; if (cp < 0) cp += 65536; out += String.fromCharCode(cp); i += uc; }
        else if (w === 'emdash') out += '—'; else if (w === 'endash') out += '–'; else if (w === 'lquote') out += '‘'; else if (w === 'rquote') out += '’'; else if (w === 'ldblquote') out += '“'; else if (w === 'rdblquote') out += '”'; else if (w === 'bullet') out += '•';
        continue;
      }
      if (c === '\n' || c === '\r') { i++; continue; }
      if (!sk) out += c;
      i++;
    }
    return cleanText(out);
  }
  function htmlToText(html) {
    var s = String(html).replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, '');
    var paras = [], text = '';
    s = s.replace(/<(h[1-6])[^>]*>([\s\S]*?)<\/\1>/gi, function (a, h, inner) { return '\n\u0001' + h.toLowerCase() + '\u0002' + inner + '\n'; })
      .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|tr|blockquote|section|article)>/gi, '\n').replace(/<(td|th)[^>]*>/gi, '\t').replace(/<[^>]+>/g, '');
    xmlUnescape(s.replace(/&nbsp;/g, ' ')).split('\n').forEach(function (line) {
      var lv = ''; var mm = line.match(/^\u0001(h\d)\u0002/); if (mm) { lv = mm[1]; line = line.slice(mm[0].length); }
      line = line.replace(/\s+/g, ' ').trim(); if (!line) return;
      if (text) text += '\n'; var st = text.length; text += line; paras.push([st, text.length, lv]);
    });
    return { text: text, paras: paras };
  }
  // ------------------------------------------------------------------ PDF (pdf.js, loaded on demand)
  var PDFJS_VER = '4.10.38', pdfjsP = null;
  function pdfjs() {
    if (P.importer && P.importer.pdfjsLib) return Promise.resolve(P.importer.pdfjsLib);
    if (pdfjsP) return pdfjsP;
    var base = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@' + PDFJS_VER + '/build/';
    pdfjsP = import(/* webpackIgnore: true */ base + 'pdf.min.mjs').then(function (lib) {
      lib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.mjs'; return lib;
    }).catch(function (e) { pdfjsP = null; throw new Error('PDFJS_LOAD'); });
    return pdfjsP;
  }
  function readPdf(u8) {
    return pdfjs().then(function (lib) { return lib.getDocument({ data: u8.slice() }).promise; }).then(function (doc) {
      var text = '', pages = [], chain = Promise.resolve();
      for (var n = 1; n <= doc.numPages; n++) (function (n) {
        chain = chain.then(function () { return doc.getPage(n); }).then(function (page) { return page.getTextContent(); }).then(function (tc) {
          var lines = [], cur = null, lastY = null;
          tc.items.forEach(function (it) {
            if (!it.str && !it.hasEOL) return;
            var y = Math.round(it.transform[5]);
            if (cur === null || (lastY !== null && Math.abs(y - lastY) > 2)) { cur = { y: y, t: '' }; lines.push(cur); }
            cur.t += it.str; if (it.hasEOL) { cur = null; }
            lastY = y;
          });
          var pageText = lines.map(function (l) { return l.t.replace(/\s+$/, ''); }).filter(function (l) { return l.trim(); }).join('\n');
          // join hyphenated line breaks
          pageText = pageText.replace(/(\p{L})-\n(\p{Ll})/gu, '$1$2');
          if (text) text += '\n';
          var s = text.length; text += pageText; pages.push({ s: s, e: text.length });
        });
      })(n);
      return chain.then(function () { return { text: text, pages: pages, numPages: doc.numPages }; });
    });
  }
  // ------------------------------------------------------------------ transcripts
  function tsToSec(s) {
    var m = String(s).trim().replace(',', '.').match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/); if (!m) return null;
    return (+m[1] || 0) * 3600 + (+m[2]) * 60 + parseFloat(m[3]);
  }
  function parseVttSrt(str) {
    var rows = [], blocks = String(str).replace(/\r/g, '').split(/\n\s*\n/);
    blocks.forEach(function (b) {
      var lines = b.split('\n').filter(function (l) { return l.trim() && !/^WEBVTT/.test(l) && !/^NOTE\b/.test(l); });
      var ti = -1; for (var i = 0; i < lines.length; i++) if (/-->/.test(lines[i])) { ti = i; break; }
      if (ti < 0) return;
      var mm = lines[ti].match(/([\d:.,]+)\s*-->\s*([\d:.,]+)/); if (!mm) return;
      var txt = lines.slice(ti + 1).join(' '), sp = '';
      var v = txt.match(/^<v(?:\.[^ >]*)?\s+([^>]+)>/); if (v) { sp = v[1].trim(); txt = txt.slice(v[0].length); }
      txt = txt.replace(/<[^>]+>/g, '').trim();
      var s2 = txt.match(/^([A-Za-zÀ-ÿ][\w .'-]{0,30}?):\s+(.*)$/); if (!sp && s2) { sp = s2[1]; txt = s2[2]; }
      // join consecutive cues from the same speaker
      var last = rows[rows.length - 1];
      if (last && last.speaker === sp && sp && tsToSec(mm[1]) - last.t1 < 1.5 && last.text.length < 400) { last.text += ' ' + txt; last.t1 = tsToSec(mm[2]); return; }
      rows.push({ t0: tsToSec(mm[1]), t1: tsToSec(mm[2]), speaker: sp, text: txt });
    });
    return rows;
  }
  var TS_LINE = /^\s*[[(]?((?:\d+:)?\d{1,2}:\d{2}(?:[.,]\d+)?)[\])]?\s*(?:-\s*)?(?:([A-Za-zÀ-ÿ][\w .'-]{0,30}?):\s+)?(.*)$/;
  function looksTimestamped(text) {
    var lines = String(text).split('\n').filter(function (l) { return l.trim(); }).slice(0, 40); if (lines.length < 2) return false;
    return lines.filter(function (l) { return TS_LINE.test(l); }).length >= lines.length * 0.6;
  }
  function parseTimestamped(text) {
    var rows = [];
    String(text).split('\n').forEach(function (l) {
      var m = l.match(TS_LINE);
      if (m) rows.push({ t0: tsToSec(m[1]), t1: null, speaker: (m[2] || '').trim(), text: m[3].trim() });
      else if (l.trim() && rows.length) rows[rows.length - 1].text += ' ' + l.trim();
    });
    return rows;
  }
  // ------------------------------------------------------------------ CSV / Excel
  function detectDelim(text) {
    var first = text.split('\n').slice(0, 5).join('\n'), best = ',', bc = -1;
    [',', ';', '\t', '|'].forEach(function (d) { var c = first.split(d).length; if (c > bc) { bc = c; best = d; } });
    return best;
  }
  function parseCSV(text, delim) {
    text = String(text).replace(/^﻿/, ''); delim = delim || detectDelim(text);
    var rows = [], row = [], cell = '', q = false, i = 0;
    while (i < text.length) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i += 2; continue; } q = false; i++; continue; } cell += c; i++; continue; }
      if (c === '"' && cell === '') { q = true; i++; continue; }
      if (c === delim) { row.push(cell); cell = ''; i++; continue; }
      if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; i++; continue; }
      cell += c; i++;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    rows = rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
    var head = (rows.shift() || []).map(function (h, j) { return String(h).trim() || ('Kolom ' + (j + 1)); });
    return { cols: head, rows: rows.map(function (r) { var o = []; for (var j = 0; j < head.length; j++) o.push(r[j] === undefined ? '' : String(r[j])); return o; }), delim: delim };
  }
  var SHEETJS = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js', sheetjsP = null;
  function sheetjs() {
    if (typeof XLSX !== 'undefined') return Promise.resolve(XLSX);
    if (sheetjsP) return sheetjsP;
    sheetjsP = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = SHEETJS; s.onload = function () { res(window.XLSX); }; s.onerror = function () { sheetjsP = null; rej(new Error('SHEETJS_LOAD')); }; document.head.appendChild(s);
    });
    return sheetjsP;
  }
  function readExcel(u8) {
    return sheetjs().then(function (X) {
      var wb = X.read(u8, { type: 'array' }), sh = wb.Sheets[wb.SheetNames[0]], arr = X.utils.sheet_to_json(sh, { header: 1, raw: false, defval: '' });
      var text = arr.map(function (r) { return r.map(function (c) { c = String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\n');
      return parseCSV(text, ',');
    });
  }
  // guess which columns are open-ended answers (long, varied text) and which are attributes
  function guessColumns(table) {
    return table.cols.map(function (c, j) {
      var vals = table.rows.map(function (r) { return String(r[j] || '').trim(); }).filter(Boolean), uniq = {}, len = 0;
      vals.forEach(function (v) { uniq[v] = 1; len += v.length; });
      var nu = Object.keys(uniq).length, avg = vals.length ? len / vals.length : 0, numeric = vals.length && vals.every(function (v) { return /^-?\d+([.,]\d+)?$/.test(v); });
      var role = j === 0 && nu === vals.length ? 'id' : (avg > 25 && nu > vals.length * 0.5 ? 'open' : 'attr');
      return { name: c, role: role, type: numeric ? 'number' : 'text', unique: nu, avg: avg };
    });
  }
  // build cases, attributes and one source per open question (NVivo-style survey import)
  function buildSurvey(p, table, cfg) {
    var C = P.core, idCol = cfg.idCol, attrCols = cfg.attrCols || [], openCols = cfg.openCols || [], name = cfg.name || 'Survei';
    var cls = C.addClassification(p, cfg.className || 'Responden', attrCols.map(function (j) { return { name: table.cols[j], type: cfg.types && cfg.types[j] || 'text' }; }));
    var parent = C.ensureCode(p, cfg.questionParent || 'Pertanyaan survei', '', { auto: 'survey' });
    var cases = table.rows.map(function (r, i) {
      var nm = idCol >= 0 ? String(r[idCol] || '').trim() || ('R' + (i + 1)) : 'R' + String(i + 1).padStart(String(table.rows.length).length, '0');
      var attrs = {}; attrCols.forEach(function (j, k) { attrs[cls.attrs[k].id] = String(r[j] === undefined ? '' : r[j]).trim(); });
      var ex = C.findCase(p, nm); if (ex) { Object.keys(attrs).forEach(function (a) { ex.attrs[a] = attrs[a]; }); ex.classification = cls.id; return ex; }
      return C.addCase(p, nm, cls.id, attrs);
    });
    var made = [];
    openCols.forEach(function (j) {
      var q = table.cols[j], text = '', spans = [];
      table.rows.forEach(function (r, i) {
        var ans = String(r[j] || '').replace(/\s*\n\s*/g, ' ').trim(); if (!ans) return;
        if (text) text += '\n';
        var lab = '[' + cases[i].name + '] '; text += lab; var s = text.length; text += ans;
        spans.push({ k: cases[i].id, s: s, e: text.length });
      });
      if (!text) return;
      var src = C.addSource(p, { name: name + ': ' + q, kind: 'survey', text: text, meta: { question: q } });
      var qc = C.ensureCode(p, q.slice(0, 150), parent.id, { auto: 'survey' });
      spans.forEach(function (sp) { C.code(p, { kind: 'case', code: sp.k, src: src.id, s: sp.s, e: sp.e, coder: '' }); C.code(p, { code: qc.id, src: src.id, s: sp.s, e: sp.e, coder: '' }); });
      made.push(src);
    });
    C.log(p, 'survey.import', name + ' (' + table.rows.length + ')');
    return { sources: made, cases: cases.length, classification: cls };
  }
  // ------------------------------------------------------------------ references (RIS, BibTeX, PubMed nbib)
  function parseRIS(str) {
    var recs = [], cur = null, last = '';
    String(str).replace(/\r/g, '').split('\n').forEach(function (line) {
      var m = line.match(/^([A-Z][A-Z0-9])\s{1,2}-\s?(.*)$/);
      if (!m) { if (cur && last && line.trim()) cur[last][cur[last].length - 1] += ' ' + line.trim(); return; }
      var tag = m[1], v = m[2].trim();
      if (tag === 'TY') { cur = { TY: [v] }; recs.push(cur); return; }
      if (tag === 'ER') { cur = null; return; }
      if (!cur) return;
      (cur[tag] = cur[tag] || []).push(v); last = tag;
    });
    return recs.map(function (r) {
      function f() { for (var i = 0; i < arguments.length; i++) if (r[arguments[i]]) return r[arguments[i]]; return []; }
      return { type: (r.TY || [''])[0], title: f('TI', 'T1')[0] || '', authors: f('AU', 'A1'), year: ((f('PY', 'Y1', 'DA')[0] || '').match(/\d{4}/) || [''])[0],
        journal: f('JO', 'JF', 'T2', 'JA')[0] || '', abstract: f('AB', 'N2').join(' '), doi: f('DO')[0] || '', keywords: f('KW'), url: f('UR')[0] || '' };
    });
  }
  function parseNbib(str) {
    var recs = [], cur = null, last = '';
    String(str).replace(/\r/g, '').split('\n').forEach(function (line) {
      var m = line.match(/^([A-Z]{2,4})\s*-\s(.*)$/);
      if (!m) { if (cur && last && /^\s{4,}/.test(line)) cur[last][cur[last].length - 1] += ' ' + line.trim(); else if (!line.trim()) cur = null; return; }
      if (m[1] === 'PMID') { cur = {}; recs.push(cur); }
      if (!cur) return;
      (cur[m[1]] = cur[m[1]] || []).push(m[2].trim()); last = m[1];
    });
    return recs.map(function (r) {
      return { type: 'JOUR', title: (r.TI || [''])[0], authors: r.FAU || r.AU || [], year: (((r.DP || [''])[0]).match(/\d{4}/) || [''])[0], journal: (r.JT || r.TA || [''])[0],
        abstract: (r.AB || []).join(' '), doi: ((r.LID || r.AID || []).filter(function (x) { return /doi/.test(x); })[0] || '').replace(/\s*\[doi\]/, ''), keywords: r.MH || r.OT || [], url: r.PMID ? 'https://pubmed.ncbi.nlm.nih.gov/' + r.PMID[0] + '/' : '' };
    });
  }
  function parseBib(str) {
    var recs = [], re = /@(\w+)\s*\{\s*([^,]*),/g, m;
    while ((m = re.exec(str))) {
      var i = re.lastIndex, depth = 1, start = i;
      while (i < str.length && depth > 0) { if (str[i] === '{') depth++; else if (str[i] === '}') depth--; i++; }
      var body = str.slice(start, i - 1), fields = {}, fre = /(\w+)\s*=\s*(\{((?:[^{}]|\{[^{}]*\})*)\}|"([^"]*)"|(\d+))/g, fm;
      while ((fm = fre.exec(body))) fields[fm[1].toLowerCase()] = (fm[3] !== undefined ? fm[3] : fm[4] !== undefined ? fm[4] : fm[5]).replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
      if (m[1].toLowerCase() === 'comment' || m[1].toLowerCase() === 'string') continue;
      recs.push({ type: m[1], title: fields.title || '', authors: (fields.author || '').split(/\s+and\s+/).filter(Boolean), year: fields.year || '', journal: fields.journal || fields.booktitle || '',
        abstract: fields.abstract || '', doi: fields.doi || '', keywords: (fields.keywords || '').split(/[;,]/).map(function (x) { return x.trim(); }).filter(Boolean), url: fields.url || '' });
      re.lastIndex = i;
    }
    return recs;
  }
  function buildReferences(p, recs, cfg) {
    var C = P.core; cfg = cfg || {};
    var cls = C.findCase && p.classifications.filter(function (c) { return c.name === (cfg.className || 'Referensi'); })[0];
    if (!cls) cls = C.addClassification(p, cfg.className || 'Referensi', [{ name: 'Penulis' }, { name: 'Tahun', type: 'number' }, { name: 'Jurnal' }, { name: 'Jenis' }, { name: 'DOI' }]);
    var A = cls.attrs, made = [];
    recs.forEach(function (r) {
      if (!r.title && !r.abstract) return;
      var first = (r.authors[0] || '').split(',')[0].trim(), label = (first || 'Anon') + (r.authors.length > 2 ? ' dkk.' : r.authors.length === 2 ? ' & ' + (r.authors[1] || '').split(',')[0].trim() : '') + ' (' + (r.year || 'n.d.') + ')';
      var text = r.title + '\n' + (r.abstract || '') + (r.keywords.length ? '\nKata kunci: ' + r.keywords.join('; ') : '');
      var src = C.addSource(p, { name: label + ' ' + r.title.slice(0, 80), kind: 'ref', text: cleanText(text), meta: r, folder: cfg.folder || '' });
      var k = C.addCase(p, label, cls.id, {}); var at = k.attrs;
      at[A[0].id] = r.authors.join('; '); at[A[1].id] = r.year; at[A[2].id] = r.journal; at[A[3].id] = r.type; at[A[4].id] = r.doi;
      C.assignCase(p, src.id, k.id); made.push(src);
    });
    return made;
  }

  // ------------------------------------------------------------------ dispatcher
  // returns { kind: 'doc'|'pdf'|'image'|'media'|'transcript'|'survey'|'ref'|'project', ... }
  function readAny(file) {
    var name = file.name || 'file', k = kindOf(name), e = ext(name);
    return readBytes(file).then(function (u8) {
      if (k === 'doc') {
        if (e === 'docx') return readDocx(u8).then(function (r) { return { kind: 'doc', name: baseName(name), text: r.text, paras: r.paras }; });
        if (e === 'odt') return readOdt(u8).then(function (r) { return { kind: 'doc', name: baseName(name), text: r.text, paras: r.paras }; });
        var s = decode(u8);
        if (e === 'rtf') return { kind: 'doc', name: baseName(name), text: rtfToText(s) };
        if (e === 'html' || e === 'htm') { var h = htmlToText(s); return { kind: 'doc', name: baseName(name), text: h.text, paras: h.paras }; }
        if (looksTimestamped(s)) return { kind: 'transcript', name: baseName(name), rows: parseTimestamped(s), text: cleanText(s) };
        var md = e === 'md' ? htmlLikeMarkdown(s) : { text: cleanText(s), paras: null };
        return { kind: 'doc', name: baseName(name), text: md.text, paras: md.paras };
      }
      if (k === 'pdf') return readPdf(u8).then(function (r) { return { kind: 'pdf', name: baseName(name), text: cleanTextKeep(r.text), pages: r.pages, numPages: r.numPages, data: u8, mime: 'application/pdf' }; });
      if (k === 'image') return { kind: 'image', name: baseName(name), text: '', data: u8, mime: 'image/' + (e === 'jpg' ? 'jpeg' : e) };
      if (k === 'media') return { kind: 'media', name: baseName(name), text: '', data: u8, mime: (/^(mp4|m4v|mov|ogv|webm)$/.test(e) ? 'video/' : 'audio/') + ({ mp3: 'mpeg', m4a: 'mp4', mov: 'quicktime', oga: 'ogg', opus: 'ogg', m4v: 'mp4', ogv: 'ogg', aac: 'aac' }[e] || e) };
      if (k === 'transcript') return { kind: 'transcript', name: baseName(name), rows: parseVttSrt(decode(u8)) };
      if (k === 'survey') {
        if (e === 'csv' || e === 'tsv') return { kind: 'survey', name: baseName(name), table: parseCSV(decode(u8), e === 'tsv' ? '\t' : null) };
        return readExcel(u8).then(function (t) { return { kind: 'survey', name: baseName(name), table: t }; });
      }
      if (k === 'ref') { var str = decode(u8); return { kind: 'ref', name: baseName(name), records: e === 'bib' ? parseBib(str) : e === 'nbib' || /^PMID-/m.test(str) ? parseNbib(str) : parseRIS(str) }; }
      if (k === 'project') return { kind: 'project', name: baseName(name), ext: e, data: u8 };
      throw new Error('UNSUPPORTED');
    });
  }
  // PDF text keeps single newlines (lines) but drops trailing spaces; pages must keep offsets, so no trimming between pages
  function cleanTextKeep(s) { return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' '); }
  function htmlLikeMarkdown(s) {
    var text = '', paras = [];
    cleanText(s).split('\n').forEach(function (line) {
      var m = line.match(/^(#{1,6})\s+(.*)$/), lv = ''; if (m) { lv = 'h' + m[1].length; line = m[2]; }
      line = line.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/`([^`]+)`/g, '$1');
      if (!line.trim()) return;
      if (text) text += '\n'; var st = text.length; text += line; paras.push([st, text.length, lv]);
    });
    return { text: text, paras: paras };
  }

  P.importer = {
    EXT: EXT, ext: ext, kindOf: kindOf, baseName: baseName, readBytes: readBytes, decode: decode, cleanText: cleanText, readAny: readAny,
    parseDocxXml: parseDocxXml, readDocx: readDocx, readOdt: readOdt, rtfToText: rtfToText, htmlToText: htmlToText, readPdf: readPdf, pdfjs: pdfjs,
    parseVttSrt: parseVttSrt, parseTimestamped: parseTimestamped, looksTimestamped: looksTimestamped, tsToSec: tsToSec,
    parseCSV: parseCSV, guessColumns: guessColumns, buildSurvey: buildSurvey, readExcel: readExcel,
    parseRIS: parseRIS, parseBib: parseBib, parseNbib: parseNbib, buildReferences: buildReferences, accept: function () { var a = []; Object.keys(EXT).forEach(function (k) { EXT[k].forEach(function (e) { a.push('.' + e); }); }); return a.join(','); }
  };
})(PJQ);
if (typeof module !== 'undefined' && module.exports) module.exports = PJQ;
