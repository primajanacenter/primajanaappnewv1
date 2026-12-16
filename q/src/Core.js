/*
 * Primajana Q: project model and coding engine (pure JavaScript, no DOM).
 *
 * A project holds sources (documents, PDFs, pictures, audio/video with transcripts, survey answers, references),
 * codes (a hierarchy), cases with attributes (classifications), codings (references), memos, annotations,
 * see-also links, relationships, sets, maps, framework matrices, saved queries, checklists and an audit trail.
 *
 * Text positions are UTF-16 offsets into source.text (JavaScript string indices), end exclusive.
 * Region codings (PDF pages, pictures) use r = { page, x, y, w, h } in fractions 0..1 of the page/picture.
 * Media codings use t0/t1 in seconds; transcript text codings are mapped to time through source.segments.
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  var FORMAT = 'primajana-q', FORMAT_VERSION = 1;
  var PALETTE = ['#6d4fc2', '#d9534f', '#2a9d8f', '#e9a23b', '#3b7dd8', '#c2185b', '#5d8a3a', '#8d6e63', '#00897b', '#7b1fa2',
    '#f06292', '#0097a7', '#afb42b', '#5c6bc0', '#ff7043', '#26a69a', '#ab47bc', '#789262', '#ec407a', '#42a5f5'];

  var seq = 0;
  function uid(prefix) {
    seq = (seq + 1) % 1679616;
    return (prefix || 'x') + Date.now().toString(36) + seq.toString(36) + Math.floor(Math.random() * 1679616).toString(36);
  }
  function now() { return Date.now(); }
  function byId(list, id) { for (var i = 0; i < (list || []).length; i++) if (list[i].id === id) return list[i]; return null; }
  function clone(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
  function countWords(s) { var m = String(s || '').match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu); return m ? m.length : 0; }

  // ------------------------------------------------------------------ project
  function newProject(name, opts) {
    opts = opts || {};
    var coder = { id: 'u1', name: opts.coder || 'Peneliti 1', color: PALETTE[0] };
    return {
      format: FORMAT, version: FORMAT_VERSION, id: opts.id || uid('p'), name: String(name || 'Proyek baru').slice(0, 200),
      description: opts.description || '', createdAt: now(), updatedAt: now(), sample: !!opts.sample,
      folders: [], sources: [], codes: [], cases: [], classifications: [], codings: [], memos: [], annotations: [], links: [],
      relations: [], sets: [], maps: [], frameworks: [], queries: [], coders: [coder], currentCoder: coder.id,
      checklists: { coreq: {}, srqr: {} }, navigator: { method: '', done: {} }, audit: [], settings: {}
    };
  }
  // fill in fields added in later versions so old project files keep working
  function upgrade(p) {
    if (!p || typeof p !== 'object') throw new Error('Not a Primajana Q project');
    var base = newProject(p.name || 'Proyek');
    Object.keys(base).forEach(function (k) { if (p[k] === undefined) p[k] = base[k]; });
    if (!p.coders.length) p.coders = base.coders;
    if (!byId(p.coders, p.currentCoder)) p.currentCoder = p.coders[0].id;
    p.format = FORMAT; p.version = FORMAT_VERSION;
    p.sources.forEach(function (s) { if (s.text === undefined) s.text = ''; if (s.words === undefined) s.words = countWords(s.text); });
    p.codings.forEach(function (c) { if (!c.kind) c.kind = 'code'; });
    return p;
  }
  function log(p, action, detail) {
    p.audit.push({ at: now(), coder: p.currentCoder, action: action, detail: String(detail || '').slice(0, 300) });
    if (p.audit.length > 5000) p.audit.splice(0, p.audit.length - 5000);
    p.updatedAt = now();
  }
  function touch(p) { p.updatedAt = now(); }

  // ------------------------------------------------------------------ sources
  function addSource(p, src) {
    var s = {
      id: src.id || uid('s'), name: String(src.name || 'Dokumen').slice(0, 250), kind: src.kind || 'text', folder: src.folder || '',
      text: String(src.text || ''), paras: src.paras || null, blob: src.blob || null, mime: src.mime || '', pages: src.pages || null,
      segments: src.segments || null, duration: src.duration || 0, width: src.width || 0, height: src.height || 0,
      meta: src.meta || {}, desc: src.desc || '', color: src.color || '', createdAt: now(), updatedAt: now()
    };
    s.words = countWords(s.text);
    p.sources.push(s); log(p, 'source.add', s.name);
    return s;
  }
  function removeSource(p, id) {
    var s = byId(p.sources, id); if (!s) return;
    p.sources = p.sources.filter(function (x) { return x.id !== id; });
    p.codings = p.codings.filter(function (c) { return c.src !== id; });
    p.annotations = p.annotations.filter(function (a) { return a.src !== id; });
    p.links = p.links.filter(function (l) { return l.src !== id && !(l.to && l.to.type === 'source' && l.to.id === id); });
    p.sets.forEach(function (st) { st.items = st.items.filter(function (it) { return !(it.type === 'source' && it.id === id); }); });
    log(p, 'source.delete', s.name);
  }
  // Replace a source's text and move codings, annotations and links so they stay on the same words.
  // A single edited region is found from the common prefix and suffix (the usual case when editing a transcript).
  function editSourceText(p, id, newText) {
    var s = byId(p.sources, id); if (!s) return;
    var a = s.text, b = String(newText), pre = 0, max = Math.min(a.length, b.length);
    while (pre < max && a.charCodeAt(pre) === b.charCodeAt(pre)) pre++;
    var suf = 0; while (suf < max - pre && a.charCodeAt(a.length - 1 - suf) === b.charCodeAt(b.length - 1 - suf)) suf++;
    var oldEnd = a.length - suf, delta = b.length - a.length;
    function mapPos(x, isEnd) {
      if (x <= pre) return x;
      if (x >= oldEnd) return x + delta;
      return isEnd ? pre + Math.max(0, b.length - suf - pre) : pre;   // inside the edited region: clamp
    }
    function moveRange(o) { if (o.s === undefined || o.r) return true; o.s = mapPos(o.s, false); o.e = mapPos(o.e, true); return o.e > o.s; }
    p.codings = p.codings.filter(function (c) { return c.src !== id || moveRange(c); });
    p.annotations = p.annotations.filter(function (c) { return c.src !== id || moveRange(c); });
    p.links = p.links.filter(function (c) { return c.src !== id || moveRange(c); });
    if (s.segments) s.segments = s.segments.filter(function (g) { return moveRange(g); });
    if (s.paras) s.paras = null;
    s.text = b; s.words = countWords(b); s.updatedAt = now();
    log(p, 'source.edit', s.name);
  }
  // paragraphs as [start, end] ranges (blank-line or newline separated)
  function paragraphs(text) {
    var out = [], re = /[^\n]+/g, m;
    while ((m = re.exec(text))) { if (m[0].trim()) out.push([m.index, m.index + m[0].length]); }
    return out;
  }
  function sentences(text, s0, e0) {
    var out = [], from = s0 || 0, to = e0 === undefined ? text.length : e0, seg = text.slice(from, to), re = /[^.!?\n]+[.!?]*[)"'”’]*/g, m;
    while ((m = re.exec(seg))) { var t = m[0]; if (!t.trim()) continue; var lead = t.length - t.replace(/^\s+/, '').length; out.push([from + m.index + lead, from + m.index + t.replace(/\s+$/, '').length]); }
    return out;
  }

  // ------------------------------------------------------------------ codes & cases
  function addCode(p, name, parent, extra) {
    extra = extra || {};
    var c = { id: extra.id || uid('c'), name: String(name || 'Kode').slice(0, 200), parent: parent || '', desc: extra.desc || '',
      color: extra.color || PALETTE[p.codes.length % PALETTE.length], aggregate: !!extra.aggregate, auto: extra.auto || '', createdAt: now() };
    p.codes.push(c); log(p, 'code.add', c.name);
    return c;
  }
  function findCode(p, name, parent) {
    var n = String(name).trim().toLowerCase();
    return p.codes.filter(function (c) { return c.name.toLowerCase() === n && (parent === undefined || (c.parent || '') === (parent || '')); })[0] || null;
  }
  function ensureCode(p, name, parent, extra) { return findCode(p, name, parent || '') || addCode(p, name, parent, extra); }
  function children(list, id) { return list.filter(function (c) { return (c.parent || '') === (id || ''); }); }
  function descendants(list, id) {
    var out = [], stack = [id];
    while (stack.length) { var x = stack.pop(); children(list, x).forEach(function (c) { out.push(c.id); stack.push(c.id); }); }
    return out;
  }
  function codePath(p, id) {
    var parts = [], c = byId(p.codes, id), guard = 0;
    while (c && guard++ < 50) { parts.unshift(c.name); c = c.parent ? byId(p.codes, c.parent) : null; }
    return parts.join(' \\ ');
  }
  function moveCode(p, id, newParent) {
    if (id === newParent || descendants(p.codes, id).indexOf(newParent) >= 0) return false;
    var c = byId(p.codes, id); if (!c) return false; c.parent = newParent || ''; touch(p); return true;
  }
  function removeCode(p, id) {
    var ids = [id].concat(descendants(p.codes, id)), set = {}; ids.forEach(function (x) { set[x] = 1; });
    var c = byId(p.codes, id);
    p.codes = p.codes.filter(function (x) { return !set[x.id]; });
    p.codings = p.codings.filter(function (x) { return !(x.kind === 'code' && set[x.code]); });
    p.frameworks.forEach(function (f) { f.cols = f.cols.filter(function (x) { return !set[x]; }); });
    log(p, 'code.delete', c ? c.name : id);
  }
  // merge code `from` into `into` (codings move, children move)
  function mergeCode(p, from, into) {
    if (from === into) return;
    p.codings.forEach(function (c) { if (c.kind === 'code' && c.code === from) c.code = into; });
    p.codes.forEach(function (c) { if (c.parent === from) c.parent = into; });
    var f = byId(p.codes, from), t = byId(p.codes, into);
    p.codes = p.codes.filter(function (c) { return c.id !== from; });
    normalize(p);
    log(p, 'code.merge', (f ? f.name : from) + ' → ' + (t ? t.name : into));
  }
  function addCase(p, name, classification, attrs) {
    var k = { id: uid('k'), name: String(name || 'Kasus').slice(0, 200), desc: '', classification: classification || '', attrs: attrs || {}, createdAt: now() };
    p.cases.push(k); log(p, 'case.add', k.name);
    return k;
  }
  function findCase(p, name) { var n = String(name).trim().toLowerCase(); return p.cases.filter(function (c) { return c.name.toLowerCase() === n; })[0] || null; }
  function removeCase(p, id) {
    p.cases = p.cases.filter(function (x) { return x.id !== id; });
    p.codings = p.codings.filter(function (x) { return !(x.kind === 'case' && x.code === id); });
    p.frameworks.forEach(function (f) { f.rows = f.rows.filter(function (x) { return x !== id; }); });
    touch(p);
  }
  function addClassification(p, name, attrs) {
    var c = { id: uid('cl'), name: String(name || 'Partisipan'), attrs: (attrs || []).map(function (a) { return { id: a.id || uid('a'), name: a.name, type: a.type || 'text' }; }) };
    p.classifications.push(c); touch(p);
    return c;
  }
  function attrById(p, attrId) {
    for (var i = 0; i < p.classifications.length; i++) { var a = byId(p.classifications[i].attrs, attrId); if (a) return a; }
    return null;
  }
  function allAttrs(p) { var out = []; p.classifications.forEach(function (c) { c.attrs.forEach(function (a) { out.push({ id: a.id, name: a.name, type: a.type, cls: c.id }); }); }); return out; }
  function attrValues(p, attrId) {
    var seen = {}, out = [];
    p.cases.forEach(function (k) { var v = k.attrs[attrId]; v = v === undefined || v === null || v === '' ? '' : String(v); if (!seen[v] && v !== '') { seen[v] = 1; out.push(v); } });
    var a = attrById(p, attrId);
    out.sort(a && a.type === 'number' ? function (x, y) { return Number(x) - Number(y); } : function (x, y) { return x.localeCompare(y); });
    return out;
  }

  // ------------------------------------------------------------------ interval arithmetic
  function sortRanges(r) { return r.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); }
  function union(r) {
    var s = sortRanges(r.filter(function (x) { return x[1] > x[0]; })), out = [];
    s.forEach(function (x) { var l = out[out.length - 1]; if (l && x[0] <= l[1]) l[1] = Math.max(l[1], x[1]); else out.push([x[0], x[1]]); });
    return out;
  }
  function intersect(a, b) {
    a = union(a); b = union(b); var out = [], i = 0, j = 0;
    while (i < a.length && j < b.length) {
      var s = Math.max(a[i][0], b[j][0]), e = Math.min(a[i][1], b[j][1]);
      if (e > s) out.push([s, e]);
      if (a[i][1] < b[j][1]) i++; else j++;
    }
    return out;
  }
  function subtract(a, b) {
    a = union(a); b = union(b); var out = [];
    a.forEach(function (x) {
      var cur = [[x[0], x[1]]];
      b.forEach(function (y) {
        var next = [];
        cur.forEach(function (c) { if (y[1] <= c[0] || y[0] >= c[1]) next.push(c); else { if (y[0] > c[0]) next.push([c[0], y[0]]); if (y[1] < c[1]) next.push([y[1], c[1]]); } });
        cur = next;
      });
      out = out.concat(cur);
    });
    return out;
  }
  function totalLen(r) { return union(r).reduce(function (a, x) { return a + x[1] - x[0]; }, 0); }
  function overlaps(a, b) { return a[0] < b[1] && b[0] < a[1]; }

  // ------------------------------------------------------------------ coding
  // A coding is { id, kind: 'code'|'case', code, src, s, e } for text, or with r for regions, or t0/t1 for media timeline.
  function sameSpot(a, b) { return a.kind === b.kind && a.code === b.code && a.src === b.src && (a.coder || '') === (b.coder || ''); }
  function code(p, opts) {
    var c = { id: uid('r'), kind: opts.kind || 'code', code: opts.code, src: opts.src, coder: opts.coder || p.currentCoder, at: now() };
    if (opts.r) c.r = { page: opts.r.page || 0, x: +opts.r.x, y: +opts.r.y, w: +opts.r.w, h: +opts.r.h };
    else if (opts.t0 !== undefined && opts.s === undefined) { c.t0 = +opts.t0; c.t1 = +opts.t1; }
    else { c.s = Math.max(0, opts.s | 0); c.e = opts.e | 0; if (c.e <= c.s) return null; }
    if (opts.ai) c.ai = 1;
    if (opts.weight) c.w = opts.weight;
    p.codings.push(c);
    if (c.s !== undefined) mergeText(p, c);
    return c;
  }
  // merge overlapping or touching text codings of the same code/source/coder (as NVivo does)
  function mergeText(p, c) {
    var same = p.codings.filter(function (x) { return x !== c && x.s !== undefined && sameSpot(x, c) && !x.ai === !c.ai && x.s <= c.e && c.s <= x.e; });
    if (!same.length) return c;
    same.forEach(function (x) { c.s = Math.min(c.s, x.s); c.e = Math.max(c.e, x.e); });
    p.codings = p.codings.filter(function (x) { return same.indexOf(x) < 0; });
    return c;
  }
  function normalize(p) {
    var groups = {}, keep = [];
    p.codings.forEach(function (c) {
      if (c.s === undefined) { keep.push(c); return; }
      var k = [c.kind, c.code, c.src, c.coder || '', c.ai ? 1 : 0].join('|'); (groups[k] = groups[k] || []).push(c);
    });
    Object.keys(groups).forEach(function (k) {
      var g = groups[k].sort(function (a, b) { return a.s - b.s; }), cur = null;
      g.forEach(function (c) { if (cur && c.s <= cur.e) cur.e = Math.max(cur.e, c.e); else { cur = c; keep.push(c); } });
    });
    p.codings = keep;
  }
  // remove coding of `codeId` from the range [s, e) of a source (for the current coder unless coder === '*')
  function uncode(p, codeId, srcId, s, e, coder, kind) {
    coder = coder || p.currentCoder; kind = kind || 'code';
    var out = [];
    p.codings.forEach(function (c) {
      if (c.kind !== kind || c.code !== codeId || c.src !== srcId || c.s === undefined || (coder !== '*' && (c.coder || '') !== coder) || c.e <= s || c.s >= e) { out.push(c); return; }
      if (c.s < s) out.push(Object.assign({}, c, { id: uid('r'), e: s }));
      if (c.e > e) out.push(Object.assign({}, c, { id: uid('r'), s: e }));
    });
    p.codings = out; touch(p);
  }
  function removeCoding(p, id) { p.codings = p.codings.filter(function (c) { return c.id !== id; }); touch(p); }
  function acceptAI(p, ids, accept) {
    var set = {}; ids.forEach(function (i) { set[i] = 1; });
    if (accept) { p.codings.forEach(function (c) { if (set[c.id]) delete c.ai; }); normalize(p); }
    else p.codings = p.codings.filter(function (c) { return !set[c.id]; });
    touch(p);
  }

  // text ranges of a source that belong to a node (code incl. children when deep), optionally per coder
  // deep: true = include child codes, false = this code only, undefined = include children when the code aggregates them
  function nodeIds(p, nodeId, kind, deep) {
    if (kind === 'case' || deep === false) return [nodeId];
    var c = byId(p.codes, nodeId);
    return [nodeId].concat(c && (deep === true || c.aggregate) ? descendants(p.codes, nodeId) : []);
  }
  function codingsOf(p, nodeId, opts) {
    opts = opts || {};
    var kind = opts.kind || 'code', ids = {};
    nodeIds(p, nodeId, kind, opts.deep).forEach(function (x) { ids[x] = 1; });
    return p.codings.filter(function (c) {
      return c.kind === kind && ids[c.code] && (!opts.src || c.src === opts.src) && (!opts.coder || (c.coder || '') === opts.coder) && (opts.ai || !c.ai);
    });
  }
  // { srcId: [[s,e], ...] } for text codings of a node
  function rangesOf(p, nodeId, opts) {
    var out = {};
    codingsOf(p, nodeId, opts).forEach(function (c) { if (c.s !== undefined) (out[c.src] = out[c.src] || []).push([c.s, c.e]); });
    Object.keys(out).forEach(function (k) { out[k] = union(out[k]); });
    return out;
  }
  function wholeSources(p, srcIds) { var o = {}; (srcIds || p.sources.map(function (s) { return s.id; })).forEach(function (id) { var s = byId(p.sources, id); if (s) o[id] = [[0, s.text.length]]; }); return o; }
  function mapOp(a, b, fn) {
    var out = {}, keys = {}; Object.keys(a).forEach(function (k) { keys[k] = 1; }); Object.keys(b).forEach(function (k) { keys[k] = 1; });
    Object.keys(keys).forEach(function (k) { var r = fn(a[k] || [], b[k] || []); if (r.length) out[k] = r; });
    return out;
  }
  var R = {
    and: function (a, b) { return mapOp(a, b, intersect); },
    or: function (a, b) { return mapOp(a, b, function (x, y) { return union(x.concat(y)); }); },
    not: function (a, b) { return mapOp(a, b, subtract); }
  };
  function refCount(ranges) { return Object.keys(ranges).reduce(function (a, k) { return a + ranges[k].length; }, 0); }

  // summary of a code: sources, references, coverage, words; regions/media counted as references
  function codeStats(p, nodeId, kind, deep) {
    var cs = codingsOf(p, nodeId, { kind: kind || 'code', deep: deep }), srcs = {}, refs = 0, chars = 0;
    var ranges = {};
    cs.forEach(function (c) { srcs[c.src] = 1; if (c.s !== undefined) (ranges[c.src] = ranges[c.src] || []).push([c.s, c.e]); else refs++; });
    Object.keys(ranges).forEach(function (k) { var u = union(ranges[k]); refs += u.length; chars += totalLen(u); });
    return { sources: Object.keys(srcs).length, refs: refs, chars: chars };
  }
  function coverage(p, srcId, nodeId, kind) {
    var s = byId(p.sources, srcId); if (!s || !s.text.length) return 0;
    var r = rangesOf(p, nodeId, { kind: kind, src: srcId })[srcId] || [];
    return totalLen(r) / s.text.length;
  }

  // ------------------------------------------------------------------ cases & attributes
  // ranges belonging to cases; cases usually code whole sources
  function caseRanges(p, caseId) { return rangesOf(p, caseId, { kind: 'case' }); }
  function casesOfSource(p, srcId) {
    var ids = {}; p.codings.forEach(function (c) { if (c.kind === 'case' && c.src === srcId) ids[c.code] = 1; });
    return Object.keys(ids).map(function (id) { return byId(p.cases, id); }).filter(Boolean);
  }
  function assignCase(p, srcId, caseId) {
    var s = byId(p.sources, srcId); if (!s) return;
    if (p.codings.some(function (c) { return c.kind === 'case' && c.code === caseId && c.src === srcId && c.s === 0 && c.e >= s.text.length; })) return;
    if (s.text.length) code(p, { kind: 'case', code: caseId, src: srcId, s: 0, e: s.text.length, coder: '' });
    else code(p, { kind: 'case', code: caseId, src: srcId, t0: 0, t1: s.duration || 0, coder: '' });
  }
  // condition: { attr, op: '='|'!='|'<'|'>'|'<='|'>='|'contains', value }
  function caseMatches(k, cond) {
    var v = k.attrs[cond.attr]; v = v === undefined || v === null ? '' : String(v);
    var w = String(cond.value === undefined ? '' : cond.value), nv = parseFloat(v.replace(',', '.')), nw = parseFloat(w.replace(',', '.'));
    switch (cond.op) {
      case '!=': return v !== w;
      case '<': return nv < nw; case '>': return nv > nw; case '<=': return nv <= nw; case '>=': return nv >= nw;
      case 'contains': return v.toLowerCase().indexOf(w.toLowerCase()) >= 0;
      default: return v === w;
    }
  }
  function casesWhere(p, conds, mode) {
    conds = (conds || []).filter(function (c) { return c && c.attr; });
    if (!conds.length) return p.cases.slice();
    return p.cases.filter(function (k) { return mode === 'any' ? conds.some(function (c) { return caseMatches(k, c); }) : conds.every(function (c) { return caseMatches(k, c); }); });
  }
  // ranges of all cases in a list (scope filter for queries)
  function scopeOfCases(p, cases) {
    var out = {}; cases.forEach(function (k) { out = R.or(out, caseRanges(p, k.id)); }); return out;
  }

  // ------------------------------------------------------------------ media helpers
  function timeAt(src, pos) {
    var g = (src.segments || []).filter(function (x) { return pos >= x.s && pos < x.e; })[0];
    if (!g) return null;
    var f = g.e > g.s ? (pos - g.s) / (g.e - g.s) : 0; return g.t0 + f * ((g.t1 || g.t0) - g.t0);
  }
  function fmtTime(sec) {
    sec = Math.max(0, Number(sec) || 0); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = Math.floor(sec % 60);
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function parseTime(str) {
    var m = String(str).trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[.,](\d+))?$/); if (!m) return null;
    return (Number(m[1] || 0) * 3600) + Number(m[2]) * 60 + Number(m[3]) + (m[4] ? Number('0.' + m[4]) : 0);
  }
  // build source text and segments from transcript rows [{t0, t1, speaker, text}]
  function transcriptToText(rows) {
    var text = '', segs = [];
    rows.forEach(function (r) {
      var line = (r.speaker ? r.speaker + ': ' : '') + String(r.text || '').replace(/\s*\n\s*/g, ' ').trim();
      if (!line) return;
      if (text) text += '\n';
      var s = text.length; text += line;
      segs.push({ s: s, e: text.length, t0: +r.t0 || 0, t1: r.t1 === undefined || r.t1 === null ? +r.t0 || 0 : +r.t1, speaker: r.speaker || '' });
    });
    for (var i = 0; i < segs.length; i++) if (!(segs[i].t1 > segs[i].t0) && segs[i + 1]) segs[i].t1 = segs[i + 1].t0;
    return { text: text, segments: segs };
  }
  function textToTranscript(src) {
    return (src.segments || []).map(function (g) {
      var line = src.text.slice(g.s, g.e), sp = g.speaker && line.indexOf(g.speaker + ': ') === 0 ? g.speaker : '';
      return { t0: g.t0, t1: g.t1, speaker: sp, text: sp ? line.slice(sp.length + 2) : line };
    });
  }

  // ------------------------------------------------------------------ memos, annotations, links, sets
  function addMemo(p, name, text, linked) {
    var m = { id: uid('m'), name: String(name || 'Memo').slice(0, 200), text: String(text || ''), linked: linked || null, folder: '', createdAt: now(), updatedAt: now() };
    p.memos.push(m); log(p, 'memo.add', m.name); return m;
  }
  function addAnnotation(p, srcId, s, e, text) {
    var a = { id: uid('n'), src: srcId, s: s, e: e, text: String(text || ''), coder: p.currentCoder, at: now() };
    p.annotations.push(a); touch(p); return a;
  }
  function addLink(p, srcId, s, e, to, note) {
    var l = { id: uid('l'), src: srcId, s: s, e: e, to: to, note: note || '' }; p.links.push(l); touch(p); return l;
  }
  function addRelation(p, from, to, label, dir) {
    var r = { id: uid('rel'), from: from, to: to, label: String(label || 'berhubungan dengan'), dir: dir || '->' }; p.relations.push(r); touch(p); return r;
  }
  function addSet(p, name, items) { var s = { id: uid('set'), name: String(name || 'Set'), items: items || [] }; p.sets.push(s); touch(p); return s; }
  function itemName(p, ref) {
    if (!ref) return '';
    var list = { source: p.sources, code: p.codes, case: p.cases, memo: p.memos, set: p.sets }[ref.type] || [], x = byId(list, ref.id);
    return x ? (ref.type === 'code' ? codePath(p, x.id) : x.name) : '';
  }

  // ------------------------------------------------------------------ inter-coder
  function addCoder(p, name) {
    var c = { id: uid('u'), name: String(name || 'Peneliti').slice(0, 80), color: PALETTE[p.coders.length % PALETTE.length] };
    p.coders.push(c); touch(p); return c;
  }
  // merge another project into this one (team work): sources matched by name+length, codes by path, cases by name
  function mergeProject(p, other) {
    other = upgrade(clone(other));
    var srcMap = {}, codeMap = {}, caseMap = {}, coderMap = {}, stats = { sources: 0, codes: 0, codings: 0, cases: 0, memos: 0 };
    other.coders.forEach(function (oc) {
      var m = p.coders.filter(function (c) { return c.name.toLowerCase() === oc.name.toLowerCase(); })[0];
      if (!m) { m = addCoder(p, oc.name); }
      coderMap[oc.id] = m.id;
    });
    other.sources.forEach(function (os) {
      var m = p.sources.filter(function (s) { return s.name === os.name && s.text.length === os.text.length; })[0];
      if (!m) { var c = clone(os); c.id = uid('s'); p.sources.push(c); m = c; stats.sources++; }
      srcMap[os.id] = m.id;
    });
    function codeFor(oid) {
      if (codeMap[oid]) return codeMap[oid];
      var oc = byId(other.codes, oid); if (!oc) return null;
      var parent = oc.parent ? codeFor(oc.parent) : '';
      var m = findCode(p, oc.name, parent || '');
      if (!m) { m = addCode(p, oc.name, parent, { desc: oc.desc, color: oc.color }); stats.codes++; }
      codeMap[oid] = m.id; return m.id;
    }
    other.codes.forEach(function (c) { codeFor(c.id); });
    other.cases.forEach(function (ok) {
      var m = findCase(p, ok.name);
      if (!m) { m = addCase(p, ok.name, '', clone(ok.attrs)); stats.cases++; }
      caseMap[ok.id] = m.id;
    });
    other.codings.forEach(function (oc) {
      var c = clone(oc); c.id = uid('r'); c.src = srcMap[oc.src]; c.code = oc.kind === 'case' ? caseMap[oc.code] : codeMap[oc.code];
      c.coder = oc.coder ? (coderMap[oc.coder] || oc.coder) : '';
      if (!c.src || !c.code) return;
      if (p.codings.some(function (x) { return x.kind === c.kind && x.code === c.code && x.src === c.src && x.s === c.s && x.e === c.e && (x.coder || '') === (c.coder || ''); })) return;
      p.codings.push(c); stats.codings++;
    });
    other.memos.forEach(function (m) { var c = clone(m); c.id = uid('m'); c.linked = null; p.memos.push(c); stats.memos++; });
    normalize(p); log(p, 'project.merge', other.name);
    return stats;
  }

  // ------------------------------------------------------------------ export helpers
  function codedSegments(p, opts) {
    opts = opts || {};
    var out = [];
    p.codings.forEach(function (c) {
      if (c.kind !== 'code' || (c.ai && !opts.ai)) return;
      var s = byId(p.sources, c.src), k = byId(p.codes, c.code); if (!s || !k) return;
      var cases = casesOfSource(p, s.id).map(function (x) { return x.name; }).join('; ');
      out.push({ code: codePath(p, k.id), source: s.name, cases: cases, coder: (byId(p.coders, c.coder) || {}).name || '',
        start: c.s === undefined ? '' : c.s, end: c.e === undefined ? '' : c.e, time: c.t0 !== undefined ? fmtTime(c.t0) + '–' + fmtTime(c.t1) : (c.s !== undefined && s.segments ? fmtTime(timeAt(s, c.s) || 0) : ''),
        region: c.r ? 'p' + (c.r.page + 1) + ' ' + [c.r.x, c.r.y, c.r.w, c.r.h].map(function (v) { return v.toFixed(3); }).join(',') : '',
        text: c.s !== undefined ? s.text.slice(c.s, c.e) : '' });
    });
    return out;
  }
  function stats(p) {
    return { sources: p.sources.length, codes: p.codes.length, cases: p.cases.length, codings: p.codings.filter(function (c) { return c.kind === 'code' && !c.ai; }).length,
      memos: p.memos.length, words: p.sources.reduce(function (a, s) { return a + (s.words || 0); }, 0),
      media: p.sources.reduce(function (a, s) { return a + (s.kind === 'media' ? (s.duration || 0) : 0); }, 0) };
  }

  P.core = {
    FORMAT: FORMAT, VERSION: FORMAT_VERSION, PALETTE: PALETTE, uid: uid, byId: byId, clone: clone, countWords: countWords,
    newProject: newProject, upgrade: upgrade, log: log, touch: touch,
    addSource: addSource, removeSource: removeSource, editSourceText: editSourceText, paragraphs: paragraphs, sentences: sentences,
    addCode: addCode, findCode: findCode, ensureCode: ensureCode, children: children, descendants: descendants, codePath: codePath,
    moveCode: moveCode, removeCode: removeCode, mergeCode: mergeCode,
    addCase: addCase, findCase: findCase, removeCase: removeCase, addClassification: addClassification, attrById: attrById, allAttrs: allAttrs, attrValues: attrValues,
    union: union, intersect: intersect, subtract: subtract, totalLen: totalLen, overlaps: overlaps, R: R, refCount: refCount, wholeSources: wholeSources,
    code: code, uncode: uncode, normalize: normalize, removeCoding: removeCoding, acceptAI: acceptAI,
    codingsOf: codingsOf, rangesOf: rangesOf, codeStats: codeStats, coverage: coverage,
    caseRanges: caseRanges, casesOfSource: casesOfSource, assignCase: assignCase, caseMatches: caseMatches, casesWhere: casesWhere, scopeOfCases: scopeOfCases,
    timeAt: timeAt, fmtTime: fmtTime, parseTime: parseTime, transcriptToText: transcriptToText, textToTranscript: textToTranscript,
    addMemo: addMemo, addAnnotation: addAnnotation, addLink: addLink, addRelation: addRelation, addSet: addSet, itemName: itemName,
    addCoder: addCoder, mergeProject: mergeProject, codedSegments: codedSegments, stats: stats
  };
})(PJQ);
if (typeof module !== 'undefined' && module.exports) module.exports = PJQ;
