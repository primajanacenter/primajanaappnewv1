/*
 * Primajana Q: dialogs and tools.
 *   account & plans, cases & attributes sheet, survey wizard, transcripts, codes/sources/cases menus, sets, maps,
 *   framework setup, autocoding (speaker, heading, themes, sentiment, patterns), AI assistant (own key), review of
 *   suggestions, report dialog (Word/PDF/HTML), COREQ/SRQR checklists, Navigator, library, settings, tour, about/cite/share.
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  var U = P.ui, h = U.h, icon = U.icon, L = U.L, C = P.core, A = P.app, st = A.st, ACC = P.account;
  var T = P.tools = {};
  function field(label, ctl, tip) { return h('label', { class: 'field' }, h('span', { class: 'f-label' }, label, tip ? U.tipI(tip) : null), ctl); }
  function sel(opts, value) { var s = h('select', { class: 'inp' }, opts.map(function (o) { return h('option', { value: o[0], text: o[1] }); })); if (value !== undefined) s.value = value; return s; }
  function srcChecks(list, checkedFn) {
    var box = h('div', { class: 'src-pick' }), boxes = [];
    list.forEach(function (s) { var c = h('input', { type: 'checkbox', checked: checkedFn ? checkedFn(s) : true }); c._id = s.id; boxes.push(c); box.appendChild(h('label', { class: 'check' }, c, h('span', { text: s.name }))); });
    box.values = function () { return boxes.filter(function (b) { return b.checked; }).map(function (b) { return b._id; }); };
    return box;
  }

  // ================================================================== account
  T.renderAccount = function () {
    var host = U.$('accountArea'); if (!host) return; U.clear(host);
    if (ACC.signedIn()) {
      var se = ACC.session(), av = h('span', { class: 'avatar' });
      if (se.picture) { var im = h('img', { src: se.picture, alt: '', referrerpolicy: 'no-referrer' }); im.onerror = function () { im.remove(); av.textContent = (se.name || se.email).charAt(0).toUpperCase(); }; av.appendChild(im); } else av.textContent = (se.name || se.email).charAt(0).toUpperCase();
      host.appendChild(h('button', { type: 'button', class: 'acct-btn me', title: L('Akun saya', 'My account'), onclick: function () { T.account(); } }, av, h('span', { class: 'acct-email', text: se.email }), h('span', { class: 'plan-badge' + (ACC.isPremium() ? ' pro' : ''), text: ACC.isPremium() ? 'Premium' : L('Gratis', 'Free') })));
    } else if (P.backend.auth.signedIn()) {
      host.appendChild(h('button', { type: 'button', class: 'acct-btn me', title: P.backend.auth.email(), onclick: function () { T.account(); } }, icon('google'), h('span', { class: 'acct-email', text: P.backend.auth.email() })));
    } else if (ACC.loginAvailable()) {
      host.appendChild(h('button', { type: 'button', class: 'acct-btn signin', title: L('Masuk dengan Google untuk menyimpan proyek di Drive Anda', 'Sign in with Google to keep projects in your Drive'), onclick: function () { T.signIn(); } }, icon('google'), h('span', { text: L('Masuk', 'Sign in') })));
    }
    if (A.fitTopbar) setTimeout(A.fitTopbar, 0);
  };
  T.signIn = function () {
    U.busy(L('Masuk dengan Google…', 'Signing in with Google…'));
    return P.backend.auth.signIn().then(function () {
      return ACC.enabled() ? P.backend.auth.getToken().then(function (tok) { return ACC.login(tok); }) : null;
    }).then(function () {
      U.busy(false); U.toast(L('Berhasil masuk. Proyek disimpan di Google Drive Anda.', 'Signed in. Projects are stored in your Google Drive.'), 'ok');
      return P.backend.local.listProjects().then(function (loc) {
        var own = loc.filter(function (m) { return !m.sample; });
        if (own.length) U.confirm(L('Salin proyek ke Drive', 'Copy projects to Drive'), L('Ada ' + own.length + ' proyek di browser ini. Salin semuanya ke Google Drive Anda?', 'There are ' + own.length + ' project(s) in this browser. Copy them all to your Google Drive?'), L('Salin', 'Copy')).then(function (ok) {
          if (!ok) return;
          U.busy(L('Menyalin…', 'Copying…'), 0);
          P.backend.copyLocalToGoogle(function (f) { U.busy(L('Menyalin…', 'Copying…'), f); }).then(function (n) { U.busy(false); U.toast(L(n + ' proyek disalin.', n + ' project(s) copied.'), 'ok'); return A.refreshList(); }).then(A.renderAll).catch(function (e) { U.busy(false); U.toast(U.errMsg(e), 'error'); });
        });
        if (st.project && !st.project.sample) A.save(true);
        return A.refreshList();
      });
    }).then(function () { A.renderAll(); return true; }).catch(function (e) { U.busy(false); if (!/POPUP_CLOSED/.test(e.message)) U.toast(L('Gagal masuk: ', 'Sign-in failed: ') + U.errMsg(e), 'error'); return false; });
  };
  T.signOut = function () {
    A.save(true); P.backend.auth.signOut(); ACC.logout(); st.project = null; st.view = { type: 'home' }; st.tab = 'home';
    A.refreshList().then(A.renderAll); U.toast(L('Anda telah keluar. Proyek di Drive tetap aman.', 'Signed out. Projects in Drive are safe.'), 'ok');
  };
  A.requireLogin = function (why) {
    return new Promise(function (resolve) {
      var done = false;
      var logo = h('span', { class: 'logo big' }); logo.innerHTML = U.$('logoSvg').innerHTML;
      U.modal(L('Masuk dengan Google', 'Sign in with Google'), h('div', { class: 'login-box' }, h('div', { class: 'login-logo' }, logo), h('p', { class: 'login-why', text: why }),
        h('ul', { class: 'login-list' }, [L('Tanpa kata sandi: cukup akun Google.', 'No password: just your Google account.'), L('Proyek, dokumen, dan rekaman tersimpan di Google Drive Anda sendiri.', 'Projects, documents and recordings stay in your own Google Drive.'),
          L('Paket Gratis: ' + ACC.FREE.projects + ' proyek, ' + ACC.FREE.sources + ' dokumen, ' + U.fmtNum(ACC.FREE.words) + ' kata, media ' + Math.round(ACC.FREE.media / 60) + ' menit. Proyek contoh tanpa batas.', 'Free plan: ' + ACC.FREE.projects + ' project, ' + ACC.FREE.sources + ' sources, ' + U.fmtNum(ACC.FREE.words) + ' words, ' + Math.round(ACC.FREE.media / 60) + ' minutes of media. Sample projects are unlimited.')].map(function (t) { return h('li', { text: t }); })),
        h('button', { type: 'button', class: 'btn primary google-btn', onclick: function () { T.signIn().then(function (ok) { if (ok) { done = true; U.closeModal(); resolve(true); } }); } }, icon('google'), h('span', { text: L('Masuk dengan Google', 'Sign in with Google') }))),
        [{ label: L('Pakai proyek contoh', 'Use a sample project'), onclick: function () { U.closeModal(); resolve(false); A.openSample('hipertensi'); } }], { onClose: function () { if (!done) resolve(false); } });
    });
  };
  T.account = function (tab) {
    var cur = tab || 'profile', se = ACC.session(), body = h('div', { class: 'acc-wrap' }), tabs = h('div', { class: 'acc-tabs', role: 'tablist' }), pane = h('div');
    var TABS = [['profile', L('Profil', 'Profile')], ['projects', L('Proyek tersimpan', 'Saved projects')], ['history', L('Riwayat', 'History')], ['plans', L('Paket', 'Plans')]];
    function draw() {
      U.clear(tabs); TABS.forEach(function (x) { tabs.appendChild(h('button', { type: 'button', class: 'acc-tab' + (cur === x[0] ? ' on' : ''), text: x[1], onclick: function () { cur = x[0]; draw(); } })); });
      U.clear(pane);
      if (cur === 'profile') {
        se = ACC.session();
        pane.appendChild(h('div', { class: 'acc-head' }, h('span', { class: 'avatar lg', text: ((se && (se.name || se.email)) || P.backend.auth.email() || '?').charAt(0).toUpperCase() }), h('div', null, h('div', { class: 'acc-name', text: (se && se.name) || '' }), h('div', { class: 'muted', text: (se && se.email) || P.backend.auth.email() }))));
        if (ACC.enabled()) pane.appendChild(h('div', { class: 'plan-card' + (ACC.isPremium() ? ' pro' : '') }, h('div', { class: 'plan-row' }, h('strong', { text: ACC.isPremium() ? 'Premium' : L('Paket Gratis', 'Free plan') }), h('span', { class: 'muted small', text: ACC.isPremium() ? L('aktif sampai ', 'active until ') + U.fmtDate(se.premiumUntil) + ' (' + ACC.daysLeft() + L(' hari', ' days') + ')' : '' })),
          h('div', { class: 'plan-actions', style: { marginTop: '8px' } }, h('button', { class: 'btn primary', onclick: function () { cur = 'plans'; draw(); } }, ACC.isPremium() ? L('Perpanjang', 'Extend') : L('Upgrade ke Premium', 'Upgrade to Premium')),
            h('button', { class: 'btn', onclick: function (e) { var b = e.currentTarget; b.disabled = true; ACC.refresh().then(function () { b.disabled = false; U.toast(ACC.isPremium() ? L('Premium aktif.', 'Premium is active.') : L('Belum ada pembayaran yang tercatat.', 'No payment recorded yet.'), ACC.isPremium() ? 'ok' : ''); draw(); A.renderTop(); }, function () { b.disabled = false; }); } }, L('Periksa status pembayaran', 'Check payment status')))));
        pane.appendChild(h('div', { class: 'kv-list' }, h('div', null, h('span', { text: L('Penyimpanan', 'Storage') }), h('strong', { text: P.backend.mode() === 'google' ? 'Google Drive' : L('Browser ini', 'This browser') })),
          P.backend.folderUrl() ? h('div', null, h('span', { text: L('Folder Drive', 'Drive folder') }), h('a', { href: P.backend.folderUrl(), target: '_blank', rel: 'noopener', text: 'Primajana Q' })) : null));
        pane.appendChild(h('div', { class: 'acc-foot' }, h('button', { class: 'btn', onclick: function () { U.closeModal(); T.signOut(); } }, L('Keluar', 'Sign out'))));
      } else if (cur === 'projects') {
        pane.appendChild(h('div', { class: 'acc-list' }, st.projects.map(function (m) { return h('button', { class: 'acc-item', onclick: function () { U.closeModal(); A.openProject(m.id); } }, h('div', { class: 'acc-item-main' }, h('strong', { text: m.name }), h('small', { text: (m.sources || 0) + L(' sumber · ', ' sources · ') + (m.updatedAt ? U.fmtDate(m.updatedAt, true) : '') })), h('span', { class: 'acc-open', text: L('Buka', 'Open') })); })));
      } else if (cur === 'history') {
        pane.appendChild(h('p', { class: 'hint', text: L('Memuat…', 'Loading…') }));
        ACC.history().then(function (r) { U.clear(pane); var items = (r.payments || []).map(function (x) { return { time: x.time, type: 'payment', detail: x.plan + ' ' + U.rupiah(x.amount) + ' · ' + x.status }; }).concat(r.items || []);
          pane.appendChild(items.length ? h('div', null, items.slice(0, 100).map(function (x) { return h('div', { class: 'hist-item' }, h('span', { class: 'hist-type t-' + x.type, text: x.type }), h('span', { class: 'hist-detail', text: x.detail || '' }), h('small', { class: 'muted', text: U.fmtDate(x.time, true) })); })) : h('p', { class: 'hint', text: L('Belum ada riwayat.', 'No history yet.') })); }, function () { U.clear(pane); pane.appendChild(h('p', { class: 'hint', text: L('Riwayat tidak dapat dimuat.', 'History could not be loaded.') })); });
      } else plansPane(pane);
    }
    U.append(body, [tabs, pane]); draw();
    U.modal(L('Akun', 'Account'), body, [], { wide: true });
  };
  function plansPane(pane) {
    pane.appendChild(h('p', { class: 'price-lead', text: L('Semua fitur tersedia di paket Gratis untuk proyek contoh dan proyek kecil. Premium menghapus batas ukuran proyek.', 'Every feature is available on the Free plan for sample and small projects. Premium removes the project size limits.') }));
    var grid = h('div', { class: 'price-grid' }, h('div', { class: 'price-card free' }, h('div', { class: 'pc-name', text: L('Gratis', 'Free') }), h('div', { class: 'pc-price', text: 'Rp0' }), h('div', { class: 'pc-sub', text: ACC.FREE.projects + L(' proyek · ', ' project · ') + ACC.FREE.sources + L(' dokumen · ', ' sources · ') + U.fmtNum(ACC.FREE.words) + L(' kata · ', ' words · ') + Math.round(ACC.FREE.media / 60) + L(' menit media', ' min media') })));
    pane.appendChild(grid);
    ACC.plans().then(function (plans) {
      plans.forEach(function (pl) {
        var name = pl.name ? pl.name[P.lang()] || pl.name.id : 'Premium ' + pl.months + L(' bulan', ' months'), url = ACC.payUrl(pl);
        grid.appendChild(h('div', { class: 'price-card' + (pl.best ? ' best' : '') }, pl.best ? h('span', { class: 'pc-ribbon', text: L('Paling diminati', 'Most popular') }) : null, h('div', { class: 'pc-name', text: name }), h('div', { class: 'pc-price', text: U.rupiah(pl.price) }),
          pl.was ? h('div', { class: 'pc-was', text: U.rupiah(pl.was) }) : null, h('div', { class: 'pc-sub', text: U.rupiah(Math.round(pl.price / pl.months)) + L(' per bulan', ' per month') }),
          url ? h('a', { class: 'btn primary', href: url, target: '_blank', rel: 'noopener', onclick: function () { ACC.log('upgrade_click', pl.code); }, text: L('Pilih paket', 'Choose plan') }) : h('button', { class: 'btn', disabled: true, text: L('Segera tersedia', 'Coming soon') })));
      });
    });
    pane.appendChild(h('ul', { class: 'price-feats' }, [L('Proyek, dokumen, kata, dan durasi audio/video tanpa batas', 'Unlimited projects, sources, words and audio/video'), L('Semua kueri, visualisasi, autocoding, dan ekspor', 'Every query, visualisation, autocoding and export'), L('Bayar dengan email akun Google Anda; Premium aktif otomatis', 'Pay with your Google account e-mail; Premium activates automatically')].map(function (t) { return h('li', { text: t }); })));
    if (!ACC.signedIn() && ACC.enabled()) pane.appendChild(h('p', { class: 'warn', text: L('Masuk dulu agar pembayaran tercatat di akun Anda.', 'Sign in first so the payment is linked to your account.') }));
  }
  A.openPlans = function () { if (ACC.signedIn()) T.account('plans'); else { var pane = h('div'); plansPane(pane); U.modal(L('Paket Premium', 'Premium plans'), pane, ACC.loginAvailable() ? [{ label: L('Masuk dengan Google', 'Sign in with Google'), primary: true, onclick: function () { U.closeModal(); T.signIn(); } }] : [], { wide: true }); } };

  // ================================================================== codes, sources, cases, sets
  T.newCode = function (parent) {
    var p = st.project; if (!p) return;
    var name = h('input', { class: 'inp', type: 'text' }), desc = h('textarea', { class: 'inp', rows: 3 }), par = sel([['', L('(kode induk)', '(top level)')]].concat(p.codes.map(function (c) { return [c.id, C.codePath(p, c.id)]; })), parent || '');
    function go() { var v = name.value.trim(); if (!v) return; var id; A.mutate(L('kode baru', 'new code'), function (pp) { var c = C.addCode(pp, v, par.value); c.desc = desc.value.trim(); id = c.id; if (par.value) st.openCodes[par.value] = true; }); U.closeModal(); A.open({ type: 'code', id: id }); }
    name.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    U.modal(L('Kode baru', 'New code'), h('div', null, field(L('Nama kode', 'Code name'), name), field(L('Di bawah', 'Under'), par), field(L('Deskripsi / definisi', 'Description / definition'), desc, L('Definisi yang jelas membantu konsistensi coding dan uji kesepakatan antar-coder.', 'A clear definition helps coding consistency and inter-coder agreement.'))),
      [{ label: L('Batal', 'Cancel'), onclick: U.closeModal }, { label: L('Buat', 'Create'), primary: true, onclick: go }]);
  };
  T.codeMenu = function (anchor, c) {
    var p = st.project;
    U.dropdown(anchor, [
      { label: L('Buka referensi', 'Open references'), onclick: function () { A.open({ type: 'code', id: c.id }); } },
      { label: L('Kode anak baru…', 'New child code…'), onclick: function () { T.newCode(c.id); } },
      { label: L('Ganti nama…', 'Rename…'), onclick: function () { U.prompt(L('Ganti nama kode', 'Rename code'), L('Nama', 'Name'), c.name).then(function (v) { if (v) A.mutate(L('ganti nama kode', 'rename code'), function () { c.name = v; }); }); } },
      { label: L('Warna…', 'Colour…'), onclick: function () { var box = h('div', { class: 'swatches' }, C.PALETTE.map(function (col) { return h('button', { class: 'swatch' + (c.color === col ? ' on' : ''), onclick: function () { U.closeModal(); A.mutate(L('warna kode', 'code colour'), function () { c.color = col; }); } }, h('i', { style: { background: col } })); })); U.modal(L('Warna kode', 'Code colour'), box, []); } },
      { label: c.aggregate ? L('Jangan agregasikan kode anak', 'Stop aggregating child codes') : L('Agregasikan kode anak', 'Aggregate child codes'), hint: L('Kode induk ikut memuat coding kode anaknya', 'The parent includes its children\'s coding'), onclick: function () { A.mutate(L('agregasi', 'aggregate'), function () { c.aggregate = !c.aggregate; }); } },
      { label: L('Jadikan kode induk (pindah ke atas)', 'Make top-level'), disabled: !c.parent, onclick: function () { A.mutate(L('pindah kode', 'move code'), function (pp) { C.moveCode(pp, c.id, ''); }); } },
      { label: L('Gabungkan ke kode lain…', 'Merge into another code…'), onclick: function () {
        var s = sel(p.codes.filter(function (x) { return x.id !== c.id; }).map(function (x) { return [x.id, C.codePath(p, x.id)]; }));
        U.modal(L('Gabungkan kode', 'Merge code'), h('div', null, h('p', { text: L('Semua coding dan kode anak "' + c.name + '" dipindah ke:', 'All coding and child codes of "' + c.name + '" move to:') }), s), [{ label: L('Batal', 'Cancel'), onclick: U.closeModal }, { label: L('Gabungkan', 'Merge'), primary: true, onclick: function () { U.closeModal(); A.mutate(L('gabung kode', 'merge code'), function (pp) { C.mergeCode(pp, c.id, s.value); }); A.open({ type: 'code', id: s.value }); } }]);
      } },
      { sep: true }, { label: L('Hapus kode…', 'Delete code…'), onclick: function () { var n = C.codingsOf(p, c.id, { deep: true }).length; U.confirm(L('Hapus kode', 'Delete code'), L('Hapus "' + c.name + '", kode anaknya, dan ' + n + ' coding?', 'Delete "' + c.name + '", its child codes and ' + n + ' codings?'), L('Hapus', 'Delete'), true).then(function (ok) { if (ok) { A.mutate(L('hapus kode', 'delete code'), function (pp) { C.removeCode(pp, c.id); }); if (st.view.id === c.id) A.open({ type: 'summary' }); } }); } }
    ], c.name);
  };
  T.sourceMenu = function (anchor, s) {
    var p = st.project, folders = {}; p.sources.forEach(function (x) { if (x.folder) folders[x.folder] = 1; });
    U.dropdown(anchor, [
      { label: L('Buka', 'Open'), onclick: function () { A.open({ type: 'source', id: s.id }); } },
      { label: L('Ganti nama…', 'Rename…'), onclick: function () { U.prompt(L('Ganti nama sumber', 'Rename source'), L('Nama', 'Name'), s.name).then(function (v) { if (v) A.mutate(L('ganti nama sumber', 'rename source'), function () { s.name = v; }); }); } },
      { label: L('Tetapkan kasus…', 'Assign case…'), onclick: function () { T.assignCaseMenu(anchor, s); } },
      { label: L('Pindah ke folder…', 'Move to folder…'), onclick: function () { U.prompt(L('Folder', 'Folder'), L('Nama folder (kosongkan untuk tanpa folder)', 'Folder name (empty for none)') + (Object.keys(folders).length ? ' · ' + Object.keys(folders).join(', ') : ''), s.folder || ' ').then(function (v) { if (v !== null) A.mutate(L('pindah folder', 'move folder'), function () { s.folder = v.trim(); }); }); } },
      { label: L('Deskripsi…', 'Description…'), onclick: function () { U.prompt(L('Deskripsi sumber', 'Source description'), L('Deskripsi', 'Description'), s.desc || ' ', true).then(function (v) { if (v !== null) A.mutate(L('deskripsi', 'description'), function () { s.desc = v.trim(); }); }); } },
      s.text ? { label: L('Unduh teks (.txt)', 'Download text (.txt)'), onclick: function () { U.download(U.safeName(s.name) + '.txt', 'text/plain', s.text); } } : null,
      s.text && s.kind !== 'media' ? { label: L('Sunting teks…', 'Edit text…'), onclick: function () { T.editText(s); } } : null,
      s.kind === 'media' ? { label: L('Transkripsi otomatis…', 'Auto-transcribe…'), onclick: function () { T.autoTranscribe(s); } } : null,
      { sep: true }, { label: L('Hapus sumber…', 'Delete source…'), onclick: function () { U.confirm(L('Hapus sumber', 'Delete source'), L('Hapus "' + s.name + '" beserta coding dan anotasinya?', 'Delete "' + s.name + '" with its coding and annotations?'), L('Hapus', 'Delete'), true).then(function (ok) { if (!ok) return; A.mutate(L('hapus sumber', 'delete source'), function (pp) { C.removeSource(pp, s.id); }); P.views.dropCaches(s.id); if (st.view.id === s.id) A.open({ type: 'summary' }); }); } }
    ].filter(Boolean), s.name);
  };
  T.editText = function (s) {
    var ta = h('textarea', { class: 'inp mono', rows: 18, style: { whiteSpace: 'pre-wrap' } }); ta.value = s.text;
    U.modal(L('Sunting teks: ', 'Edit text: ') + s.name, h('div', null, h('p', { class: 'muted small', text: L('Coding, anotasi, dan tautan ikut bergeser bila Anda mengubah satu bagian teks. Untuk perubahan besar di banyak tempat, simpan bertahap.', 'Coding, annotations and links move along when you change one part of the text. For large changes in many places, save in steps.') }), ta),
      [{ label: L('Batal', 'Cancel'), onclick: U.closeModal }, { label: L('Simpan', 'Save'), primary: true, onclick: function () { var v = ta.value.replace(/\r\n?/g, '\n'); var add = C.countWords(v) - (s.words || 0); if (add > 0 && !A.allow({ words: add })) return; U.closeModal(); A.mutate(L('sunting teks', 'edit text'), function (pp) { C.editSourceText(pp, s.id, v); }); } }], { xwide: true });
  };
  T.assignCaseMenu = function (anchor, s) {
    var p = st.project, has = C.casesOfSource(p, s.id).map(function (k) { return k.id; });
    U.dropdown(anchor, [{ label: L('Kasus baru dengan nama sumber', 'New case named after the source'), onclick: function () { A.mutate(L('kasus baru', 'new case'), function (pp) { var k = C.findCase(pp, s.name) || C.addCase(pp, s.name); C.assignCase(pp, s.id, k.id); }); } }, { sep: true }]
      .concat(p.cases.map(function (k) { var on = has.indexOf(k.id) >= 0; return { label: (on ? '[x] ' : '') + k.name, onclick: function () { A.mutate(L('kasus sumber', 'source case'), function (pp) { if (on) pp.codings = pp.codings.filter(function (c) { return !(c.kind === 'case' && c.code === k.id && c.src === s.id); }); else C.assignCase(pp, s.id, k.id); }); } }; })), L('Kasus', 'Case'));
  };
  T.caseMenu = function (anchor, k) {
    U.dropdown(anchor, [{ label: L('Buka', 'Open'), onclick: function () { A.open({ type: 'case', id: k.id }); } },
      { label: L('Ganti nama…', 'Rename…'), onclick: function () { U.prompt(L('Ganti nama kasus', 'Rename case'), L('Nama', 'Name'), k.name).then(function (v) { if (v) A.mutate(L('ganti nama kasus', 'rename case'), function () { k.name = v; }); }); } },
      { label: L('Kasus & atribut (tabel)', 'Cases & attributes (sheet)'), onclick: function () { T.classSheet(); } },
      { sep: true }, { label: L('Hapus kasus', 'Delete case'), onclick: function () { A.mutate(L('hapus kasus', 'delete case'), function (pp) { C.removeCase(pp, k.id); }); if (st.view.id === k.id) A.open({ type: 'summary' }); } }], k.name);
  };
  T.newMemo = function () { U.prompt(L('Memo baru', 'New memo'), L('Judul memo', 'Memo title'), L('Memo analitis', 'Analytic memo')).then(function (v) { if (!v) return; var m; A.mutate(L('memo baru', 'new memo'), function (pp) { m = C.addMemo(pp, v, ''); }); A.open({ type: 'memo', id: m.id }); }); };
  T.newSet = function () { U.prompt(L('Set baru', 'New set'), L('Nama set', 'Set name'), '').then(function (v) { if (!v) return; var s; A.mutate(L('set baru', 'new set'), function (pp) { s = C.addSet(pp, v, []); }); T.setMembers(s); }); };
  T.setMembers = function (s) {
    var p = st.project, has = {}; s.items.forEach(function (it) { has[it.type + ':' + it.id] = 1; });
    var boxes = [], list = h('div', { class: 'src-pick', style: { maxHeight: '50vh' } });
    [['source', L('Sumber', 'Sources'), p.sources], ['code', L('Kode', 'Codes'), p.codes]].forEach(function (g) {
      list.appendChild(h('div', { class: 'ex-folder', text: g[1] }));
      g[2].forEach(function (x) { var c = h('input', { type: 'checkbox', checked: !!has[g[0] + ':' + x.id] }); c._ref = { type: g[0], id: x.id }; boxes.push(c); list.appendChild(h('label', { class: 'check' }, c, h('span', { text: g[0] === 'code' ? C.codePath(p, x.id) : x.name }))); });
    });
    U.modal(L('Anggota set: ', 'Set members: ') + s.name, list, [{ label: L('Simpan', 'Save'), primary: true, onclick: function () { U.closeModal(); A.mutate(L('anggota set', 'set members'), function () { s.items = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b._ref; }); }); A.open({ type: 'set', id: s.id }); } }]);
  };
  T.setMenu = function (anchor, s) {
    U.dropdown(anchor, [{ label: L('Atur anggota', 'Edit members'), onclick: function () { T.setMembers(s); } }, { label: L('Ganti nama…', 'Rename…'), onclick: function () { U.prompt('Set', L('Nama', 'Name'), s.name).then(function (v) { if (v) A.mutate(L('ganti nama set', 'rename set'), function () { s.name = v; }); }); } },
      { label: L('Hapus set', 'Delete set'), onclick: function () { A.mutate(L('hapus set', 'delete set'), function (pp) { pp.sets = pp.sets.filter(function (x) { return x !== s; }); }); } }], s.name);
  };
  T.linkMenu = function (anchor, sel2) {
    var p = st.project, items = [];
    p.sources.filter(function (s) { return s.id !== sel2.src; }).forEach(function (s) { items.push({ label: '' + s.name, onclick: function () { add({ type: 'source', id: s.id }); } }); });
    p.memos.forEach(function (m) { items.push({ label: '' + m.name, onclick: function () { add({ type: 'memo', id: m.id }); } }); });
    p.codes.forEach(function (c) { items.push({ label: '◆ ' + C.codePath(p, c.id), onclick: function () { add({ type: 'code', id: c.id }); } }); });
    p.cases.forEach(function (k) { items.push({ label: '' + k.name, onclick: function () { add({ type: 'case', id: k.id }); } }); });
    function add(to) { P.views.hideSelBar(); A.mutate(L('tautan lihat-juga', 'see-also link'), function (pp) { C.addLink(pp, sel2.src, sel2.s, sel2.e, to, ''); }); U.toast(L('Tautan dibuat. Klik dua kali teks bergaris biru untuk membukanya.', 'Link created. Double-click the blue-underlined text to open it.'), 'ok'); }
    U.dropdown(anchor, items.length ? items : [{ label: L('Belum ada item lain', 'No other items yet'), disabled: true, onclick: function () {} }], L('Tautkan ke', 'Link to'));
  };
  T.coders = function () {
    var p = st.project; if (!p) return;
    var list = h('div', { class: 'acc-list' });
    function draw() {
      U.clear(list);
      p.coders.forEach(function (u) {
        var n = p.codings.filter(function (c) { return c.coder === u.id && c.kind === 'code'; }).length;
        list.appendChild(h('div', { class: 'acc-item' }, h('span', { class: 'dot', style: { width: '12px', height: '12px', borderRadius: '50%', background: u.color, display: 'inline-block' } }),
          h('div', { class: 'acc-item-main' }, h('strong', { text: u.name + (p.currentCoder === u.id ? ' (aktif)' : '') }), h('small', { text: n + L(' coding', ' codings') })),
          p.currentCoder !== u.id ? h('button', { class: 'btn small', onclick: function () { p.currentCoder = u.id; C.log(p, 'coder', u.name); A.save(); A.renderTop(); draw(); } }, L('Jadikan aktif', 'Make active')) : h('span', { class: 'chip', text: L('aktif', 'active') }),
          h('button', { class: 'icon-btn', title: L('Ganti nama', 'Rename'), onclick: function () { U.prompt(L('Nama peneliti', 'Researcher name'), L('Nama', 'Name'), u.name).then(function (v) { if (v) { u.name = v; A.save(); A.renderTop(); } T.coders(); }); } }, icon('edit'))));
      });
    }
    draw();
    U.modal(L('Peneliti (coder)', 'Researchers (coders)'), h('div', null, h('p', { class: 'muted small', text: L('Coding baru dicatat atas nama peneliti aktif. Untuk menguji kesepakatan, setiap peneliti melakukan coding secara terpisah (bisa di komputer masing-masing lalu digabung dengan "Gabung proyek tim").', 'New coding is recorded under the active researcher. To test agreement, each researcher codes independently (possibly on their own computer, then combined with "Merge team project").') }), list),
      [{ label: L('Tambah peneliti', 'Add researcher'), onclick: function () { U.prompt(L('Peneliti baru', 'New researcher'), L('Nama', 'Name'), '').then(function (v) { if (v) { var u = C.addCoder(p, v); if (confirmSwitch()) p.currentCoder = u.id; A.save(); A.renderTop(); } T.coders(); }); function confirmSwitch() { return true; } } }, { label: L('Tutup', 'Close'), primary: true, onclick: U.closeModal }]);
  };
  T.pasteText = function () {
    if (!st.project) return U.toast(L('Buka atau buat proyek dulu.', 'Open or create a project first.'), 'error');
    var name = h('input', { class: 'inp', value: L('Dokumen baru', 'New document') }), ta = h('textarea', { class: 'inp', rows: 14 });
    U.modal(L('Tempel teks', 'Paste text'), h('div', null, field(L('Nama', 'Name'), name), field(L('Teks (mis. transkrip)', 'Text (e.g. a transcript)'), ta)),
      [{ label: L('Batal', 'Cancel'), onclick: U.closeModal }, { label: L('Tambahkan', 'Add'), primary: true, onclick: function () {
        var text = P.importer.cleanText(ta.value); if (!text) return;
        if (!A.loginOk()) { U.closeModal(); return A.requireLogin(L('Masuk untuk menambahkan data Anda sendiri.', 'Sign in to add your own data.')); }
        if (!A.allow({ sources: 1, words: C.countWords(text) })) return;
        U.closeModal(); var s; A.mutate(L('tempel teks', 'paste text'), function (pp) { if (pp.sample) pp.sample = false; s = C.addSource(pp, { name: name.value.trim() || 'Dokumen', kind: 'text', text: text }); }); A.open({ type: 'source', id: s.id });
      } }], { wide: true });
  };

  // ================================================================== cases & attributes sheet
  T.classSheet = function () {
    var p = st.project; if (!p) return;
    var wrap = h('div');
    function draw() {
      U.clear(wrap);
      var attrs = C.allAttrs(p);
      var table = h('table', { class: 'sheet' }, h('thead', null, h('tr', null, h('th', { text: L('Kasus', 'Case') }), h('th', { text: L('Klasifikasi', 'Classification') }), attrs.map(function (a) { return h('th', null, a.name, h('small', { class: 'muted', text: ' (' + (a.type === 'number' ? L('angka', 'number') : L('teks', 'text')) + ')' }), h('button', { class: 'icon-btn tiny', title: L('Hapus atribut', 'Delete attribute'), onclick: function () { U.confirm(L('Hapus atribut', 'Delete attribute'), L('Hapus atribut "' + a.name + '" dari semua kasus?', 'Delete attribute "' + a.name + '" from all cases?'), L('Hapus', 'Delete'), true).then(function (ok) { if (!ok) { T.classSheet(); return; } A.mutate(L('hapus atribut', 'delete attribute'), function (pp) { pp.classifications.forEach(function (c) { c.attrs = c.attrs.filter(function (x) { return x.id !== a.id; }); }); pp.cases.forEach(function (k) { delete k.attrs[a.id]; }); }); T.classSheet(); }); } }, icon('close'))); }), h('th', { text: '' }))),
        h('tbody', null, p.cases.map(function (k) {
          var nm = h('input', { value: k.name }); nm.addEventListener('change', function () { k.name = nm.value.trim() || k.name; A.save(); A.renderExplorer(); });
          var cl = h('select', null, [h('option', { value: '', text: '—' })].concat(p.classifications.map(function (c) { return h('option', { value: c.id, text: c.name }); }))); cl.value = k.classification || ''; cl.addEventListener('change', function () { k.classification = cl.value; A.save(); });
          return h('tr', null, h('td', null, nm), h('td', null, cl), attrs.map(function (a) { var inp = h('input', { value: k.attrs[a.id] === undefined ? '' : k.attrs[a.id] }); inp.addEventListener('change', function () { A.snapshot(L('atribut', 'attribute')); k.attrs[a.id] = inp.value.trim(); A.save(); }); return h('td', null, inp); }),
            h('td', null, h('button', { class: 'icon-btn tiny', title: L('Hapus kasus', 'Delete case'), onclick: function () { A.mutate(L('hapus kasus', 'delete case'), function (pp) { C.removeCase(pp, k.id); }); draw(); } }, icon('trash'))));
        })));
      U.append(wrap, [h('div', { class: 'row-fields' },
        h('button', { class: 'btn small', onclick: function () { U.prompt(L('Kasus baru', 'New case'), L('Nama kasus', 'Case name'), '').then(function (v) { if (v) A.mutate(L('kasus baru', 'new case'), function (pp) { C.addCase(pp, v, pp.classifications[0] ? pp.classifications[0].id : ''); }); T.classSheet(); }); } }, icon('plus'), h('span', { text: L('Kasus', 'Case') })),
        h('button', { class: 'btn small', onclick: function () { addAttr(); } }, icon('plus'), h('span', { text: L('Atribut', 'Attribute') })),
        h('button', { class: 'btn small', title: L('Satu kasus untuk setiap sumber yang belum punya kasus', 'One case for every source without a case'), onclick: function () { var n = 0; A.mutate(L('kasus dari sumber', 'cases from sources'), function (pp) { pp.sources.forEach(function (s) { if (C.casesOfSource(pp, s.id).length) return; var k = C.findCase(pp, s.name) || C.addCase(pp, s.name, pp.classifications[0] ? pp.classifications[0].id : ''); C.assignCase(pp, s.id, k.id); n++; }); }); U.toast(L(n + ' kasus dibuat.', n + ' cases created.'), 'ok'); draw(); } }, L('Kasus dari setiap sumber', 'A case per source')),
        h('button', { class: 'btn small', title: L('CSV/Excel: kolom pertama nama kasus, kolom lain atribut', 'CSV/Excel: first column case name, other columns attributes'), onclick: importAttrs }, icon('import'), h('span', { text: L('Impor atribut', 'Import attributes') })),
        h('button', { class: 'btn small', onclick: function () { var rows = [[L('Kasus', 'Case')].concat(attrs.map(function (a) { return a.name; }))].concat(p.cases.map(function (k) { return [k.name].concat(attrs.map(function (a) { return k.attrs[a.id] || ''; })); })); U.download(U.safeName(p.name) + '_atribut.csv', 'text/csv', '﻿' + rows.map(function (r) { return r.map(function (v) { v = String(v); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n')); } }, icon('export'), h('span', { text: 'CSV' }))),
        p.cases.length ? h('div', { class: 'sheet-wrap' }, table) : h('p', { class: 'hint', text: L('Belum ada kasus. Kasus mewakili unit analisis (mis. partisipan atau puskesmas). Buat satu kasus per sumber, lalu isi atributnya.', 'No cases yet. Cases are units of analysis (e.g. participants or clinics). Create one case per source, then fill in attributes.') })]);
    }
    function addAttr() {
      var nm = h('input', { class: 'inp' }), ty = sel([['text', L('Teks / kategori', 'Text / category')], ['number', L('Angka', 'Number')], ['date', L('Tanggal', 'Date')]]);
      var cl = sel([['', L('(klasifikasi baru "Partisipan")', '(new classification "Participant")')]].concat(p.classifications.map(function (c) { return [c.id, c.name]; })), p.classifications[0] ? p.classifications[0].id : '');
      U.modal(L('Atribut baru', 'New attribute'), h('div', null, field(L('Nama atribut', 'Attribute name'), nm), field(L('Jenis', 'Type'), ty), field(L('Klasifikasi', 'Classification'), cl)),
        [{ label: L('Batal', 'Cancel'), onclick: function () { T.classSheet(); } }, { label: L('Tambah', 'Add'), primary: true, onclick: function () { var v = nm.value.trim(); if (!v) return; A.mutate(L('atribut baru', 'new attribute'), function (pp) { var c = C.byId(pp.classifications, cl.value) || C.addClassification(pp, L('Partisipan', 'Participant'), []); c.attrs.push({ id: C.uid('a'), name: v, type: ty.value }); pp.cases.forEach(function (k) { if (!k.classification) k.classification = c.id; }); }); T.classSheet(); } }]);
    }
    function importAttrs() {
      U.pickFiles('.csv,.tsv,.xlsx,.xls').then(function (fs) {
        if (!fs[0]) return; P.importer.readAny(fs[0]).then(function (r) {
          var t = r.table; if (!t) throw new Error('UNSUPPORTED');
          var made = 0, upd = 0;
          A.mutate(L('impor atribut', 'import attributes'), function (pp) {
            var cls = pp.classifications[0] || C.addClassification(pp, L('Partisipan', 'Participant'), []), ids = t.cols.slice(1).map(function (name, j) {
              var ex = C.allAttrs(pp).filter(function (a) { return a.name.toLowerCase() === name.toLowerCase(); })[0]; if (ex) return ex.id;
              var numeric = t.rows.every(function (r) { return !r[j + 1] || /^-?\d+([.,]\d+)?$/.test(String(r[j + 1]).trim()); }), a = { id: C.uid('a'), name: name, type: numeric ? 'number' : 'text' }; cls.attrs.push(a); return a.id;
            });
            t.rows.forEach(function (r) { var nm = String(r[0] || '').trim(); if (!nm) return; var k = C.findCase(pp, nm); if (!k) { k = C.addCase(pp, nm, cls.id); made++; } else upd++; if (!k.classification) k.classification = cls.id; ids.forEach(function (id, j) { k.attrs[id] = String(r[j + 1] === undefined ? '' : r[j + 1]).trim(); }); });
          });
          U.toast(L(upd + ' kasus diperbarui, ' + made + ' kasus baru.', upd + ' cases updated, ' + made + ' new.'), 'ok'); T.classSheet();
        }).catch(function (e) { U.toast(U.errMsg(e), 'error'); });
      });
    }
    draw();
    U.modal(L('Kasus & atribut', 'Cases & attributes'), wrap, [{ label: L('Selesai', 'Done'), primary: true, onclick: function () { U.closeModal(); A.changed(); } }], { xwide: true, onClose: function () { A.changed(); } });
  };

  // ================================================================== survey wizard, transcripts
  T.surveyWizard = function (r) {
    return new Promise(function (resolve) {
      var t = r.table, guess = P.importer.guessColumns(t), p = st.project, roles = guess.map(function (g) { return g.role; }), done = false;
      var preview = h('table', { class: 'rt' }, h('thead', null, h('tr', null, t.cols.map(function (c, j) {
        var s = sel([['id', L('ID responden (kasus)', 'Respondent ID (case)')], ['attr', L('Atribut', 'Attribute')], ['open', L('Jawaban terbuka (sumber)', 'Open answer (source)')], ['skip', L('Abaikan', 'Skip')]], roles[j]);
        s.addEventListener('change', function () { roles[j] = s.value; });
        return h('th', null, h('div', { text: c }), s);
      }))), h('tbody', null, t.rows.slice(0, 5).map(function (row) { return h('tr', null, row.map(function (c) { return h('td', { text: String(c).slice(0, 60) }); })); })));
      U.modal(L('Impor survei: ', 'Import survey: ') + r.name, h('div', null, h('p', { class: 'muted small', text: L(t.rows.length + ' baris, ' + t.cols.length + ' kolom. Setiap baris menjadi kasus (responden) dengan atribut; setiap kolom jawaban terbuka menjadi satu sumber yang dikode otomatis per pertanyaan dan per responden, seperti NVivo.', t.rows.length + ' rows, ' + t.cols.length + ' columns. Each row becomes a case (respondent) with attributes; each open-answer column becomes a source, autocoded by question and respondent, as in NVivo.') }), h('div', { class: 'preview' }, preview)),
        [{ label: L('Batal', 'Cancel'), onclick: function () { U.closeModal(); resolve(null); } }, { label: L('Impor', 'Import'), primary: true, onclick: function () {
          var open = [], attr = [], id = roles.indexOf('id'), types = {};
          roles.forEach(function (ro, j) { if (ro === 'open') open.push(j); if (ro === 'attr') { attr.push(j); types[j] = guess[j].type; } });
          if (!open.length) { U.toast(L('Pilih minimal satu kolom jawaban terbuka.', 'Choose at least one open-answer column.'), 'error'); return; }
          var words = open.reduce(function (a, j) { return a + t.rows.reduce(function (b, row) { return b + C.countWords(row[j]); }, 0); }, 0);
          if (!A.allow({ sources: open.length, words: words })) return;
          done = true; U.closeModal(); A.snapshot(L('impor survei', 'import survey')); if (p.sample) p.sample = false;
          var res = P.importer.buildSurvey(p, t, { idCol: id, attrCols: attr, openCols: open, types: types, name: r.name, className: L('Responden', 'Respondent'), questionParent: L('Pertanyaan survei', 'Survey questions') });
          resolve(res.sources);
        } }], { xwide: true, onClose: function () { if (!done) resolve(null); } });
    });
  };
  T.attachTranscript = function (r) {
    return new Promise(function (resolve) {
      var p = st.project, media = p.sources.filter(function (s) { return s.kind === 'media'; }), done = false;
      var s = sel([['', L('(sumber teks baru)', '(new text source)')]].concat(media.map(function (m) { return [m.id, m.name]; })), media.filter(function (m) { return !m.text; })[0] ? media.filter(function (m) { return !m.text; })[0].id : '');
      U.modal(L('Transkrip: ', 'Transcript: ') + r.name, h('div', null, h('p', { text: L(r.rows.length + ' baris bertanda waktu ditemukan.', r.rows.length + ' time-stamped rows found.') }), field(L('Pasang ke audio/video', 'Attach to audio/video'), s)),
        [{ label: L('Batal', 'Cancel'), onclick: function () { U.closeModal(); resolve(null); } }, { label: 'OK', primary: true, onclick: function () {
          var tt = C.transcriptToText(r.rows), words = C.countWords(tt.text);
          if (!A.allow({ sources: s.value ? 0 : 1, words: words })) return;
          done = true; U.closeModal(); A.snapshot(L('transkrip', 'transcript'));
          if (s.value) { var m = C.byId(p.sources, s.value); C.editSourceText(p, m.id, tt.text); m.segments = tt.segments; resolve(m); }
          else resolve(C.addSource(p, { name: r.name, kind: 'text', text: tt.text, segments: tt.segments }));
        } }], { onClose: function () { if (!done) resolve(null); } });
    });
  };
  T.autoTranscribe = function (src) {
    var lang = sel([['indonesian', 'Bahasa Indonesia'], ['english', 'English'], ['', L('Deteksi otomatis', 'Auto-detect')]], P.lang() === 'en' ? 'english' : 'indonesian');
    var model = sel(P.transcribe.MODELS.map(function (m) { return [m.id, m.label[P.lang()] + ' · ' + m.size]; }), P.transcribe.MODELS[1].id), prog = h('div', { class: 'progress-line' });
    U.modal(L('Transkripsi otomatis (eksperimental)', 'Automatic transcription (experimental)'), h('div', null,
      h('div', { class: 'ai-warn', text: L('Whisper berjalan di komputer Anda: audio tidak dikirim ke mana pun. Model diunduh sekali (dari Hugging Face melalui internet) lalu disimpan browser. Rekaman 30 menit bisa butuh 10–40 menit di laptop biasa. Selalu periksa dan koreksi hasilnya.', 'Whisper runs on your computer: the audio is not sent anywhere. The model is downloaded once (from Hugging Face over the internet) and kept by the browser. A 30-minute recording can take 10–40 minutes on an ordinary laptop. Always check and correct the result.') }),
      field(L('Bahasa', 'Language'), lang), field('Model', model), prog),
      [{ label: L('Batal', 'Cancel'), onclick: U.closeModal }, { label: L('Mulai', 'Start'), primary: true, onclick: function (e) {
        e.currentTarget.disabled = true;
        A.getBlob(src.blob).then(function (bytes) {
          if (!bytes) throw new Error(L('Berkas media tidak ditemukan.', 'Media file not found.'));
          return P.transcribe.run(bytes, { model: model.value, language: lang.value || null, onProgress: function (stage, f) { prog.textContent = { lib: L('Memuat pustaka…', 'Loading library…'), model: L('Mengunduh model… ', 'Downloading model… ') + Math.round(f * 100) + '%', run: L('Mentranskripsi… (jangan tutup tab ini)', 'Transcribing… (keep this tab open)'), done: L('Selesai', 'Done') }[stage] || ''; } });
        }).then(function (r) {
          U.closeModal();
          var rows = C.textToTranscript(src).concat(r.rows).sort(function (a, b) { return a.t0 - b.t0; });
          var tt = C.transcriptToText(rows);
          A.mutate(L('transkripsi otomatis', 'auto transcription'), function (pp) { C.editSourceText(pp, src.id, tt.text); src.segments = tt.segments; if (!src.duration) src.duration = r.duration; });
          U.toast(L(r.rows.length + ' baris transkrip dibuat. Periksa dan beri nama pembicara di "Sunting transkrip".', r.rows.length + ' transcript rows made. Check them and add speakers in "Edit transcript".'), 'ok');
          P.account.log('analysis', 'whisper');
        }).catch(function (err) { prog.textContent = ''; U.toast(L('Transkripsi gagal: ', 'Transcription failed: ') + U.errMsg(err), 'error'); });
      } }]);
  };

  // ================================================================== maps & framework
  T.mapMenu = function (anchor) {
    var p = st.project;
    U.dropdown(anchor, [{ label: L('Peta pikiran baru', 'New mind map'), hint: L('Gagasan bercabang dari satu pusat', 'Ideas branching from one centre'), onclick: function () { newMap('mind'); } },
      { label: L('Peta konsep baru', 'New concept map'), hint: L('Konsep dan relasi berlabel (mis. model teori)', 'Concepts and labelled relationships (e.g. a theoretical model)'), onclick: function () { newMap('concept'); } },
      { label: L('Peta dari kode induk', 'Map from top-level codes'), hint: L('Tema dan subtema otomatis', 'Themes and subthemes automatically'), disabled: !p.codes.length, onclick: function () { newMap('codes'); } }].concat(p.maps.length ? [{ sep: true }] : [], p.maps.map(function (m) { return { label: m.name, onclick: function () { A.open({ type: 'map', id: m.id }); } }; })), L('Peta', 'Maps'));
    function newMap(kind) {
      U.prompt(L('Nama peta', 'Map name'), L('Nama', 'Name'), kind === 'concept' ? L('Peta konsep', 'Concept map') : L('Peta pikiran', 'Mind map')).then(function (v) {
        if (!v) return; var m;
        A.mutate(L('peta baru', 'new map'), function (pp) {
          m = { id: C.uid('map'), name: v, kind: kind === 'concept' ? 'concept' : 'mind', nodes: [{ id: 'n0', x: 550, y: 350, label: kind === 'codes' ? pp.name.slice(0, 40) : v, color: '#5b3fb5' }], edges: [] };
          if (kind === 'codes') {
            var tops = C.children(pp.codes, ''); tops.forEach(function (t, i) {
              var a = Math.PI * 2 * i / tops.length, tx = Math.round(550 + 260 * Math.cos(a)), ty = Math.round(350 + 190 * Math.sin(a)), tid = 'n' + (i + 1);
              m.nodes.push({ id: tid, x: tx, y: ty, label: t.name, ref: { type: 'code', id: t.id }, color: t.color }); m.edges.push({ from: 'n0', to: tid, label: '' });
              C.children(pp.codes, t.id).slice(0, 5).forEach(function (c, j, arr) { var b = a + (j - (arr.length - 1) / 2) * 0.3, cid = tid + '_' + j; m.nodes.push({ id: cid, x: Math.max(60, Math.min(1040, Math.round(550 + 430 * Math.cos(b)))), y: Math.max(25, Math.min(675, Math.round(350 + 300 * Math.sin(b)))), label: c.name, ref: { type: 'code', id: c.id }, color: t.color }); m.edges.push({ from: tid, to: cid, label: '' }); });
            });
          }
          pp.maps.push(m);
        });
        A.open({ type: 'map', id: m.id });
      });
    }
  };
  T.newFramework = function () {
    var p = st.project, f = { id: C.uid('fw'), name: L('Matriks framework', 'Framework matrix'), rows: p.cases.map(function (k) { return k.id; }).slice(0, 40), cols: C.children(p.codes, '').map(function (c) { return c.id; }).slice(0, 8), cells: {} };
    T.frameworkSetup(f, true);
  };
  T.frameworkSetup = function (f, isNew) {
    var p = st.project, name = h('input', { class: 'inp', value: f.name });
    var rows = srcChecks(p.cases, function (k) { return f.rows.indexOf(k.id) >= 0; }), cols = h('div', { class: 'src-pick' }), colBoxes = [];
    p.codes.forEach(function (c) { var b = h('input', { type: 'checkbox', checked: f.cols.indexOf(c.id) >= 0 }); b._id = c.id; colBoxes.push(b); cols.appendChild(h('label', { class: 'check' }, b, h('span', { text: C.codePath(p, c.id) }))); });
    U.modal(L('Matriks framework', 'Framework matrix'), h('div', null, field(L('Nama', 'Name'), name), h('div', { class: 'row-fields', style: { alignItems: 'flex-start' } }, h('div', { style: { flex: 1 } }, field(L('Baris: kasus', 'Rows: cases'), rows)), h('div', { style: { flex: 1 } }, field(L('Kolom: kode/tema', 'Columns: codes/themes'), cols)))),
      [{ label: L('Batal', 'Cancel'), onclick: U.closeModal }, { label: isNew ? L('Buat', 'Create') : L('Simpan', 'Save'), primary: true, onclick: function () {
        U.closeModal(); A.mutate(L('matriks framework', 'framework matrix'), function (pp) { f.name = name.value.trim() || f.name; f.rows = rows.values(); f.cols = colBoxes.filter(function (b) { return b.checked; }).map(function (b) { return b._id; }); if (isNew) pp.frameworks.push(f); });
        A.open({ type: 'framework', id: f.id });
      } }], { wide: true });
  };

  // ================================================================== autocoding
  T.autocodeMenu = function (anchor) {
    U.dropdown(anchor, [
      { label: L('Menurut pembicara', 'By speaker'), hint: L('Baris "Nama: …" atau pembicara transkrip menjadi kode/kasus', '"Name: …" lines or transcript speakers become codes/cases'), onclick: bySpeaker },
      { label: L('Menurut judul (heading)', 'By heading'), hint: L('Teks di bawah setiap judul Word menjadi kode', 'Text under each Word heading becomes a code'), onclick: byHeading },
      { label: L('Tema otomatis', 'Automatic themes'), hint: L('Frasa kunci yang sering muncul → tema dan subtema', 'Frequent key phrases → themes and subthemes'), onclick: themes },
      { label: L('Sentimen', 'Sentiment'), hint: L('Sangat/agak negatif, agak/sangat positif', 'Very/moderately negative, moderately/very positive'), onclick: sentiment },
      { label: L('Pola dari coding Anda', 'Patterns from your coding'), hint: L('Saran untuk paragraf yang mirip dengan yang sudah dikode', 'Suggestions for paragraphs similar to coded ones'), onclick: pattern },
      { label: L('Pencarian teks → kode', 'Text search → code'), hint: L('Cari kata, lalu simpan hasilnya sebagai kode', 'Search words, then save the results as a code'), onclick: function () { A.setTab('analysis'); P.results.add('textsearch'); } }], 'Autocode');
  };
  function srcPicker() { return srcChecks(st.project.sources.filter(function (s) { return s.text; })); }
  function bySpeaker() {
    var p = st.project, srcs = srcPicker(), target = sel([['case', L('Kasus (satu per pembicara)', 'Cases (one per speaker)')], ['code', L('Kode di bawah "Pembicara"', 'Codes under "Speakers"')]]);
    U.modal(L('Autocode menurut pembicara', 'Autocode by speaker'), h('div', null, h('p', { class: 'muted small', text: L('Bagian yang diucapkan setiap orang dikenali dari pola "Nama: teks" (minimal dua kali) atau pembicara transkrip.', 'Each person\'s turns are recognised from "Name: text" lines (at least twice) or transcript speakers.') }), field(L('Sumber', 'Sources'), srcs), field(L('Hasil sebagai', 'Result as'), target)),
      [{ label: L('Batal', 'Cancel'), onclick: U.closeModal }, { label: 'Autocode', primary: true, onclick: function () { U.closeModal(); var n = 0; A.mutate(L('autocode pembicara', 'autocode speakers'), function (pp) { var parent = target.value === 'code' ? C.ensureCode(pp, L('Pembicara', 'Speakers'), '', { auto: 'speaker' }).id : ''; n = P.analysis.autocodeSpeakers(pp, srcs.values(), target.value, parent); }); U.toast(L(n + ' bagian dikode.', n + ' turns coded.'), 'ok'); P.account.log('analysis', 'autocode-speaker'); } }]);
  }
  function byHeading() {
    var p = st.project, srcs = srcChecks(p.sources.filter(function (s) { return (s.paras || []).some(function (x) { return x[2]; }); })), lv = sel([['1', L('Judul 1', 'Heading 1')], ['2', L('Judul 2', 'Heading 2')], ['3', L('Judul 3', 'Heading 3')]]);
    if (!srcs.values().length) { U.toast(L('Tidak ada sumber dengan judul (heading). Pakai gaya Heading/Judul di Word sebelum impor.', 'No sources with headings. Use Heading styles in Word before importing.'), 'error'); return; }
    U.modal(L('Autocode menurut judul', 'Autocode by heading'), h('div', null, h('p', { class: 'muted small', text: L('Cocok untuk transkrip yang disusun per pertanyaan panduan wawancara.', 'Useful for transcripts organised by interview-guide question.') }), field(L('Sumber', 'Sources'), srcs), field(L('Tingkat judul', 'Heading level'), lv)),
      [{ label: L('Batal', 'Cancel'), onclick: U.closeModal }, { label: 'Autocode', primary: true, onclick: function () { U.closeModal(); var n; A.mutate(L('autocode judul', 'autocode headings'), function (pp) { n = P.analysis.autocodeHeadings(pp, srcs.values(), +lv.value, C.ensureCode(pp, L('Struktur dokumen', 'Document structure'), '', { auto: 'heading' }).id); }); U.toast(L(n + ' bagian dikode.', n + ' sections coded.'), 'ok'); } }]);
  }
  function themes() {
    var p = st.project, srcs = srcPicker(), unit = sel([['paragraph', L('Paragraf', 'Paragraph')], ['sentence', L('Kalimat', 'Sentence')]]), out = h('div');
    function preview() {
      var list = P.analysis.themes(p, srcs.values(), { unit: unit.value, max: 14 }); U.clear(out);
      if (!list.length) { out.appendChild(h('p', { class: 'hint', text: L('Tidak ada tema yang cukup sering muncul.', 'No sufficiently frequent themes.') })); return list; }
      list.forEach(function (th) { th._cb = h('input', { type: 'checkbox', checked: true }); out.appendChild(h('div', { class: 'theme-prev' }, h('label', { class: 'check' }, th._cb, h('strong', { text: th.theme }), h('small', { text: ' · ' + th.units.length + ' ' + (unit.value === 'sentence' ? L('kalimat', 'sentences') : L('paragraf', 'paragraphs')) })), th.sub.length ? h('small', { text: th.sub.map(function (s) { return s.phrase + ' (' + s.units.length + ')'; }).join(' · ') }) : null)); });
      return list;
    }
    var list = [];
    U.modal(L('Tema otomatis', 'Automatic themes'), h('div', null, h('p', { class: 'muted small', text: L('Tema disusun dari kata dan frasa kunci yang sering muncul. Hasil berupa saran (garis putus-putus) yang perlu Anda tinjau; ini bantuan awal, bukan pengganti analisis tematik.', 'Themes are built from frequent key words and phrases. Results are suggestions (dashed) for you to review; this is a starting aid, not a substitute for thematic analysis.') }),
      field(L('Sumber', 'Sources'), srcs), field(L('Unit', 'Unit'), unit), h('button', { class: 'btn small', onclick: function () { list = preview(); } }, L('Tampilkan tema', 'Show themes')), out),
      [{ label: L('Batal', 'Cancel'), onclick: U.closeModal }, { label: L('Buat kode tema', 'Create theme codes'), primary: true, onclick: function () { if (!list.length) list = preview(); var chosen = list.filter(function (t) { return !t._cb || t._cb.checked; }); if (!chosen.length) return; U.closeModal(); var n; A.mutate(L('tema otomatis', 'automatic themes'), function (pp) { n = P.analysis.applyThemes(pp, chosen, L('Tema otomatis', 'Automatic themes')); }); U.toast(L(n + ' saran coding dibuat. Tinjau melalui "Tinjau saran".', n + ' suggestions made. Review them with "Review suggestions".'), 'ok'); P.account.log('analysis', 'autocode-themes'); } }], { wide: true });
    setTimeout(function () { list = preview(); }, 0);
  }
  function sentiment() {
    var srcs = srcPicker(), unit = sel([['sentence', L('Kalimat', 'Sentence')], ['paragraph', L('Paragraf', 'Paragraph')]]), review = h('input', { type: 'checkbox', checked: true });
    U.modal(L('Autocode sentimen', 'Sentiment autocoding'), h('div', null, h('p', { class: 'muted small', text: L('Memakai kamus kata bahasa Indonesia (termasuk ejaan sehari-hari) dan Inggris dengan penanganan negasi. Kode dibuat di bawah "Sentimen".', 'Uses Indonesian (including everyday spelling) and English word lists with negation handling. Codes are created under "Sentiment".') }), field(L('Sumber', 'Sources'), srcs), field(L('Unit', 'Unit'), unit), h('label', { class: 'check' }, review, L('Tandai sebagai saran untuk ditinjau', 'Mark as suggestions to review'))),
      [{ label: L('Batal', 'Cancel'), onclick: U.closeModal }, { label: 'Autocode', primary: true, onclick: function () { U.closeModal(); var n; A.mutate(L('autocode sentimen', 'sentiment autocoding'), function (pp) { n = P.analysis.autocodeSentiment(pp, srcs.values(), { unit: unit.value, review: review.checked }, { root: L('Sentimen', 'Sentiment'), '-2': L('Sangat negatif', 'Very negative'), '-1': L('Agak negatif', 'Moderately negative'), '1': L('Agak positif', 'Moderately positive'), '2': L('Sangat positif', 'Very positive') }); }); U.toast(L(n + ' unit dikode.', n + ' units coded.'), 'ok'); P.account.log('analysis', 'autocode-sentiment'); } }]);
  }
  function pattern() {
    var p = st.project, codes = h('div', { class: 'src-pick' }), boxes = [];
    p.codes.forEach(function (c) { var n = C.codingsOf(p, c.id, { deep: false }).length; if (n < 2) return; var b = h('input', { type: 'checkbox', checked: true }); b._id = c.id; boxes.push(b); codes.appendChild(h('label', { class: 'check' }, b, h('span', { text: C.codePath(p, c.id) + ' (' + n + ')' }))); });
    if (!boxes.length) { U.toast(L('Kode perlu minimal 2 coding sebagai contoh.', 'Codes need at least 2 codings as examples.'), 'error'); return; }
    var srcs = srcPicker(), thr = h('input', { class: 'inp num', type: 'number', min: 50, max: 99, value: 75 });
    U.modal(L('Autocode berdasarkan pola coding', 'Pattern-based autocoding'), h('div', null, h('p', { class: 'muted small', text: L('Model sederhana (Naive Bayes) belajar dari paragraf yang sudah Anda kode, lalu menyarankan paragraf lain yang mirip. Semua hasil adalah saran untuk ditinjau.', 'A simple model (naive Bayes) learns from paragraphs you have coded and suggests similar ones. All results are suggestions to review.') }),
      field(L('Kode', 'Codes'), codes), field(L('Terapkan pada sumber', 'Apply to sources'), srcs), field(L('Keyakinan minimum (%)', 'Minimum confidence (%)'), thr)),
      [{ label: L('Batal', 'Cancel'), onclick: U.closeModal }, { label: L('Sarankan', 'Suggest'), primary: true, onclick: function () {
        var sug = P.analysis.patternSuggest(p, boxes.filter(function (b) { return b.checked; }).map(function (b) { return b._id; }), srcs.values(), { threshold: (+thr.value || 75) / 100 });
        U.closeModal(); if (!sug.length) { U.toast(L('Tidak ada saran di atas ambang.', 'No suggestions above the threshold.'), ''); return; }
        A.mutate(L('saran pola', 'pattern suggestions'), function (pp) { sug.slice(0, 500).forEach(function (s) { C.code(pp, { code: s.code, src: s.src, s: s.s, e: s.e, ai: 1 }); }); });
        U.toast(L(Math.min(500, sug.length) + ' saran dibuat.', Math.min(500, sug.length) + ' suggestions made.'), 'ok'); T.review();
      } }], { wide: true });
  }
  T.review = function (srcId) {
    var p = st.project, pend = p.codings.filter(function (c) { return c.ai && (!srcId || c.src === srcId); });
    if (!pend.length) { U.toast(L('Tidak ada saran yang menunggu.', 'No pending suggestions.'), ''); return; }
    var list = h('div', { style: { maxHeight: '60vh', overflow: 'auto' } }), byCode = {};
    pend.forEach(function (c) { (byCode[c.code] = byCode[c.code] || []).push(c); });
    Object.keys(byCode).forEach(function (cid) {
      var code = C.byId(p.codes, cid); if (!code) return;
      list.appendChild(h('div', { class: 'refs-src' }, h('span', { class: 'dot', style: { width: '10px', height: '10px', borderRadius: '50%', background: code.color, display: 'inline-block' } }), C.codePath(p, cid), h('span', { class: 'muted small', text: '(' + byCode[cid].length + ')' }),
        h('button', { class: 'link-small', text: L('Terima semua', 'Accept all'), onclick: function () { A.mutate(L('terima saran', 'accept suggestions'), function (pp) { C.acceptAI(pp, byCode[cid].map(function (c) { return c.id; }), true); }); T.review(srcId); } }),
        h('button', { class: 'link-small danger-text', text: L('Tolak semua', 'Reject all'), onclick: function () { A.mutate(L('tolak saran', 'reject suggestions'), function (pp) { C.acceptAI(pp, byCode[cid].map(function (c) { return c.id; }), false); }); T.review(srcId); } })));
      byCode[cid].slice(0, 40).forEach(function (c) {
        var s = C.byId(p.sources, c.src); if (!s) return;
        list.appendChild(h('div', { class: 'ref ai' }, h('div', { class: 'ref-text', text: c.s !== undefined ? s.text.slice(c.s, c.e) : '' }), h('div', { class: 'ref-meta' }, h('span', { text: s.name }), h('span', { class: 'spacer' }),
          h('button', { class: 'link-small', text: L('Terima', 'Accept'), onclick: function (e) { A.mutate(L('terima saran', 'accept suggestion'), function (pp) { C.acceptAI(pp, [c.id], true); }, { keepView: true }); e.currentTarget.closest('.ref').remove(); } }),
          h('button', { class: 'link-small danger-text', text: L('Tolak', 'Reject'), onclick: function (e) { A.mutate(L('tolak saran', 'reject suggestion'), function (pp) { C.acceptAI(pp, [c.id], false); }, { keepView: true }); e.currentTarget.closest('.ref').remove(); } }))));
      });
    });
    U.modal(L('Tinjau saran coding (', 'Review coding suggestions (') + pend.length + ')', list, [
      { label: L('Tolak semua', 'Reject all'), danger: true, onclick: function () { U.closeModal(); A.mutate(L('tolak semua saran', 'reject all suggestions'), function (pp) { C.acceptAI(pp, pend.map(function (c) { return c.id; }), false); }); } },
      { label: L('Terima semua', 'Accept all'), primary: true, onclick: function () { U.closeModal(); A.mutate(L('terima semua saran', 'accept all suggestions'), function (pp) { C.acceptAI(pp, pend.map(function (c) { return c.id; }), true); }); } }], { wide: true, onClose: function () { A.renderRight(); } });
  };

  // ================================================================== AI assistant (own API key)
  T.aiSettings = function (then) {
    var c = P.ai.load(), prov = sel(Object.keys(P.ai.PROVIDERS).map(function (k) { return [k, P.ai.PROVIDERS[k].name]; }), c.provider);
    var model = h('input', { class: 'inp', value: c.model || '', placeholder: P.ai.PROVIDERS[c.provider].model }), key = h('input', { class: 'inp', type: 'password', value: c.key || '', autocomplete: 'off' }), url = h('input', { class: 'inp', value: c.url || '', placeholder: 'https://openrouter.ai/api/v1' });
    var remember = h('input', { type: 'checkbox', checked: c.remember !== false }), agree = h('input', { type: 'checkbox', checked: !!c.agreed });
    var urlField = field(L('Alamat API (OpenAI-compatible)', 'API base URL (OpenAI-compatible)'), url); urlField.hidden = c.provider !== 'compatible';
    prov.addEventListener('change', function () { model.placeholder = P.ai.PROVIDERS[prov.value].model; urlField.hidden = prov.value !== 'compatible'; });
    U.modal(L('Pengaturan asisten AI', 'AI assistant settings'), h('div', null,
      h('div', { class: 'ai-warn' }, h('strong', { text: L('Penting untuk etika penelitian. ', 'Important for research ethics. ') }), L('Teks yang Anda pilih dikirim langsung dari browser ini ke penyedia AI yang Anda pilih, memakai kunci API milik Anda. Primajana tidak menerima data atau kunci Anda. Pastikan persetujuan etik dan informed consent mengizinkan pemrosesan oleh layanan pihak ketiga, dan hapus identitas partisipan terlebih dahulu.', 'The text you choose is sent directly from this browser to the AI provider you choose, with your own API key. Primajana never receives your data or key. Make sure ethics approval and informed consent allow processing by third-party services, and remove participant identifiers first.')),
      field(L('Penyedia', 'Provider'), prov), urlField, field(L('Model (kosong = bawaan)', 'Model (empty = default)'), model), field(L('Kunci API', 'API key'), key),
      h('label', { class: 'check' }, remember, L('Ingat kunci di perangkat ini', 'Remember the key on this device')), h('label', { class: 'check' }, agree, L('Saya memahami dan bertanggung jawab atas data yang dikirim', 'I understand and take responsibility for the data sent'))),
      [{ label: L('Hapus kunci', 'Remove key'), onclick: function () { P.ai.save({ provider: prov.value, model: '', key: '', url: '', remember: true, agreed: false }); U.closeModal(); U.toast(L('Kunci dihapus.', 'Key removed.'), 'ok'); } },
        { label: L('Simpan', 'Save'), primary: true, onclick: function () { if (!agree.checked) { U.toast(L('Centang pernyataan tanggung jawab dulu.', 'Tick the responsibility statement first.'), 'error'); return; } P.ai.save({ provider: prov.value, model: model.value.trim(), key: key.value.trim(), url: url.value.trim(), remember: remember.checked, agreed: true }); U.closeModal(); U.toast(L('Pengaturan AI disimpan.', 'AI settings saved.'), 'ok'); if (then) then(); } }], { wide: true });
  };
  function needAI(fn) { return function () { if (!P.ai.configured()) T.aiSettings(fn); else fn(); }; }
  T.aiMenu = function (anchor) {
    U.dropdown(anchor, [
      { label: L('Ringkas dokumen', 'Summarise a source'), hint: L('Ringkasan disimpan sebagai memo', 'The summary is saved as a memo'), onclick: needAI(aiSummary) },
      { label: L('Saran kode', 'Suggest codes'), hint: L('Codebook induktif dari sampel dokumen', 'An inductive codebook from sample sources'), onclick: needAI(aiCodes) },
      { label: L('Autocode dengan codebook', 'Autocode with the codebook'), hint: L('AI menerapkan kode Anda; hasil ditinjau dulu', 'AI applies your codes; results are reviewed first'), onclick: needAI(aiAutocode) },
      { label: L('Tanya data', 'Ask the data'), hint: L('Jawaban dengan rujukan kutipan', 'Answers with cited passages'), onclick: needAI(aiAsk) },
      { sep: true }, { label: L('Pengaturan AI (kunci API)…', 'AI settings (API key)…'), onclick: function () { T.aiSettings(); } }], L('Asisten AI', 'AI assistant'));
  };
  function aiErr(e) { U.busy(false); U.toast(L('AI: ', 'AI: ') + U.errMsg(e), 'error'); }
  function aiSummary() {
    var p = st.project, s = sel(p.sources.filter(function (x) { return x.text; }).map(function (x) { return [x.id, x.name]; }), st.view.type === 'source' ? st.view.id : undefined);
    U.modal(L('Ringkas dokumen', 'Summarise a source'), field(L('Sumber', 'Source'), s), [{ label: L('Batal', 'Cancel'), onclick: U.closeModal }, { label: L('Ringkas', 'Summarise'), primary: true, onclick: function () {
      var src = C.byId(p.sources, s.value); U.closeModal(); U.busy(L('AI sedang meringkas…', 'AI is summarising…'));
      P.ai.summarize(src).then(function (text) { U.busy(false); var m; A.mutate(L('ringkasan AI', 'AI summary'), function (pp) { m = C.addMemo(pp, L('Ringkasan AI: ', 'AI summary: ') + src.name, text + '\n\n— ' + L('Dibuat AI; periksa terhadap sumber.', 'Made by AI; check against the source.'), { type: 'source', id: src.id }); }); A.open({ type: 'memo', id: m.id }); P.account.log('analysis', 'ai-summary'); }).catch(aiErr);
    } }]);
  }
  function aiCodes() {
    var p = st.project, srcs = srcPicker(), q = h('input', { class: 'inp', placeholder: L('mis. Apa hambatan kepatuhan minum obat?', 'e.g. What are the barriers to medication adherence?') });
    U.modal(L('Saran kode dari AI', 'AI code suggestions'), h('div', null, field(L('Pertanyaan penelitian (opsional)', 'Research question (optional)'), q), field(L('Sumber sampel (2–5 cukup)', 'Sample sources (2–5 is enough)'), srcs)),
      [{ label: L('Batal', 'Cancel'), onclick: U.closeModal }, { label: L('Minta saran', 'Get suggestions'), primary: true, onclick: function () {
        var list = srcs.values().map(function (id) { return C.byId(p.sources, id); }); if (!list.length) return; U.closeModal(); U.busy(L('AI menyusun saran kode…', 'AI is drafting codes…'));
        P.ai.suggestCodes(p, list, { question: q.value }).then(function (codes) {
          U.busy(false); var boxes = [], box = h('div', { style: { maxHeight: '55vh', overflow: 'auto' } });
          codes.forEach(function (c) { var b = h('input', { type: 'checkbox', checked: true }); b._c = c; boxes.push(b); box.appendChild(h('div', { class: 'theme-prev' }, h('label', { class: 'check' }, b, h('strong', { text: (c.parent ? c.parent + ' › ' : '') + c.name })), h('small', { text: c.desc }), c.example ? h('div', null, h('small', { text: '“' + c.example + '”' })) : null)); });
          U.modal(L('Saran kode', 'Suggested codes') + ' (' + codes.length + ')', box, [{ label: L('Batal', 'Cancel'), onclick: U.closeModal }, { label: L('Tambahkan ke codebook', 'Add to codebook'), primary: true, onclick: function () {
            U.closeModal(); var chosen = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b._c; });
            A.mutate(L('kode dari AI', 'codes from AI'), function (pp) { chosen.filter(function (c) { return !c.parent; }).forEach(function (c) { var x = C.ensureCode(pp, c.name, ''); if (!x.desc) x.desc = c.desc; }); chosen.filter(function (c) { return c.parent; }).forEach(function (c) { var par = C.ensureCode(pp, c.parent, ''), x = C.ensureCode(pp, c.name, par.id); if (!x.desc) x.desc = c.desc; }); });
            U.toast(L(chosen.length + ' kode ditambahkan.', chosen.length + ' codes added.'), 'ok'); P.account.log('analysis', 'ai-codes');
          } }], { wide: true });
        }).catch(aiErr);
      } }], { wide: true });
  }
  function aiAutocode() {
    var p = st.project; if (!p.codes.length) { U.toast(L('Buat codebook dulu (dengan deskripsi kode).', 'Create a codebook first (with code descriptions).'), 'error'); return; }
    var srcs = srcPicker(), codes = h('div', { class: 'src-pick' }), boxes = [];
    p.codes.filter(function (c) { return !C.children(p.codes, c.id).length; }).forEach(function (c) { var b = h('input', { type: 'checkbox', checked: true }); b._id = c.id; boxes.push(b); codes.appendChild(h('label', { class: 'check' }, b, h('span', { text: C.codePath(p, c.id) }))); });
    U.modal(L('Autocode dengan codebook (AI)', 'Autocode with the codebook (AI)'), h('div', null, h('p', { class: 'muted small', text: L('AI menandai kutipan persis untuk setiap kode. Kutipan dicocokkan ke teks asli; hasil menjadi saran yang perlu Anda terima atau tolak. Deskripsi kode yang jelas menghasilkan saran yang lebih baik.', 'AI marks exact quotes for each code. Quotes are matched to the original text and become suggestions for you to accept or reject. Clear code descriptions give better suggestions.') }), field(L('Sumber', 'Sources'), srcs), field(L('Kode', 'Codes'), codes)),
      [{ label: L('Batal', 'Cancel'), onclick: U.closeModal }, { label: 'Autocode', primary: true, onclick: function () {
        var ids = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b._id; }), list = srcs.values(); if (!ids.length || !list.length) return; U.closeModal();
        var made = 0, chain = Promise.resolve();
        list.forEach(function (sid, i) { chain = chain.then(function () { U.busy(L('AI membaca ', 'AI is reading ') + C.byId(p.sources, sid).name, i / list.length); return P.ai.autocode(p, C.byId(p.sources, sid), ids); }).then(function (res) { A.mutate(L('autocode AI', 'AI autocoding'), function (pp) { res.forEach(function (r) { C.code(pp, { code: r.code, src: sid, s: r.s, e: r.e, ai: 1 }); made++; }); }, { keepView: true }); }); });
        chain.then(function () { U.busy(false); U.toast(L(made + ' saran dari AI.', made + ' AI suggestions.'), 'ok'); A.renderRight(); if (made) T.review(); P.account.log('analysis', 'ai-autocode'); }).catch(aiErr);
      } }], { wide: true });
  }
  function aiAsk() {
    var q = h('textarea', { class: 'inp', rows: 3, placeholder: L('mis. Bagaimana peran keluarga dalam kepatuhan minum obat?', 'e.g. How does family affect medication adherence?') });
    U.modal(L('Tanya data', 'Ask the data'), h('div', null, h('p', { class: 'muted small', text: L('Paragraf paling relevan dicari di perangkat Anda (BM25), lalu hanya paragraf itu yang dikirim ke AI.', 'The most relevant paragraphs are found on your device (BM25); only those are sent to the AI.') }), q),
      [{ label: L('Batal', 'Cancel'), onclick: U.closeModal }, { label: L('Tanya', 'Ask'), primary: true, onclick: function () {
        var question = q.value.trim(); if (!question) return; U.closeModal(); U.busy(L('AI menjawab…', 'AI is answering…'));
        P.ai.ask(st.project, question).then(function (r) {
          U.busy(false); var cfg = P.ai.load();
          A.snapshot(L('tanya data', 'ask the data'));
          st.project.queries.push({ id: C.uid('q'), type: 'aiask', options: { question: question }, custom: { answer: r.answer, model: (cfg.model || P.ai.PROVIDERS[cfg.provider].model), passages: r.passages.map(function (x) { return { src: x.src.id, s: x.s, e: x.e }; }) } });
          st.results = st.project.queries; st.right = 'results'; A.save(); A.renderRight(); P.account.log('analysis', 'ai-ask');
        }).catch(aiErr);
      } }], { wide: true });
  }

  // ================================================================== report
  T.reportDialog = function (fmt, fromResults) {
    var p = st.project; if (!p) return;
    var secs = [['summary', L('Ringkasan proyek', 'Project summary')], ['methods', L('Paragraf metode', 'Methods paragraph')], ['codebook', 'Codebook'], ['themes', L('Tema, subtema, dan kutipan', 'Themes, subthemes and quotes')], ['results', L('Hasil kueri dan visualisasi', 'Query results and visualisations') + ' (' + st.results.length + ')'], ['framework', L('Matriks framework', 'Framework matrices')], ['memos', 'Memo'], ['coreq', L('Ceklis COREQ', 'COREQ checklist')], ['srqr', L('Ceklis SRQR', 'SRQR checklist')], ['audit', L('Jejak audit', 'Audit trail')]];
    var saved = p.settings.report || {}, boxes = {};
    var on = function (k) { if (saved[k] !== undefined) return saved[k]; if (fromResults) return k === 'results'; return !/^(audit|srqr)$/.test(k); };
    var list = h('div', null, secs.map(function (s) { var b = h('input', { type: 'checkbox', checked: on(s[0]) }); boxes[s[0]] = b; return h('label', { class: 'check' }, b, h('span', { text: s[1] })); }));
    var nq = h('input', { class: 'inp num', type: 'number', min: 1, max: 10, value: saved.quotes || 3 });
    var attrs = C.allAttrs(p), attrBoxes = attrs.slice(0, 12).map(function (a) { var b = h('input', { type: 'checkbox', checked: (saved.attrIds || []).indexOf(a.id) >= 0 }); b._id = a.id; return h('label', { class: 'check' }, b, h('span', { text: a.name })); });
    U.modal(L('Laporan ', 'Report ') + fmt.toUpperCase(), h('div', null, h('div', { class: 'f-label', text: L('Isi laporan', 'Report contents') }), list,
      h('div', { class: 'row-fields', style: { marginTop: '10px' } }, field(L('Kutipan per subtema', 'Quotes per subtheme'), nq)),
      attrs.length ? h('div', null, h('div', { class: 'f-label', text: L('Atribut yang ditampilkan di belakang kutipan', 'Attributes shown after quotes') }), h('div', { class: 'ed-checks' }, attrBoxes)) : null),
      [{ label: L('Batal', 'Cancel'), onclick: U.closeModal }, { label: L('Buat laporan', 'Build report'), primary: true, onclick: function () {
        var sections = {}; Object.keys(boxes).forEach(function (k) { sections[k] = boxes[k].checked; });
        var attrIds = attrBoxes.map(function (l) { return l.querySelector('input'); }).filter(function (b) { return b.checked; }).map(function (b) { return b._id; });
        p.settings.report = Object.assign({}, sections, { quotes: +nq.value || 3, attrIds: attrIds }); A.save(); U.closeModal();
        build(fmt, { sections: sections, quotes: +nq.value || 3, attrIds: attrIds });
      } }], { wide: true });
  };
  function build(fmt, opts) {
    var p = st.project;
    opts.results = opts.sections.results ? P.results.reportBlocks() : [];
    opts.reliability = P.results.reliabilitySentence();
    if (opts.sections.coreq === true) opts.sections.coreq = true;
    var rep = P.report.blocks(p, opts, P.lang());
    if (fmt === 'docx') {
      U.busy(L('Menyusun dokumen Word…', 'Building the Word document…'));
      var jobs = rep.blocks.filter(function (b) { return b.type === 'image' && b.svg; }).map(function (b) { return U.svgToPng(b.svg, 2).then(function (r) { if (r) { b.png = r.png; b.width = r.width; b.height = r.height; } }); });
      Promise.all(jobs).then(function () { var u8 = P.docx.build(rep); U.busy(false); U.download(U.safeName(p.name) + '_laporan.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', u8); P.account.log('export', 'docx'); U.toast(L('Dokumen Word diunduh.', 'Word document downloaded.'), 'ok'); })
        .catch(function (e) { U.busy(false); U.toast(U.errMsg(e), 'error'); });
      return;
    }
    var html = P.report.html(rep);
    if (fmt === 'html') { U.download(U.safeName(p.name) + '_laporan.html', 'text/html', html); P.account.log('export', 'html'); return; }
    var frame = h('iframe', { class: 'print-frame', title: 'print' }); document.body.appendChild(frame);
    frame.contentDocument.open(); frame.contentDocument.write(html); frame.contentDocument.close();
    setTimeout(function () { try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch (e) { U.toast(U.errMsg(e), 'error'); } setTimeout(function () { frame.remove(); }, 60000); }, 400);
    U.toast(L('Di jendela cetak, pilih "Simpan sebagai PDF".', 'In the print dialog choose "Save as PDF".'), ''); P.account.log('export', 'pdf');
  }

  // ================================================================== checklists
  T.checklist = function (kind) {
    var p = st.project; if (!p) return;
    var cur = kind || 'coreq', wrap = h('div'), seg = h('div', { class: 'seg' });
    function draw() {
      U.clear(seg); U.clear(wrap);
      [['coreq', 'COREQ (32)'], ['srqr', 'SRQR (21)']].forEach(function (x) { seg.appendChild(h('button', { class: cur === x[0] ? 'on' : '', text: x[1], onclick: function () { cur = x[0]; draw(); } })); });
      var ans = p.checklists[cur] = p.checklists[cur] || {};
      wrap.appendChild(h('p', { class: 'muted small', text: cur === 'coreq' ? L('COREQ untuk wawancara dan FGD (Tong dkk., 2007). Isi uraian singkat dan nomor halaman naskah. Butir bertanda saran diisi dari proyek.', 'COREQ for interviews and focus groups (Tong et al., 2007). Add a short description and the manuscript page. Some items are suggested from the project.') : L('SRQR untuk semua desain kualitatif (O\'Brien dkk., 2014).', 'SRQR for all qualitative designs (O\'Brien et al., 2014).') }));
      P.guide[cur].forEach(function (dom) {
        wrap.appendChild(h('div', { class: 'ck-dom', text: dom.d[P.lang()] }));
        dom.items.forEach(function (it) {
          var a = ans[it[0]] = ans[it[0]] || {}, ta = h('textarea', { placeholder: P.guide.suggest(p, cur, it[0], P.lang()) || '' }), pg = h('input', { value: a.page || '', placeholder: L('hlm', 'p.') });
          ta.value = a.a || '';
          ta.addEventListener('input', U.debounce(function () { a.a = ta.value; A.save(); }, 400)); pg.addEventListener('input', U.debounce(function () { a.page = pg.value; A.save(); }, 400));
          wrap.appendChild(h('div', { class: 'ck-item' }, h('label', { text: it[0] + '. ' + it[1][P.lang()] }), ta, pg));
        });
      });
    }
    draw();
    U.modal(L('Ceklis pelaporan', 'Reporting checklist'), h('div', null, seg, wrap), [
      { label: L('Isi saran otomatis', 'Fill suggestions'), onclick: function () { var ans = p.checklists[cur]; P.guide[cur].forEach(function (d) { d.items.forEach(function (it) { var s = P.guide.suggest(p, cur, it[0], P.lang()); if (s && !(ans[it[0]] && ans[it[0]].a)) { ans[it[0]] = ans[it[0]] || {}; ans[it[0]].a = s; } }); }); A.save(); draw(); } },
      { label: L('Selesai', 'Done'), primary: true, onclick: U.closeModal }], { xwide: true });
  };

  // ================================================================== library
  T.library = function () {
    var Q = P.queries, body = h('div', { class: 'lib' });
    Q.cats.forEach(function (c) {
      body.appendChild(h('div', { class: 'lib-cat' }, h('h3', null, icon(c.icon), Q.tr(c.title, P.lang())), Q.defs.filter(function (d) { return d.cat === c.id; }).map(function (d) {
        return h('button', { class: 'lib-item', onclick: function () { T.libraryItem(d.id); } }, h('strong', { text: Q.tr(d.title, P.lang()) }), h('span', { text: Q.tr(d.help, P.lang()) }));
      })));
    });
    U.modal(L('Pustaka kueri dan visualisasi', 'Query and visualisation library'), body, [], { wide: true });
  };
  T.libraryItem = function (id) {
    var g = P.guide.library[id], d = P.queries.byId(id), lang = P.lang(); if (!g) return;
    var sec = function (t, x) { return h('section', { class: 'gd-sec' }, h('h3', { text: t }), h('p', { text: x[lang] })); };
    U.modal(d ? P.queries.tr(d.title, lang) : id, h('div', { class: 'guide' }, sec(L('Apa itu', 'What it is'), g.what), sec(L('Kapan dipakai', 'When to use it'), g.when), sec(L('Cara membaca hasil', 'How to read the results'), g.read)),
      st.project && d ? [{ label: L('Jalankan', 'Run it'), primary: true, onclick: function () { U.closeModal(); A.setTab('analysis'); P.results.add(id); } }] : [], { wide: true });
  };

  // ================================================================== settings, tour, about, cite, share
  T.settings = function () {
    var p = st.project, lang = sel([['id', 'Bahasa Indonesia'], ['en', 'English']], P.lang());
    var syn = h('textarea', { class: 'inp mono', rows: 5, placeholder: L('Satu kelompok per baris, pisahkan dengan koma: obat, pil, tablet', 'One group per line, comma separated: medicine, pill, tablet') });
    var lex = h('textarea', { class: 'inp mono', rows: 4, placeholder: L('kata=nilai per baris (−2 sampai 2), mis. ribet=-1', 'word=score per line (−2 to 2), e.g. hassle=-1') });
    if (p) { syn.value = (p.settings.synonyms || []).map(function (g) { return g.join(', '); }).join('\n'); lex.value = Object.keys(p.settings.sentimentLexicon || {}).map(function (k) { return k + '=' + p.settings.sentimentLexicon[k]; }).join('\n'); }
    U.modal(L('Pengaturan', 'Settings'), h('div', null, field(L('Bahasa', 'Language'), lang),
      p ? field(L('Sinonim proyek (frekuensi kata & pencarian)', 'Project synonyms (word frequency & search)'), syn) : null,
      p ? field(L('Penyesuaian kamus sentimen', 'Sentiment word list adjustments'), lex, L('Misalnya istilah lokal atau klinis yang ingin dinilai berbeda.', 'For example local or clinical terms you want scored differently.')) : null,
      h('div', { class: 'row-fields' }, h('button', { class: 'btn small', onclick: function () { U.closeModal(); T.aiSettings(); } }, icon('ai'), h('span', { text: L('Pengaturan AI', 'AI settings') })),
        h('button', { class: 'btn small', onclick: function () { U.closeModal(); T.startTour(true); } }, icon('help'), h('span', { text: L('Ulangi tur', 'Replay tour') })),
        P.backend.auth.signedIn() ? h('button', { class: 'btn small', onclick: function () { U.closeModal(); T.account(); } }, icon('google'), h('span', { text: L('Akun', 'Account') })) : null),
      h('p', { class: 'muted small', text: L('Pintasan: Ctrl+Z urungkan · Ctrl+Shift+1/2/0 panel kiri/kanan/keduanya · Enter pada kotak kode untuk coding.', 'Shortcuts: Ctrl+Z undo · Ctrl+Shift+1/2/0 left/right/both panels · Enter in the code box to code.') })),
      [{ label: L('Simpan', 'Save'), primary: true, onclick: function () {
        if (p) {
          p.settings.synonyms = syn.value.split('\n').map(function (l) { return l.split(',').map(function (w) { return w.trim().toLowerCase(); }).filter(Boolean); }).filter(function (g) { return g.length > 1; });
          var lx = {}; lex.value.split('\n').forEach(function (l) { var m = l.match(/^\s*([^=]+?)\s*=\s*(-?\d+(?:[.,]\d+)?)\s*$/); if (m) lx[m[1].toLowerCase()] = Math.max(-2, Math.min(2, parseFloat(m[2].replace(',', '.')))); });
          p.settings.sentimentLexicon = Object.keys(lx).length ? lx : undefined; A.save();
        }
        U.closeModal(); if (lang.value !== P.lang()) A.setLang(lang.value, true); else A.renderRight();
      } }], { wide: true });
  };
  T.startTour = function (force) {
    if (!force && U.tourSeen('main')) return;
    var steps = [
      { title: L('Selamat datang di Primajana Q', 'Welcome to Primajana Q'), text: L('Tur singkat ini menunjukkan alur analisis kualitatif: proyek, impor data, coding, kueri, dan laporan. Ulangi kapan saja lewat tombol ? di kanan atas.', 'This short tour shows the qualitative workflow: project, importing data, coding, queries and the report. Replay it any time with the ? button.') },
      { sel: '[data-tour="samples"]', title: L('Mulai dari contoh', 'Start with a sample'), text: L('Proyek contoh berisi wawancara pasien hipertensi yang sudah dikode dua peneliti, cocok untuk mencoba semua fitur tanpa batas.', 'The sample project has hypertension patient interviews coded by two researchers, ideal for trying every feature without limits.'), before: function () { A.setTab('home'); } },
      { sel: '.tabs', title: L('Tab kerja', 'Work tabs'), text: L('Proyek: impor dan kelola data. Coding: autocode dan AI. Analisis: kueri dan visualisasi. Laporan: Word/PDF, COREQ, QDPX, RStudio.', 'Project: import and manage data. Coding: autocode and AI. Analysis: queries and visualisations. Report: Word/PDF, COREQ, QDPX, RStudio.') },
      { sel: '#explorer', pane: 'left', title: L('Penjelajah proyek', 'Project explorer'), text: L('Sumber, kode, kasus, memo, set, peta, dan matriks framework. Seret kode ke kode lain untuk menyusun hierarki tema.', 'Sources, codes, cases, memos, sets, maps and framework matrices. Drag a code onto another to build the theme hierarchy.') },
      { sel: '.right', pane: 'right', title: L('Membaca dan coding', 'Reading and coding'), text: L('Buka sumber, pilih teks, lalu ketik nama kode dan tekan Enter. Coding stripes di kanan menunjukkan kode setiap paragraf. Hasil analisis muncul di "Hasil analisis".', 'Open a source, select text, type a code name and press Enter. Coding stripes on the right show each paragraph\'s codes. Query output appears under "Results".') },
      { sel: '#navBtn', title: 'Navigator', text: L('Bingung mulai dari mana? Navigator membantu memilih pendekatan (tematik, framework, grounded theory, dll.) dan memandu langkahnya.', 'Not sure where to start? Navigator helps choose an approach (thematic, framework, grounded theory…) and guides its steps.') }];
    U.tour('main', steps);
  };
  T.about = function () {
    var a = P.about, logo = h('span', { class: 'logo big' }); logo.innerHTML = U.$('logoSvg').innerHTML;
    var counters = h('div', { class: 'counters compact' });
    a.counts().then(function (c) { [[c.visits, L('kunjungan', 'visits')], [c.visitors, L('pengunjung', 'visitors')], [c.shares, L('dibagikan', 'shares')], [c.cites, L('dikutip', 'citations')]].forEach(function (x) { counters.appendChild(h('div', { class: 'counter' }, h('strong', { text: U.fmtNum(x[0] || 0) }), h('span', { text: x[1] }))); }); }).catch(function () { counters.remove(); });
    U.modal(L('Tentang Primajana Q', 'About Primajana Q'), h('div', null, h('div', { class: 'welcome-head' }, logo, h('div', null, h('h2', { style: { margin: 0 }, text: 'Primajana Q ' + a.version }), h('div', { class: 'muted', text: L('Analisis data kualitatif untuk penelitian kesehatan', 'Qualitative data analysis for health research') }))),
      h('table', { class: 'kv' }, h('tbody', null,
        h('tr', null, h('th', { text: L('Pengembang', 'Developer') }), h('td', { text: a.author.fullName + ', ' + a.author.role[P.lang()] })),
        h('tr', null, h('th', { text: L('Pengelola', 'Operator') }), h('td', { text: a.operator.name + ' (' + a.operator.role[P.lang()] + ')' })),
        h('tr', null, h('th', { text: L('Lisensi', 'Licence') }), h('td', null, h('a', { href: 'LICENSE.txt', target: '_blank', text: a.license }), ' · ', h('a', { href: 'NOTICE.txt', target: '_blank', text: L('pihak ketiga', 'third parties') }), ' · ', h('a', { href: 'privacy.html', target: '_blank', text: L('privasi', 'privacy') }))),
        a.doi ? h('tr', null, h('th', { text: 'DOI' }), h('td', null, h('a', { href: 'https://doi.org/' + a.doi, target: '_blank', text: a.doi }))) : null,
        h('tr', null, h('th', { text: L('Alamat', 'Address') }), h('td', null, h('a', { href: a.url, target: '_blank', text: a.url }))))), counters,
      h('p', { class: 'privacy', text: L('Data penelitian diproses di browser dan disimpan di browser atau Google Drive Anda sendiri. Server Primajana hanya menyimpan akun, status langganan, dan statistik kunjungan anonim.', 'Research data is processed in the browser and stored in your browser or your own Google Drive. Primajana servers keep only the account, subscription status and anonymous visit statistics.') })),
      [{ label: L('Kutip', 'Cite'), onclick: function () { U.closeModal(); T.cite(); } }, { label: L('Tutup', 'Close'), primary: true, onclick: U.closeModal }], { wide: true });
  };
  T.cite = function () {
    var c = P.about.citations(), cur = 'apa', seg = h('div', { class: 'seg' }), box = h('pre', { class: 'cite-box' });
    var names = { apa: 'APA 7', vancouver: 'Vancouver', harvard: 'Harvard', ieee: 'IEEE', bibtex: 'BibTeX', ris: 'RIS', methods: L('Kalimat metode', 'Methods sentence') };
    function draw() { U.clear(seg); Object.keys(names).forEach(function (k) { seg.appendChild(h('button', { class: cur === k ? 'on' : '', text: names[k], onclick: function () { cur = k; draw(); } })); }); box.textContent = c[cur]; }
    draw();
    U.modal(L('Kutip Primajana Q', 'Cite Primajana Q'), h('div', null, seg, box, h('div', { class: 'cite-actions' }, h('button', { class: 'btn small', onclick: function () { U.copyText(c[cur]); P.about.hit('cite', cur); } }, icon('copy'), h('span', { text: L('Salin', 'Copy') })),
      h('button', { class: 'btn small', onclick: function () { U.download('primajana-q.' + (cur === 'ris' ? 'ris' : 'bib'), 'text/plain', cur === 'ris' ? c.ris : c.bibtex); P.about.hit('cite', cur); } }, icon('export'), h('span', { text: L('Unduh', 'Download') })))), [], { wide: true });
  };
  T.share = function () {
    var text = L('Primajana Q: aplikasi analisis data kualitatif untuk penelitian kesehatan, berbahasa Indonesia.', 'Primajana Q: qualitative data analysis for health research, in Indonesian and English.'), links = P.about.shareLinks(text);
    var inp = h('input', { class: 'inp', value: P.about.url, readonly: true });
    U.modal(L('Bagikan Primajana Q', 'Share Primajana Q'), h('div', null, h('div', { class: 'share-grid' }, Object.keys(links).map(function (k) { return h('a', { class: 'share-btn sh-' + k, href: links[k], target: '_blank', rel: 'noopener', onclick: function () { P.about.hit('share', k); } }, h('span', { class: 'sh-dot' }), h('span', { text: { whatsapp: 'WhatsApp', telegram: 'Telegram', facebook: 'Facebook', x: 'X', linkedin: 'LinkedIn', email: 'Email' }[k] })); })),
      h('div', { class: 'share-copy' }, inp, h('button', { class: 'btn', onclick: function () { U.copyText(P.about.url); P.about.hit('share', 'copy'); } }, L('Salin tautan', 'Copy link')))), []);
  };
  T.moreMenu = function (anchor) {
    var p = st.project, coder = p ? C.byId(p.coders, p.currentCoder) : null;
    var hid = function (id) { var e = U.$(id); return !e || e.hidden || e.classList.contains('tb-hide') || e.offsetParent === null; };
    var items = [];
    if (p && hid('projName')) items.push({ label: L('Proyek: ', 'Project: ') + p.name, hint: L('Ketuk untuk mengganti nama', 'Tap to rename'), onclick: A.renameProject });
    if (p && hid('saveChip')) items.push({ label: st.saveState === 'busy' ? L('Menyimpan…', 'Saving…') : st.saveState === 'err' ? L('Gagal menyimpan', 'Not saved') : (P.backend.mode() === 'google' ? L('Tersimpan di Google Drive', 'Saved to Google Drive') : L('Tersimpan di browser', 'Saved in this browser')), disabled: true, onclick: function () {} });
    if (p && coder) items.push({ label: L('Peneliti aktif: ', 'Active researcher: ') + coder.name, onclick: T.coders });
    if (items.length) items.push({ sep: true });
    items.push({ label: 'Navigator', hint: L('Pilih pendekatan dan langkah analisis', 'Choose an approach and analysis steps'), onclick: function () { P.nav.open(); } },
      { label: L('Bahasa: ', 'Language: ') + (P.lang() === 'en' ? 'English → Indonesia' : 'Indonesia → English'), onclick: function () { A.setLang(P.lang() === 'en' ? 'id' : 'en', true); } },
      { label: L('Pengaturan', 'Settings'), onclick: T.settings }, { label: L('Tur panduan', 'Guided tour'), onclick: function () { T.startTour(true); } },
      { label: L('Kutip Primajana Q', 'Cite Primajana Q'), onclick: T.cite }, { label: L('Bagikan', 'Share'), onclick: T.share }, { label: L('Tentang', 'About'), onclick: T.about });
    if (ACC.signedIn() || P.backend.auth.signedIn()) items.push({ sep: true }, { label: L('Akun saya', 'My account'), onclick: function () { T.account(); } });
    else if (ACC.loginAvailable()) items.push({ sep: true }, { label: L('Masuk dengan Google', 'Sign in with Google'), onclick: function () { T.signIn(); } });
    U.dropdown(anchor, items, 'Menu');
  };


  // ================================================================== Navigator (methods)
  var N = P.nav = {}, navOpen = false, navState = { tab: 'method', path: [] };
  N.open = function () { navOpen = true; N.refresh(); };
  N.toggle = function () { navOpen = !navOpen; N.refresh(); };
  function progress(p, step) {
    if (!p) return null;
    var has = { import: p.sources.length > 0, codes: p.codes.length > 2, memo: p.memos.length > 0, cases: p.cases.length > 0, coders: p.coders.length > 1, map: p.maps.length > 0, framework: p.frameworks.length > 0, report: false, checklist: Object.keys(p.checklists.coreq || {}).some(function (k) { return p.checklists.coreq[k] && p.checklists.coreq[k].a; }) };
    return step.do.some(function (d) { if (/^query:/.test(d)) return p.queries.some(function (q) { return q.type === d.slice(6); }); return has[d]; });
  }
  function act(d) {
    var p = st.project;
    if (!p && d !== 'import') { U.toast(L('Buat atau buka proyek dulu.', 'Create or open a project first.'), ''); return; }
    if (/^query:/.test(d)) { A.setTab('analysis'); P.results.add(d.slice(6)); return; }
    ({ import: function () { if (!p) return A.newProject(); A.setTab('project'); A.importMenu(U.$('ribbon').querySelector('.rbtn') || U.$('ribbon')); }, codes: function () { A.setTab('coding'); var s = p.sources[0]; if (s) A.open({ type: 'source', id: s.id }); }, code: function () { T.newCode(); }, memo: T.newMemo, cases: T.classSheet, coders: T.coders, map: function () { A.setTab('analysis'); T.mapMenu(U.$('ribbon')); }, framework: T.newFramework, report: function () { A.setTab('report'); T.reportDialog('docx'); }, checklist: function () { T.checklist('coreq'); }, autocode: function () { A.setTab('coding'); } }[d] || function () {})();
  }
  function actLabel(d) { return ({ import: L('Impor', 'Import'), codes: L('Mulai coding', 'Start coding'), code: L('Kode baru', 'New code'), memo: L('Memo', 'Memo'), cases: L('Kasus & atribut', 'Cases & attributes'), coders: L('Peneliti', 'Researchers'), map: L('Peta', 'Map'), framework: L('Matriks framework', 'Framework matrix'), report: L('Laporan', 'Report'), checklist: 'COREQ/SRQR', autocode: 'Autocode' })[d] || d; }
  N.refresh = function () {
    var root = U.$('navRoot'); U.clear(root); document.body.classList.toggle('nav-open', navOpen); if (!navOpen) return;
    var p = st.project, lang = P.lang(), body = h('div', { class: 'nav-body' }), method = p ? P.guide.method(p.navigator.method) : null;
    var tabs = h('div', { class: 'seg', style: { margin: '8px 10px 0' } }, [['method', L('Pilih pendekatan', 'Choose approach')], ['steps', L('Langkah', 'Steps')], ['lib', L('Pustaka', 'Library')]].map(function (x) { return h('button', { class: navState.tab === x[0] ? 'on' : '', text: x[1], onclick: function () { navState.tab = x[0]; N.refresh(); } }); }));
    if (navState.tab === 'method') {
      var node = P.guide.decide; navState.path.forEach(function (i) { node = node.options[i].next || node; });
      if (navState.path.length) body.appendChild(h('div', { class: 'nav-trail' }, h('button', { class: 'link-small', text: L('← Ulangi', '← Start over'), onclick: function () { navState.path = []; N.refresh(); } })));
      body.appendChild(h('p', { class: 'nav-q', text: node.q[lang] }));
      body.appendChild(h('div', { class: 'nav-options' }, node.options.map(function (o, i) {
        return h('button', { class: 'nav-opt', onclick: function () {
          if (o.next) { navState.path.push(i); N.refresh(); return; }
          var m = P.guide.method(o.pick); navState.path = [];
          if (p) { p.navigator.method = o.pick; C.log(p, 'navigator.method', o.pick); A.save(); A.renderRight(); }
          navState.tab = 'steps'; navState.pick = o.pick; N.refresh(); U.toast(L('Pendekatan: ', 'Approach: ') + m.name[lang], 'ok');
        } }, h('strong', { text: o.label[lang] }));
      })));
      body.appendChild(h('h4', { text: L('Atau pilih langsung', 'Or choose directly') }));
      P.guide.methods.forEach(function (m) { body.appendChild(h('button', { class: 'nav-opt' + (method && method.id === m.id ? ' on' : ''), onclick: function () { if (p) { p.navigator.method = m.id; A.save(); A.renderRight(); } navState.pick = m.id; navState.tab = 'steps'; N.refresh(); } }, h('strong', { text: m.name[lang] }), h('span', { text: m.when[lang] }))); });
    } else if (navState.tab === 'steps') {
      var m2 = method || P.guide.method(navState.pick || 'thematic');
      body.appendChild(h('div', { class: 'nav-pick' }, h('h3', { text: m2.name[lang] }), h('p', { text: m2.when[lang] }), h('p', { class: 'muted small', text: m2.ref })));
      m2.steps.forEach(function (s, i) {
        var done = p && p.navigator.done[m2.id + ':' + i], auto = progress(p, s);
        body.appendChild(h('div', { class: 'nav-type' },
          h('div', { class: 'nav-type-head' }, h('input', { type: 'checkbox', checked: !!done, disabled: !p, title: L('Tandai selesai', 'Mark done'), onchange: function (e) { p.navigator.done[m2.id + ':' + i] = e.target.checked; A.save(); } }), h('strong', { text: (i + 1) + '. ' + s.t[lang] }), auto ? h('span', { class: 'muted', text: L('ada kemajuan', 'in progress') }) : null),
          h('p', { text: s.d[lang] }),
          h('div', { class: 'nav-actions' }, s.do.map(function (d) { var lab = /^query:/.test(d) ? P.queries.tr(P.queries.byId(d.slice(6)).title, lang) : actLabel(d); return h('button', { class: 'btn small', onclick: function () { act(d); } }, lab); }))));
      });
    } else {
      P.queries.cats.forEach(function (c) { body.appendChild(h('h4', { text: P.queries.tr(c.title, lang) })); P.queries.defs.filter(function (d) { return d.cat === c.id; }).forEach(function (d) { body.appendChild(h('button', { class: 'nav-opt', onclick: function () { T.libraryItem(d.id); } }, h('strong', { text: P.queries.tr(d.title, lang) }), h('span', { text: P.queries.tr(d.help, lang) }))); }); });
    }
    root.appendChild(h('div', { class: 'nav-panel' },
      h('div', { class: 'nav-head' }, icon('compass'), h('div', { class: 'nav-title' }, h('strong', { text: 'Navigator' }), h('span', { text: method ? method.name[lang] : L('Panduan metode kualitatif', 'Qualitative methods guide') })),
        h('button', { class: 'icon-btn', title: L('Tutup', 'Close'), onclick: function () { navOpen = false; N.refresh(); } }, icon('close'))), tabs, body));
  };
})(PJQ);
