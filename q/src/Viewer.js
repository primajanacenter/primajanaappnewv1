/*
 * Primajana Q: right-pane viewers.
 *   home, project summary, sources (text with coding stripes; PDF pages and pictures with region coding;
 *   audio/video with timeline coding and a transcript editor), codes (references), cases (attributes),
 *   memos, sets, concept/mind maps (editable), framework matrices; plus the coding toolbar shown on selection.
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  var U = P.ui, h = U.h, icon = U.icon, L = U.L, C = P.core, A = P.app, st = A.st;
  var V = P.views = {};
  var cache = { player: null, pdf: {}, urls: {} };
  function tint(hex, a) { var n = parseInt(String(hex || '#5b3fb5').slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function codeColor(id) { var c = C.byId(st.project.codes, id); return c ? c.color : '#999'; }

  // ================================================================== home (no project open)
  V.home = function () {
    var logo = h('span', { class: 'logo big' }); logo.innerHTML = U.$('logoSvg').innerHTML;
    var feats = [
      ['doc', L('Semua jenis data', 'Every kind of data'), L('Word, PDF, teks, gambar, audio/video, survei, referensi Zotero/EndNote', 'Word, PDF, text, pictures, audio/video, surveys, Zotero/EndNote references')],
      ['code', L('Coding yang nyaman', 'Comfortable coding'), L('Pilih teks lalu ketik kode, in vivo, seret ke kode, coding wilayah PDF/gambar dan garis waktu', 'Select text and type a code, in vivo, drag to codes, PDF/picture regions and timelines')],
      ['grid', L('Kueri seperti NVivo', 'NVivo-style queries'), L('Frekuensi kata, pencarian teks, kueri coding, matriks, tabulasi silang, ko-okurensi', 'Word frequency, text search, coding queries, matrices, crosstabs, co-occurrence')],
      ['users', L('Kerja tim & reliabilitas', 'Teamwork & reliability'), L('Beberapa peneliti, gabung proyek, kappa Cohen, alfa Krippendorff', 'Several researchers, merge projects, Cohen\'s kappa, Krippendorff\'s alpha')],
      ['chart', L('Visualisasi', 'Visualisations'), L('Awan kata, tree map, sunburst, dendrogram, jaringan, peta pikiran dan konsep', 'Word clouds, tree maps, sunbursts, dendrograms, networks, mind and concept maps')],
      ['wand', L('Autocoding & AI', 'Autocoding & AI'), L('Tema, sentimen bahasa Indonesia, pola coding; AI dengan kunci API milik Anda', 'Themes, Indonesian sentiment, coding patterns; AI with your own API key')],
      ['word', L('Laporan siap pakai', 'Ready reports'), L('Word/PDF dengan codebook, tema–subtema–kutipan, ceklis COREQ & SRQR', 'Word/PDF with codebook, themes with quotes, COREQ & SRQR checklists')],
      ['qdpx', L('Terbuka', 'Open'), L('REFI-QDA (.qdpx) ke NVivo, ATLAS.ti, MAXQDA; migrasi ke RStudio', 'REFI-QDA (.qdpx) to NVivo, ATLAS.ti, MAXQDA; migrate to RStudio')]
    ];
    return h('div', { class: 'welcome', style: { maxWidth: '900px' } },
      h('div', { class: 'welcome-head' }, logo, h('div', null, h('h2', { text: 'Primajana Q' }), h('div', { class: 'muted', text: L('Analisis data kualitatif untuk penelitian kesehatan · Bahasa Indonesia & English', 'Qualitative data analysis for health research · Bahasa Indonesia & English') }))),
      h('div', { class: 'welcome-actions' },
        h('button', { class: 'wa primary', onclick: A.newProject }, icon('plus'), h('strong', { text: L('Proyek baru', 'New project') }), h('span', { text: L('Mulai dari data Anda sendiri', 'Start from your own data') })),
        h('button', { class: 'wa', onclick: function () { A.openSample('hipertensi'); } }, icon('flask'), h('strong', { text: L('Coba proyek contoh', 'Try the sample project') }), h('span', { text: P.samples.list[0].desc[P.lang()] })),
        h('button', { class: 'wa', onclick: function () { P.nav.open(); } }, icon('compass'), h('strong', { text: 'Navigator' }), h('span', { text: L('Pilih pendekatan analisis dan ikuti langkahnya', 'Choose an analysis approach and follow its steps') }))),
      st.projects.length ? h('div', null, h('h3', { text: L('Proyek terakhir', 'Recent projects') }), h('div', { class: 'home-grid' }, st.projects.slice(0, 8).map(function (m) {
        return h('button', { class: 'proj-card', onclick: function () { A.openProject(m.id); } }, h('strong', { text: m.name }), h('small', { text: (m.sources || 0) + L(' sumber · ', ' sources · ') + (m.codes || 0) + L(' kode', ' codes') + (m.updatedAt ? ' · ' + U.fmtDate(m.updatedAt) : '') }));
      }))) : null,
      h('h3', { text: L('Fitur', 'Features') }),
      h('div', { class: 'welcome-cats' }, feats.map(function (f) { return h('div', { class: 'wc' }, h('div', { class: 'wc-head' }, icon(f[0]), h('strong', { text: f[1] })), h('small', { text: f[2] })); })),
      h('h3', { text: L('Contoh lain', 'More samples') }),
      h('div', { class: 'home-grid' }, P.samples.list.slice(1).map(function (s) { return h('button', { class: 'proj-card', onclick: function () { A.openSample(s.key); } }, h('strong', { text: s.title[P.lang()] }), h('small', { text: s.desc[P.lang()] })); })),
      h('p', { class: 'privacy', style: { marginTop: '18px' }, text: L('Privasi: dokumen dan coding disimpan di browser Anda atau di Google Drive milik Anda sendiri, tidak di server Primajana. Hapus identitas partisipan sebelum mengimpor data.', 'Privacy: documents and coding are stored in your browser or in your own Google Drive, not on Primajana servers. Remove participant identifiers before importing data.') }),
      h('div', { class: 'welcome-about' }, h('small', { class: 'muted', text: 'Primajana Q ' + P.about.version + ' · © ' + P.about.year + ' ' + P.about.author.fullName + ', ' + P.about.affiliation[P.lang()] + ' · ' + P.about.operator.name })));
  };

  // ================================================================== project summary
  function summary() {
    var p = st.project, s = C.stats(p), pending = p.codings.filter(function (c) { return c.ai; }).length;
    var desc = h('textarea', { class: 'inp', rows: 3, placeholder: L('Deskripsi proyek: pertanyaan penelitian, konteks, partisipan…', 'Project description: research question, context, participants…') }); desc.value = p.description || '';
    desc.addEventListener('input', U.debounce(function () { p.description = desc.value; A.save(); }, 600));
    var m = P.guide.method(p.navigator.method);
    return h('div', { class: 'viewer' },
      h('div', { class: 'v-head' }, h('div', { class: 'v-title' }, h('h2', null, p.name, p.sample ? h('span', { class: 'kind-chip', text: L('proyek contoh', 'sample project') }) : null),
        h('div', { class: 'sub', text: L('Dibuat ', 'Created ') + U.fmtDate(p.createdAt) + ' · ' + L('diubah ', 'modified ') + U.fmtDate(p.updatedAt, true) + ' · ' + (P.backend.mode() === 'google' ? L('tersimpan di Google Drive', 'stored in Google Drive') : L('tersimpan di browser ini', 'stored in this browser')) })),
        h('div', { class: 'v-tools' }, h('button', { class: 'btn small', onclick: A.renameProject }, icon('edit'), h('span', { text: L('Ganti nama', 'Rename') })))),
      h('div', { class: 'v-body' },
        pending ? h('div', { class: 'pending-bar' }, icon('ai'), h('span', { text: L(pending + ' coding otomatis/AI menunggu ditinjau.', pending + ' automatic/AI codings await review.') }), h('button', { class: 'btn small', onclick: function () { P.tools.review(); } }, L('Tinjau', 'Review'))) : null,
        h('div', { class: 'stat-row' }, [[s.sources, L('sumber', 'sources')], [U.fmtNum(s.words), L('kata', 'words')], [s.codes, L('kode', 'codes')], [s.codings, L('referensi', 'references')], [s.cases, L('kasus', 'cases')], [s.memos, 'memo'], [p.coders.length, L('peneliti', 'researchers')]].concat(s.media ? [[C.fmtTime(s.media), 'audio/video']] : []).map(function (x) { return h('div', { class: 'stat' }, h('strong', { text: String(x[0]) }), h('span', { text: x[1] })); })),
        h('label', { class: 'field' }, h('span', { text: L('Deskripsi proyek', 'Project description') }), desc),
        h('div', { class: 'field' }, h('span', { text: L('Pendekatan analisis', 'Analysis approach') }),
          h('div', { class: 'row-fields' }, h('span', { text: m ? m.name[P.lang()] : L('Belum dipilih', 'Not chosen yet') }), h('button', { class: 'btn small', onclick: function () { P.nav.open(); } }, icon('compass'), h('span', { text: m ? L('Lihat langkah', 'See steps') : L('Pilih di Navigator', 'Choose in Navigator') })))),
        !p.sources.length ? h('div', { class: 'welcome', style: { marginTop: '10px' } }, h('h3', { text: L('Langkah pertama', 'First steps') }), h('ol', null,
          h('li', { text: L('Impor transkrip wawancara, FGD, dokumen, PDF, foto, rekaman, atau survei (tab Proyek → Impor data, atau seret berkas ke sini).', 'Import interview or focus group transcripts, documents, PDFs, photos, recordings or surveys (Project tab → Import data, or drag files here).') }),
          h('li', { text: L('Tetapkan partisipan sebagai kasus dengan atribut (Kasus & atribut).', 'Make participants cases with attributes (Cases & attributes).') }),
          h('li', { text: L('Buka sumber, pilih teks, lalu ketik nama kode.', 'Open a source, select text and type a code name.') }),
          h('li', { text: L('Jalankan kueri di tab Analisis, lalu unduh laporan di tab Laporan.', 'Run queries in the Analysis tab, then download the report in the Report tab.') })),
          h('div', { class: 'empty-actions', style: { justifyContent: 'flex-start' } }, h('button', { class: 'btn primary', onclick: function (e) { A.importMenu(e.currentTarget); } }, icon('import'), h('span', { text: L('Impor data', 'Import data') })), h('button', { class: 'btn', onclick: P.tools.pasteText }, icon('doc'), h('span', { text: L('Tempel teks', 'Paste text') })))) : null,
        p.audit.length ? h('div', null, h('h3', { style: { fontSize: '14px' }, text: L('Aktivitas terakhir (jejak audit)', 'Recent activity (audit trail)') }),
          h('div', { class: 'acc-list' }, p.audit.slice(-8).reverse().map(function (a) { return h('div', { class: 'hist-item' }, h('span', { class: 'hist-type', text: a.action }), h('span', { class: 'hist-detail', text: a.detail }), h('small', { class: 'muted', text: U.fmtDate(a.at, true) })); }))) : null));
  }

  // ================================================================== source viewer
  function srcCodings(src) {
    var p = st.project, hl = st.highlight, ids = null;
    if (hl !== 'all' && hl !== 'none' && hl !== 'ai') { ids = {}; [hl].concat(C.descendants(p.codes, hl)).forEach(function (x) { ids[x] = 1; }); }
    return p.codings.filter(function (c) {
      if (c.src !== src.id || c.kind !== 'code') return false;
      if (st.coderFilter !== '*' && (c.coder || '') !== st.coderFilter && !c.ai) return false;
      if (hl === 'ai') return !!c.ai;
      if (ids) return ids[c.code];
      return true;
    });
  }
  function header(src) {
    var p = st.project, cases = C.casesOfSource(p, src.id);
    var kindName = { text: L('Dokumen', 'Document'), pdf: 'PDF', image: L('Gambar', 'Picture'), media: /^video/.test(src.mime) ? 'Video' : 'Audio', survey: L('Jawaban survei', 'Survey answers'), ref: L('Referensi', 'Reference') }[src.kind] || src.kind;
    var hlSel = h('select', { class: 'inp', title: L('Sorot coding', 'Highlight coding'), onchange: function () { st.highlight = hlSel.value; A.renderRight(); } },
      [['all', L('Sorot: semua kode', 'Highlight: all codes')], ['none', L('Sorot: tidak ada', 'Highlight: none')], ['ai', L('Sorot: saran AI/otomatis', 'Highlight: AI/auto suggestions')]].concat(p.codes.map(function (c) { return [c.id, '→ ' + C.codePath(p, c.id)]; })).map(function (o) { return h('option', { value: o[0], text: o[1] }); }));
    hlSel.value = st.highlight;
    var coderSel = p.coders.length > 1 ? h('select', { class: 'inp', title: L('Tampilkan coding milik', 'Show coding by'), onchange: function () { st.coderFilter = coderSel.value; A.renderRight(); } },
      [['*', L('Semua peneliti', 'All researchers')]].concat(p.coders.map(function (u) { return [u.id, u.name]; })).map(function (o) { return h('option', { value: o[0], text: o[1] }); })) : null;
    if (coderSel) coderSel.value = st.coderFilter;
    return h('div', { class: 'v-head' },
      h('div', { class: 'v-title' }, h('h2', null, icon({ pdf: 'pdf', image: 'image', media: 'media', survey: 'survey', ref: 'ref' }[src.kind] || 'doc'), src.name),
        h('div', { class: 'sub' }, h('span', { text: kindName + (src.words ? ' · ' + U.fmtNum(src.words) + L(' kata', ' words') : '') + (src.duration ? ' · ' + C.fmtTime(src.duration) : '') }),
          cases.slice(0, 4).map(function (k) { return h('span', { class: 'case-chip', title: L('Buka kasus', 'Open case'), onclick: function () { A.open({ type: 'case', id: k.id }); } }, '' + k.name); }),
          cases.length > 4 ? h('span', { class: 'muted', text: '+' + (cases.length - 4) + L(' kasus', ' cases') }) : null,
          h('button', { class: 'link-small', onclick: function (e) { P.tools.assignCaseMenu(e.currentTarget, src); } }, cases.length ? L('ubah kasus', 'change case') : L('+ tetapkan kasus', '+ assign case')))),
      h('div', { class: 'v-tools' }, hlSel, coderSel,
        h('button', { class: 'btn small' + (st.stripes ? ' strong' : ''), title: L('Coding stripes (kode per paragraf)', 'Coding stripes (codes per paragraph)'), onclick: function () { st.stripes = !st.stripes; A.renderRight(); } }, icon('stripes')),
        src.kind !== 'media' && src.kind !== 'image' ? h('button', { class: 'btn small', title: L('Sunting teks (coding ikut bergeser)', 'Edit text (coding moves along)'), onclick: function () { P.tools.editText(src); } }, icon('edit')) : null,
        h('button', { class: 'btn small', title: L('Tindakan lain', 'More actions'), onclick: function (e) { P.tools.sourceMenu(e.currentTarget, src); } }, icon('more'))));
  }
  // build the text with highlights; returns element
  function textDoc(src, opts) {
    opts = opts || {};
    var p = st.project, text = src.text, codings = st.highlight === 'none' ? [] : srcCodings(src).filter(function (c) { return c.s !== undefined; });
    var stripeCodings = srcCodings(src).filter(function (c) { return c.s !== undefined; });
    var anns = p.annotations.filter(function (a) { return a.src === src.id; }), links = p.links.filter(function (l) { return l.src === src.id; });
    var styles = {}; (src.paras || []).forEach(function (x) { styles[x[0]] = x[2]; });
    var segAt = {}; (src.segments || []).forEach(function (g) { segAt[g.s] = g; });
    var doc = h('div', { class: 'doc' + (st.stripes ? '' : ' nostripes'), 'data-src': src.id });
    if (!text.length) { doc.appendChild(h('p', { class: 'hint', text: opts.empty || L('Sumber ini belum memiliki teks.', 'This source has no text yet.') })); return doc; }
    var re = /[^\n]*/g, m, frag = document.createDocumentFragment();
    while ((m = re.exec(text)) !== null) {
      var ps = m.index, pe = ps + m[0].length;
      if (m[0].length === 0) { re.lastIndex++; if (re.lastIndex > text.length) break; continue; }
      var cuts = {}; cuts[ps] = 1; cuts[pe] = 1;
      var inPara = codings.filter(function (c) { return c.s < pe && c.e > ps; });
      inPara.forEach(function (c) { if (c.s > ps) cuts[c.s] = 1; if (c.e < pe) cuts[c.e] = 1; });
      anns.concat(links).forEach(function (a) { if (a.s < pe && a.e > ps) { if (a.s > ps) cuts[a.s] = 1; if (a.e < pe) cuts[a.e] = 1; } });
      var spk = m[0].match(/^([^:\n]{1,32}):\s/); if (spk && !/^https?$/i.test(spk[1])) cuts[ps + spk[1].length + 1] = 1;
      var pts = Object.keys(cuts).map(Number).sort(function (a, b) { return a - b; }), ptext = h('div', { class: 'ptext' + (styles[ps] ? ' ' + styles[ps] : '') });
      if (segAt[ps] && src.kind === 'media') (function (g) { ptext.appendChild(h('span', { class: 'seg-time', contenteditable: 'false', 'data-t': g.t0, text: C.fmtTime(g.t0), onclick: function () { V.seek(g.t0, true); } })); })(segAt[ps]);
      for (var i = 0; i + 1 < pts.length; i++) {
        var a = pts[i], b = pts[i + 1]; if (b <= a) continue;
        var seenC = {}, cover = inPara.filter(function (c) { return c.s <= a && c.e >= b; }).sort(function (x, y) { return (x.e - x.s) - (y.e - y.s); }).filter(function (c) { if (seenC[c.code] && !c.ai) return false; seenC[c.code] = 1; return true; });
        var sp = h('span', { 'data-s': a, text: text.slice(a, b) }), cls = [];
        if (cover.length) { cls.push('hl'); sp.style.background = tint(codeColor(cover[0].code), cover.length > 1 ? 0.38 : 0.24); if (cover.length > 1) sp.style.boxShadow = 'inset 0 -2px 0 ' + codeColor(cover[1].code); if (cover.some(function (c) { return c.ai; })) cls.push('ai'); sp.setAttribute('data-tip', cover.map(function (c) { return C.codePath(p, c.code) + (c.ai ? ' (' + L('saran', 'suggested') + ')' : ''); }).join('\n')); }
        var an = anns.filter(function (x) { return x.s <= a && x.e >= b; }); if (an.length) { cls.push('ann'); sp.setAttribute('data-tip', (sp.getAttribute('data-tip') ? sp.getAttribute('data-tip') + '\n' : '') + '' + an.map(function (x) { return x.text; }).join(' | ')); }
        var lk = links.filter(function (x) { return x.s <= a && x.e >= b; })[0]; if (lk) { cls.push('lnk'); sp.setAttribute('data-tip', '↗ ' + C.itemName(p, lk.to) + (lk.note ? ': ' + lk.note : '')); sp.addEventListener('dblclick', function (lnk) { return function () { A.open({ type: lnk.to.type, id: lnk.to.id }); }; }(lk)); }
        if (spk && a === ps) cls.push('spk');
        if (cls.length) sp.className = cls.join(' ');
        ptext.appendChild(sp);
      }
      var sc = {}; stripeCodings.forEach(function (c) { if (c.s < pe && c.e > ps) sc[c.code] = sc[c.code] || !!c.ai; });
      var keys = Object.keys(sc), stripes = h('div', { class: 'stripes' }, keys.slice(0, 8).map(function (cid) {
        var c = C.byId(p.codes, cid); if (!c) return null;
        return h('button', { class: 'stripe' + (sc[cid] ? ' ai' : ''), style: { background: c.color }, title: C.codePath(p, cid), text: c.name, onclick: function () { st.highlight = st.highlight === cid ? 'all' : cid; A.renderRight(); } });
      }), keys.length > 8 ? h('span', { class: 'muted small', text: '+' + (keys.length - 8) }) : null);
      frag.appendChild(h('div', { class: 'para', 'data-ps': ps, 'data-pe': pe, 'data-t': segAt[ps] ? segAt[ps].t0 : null }, ptext, stripes));
    }
    doc.appendChild(frag);
    attachSelection(doc, src);
    return doc;
  }
  // map a DOM position to a text offset
  function posOf(node, off) {
    if (!node) return null;
    var el = node.nodeType === 3 ? node.parentNode : node;
    if (el.closest && el.closest('.seg-time')) { var pt = el.closest('.ptext'), first = pt && pt.querySelector('[data-s]'); return first ? +first.getAttribute('data-s') : null; }
    var span = el.closest ? el.closest('[data-s]') : null;
    if (span) return +span.getAttribute('data-s') + (node.nodeType === 3 ? off : (off > 0 ? span.textContent.length : 0));
    var para = el.closest ? el.closest('.para') : null;
    if (para) {
      var spans = para.querySelectorAll('[data-s]');
      if (node.nodeType !== 3 && node.childNodes && off < node.childNodes.length) { var child = node.childNodes[off], ds = child.querySelector ? (child.hasAttribute && child.hasAttribute('data-s') ? child : child.querySelector('[data-s]')) : null; if (ds) return +ds.getAttribute('data-s'); }
      var last = spans[spans.length - 1]; return last ? +last.getAttribute('data-s') + last.textContent.length : +para.getAttribute('data-pe');
    }
    return null;
  }
  function currentSel(doc) {
    var sel = window.getSelection(); if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    var r = sel.getRangeAt(0); if (!doc.contains(r.commonAncestorContainer)) return null;
    var a = posOf(r.startContainer, r.startOffset), b = posOf(r.endContainer, r.endOffset);
    if (a === null || b === null) return null;
    var s = Math.min(a, b), e = Math.max(a, b), src = C.byId(st.project.sources, doc.getAttribute('data-src')), t = src.text;
    while (s < e && /\s/.test(t[s])) s++; while (e > s && /\s/.test(t[e - 1])) e--;
    if (e <= s) return null;
    return { src: src.id, s: s, e: e, rect: r.getBoundingClientRect() };
  }
  function attachSelection(doc, src) {
    function check() { setTimeout(function () { var s = currentSel(doc); if (s) V.selBar(s); }, 10); }
    doc.addEventListener('mouseup', check);
    doc.addEventListener('keyup', function (e) { if (e.shiftKey) check(); });
    doc.addEventListener('touchend', function () { setTimeout(check, 250); });
    doc.addEventListener('dragstart', function (e) { var s = currentSel(doc); if (s) { e.dataTransfer.setData('application/x-pjq-sel', JSON.stringify({ src: s.src, s: s.s, e: s.e })); e.dataTransfer.setData('text/plain', src.text.slice(s.s, s.e)); } });
  }

  // ------------------------------------------------------------------ the coding toolbar
  var selBarEl = null;
  V.hideSelBar = function () { if (selBarEl) { selBarEl.remove(); selBarEl = null; } };
  document.addEventListener('pointerdown', function (e) { if (selBarEl && !selBarEl.contains(e.target) && !(e.target.closest && e.target.closest('.menu'))) V.hideSelBar(); }, true);
  // sel: { src, s, e } text, or { src, r } region, or { src, t0, t1 } time; rect for placement
  V.selBar = function (sel) {
    V.hideSelBar();
    var p = st.project, src = C.byId(p.sources, sel.src), isText = sel.s !== undefined;
    var preview = isText ? src.text.slice(sel.s, sel.e) : sel.r ? L('Wilayah ', 'Region ') + (sel.r.page !== undefined && src.kind === 'pdf' ? L('hlm ', 'p.') + (sel.r.page + 1) : '') : C.fmtTime(sel.t0) + '–' + C.fmtTime(sel.t1);
    var inp = h('input', { class: 'inp', type: 'text', placeholder: L('Ketik kode (Enter) atau kode baru…', 'Type a code (Enter) or a new code…'), 'aria-label': L('Kode', 'Code') });
    var sug = h('div', { class: 'sel-sug' }), active = 0, options = [];
    function doCode(codeId) { A.codeSelection(sel, codeId, 'code'); V.hideSelBar(); window.getSelection().removeAllRanges(); U.toast(L('Dikode ke ', 'Coded to ') + C.codePath(st.project, codeId), 'ok'); }
    function newCode(name) { var id; A.mutate(L('kode baru', 'new code'), function (pp) { id = C.ensureCode(pp, name).id; }); doCode(id); }
    function draw() {
      var q = inp.value.trim().toLowerCase(); U.clear(sug); options = [];
      if (q && !p.codes.some(function (c) { return c.name.toLowerCase() === q; })) options.push({ create: inp.value.trim() });
      p.codes.filter(function (c) { return !q || c.name.toLowerCase().indexOf(q) >= 0; }).slice(0, 30).forEach(function (c) { options.push({ code: c }); });
      if (active >= options.length) active = 0;
      options.forEach(function (o, i) {
        sug.appendChild(o.create ? h('button', { type: 'button', class: i === active ? 'on' : '', onclick: function () { newCode(o.create); } }, icon('plus'), h('span', { text: L('Kode baru: ', 'New code: ') + '“' + o.create + '”' }))
          : h('button', { type: 'button', class: i === active ? 'on' : '', onclick: function () { doCode(o.code.id); } }, h('span', { class: 'dot', style: { background: o.code.color, width: '9px', height: '9px', borderRadius: '50%', display: 'inline-block' } }), h('span', { text: o.code.name }), o.code.parent ? h('span', { class: 'path', text: ' · ' + C.codePath(p, o.code.parent) }) : null));
      });
      sug.hidden = !options.length;
    }
    inp.addEventListener('input', function () { active = 0; draw(); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(options.length - 1, active + 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); draw(); }
      else if (e.key === 'Enter') { e.preventDefault(); var o = options[active]; if (!o) return; if (o.create) newCode(o.create); else doCode(o.code.id); }
      else if (e.key === 'Escape') V.hideSelBar();
    });
    var recent = st.recentCodes.map(function (id) { return C.byId(p.codes, id); }).filter(Boolean).slice(0, 5);
    var covering = isText ? p.codings.filter(function (c) { return c.src === sel.src && c.kind === 'code' && c.s !== undefined && c.s < sel.e && c.e > sel.s; }) : [];
    var codesHere = {}; covering.forEach(function (c) { codesHere[c.code] = 1; });
    var bar = h('div', { class: 'sel-bar', role: 'dialog', 'aria-label': L('Coding', 'Coding') },
      h('div', { class: 'sel-info', text: '“' + (preview.length > 80 ? preview.slice(0, 78) + '…' : preview) + '”' }),
      inp, sug,
      recent.length ? h('div', { class: 'sel-row' }, recent.map(function (c) { return h('button', { class: 'chip-btn', title: L('Kode ke ', 'Code to ') + C.codePath(p, c.id), onclick: function () { doCode(c.id); } }, h('span', { class: 'dot', style: { background: c.color } }), h('span', { text: c.name })); })) : null,
      h('div', { class: 'sel-row' },
        isText ? h('button', { class: 'btn small', title: L('Buat kode dari kata-kata partisipan (in vivo)', 'Create a code from the participant\'s words (in vivo)'), onclick: function () { newCode(src.text.slice(sel.s, sel.e).replace(/\s+/g, ' ').replace(/^["“”']|["“”']$/g, '').slice(0, 60)); } }, 'In vivo') : null,
        h('button', { class: 'btn small', title: L('Tetapkan ke kasus', 'Assign to a case'), onclick: function (e) {
          U.dropdown(e.currentTarget, p.cases.map(function (k) { return { label: k.name, onclick: function () { A.codeSelection(sel, k.id, 'case'); V.hideSelBar(); } }; }).concat([{ sep: true }, { label: L('Kasus baru…', 'New case…'), onclick: function () { U.prompt(L('Kasus baru', 'New case'), L('Nama kasus', 'Case name'), '').then(function (v) { if (!v) return; var id; A.mutate(L('kasus baru', 'new case'), function (pp) { id = C.addCase(pp, v).id; }); A.codeSelection(sel, id, 'case'); V.hideSelBar(); }); } }]), L('Kasus', 'Case'));
        } }, icon('case'), h('span', { text: L('Kasus', 'Case') })),
        isText ? h('button', { class: 'btn small', title: L('Anotasi (komentar pada teks)', 'Annotation (comment on the text)'), onclick: function () { V.hideSelBar(); U.prompt(L('Anotasi', 'Annotation'), '“' + preview.slice(0, 80) + '”', '', true).then(function (v) { if (v) A.mutate(L('anotasi', 'annotation'), function (pp) { C.addAnnotation(pp, sel.src, sel.s, sel.e, v); }); }); } }, icon('note')) : null,
        isText ? h('button', { class: 'btn small', title: L('Tautan lihat-juga ke sumber, kode, kasus, atau memo', 'See-also link to a source, code, case or memo'), onclick: function (e) { P.tools.linkMenu(e.currentTarget, sel); } }, icon('link')) : null,
        isText ? h('button', { class: 'btn small', title: L('Memo dari kutipan ini', 'Memo from this extract'), onclick: function () { V.hideSelBar(); var m; A.mutate(L('memo baru', 'new memo'), function (pp) { m = C.addMemo(pp, (src.name + ': ' + preview).slice(0, 60), '“' + preview + '” (' + src.name + ')\n\n', { type: 'source', id: src.id }); C.addLink(pp, sel.src, sel.s, sel.e, { type: 'memo', id: m.id }); }); A.open({ type: 'memo', id: m.id }); } }, icon('memo')) : null,
        isText && covering.length ? h('button', { class: 'btn small danger-text', title: L('Hapus coding dari bagian terpilih', 'Remove coding from the selection'), onclick: function (e) {
          U.dropdown(e.currentTarget, Object.keys(codesHere).map(function (cid) { return { label: L('Hapus dari ', 'Uncode from ') + C.codePath(p, cid), onclick: function () { A.mutate(L('hapus coding', 'uncode'), function (pp) { C.uncode(pp, cid, sel.src, sel.s, sel.e, st.coderFilter === '*' ? pp.currentCoder : st.coderFilter); }); V.hideSelBar(); } }; }));
        } }, icon('trash')) : null));
    document.body.appendChild(bar); selBarEl = bar; draw();
    var rect = sel.rect || { left: window.innerWidth / 2 - 170, bottom: 120, top: 100 }, bw = bar.offsetWidth, bh = bar.offsetHeight;
    var left = Math.max(8, Math.min(window.innerWidth - bw - 8, rect.left)), top = rect.bottom + 8;
    if (top + bh > window.innerHeight - 8) top = Math.max(8, rect.top - bh - 8);
    bar.style.left = left + 'px'; bar.style.top = top + 'px';
    if (!U.smallScreen()) setTimeout(function () { inp.focus(); }, 20);
  };

  // ------------------------------------------------------------------ region coding (PDF pages, pictures)
  function regionLayer(wrap, src, page) {
    var p = st.project;
    srcCodings(src).filter(function (c) { return c.r && (c.r.page || 0) === (page || 0); }).forEach(function (c) {
      var col = codeColor(c.code);
      wrap.appendChild(h('div', { class: 'region' + (c.ai ? ' ai' : ''), style: { left: (c.r.x * 100) + '%', top: (c.r.y * 100) + '%', width: (c.r.w * 100) + '%', height: (c.r.h * 100) + '%', borderColor: col, background: tint(col, 0.1) }, title: C.codePath(p, c.code),
        onclick: function (e) { e.stopPropagation(); U.dropdown(e.currentTarget, [{ label: L('Buka kode ', 'Open code ') + C.byId(p.codes, c.code).name, onclick: function () { A.open({ type: 'code', id: c.code }); } }, { label: L('Hapus coding wilayah ini', 'Remove this region coding'), onclick: function () { A.mutate(L('hapus coding', 'uncode'), function (pp) { C.removeCoding(pp, c.id); }); } }]); } },
        h('span', { style: { background: col }, text: C.byId(p.codes, c.code) ? C.byId(p.codes, c.code).name : '?' })));
    });
    var draft = null, start = null;
    wrap.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || e.target.closest('.region')) return;
      var r = wrap.getBoundingClientRect(); start = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
      draft = h('div', { class: 'region draft' }); wrap.appendChild(draft); try { wrap.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
    });
    wrap.addEventListener('pointermove', function (e) {
      if (!draft) return; var r = wrap.getBoundingClientRect(), x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      draft._r = { x: Math.min(x, start.x), y: Math.min(y, start.y), w: Math.abs(x - start.x), h: Math.abs(y - start.y) };
      draft.style.left = draft._r.x * 100 + '%'; draft.style.top = draft._r.y * 100 + '%'; draft.style.width = draft._r.w * 100 + '%'; draft.style.height = draft._r.h * 100 + '%';
    });
    wrap.addEventListener('pointerup', function (e) {
      if (!draft) return; var rr = draft._r; var rect = draft.getBoundingClientRect(); draft.remove(); draft = null;
      if (rr && rr.w > 0.01 && rr.h > 0.01) V.selBar({ src: src.id, r: { page: page || 0, x: rr.x, y: rr.y, w: rr.w, h: rr.h }, rect: rect });
    });
  }
  function pdfPages(src, host) {
    var c = cache.pdf[src.id];
    function draw(doc) {
      var width = Math.min(880, (host.clientWidth || 800) - 10), jobs = [];
      c.sizes = c.sizes || [];
      var n = Math.min(doc.numPages, c.shown || 10);
      for (var i = 1; i <= n; i++) (function (i) {
        var cv = c.canvases[i];
        var wrap = h('div', { class: 'page-wrap' }), label = h('div', { class: 'page-no', text: L('Halaman ', 'Page ') + i + ' / ' + doc.numPages });
        host.appendChild(label); host.appendChild(wrap);
        if (cv) { wrap.appendChild(cv); regionLayer(wrap, src, i - 1); return; }
        jobs.push(doc.getPage(i).then(function (page) {
          var vp0 = page.getViewport({ scale: 1 }), scale = width / vp0.width, vp = page.getViewport({ scale: scale * (window.devicePixelRatio || 1) });
          c.sizes[i - 1] = [Math.round(vp0.width), Math.round(vp0.height)];
          var canvas = document.createElement('canvas'); canvas.width = vp.width; canvas.height = vp.height; canvas.style.width = width + 'px';
          return page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise.then(function () { c.canvases[i] = canvas; wrap.appendChild(canvas); regionLayer(wrap, src, i - 1); });
        }));
      })(i);
      if (doc.numPages > n) host.appendChild(h('button', { class: 'btn', text: L('Tampilkan halaman berikutnya', 'Show more pages'), onclick: function () { c.shown = n + 10; A.renderRight(); } }));
      Promise.all(jobs).then(function () { if (!src.pageSizes || src.pageSizes.length < c.sizes.length) { src.pageSizes = c.sizes.slice(); A.save(); } });
    }
    if (c && c.doc) { draw(c.doc); return; }
    host.appendChild(h('p', { class: 'hint', text: L('Memuat halaman PDF…', 'Loading PDF pages…') }));
    c = cache.pdf[src.id] = { canvases: {}, shown: 10 };
    Promise.all([P.importer.pdfjs(), A.getBlob(src.blob)]).then(function (r) {
      if (!r[1]) throw new Error(L('Berkas PDF tidak ditemukan di penyimpanan.', 'The PDF file was not found in storage.'));
      return r[0].getDocument({ data: r[1].slice() }).promise;
    }).then(function (doc) { c.doc = doc; U.clear(host); draw(doc); }).catch(function (e) { delete cache.pdf[src.id]; U.clear(host); host.appendChild(h('p', { class: 'error-box', text: U.errMsg(e) })); });
  }
  function imageView(src, host) {
    var wrap = h('div', { class: 'pic-wrap' }), img = h('img', { alt: src.name, draggable: 'false' });
    wrap.appendChild(img); host.appendChild(wrap);
    var url = cache.urls[src.id];
    if (url) img.src = url; else A.blobUrl(src).then(function (u) { if (u) { cache.urls[src.id] = u; img.src = u; } else host.appendChild(h('p', { class: 'error-box', text: L('Berkas gambar tidak ditemukan.', 'The picture file was not found.') })); });
    regionLayer(wrap, src, 0);
  }

  // ------------------------------------------------------------------ media
  function player(src) {
    if (cache.player && cache.player.src === src.id) return cache.player;
    if (cache.player) { try { cache.player.el.pause(); } catch (e) { /* ignore */ } }
    var el = document.createElement(/^video/.test(src.mime) ? 'video' : 'audio'); el.controls = true; el.preload = 'metadata';
    cache.player = { src: src.id, el: el };
    A.blobUrl(src).then(function (u) { if (u) el.src = u; });
    el.addEventListener('timeupdate', function () { V.onTime(src, el.currentTime); });
    el.addEventListener('loadedmetadata', function () { if (el.duration && isFinite(el.duration) && Math.abs((src.duration || 0) - el.duration) > 0.5) { src.duration = el.duration; A.save(); } });
    return cache.player;
  }
  V.seek = function (t, play) { if (cache.player) { cache.player.el.currentTime = t; if (play) cache.player.el.play().catch(function () {}); } };
  V.onTime = function (src, t) {
    var tl = document.querySelector('.timeline[data-src="' + src.id + '"]');
    if (tl) { var ph = tl.querySelector('.tl-play'); if (ph && src.duration) ph.style.left = 'calc(8px + (100% - 16px) * ' + (t / src.duration) + ')'; }
    var now = null; (src.segments || []).forEach(function (g) { if (t >= g.t0 && t < (g.t1 || g.t0 + 0.01)) now = g; });
    document.querySelectorAll('.doc[data-src="' + src.id + '"] .para').forEach(function (pEl) { var on = now && +pEl.getAttribute('data-ps') === now.s; pEl.classList.toggle('seg-now', !!on); });
  };
  function timeline(src) {
    var p = st.project, dur = src.duration || Math.max.apply(null, (src.segments || []).map(function (g) { return g.t1 || g.t0; }).concat([1]));
    var tl = h('div', { class: 'timeline', 'data-src': src.id, title: L('Seret untuk memilih rentang waktu lalu beri kode', 'Drag to select a time span, then code it') });
    var axis = h('div', { class: 'tl-axis' }); for (var i = 0; i <= 6; i++) axis.appendChild(h('span', { style: { left: (i / 6 * 100) + '%' }, text: C.fmtTime(dur * i / 6) }));
    tl.appendChild(axis);
    var segRow = h('div', { class: 'tl-row' }, h('span', { class: 'lab', text: L('transkrip', 'transcript') }));
    (src.segments || []).forEach(function (g) { segRow.appendChild(h('div', { class: 'tl-seg', style: { left: (g.t0 / dur * 100) + '%', width: (Math.max(0.2, ((g.t1 || g.t0) - g.t0) / dur * 100)) + '%' } })); });
    tl.appendChild(segRow);
    var byCode = {};
    srcCodings(src).forEach(function (c) {
      var t0 = c.t0, t1 = c.t1;
      if (c.s !== undefined && src.segments) { t0 = C.timeAt(src, c.s); t1 = C.timeAt(src, Math.max(c.s, c.e - 1)); if (t0 === null) return; var g = (src.segments || []).filter(function (x) { return c.e - 1 >= x.s && c.e - 1 < x.e; })[0]; if (g) t1 = Math.max(t1 || t0, g.t1 || t0); }
      if (t0 === undefined || t0 === null) return;
      (byCode[c.code] = byCode[c.code] || []).push({ t0: t0, t1: t1 || t0 + 1, c: c });
    });
    Object.keys(byCode).forEach(function (cid) {
      var code = C.byId(p.codes, cid); if (!code) return;
      var row = h('div', { class: 'tl-row' }, h('span', { class: 'lab', text: code.name }));
      byCode[cid].forEach(function (x) { row.appendChild(h('div', { class: 'tl-bar', style: { left: (x.t0 / dur * 100) + '%', width: Math.max(0.4, (x.t1 - x.t0) / dur * 100) + '%', background: code.color, opacity: x.c.ai ? 0.5 : 0.9 }, title: code.name + ' ' + C.fmtTime(x.t0) + '–' + C.fmtTime(x.t1), onclick: function (e) { e.stopPropagation(); V.seek(x.t0, true); } })); });
      tl.appendChild(row);
    });
    tl.appendChild(h('div', { class: 'tl-play', style: { left: '8px' } }));
    var sel = null, start = null;
    function tAt(e) { var r = tl.getBoundingClientRect(); return Math.max(0, Math.min(dur, (e.clientX - r.left - 8) / (r.width - 16) * dur)); }
    tl.addEventListener('pointerdown', function (e) { if (e.target.closest('.tl-bar')) return; start = tAt(e); sel = h('div', { class: 'tl-sel' }); tl.appendChild(sel); try { tl.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } });
    tl.addEventListener('pointermove', function (e) { if (!sel) return; var t = tAt(e), a = Math.min(t, start), b = Math.max(t, start); sel._t = [a, b]; sel.style.left = 'calc(8px + (100% - 16px) * ' + (a / dur) + ')'; sel.style.width = 'calc((100% - 16px) * ' + ((b - a) / dur) + ')'; });
    tl.addEventListener('pointerup', function (e) {
      if (!sel) return; var t = sel._t, rect = sel.getBoundingClientRect(); sel.remove(); sel = null;
      if (!t || t[1] - t[0] < dur / 400) { V.seek(start, false); return; }
      V.selBar({ src: src.id, t0: t[0], t1: t[1], rect: rect });
    });
    return tl;
  }
  function transcriptEditor(src) {
    var rows = C.textToTranscript(src), pl = cache.player, wrap = h('div', null), tbody = h('tbody');
    function row(r) {
      var t0 = h('input', { class: 'inp', value: C.fmtTime(r.t0), title: L('Waktu mulai (klik dua kali untuk memutar)', 'Start time (double-click to play)') }), sp = h('input', { class: 'inp', value: r.speaker || '', placeholder: L('Pembicara', 'Speaker') }), tx = h('textarea');
      tx.value = r.text || '';
      t0.addEventListener('dblclick', function () { var v = C.parseTime(t0.value); if (v !== null) V.seek(v, true); });
      var tr = h('tr', null, h('td', { class: 't' }, t0), h('td', { class: 'sp' }, sp), h('td', null, tx), h('td', null, h('button', { class: 'icon-btn', title: L('Hapus baris', 'Delete row'), onclick: function () { tr.remove(); } }, icon('trash'))));
      tr._get = function () { return { t0: C.parseTime(t0.value) || 0, speaker: sp.value.trim(), text: tx.value }; };
      return tr;
    }
    rows.forEach(function (r) { tbody.appendChild(row(r)); });
    function addAtNow() { var t = pl ? pl.el.currentTime : 0, tr = row({ t0: t, speaker: '', text: '' }); var trs = Array.prototype.slice.call(tbody.children), after = trs.filter(function (x) { return x._get().t0 <= t; }).pop(); if (after) after.after(tr); else tbody.insertBefore(tr, tbody.firstChild); tr.querySelector('textarea').focus(); }
    function saveTr() {
      var list = Array.prototype.slice.call(tbody.children).map(function (tr) { return tr._get(); }).filter(function (r) { return r.text.trim(); }).sort(function (a, b) { return a.t0 - b.t0; });
      list.forEach(function (r, i) { r.t1 = list[i + 1] ? list[i + 1].t0 : (src.duration || r.t0 + 5); });
      var tt = C.transcriptToText(list);
      A.mutate(L('simpan transkrip', 'save transcript'), function (pp) { C.editSourceText(pp, src.id, tt.text); src.segments = tt.segments; });
      U.toast(L('Transkrip disimpan.', 'Transcript saved.'), 'ok');
    }
    wrap.addEventListener('keydown', function (e) {
      if (!pl) return;
      if ((e.ctrlKey || e.metaKey) && e.code === 'Space') { e.preventDefault(); if (pl.el.paused) pl.el.play(); else pl.el.pause(); }
      else if ((e.ctrlKey || e.metaKey) && e.key === 'ArrowLeft') { e.preventDefault(); pl.el.currentTime = Math.max(0, pl.el.currentTime - 3); }
      else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); addAtNow(); }
    });
    var speed = h('select', { class: 'inp', style: { width: 'auto' }, title: L('Kecepatan putar', 'Playback speed'), onchange: function () { if (pl) pl.el.playbackRate = +speed.value; } }, ['0.5', '0.75', '1', '1.25', '1.5'].map(function (v) { return h('option', { value: v, text: v + '×' }); }));
    speed.value = pl ? String(pl.el.playbackRate) : '1';
    U.append(wrap, [h('div', { class: 'tr-tools' },
      h('button', { class: 'btn small primary', onclick: saveTr }, icon('save'), h('span', { text: L('Simpan transkrip', 'Save transcript') })),
      h('button', { class: 'btn small', onclick: addAtNow }, icon('plus'), h('span', { text: L('Baris di waktu sekarang', 'Row at current time') })), speed,
      h('button', { class: 'btn small', onclick: function () { U.pickFiles('.vtt,.srt,.txt').then(function (f) { if (!f[0]) return; P.importer.readAny(f[0]).then(function (r) { var rr = r.rows || P.importer.parseTimestamped(r.text || ''); U.clear(tbody); rr.forEach(function (x) { tbody.appendChild(row(x)); }); U.toast(L('Transkrip dimuat; tekan Simpan.', 'Transcript loaded; press Save.'), ''); }); }); } }, icon('import'), h('span', { text: L('Impor .vtt/.srt', 'Import .vtt/.srt') })),
      h('button', { class: 'btn small', onclick: function () { P.tools.autoTranscribe(src); } }, icon('mic'), h('span', { text: L('Transkripsi otomatis', 'Auto-transcribe') }))),
      h('p', { class: 'map-hint' }, h('span', { class: 'kbd', text: 'Ctrl+Space' }), L(' putar/jeda · ', ' play/pause · '), h('span', { class: 'kbd', text: 'Ctrl+←' }), L(' mundur 3 detik · ', ' back 3 s · '), h('span', { class: 'kbd', text: 'Ctrl+Enter' }), L(' baris baru di waktu sekarang', ' new row at current time')),
      h('table', { class: 'tr-table' }, tbody)]);
    return wrap;
  }

  function sourceView(src) {
    var p = st.project, body = h('div', { class: 'v-body' }), v = h('div', { class: 'viewer' }, header(src), body);
    var pending = p.codings.filter(function (c) { return c.src === src.id && c.ai; }).length;
    if (pending) body.appendChild(h('div', { class: 'pending-bar' }, icon('ai'), h('span', { text: L(pending + ' saran coding di sumber ini (garis putus-putus).', pending + ' suggested codings in this source (dashed).') }), h('button', { class: 'btn small', onclick: function () { P.tools.review(src.id); } }, L('Tinjau', 'Review'))));
    if (src.kind === 'pdf') {
      var mode = st.pdfMode || 'text', host = h('div', { class: 'pages' });
      body.appendChild(h('div', { class: 'tabs-inline seg' }, h('button', { class: mode === 'text' ? 'on' : '', onclick: function () { st.pdfMode = 'text'; A.renderRight(); } }, L('Teks', 'Text')), h('button', { class: mode === 'pages' ? 'on' : '', onclick: function () { st.pdfMode = 'pages'; A.renderRight(); } }, L('Halaman (coding wilayah)', 'Pages (region coding)'))));
      if (mode === 'pages') { body.appendChild(host); setTimeout(function () { pdfPages(src, host); }, 0); }
      else body.appendChild(textDoc(src, { empty: L('PDF ini tidak memuat teks yang dapat dibaca (mungkin hasil pindai). Gunakan tab Halaman untuk coding wilayah.', 'This PDF has no readable text (probably scanned). Use the Pages tab for region coding.') }));
    } else if (src.kind === 'image') {
      body.appendChild(h('p', { class: 'map-hint', text: L('Seret di atas gambar untuk memilih wilayah, lalu beri kode. Catatan gambar di bawah juga dapat dikode.', 'Drag over the picture to select a region, then code it. The picture log below can be coded too.') }));
      imageView(src, body);
      body.appendChild(h('h3', { style: { fontSize: '14px', marginTop: '16px' }, text: L('Catatan gambar', 'Picture log') }));
      body.appendChild(textDoc(src, { empty: L('Belum ada catatan. Klik ikon pensil di atas untuk menulis deskripsi gambar.', 'No log yet. Click the pencil icon above to describe the picture.') }));
    } else if (src.kind === 'media') {
      var pl = player(src), box = h('div', { class: 'media-box' }, pl.el, timeline(src));
      body.appendChild(box);
      var mode2 = st.mediaMode || 'read';
      body.appendChild(h('div', { class: 'tabs-inline seg', style: { marginTop: '12px' } }, h('button', { class: mode2 === 'read' ? 'on' : '', onclick: function () { st.mediaMode = 'read'; A.renderRight(); } }, L('Transkrip (coding)', 'Transcript (coding)')), h('button', { class: mode2 === 'edit' ? 'on' : '', onclick: function () { st.mediaMode = 'edit'; A.renderRight(); } }, L('Sunting transkrip', 'Edit transcript'))));
      body.appendChild(mode2 === 'edit' ? transcriptEditor(src) : textDoc(src, { empty: L('Belum ada transkrip. Buka "Sunting transkrip" untuk mengetik, mengimpor .vtt/.srt, atau transkripsi otomatis.', 'No transcript yet. Open "Edit transcript" to type, import .vtt/.srt or auto-transcribe.') }));
    } else body.appendChild(textDoc(src));
    var anns = p.annotations.filter(function (a) { return a.src === src.id; });
    if (anns.length) body.appendChild(h('div', { class: 'ann-list' }, h('strong', { text: L('Anotasi', 'Annotations') + ' (' + anns.length + ')' }), anns.map(function (a) {
      return h('div', { class: 'ann-item' }, icon('note'), h('div', { class: 'grow' }, h('q', { text: src.text.slice(a.s, Math.min(a.e, a.s + 120)) }), h('div', { text: a.text })),
        h('button', { class: 'icon-btn', title: L('Ubah', 'Edit'), onclick: function () { U.prompt(L('Anotasi', 'Annotation'), '', a.text, true).then(function (v) { if (v) A.mutate(L('ubah anotasi', 'edit annotation'), function () { a.text = v; }); }); } }, icon('edit')),
        h('button', { class: 'icon-btn', title: L('Hapus', 'Delete'), onclick: function () { A.mutate(L('hapus anotasi', 'delete annotation'), function (pp) { pp.annotations = pp.annotations.filter(function (x) { return x !== a; }); }); } }, icon('trash')));
    })));
    if (st.view.pos !== undefined) setTimeout(function () { V.flash(src, st.view.pos, st.view.end); }, 30);
    return v;
  }
  V.flash = function (src, s, e) {
    var doc = document.querySelector('.doc[data-src="' + src.id + '"]'); if (!doc) return;
    var spans = Array.prototype.slice.call(doc.querySelectorAll('[data-s]')).filter(function (sp) { var a = +sp.getAttribute('data-s'), b = a + sp.textContent.length; return a < (e || s + 1) && b > s; });
    if (spans[0]) { spans[0].scrollIntoView({ block: 'center' }); spans.forEach(function (sp) { sp.classList.remove('flash'); void sp.offsetWidth; sp.classList.add('flash'); }); }
    if (src.kind === 'media' && src.segments) { var t = C.timeAt(src, s); if (t !== null) V.seek(t, false); }
    delete st.view.pos; delete st.view.end;
  };

  // ================================================================== code viewer
  function refBlock(c, src, ctxLen) {
    var p = st.project, coder = C.byId(p.coders, c.coder), body;
    if (c.s !== undefined) {
      var before = src.text.slice(Math.max(0, c.s - ctxLen), c.s), after = src.text.slice(c.e, c.e + ctxLen);
      body = h('div', { class: 'ref-text' }, ctxLen ? h('span', { class: 'ctx', text: (c.s - ctxLen > 0 ? '…' : '') + before }) : null, h('span', { text: src.text.slice(c.s, c.e) }), ctxLen ? h('span', { class: 'ctx', text: after + (c.e + ctxLen < src.text.length ? '…' : '') }) : null);
    } else if (c.r) body = h('div', { class: 'ref-text', text: L('Wilayah ', 'Region ') + (src.kind === 'pdf' ? L('halaman ', 'page ') + (c.r.page + 1) + ' ' : '') + '(' + Math.round(c.r.w * 100) + '% × ' + Math.round(c.r.h * 100) + '%)' });
    else body = h('div', { class: 'ref-text', text: '⏱ ' + C.fmtTime(c.t0) + '–' + C.fmtTime(c.t1) });
    var cases = C.casesOfSource(p, src.id).filter(function (k) { return c.s === undefined || (C.caseRanges(p, k.id)[src.id] || []).some(function (r) { return c.s < r[1] && c.e > r[0]; }); });
    return h('div', { class: 'ref' + (c.ai ? ' ai' : '') }, body,
      h('div', { class: 'ref-meta' }, cases.length ? h('span', { text: '' + cases.map(function (k) { return k.name; }).join(', ') }) : null, coder ? h('span', { text: '' + coder.name }) : null,
        src.segments && c.s !== undefined && C.timeAt(src, c.s) !== null ? h('span', { text: '⏱ ' + C.fmtTime(C.timeAt(src, c.s)) }) : null, c.ai ? h('span', { class: 'chip warn', text: L('saran', 'suggested') }) : null,
        h('span', { class: 'spacer' }),
        c.ai ? h('button', { class: 'link-small', onclick: function () { A.mutate(L('terima saran', 'accept suggestion'), function (pp) { C.acceptAI(pp, [c.id], true); }); } }, L('Terima', 'Accept')) : null,
        c.ai ? h('button', { class: 'link-small danger-text', onclick: function () { A.mutate(L('tolak saran', 'reject suggestion'), function (pp) { C.acceptAI(pp, [c.id], false); }); } }, L('Tolak', 'Reject')) : null,
        h('button', { class: 'link-small', onclick: function () { A.open({ type: 'source', id: src.id, pos: c.s, end: c.e }); } }, L('Buka di sumber', 'Open in source')),
        !c.ai ? h('button', { class: 'link-small danger-text', onclick: function () { A.mutate(L('hapus coding', 'uncode'), function (pp) { C.removeCoding(pp, c.id); }); } }, L('Hapus coding', 'Uncode')) : null));
  }
  function codeView(code) {
    var p = st.project, deep = st.codeDeep !== false, cs = C.codingsOf(p, code.id, { deep: deep, ai: true }), stx = C.codeStats(p, code.id), kids = C.children(p.codes, code.id);
    var desc = h('textarea', { class: 'inp', rows: 2, placeholder: L('Deskripsi/definisi kode: apa yang termasuk dan tidak termasuk', 'Code description/definition: what is in and out') }); desc.value = code.desc || '';
    desc.addEventListener('input', U.debounce(function () { code.desc = desc.value; A.save(); }, 600));
    var bySrc = {}; cs.forEach(function (c) { (bySrc[c.src] = bySrc[c.src] || []).push(c); });
    var ctx = st.ctxLen === undefined ? 0 : st.ctxLen;
    var ctxSel = h('select', { class: 'inp', title: L('Konteks di sekitar kutipan', 'Context around extracts'), onchange: function () { st.ctxLen = +ctxSel.value; A.renderRight(); } }, [[0, L('Tanpa konteks', 'No context')], [80, L('Konteks pendek', 'Short context')], [250, L('Konteks panjang', 'Long context')]].map(function (o) { return h('option', { value: o[0], text: o[1] }); }));
    ctxSel.value = String(ctx);
    var memo = p.memos.filter(function (m) { return m.linked && m.linked.type === 'code' && m.linked.id === code.id; })[0];
    return h('div', { class: 'viewer' },
      h('div', { class: 'v-head' }, h('div', { class: 'v-title' }, h('h2', null, h('span', { class: 'dot', style: { display: 'inline-block', width: '14px', height: '14px', borderRadius: '50%', background: code.color } }), C.codePath(p, code.id)),
        h('div', { class: 'sub', text: stx.sources + L(' sumber · ', ' sources · ') + stx.refs + L(' referensi', ' references') + (kids.length ? ' · ' + kids.length + L(' kode anak', ' child codes') : '') + (code.auto ? ' · ' + L('dibuat otomatis', 'auto-created') + ' (' + code.auto + ')' : '') })),
        h('div', { class: 'v-tools' }, kids.length ? h('label', { class: 'check small' }, h('input', { type: 'checkbox', checked: deep, onchange: function (e) { st.codeDeep = e.target.checked; A.renderRight(); } }), L('Sertakan kode anak', 'Include child codes')) : null, ctxSel,
          h('button', { class: 'btn small', onclick: function () { if (memo) A.open({ type: 'memo', id: memo.id }); else { var m; A.mutate(L('memo kode', 'code memo'), function (pp) { m = C.addMemo(pp, 'Memo: ' + code.name, '', { type: 'code', id: code.id }); }); A.open({ type: 'memo', id: m.id }); } } }, icon('memo'), h('span', { text: memo ? L('Buka memo', 'Open memo') : L('Memo kode', 'Code memo') })),
          h('button', { class: 'btn small', onclick: function (e) { P.tools.codeMenu(e.currentTarget, code); } }, icon('more')))),
      h('div', { class: 'v-body' }, h('label', { class: 'field' }, h('span', { text: L('Deskripsi', 'Description') }), desc),
        !cs.length ? h('p', { class: 'hint', text: L('Belum ada coding. Buka sumber, pilih teks, lalu ketik nama kode ini, atau seret teks ke kode ini.', 'No coding yet. Open a source, select text and type this code\'s name, or drag text onto this code.') }) : null,
        Object.keys(bySrc).map(function (sid) {
          var src = C.byId(p.sources, sid); if (!src) return null;
          var list = bySrc[sid].sort(function (a, b) { return (a.s || 0) - (b.s || 0) || (a.t0 || 0) - (b.t0 || 0); });
          return h('div', null, h('div', { class: 'refs-src' }, icon({ pdf: 'pdf', image: 'image', media: 'media', survey: 'survey' }[src.kind] || 'doc'), h('button', { class: 'link-small', style: { fontWeight: 600, fontSize: '13.5px' }, onclick: function () { A.open({ type: 'source', id: sid }); }, text: src.name }),
            h('span', { class: 'muted small', text: list.length + L(' referensi · cakupan ', ' references · coverage ') + (src.text.length ? (C.coverage(p, sid, code.id) * 100).toFixed(1) + '%' : '—') })),
            list.map(function (c) { return refBlock(c, src, ctx); }));
        })));
  }

  // ================================================================== case viewer
  function caseView(k) {
    var p = st.project, cls = C.byId(p.classifications, k.classification), cr = C.caseRanges(p, k.id);
    var clsSel = h('select', { class: 'inp', onchange: function () { A.mutate(L('klasifikasi kasus', 'case classification'), function () { k.classification = clsSel.value; }); } }, [h('option', { value: '', text: '—' })].concat(p.classifications.map(function (c) { return h('option', { value: c.id, text: c.name }); })));
    clsSel.value = k.classification || '';
    var grid = h('div', { class: 'attr-grid' });
    (cls ? cls.attrs : C.allAttrs(p)).forEach(function (a) {
      var vals = C.attrValues(p, a.id), inp = h('input', { class: 'inp', value: k.attrs[a.id] === undefined ? '' : k.attrs[a.id], list: 'dl_' + a.id, type: a.type === 'number' ? 'text' : 'text', inputmode: a.type === 'number' ? 'decimal' : null });
      inp.addEventListener('change', function () { A.snapshot(L('ubah atribut', 'edit attribute')); k.attrs[a.id] = inp.value.trim(); A.save(); });
      U.append(grid, [h('label', { text: a.name }), h('div', null, inp, h('datalist', { id: 'dl_' + a.id }, vals.map(function (v) { return h('option', { value: v }); })))]);
    });
    var codesHere = p.codes.map(function (c) { var n = C.refCount(C.R.and(cr, C.rangesOf(p, c.id, { deep: false }))); return { c: c, n: n }; }).filter(function (x) { return x.n; }).sort(function (a, b) { return b.n - a.n; });
    var srcs = Object.keys(cr).map(function (sid) { return C.byId(p.sources, sid); }).filter(Boolean);
    return h('div', { class: 'viewer' },
      h('div', { class: 'v-head' }, h('div', { class: 'v-title' }, h('h2', null, icon('case'), k.name), h('div', { class: 'sub', text: srcs.length + L(' sumber · ', ' sources · ') + codesHere.length + L(' kode', ' codes') })),
        h('div', { class: 'v-tools' }, h('button', { class: 'btn small', onclick: function (e) { P.tools.caseMenu(e.currentTarget, k); } }, icon('more')))),
      h('div', { class: 'v-body' },
        h('label', { class: 'field' }, h('span', { text: L('Klasifikasi', 'Classification') }), clsSel),
        h('h3', { style: { fontSize: '14px' }, text: L('Atribut', 'Attributes') }), grid.children.length ? grid : h('p', { class: 'hint', text: L('Belum ada atribut. Buka Kasus & atribut untuk menambahkannya.', 'No attributes yet. Open Cases & attributes to add some.') }),
        h('h3', { style: { fontSize: '14px' }, text: L('Sumber', 'Sources') }), h('div', null, srcs.map(function (s) { return h('button', { class: 'case-chip', style: { marginRight: '6px' }, onclick: function () { A.open({ type: 'source', id: s.id }); }, text: s.name }); })),
        h('h3', { style: { fontSize: '14px' }, text: L('Kode pada kasus ini', 'Codes in this case') }),
        codesHere.length ? h('div', { class: 'tscroll' }, h('table', { class: 'rt' }, h('tbody', null, codesHere.map(function (x) { return h('tr', null, h('td', { class: 'txt' }, h('button', { class: 'link-small', text: C.codePath(p, x.c.id), onclick: function () { A.open({ type: 'code', id: x.c.id }); } })), h('td', { class: 'num', text: String(x.n) })); })))) : h('p', { class: 'hint', text: L('Belum ada coding.', 'No coding yet.') })));
  }

  // ================================================================== memo editor
  function memoView(m) {
    var p = st.project, ta = h('textarea', { class: 'memo-ta', placeholder: L('Tulis gagasan, refleksi, keputusan analitis…', 'Write ideas, reflections, analytic decisions…') }); ta.value = m.text || '';
    ta.addEventListener('input', U.debounce(function () { m.text = ta.value; m.updatedAt = Date.now(); A.save(); }, 500));
    var name = h('input', { class: 'inp', value: m.name }); name.addEventListener('change', function () { m.name = name.value.trim() || m.name; A.save(); A.renderExplorer(); });
    var linkSel = h('select', { class: 'inp', onchange: function () { var v = linkSel.value; m.linked = v ? { type: v.split(':')[0], id: v.split(':')[1] } : null; A.save(); A.renderExplorer(); } },
      [h('option', { value: '', text: L('Tidak terkait', 'Not linked') })].concat(p.sources.map(function (s) { return h('option', { value: 'source:' + s.id, text: L('Sumber: ', 'Source: ') + s.name }); }), p.codes.map(function (c) { return h('option', { value: 'code:' + c.id, text: L('Kode: ', 'Code: ') + C.codePath(p, c.id) }); }), p.cases.map(function (k) { return h('option', { value: 'case:' + k.id, text: L('Kasus: ', 'Case: ') + k.name }); })));
    linkSel.value = m.linked ? m.linked.type + ':' + m.linked.id : '';
    return h('div', { class: 'viewer' },
      h('div', { class: 'v-head' }, h('div', { class: 'v-title' }, h('h2', null, icon('memo'), m.name), h('div', { class: 'sub', text: L('Diubah ', 'Modified ') + U.fmtDate(m.updatedAt, true) + L(' · tersimpan otomatis', ' · saved automatically') })),
        h('div', { class: 'v-tools' }, m.linked ? h('button', { class: 'btn small', onclick: function () { A.open({ type: m.linked.type, id: m.linked.id }); } }, icon('link'), h('span', { text: C.itemName(p, m.linked) })) : null)),
      h('div', { class: 'v-body' }, h('div', { class: 'row-fields' }, h('label', { class: 'field', style: { flex: 1 } }, h('span', { text: L('Judul', 'Title') }), name), h('label', { class: 'field', style: { flex: 1 } }, h('span', { text: L('Terkait dengan', 'Linked to') }), linkSel)), ta));
  }

  // ================================================================== set viewer
  function setView(s) {
    var p = st.project;
    return h('div', { class: 'viewer' },
      h('div', { class: 'v-head' }, h('div', { class: 'v-title' }, h('h2', null, icon('set'), s.name), h('div', { class: 'sub', text: s.items.length + L(' anggota', ' members') })),
        h('div', { class: 'v-tools' }, h('button', { class: 'btn small', onclick: function () { P.tools.setMembers(s); } }, icon('edit'), h('span', { text: L('Atur anggota', 'Edit members') })))),
      h('div', { class: 'v-body' }, s.items.length ? s.items.map(function (it) {
        return h('div', { class: 'ex-item', role: 'button', tabindex: 0, onclick: function () { A.open(it); } }, icon(it.type === 'source' ? 'doc' : it.type), h('span', { class: 'nm', text: C.itemName(p, it) || '?' }), h('span', { class: 'kind-chip', text: it.type }));
      }) : h('p', { class: 'hint', text: L('Set kosong. Pakai set untuk membatasi kueri, mis. "Wawancara desa".', 'Empty set. Use sets to scope queries, e.g. "Village interviews".') })));
  }

  // ================================================================== map editor (mind map / concept map)
  function mapView(m) {
    var p = st.project, W = 1100, H = 700, selN = null, selE = null, linkFrom = null, mode = '';
    var svgNS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('width', W); svg.setAttribute('height', H);
    var hint = h('div', { class: 'map-hint' });
    function se(tag, attrs) { var e = document.createElementNS(svgNS, tag); Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); }); return e; }
    function nodeSize(n) { var w = Math.max(70, Math.min(220, P.viz.textW(n.label, 13) + 26)); return { w: w, h: 34 }; }
    function draw() {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var defs = se('defs'); var mk = se('marker', { id: 'mArr', viewBox: '0 0 10 10', refX: '10', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' }); mk.appendChild(se('path', { d: 'M0,0L10,5L0,10z', fill: '#9c8fcf' })); defs.appendChild(mk); svg.appendChild(defs);
      var byId = {}; m.nodes.forEach(function (n) { byId[n.id] = n; });
      m.edges.forEach(function (e, i) {
        var a = byId[e.from], b = byId[e.to]; if (!a || !b) return;
        var sb = nodeSize(b), dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy) || 1, k = Math.min(sb.w / 2 / Math.abs(dx / len || 1e-9), sb.h / 2 / Math.abs(dy / len || 1e-9));
        var ex = b.x - dx / len * Math.min(k, len), ey = b.y - dy / len * Math.min(k, len);
        var path = 'M' + a.x + ',' + a.y + 'L' + ex.toFixed(1) + ',' + ey.toFixed(1);
        var hit = se('path', { d: path, class: 'map-edge-hit' }), line = se('path', { d: path, class: 'map-edge' + (selE === i ? ' sel' : '') });
        if (m.kind === 'concept') line.setAttribute('marker-end', 'url(#mArr)');
        hit.addEventListener('click', function (ev) { ev.stopPropagation(); selE = i; selN = null; draw(); });
        hit.addEventListener('dblclick', function () { U.prompt(L('Label hubungan', 'Link label'), L('Label', 'Label'), e.label || '').then(function (v) { if (v !== null) { A.snapshot(L('label hubungan', 'link label')); e.label = v; A.save(); draw(); } }); });
        svg.appendChild(line); svg.appendChild(hit);
        if (e.label) { var t = se('text', { x: ((a.x + b.x) / 2).toFixed(1), y: ((a.y + b.y) / 2 - 5).toFixed(1), 'text-anchor': 'middle', 'font-size': '11.5', fill: '#645e78' }); t.textContent = e.label; svg.appendChild(t); }
      });
      m.nodes.forEach(function (n) {
        var sz = nodeSize(n), g = se('g', { class: 'map-node' + (selN === n.id ? ' sel' : ''), transform: 'translate(' + n.x + ',' + n.y + ')' });
        var col = n.color || '#5b3fb5';
        g.appendChild(se('rect', { x: -sz.w / 2, y: -sz.h / 2, width: sz.w, height: sz.h, rx: m.kind === 'mind' ? 17 : 5, fill: n.ref ? P.viz.shade(col, 0.82) : '#fff', stroke: col }));
        var t = se('text', { 'text-anchor': 'middle', y: '4.5', fill: '#1f1b2d' }); t.textContent = P.viz.trunc(n.label, 13, sz.w - 14); g.appendChild(t);
        var drag = null;
        g.addEventListener('pointerdown', function (ev) {
          ev.stopPropagation();
          if (linkFrom && linkFrom !== n.id) { A.snapshot(L('hubungkan', 'connect')); m.edges.push({ from: linkFrom, to: n.id, label: '' }); linkFrom = null; mode = ''; setHint(); A.save(); draw(); return; }
          selN = n.id; selE = null;
          var pt = toSvg(ev); drag = { dx: pt.x - n.x, dy: pt.y - n.y, moved: false }; try { g.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
          draw();
        });
        g.addEventListener('pointermove', function (ev) { if (!drag) return; var pt = toSvg(ev); n.x = Math.round(Math.max(40, Math.min(W - 40, pt.x - drag.dx))); n.y = Math.round(Math.max(20, Math.min(H - 20, pt.y - drag.dy))); drag.moved = true; g.setAttribute('transform', 'translate(' + n.x + ',' + n.y + ')'); });
        g.addEventListener('pointerup', function () { if (drag && drag.moved) { A.save(); draw(); } drag = null; });
        g.addEventListener('dblclick', function () {
          if (n.ref) { A.open(n.ref); return; }
          U.prompt(L('Teks simpul', 'Node text'), L('Teks', 'Text'), n.label).then(function (v) { if (v) { A.snapshot(L('ubah simpul', 'edit node')); n.label = v; A.save(); draw(); } });
        });
        svg.appendChild(g);
      });
    }
    function toSvg(ev) { var r = svg.getBoundingClientRect(); return { x: (ev.clientX - r.left) * W / r.width, y: (ev.clientY - r.top) * H / r.height }; }
    svg.addEventListener('pointerdown', function () { selN = null; selE = null; if (mode === 'link') { linkFrom = null; mode = ''; setHint(); } draw(); });
    function setHint() { hint.textContent = mode === 'link' ? L('Klik simpul tujuan untuk menghubungkan.', 'Click the target node to connect.') : L('Seret simpul untuk memindah · klik dua kali untuk mengubah teks atau membuka item · klik dua kali garis untuk memberi label.', 'Drag nodes to move · double-click to edit text or open the item · double-click a line to label it.'); }
    function addNode(label, ref, color) {
      A.snapshot(L('tambah simpul', 'add node'));
      var base = selN ? m.nodes.filter(function (n) { return n.id === selN; })[0] : null, id = 'n' + C.uid('');
      var ang = Math.random() * Math.PI * 2, n = { id: id, x: Math.round(base ? base.x + 180 * Math.cos(ang) : 160 + Math.random() * (W - 320)), y: Math.round(base ? base.y + 120 * Math.sin(ang) : 100 + Math.random() * (H - 200)), label: label, ref: ref || null, color: color || '#5b3fb5' };
      n.x = Math.max(60, Math.min(W - 60, n.x)); n.y = Math.max(30, Math.min(H - 30, n.y));
      m.nodes.push(n); if (base && m.kind === 'mind') m.edges.push({ from: base.id, to: id, label: '' });
      selN = id; A.save(); draw();
    }
    function autoLayout() {
      A.snapshot(L('tata letak', 'layout'));
      if (!m.nodes.length) return;
      var root = m.nodes[0], kids = {}, seen = {}; m.edges.forEach(function (e) { (kids[e.from] = kids[e.from] || []).push(e.to); (kids[e.to] = kids[e.to] || []).push(e.from); });
      var byId = {}; m.nodes.forEach(function (n) { byId[n.id] = n; });
      root.x = W / 2; root.y = H / 2; seen[root.id] = 1;
      (function place(id, a0, a1, r) {
        var ch = (kids[id] || []).filter(function (x) { return !seen[x] && byId[x]; }); ch.forEach(function (x) { seen[x] = 1; });
        ch.forEach(function (x, i) { var a = a0 + (a1 - a0) * (i + 0.5) / ch.length, n = byId[x]; n.x = Math.round(W / 2 + r * 1.55 * Math.cos(a)); n.y = Math.round(H / 2 + r * Math.sin(a)); place(x, a0 + (a1 - a0) * i / ch.length, a0 + (a1 - a0) * (i + 1) / ch.length, r + 120); });
      })(root.id, 0, Math.PI * 2, 150);
      m.nodes.forEach(function (n, i) { if (!seen[n.id]) { n.x = 80 + (i * 140) % (W - 160); n.y = H - 40; } n.x = Math.max(60, Math.min(W - 60, n.x)); n.y = Math.max(30, Math.min(H - 30, n.y)); });
      A.save(); draw();
    }
    setHint(); draw();
    var del = function () {
      if (selN) { A.snapshot(L('hapus simpul', 'delete node')); m.nodes = m.nodes.filter(function (n) { return n.id !== selN; }); m.edges = m.edges.filter(function (e) { return e.from !== selN && e.to !== selN; }); selN = null; }
      else if (selE !== null) { A.snapshot(L('hapus hubungan', 'delete link')); m.edges.splice(selE, 1); selE = null; }
      A.save(); draw();
    };
    var keyH = function (e) { if ((e.key === 'Delete' || e.key === 'Backspace') && (selN || selE !== null) && !/input|textarea/i.test(e.target.tagName)) { e.preventDefault(); del(); } };
    document.addEventListener('keydown', keyH);
    setTimeout(function () { var obs = new MutationObserver(function () { if (!document.body.contains(svg)) { document.removeEventListener('keydown', keyH); obs.disconnect(); } }); obs.observe(document.body, { childList: true, subtree: true }); }, 0);
    return h('div', { class: 'viewer' },
      h('div', { class: 'v-head' }, h('div', { class: 'v-title' }, h('h2', null, icon('map'), m.name), h('div', { class: 'sub', text: (m.kind === 'mind' ? L('Peta pikiran', 'Mind map') : L('Peta konsep', 'Concept map')) + ' · ' + m.nodes.length + L(' simpul', ' nodes') })),
        h('div', { class: 'v-tools' },
          h('button', { class: 'btn small', onclick: function () { U.prompt(L('Simpul baru', 'New node'), L('Teks', 'Text'), '').then(function (v) { if (v) addNode(v); }); } }, icon('plus'), h('span', { text: L('Simpul', 'Node') })),
          h('button', { class: 'btn small', onclick: function (e) { U.dropdown(e.currentTarget, p.codes.map(function (c) { return { label: C.codePath(p, c.id), onclick: function () { addNode(c.name, { type: 'code', id: c.id }, c.color); } }; }).concat(p.cases.length ? [{ sep: true }] : [], p.cases.map(function (k) { return { label: '' + k.name, onclick: function () { addNode(k.name, { type: 'case', id: k.id }, '#8d6e63'); } }; }), p.sources.length ? [{ sep: true }] : [], p.sources.map(function (s) { return { label: '' + s.name, onclick: function () { addNode(s.name, { type: 'source', id: s.id }, '#3b7dd8'); } }; })), L('Item proyek', 'Project item')); } }, icon('code'), h('span', { text: L('Item proyek', 'Project item') })),
          h('button', { class: 'btn small', onclick: function () { if (!selN) { U.toast(L('Pilih simpul asal dulu.', 'Select the source node first.'), ''); return; } linkFrom = selN; mode = 'link'; setHint(); } }, icon('link'), h('span', { text: L('Hubungkan', 'Connect') })),
          h('button', { class: 'btn small', onclick: del }, icon('trash')),
          h('button', { class: 'btn small', onclick: autoLayout }, L('Tata letak otomatis', 'Auto layout')),
          h('button', { class: 'btn small', onclick: function () { var s = new XMLSerializer().serializeToString(svg).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI, Arial, sans-serif"'); U.svgToPng(s, 2).then(function (r) { if (r) U.download(U.safeName(m.name) + '.png', 'image/png', new Blob([r.png], { type: 'image/png' })); }); } }, icon('export'), h('span', { text: 'PNG' })))),
      h('div', { class: 'v-body' }, hint, h('div', { class: 'map-wrap' }, svg)));
  }

  // ================================================================== framework matrix
  function frameworkView(f) {
    var p = st.project, rows = f.rows.filter(function (id) { return C.byId(p.cases, id); }), cols = f.cols.filter(function (id) { return C.byId(p.codes, id); });
    function fill(kid, cid, ta, force) {
      var x = P.analysis.frameworkCell(p, kid, cid, 1200);
      if (!x.refs) return;
      if (!ta.value.trim() || force) { ta.value = x.text; f.cells[kid + '|' + cid] = x.text; }
    }
    var table = h('table', { class: 'fw' }, h('thead', null, h('tr', null, h('th', { text: L('Kasus', 'Case') }), cols.map(function (cid) { var c = C.byId(p.codes, cid); return h('th', null, h('span', { class: 'dot', style: { display: 'inline-block', width: '9px', height: '9px', borderRadius: '50%', background: c.color, marginRight: '5px' } }), C.codePath(p, cid)); }))),
      h('tbody', null, rows.map(function (kid) {
        var k = C.byId(p.cases, kid);
        return h('tr', null, h('td', null, h('button', { class: 'link-small', style: { fontWeight: 600 }, text: k.name, onclick: function () { A.open({ type: 'case', id: kid }); } })), cols.map(function (cid) {
          var key = kid + '|' + cid, ta = h('textarea', { placeholder: L('Ringkasan…', 'Summary…') }); ta.value = f.cells[key] || '';
          ta.addEventListener('input', U.debounce(function () { f.cells[key] = ta.value; A.save(); }, 500));
          var n = P.analysis.frameworkCell(p, kid, cid).refs;
          return h('td', null, ta, h('div', { class: 'cell-tools' }, h('span', { text: n + L(' ref', ' refs') }), n ? h('button', { class: 'link-small', text: L('isi kutipan', 'fill extracts'), onclick: function () { A.snapshot(L('isi sel', 'fill cell')); fill(kid, cid, ta, true); A.save(); } }) : null));
        }));
      })));
    return h('div', { class: 'viewer' },
      h('div', { class: 'v-head' }, h('div', { class: 'v-title' }, h('h2', null, icon('framework'), f.name), h('div', { class: 'sub', text: rows.length + L(' kasus × ', ' cases × ') + cols.length + L(' kode', ' codes') })),
        h('div', { class: 'v-tools' },
          h('button', { class: 'btn small', onclick: function () { P.tools.frameworkSetup(f); } }, icon('edit'), h('span', { text: L('Baris & kolom', 'Rows & columns') })),
          h('button', { class: 'btn small', onclick: function () { A.snapshot(L('isi otomatis', 'auto-fill')); var n = 0; rows.forEach(function (kid) { cols.forEach(function (cid) { var key = kid + '|' + cid; if (!(f.cells[key] || '').trim()) { var x = P.analysis.frameworkCell(p, kid, cid, 1200); if (x.refs) { f.cells[key] = x.text; n++; } } }); }); A.save(); A.renderRight(); U.toast(L(n + ' sel diisi kutipan. Ringkas dengan kata-kata Anda.', n + ' cells filled with extracts. Summarise in your own words.'), 'ok'); } }, icon('wand'), h('span', { text: L('Isi sel kosong', 'Fill empty cells') })))),
      h('div', { class: 'v-body' }, h('p', { class: 'map-hint', text: L('Metode framework: ringkas inti pengalaman setiap kasus untuk setiap tema dengan kata-kata Anda sendiri, sertakan rujukan kutipan penting. Matriks ikut masuk ke laporan Word.', 'Framework method: summarise each case\'s experience of each theme in your own words, with references to key quotes. The matrix is included in the Word report.') }), h('div', { class: 'fw-wrap' }, table)));
  }

  V.render = function (view) {
    var p = st.project;
    if (!view || view.type === 'summary' || view.type === 'home') return summary();
    var list = { source: p.sources, code: p.codes, case: p.cases, memo: p.memos, set: p.sets, map: p.maps, framework: p.frameworks }[view.type], item = list ? C.byId(list, view.id) : null;
    if (!item) { st.view = { type: 'summary' }; return summary(); }
    if (view.type === 'source') return sourceView(item);
    if (view.type === 'code') return codeView(item);
    if (view.type === 'case') return caseView(item);
    if (view.type === 'memo') return memoView(item);
    if (view.type === 'set') return setView(item);
    if (view.type === 'map') return mapView(item);
    if (view.type === 'framework') return frameworkView(item);
    return summary();
  };
  V.dropCaches = function (srcId) { if (srcId) { delete cache.pdf[srcId]; if (cache.urls[srcId]) { URL.revokeObjectURL(cache.urls[srcId]); delete cache.urls[srcId]; } if (cache.player && cache.player.src === srcId) cache.player = null; } };
})(PJQ);
