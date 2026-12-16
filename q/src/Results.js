/*
 * Primajana Q: query result cards (as analyses in Primajana Stats).
 *   Options panel on the left (fields from Queries.js), cards on the right with tables, charts, an editable
 *   interpretation, extracts, "save as code", notes; cards are stored in project.queries and go into the report.
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  var U = P.ui, h = U.h, icon = U.icon, L = U.L, C = P.core, A = P.app, st = A.st, Q = P.queries;
  var R = P.results = {};
  var outputs = {};   // card id -> last output

  function tr(o) { return Q.tr(o, P.lang()); }
  function defaults(def, p) {
    var o = {};
    def.fields.forEach(function (f) {
      if (f.def !== undefined) o[f.key] = f.def;
      if (f.type === 'coder') o[f.key] = f.optional ? '' : (p.coders[f.second ? 1 : 0] || p.coders[0] || {}).id;
      if (f.type === 'coders') o[f.key] = p.coders.map(function (u) { return u.id; });
      if (f.type === 'items') o[f.key] = [{ code: '', kind: 'code', op: 'AND' }, { code: '', kind: 'code', op: 'AND' }];
      if (f.type === 'scope') o[f.key] = { sources: [], set: '', cases: [], caseMode: 'all' };
      if (f.type === 'codes' && f.required && !/^(rows|codes)$/.test(f.key)) o[f.key] = [];
      if (f.type === 'attr' && !f.optional) { var cand = C.allAttrs(p).filter(function (a) { var v = C.attrValues(p, a.id); return v.length >= 2 && v.length <= 12; }), at = cand.filter(function (a) { return a.type !== 'number'; })[0] || cand[0]; o[f.key] = at ? at.id : ''; }
    });
    if (def.id === 'matrix' || def.id === 'crosstab' || def.id === 'group') o[def.id === 'matrix' ? 'rows' : 'codes'] = p.codes.filter(function (c) { return !c.parent && c.auto !== 'survey'; }).map(function (c) { return c.id; });
    return o;
  }
  R.add = function (type, preset) {
    var def = Q.byId(type), p = st.project; if (!def || !p) return;
    var a = { id: C.uid('q'), type: type, options: Object.assign(defaults(def, p), preset || {}), custom: {} };
    A.snapshot(L('analisis baru', 'new analysis'));
    p.queries.push(a); st.results = p.queries;
    st.right = 'results'; st.editing = a.id;
    A.save(); R.renderOptions(); A.renderRight();
    if (U.isMobile()) U.setPane('left');
    setTimeout(function () { var el = document.querySelector('.card[data-id="' + a.id + '"]'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60);
    P.account.log('analysis', type);
    return a;
  };
  R.menu = function (anchor, cat) {
    var items = Q.defs.filter(function (d) { return d.cat === cat; }).map(function (d) { return { label: tr(d.title), tip: tr(d.help), onclick: function () { R.add(d.id); } }; });
    var c = Q.cats.filter(function (x) { return x.id === cat; })[0];
    U.dropdown(anchor, [{ header: tr(c.title) }].concat(items), tr(c.title));
  };
  R.allMenu = function (anchor) {
    U.cascade(anchor, Q.cats.map(function (c) { return { label: tr(c.title), icon: c.icon, items: Q.defs.filter(function (d) { return d.cat === c.id; }).map(function (d) { return { label: tr(d.title), tip: tr(d.help), onclick: function () { R.add(d.id); } }; }) }; }), L('Analisis', 'Analysis'));
  };

  // ------------------------------------------------------------------ options panel (left)
  function codePicker(p, selected, onChange, single) {
    var box = h('div', { class: 'checklist code-pick', style: { maxHeight: '240px' } });
    (function walk(parent, depth) {
      C.children(p.codes, parent).forEach(function (c) {
        var inp = h('input', { type: single ? 'radio' : 'checkbox', name: single ? 'cp' + Math.random() : null, checked: single ? selected === c.id : selected.indexOf(c.id) >= 0,
          onchange: function () { if (single) onChange(c.id); else { var i = selected.indexOf(c.id); if (inp.checked && i < 0) selected.push(c.id); if (!inp.checked && i >= 0) selected.splice(i, 1); onChange(selected); } } });
        box.appendChild(h('label', { class: 'check lvl' + Math.min(4, depth) }, inp, h('span', { class: 'dot', style: { display: 'inline-block', width: '9px', height: '9px', borderRadius: '50%', background: c.color } }), h('span', { text: c.name })));
        walk(c.id, depth + 1);
      });
    })('', 0);
    if (!p.codes.length) box.appendChild(h('div', { class: 'ex-empty', text: L('Belum ada kode.', 'No codes yet.') }));
    if (!single) {
      var tools = h('div', { class: 'row-fields', style: { gap: '8px', margin: '4px 0 0' } },
        h('button', { type: 'button', class: 'link-small', text: L('Pilih semua', 'Select all'), onclick: function () { selected.length = 0; p.codes.forEach(function (c) { selected.push(c.id); }); onChange(selected); R.renderOptions(); } }),
        h('button', { type: 'button', class: 'link-small', text: L('Kode induk saja', 'Top-level only'), onclick: function () { selected.length = 0; p.codes.filter(function (c) { return !c.parent; }).forEach(function (c) { selected.push(c.id); }); onChange(selected); R.renderOptions(); } }),
        h('button', { type: 'button', class: 'link-small', text: L('Kosongkan', 'Clear'), onclick: function () { selected.length = 0; onChange(selected); R.renderOptions(); } }));
      return h('div', null, box, tools);
    }
    return box;
  }
  function listPicker(items, selected, onChange) {
    var box = h('div', { class: 'checklist', style: { maxHeight: '200px' } });
    items.forEach(function (it) {
      var inp = h('input', { type: 'checkbox', checked: selected.indexOf(it.id) >= 0, onchange: function () { var i = selected.indexOf(it.id); if (inp.checked && i < 0) selected.push(it.id); if (!inp.checked && i >= 0) selected.splice(i, 1); onChange(selected); } });
      box.appendChild(h('label', { class: 'check' }, inp, h('span', { text: it.name })));
    });
    if (!items.length) box.appendChild(h('div', { class: 'ex-empty', text: L('Kosong', 'Empty') }));
    return box;
  }
  function select(opts, value, onChange) { var s = h('select', { class: 'inp', onchange: function () { onChange(s.value); } }, opts.map(function (o) { return h('option', { value: o[0], text: o[1] }); })); s.value = value === undefined || value === null ? '' : value; return s; }
  function scopeField(p, sc, onChange) {
    sc.sources = sc.sources || []; sc.cases = sc.cases || [];
    var attrs = C.allAttrs(p), wrap = h('div', { class: 'field sub' });
    var srcBox = listPicker(p.sources, sc.sources, function () { onChange(); });
    srcBox.style.display = sc.sources.length ? '' : 'none';
    wrap.appendChild(h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!sc.sources.length || st._scopeOpen, onchange: function (e) { srcBox.style.display = e.target.checked ? '' : 'none'; st._scopeOpen = e.target.checked; if (!e.target.checked) { sc.sources.length = 0; onChange(); } } }), L('Hanya sumber terpilih', 'Selected sources only')));
    wrap.appendChild(srcBox);
    if (p.sets.length) wrap.appendChild(h('label', { class: 'field' }, h('span', { text: 'Set' }), select([['', L('Semua', 'All')]].concat(p.sets.map(function (s) { return [s.id, s.name]; })), sc.set, function (v) { sc.set = v; onChange(); })));
    if (attrs.length) {
      var conds = h('div');
      function drawConds() {
        U.clear(conds);
        sc.cases.forEach(function (c, i) {
          var vals = c.attr ? C.attrValues(p, c.attr) : [], val = h('input', { class: 'inp', value: c.value || '', list: 'cv' + i + '_' + c.attr });
          val.addEventListener('change', function () { c.value = val.value; onChange(); });
          conds.appendChild(h('div', { class: 'cond-row' },
            select([['', '—']].concat(attrs.map(function (a) { return [a.id, a.name]; })), c.attr, function (v) { c.attr = v; c.value = ''; drawConds(); onChange(); }),
            select([['=', '='], ['!=', '≠'], ['<', '<'], ['>', '>'], ['<=', '≤'], ['>=', '≥'], ['contains', L('memuat', 'contains')]], c.op || '=', function (v) { c.op = v; onChange(); }),
            h('div', null, val, h('datalist', { id: 'cv' + i + '_' + c.attr }, vals.map(function (v) { return h('option', { value: v }); }))),
            h('button', { class: 'icon-btn', type: 'button', title: L('Hapus syarat', 'Remove condition'), onclick: function () { sc.cases.splice(i, 1); drawConds(); onChange(); } }, icon('close'))));
        });
        conds.appendChild(h('div', { class: 'row-fields' }, h('button', { type: 'button', class: 'link-small', onclick: function () { sc.cases.push({ attr: attrs[0].id, op: '=', value: '' }); drawConds(); } }, '+ ' + L('Syarat atribut kasus', 'Case attribute condition')),
          sc.cases.length > 1 ? select([['all', L('Semua syarat (DAN)', 'All conditions (AND)')], ['any', L('Salah satu (ATAU)', 'Any condition (OR)')]], sc.caseMode || 'all', function (v) { sc.caseMode = v; onChange(); }) : null));
      }
      drawConds(); wrap.appendChild(conds);
    }
    return wrap;
  }
  function itemsField(p, items, onChange) {
    var box = h('div');
    function draw() {
      U.clear(box);
      items.forEach(function (it, i) {
        var opts = [['', '—']].concat(p.codes.map(function (c) { return ['code:' + c.id, C.codePath(p, c.id)]; }), p.cases.map(function (k) { return ['case:' + k.id, '' + k.name]; }));
        box.appendChild(h('div', { class: 'item-row' },
          select(i === 0 ? [['AND', L('Kode', 'Code')], ['NOT', L('KECUALI', 'NOT')]] : [['AND', L('DAN', 'AND')], ['OR', L('ATAU', 'OR')], ['NOT', L('KECUALI', 'NOT')]], it.op || 'AND', function (v) { it.op = v; onChange(); }),
          select(opts, it.code ? it.kind + ':' + it.code : '', function (v) { it.kind = v.split(':')[0] || 'code'; it.code = v.split(':')[1] || ''; onChange(); }),
          h('button', { class: 'icon-btn', type: 'button', onclick: function () { items.splice(i, 1); draw(); onChange(); } }, icon('close'))));
      });
      box.appendChild(h('button', { type: 'button', class: 'link-small', onclick: function () { items.push({ code: '', kind: 'code', op: 'AND' }); draw(); } }, '+ ' + L('Kriteria', 'Criterion')));
    }
    draw(); return box;
  }
  R.renderOptions = function () {
    var host = U.$('explorer'), a = st.results.filter(function (x) { return x.id === st.editing; })[0], p = st.project;
    if (!a) { st.editing = null; A.renderExplorer(); return; }
    var def = Q.byId(a.type), o = a.options; U.clear(host);
    var rerun = U.debounce(function () { A.save(); R.renderCard(a); }, 250);
    var body = h('div', { style: { padding: '4px 6px 30px' } },
      h('div', { class: 'opt-head' }, h('div', null, h('div', { class: 'muted small', text: tr(Q.cats.filter(function (c) { return c.id === def.cat; })[0].title) }), h('h2', { text: tr(def.title) })),
        h('div', { class: 'opt-head-actions' }, P.guide.library[a.type] ? h('button', { class: 'btn small', onclick: function () { P.tools.libraryItem(a.type); } }, icon('book'), h('span', { text: L('Panduan', 'Guide') })) : null,
          h('button', { class: 'btn small primary', onclick: function () { st.editing = null; A.renderExplorer(); if (U.isMobile()) U.setPane('right'); } }, icon('close'), h('span', { text: L('Selesai', 'Done') })))),
      h('p', { class: 'opt-help muted small', text: tr(def.help) }));
    def.fields.forEach(function (f) {
      if (f.showIf && Object.keys(f.showIf).some(function (k) { return String(o[k] === undefined ? '' : o[k]) !== String(f.showIf[k]); })) return;
      var label = h('div', { class: 'f-label' }, h('span', { text: tr(f.label) }), f.required ? h('span', { class: 'req', text: '*' }) : null), ctl;
      var set = function (v) { o[f.key] = v; rerun(); };
      switch (f.type) {
        case 'check': body.appendChild(h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: o[f.key] !== false && o[f.key] !== undefined ? !!o[f.key] : !!f.def, onchange: function (e) { set(e.target.checked); } }), h('span', { text: tr(f.label) }))); return;
        case 'select': ctl = select(f.options.map(function (x) { return [x[0], tr(x[1])]; }), o[f.key], function (v) { set(v); if (def.fields.some(function (g) { return g.showIf && g.showIf[f.key] !== undefined; })) R.renderOptions(); }); break;
        case 'number': ctl = h('input', { class: 'inp num', type: 'number', min: f.min, max: f.max, value: o[f.key] }); ctl.addEventListener('change', function () { set(+ctl.value); }); break;
        case 'text': ctl = h('input', { class: 'inp', type: 'text', value: o[f.key] || '' }); ctl.addEventListener('input', U.debounce(function () { set(ctl.value); }, 450)); if (a.type === 'textsearch' || a.type === 'wordtree' || a.type === 'compound') setTimeout(function () { if (!o[f.key]) ctl.focus(); }, 50); break;
        case 'codes': o[f.key] = o[f.key] || []; ctl = codePicker(p, o[f.key], function () { rerun(); }); break;
        case 'code': ctl = select([['', f.optional ? L('(tidak ada)', '(none)') : '—']].concat(p.codes.map(function (c) { return [c.id, C.codePath(p, c.id)]; })), o[f.key], set); break;
        case 'cases': o[f.key] = o[f.key] || []; ctl = listPicker(p.cases, o[f.key], function () { rerun(); }); break;
        case 'sources': o[f.key] = o[f.key] || []; ctl = listPicker(p.sources, o[f.key], function () { rerun(); }); break;
        case 'case': ctl = select([['', '—']].concat(p.cases.map(function (k) { return [k.id, k.name]; })), o[f.key], set); break;
        case 'source': ctl = select([['', '—']].concat(p.sources.map(function (s) { return [s.id, s.name]; })), o[f.key], set); break;
        case 'attr': ctl = select([['', '—']].concat(C.allAttrs(p).map(function (x) { return [x.id, x.name + ' (' + C.attrValues(p, x.id).length + ')']; })), o[f.key], set); break;
        case 'coder': ctl = select((f.optional ? [['', L('Semua peneliti', 'All researchers')]] : []).concat(p.coders.map(function (u) { return [u.id, u.name]; })), o[f.key], set); break;
        case 'coders': o[f.key] = o[f.key] || []; ctl = listPicker(p.coders, o[f.key], function () { rerun(); }); break;
        case 'items': o[f.key] = o[f.key] || []; ctl = itemsField(p, o[f.key], rerun); break;
        case 'scope': o[f.key] = o[f.key] || {}; ctl = scopeField(p, o[f.key], rerun); break;
      }
      body.appendChild(h('div', { class: 'field' }, label, ctl));
    });
    host.appendChild(body);
    if (U.isMobile()) host.appendChild(h('div', { class: 'opt-mobile-foot' }, h('button', { class: 'btn primary', onclick: function () { U.setPane('right'); } }, L('Lihat hasil', 'See results'))));
  };

  // ------------------------------------------------------------------ cards
  function run(a) {
    var def = Q.byId(a.type); if (!def) return { error: 'unknown' };
    try { var out = def.run(st.project, a.options, P.lang()); outputs[a.id] = out; return out; }
    catch (e) { var o = { error: U.errMsg(e) }; outputs[a.id] = o; return o; }
  }
  R.output = function (a) { return outputs[a.id] || run(a); };
  function editable(text, onSave, cls) {
    var el = h('span', { class: 'editable ' + (cls || ''), text: text, title: L('Klik untuk mengubah', 'Click to edit'), tabindex: 0 });
    el.addEventListener('click', function () {
      if (el.isContentEditable) return;
      el.contentEditable = 'true'; el.classList.add('editing'); el.focus();
      var r = document.createRange(); r.selectNodeContents(el); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    });
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); el.blur(); } });
    el.addEventListener('blur', function () { if (!el.isContentEditable) return; el.contentEditable = 'false'; el.classList.remove('editing'); onSave(el.textContent.trim()); });
    return el;
  }
  function tableEl(a, t, ti) {
    var custom = a.custom || {}, key = 't' + ti, hidden = custom.hide && custom.hide[key];
    var head = h('div', { class: 'rtable-head' }, h('h4', { class: 'tb-title' }, editable((custom.titles && custom.titles[key]) || t.title, function (v) { a.custom.titles = a.custom.titles || {}; a.custom.titles[key] = v; A.save(); })),
      h('div', { class: 'mini-actions' }, h('button', { class: 'icon-btn tiny', title: L('Salin tabel (tempel ke Excel/Word)', 'Copy table (paste into Excel/Word)'), onclick: function () { U.copyText([t.cols.join('\t')].concat(t.rows.map(function (r) { return r.join('\t'); })).join('\n')); } }, icon('copy')),
        h('button', { class: 'icon-btn tiny', title: hidden ? L('Tampilkan', 'Show') : L('Sembunyikan (tidak ikut diekspor)', 'Hide (not exported)'), onclick: function () { a.custom.hide = a.custom.hide || {}; a.custom.hide[key] = !hidden; A.save(); R.renderCard(a); } }, icon(hidden ? 'eye' : 'eyeoff'))));
    if (hidden) return h('div', { class: 'hidden-bar' }, icon('eyeoff'), h('span', { text: L('Tabel disembunyikan: ', 'Table hidden: ') + t.title }), h('button', { class: 'link-small', text: L('Tampilkan', 'Show'), onclick: function () { a.custom.hide[key] = false; A.save(); R.renderCard(a); } }));
    var p = st.project;
    var table = h('table', { class: 'rt' + (t.wrap ? ' wrap' : '') + (t.kwic ? ' kwic' : '') }, h('thead', null, h('tr', null, t.cols.map(function (c, j) { return h('th', { class: t.aligns && t.aligns[j] === 'right' ? 'num' : '', text: c }); }))),
      h('tbody', null, t.rows.map(function (r, i) {
        return h('tr', { class: (t.boldRows || []).indexOf(i) >= 0 ? 'bold' : '' }, r.map(function (c, j) {
          var td = h('td', { class: (t.aligns && t.aligns[j] === 'right' ? 'num' : 'txt'), text: t.pre ? c : c });
          if (t.pre && j === 0) td.style.whiteSpace = 'pre';
          if (t.cellRanges && j > 0 && t.cellRanges[i] && t.cellRanges[i][j - 1] && C.refCount(t.cellRanges[i][j - 1])) {
            td.classList.add('click'); td.setAttribute('data-tip', L('Lihat kutipan', 'See extracts'));
            td.addEventListener('click', function () { R.extractsModal(t.rows[i][0] + ' × ' + t.cols[j], t.cellRanges[i][j - 1]); });
          }
          if (t.wordCol === j) { td.classList.add('click'); td.addEventListener('click', function () { R.add('textsearch', { q: (a.type === 'wordfreq' && a.options.group !== 'exact' && outputs[a.id] && outputs[a.id].words) ? outputs[a.id].words[i].map(function (w) { return w; }).join(' OR ') : c, stem: false, spread: 'sentence' }); }); }
          return td;
        }));
      })));
    return h('div', { class: 'rtable' }, head, h('div', { class: 'tscroll' }, table), (t.notes || []).filter(Boolean).map(function (n) { return h('div', { class: 'note', text: n }); }));
  }
  function chartEl(a, c, ci) {
    var key = 'c' + ci, hidden = a.custom.hide && a.custom.hide[key];
    if (hidden) return h('div', { class: 'hidden-bar' }, icon('eyeoff'), h('span', { text: L('Grafik disembunyikan: ', 'Chart hidden: ') + c.title }), h('button', { class: 'link-small', text: L('Tampilkan', 'Show'), onclick: function () { a.custom.hide[key] = false; A.save(); R.renderCard(a); } }));
    return h('div', { class: 'chart-wrap' },
      h('div', { class: 'chart-tools' }, h('strong', { class: 'small', text: c.title }), h('span', { class: 'spacer', style: { flex: 1 } }),
        h('button', { class: 'btn small', onclick: function () { U.svgToPng(c.svg, 2).then(function (r) { if (r) U.download(U.safeName(c.title) + '.png', 'image/png', new Blob([r.png], { type: 'image/png' })); }); } }, 'PNG'),
        h('button', { class: 'btn small', onclick: function () { U.download(U.safeName(c.title) + '.svg', 'image/svg+xml', c.svg); } }, 'SVG'),
        h('button', { class: 'icon-btn tiny', title: L('Sembunyikan', 'Hide'), onclick: function () { a.custom.hide = a.custom.hide || {}; a.custom.hide[key] = true; A.save(); R.renderCard(a); } }, icon('eyeoff'))),
      h('div', { class: 'chart', style: { maxWidth: '760px' }, html: c.svg }));
  }
  function interpEl(a, out) {
    var auto = out.interp || [], text = a.custom.interp !== undefined ? a.custom.interp : auto.join('\n\n'), hidden = a.custom.hide && a.custom.hide.i;
    if (!auto.length && a.custom.interp === undefined) return null;
    if (hidden) return h('div', { class: 'hidden-bar' }, icon('eyeoff'), h('span', { text: L('Interpretasi disembunyikan', 'Interpretation hidden') }), h('button', { class: 'link-small', text: L('Tampilkan', 'Show'), onclick: function () { a.custom.hide.i = false; A.save(); R.renderCard(a); } }));
    var bodyEl = h('div', { class: 'interp-body' }, text.split(/\n{2,}/).map(function (p) { return h('p', { text: p }); }));
    return h('div', { class: 'interp' },
      h('div', { class: 'interp-head' }, icon('ai'), h('h4', { text: L('Interpretasi', 'Interpretation') }), h('span', { class: 'chip', text: a.custom.interp !== undefined ? L('diedit', 'edited') : L('otomatis', 'automatic') }),
        h('div', { class: 'mini-actions' },
          h('button', { class: 'icon-btn tiny', title: L('Edit interpretasi', 'Edit interpretation'), onclick: function () {
            var ta = h('textarea', { class: 'inp interp-ta', rows: 8 }); ta.value = text;
            U.modal(L('Edit interpretasi', 'Edit interpretation'), h('div', null, h('p', { class: 'muted small', text: L('Pisahkan paragraf dengan baris kosong. Teks ini dipakai di laporan.', 'Separate paragraphs with a blank line. This text is used in the report.') }), ta),
              [{ label: L('Kembalikan otomatis', 'Reset to automatic'), onclick: function () { delete a.custom.interp; U.closeModal(); A.save(); R.renderCard(a); } }, { label: L('Simpan', 'Save'), primary: true, onclick: function () { a.custom.interp = ta.value; U.closeModal(); A.save(); R.renderCard(a); } }], { wide: true });
          } }, icon('edit')),
          h('button', { class: 'icon-btn tiny', title: L('Salin', 'Copy'), onclick: function () { U.copyText(text); } }, icon('copy')),
          h('button', { class: 'icon-btn tiny', title: L('Sembunyikan', 'Hide'), onclick: function () { a.custom.hide = a.custom.hide || {}; a.custom.hide.i = true; A.save(); R.renderCard(a); } }, icon('eyeoff')))),
      bodyEl);
  }
  function extractList(ranges, max) {
    var p = st.project, list = h('div');
    var n = 0;
    Object.keys(ranges).forEach(function (sid) {
      var src = C.byId(p.sources, sid); if (!src) return;
      if (n >= max) return;
      list.appendChild(h('div', { class: 'refs-src' }, icon('doc'), h('button', { class: 'link-small', style: { fontWeight: 600 }, text: src.name, onclick: function () { U.closeModal(); A.open({ type: 'source', id: sid }); } }), h('span', { class: 'muted small', text: ranges[sid].length + L(' kutipan', ' extracts') })));
      ranges[sid].forEach(function (r) {
        if (n++ >= max) return;
        var cases = C.casesOfSource(p, sid).filter(function (k) { return (C.caseRanges(p, k.id)[sid] || []).some(function (x) { return r[0] < x[1] && r[1] > x[0]; }); });
        list.appendChild(h('div', { class: 'ref' }, h('div', { class: 'ref-text', text: src.text.slice(r[0], r[1]) }), h('div', { class: 'ref-meta' }, cases.length ? h('span', { text: '' + cases.map(function (k) { return k.name; }).join(', ') }) : null, h('span', { class: 'spacer' }), h('button', { class: 'link-small', text: L('Buka di sumber', 'Open in source'), onclick: function () { U.closeModal(); A.open({ type: 'source', id: sid, pos: r[0], end: r[1] }); } }))));
      });
    });
    var total = C.refCount(ranges);
    if (total > max) list.appendChild(h('p', { class: 'hint', text: L('Menampilkan ' + max + ' dari ' + total + ' kutipan. Simpan sebagai kode untuk melihat semuanya.', 'Showing ' + max + ' of ' + total + ' extracts. Save as a code to see them all.') }));
    return list;
  }
  R.extractsModal = function (title, ranges) {
    U.modal(title, h('div', null, extractList(ranges, 300)), [{ label: L('Simpan sebagai kode', 'Save as code'), onclick: function () { saveAsCode(title, ranges); } }, { label: L('Tutup', 'Close'), primary: true, onclick: U.closeModal }], { wide: true });
  };
  function saveAsCode(name, ranges) {
    U.prompt(L('Simpan sebagai kode', 'Save as code'), L('Nama kode baru (di bawah "Hasil kueri")', 'New code name (under "Query results")'), String(name).slice(0, 100)).then(function (v) {
      if (!v) return;
      var cid; A.mutate(L('simpan hasil sebagai kode', 'save results as code'), function (p) {
        var parent = C.ensureCode(p, L('Hasil kueri', 'Query results'), '', { auto: 'query' }), c = C.addCode(p, v, parent.id, { auto: 'query' }); cid = c.id;
        Object.keys(ranges).forEach(function (sid) { ranges[sid].forEach(function (r) { C.code(p, { code: c.id, src: sid, s: r[0], e: r[1] }); }); });
      }, { keepView: true });
      U.closeModal(); U.toast(L('Kode "' + v + '" dibuat.', 'Code "' + v + '" created.'), 'ok');
      A.open({ type: 'code', id: cid });
    });
  }
  function cardBody(a, out) {
    var body = h('div', { class: 'card-body' });
    if (out.error) { body.appendChild(h('div', { class: 'error-box', text: out.error })); return body; }
    if (a.type === 'aiask') return aiBody(a, body);
    if (out.empty) { body.appendChild(h('p', { class: 'hint', text: out.msg || L('Lengkapi pengaturan di panel kiri (tanda *).', 'Complete the settings in the left panel (marked *).') })); return body; }
    (out.tables || []).forEach(function (t, i) { body.appendChild(tableEl(a, t, i)); });
    (out.charts || []).forEach(function (c, i) { body.appendChild(chartEl(a, c, i)); });
    var ip = interpEl(a, out); if (ip) body.appendChild(ip);
    if (out.extracts && C.refCount(out.extracts)) {
      var det = h('details', { class: 'extracts' }, h('summary', { text: L('Kutipan', 'Extracts') + ' (' + C.refCount(out.extracts) + ')' }));
      det.addEventListener('toggle', function () { if (det.open && det.children.length === 1) det.appendChild(extractList(out.extracts, 60)); });
      body.appendChild(det);
    }
    if (out.save && C.refCount(out.save.ranges)) body.appendChild(h('div', { class: 'row-fields', style: { marginTop: '8px' } }, h('button', { class: 'btn small', onclick: function () { saveAsCode(out.save.name, out.save.ranges); } }, icon('code'), h('span', { text: L('Simpan sebagai kode', 'Save as code') }))));
    var note = h('textarea', { class: 'inp note-ta', rows: 2, placeholder: L('Catatan peneliti untuk hasil ini (ikut ke laporan)', 'Researcher notes for this result (included in the report)') }); note.value = a.custom.note || '';
    note.addEventListener('input', U.debounce(function () { a.custom.note = note.value; A.save(); }, 500));
    body.appendChild(h('div', { class: 'user-note' }, note));
    return body;
  }
  function aiBody(a, body) {
    var c = a.custom || {};
    body.appendChild(h('p', null, h('strong', { text: L('Pertanyaan: ', 'Question: ') }), a.options.question || ''));
    body.appendChild(h('div', { class: 'interp' }, h('div', { class: 'interp-head' }, icon('ai'), h('h4', { text: L('Jawaban AI', 'AI answer') }), h('span', { class: 'chip', text: c.model || '' })), h('div', { class: 'ai-answer', text: c.answer || '' })));
    var ex = {}; (c.passages || []).forEach(function (x) { (ex[x.src] = ex[x.src] || []).push([x.s, x.e]); });
    var det = h('details', { class: 'extracts' }, h('summary', { text: L('Kutipan rujukan', 'Referenced passages') + ' (' + (c.passages || []).length + ')' }));
    det.addEventListener('toggle', function () { if (det.open && det.children.length === 1) det.appendChild(h('ol', null, (c.passages || []).map(function (x) { var s = C.byId(st.project.sources, x.src); return h('li', null, h('button', { class: 'link-small', text: s ? s.name : '?', onclick: function () { A.open({ type: 'source', id: x.src, pos: x.s, end: x.e }); } }), ' ', h('span', { text: s ? s.text.slice(x.s, x.e) : '' })); }))); });
    body.appendChild(det);
    body.appendChild(h('p', { class: 'note', text: L('Jawaban AI dapat keliru. Verifikasi dengan membaca kutipan sumbernya sebelum dipakai.', 'AI answers can be wrong. Verify against the source passages before use.') }));
    return body;
  }
  function cardEl(a) {
    var def = Q.byId(a.type), out = a.type === 'aiask' ? {} : run(a), title = a.custom.title || (def ? tr(def.title) : a.type === 'aiask' ? L('Tanya data (AI)', 'Ask the data (AI)') : a.type);
    var card = h('div', { class: 'card' + (st.editing === a.id ? ' selected' : ''), 'data-id': a.id },
      h('div', { class: 'card-head', onclick: function (e) { if (e.target.closest('button,.editable')) return; if (!def) return; st.editing = a.id; R.renderOptions(); document.querySelectorAll('.card').forEach(function (c) { c.classList.toggle('selected', c.getAttribute('data-id') === a.id); }); if (U.isMobile()) U.setPane('left'); } },
        h('h3', { class: 'card-title' }, editable(title, function (v) { a.custom.title = v; A.save(); })),
        h('div', { class: 'mini-actions', style: { opacity: 1 } },
          def ? h('button', { class: 'icon-btn', title: L('Pengaturan', 'Settings'), onclick: function () { st.editing = a.id; R.renderOptions(); if (U.isMobile()) U.setPane('left'); } }, icon('settings')) : null,
          def ? h('button', { class: 'icon-btn', title: L('Duplikat', 'Duplicate'), onclick: function () { var b = JSON.parse(JSON.stringify(a)); b.id = C.uid('q'); st.project.queries.splice(st.project.queries.indexOf(a) + 1, 0, b); st.editing = b.id; A.save(); R.renderOptions(); A.renderRight(); } }, icon('copy')) : null,
          h('button', { class: 'icon-btn', title: L('Hapus', 'Delete'), onclick: function () { A.snapshot(L('hapus hasil', 'delete result')); st.project.queries = st.project.queries.filter(function (x) { return x !== a; }); st.results = st.project.queries; if (st.editing === a.id) { st.editing = null; A.renderExplorer(); } A.save(); A.renderRight(); } }, icon('trash')))),
      cardBody(a, out));
    return card;
  }
  R.renderCard = function (a) {
    var old = document.querySelector('.card[data-id="' + a.id + '"]'); if (!old) return;
    old.replaceWith(cardEl(a));
  };
  R.list = function () {
    var wrap = h('div', { class: 'results-list' });
    if (!st.results.length) {
      wrap.appendChild(h('div', { class: 'welcome' }, h('h3', { text: L('Belum ada hasil analisis', 'No results yet') }),
        h('p', { text: L('Pilih kueri atau visualisasi dari tab Analisis. Hasil muncul di sini dan diperbarui setiap kali pengaturannya diubah, lalu dapat diunduh sebagai laporan Word/PDF.', 'Choose a query or visualisation from the Analysis tab. Results appear here, update whenever settings change, and can be downloaded as a Word/PDF report.') }),
        h('div', { class: 'empty-actions', style: { justifyContent: 'flex-start' } }, h('button', { class: 'btn primary', onclick: function (e) { R.allMenu(e.currentTarget); } }, icon('chart'), h('span', { text: L('Pilih analisis', 'Choose an analysis') })),
          h('button', { class: 'btn', onclick: function () { R.add('wordfreq'); } }, L('Frekuensi kata', 'Word frequency')), h('button', { class: 'btn', onclick: function () { R.add('codesummary'); } }, L('Ringkasan kode', 'Code summary')))));
      return wrap;
    }
    var order = st.project.settings.order === 'new' ? st.results.slice().reverse() : st.results;
    order.forEach(function (a) { wrap.appendChild(cardEl(a)); });
    return wrap;
  };
  R.tools = function () {
    if (!st.results.length) return [h('button', { class: 'btn small', onclick: function (e) { R.allMenu(e.currentTarget); } }, icon('plus'), h('span', { text: L('Analisis', 'Analysis') }))];
    var ord = st.project.settings.order === 'new' ? 'new' : 'old';
    return [h('span', { class: 'spacer', style: { flex: 1 } }),
      h('div', { class: 'seg', style: { margin: 0 } }, h('button', { class: ord === 'old' ? 'on' : '', onclick: function () { st.project.settings.order = 'old'; A.save(); A.renderRight(); } }, L('Lama di atas', 'Oldest first')), h('button', { class: ord === 'new' ? 'on' : '', onclick: function () { st.project.settings.order = 'new'; A.save(); A.renderRight(); } }, L('Baru di atas', 'Newest first'))),
      h('button', { class: 'btn small', onclick: function (e) { R.allMenu(e.currentTarget); } }, icon('plus'), h('span', { text: L('Analisis', 'Analysis') })),
      h('button', { class: 'btn small strong', onclick: function () { P.tools.reportDialog('docx', true); } }, icon('word'), h('span', { text: L('Unduh Word', 'Download Word') })),
      h('button', { class: 'btn small strong', onclick: function () { P.tools.reportDialog('pdf', true); } }, icon('pdfred'), h('span', { text: 'PDF' })),
      h('button', { class: 'btn small danger-text', onclick: function () { U.confirm(L('Hapus semua hasil', 'Delete all results'), L('Hapus semua kartu hasil analisis? Coding tidak terpengaruh.', 'Delete all result cards? Coding is not affected.'), L('Hapus', 'Delete'), true).then(function (ok) { if (!ok) return; A.snapshot(L('hapus semua hasil', 'delete all results')); st.project.queries = []; st.results = st.project.queries; st.editing = null; A.save(); A.renderExplorer(); A.renderRight(); }); } }, L('Hapus semua', 'Delete all'))];
  };
  // report blocks for all visible result cards (svg kept; PNG added by the caller for Word)
  R.reportBlocks = function () {
    var out = [], n = 0;
    (st.project.settings.order === 'new' ? st.results.slice().reverse() : st.results).forEach(function (a) {
      var def = Q.byId(a.type), o = a.type === 'aiask' ? null : R.output(a), b = [];
      b.push({ type: 'heading', text: a.custom.title || (def ? tr(def.title) : L('Tanya data (AI)', 'Ask the data (AI)')), level: 2 });
      if (a.type === 'aiask') { b.push({ type: 'para', text: L('Pertanyaan: ', 'Question: ') + (a.options.question || '') }); b.push({ type: 'para', text: (a.custom.answer || '') }); out.push(b); return; }
      if (!o || o.empty || o.error) return;
      (o.tables || []).forEach(function (t, i) { if (a.custom.hide && a.custom.hide['t' + i]) return; n++; b.push({ type: 'table', caption: (a.custom.titles && a.custom.titles['t' + i]) || t.title, cols: t.cols, aligns: t.aligns, rows: t.kwic ? t.rows.slice(0, 40) : t.rows, boldRows: t.boldRows, notes: t.notes }); });
      (o.charts || []).forEach(function (c, i) { if (a.custom.hide && a.custom.hide['c' + i]) return; b.push({ type: 'image', caption: c.title, svg: c.svg }); });
      var ip = a.custom.interp !== undefined ? a.custom.interp : (o.interp || []).join('\n\n');
      if (ip && !(a.custom.hide && a.custom.hide.i)) ip.split(/\n{2,}/).forEach(function (para) { b.push({ type: 'para', text: para }); });
      if (a.custom.note) b.push({ type: 'para', text: L('Catatan: ', 'Note: ') + a.custom.note, style: 'Note' });
      out.push(b);
    });
    return out;
  };
  // reliability sentence for the methods paragraph
  R.reliabilitySentence = function () {
    var k = st.results.filter(function (a) { return a.type === 'kappa'; })[0]; if (!k) return '';
    var o = R.output(k); if (!o || !o.tables || !o.tables[0]) return '';
    var vals = o.tables[0].rows.map(function (r) { return parseFloat(String(r[3]).replace(',', '.')); }).filter(function (v) { return !isNaN(v); }); if (!vals.length) return '';
    var mean = vals.reduce(function (x, y) { return x + y; }, 0) / vals.length, f = mean.toFixed(2);
    return P.lang() === 'en' ? 'Inter-coder agreement was assessed with Cohen\'s kappa on character units (mean κ = ' + f + ' across ' + vals.length + ' codes).' : 'Kesepakatan antar-coder dinilai dengan kappa Cohen pada unit karakter (rerata κ = ' + f.replace('.', ',') + ' pada ' + vals.length + ' kode).';
  };
  R.forget = function () { outputs = {}; };
})(PJQ);
