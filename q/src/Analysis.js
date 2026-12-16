/*
 * Primajana Q: queries and quantitative summaries of qualitative coding.
 *   coding query, matrix coding, crosstab, compound query, group query, co-occurrence,
 *   coding comparison (agreement %, Cohen's kappa), Krippendorff's alpha, cluster analysis,
 *   framework matrix, and local autocoding (structure, speaker, themes, sentiment, pattern-based).
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  var C = function () { return P.core; }, T = function () { return P.text; };

  // ------------------------------------------------------------------ scope helpers
  // scope: { sources: [ids] | null, folder: '' , cases: [conds], caseMode: 'all'|'any', set: setId }
  function scopeSources(p, scope) {
    scope = scope || {};
    var list = p.sources;
    if (scope.sources && scope.sources.length) list = list.filter(function (s) { return scope.sources.indexOf(s.id) >= 0; });
    if (scope.folder) list = list.filter(function (s) { return (s.folder || '') === scope.folder; });
    if (scope.set) { var st = C().byId(p.sets, scope.set); if (st) { var ids = st.items.filter(function (i) { return i.type === 'source'; }).map(function (i) { return i.id; }); list = list.filter(function (s) { return ids.indexOf(s.id) >= 0; }); } }
    return list;
  }
  // ranges allowed by the scope (whole sources, restricted to cases matching attribute conditions when given)
  function scopeRanges(p, scope) {
    var srcs = scopeSources(p, scope), base = C().wholeSources(p, srcs.map(function (s) { return s.id; }));
    if (scope && scope.cases && scope.cases.filter(function (c) { return c && c.attr; }).length) {
      base = C().R.and(base, C().scopeOfCases(p, C().casesWhere(p, scope.cases, scope.caseMode)));
    }
    return base;
  }
  function restrict(ranges, scope) { return C().R.and(ranges, scope); }

  // ------------------------------------------------------------------ coding query
  // items: [{ code, kind: 'code'|'case', op: 'AND'|'OR'|'NOT' }], near: { type: 'intersect'|'overlap'|'words'|'paragraph'|'source', n }
  function expand(p, ranges, how) {
    if (!how || how === 'intersect' || how === 'overlap') return ranges;
    var out = {};
    Object.keys(ranges).forEach(function (sid) {
      var src = C().byId(p.sources, sid); if (!src) return;
      out[sid] = C().union(ranges[sid].map(function (r) {
        if (how.type === 'source') return [0, src.text.length];
        if (how.type === 'paragraph') { var s = r[0], e = r[1]; while (s > 0 && src.text[s - 1] !== '\n') s--; while (e < src.text.length && src.text[e] !== '\n') e++; return [s, e]; }
        if (how.type === 'words') {
          var toks = T().tokens(src.text), a = 0, b = toks.length - 1, n = how.n || 5;
          for (var i = 0; i < toks.length; i++) { if (toks[i].e > r[0]) { a = Math.max(0, i - n); break; } }
          for (var j = toks.length - 1; j >= 0; j--) { if (toks[j].s < r[1]) { b = Math.min(toks.length - 1, j + n); break; } }
          return toks.length ? [Math.min(r[0], toks[a].s), Math.max(r[1], toks[b].e)] : r;
        }
        return r;
      }));
    });
    return out;
  }
  function codingQuery(p, items, opts) {
    opts = opts || {};
    var scope = scopeRanges(p, opts.scope), near = opts.near || { type: 'intersect' }, res = null;
    items.filter(function (it) { return it && it.code; }).forEach(function (it, i) {
      var r = restrict(C().rangesOf(p, it.code, { kind: it.kind || 'code', deep: opts.deep, coder: opts.coder }), scope);
      if (i === 0 || res === null) { res = it.op === 'NOT' ? C().R.not(scope, r) : r; return; }
      if (it.op === 'OR') res = C().R.or(res, r);
      else if (it.op === 'NOT') res = C().R.not(res, r);
      else if (near.type === 'overlap') {
        var out = {};
        Object.keys(res).forEach(function (sid) { var keep = (res[sid] || []).filter(function (x) { return (r[sid] || []).some(function (y) { return C().overlaps(x, y); }); }); if (keep.length) out[sid] = keep; });
        res = out;
      } else if (near.type === 'intersect') res = C().R.and(res, r);
      else {
        // NEAR: keep segments of both sides whose neighbourhood (n words, paragraph or source) touches the other side
        var out2 = {};
        Object.keys(res).forEach(function (sid) {
          if (!r[sid]) return;
          var one = {}; var A = res[sid], B = r[sid];
          var keepA = A.filter(function (x) { one[sid] = [x]; var ex = expand(p, one, near)[sid][0]; return B.some(function (y) { return C().overlaps(ex, y); }); });
          var keepB = B.filter(function (y) { one[sid] = [y]; var ey = expand(p, one, near)[sid][0]; return keepA.some(function (x) { return C().overlaps(ey, x); }); });
          if (keepA.length) out2[sid] = C().union(keepA.concat(keepB));
        });
        res = out2;
      }
    });
    return res || {};
  }

  // ------------------------------------------------------------------ cells
  // count measures for a range map: refs (segments), sources, cases, words, chars
  function measure(p, ranges, what) {
    var keys = Object.keys(ranges);
    switch (what) {
      case 'sources': return keys.length;
      case 'chars': return keys.reduce(function (a, k) { return a + C().totalLen(ranges[k]); }, 0);
      case 'words': return keys.reduce(function (a, k) { var s = C().byId(p.sources, k); return a + ranges[k].reduce(function (b, r) { return b + T().tokens(s.text, r[0], r[1]).length; }, 0); }, 0);
      case 'cases': {
        var n = 0; p.cases.forEach(function (k) { var cr = C().caseRanges(p, k.id); if (Object.keys(C().R.and(cr, ranges)).length) n++; }); return n;
      }
      default: return C().refCount(ranges);
    }
  }
  // column/row specification: { type: 'code'|'case'|'attr'|'source'|'set', id, value }
  function axisRanges(p, ax, opts) {
    if (ax.type === 'code') return C().rangesOf(p, ax.id, { deep: opts.deep, coder: opts.coder });
    if (ax.type === 'case') return C().caseRanges(p, ax.id);
    if (ax.type === 'attr') return C().scopeOfCases(p, p.cases.filter(function (k) { return String(k.attrs[ax.id] === undefined ? '' : k.attrs[ax.id]) === String(ax.value); }));
    if (ax.type === 'source') return C().wholeSources(p, [ax.id]);
    if (ax.type === 'set') { var st = C().byId(p.sets, ax.id); return C().wholeSources(p, st ? st.items.filter(function (i) { return i.type === 'source'; }).map(function (i) { return i.id; }) : []); }
    return {};
  }
  function axisLabel(p, ax) {
    if (ax.label) return ax.label;
    if (ax.type === 'code') return C().codePath(p, ax.id);
    if (ax.type === 'attr') { var a = C().attrById(p, ax.id); return (a ? a.name : '') + ' = ' + ax.value; }
    return C().itemName(p, { type: ax.type, id: ax.id });
  }
  // matrix coding query: rows × cols; cell = measure(rows AND cols)
  function matrix(p, rows, cols, opts) {
    opts = opts || {};
    var scope = scopeRanges(p, opts.scope), what = opts.measure || 'refs';
    var rr = rows.map(function (r) { return restrict(axisRanges(p, r, opts), scope); }), cr = cols.map(function (c) { return restrict(axisRanges(p, c, opts), scope); });
    var cells = rr.map(function (a) { return cr.map(function (b) { return measure(p, opts.near && opts.near.type === 'overlap' ? overlapping(a, b) : C().R.and(a, b), what); }); });
    var ranges = rr.map(function (a) { return cr.map(function (b) { return C().R.and(a, b); }); });
    return { rows: rows.map(function (r) { return axisLabel(p, r); }), cols: cols.map(function (c) { return axisLabel(p, c); }), cells: cells, ranges: ranges, measure: what,
      rowTotals: cells.map(function (r) { return r.reduce(function (a, b) { return a + b; }, 0); }), colTotals: cols.map(function (c, j) { return cells.reduce(function (a, r) { return a + r[j]; }, 0); }) };
  }
  function overlapping(a, b) {
    var out = {};
    Object.keys(a).forEach(function (k) { var keep = a[k].filter(function (x) { return (b[k] || []).some(function (y) { return C().overlaps(x, y); }); }); if (keep.length) out[k] = keep; });
    return out;
  }
  // code co-occurrence (codes × codes, overlapping references, or same source)
  function cooccurrence(p, codeIds, opts) {
    opts = opts || {};
    var unit = opts.unit || 'overlap', rs = codeIds.map(function (id) { return C().rangesOf(p, id, { deep: opts.deep }); });
    var m = codeIds.map(function (a, i) {
      return codeIds.map(function (b, j) {
        if (unit === 'source') return Object.keys(rs[i]).filter(function (k) { return rs[j][k]; }).length;
        if (unit === 'paragraph') {
          var n = 0; Object.keys(rs[i]).forEach(function (k) { if (!rs[j][k]) return; var src = C().byId(p.sources, k); C().paragraphs(src.text).forEach(function (pr) { if (rs[i][k].some(function (x) { return C().overlaps(x, pr); }) && rs[j][k].some(function (x) { return C().overlaps(x, pr); })) n++; }); }); return n;
        }
        return C().refCount(i === j ? rs[i] : overlapping(rs[i], rs[j]));
      });
    });
    return { labels: codeIds.map(function (id) { return C().codePath(p, id); }), ids: codeIds, matrix: m };
  }
  // crosstab: codes × attribute values; cell = number of cases (or refs) per value
  function crosstab(p, codeIds, attrId, opts) {
    opts = opts || {};
    var values = C().attrValues(p, attrId), what = opts.measure || 'cases';
    var groups = values.map(function (v) { return p.cases.filter(function (k) { return String(k.attrs[attrId] === undefined ? '' : k.attrs[attrId]) === v; }); });
    var cells = codeIds.map(function (cid) {
      var cr = C().rangesOf(p, cid, { deep: opts.deep });
      return groups.map(function (g) {
        if (what === 'cases') return g.filter(function (k) { return Object.keys(C().R.and(C().caseRanges(p, k.id), cr)).length; }).length;
        return measure(p, C().R.and(cr, C().scopeOfCases(p, g)), what);
      });
    });
    var n = groups.map(function (g) { return g.length; });
    return { rows: codeIds.map(function (id) { return C().codePath(p, id); }), cols: values, cells: cells, n: n, measure: what };
  }
  // group query: what is linked to each code
  function groupQuery(p, codeIds, opts) {
    opts = opts || {};
    return codeIds.map(function (id) {
      var r = C().rangesOf(p, id, { deep: opts.deep }), srcs = Object.keys(r).map(function (k) { return C().byId(p.sources, k); }).filter(Boolean);
      var cases = p.cases.filter(function (k) { return Object.keys(C().R.and(C().caseRanges(p, k.id), r)).length; });
      var co = p.codes.filter(function (c) { return c.id !== id && Object.keys(overlapping(C().rangesOf(p, c.id, { deep: false }), r)).length; });
      var memos = p.memos.filter(function (m) { return m.linked && m.linked.type === 'code' && m.linked.id === id; });
      var rel = p.relations.filter(function (x) { return (x.from.type === 'code' && x.from.id === id) || (x.to.type === 'code' && x.to.id === id); });
      return { id: id, name: C().codePath(p, id), sources: srcs, cases: cases, codes: co, memos: memos, relations: rel };
    });
  }
  // compound query: text search combined with a code
  function compound(p, query, codeId, op, opts) {
    opts = opts || {};
    var scope = scopeRanges(p, opts.scope), srcs = scopeSources(p, opts.scope);
    var s = T().search(srcs, query, { stem: opts.stem, spread: opts.spread || { type: 'sentence' }, synonyms: opts.synonyms });
    var hits = restrict(s.hits, scope), cr = restrict(C().rangesOf(p, codeId, { deep: opts.deep }), scope);
    if (op === 'NOT') return C().R.not(hits, cr);
    if (op === 'OVERLAP') return overlapping(hits, cr);
    return C().R.and(hits, cr);
  }

  // ------------------------------------------------------------------ inter-coder agreement
  // For one code and one source with text length N: a = both coded, b = A only, c = B only, d = neither (characters).
  function kappaCounts(a, b, c, d) {
    var n = a + b + c + d; if (!n) return { agree: 1, kappa: 1, po: 1, pe: 1 };
    var po = (a + d) / n, pe = ((a + b) * (a + c) + (c + d) * (b + d)) / (n * n);
    var kappa = pe >= 1 ? 1 : (po - pe) / (1 - pe);
    return { agree: po, kappa: kappa, po: po, pe: pe, a: a, b: b, c: c, d: d, n: n };
  }
  function charRanges(p, codeId, srcId, coder, deep) { return C().rangesOf(p, codeId, { src: srcId, coder: coder, deep: deep })[srcId] || []; }
  // unit: 'char' (NVivo) or 'paragraph' (a paragraph counts as coded when any of it is coded)
  function compare(p, coderA, coderB, codeIds, opts) {
    opts = opts || {};
    var unit = opts.unit || 'char', srcs = scopeSources(p, opts.scope).filter(function (s) { return s.text.length; }), rows = [];
    codeIds.forEach(function (cid) {
      srcs.forEach(function (s) {
        var A = charRanges(p, cid, s.id, coderA, opts.deep), B = charRanges(p, cid, s.id, coderB, opts.deep);
        if (!A.length && !B.length && !opts.includeEmpty) return;
        var a, b, c, d;
        if (unit === 'paragraph') {
          a = b = c = d = 0;
          C().paragraphs(s.text).forEach(function (pr) {
            var x = A.some(function (r) { return C().overlaps(r, pr); }), y = B.some(function (r) { return C().overlaps(r, pr); });
            if (x && y) a++; else if (x) b++; else if (y) c++; else d++;
          });
        } else {
          a = C().totalLen(C().intersect(A, B)); var la = C().totalLen(A), lb = C().totalLen(B);
          b = la - a; c = lb - a; d = s.text.length - a - b - c;
        }
        var k = kappaCounts(a, b, c, d);
        rows.push({ code: cid, codeName: C().codePath(p, cid), src: s.id, srcName: s.name, size: unit === 'paragraph' ? a + b + c + d : s.text.length,
          agree: k.agree, kappa: k.kappa, a: a, b: b, c: c, d: d, aPct: k.n ? (a + b) / k.n : 0, bPct: k.n ? (a + c) / k.n : 0 });
      });
    });
    // summary per code: mean kappa weighted by source size (NVivo offers both; both are reported)
    var per = {};
    rows.forEach(function (r) { var g = per[r.code] = per[r.code] || { code: r.code, codeName: r.codeName, a: 0, b: 0, c: 0, d: 0, kw: 0, w: 0, k: 0, n: 0 }; g.a += r.a; g.b += r.b; g.c += r.c; g.d += r.d; g.kw += r.kappa * r.size; g.w += r.size; g.k += r.kappa; g.n++; });
    var summary = Object.keys(per).map(function (k) {
      var g = per[k], pooled = kappaCounts(g.a, g.b, g.c, g.d);
      return { code: g.code, codeName: g.codeName, sources: g.n, kappaMean: g.k / g.n, kappaWeighted: g.w ? g.kw / g.w : 0, kappaPooled: pooled.kappa, agree: pooled.agree };
    });
    return { rows: rows, summary: summary, unit: unit };
  }
  // Landis & Koch (1977) labels
  function kappaLabel(k) { return k < 0 ? 'poor' : k <= 0.2 ? 'slight' : k <= 0.4 ? 'fair' : k <= 0.6 ? 'moderate' : k <= 0.8 ? 'substantial' : 'almost'; }

  // Krippendorff's alpha (nominal) from units with weights: units = [{ w, values: [v or null per coder] }]
  function alphaNominal(units) {
    var o = {}, cats = {};
    units.forEach(function (u) {
      var vals = u.values.filter(function (v) { return v !== null && v !== undefined; }), m = vals.length; if (m < 2) return;
      for (var i = 0; i < m; i++) for (var j = 0; j < m; j++) {
        if (i === j) continue;
        var k = vals[i] + '\u0001' + vals[j]; o[k] = (o[k] || 0) + (u.w || 1) / (m - 1); cats[vals[i]] = 1;
      }
    });
    var cl = Object.keys(cats), nc = {}, n = 0;
    cl.forEach(function (c) { nc[c] = 0; cl.forEach(function (k) { nc[c] += o[c + '\u0001' + k] || 0; }); n += nc[c]; });
    if (n <= 1) return NaN;
    var dObs = 0, dExp = 0;
    cl.forEach(function (c) { cl.forEach(function (k) { if (c !== k) { dObs += o[c + '\u0001' + k] || 0; dExp += nc[c] * nc[k]; } }); });
    if (!dExp) return 1;
    return 1 - (n - 1) * dObs / dExp;
  }
  // alpha for one code across coders on character units (merged into runs) or paragraph units
  function alphaForCode(p, codeId, coderIds, opts) {
    opts = opts || {};
    var units = [], srcs = scopeSources(p, opts.scope).filter(function (s) { return s.text.length; });
    srcs.forEach(function (s) {
      var rs = coderIds.map(function (u) { return charRanges(p, codeId, s.id, u, opts.deep); });
      if (!opts.includeEmpty && !rs.some(function (r) { return r.length; })) return;
      if (opts.unit === 'paragraph') {
        C().paragraphs(s.text).forEach(function (pr) { units.push({ w: 1, values: rs.map(function (r) { return r.some(function (x) { return C().overlaps(x, pr); }) ? 1 : 0; }) }); });
        return;
      }
      var cuts = { 0: 1 }; cuts[s.text.length] = 1;
      rs.forEach(function (r) { r.forEach(function (x) { cuts[x[0]] = 1; cuts[x[1]] = 1; }); });
      var pts = Object.keys(cuts).map(Number).sort(function (a, b) { return a - b; });
      for (var i = 0; i + 1 < pts.length; i++) {
        var a = pts[i], b = pts[i + 1]; if (b <= a) continue;
        units.push({ w: b - a, values: rs.map(function (r) { return r.some(function (x) { return x[0] <= a && x[1] >= b; }) ? 1 : 0; }) });
      }
    });
    return { alpha: alphaNominal(units), units: units.length };
  }
  // Fleiss-free summary of agreement across many coders for a set of codes
  function alphaTable(p, codeIds, coderIds, opts) {
    return codeIds.map(function (cid) { var r = alphaForCode(p, cid, coderIds, opts); return { code: cid, codeName: C().codePath(p, cid), alpha: r.alpha, units: r.units }; });
  }

  // ------------------------------------------------------------------ cluster analysis
  function pearson(x, y) {
    var n = x.length, mx = 0, my = 0, i; for (i = 0; i < n; i++) { mx += x[i]; my += y[i]; } mx /= n; my /= n;
    var sxy = 0, sxx = 0, syy = 0; for (i = 0; i < n; i++) { var a = x[i] - mx, b = y[i] - my; sxy += a * b; sxx += a * a; syy += b * b; }
    return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
  }
  function jaccard(a, b) { var i = 0, u = 0; for (var k = 0; k < a.length; k++) { if (a[k] || b[k]) u++; if (a[k] && b[k]) i++; } return u ? i / u : 0; }
  function sorensen(a, b) { var i = 0, s = 0; for (var k = 0; k < a.length; k++) { if (a[k]) s++; if (b[k]) s++; if (a[k] && b[k]) i++; } return s ? 2 * i / s : 0; }
  // agglomerative clustering on a distance matrix; method: 'complete'|'average'|'single'; returns scipy-style linkage rows [i, j, dist, size]
  function linkage(D, method) {
    method = method || 'complete';
    var n = D.length, active = {}, size = {}, dist = {}, i, j, Z = [];
    for (i = 0; i < n; i++) { active[i] = 1; size[i] = 1; }
    function key(a, b) { return a < b ? a + ',' + b : b + ',' + a; }
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) dist[key(i, j)] = D[i][j];
    var next = n;
    while (Object.keys(active).length > 1) {
      var ids = Object.keys(active).map(Number), best = Infinity, bi = -1, bj = -1;
      for (i = 0; i < ids.length; i++) for (j = i + 1; j < ids.length; j++) { var d = dist[key(ids[i], ids[j])]; if (d < best - 1e-12) { best = d; bi = ids[i]; bj = ids[j]; } }
      var a = Math.min(bi, bj), b = Math.max(bi, bj);
      Z.push([a, b, best, size[a] + size[b]]);
      ids.forEach(function (k) {
        if (k === a || k === b) return;
        var da = dist[key(a, k)], db = dist[key(b, k)], nd;
        if (method === 'single') nd = Math.min(da, db); else if (method === 'average') nd = (da * size[a] + db * size[b]) / (size[a] + size[b]); else nd = Math.max(da, db);
        dist[key(next, k)] = nd;
      });
      size[next] = size[a] + size[b]; delete active[a]; delete active[b]; active[next] = 1; next++;
    }
    return Z;
  }
  // items: codes or sources; similarity: 'words' (Pearson on word frequencies), 'coding' (Jaccard/Sørensen on coding), 'attributes'
  function cluster(p, items, opts) {
    opts = opts || {};
    var sim = opts.similarity || 'words', vecs;
    if (sim === 'words') {
      var texts = items.map(function (it) {
        if (it.type === 'source') { var s = C().byId(p.sources, it.id); return [s]; }
        var r = C().rangesOf(p, it.id, { deep: opts.deep }); return Object.keys(r).map(function (k) { return { src: C().byId(p.sources, k), r: r[k] }; });
      });
      var vocab = {}, counts = texts.map(function (parts) {
        var c = {};
        parts.forEach(function (x) {
          var src = x.src || x, rs = x.r || [[0, src.text.length]], lang = T().detectLang(src.text);
          rs.forEach(function (rg) { T().tokens(src.text, rg[0], rg[1]).forEach(function (t) { if (t.w.length < 3 || T().isStop(t.w)) return; var w = T().stem(t.w, lang); c[w] = (c[w] || 0) + 1; vocab[w] = 1; }); });
        });
        return c;
      });
      var vw = Object.keys(vocab); vecs = counts.map(function (c) { return vw.map(function (w) { return c[w] || 0; }); });
    } else if (sim === 'coding') {
      // binary vector over (source, paragraph) units where each item is coded / each code applied
      var units = []; p.sources.forEach(function (s) { C().paragraphs(s.text).forEach(function (pr) { units.push({ src: s.id, r: pr }); }); if (!s.text.length) units.push({ src: s.id, r: [0, 0], whole: 1 }); });
      vecs = items.map(function (it) {
        if (it.type === 'source') {
          var codes = p.codes.map(function (c) { return C().rangesOf(p, c.id, { src: it.id, deep: false })[it.id] ? 1 : 0; }); return codes;
        }
        var r = C().rangesOf(p, it.id, { deep: opts.deep }), cs = C().codingsOf(p, it.id, { deep: opts.deep });
        return units.map(function (u) { if (u.whole) return cs.some(function (c) { return c.src === u.src; }) ? 1 : 0; return (r[u.src] || []).some(function (x) { return C().overlaps(x, u.r); }) ? 1 : 0; });
      });
    } else {
      var attrs = C().allAttrs(p);
      vecs = items.map(function (it) {
        var r = it.type === 'code' ? C().rangesOf(p, it.id, { deep: opts.deep }) : C().wholeSources(p, [it.id]), v = [];
        attrs.forEach(function (a) { C().attrValues(p, a.id).forEach(function (val) { v.push(p.cases.some(function (k) { return String(k.attrs[a.id]) === val && Object.keys(C().R.and(C().caseRanges(p, k.id), r)).length; }) ? 1 : 0); }); });
        return v;
      });
    }
    var metric = opts.metric || (sim === 'words' ? 'pearson' : 'jaccard');
    var S = vecs.map(function (a) { return vecs.map(function (b) { return metric === 'pearson' ? pearson(a, b) : metric === 'sorensen' ? sorensen(a, b) : jaccard(a, b); }); });
    var D = S.map(function (row, i) { return row.map(function (v, j) { return i === j ? 0 : (metric === 'pearson' ? (1 - v) / 2 : 1 - v); }); });
    var Z = linkage(D, opts.method || 'complete');
    return { labels: items.map(function (it) { return it.type === 'code' ? C().codePath(p, it.id) : C().itemName(p, it); }), items: items, sim: S, dist: D, linkage: Z, metric: metric };
  }
  // leaf order of a linkage (for dendrogram drawing)
  function leafOrder(Z, n) {
    function walk(k) { if (k < n) return [k]; var r = Z[k - n]; return walk(r[0]).concat(walk(r[1])); }
    return Z.length ? walk(n + Z.length - 1) : (n ? [0] : []);
  }

  // ------------------------------------------------------------------ framework matrix
  function frameworkCell(p, caseId, codeId, maxChars) {
    var r = C().R.and(C().caseRanges(p, caseId), C().rangesOf(p, codeId, { deep: true })), parts = [];
    Object.keys(r).forEach(function (sid) { var s = C().byId(p.sources, sid); r[sid].forEach(function (x) { parts.push(s.text.slice(x[0], x[1]).replace(/\s+/g, ' ').trim()); }); });
    var txt = parts.map(function (t) { return '“' + t + '”'; }).join(' ');
    return { refs: parts.length, text: maxChars && txt.length > maxChars ? txt.slice(0, maxChars - 1) + '…' : txt };
  }

  // ------------------------------------------------------------------ autocoding (local, no AI service)
  // by speaker: lines "Name: text" or transcript segments with speaker; creates cases or codes per speaker
  function speakers(src) {
    var out = {};
    if (src.segments && src.segments.some(function (g) { return g.speaker; })) src.segments.forEach(function (g) { if (g.speaker) (out[g.speaker] = out[g.speaker] || []).push([g.s, g.e]); });
    else {
      var re = /^([A-Za-zÀ-ÿ][\w .'-]{0,30}?)\s*:\s+/gm, m, lines = [];
      while ((m = re.exec(src.text))) lines.push({ name: m[1].trim(), s: m.index });
      lines.forEach(function (l, i) {
        var end = i + 1 < lines.length ? lines[i + 1].s : src.text.length;
        var e = end; while (e > l.s && /\s/.test(src.text[e - 1])) e--;
        (out[l.name] = out[l.name] || []).push([l.s, e]);
      });
      // keep only names used at least twice (real speakers, not "Catatan: ...")
      Object.keys(out).forEach(function (k) { if (out[k].length < 2) delete out[k]; });
    }
    return out;
  }
  function autocodeSpeakers(p, srcIds, target, parentId) {
    var made = 0;
    srcIds.forEach(function (sid) {
      var src = C().byId(p.sources, sid), sp = speakers(src);
      Object.keys(sp).forEach(function (name) {
        var nodeId, kind = 'code';
        if (target === 'case') { var k = C().findCase(p, name) || C().addCase(p, name); nodeId = k.id; kind = 'case'; }
        else nodeId = C().ensureCode(p, name, parentId || '', { auto: 'speaker' }).id;
        sp[name].forEach(function (r) { C().code(p, { kind: kind, code: nodeId, src: sid, s: r[0], e: r[1], coder: kind === 'case' ? '' : undefined }); made++; });
      });
    });
    return made;
  }
  // by structure: headings (source.paras entries [s, e, 'h1'|'h2'|...]) → the text under each heading
  function autocodeHeadings(p, srcIds, level, parentId) {
    var made = 0, lv = level || 1;
    srcIds.forEach(function (sid) {
      var src = C().byId(p.sources, sid), paras = (src.paras || []).filter(function (x) { return /^h\d$/.test(x[2] || ''); });
      paras.forEach(function (h, i) {
        var hl = Number(h[2].slice(1)); if (hl !== lv) return;
        var next = paras.slice(i + 1).filter(function (x) { return Number(x[2].slice(1)) <= hl; })[0], end = next ? next[0] : src.text.length;
        var name = src.text.slice(h[0], h[1]).trim().slice(0, 120); if (!name || end <= h[1]) return;
        var c = C().ensureCode(p, name, parentId || '', { auto: 'heading' });
        var s = h[1]; while (s < end && /\s/.test(src.text[s])) s++;
        if (end > s) { C().code(p, { code: c.id, src: sid, s: s, e: end }); made++; }
      });
    });
    return made;
  }
  // theme suggestions: noun-like key phrases ranked by frequency × spread; returns [{theme, sub: [{phrase, units: [{src, s, e}]}]}]
  function themes(p, srcIds, opts) {
    opts = opts || {};
    var unit = opts.unit || 'paragraph', maxThemes = opts.max || 12, phrases = {}, single = {};
    srcIds.forEach(function (sid) {
      var src = C().byId(p.sources, sid), lang = T().detectLang(src.text);
      (unit === 'sentence' ? C().sentences(src.text) : C().paragraphs(src.text)).forEach(function (u) {
        var lab = src.text.slice(u[0], u[1]).match(/^[^:\n]{1,32}:\s/), from = lab ? u[0] + lab[0].length : u[0];
        var toks = T().tokens(src.text, from, u[1]), seen = {}, run = [];
        function flush() {
          for (var a = 0; a < run.length; a++) for (var len = 1; len <= 3 && a + len <= run.length; len++) {
            var ph = run.slice(a, a + len), key = ph.map(function (t) { return t.st; }).join(' ');
            if (len > 1 && ph.some(function (t, x) { return ph.slice(x + 1).some(function (o) { return o.st === t.st; }); })) continue;
            if (len === 1 && run[a].w.length < 4) continue;
            if (seen[key]) continue; seen[key] = 1;
            var e = phrases[key] = phrases[key] || { key: key, forms: {}, units: [], len: len, head: ph[0].st };
            var form = ph.map(function (t) { return t.w; }).join(' '); e.forms[form] = (e.forms[form] || 0) + 1;
            e.units.push({ src: sid, s: u[0], e: u[1] });
            if (len === 1) single[key] = e;
          }
          run = [];
        }
        toks.forEach(function (t) { if (T().isStop(t.w) || t.w.length < 3 || /^\d/.test(t.w) || /^[a-z]{1,2}\d+$/.test(t.w)) flush(); else run.push({ w: t.w, st: T().stem(t.w, lang) }); });
        flush();
      });
    });
    var nUnits = 0; srcIds.forEach(function (sid) { var s = C().byId(p.sources, sid); nUnits += (unit === 'sentence' ? C().sentences(s.text) : C().paragraphs(s.text)).length; });
    function best(e) { return Object.keys(e.forms).sort(function (a, b) { return e.forms[b] - e.forms[a]; })[0]; }
    var cands = Object.keys(single).map(function (k) { return single[k]; }).filter(function (e) { return e.units.length >= (opts.minUnits || 2) && e.units.length < nUnits * 0.6; })
      .sort(function (a, b) { return b.units.length - a.units.length; }).slice(0, maxThemes);
    return cands.map(function (e) {
      var subs = Object.keys(phrases).map(function (k) { return phrases[k]; }).filter(function (x) { return x.len > 1 && x.key.split(' ').indexOf(e.key) >= 0 && x.units.length >= 2; })
        .sort(function (a, b) { return b.units.length - a.units.length || b.len - a.len; }).slice(0, 6);
      return { theme: best(e), units: e.units, sub: subs.map(function (x) { return { phrase: best(x), units: x.units }; }) };
    });
  }
  function applyThemes(p, list, parentName) {
    var parent = parentName ? C().ensureCode(p, parentName, '', { auto: 'theme' }) : null, made = 0;
    list.forEach(function (th) {
      var c = C().ensureCode(p, th.theme, parent ? parent.id : '', { auto: 'theme', aggregate: true });
      var subUnits = {};
      th.sub.forEach(function (s) {
        var sc = C().ensureCode(p, s.phrase, c.id, { auto: 'theme' });
        s.units.forEach(function (u) { C().code(p, { code: sc.id, src: u.src, s: u.s, e: u.e, ai: 1 }); subUnits[u.src + ':' + u.s] = 1; made++; });
      });
      th.units.forEach(function (u) { if (!subUnits[u.src + ':' + u.s]) { C().code(p, { code: c.id, src: u.src, s: u.s, e: u.e, ai: 1 }); made++; } });
    });
    return made;
  }
  var SENT_CODES = { '-2': 'sent.vneg', '-1': 'sent.neg', '1': 'sent.pos', '2': 'sent.vpos' };
  function autocodeSentiment(p, srcIds, opts, names) {
    opts = opts || {}; names = names || { root: 'Sentimen', '-2': 'Sangat negatif', '-1': 'Agak negatif', '1': 'Agak positif', '2': 'Sangat positif' };
    var root = C().ensureCode(p, names.root, '', { auto: 'sentiment', aggregate: true }), ids = {}, made = 0;
    ['-2', '-1', '1', '2'].forEach(function (k) { ids[k] = C().ensureCode(p, names[k], root.id, { auto: 'sentiment', color: { '-2': '#b3261e', '-1': '#e57373', '1': '#81c784', '2': '#2e7d32' }[k] }).id; });
    srcIds.forEach(function (sid) {
      var src = C().byId(p.sources, sid);
      T().sentiment(src, opts.unit || 'sentence', p.settings.sentimentLexicon).forEach(function (u) { if (u.cls) { C().code(p, { code: ids[String(u.cls)], src: sid, s: u.s, e: u.e, ai: opts.review ? 1 : 0 }); made++; } });
    });
    return made;
  }
  // pattern-based autocoding: multinomial naive Bayes per code, trained on coded vs uncoded paragraphs
  function patternSuggest(p, codeIds, srcIds, opts) {
    opts = opts || {};
    var all = p.sources.filter(function (s) { return s.text.length; }), out = [];
    function feats(text, s, e) { var lang = T().detectLang(text); return T().tokens(text, s, e).filter(function (t) { return t.w.length > 2 && !T().isStop(t.w); }).map(function (t) { return T().stem(t.w, lang); }); }
    var units = [];
    all.forEach(function (src) { C().paragraphs(src.text).forEach(function (pr) { units.push({ src: src.id, s: pr[0], e: pr[1], f: feats(src.text, pr[0], pr[1]) }); }); });
    codeIds.forEach(function (cid) {
      var r = C().rangesOf(p, cid, { deep: false }), pos = {}, neg = {}, np = 0, nn = 0, vocab = {}, tp = 0, tn = 0;
      units.forEach(function (u) {
        var coded = (r[u.src] || []).some(function (x) { return C().overlaps(x, [u.s, u.e]) && C().totalLen(C().intersect([x], [[u.s, u.e]])) >= (u.e - u.s) * 0.3; });
        u.coded = coded;
        if (coded) { np++; u.f.forEach(function (w) { pos[w] = (pos[w] || 0) + 1; vocab[w] = 1; tp++; }); }
        else { nn++; u.f.forEach(function (w) { neg[w] = (neg[w] || 0) + 1; vocab[w] = 1; tn++; }); }
      });
      if (np < (opts.minExamples || 2)) return;
      var V = Object.keys(vocab).length || 1, prior = Math.log(np / (np + nn)) - Math.log(nn / (np + nn));
      units.forEach(function (u) {
        if (u.coded || (srcIds && srcIds.indexOf(u.src) < 0) || !u.f.length) return;
        var llr = prior; u.f.forEach(function (w) { llr += Math.log(((pos[w] || 0) + 1) / (tp + V)) - Math.log(((neg[w] || 0) + 1) / (tn + V)); });
        var prob = 1 / (1 + Math.exp(-llr));
        if (prob >= (opts.threshold || 0.7)) out.push({ code: cid, src: u.src, s: u.s, e: u.e, prob: prob });
      });
    });
    return out.sort(function (a, b) { return b.prob - a.prob; });
  }

  P.analysis = {
    scopeSources: scopeSources, scopeRanges: scopeRanges, codingQuery: codingQuery, measure: measure, matrix: matrix, overlapping: overlapping,
    cooccurrence: cooccurrence, crosstab: crosstab, groupQuery: groupQuery, compound: compound, axisLabel: axisLabel,
    kappaCounts: kappaCounts, compare: compare, kappaLabel: kappaLabel, alphaNominal: alphaNominal, alphaForCode: alphaForCode, alphaTable: alphaTable,
    pearson: pearson, jaccard: jaccard, sorensen: sorensen, linkage: linkage, cluster: cluster, leafOrder: leafOrder,
    frameworkCell: frameworkCell, speakers: speakers, autocodeSpeakers: autocodeSpeakers, autocodeHeadings: autocodeHeadings,
    themes: themes, applyThemes: applyThemes, autocodeSentiment: autocodeSentiment, patternSuggest: patternSuggest, SENT_CODES: SENT_CODES
  };
})(PJQ);
if (typeof module !== 'undefined' && module.exports) module.exports = PJQ;
