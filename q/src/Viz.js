/*
 * Primajana Q: visualisations as dependency-free SVG strings.
 *   bars, word cloud, tree map, sunburst (hierarchy chart), dendrogram, heat map, network (co-occurrence),
 *   comparison diagram, word tree, sentiment bars, project map.
 * Every function returns an SVG string with inline colours so it can be copied, exported to PNG or put in Word.
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  var FONT = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif", INK = '#1f1b2d', MUTED = '#6b6480', GRID = '#ece9f3', ACC = '#5b3fb5';
  var PAL = ['#5b3fb5', '#d9534f', '#2a9d8f', '#e9a23b', '#3b7dd8', '#c2185b', '#5d8a3a', '#8d6e63', '#00897b', '#7b1fa2', '#f06292', '#0097a7', '#afb42b', '#5c6bc0', '#ff7043'];
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  var ctx = null;
  function textW(s, size, weight) {
    try {
      if (!ctx && typeof document !== 'undefined') ctx = document.createElement('canvas').getContext('2d');
      if (ctx) { ctx.font = (weight || 400) + ' ' + size + 'px ' + FONT; return ctx.measureText(String(s)).width; }
    } catch (e) { /* ignore */ }
    return String(s).length * size * 0.56;
  }
  function trunc(s, size, max) { s = String(s); if (textW(s, size) <= max) return s; while (s.length > 1 && textW(s + '…', size) > max) s = s.slice(0, -1); return s + '…'; }
  function svg(w, h, body, title) {
    return '<svg xmlns="http://www.w3.org/2000/svg" class="pjq-chart" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" font-family="' + FONT + '" role="img">' +
      (title ? '<title>' + esc(title) + '</title>' : '') + '<rect width="' + w + '" height="' + h + '" fill="#fff"/>' + body + '</svg>';
  }
  function titleEl(t, w) { return t ? '<text x="' + w / 2 + '" y="22" text-anchor="middle" font-size="15" font-weight="600" fill="' + INK + '">' + esc(t) + '</text>' : ''; }
  function shade(hex, f) {
    var n = parseInt(String(hex).slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (f > 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; } else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
    return '#' + [r, g, b].map(function (v) { return ('0' + Math.round(Math.max(0, Math.min(255, v))).toString(16)).slice(-2); }).join('');
  }
  function niceMax(v) { if (v <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }

  // ------------------------------------------------------------------ horizontal bars
  // items [{label, value, color?}] ; opts {title, width, xLabel, fmt, maxItems}
  function bars(items, opts) {
    opts = opts || {};
    items = items.slice(0, opts.maxItems || 30);
    var W = opts.width || 640, lw = Math.min(260, Math.max(90, Math.max.apply(null, items.map(function (i) { return textW(i.label, 12); }).concat([60])) + 12));
    var top = opts.title ? 38 : 12, bh = 22, H = top + items.length * bh + 34, plotW = W - lw - 56, max = niceMax(Math.max.apply(null, items.map(function (i) { return i.value; }).concat([0])));
    var body = titleEl(opts.title, W), fmt = opts.fmt || function (v) { return Math.round(v * 100) / 100; };
    for (var t = 0; t <= 4; t++) { var x = lw + plotW * t / 4; body += '<line x1="' + x + '" y1="' + top + '" x2="' + x + '" y2="' + (H - 30) + '" stroke="' + GRID + '"/><text x="' + x + '" y="' + (H - 16) + '" text-anchor="middle" font-size="11" fill="' + MUTED + '">' + esc(fmt(max * t / 4)) + '</text>'; }
    items.forEach(function (it, i) {
      var y = top + i * bh, w = Math.max(0, plotW * it.value / max);
      body += '<text x="' + (lw - 8) + '" y="' + (y + 15) + '" text-anchor="end" font-size="12" fill="' + INK + '">' + esc(trunc(it.label, 12, lw - 14)) + '</text>';
      body += '<rect x="' + lw + '" y="' + (y + 4) + '" width="' + w + '" height="' + (bh - 8) + '" rx="2" fill="' + (it.color || opts.color || ACC) + '"/>';
      body += '<text x="' + (lw + w + 5) + '" y="' + (y + 15) + '" font-size="11" fill="' + MUTED + '">' + esc(fmt(it.value)) + '</text>';
    });
    if (opts.xLabel) body += '<text x="' + (lw + plotW / 2) + '" y="' + (H - 2) + '" text-anchor="middle" font-size="11" fill="' + MUTED + '">' + esc(opts.xLabel) + '</text>';
    return svg(W, H, body, opts.title);
  }
  // grouped/stacked columns for crosstabs: rows × cols
  function groupedBars(rows, cols, cells, opts) {
    opts = opts || {};
    var W = opts.width || 680, top = opts.title ? 40 : 14, H = opts.height || 340, left = 46, bottom = 70, plotH = H - top - bottom, plotW = W - left - 16 - (cols.length > 1 ? 130 : 0);
    var max = niceMax(Math.max.apply(null, cells.map(function (r) { return Math.max.apply(null, r.concat([0])); }))), gw = plotW / Math.max(1, rows.length), bw = Math.max(3, (gw - 10) / Math.max(1, cols.length));
    var body = titleEl(opts.title, W);
    for (var t = 0; t <= 4; t++) { var y = top + plotH - plotH * t / 4; body += '<line x1="' + left + '" y1="' + y + '" x2="' + (left + plotW) + '" y2="' + y + '" stroke="' + GRID + '"/><text x="' + (left - 6) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11" fill="' + MUTED + '">' + Math.round(max * t / 4 * 100) / 100 + '</text>'; }
    rows.forEach(function (r, i) {
      var gx = left + i * gw + 5;
      cols.forEach(function (c, j) { var v = cells[i][j], h = plotH * v / max; body += '<rect x="' + (gx + j * bw) + '" y="' + (top + plotH - h) + '" width="' + (bw - 1) + '" height="' + h + '" fill="' + PAL[j % PAL.length] + '"><title>' + esc(r + ' · ' + c + ': ' + v) + '</title></rect>'; });
      var lx = left + i * gw + gw / 2;
      body += '<text transform="translate(' + lx + ',' + (top + plotH + 12) + ') rotate(-30)" text-anchor="end" font-size="11" fill="' + INK + '">' + esc(trunc(r, 11, 110)) + '</text>';
    });
    if (cols.length > 1) cols.forEach(function (c, j) { var y = top + j * 18; body += '<rect x="' + (W - 136) + '" y="' + y + '" width="11" height="11" fill="' + PAL[j % PAL.length] + '"/><text x="' + (W - 120) + '" y="' + (y + 10) + '" font-size="11" fill="' + INK + '">' + esc(trunc(c, 11, 112)) + '</text>'; });
    return svg(W, H, body, opts.title);
  }

  // ------------------------------------------------------------------ word cloud (Archimedean spiral, rectangle collision)
  function wordCloud(words, opts) {
    opts = opts || {};
    var W = opts.width || 680, H = opts.height || 420, list = words.slice(0, opts.max || 80);
    if (!list.length) return svg(W, 80, '<text x="' + W / 2 + '" y="44" text-anchor="middle" fill="' + MUTED + '">—</text>');
    var maxC = list[0].count, minC = list[list.length - 1].count, placed = [], body = titleEl(opts.title, W), top = opts.title ? 30 : 0;
    var pal = opts.gray ? ['#222', '#555', '#777', '#999'] : PAL;
    function overlaps(b) { for (var i = 0; i < placed.length; i++) { var q = placed[i]; if (b.x < q.x + q.w && q.x < b.x + b.w && b.y < q.y + q.h && q.y < b.y + b.h) return true; } return false; }
    list.forEach(function (wd, i) {
      var f = maxC === minC ? 1 : (wd.count - minC) / (maxC - minC), size = Math.round(12 + Math.sqrt(f) * (opts.maxSize || 48)), w = textW(wd.word, size, 600) + 4, h = size * 1.05;
      for (var t = 0; t < 2400; t++) {
        var a = t * 0.13, r = 2.2 * a, cx = W / 2 + r * Math.cos(a) * 1.5 - w / 2, cy = top + (H - top) / 2 + r * Math.sin(a) - h / 2;
        var b = { x: cx, y: cy, w: w, h: h };
        if (cx < 2 || cy < top + 2 || cx + w > W - 2 || cy + h > H - 2) continue;
        if (!overlaps(b)) {
          placed.push(b);
          body += '<text x="' + (cx + w / 2).toFixed(1) + '" y="' + (cy + h * 0.8).toFixed(1) + '" text-anchor="middle" font-size="' + size + '" font-weight="600" fill="' + pal[i % pal.length] + '"><title>' + esc(wd.word + ': ' + wd.count) + '</title>' + esc(wd.word) + '</text>';
          break;
        }
      }
    });
    return svg(W, H, body, opts.title);
  }

  // ------------------------------------------------------------------ tree map (squarified)
  function squarify(items, x, y, w, h) {
    var out = [], data = items.filter(function (d) { return d.value > 0; }).slice().sort(function (a, b) { return b.value - a.value; });
    var total = data.reduce(function (a, d) { return a + d.value; }, 0); if (!total) return out;
    var scale = w * h / total;
    function worst(row, side) { var s = row.reduce(function (a, d) { return a + d.value * scale; }, 0), mx = Math.max.apply(null, row.map(function (d) { return d.value * scale; })), mn = Math.min.apply(null, row.map(function (d) { return d.value * scale; })); return Math.max(side * side * mx / (s * s), s * s / (side * side * mn)); }
    function layout(row, rx, ry, rw, rh) {
      var s = row.reduce(function (a, d) { return a + d.value * scale; }, 0);
      if (rw >= rh) { var cw = s / rh, yy = ry; row.forEach(function (d) { var hh = d.value * scale / cw; out.push({ d: d, x: rx, y: yy, w: cw, h: hh }); yy += hh; }); return [rx + cw, ry, rw - cw, rh]; }
      var chh = s / rw, xx = rx; row.forEach(function (d) { var ww = d.value * scale / chh; out.push({ d: d, x: xx, y: ry, w: ww, h: chh }); xx += ww; }); return [rx, ry + chh, rw, rh - chh];
    }
    var rect = [x, y, w, h], row = [];
    data.forEach(function (d) {
      var side = Math.min(rect[2], rect[3]);
      if (!row.length || worst(row.concat([d]), side) <= worst(row, side)) row.push(d);
      else { rect = layout(row, rect[0], rect[1], rect[2], rect[3]); row = [d]; }
    });
    if (row.length) layout(row, rect[0], rect[1], rect[2], rect[3]);
    return out;
  }
  // items: [{label, value, color, children: [...]}] two levels
  function treemap(items, opts) {
    opts = opts || {};
    var W = opts.width || 680, H = opts.height || 420, top = opts.title ? 32 : 0, body = titleEl(opts.title, W);
    squarify(items, 0, top, W, H - top).forEach(function (cell, i) {
      var col = cell.d.color || PAL[i % PAL.length];
      body += '<rect x="' + cell.x.toFixed(1) + '" y="' + cell.y.toFixed(1) + '" width="' + cell.w.toFixed(1) + '" height="' + cell.h.toFixed(1) + '" fill="' + shade(col, 0.55) + '" stroke="#fff" stroke-width="2"><title>' + esc(cell.d.label + ': ' + cell.d.value) + '</title></rect>';
      var kids = cell.d.children && cell.d.children.length ? squarify(cell.d.children, cell.x + 3, cell.y + 20, Math.max(0, cell.w - 6), Math.max(0, cell.h - 23)) : [];
      kids.forEach(function (k) {
        body += '<rect x="' + k.x.toFixed(1) + '" y="' + k.y.toFixed(1) + '" width="' + k.w.toFixed(1) + '" height="' + k.h.toFixed(1) + '" fill="' + shade(col, 0.2) + '" stroke="#fff"><title>' + esc(k.d.label + ': ' + k.d.value) + '</title></rect>';
        if (k.w > 40 && k.h > 16) body += '<text x="' + (k.x + 4).toFixed(1) + '" y="' + (k.y + 13).toFixed(1) + '" font-size="11" fill="#fff">' + esc(trunc(k.d.label, 11, k.w - 8)) + '</text>';
      });
      if (cell.w > 30 && cell.h > 16) body += '<text x="' + (cell.x + 5).toFixed(1) + '" y="' + (cell.y + 15).toFixed(1) + '" font-size="12" font-weight="600" fill="' + shade(col, -0.45) + '">' + esc(trunc(cell.d.label + ' (' + cell.d.value + ')', 12, cell.w - 10)) + '</text>';
    });
    return svg(W, H, body, opts.title);
  }
  // ------------------------------------------------------------------ sunburst (hierarchy chart)
  function sunburst(root, opts) {
    opts = opts || {};
    var W = opts.width || 560, H = opts.height || 560, top = opts.title ? 30 : 0, cx = W / 2, cy = top + (H - top) / 2, R = Math.min(W, H - top) / 2 - 8, body = titleEl(opts.title, W);
    function total(n) { var s = (n.value || 0) + (n.children || []).reduce(function (a, c) { return a + total(c); }, 0); n._t = s; return s; }
    function depthOf(n) { return 1 + Math.max.apply(null, (n.children || []).map(depthOf).concat([0])); }
    var levels = Math.max.apply(null, root.map(depthOf).concat([1])), ring = (R - 30) / levels, sum = root.reduce(function (a, n) { return a + total(n); }, 0);
    if (!sum) return svg(W, 80, '<text x="' + W / 2 + '" y="44" text-anchor="middle" fill="' + MUTED + '">—</text>');
    function arc(r0, r1, a0, a1) {
      if (a1 - a0 >= Math.PI * 2 - 1e-6) a1 = a0 + Math.PI * 2 - 1e-4;
      var large = a1 - a0 > Math.PI ? 1 : 0, p = function (r, a) { return (cx + r * Math.cos(a)).toFixed(2) + ',' + (cy + r * Math.sin(a)).toFixed(2); };
      return 'M' + p(r0, a0) + 'L' + p(r1, a0) + 'A' + r1 + ',' + r1 + ' 0 ' + large + ' 1 ' + p(r1, a1) + 'L' + p(r0, a1) + 'A' + r0 + ',' + r0 + ' 0 ' + large + ' 0 ' + p(r0, a0) + 'Z';
    }
    function draw(nodes, a0, a1, lvl, col) {
      var span = a1 - a0, tot = nodes.reduce(function (a, n) { return a + n._t; }, 0), a = a0;
      nodes.forEach(function (n, i) {
        if (!n._t) return;
        var c = col || n.color || PAL[i % PAL.length], b = a + span * n._t / Math.max(tot, 1e-9), r0 = 30 + lvl * ring, r1 = r0 + ring - 1;
        body += '<path d="' + arc(r0, r1, a, b) + '" fill="' + shade(c, Math.min(0.7, lvl * 0.22)) + '" stroke="#fff"><title>' + esc(n.label + ': ' + n._t) + '</title></path>';
        var mid = (a + b) / 2, rm = (r0 + r1) / 2, arcLen = (b - a) * rm;
        if (arcLen > 30 && ring > 26) {
          var deg = mid * 180 / Math.PI, flip = deg > 90 && deg < 270;
          body += '<text transform="translate(' + (cx + rm * Math.cos(mid)).toFixed(1) + ',' + (cy + rm * Math.sin(mid)).toFixed(1) + ') rotate(' + (flip ? deg + 180 : deg).toFixed(1) + ')" text-anchor="middle" dy="4" font-size="10.5" fill="' + (lvl ? INK : '#fff') + '">' + esc(trunc(n.label, 10.5, ring - 6)) + '</text>';
        }
        if (n.children && n.children.length) {
          var own = (n.value || 0), sub = n._t - own;
          draw(n.children, a, a + (b - a) * sub / n._t, lvl + 1, c);
        }
        a = b;
      });
    }
    draw(root, -Math.PI / 2, Math.PI * 1.5, 0, null);
    body += '<circle cx="' + cx + '" cy="' + cy + '" r="28" fill="#fff"/><text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" font-size="12" font-weight="600" fill="' + INK + '">' + sum + '</text>';
    return svg(W, H, body, opts.title);
  }

  // ------------------------------------------------------------------ dendrogram (horizontal)
  function dendrogram(labels, Z, opts) {
    opts = opts || {};
    var n = labels.length, order = P.analysis.leafOrder(Z, n), lw = Math.min(280, Math.max.apply(null, labels.map(function (l) { return textW(l, 12); }).concat([60])) + 14);
    var W = opts.width || 680, top = opts.title ? 40 : 14, rowH = 22, H = top + n * rowH + 36, plotW = W - lw - 24, maxD = Math.max.apply(null, Z.map(function (z) { return z[2]; }).concat([1e-9]));
    var pos = {}, body = titleEl(opts.title, W);
    order.forEach(function (leaf, i) { pos[leaf] = { y: top + i * rowH + rowH / 2, x: lw }; body += '<text x="' + (lw - 6) + '" y="' + (top + i * rowH + rowH / 2 + 4) + '" text-anchor="end" font-size="12" fill="' + INK + '">' + esc(trunc(labels[leaf], 12, lw - 10)) + '</text>'; });
    var colors = opts.colors || {};
    Z.forEach(function (z, k) {
      var a = pos[z[0]], b = pos[z[1]], x = lw + plotW * z[2] / maxD, col = colors[k] || ACC;
      body += '<path d="M' + a.x.toFixed(1) + ',' + a.y.toFixed(1) + 'H' + x.toFixed(1) + 'V' + b.y.toFixed(1) + 'H' + b.x.toFixed(1) + '" fill="none" stroke="' + col + '" stroke-width="1.6"/>';
      pos[n + k] = { x: x, y: (a.y + b.y) / 2 };
    });
    for (var t = 0; t <= 4; t++) { var xx = lw + plotW * t / 4; body += '<text x="' + xx + '" y="' + (H - 12) + '" text-anchor="middle" font-size="10.5" fill="' + MUTED + '">' + (maxD * t / 4).toFixed(2) + '</text>'; }
    body += '<line x1="' + lw + '" y1="' + (H - 26) + '" x2="' + (lw + plotW) + '" y2="' + (H - 26) + '" stroke="' + GRID + '"/>';
    return svg(W, H, body, opts.title);
  }

  // ------------------------------------------------------------------ heat map
  function heatmap(rows, cols, cells, opts) {
    opts = opts || {};
    var lw = Math.min(240, Math.max.apply(null, rows.map(function (l) { return textW(l, 12); }).concat([60])) + 12), cw = Math.max(34, Math.min(80, (opts.width || 680 - lw) / Math.max(1, cols.length)));
    var top = (opts.title ? 34 : 6) + 80, W = lw + cw * cols.length + 12, H = top + rows.length * 26 + 10, max = Math.max.apply(null, cells.map(function (r) { return Math.max.apply(null, r.concat([0])); }).concat([1]));
    var body = titleEl(opts.title, W), base = opts.color || ACC;
    cols.forEach(function (c, j) { body += '<text transform="translate(' + (lw + j * cw + cw / 2 + 4) + ',' + (top - 6) + ') rotate(-40)" font-size="11" fill="' + INK + '">' + esc(trunc(c, 11, 110)) + '</text>'; });
    rows.forEach(function (r, i) {
      var y = top + i * 26;
      body += '<text x="' + (lw - 6) + '" y="' + (y + 17) + '" text-anchor="end" font-size="12" fill="' + INK + '">' + esc(trunc(r, 12, lw - 10)) + '</text>';
      cols.forEach(function (c, j) {
        var v = cells[i][j], f = max ? v / max : 0, fill = v ? shade(base, 0.92 - f * 0.92) : '#f7f6fa';
        body += '<rect x="' + (lw + j * cw) + '" y="' + y + '" width="' + (cw - 2) + '" height="24" fill="' + fill + '"><title>' + esc(r + ' × ' + c + ': ' + v) + '</title></rect>';
        body += '<text x="' + (lw + j * cw + cw / 2 - 1) + '" y="' + (y + 16) + '" text-anchor="middle" font-size="11" fill="' + (f > 0.55 ? '#fff' : INK) + '">' + (opts.fmt ? opts.fmt(v) : v) + '</text>';
      });
    });
    return svg(W, H, body, opts.title);
  }

  // ------------------------------------------------------------------ network (force layout, deterministic)
  // nodes [{id, label, size, color}], edges [{a, b, w, label}]
  function network(nodes, edges, opts) {
    opts = opts || {};
    var W = opts.width || 680, H = opts.height || 480, top = opts.title ? 30 : 0, n = nodes.length, idx = {}, body = titleEl(opts.title, W);
    if (!n) return svg(W, 80, '<text x="' + W / 2 + '" y="44" text-anchor="middle" fill="' + MUTED + '">—</text>');
    nodes.forEach(function (d, i) { idx[d.id] = i; var a = 2 * Math.PI * i / n; d.x = W / 2 + (W / 3) * Math.cos(a); d.y = top + (H - top) / 2 + ((H - top) / 3) * Math.sin(a); });
    var k = Math.sqrt((W * (H - top)) / n) * 0.75, maxW = Math.max.apply(null, edges.map(function (e) { return e.w || 1; }).concat([1]));
    for (var it = 0; it < 300; it++) {
      var temp = (W / 10) * (1 - it / 300), disp = nodes.map(function () { return { x: 0, y: 0 }; });
      for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) {
        var dx = nodes[i].x - nodes[j].x, dy = nodes[i].y - nodes[j].y, d = Math.sqrt(dx * dx + dy * dy) || 0.01, f = k * k / d;
        disp[i].x += dx / d * f; disp[i].y += dy / d * f; disp[j].x -= dx / d * f; disp[j].y -= dy / d * f;
      }
      edges.forEach(function (e) {
        var a = idx[e.a], b = idx[e.b]; if (a === undefined || b === undefined) return;
        var dx = nodes[a].x - nodes[b].x, dy = nodes[a].y - nodes[b].y, d = Math.sqrt(dx * dx + dy * dy) || 0.01, f = d * d / k * (0.4 + 0.6 * (e.w || 1) / maxW);
        disp[a].x -= dx / d * f; disp[a].y -= dy / d * f; disp[b].x += dx / d * f; disp[b].y += dy / d * f;
      });
      nodes.forEach(function (nd, i) {
        var d = Math.sqrt(disp[i].x * disp[i].x + disp[i].y * disp[i].y) || 0.01;
        nd.x += disp[i].x / d * Math.min(d, temp); nd.y += disp[i].y / d * Math.min(d, temp);
        nd.x = Math.max(60, Math.min(W - 60, nd.x)); nd.y = Math.max(top + 24, Math.min(H - 24, nd.y));
      });
    }
    var maxS = Math.max.apply(null, nodes.map(function (d) { return d.size || 1; }).concat([1]));
    edges.forEach(function (e) {
      var a = nodes[idx[e.a]], b = nodes[idx[e.b]]; if (!a || !b) return;
      var sw = 1 + 5 * (e.w || 1) / maxW;
      body += '<line x1="' + a.x.toFixed(1) + '" y1="' + a.y.toFixed(1) + '" x2="' + b.x.toFixed(1) + '" y2="' + b.y.toFixed(1) + '" stroke="#b9aedb" stroke-width="' + sw.toFixed(1) + '" stroke-opacity=".8"' + (e.dir ? ' marker-end="url(#arr)"' : '') + '><title>' + esc((e.label || '') + ' ' + (e.w || '')) + '</title></line>';
      if (e.label) body += '<text x="' + ((a.x + b.x) / 2).toFixed(1) + '" y="' + ((a.y + b.y) / 2 - 3).toFixed(1) + '" text-anchor="middle" font-size="10" fill="' + MUTED + '">' + esc(trunc(e.label, 10, 120)) + '</text>';
    });
    nodes.forEach(function (d, i) {
      var r = 7 + 14 * Math.sqrt((d.size || 1) / maxS);
      body += '<circle cx="' + d.x.toFixed(1) + '" cy="' + d.y.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + (d.color || PAL[i % PAL.length]) + '" stroke="#fff" stroke-width="2"><title>' + esc(d.label + (d.size ? ': ' + d.size : '')) + '</title></circle>';
      body += '<text x="' + d.x.toFixed(1) + '" y="' + (d.y + r + 12).toFixed(1) + '" text-anchor="middle" font-size="11" fill="' + INK + '">' + esc(trunc(d.label, 11, 150)) + '</text>';
    });
    var defs = '<defs><marker id="arr" viewBox="0 0 10 10" refX="22" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="#9c8fcf"/></marker></defs>';
    return svg(W, H, defs + body, opts.title);
  }

  // ------------------------------------------------------------------ comparison diagram
  // a, b: {label}; shared [labels], onlyA [labels], onlyB [labels]
  function comparison(a, b, shared, onlyA, onlyB, opts) {
    opts = opts || {};
    var W = opts.width || 680, rows = Math.max(shared.length, onlyA.length, onlyB.length, 1), top = opts.title ? 40 : 14, H = top + Math.max(140, rows * 30 + 40), body = titleEl(opts.title, W);
    var ay = top + (H - top) / 2, ax = 90, bx = W - 90, mx = W / 2;
    function node(x, y, label, fill, tc) { var w = Math.min(170, textW(label, 12) + 22); return '<rect x="' + (x - w / 2) + '" y="' + (y - 13) + '" width="' + w + '" height="26" rx="13" fill="' + fill + '"/><text x="' + x + '" y="' + (y + 4) + '" text-anchor="middle" font-size="12" fill="' + (tc || '#fff') + '">' + esc(trunc(label, 12, w - 14)) + '</text>'; }
    function col(list, x, from) {
      var y0 = top + (H - top - list.length * 30) / 2 + 15;
      list.forEach(function (l, i) { var y = y0 + i * 30; from.forEach(function (f) { body += '<line x1="' + f[0] + '" y1="' + f[1] + '" x2="' + x + '" y2="' + y + '" stroke="#cfc6ea"/>'; }); });
      list.forEach(function (l, i) { body += node(x, y0 + i * 30, l, '#efeaf9', INK); });
    }
    col(onlyA, W * 0.28, [[ax, ay]]); col(shared, mx, [[ax, ay], [bx, ay]]); col(onlyB, W * 0.72, [[bx, ay]]);
    body += node(ax, ay, a.label, ACC) + node(bx, ay, b.label, '#d9534f');
    return svg(W, H, body, opts.title);
  }

  // ------------------------------------------------------------------ word tree
  function wordTree(tree, opts) {
    opts = opts || {};
    var dir = opts.dir || 1, W = opts.width || 760, colW = 150, leaves = 0;
    function count(n) { if (!n.children.length) { n._l = 1; leaves++; return 1; } n._l = n.children.reduce(function (a, c) { return a + count(c); }, 0); return n._l; }
    count(tree);
    var rowH = 20, top = opts.title ? 36 : 10, H = top + Math.max(1, leaves) * rowH + 10, body = titleEl(opts.title, W), maxC = Math.max(1, tree.count);
    var x0 = dir > 0 ? 20 : W - 20;
    function place(n, depth, y0) {
      var y = y0 + n._l * rowH / 2, x = dir > 0 ? x0 + depth * colW : x0 - depth * colW, size = depth === 0 ? 18 : Math.round(11 + 8 * Math.sqrt(n.count / maxC));
      var acc = y0;
      n.children.forEach(function (c) {
        var cy = acc + c._l * rowH / 2, cx = dir > 0 ? x + colW : x - colW;
        body += '<path d="M' + (x + (dir > 0 ? textW(n.word, size) + 6 : -textW(n.word, size) - 6)).toFixed(1) + ',' + (y - 4).toFixed(1) + 'C' + ((x + cx) / 2 + dir * 30).toFixed(1) + ',' + (y - 4).toFixed(1) + ' ' + ((x + cx) / 2).toFixed(1) + ',' + (cy - 4).toFixed(1) + ' ' + (cx - dir * 4).toFixed(1) + ',' + (cy - 4).toFixed(1) + '" fill="none" stroke="#cdc4e8"/>';
        place(c, depth + 1, acc); acc += c._l * rowH;
      });
      body += '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="' + (dir > 0 ? 'start' : 'end') + '" font-size="' + size + '" font-weight="' + (depth ? 400 : 700) + '" fill="' + (depth ? INK : ACC) + '"><title>' + esc(n.word + ': ' + n.count) + '</title>' + esc(n.word) + '</text>';
    }
    place(tree, 0, top);
    return svg(W, H, body, opts.title);
  }

  // ------------------------------------------------------------------ sentiment stacked bars per source/case
  function sentimentBars(rows, opts) {
    opts = opts || {};
    var cats = opts.cats || ['Sangat negatif', 'Agak negatif', 'Agak positif', 'Sangat positif'], cols = ['#b3261e', '#e57373', '#81c784', '#2e7d32'];
    var lw = Math.min(220, Math.max.apply(null, rows.map(function (r) { return textW(r.label, 12); }).concat([60])) + 12), W = opts.width || 680, top = (opts.title ? 36 : 8) + 22, bh = 24, H = top + rows.length * bh + 16, plotW = W - lw - 20;
    var body = titleEl(opts.title, W);
    cats.forEach(function (c, i) { var x = lw + i * 130; body += '<rect x="' + x + '" y="' + (top - 20) + '" width="11" height="11" fill="' + cols[i] + '"/><text x="' + (x + 15) + '" y="' + (top - 10) + '" font-size="11" fill="' + INK + '">' + esc(c) + '</text>'; });
    rows.forEach(function (r, i) {
      var y = top + i * bh, tot = r.values.reduce(function (a, b) { return a + b; }, 0) || 1, x = lw;
      body += '<text x="' + (lw - 6) + '" y="' + (y + 16) + '" text-anchor="end" font-size="12" fill="' + INK + '">' + esc(trunc(r.label, 12, lw - 10)) + '</text>';
      r.values.forEach(function (v, j) { var w = plotW * v / tot; if (w > 0) body += '<rect x="' + x.toFixed(1) + '" y="' + (y + 4) + '" width="' + w.toFixed(1) + '" height="' + (bh - 8) + '" fill="' + cols[j] + '"><title>' + esc(cats[j] + ': ' + v) + '</title></rect>'; if (w > 22) body += '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (y + 16) + '" text-anchor="middle" font-size="10.5" fill="#fff">' + v + '</text>'; x += w; });
    });
    return svg(W, H, body, opts.title);
  }

  P.viz = { bars: bars, groupedBars: groupedBars, wordCloud: wordCloud, treemap: treemap, squarify: squarify, sunburst: sunburst, dendrogram: dendrogram,
    heatmap: heatmap, network: network, comparison: comparison, wordTree: wordTree, sentimentBars: sentimentBars, shade: shade, esc: esc, textW: textW, trunc: trunc, PAL: PAL };
})(PJQ);
if (typeof module !== 'undefined' && module.exports) module.exports = PJQ;
