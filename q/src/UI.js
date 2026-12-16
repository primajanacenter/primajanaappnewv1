/*
 * Primajana Q: shared user-interface helpers (same look and behaviour as Primajana Stats).
 *   DOM builder, icons, toasts, busy overlay, modals, menus (bottom sheets on phones), tooltips,
 *   resizable panels, mobile pane switch, guided tour, downloads, SVG → PNG.
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  var U = P.ui = {};
  P.lang = function () { return U.lang || 'id'; };
  var L = U.L = function (id, en) { return P.lang() === 'en' ? en : id; };
  function $(id) { return document.getElementById(id); }
  U.$ = $;
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;            // trusted markup only: icons and SVG charts built with escaping
      else if (k.indexOf('on') === 0) el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else if (k === 'style' && typeof v === 'object') Object.keys(v).forEach(function (s) { el.style[s] = v[s]; });
      else if (k === 'title') { el.setAttribute('data-tip', v); if (!attrs['aria-label']) el.setAttribute('aria-label', v); }
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(el, x); }); return; }
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  function clear(el) { while (el && el.firstChild) el.removeChild(el.firstChild); return el; }
  U.h = h; U.append = append; U.clear = clear;
  function sv(d, extra) { return '<svg viewBox="0 0 24 24"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' + (extra || '') + '</svg>'; }
  var ICON = {
    import: sv('M12 3v12m0 0l-4-4m4 4l4-4M4 17v3h16v-3'), export: sv('M12 15V3m0 0L8 7m4-4l4 4M4 17v3h16v-3'), open: sv('M3 7h6l2 2h10v10H3z'),
    plus: sv('M12 5v14M5 12h14'), minus: sv('M6 12h12'), close: sv('M6 6l12 12M18 6L6 18'), trash: sv('M4 7h16M9 7V4h6v3m-8 0l1 13h8l1-13'),
    edit: sv('M4 20h4L19 9l-4-4L4 16z'), copy: sv('M8 8h12v12H8zM4 16V4h12'), save: sv('M5 3h11l3 3v15H5zM8 3v6h8V3M8 21v-7h8v7'),
    more: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="19" r="1.8" fill="currentColor"/></svg>',
    caret: sv('M9 6l6 6-6 6'), down: sv('M6 9l6 6 6-6'), up: sv('M6 15l6-6 6 6'), back: sv('M15 6l-6 6 6 6'),
    doc: sv('M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7'), pdf: sv('M6 3h9l4 4v14H6zM14 3v5h5', '<text x="12.5" y="17" font-size="6" font-family="Arial" font-weight="700" text-anchor="middle" fill="currentColor">PDF</text>'),
    image: sv('M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4', '<circle cx="15.5" cy="9" r="1.5" fill="currentColor"/>'), media: sv('M4 6h16v12H4zM10 9v6l5-3z'),
    survey: sv('M5 4h14v16H5zM8 8h8M8 12h8M8 16h5'), ref: sv('M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11'),
    code: sv('M4 4h7v7H4zM13 13h7v7h-7zM11 7.5h4.5V13'), case: sv('M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6'),
    memo: sv('M5 3h14v18l-4-3H5zM8 8h8M8 12h6'), set: sv('M4 6h7v7H4zM13 4h7v7h-7zM9 15h7v6H9z'), map: sv('M12 12m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0M5 5l4.5 4.5M19 5l-4.5 4.5M5 19l4.5-4.5M19 19l-4.5-4.5'),
    framework: sv('M3 4h18v16H3zM3 9h18M3 14h18M9 4v16'), search: sv('M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4'),
    grid: sv('M4 4h16v16H4zM4 10h16M4 15h16M10 4v16M15 4v16'), list: sv('M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01'),
    users: sv('M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.7-3.5 3.3-5.5 6.5-5.5s5.8 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.8c2 .7 3.3 2.5 3.7 5.2'),
    chart: sv('M5 20V10m5 10V4m5 16v-7m5 7v-4'), wand: sv('M4 20L15 9M14 4v3M18 6h-3M20 10h-3M17 3l-1 2M11 6l1 1'),
    ai: sv('M12 3l1.8 4.6L18 9.5l-4.2 1.9L12 16l-1.8-4.6L6 9.5l4.2-1.9zM18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z'),
    review: sv('M4 12l5 5L20 6'), undo: sv('M9 7H4v5M4 12a8 8 0 1 1 2.3 5.7'), folder: sv('M3 7h6l2 2h10v10H3z'), link: sv('M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'),
    note: sv('M4 4h16v12H9l-5 4z'), play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor"/></svg>',
    rewind: sv('M11 18l-7-6 7-6zM20 18l-7-6 7-6z'), mic: sv('M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3'),
    word: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3" fill="#2b579a"/><path d="M7 8l1.6 8L12 9l3.4 7L17 8" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    pdfred: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3" fill="#c62828"/><text x="12" y="15.5" font-size="7" font-family="Arial" font-weight="700" text-anchor="middle" fill="#fff">PDF</text></svg>',
    rlogo: '<svg viewBox="0 0 24 24"><ellipse cx="11" cy="10.5" rx="9" ry="6.5" fill="#9aa3ad"/><ellipse cx="11.5" cy="10.5" rx="6" ry="4" fill="#fff"/><path d="M9 7.5h5.2c1.6 0 2.6.9 2.6 2.2 0 1-.6 1.7-1.6 2l2.3 4.8h-2.7l-2-4.4h-1.3v4.4H9z" fill="#2266b8"/><path d="M11.5 9.3v1.9h2.3c.6 0 1-.4 1-.95s-.4-.95-1-.95z" fill="#fff"/></svg>',
    qdpx: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3" fill="#2a9d8f"/><path d="M8 8h8M8 12h8M8 16h5" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
    html: sv('M8 7l-5 5 5 5M16 7l5 5-5 5'), print: sv('M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z'), eye: sv('M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'),
    eyeoff: sv('M3 3l18 18M10.6 6.2A10 10 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-3.2 3.8M6.4 7.6C4.2 9.2 3 12 3 12s4 6 9 6a9 9 0 0 0 3.6-.8M9.9 10a3 3 0 0 0 4.2 4.1'),
    help: sv('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17.2v.1'), info: sv('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.1'),
    compass: sv('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', '<path d="M15.5 8.5l-2 5-5 2 2-5z" fill="currentColor"/>'), book: sv('M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7M8 11h7'),
    flask: sv('M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-9V3M7.5 14h9'), check: sv('M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11'),
    merge: sv('M6 3v6a6 6 0 0 0 6 6h6M6 21v-6M15 12l3 3-3 3'), palette: sv('M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.9-.7-1.3-.7-2.2 0-.9.8-1.6 1.7-1.6H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z'),
    google: '<svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>',
    settings: sv('M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 12a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L14.5 3h-5l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.6 7.6 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z'),
    highlight: sv('M9 11l-5 5v4h4l5-5M14 4l6 6-7 7-6-6z'), stripes: sv('M5 4v16M10 4v16M15 4v10M20 4v6')
  };
  U.ICON = ICON;
  function icon(name) { return h('span', { class: 'ico', html: ICON[name] || '' }); }
  U.icon = icon;

  // ------------------------------------------------------------------ feedback
  U.toast = function (msg, kind) {
    var el = h('div', { class: 'toast ' + (kind || ''), text: msg });
    $('toasts').appendChild(el);
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 400); }, kind === 'error' ? 7000 : 3500);
  };
  U.busy = function (msg, frac) {
    var o = $('busy');
    if (msg === false) { o.hidden = true; return; }
    o.hidden = false; $('busyMsg').textContent = msg;
    var bar = $('busyBar'); bar.style.width = (frac === undefined ? 0 : Math.round(frac * 100)) + '%';
    bar.parentNode.style.visibility = frac === undefined ? 'hidden' : 'visible';
  };
  U.errMsg = function (e) {
    var m = (e && e.message) || String(e);
    var map = {
      PDFJS_LOAD: L('Pembaca PDF tidak dapat dimuat (perlu internet).', 'The PDF reader could not be loaded (internet needed).'),
      SHEETJS_LOAD: L('Pembaca Excel tidak dapat dimuat (perlu internet). Simpan sebagai CSV bila offline.', 'The Excel reader could not be loaded (internet needed). Save as CSV when offline.'),
      UNSUPPORTED: L('Jenis berkas belum didukung.', 'This file type is not supported.'),
      ZIP_INVALID: L('Berkas rusak atau bukan arsip yang valid.', 'The file is damaged or not a valid archive.'),
      QDPX_INVALID: L('Berkas bukan proyek REFI-QDA (.qdpx) yang valid.', 'Not a valid REFI-QDA (.qdpx) project.'),
      DOCX_INVALID: L('Berkas Word tidak valid.', 'Not a valid Word file.'),
      STORAGE_FULL: L('Penyimpanan browser penuh. Hapus proyek lama atau masuk dengan Google untuk menyimpan di Drive.', 'Browser storage is full. Delete old projects or sign in with Google to store in Drive.'),
      AI_NO_KEY: L('Kunci API belum diisi di Pengaturan AI.', 'No API key yet in AI settings.'),
      AI_BAD_JSON: L('Jawaban AI tidak dapat dibaca. Coba lagi atau pilih model lain.', 'The AI answer could not be read. Try again or choose another model.'),
      GOOGLE_SESSION_EXPIRED: L('Sesi Google berakhir. Masuk lagi untuk melanjutkan.', 'Your Google session ended. Sign in again to continue.'),
      QUERY_SYNTAX: L('Ekspresi pencarian tidak valid.', 'Invalid search expression.'), QUERY_PAREN: L('Tanda kurung tidak seimbang.', 'Unbalanced parentheses.'), QUERY_EMPTY: L('Pencarian kosong.', 'Empty search.')
    };
    return map[m] || m;
  };
  U.modal = function (title, body, buttons, opts) {
    U.closeModal();
    opts = opts || {};
    var box = h('div', { class: 'modal-box' + (opts.wide ? ' wide' : '') + (opts.xwide ? ' xwide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'modal-head' }, h('h2', { text: title }), h('button', { class: 'icon-btn', title: L('Tutup', 'Close'), onclick: function () { U.closeModal(); if (opts.onClose) opts.onClose(); } }, icon('close'))),
      h('div', { class: 'modal-body' }, body),
      buttons && buttons.length ? h('div', { class: 'modal-foot' }, buttons.map(function (b) {
        return h('button', { class: 'btn ' + (b.primary ? 'primary' : '') + (b.danger ? ' danger' : ''), text: b.label, disabled: b.disabled, onclick: b.onclick });
      })) : null);
    var wrap = h('div', { class: 'modal', onclick: function (ev) { if (ev.target === wrap && !opts.sticky) { U.closeModal(); if (opts.onClose) opts.onClose(); } } }, box);
    $('modalRoot').appendChild(wrap);
    var f = box.querySelector('input:not([type=checkbox]),textarea,select,button.primary'); if (f && !opts.noFocus) setTimeout(function () { f.focus(); }, 30);
    return box;
  };
  U.closeModal = function () { clear($('modalRoot')); };
  U.confirm = function (title, msg, okLabel, danger) {
    return new Promise(function (resolve) {
      U.modal(title, h('p', { text: msg }), [
        { label: L('Batal', 'Cancel'), onclick: function () { U.closeModal(); resolve(false); } },
        { label: okLabel || 'OK', primary: !danger, danger: danger, onclick: function () { U.closeModal(); resolve(true); } }], { onClose: function () { resolve(false); } });
    });
  };
  U.prompt = function (title, label, value, multiline) {
    return new Promise(function (resolve) {
      var inp = multiline ? h('textarea', { class: 'inp', rows: 5 }) : h('input', { type: 'text', class: 'inp', value: value || '' });
      if (multiline) inp.value = value || '';
      var go = function () { var v = inp.value.trim(); if (!v) return; U.closeModal(); resolve(v); };
      if (!multiline) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
      U.modal(title, h('label', { class: 'field' }, h('span', { text: label }), inp), [
        { label: L('Batal', 'Cancel'), onclick: function () { U.closeModal(); resolve(null); } }, { label: 'OK', primary: true, onclick: go }], { onClose: function () { resolve(null); } });
      setTimeout(function () { inp.focus(); if (inp.select) inp.select(); }, 40);
    });
  };

  // ------------------------------------------------------------------ menus
  var openMenu = null, menuAnchor = null, menuBackdrop = null;
  function coarse() { try { return window.matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }
  function smallScreen() { return window.innerWidth <= 600 || window.innerHeight <= 520 || (coarse() && window.innerWidth < 1100); }
  U.smallScreen = smallScreen;
  function menuItemEl(it) {
    if (it.sep) return h('div', { class: 'menu-sep' });
    if (it.header) return h('div', { class: 'menu-head', text: it.header });
    return h('button', { type: 'button', class: 'menu-item', role: 'menuitem', disabled: it.disabled, 'data-tip': it.tip || null, onclick: function () { U.closeMenu(); it.onclick(); } },
      h('span', { text: it.label }), it.hint ? h('small', { text: it.hint }) : null);
  }
  U.menuItemEl = menuItemEl;
  U.dropdown = function (anchor, items, title) {
    if (openMenu && menuAnchor === anchor) { U.closeMenu(); return; }
    U.showMenu(anchor, h('div', { class: 'menu', role: 'menu' }, items.map(menuItemEl)), title);
  };
  U.showMenu = function (anchor, menu, title, at) {
    U.closeMenu();
    if (smallScreen()) {
      menu.classList.add('sheet');
      menu.insertBefore(h('div', { class: 'menu-top' }, h('strong', { text: title || '' }), h('button', { type: 'button', class: 'icon-btn menu-x', 'aria-label': L('Tutup', 'Close'), onclick: U.closeMenu }, icon('close'))), menu.firstChild);
      menuBackdrop = h('div', { class: 'menu-backdrop', onclick: U.closeMenu }); document.body.appendChild(menuBackdrop);
      document.documentElement.classList.add('menu-open');
    }
    document.body.appendChild(menu);
    if (!menu.classList.contains('sheet')) {
      var r = at || anchor.getBoundingClientRect(), mw = menu.offsetWidth, vh = window.innerHeight;
      var left = Math.max(8, Math.min(r.left, window.innerWidth - mw - 8)), top = (r.bottom || r.top) + 4;
      var natural = menu.scrollHeight, room = vh - top - 8;
      if (natural > room && room < 360) top = Math.max(8, vh - Math.min(natural, vh - 16) - 8);
      menu.style.left = left + 'px'; menu.style.top = top + 'px'; menu.style.maxHeight = Math.max(160, vh - top - 8) + 'px';
    }
    openMenu = menu; menuAnchor = anchor;
    if (anchor && anchor.classList) { anchor.classList.add('open'); anchor.setAttribute('aria-expanded', 'true'); }
  };
  U.closeMenu = function () {
    if (openMenu) { openMenu.remove(); openMenu = null; }
    if (menuBackdrop) { menuBackdrop.remove(); menuBackdrop = null; }
    if (menuAnchor && menuAnchor.classList) { menuAnchor.classList.remove('open'); menuAnchor.setAttribute('aria-expanded', 'false'); }
    menuAnchor = null;
    document.documentElement.classList.remove('menu-open');
  };
  // cascading menu (categories → items), as the analysis menu in Primajana Stats
  U.cascade = function (anchor, cats, title) {
    if (openMenu && menuAnchor === anchor) { U.closeMenu(); return; }
    var small = smallScreen() && window.innerWidth < 640, catsEl = h('div', { class: 'cas-cats', role: 'menu' }), items = h('div', { class: 'cas-items', role: 'menu' });
    var menu = h('div', { class: 'menu cascade' + (small ? ' step' : '') }, h('div', { class: 'cas-body' }, catsEl, items));
    function show(c) {
      catsEl.querySelectorAll('.cas-cat').forEach(function (b) { b.classList.toggle('on', b._c === c); });
      clear(items);
      if (small) items.appendChild(h('button', { type: 'button', class: 'menu-item cas-back', onclick: function () { menu.classList.remove('show-items'); } }, h('span', { text: L('← Kembali', '← Back') })));
      items.appendChild(h('div', { class: 'menu-head', text: c.label }));
      c.items.forEach(function (it) { items.appendChild(menuItemEl(it)); });
      if (small) menu.classList.add('show-items');
    }
    cats.forEach(function (c) {
      var b = h('button', { type: 'button', class: 'menu-item cas-cat', role: 'menuitem', onclick: function () { show(c); }, onmouseenter: function () { if (!small) show(c); } }, icon(c.icon), h('span', { text: c.label }), h('small', { class: 'cas-n', text: String(c.items.length) }));
      b._c = c; catsEl.appendChild(b);
    });
    U.showMenu(anchor, menu, title);
    if (!small && cats[0]) show(cats[0]);
  };
  document.addEventListener('pointerdown', function (e) {
    if (!openMenu) return;
    if (openMenu.contains(e.target) || (menuAnchor && menuAnchor.contains && menuAnchor.contains(e.target))) return;
    U.closeMenu();
  }, true);
  var menuW = window.innerWidth;
  window.addEventListener('resize', function () { if (Math.abs(window.innerWidth - menuW) > 40) { menuW = window.innerWidth; if (openMenu) U.closeMenu(); } });

  // ------------------------------------------------------------------ tooltips
  var tipBox = null, tipFor = null, canHover = true;
  try { canHover = window.matchMedia('(hover: hover)').matches; } catch (e) { /* ignore */ }
  function showTip(el) {
    var text = el.getAttribute('data-tip'); if (!text) return;
    if (!tipBox) { tipBox = h('div', { class: 'tipbox', role: 'tooltip' }); document.body.appendChild(tipBox); }
    tipBox.textContent = text; tipBox.hidden = false; tipFor = el;
    tipBox.style.maxWidth = Math.min(320, window.innerWidth - 16) + 'px'; tipBox.style.left = '0px'; tipBox.style.top = '0px';
    var r = el.getBoundingClientRect(), bw = tipBox.offsetWidth, bh = tipBox.offsetHeight;
    var left = Math.max(8, Math.min(window.innerWidth - bw - 8, r.left + r.width / 2 - bw / 2)), top = r.bottom + 8;
    if (top + bh > window.innerHeight - 8) top = Math.max(8, r.top - bh - 8);
    tipBox.style.left = left + 'px'; tipBox.style.top = top + 'px';
  }
  function hideTip() { if (tipBox) tipBox.hidden = true; tipFor = null; }
  U.hideTip = hideTip;
  U.tipI = function (text) { return h('button', { type: 'button', class: 'tip-i', 'data-tip': text, 'aria-label': text, onclick: function (e) { e.preventDefault(); e.stopPropagation(); if (tipFor === e.currentTarget) hideTip(); else showTip(e.currentTarget); } }, 'i'); };
  U.initTips = function () {
    document.addEventListener('mouseover', function (e) {
      if (!canHover) return;
      var el = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
      if (el === tipFor) return;
      if (el) showTip(el); else if (tipFor) hideTip();
    });
    document.addEventListener('pointerdown', function (e) { if (tipFor && !(e.target.closest && e.target.closest('.tip-i'))) hideTip(); }, true);
    window.addEventListener('scroll', hideTip, true); window.addEventListener('resize', hideTip);
  };

  // ------------------------------------------------------------------ panels (as Primajana Stats / RStudio)
  U.isMobile = function () { return window.innerWidth <= 820; };
  var SPLIT_DEF = 34, SPLIT_MIN_L = 260, SPLIT_MIN_R = 340;
  function splitGet() {
    try { var v = JSON.parse(localStorage.getItem('pjq.split') || 'null'); if (v && typeof v.w === 'number' && isFinite(v.w)) return { w: Math.max(5, Math.min(95, v.w)), mode: v.mode === 'left' || v.mode === 'right' ? v.mode : 'both' }; } catch (e) { /* ignore */ }
    return { w: SPLIT_DEF, mode: 'both' };
  }
  function splitClamp(w) { var W = $('main').clientWidth; if (!W || W < SPLIT_MIN_L + SPLIT_MIN_R) return w; return Math.max(SPLIT_MIN_L, Math.min(W - SPLIT_MIN_R, W * w / 100)) / W * 100; }
  function splitApply(s, reflow) {
    var w = splitClamp(s.w), b = document.body;
    document.documentElement.style.setProperty('--left-w', w.toFixed(2) + '%');
    b.classList.toggle('left-hidden', s.mode === 'right'); b.classList.toggle('right-hidden', s.mode === 'left'); b.classList.toggle('split-collapsed', s.mode !== 'both');
    var lb = $('splitLeftBtn'), rb = $('splitRightBtn');
    if (lb) { lb.hidden = s.mode === 'right'; lb.setAttribute('data-tip', s.mode === 'left' ? L('Kembalikan ukuran', 'Restore') : L('Lebarkan panel kanan', 'Widen right panel')); }
    if (rb) { rb.hidden = s.mode === 'left'; rb.setAttribute('data-tip', s.mode === 'right' ? L('Kembalikan ukuran', 'Restore') : L('Lebarkan panel kiri', 'Widen left panel')); }
    if (reflow) setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 0);
  }
  function splitSet(s) { try { localStorage.setItem('pjq.split', JSON.stringify(s)); } catch (e) { /* ignore */ } splitApply(s, true); }
  U.initSplitter = function () {
    var sp = $('splitter'); if (!sp) return;
    splitApply(splitGet(), false);
    var drag = null;
    sp.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || e.target.closest('.split-btn')) return;
      e.preventDefault(); var r = $('main').getBoundingClientRect();
      drag = { left: r.left, width: r.width }; try { sp.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
      sp.classList.add('drag'); document.body.classList.add('split-drag'); hideTip();
    });
    sp.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var px = e.clientX - drag.left, s = splitGet();
      if (px < SPLIT_MIN_L * 0.45) s.mode = 'right'; else if (drag.width - px < SPLIT_MIN_R * 0.45) s.mode = 'left'; else { s.mode = 'both'; s.w = px / drag.width * 100; }
      drag.s = s; splitApply(s, false);
    });
    function end() { if (!drag) return; sp.classList.remove('drag'); document.body.classList.remove('split-drag'); if (drag.s) { if (drag.s.mode === 'both') drag.s.w = splitClamp(drag.s.w); splitSet(drag.s); } drag = null; }
    sp.addEventListener('pointerup', end); sp.addEventListener('pointercancel', end); sp.addEventListener('lostpointercapture', end);
    sp.addEventListener('dblclick', function (e) { if (!e.target.closest('.split-btn')) splitSet({ w: SPLIT_DEF, mode: 'both' }); });
    $('splitLeftBtn').addEventListener('click', function () { var s = splitGet(); s.mode = s.mode === 'left' ? 'both' : 'right'; splitSet(s); });
    $('splitRightBtn').addEventListener('click', function () { var s = splitGet(); s.mode = s.mode === 'right' ? 'both' : 'left'; splitSet(s); });
    document.addEventListener('keydown', function (e) {
      if (!(e.ctrlKey || e.metaKey) || !e.shiftKey || U.isMobile()) return;
      var k = e.code === 'Digit1' ? 'left' : e.code === 'Digit2' ? 'right' : e.code === 'Digit0' ? 'both' : null; if (!k) return;
      e.preventDefault(); var s = splitGet(); s.mode = k === 'both' || s.mode === k ? 'both' : k; splitSet(s);
    });
    window.addEventListener('resize', function () { if (!drag && !U.isMobile()) splitApply(splitGet(), false); });
  };
  U.setPane = function (p) {
    U.pane = p === 'right' ? 'right' : 'left';
    document.body.classList.toggle('pane-right', U.pane === 'right'); document.body.classList.toggle('pane-left', U.pane === 'left');
    var sw = $('paneSwitch'); if (sw) sw.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-pane') === U.pane); });
  };

  // ------------------------------------------------------------------ guided tour
  var tour = null;
  U.tour = function (kind, steps) {
    U.endTour(); if (!steps || !steps.length) return;
    tour = { kind: kind, steps: steps, i: 0 };
    var layer = h('div', { class: 'tour-layer', id: 'tourLayer' }, h('div', { class: 'tour-hole', id: 'tourHole' }), h('div', { class: 'tour-pop', id: 'tourPop', role: 'dialog' }));
    layer.addEventListener('click', function (e) { if (e.target === layer) U.endTour(true); });
    document.body.appendChild(layer); showStep();
  };
  function showStep() {
    var s = tour.steps[tour.i]; if (s.before) s.before();
    if (s.pane && U.isMobile()) U.setPane(s.pane);
    var el = s.sel ? document.querySelector(s.sel) : null, hole = $('tourHole'), pop = $('tourPop');
    if (el && el.offsetParent === null) el = null;
    if (el) el.scrollIntoView({ block: 'nearest' });
    var r = el ? el.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight / 2 - 40, width: 0, height: 0 }, pad = el ? 6 : 0;
    hole.style.left = (r.left - pad) + 'px'; hole.style.top = (r.top - pad) + 'px'; hole.style.width = (r.width + 2 * pad) + 'px'; hole.style.height = (r.height + 2 * pad) + 'px';
    hole.classList.toggle('none', !el);
    clear(pop);
    var n = tour.steps.length, last = tour.i === n - 1;
    append(pop, [h('div', { class: 'tour-step', text: L('Langkah ', 'Step ') + (tour.i + 1) + L(' dari ', ' of ') + n }), h('h4', { text: s.title }), h('p', { text: s.text }),
      h('div', { class: 'tour-btns' }, h('button', { class: 'link-small', text: L('Lewati', 'Skip'), onclick: function () { U.endTour(true); } }), h('span', { class: 'spacer' }),
        tour.i ? h('button', { class: 'btn small', text: L('Kembali', 'Back'), onclick: function () { tour.i--; showStep(); } }) : null,
        h('button', { class: 'btn small primary', text: last ? L('Selesai', 'Finish') : L('Lanjut', 'Next'), onclick: function () { if (last) U.endTour(true); else { tour.i++; showStep(); } } }))]);
    var pw = Math.min(340, window.innerWidth - 24), ph = pop.offsetHeight || 160;
    var left = Math.max(12, Math.min(window.innerWidth - pw - 12, r.left + r.width / 2 - pw / 2)), top = r.top + r.height + 14;
    if (top + ph > window.innerHeight - 12) top = Math.max(12, r.top - ph - 14);
    if (!el) { left = (window.innerWidth - pw) / 2; top = window.innerHeight / 2 - ph / 2; }
    pop.style.width = pw + 'px'; pop.style.left = left + 'px'; pop.style.top = top + 'px';
  }
  U.endTour = function (done) {
    var l = $('tourLayer'); if (l) l.remove();
    if (done && tour) { try { localStorage.setItem('pjq.tour.' + tour.kind, '1'); } catch (e) { /* ignore */ } }
    tour = null;
  };
  U.tourSeen = function (kind) { try { return localStorage.getItem('pjq.tour.' + kind) === '1'; } catch (e) { return true; } };

  // ------------------------------------------------------------------ files
  U.download = function (filename, mime, content) {
    var blob = content instanceof Blob ? content : new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob), a = h('a', { href: url, download: filename, style: 'display:none' });
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  };
  U.pickFiles = function (accept, multiple) {
    return new Promise(function (resolve) {
      var inp = h('input', { type: 'file', accept: accept || '', multiple: multiple ? true : null, style: 'display:none' });
      inp.addEventListener('change', function () { var f = Array.prototype.slice.call(inp.files || []); inp.remove(); resolve(f); });
      document.body.appendChild(inp); inp.click();
    });
  };
  U.svgToPng = function (svg, scale) {
    scale = scale || 2;
    return new Promise(function (resolve) {
      var m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg), w = m ? +m[1] : 600, hgt = m ? +m[2] : 340, img = new Image();
      img.onload = function () {
        try {
          var c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(hgt * scale);
          var ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
          var data = atob(c.toDataURL('image/png').split(',')[1]), bytes = new Uint8Array(data.length);
          for (var i = 0; i < data.length; i++) bytes[i] = data.charCodeAt(i);
          resolve({ png: bytes, width: w, height: hgt });
        } catch (e) { resolve(null); }
      };
      img.onerror = function () { resolve(null); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  };
  U.copyText = function (text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { U.toast(L('Disalin.', 'Copied.'), 'ok'); }, function () { fallback(); });
    fallback();
    function fallback() { var ta = h('textarea', { style: 'position:fixed;opacity:0' }); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); U.toast(L('Disalin.', 'Copied.'), 'ok'); } catch (e) { /* ignore */ } ta.remove(); }
    return Promise.resolve();
  };
  U.safeName = function (s) { return String(s || 'primajana-q').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '_').slice(0, 80); };
  U.fmtNum = function (n) { return P.lang() === 'en' ? Number(n).toLocaleString('en-US') : Number(n).toLocaleString('id-ID'); };
  U.fmtDate = function (t, withTime) { var d = new Date(t); if (isNaN(d)) return ''; return d.toLocaleDateString(P.lang() === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) + (withTime ? ' ' + d.toLocaleTimeString(P.lang() === 'en' ? 'en-GB' : 'id-ID', { hour: '2-digit', minute: '2-digit' }) : ''); };
  U.rupiah = function (x) { return 'Rp' + Math.round(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };

  // ------------------------------------------------------------------ scroll hints
  // Wraps a scrollable element with arrow buttons on the sides where more content is hidden, and shows a short
  // "swipe/scroll for more" hint the first few times (per kind, per device). Works with mouse, touch and keyboard.
  var ARROW = { left: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>', right: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg>', down: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>' };
  function hintSeen(kind) { try { return +(localStorage.getItem('pjq.hint.' + kind) || 0); } catch (e) { return 9; } }
  function hintMark(kind) { try { localStorage.setItem('pjq.hint.' + kind, String(hintSeen(kind) + 1)); } catch (e) { /* ignore */ } }
  U.scrollHint = function (el, axis, kind, dark) {
    if (!el || el._sc || !el.parentNode) return;
    el._sc = true; axis = axis || 'x'; kind = kind || 'box';
    var wrap = h('div', { class: 'sc-wrap sc-' + axis + ' for-' + kind + (dark ? ' sc-dark' : '') });
    el.parentNode.insertBefore(wrap, el); wrap.appendChild(el); el.classList.add('sc-el');
    var horiz = axis !== 'y';
    var prev = h('button', { type: 'button', class: 'sc-btn prev', tabindex: -1, 'aria-label': horiz ? L('Geser ke kiri', 'Scroll left') : L('Gulir ke atas', 'Scroll up') }, h('span', { class: 'ar', html: horiz ? ARROW.left : ARROW.up }));
    var next = h('button', { type: 'button', class: 'sc-btn next', tabindex: -1, 'aria-label': horiz ? L('Geser ke kanan', 'Scroll right') : L('Gulir ke bawah', 'Scroll down') }, h('span', { class: 'ar', html: horiz ? ARROW.right : ARROW.down }));
    wrap.appendChild(prev); wrap.appendChild(next);
    function step(dir) {
      if (horiz) el.scrollBy({ left: dir * Math.max(120, el.clientWidth * 0.7), behavior: 'smooth' });
      else el.scrollBy({ top: dir * Math.max(120, el.clientHeight * 0.7), behavior: 'smooth' });
    }
    prev.addEventListener('click', function (e) { e.stopPropagation(); step(-1); });
    next.addEventListener('click', function (e) { e.stopPropagation(); step(1); });
    var hint = null, hintTimer = null, touched = false;
    function removeHint() { if (!hint) return; var x = hint; hint = null; x.classList.add('out'); setTimeout(function () { x.remove(); }, 450); }
    function update() {
      if (!wrap.isConnected) return;
      var a = horiz ? el.scrollLeft : el.scrollTop, size = horiz ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight;
      var canPrev = a > 2, canNext = a < size - 2;
      wrap.classList.toggle('can-prev', canPrev); wrap.classList.toggle('can-next', canNext);
      if (canNext && !touched && !hint && hintSeen(kind) < 3 && el.offsetParent !== null) {
        hint = h('div', { class: 'sc-hint', text: horiz ? L('Geser untuk melihat lainnya ⇆', 'Swipe or scroll for more ⇆') : L('Gulir ke bawah untuk lainnya ↓', 'Scroll down for more ↓') });
        wrap.appendChild(hint); hintMark(kind);
        clearTimeout(hintTimer); hintTimer = setTimeout(removeHint, 5000);
      }
      if (!canNext && !canPrev) removeHint();
    }
    var raf = 0; function later() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; update(); }); }
    el.addEventListener('scroll', function () { touched = true; removeHint(); later(); }, { passive: true });
    el.addEventListener('wheel', function (e) { if (horiz && el.scrollWidth > el.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX) && !e.shiftKey && kind !== 'table' && kind !== 'grid') { el.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    if (window.ResizeObserver) { var ro = new ResizeObserver(later); ro.observe(el); ro.observe(wrap); }
    new MutationObserver(later).observe(el, { childList: true, subtree: true, characterData: false });
    window.addEventListener('resize', later);
    setTimeout(update, 60);
    el._scUpdate = update;
    return wrap;
  };
  // attach hints to every scrollable strip or panel as it appears
  var HINTS = [['.topbar .tabs', 'x', 'tabs', true], ['.ribbon', 'x', 'ribbon'], ['.tscroll', 'x', 'table'], ['.fw-wrap', 'both', 'grid'], ['.sheet-wrap', 'both', 'grid'],
    ['.preview', 'both', 'grid'], ['.map-wrap', 'both', 'grid'], ['#explorer', 'y', 'explorer'], ['.modal-body', 'y', 'modal-body'], ['.nav-body', 'y', 'nav-body'], ['.src-pick', 'y', 'list'], ['.right-head .seg', 'x', 'seg'], ['.nav-root .seg', 'x', 'seg'], ['.tabs-inline', 'x', 'seg'], ['.acc-tabs', 'x', 'seg']];
  U.autoScrollHints = function () {
    function scan(root) {
      HINTS.forEach(function (x) {
        var list = root.querySelectorAll ? root.querySelectorAll(x[0]) : [];
        Array.prototype.forEach.call(list, function (el) { U.scrollHint(el, x[1], x[2], x[3]); });
        if (root.matches && root.matches(x[0])) U.scrollHint(root, x[1], x[2], x[3]);
      });
    }
    scan(document);
    var pending = [], timer = null;
    new MutationObserver(function (muts) {
      muts.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1 && !(n.classList && (n.classList.contains('sc-btn') || n.classList.contains('sc-hint')))) pending.push(n); }); });
      if (!timer) timer = setTimeout(function () { timer = null; var list = pending; pending = []; list.forEach(function (n) { if (n.isConnected) scan(n); }); }, 30);
    }).observe(document.body, { childList: true, subtree: true });
  };
  U.debounce = function (fn, ms) { var t = null; return function () { var a = arguments, self = this; clearTimeout(t); t = setTimeout(function () { fn.apply(self, a); }, ms); }; };
})(PJQ);
