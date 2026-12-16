/*
 * Primajana Q: application shell — state, projects, top bar, ribbon, project explorer, import/export, autosave, undo.
 * Viewers (documents, codes, cases, memos, maps, framework matrices) are in Viewer.js; query cards in Results.js;
 * dialogs (account, settings, navigator, autocoding, AI, checklists, classifications) in Tools.js.
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  var U = P.ui, h = U.h, icon = U.icon, L = U.L, C = P.core, $ = U.$;
  var A = P.app = {};
  var st = A.st = {
    project: null, projects: [], tab: 'home', view: { type: 'home' }, right: 'view', results: [], editing: null,
    saveState: 'ok', saveTimer: null, undo: [], openSecs: { sources: 1, codes: 1, cases: 1, memos: 0, sets: 0, maps: 0, frameworks: 0 },
    openCodes: {}, filter: '', highlight: 'all', coderFilter: '*', stripes: true, recentCodes: [], blobs: {}
  };
  A.p = function () { return st.project; };

  // ------------------------------------------------------------------ save & undo
  A.save = function (now) {
    if (!st.project) return;
    st.project.updatedAt = Date.now();
    clearTimeout(st.saveTimer);
    setSave('busy');
    var p = st.project;
    st.saveTimer = setTimeout(function () {
      P.backend.saveProject(p).then(function () { setSave('ok'); }, function (e) { setSave('err'); U.toast(L('Gagal menyimpan: ', 'Could not save: ') + U.errMsg(e), 'error'); });
    }, now ? 0 : 900);
  };
  function setSave(s) {
    st.saveState = s; var el = $('saveChip'); if (!el) return;
    el.className = 'save-chip ' + (s === 'ok' ? '' : s === 'busy' ? 'saving' : 'failed');
    el.querySelector('span').textContent = s === 'busy' ? L('Menyimpan…', 'Saving…') : s === 'err' ? L('Gagal simpan', 'Not saved') : (P.backend.mode() === 'google' ? L('Tersimpan di Drive', 'Saved to Drive') : L('Tersimpan di browser', 'Saved in browser'));
  }
  var UNDO_KEYS = ['codes', 'codings', 'cases', 'classifications', 'annotations', 'links', 'relations', 'sets', 'memos', 'frameworks', 'maps'];
  A.snapshot = function (label) {
    var p = st.project; if (!p) return;
    var snap = { label: label }; UNDO_KEYS.forEach(function (k) { snap[k] = JSON.stringify(p[k]); });
    st.undo.push(snap); if (st.undo.length > 40) st.undo.shift();
    A.renderRibbon();
  };
  A.undo = function () {
    var p = st.project, s = st.undo.pop(); if (!p || !s) return;
    UNDO_KEYS.forEach(function (k) { p[k] = JSON.parse(s[k]); });
    C.log(p, 'undo', s.label); A.changed(); U.toast(L('Dibatalkan: ', 'Undone: ') + s.label, 'ok');
  };
  // run a change: undo point, change, save, refresh
  A.mutate = function (label, fn, opts) {
    if (!st.project) return;
    A.snapshot(label);
    var r = fn(st.project);
    A.changed(opts);
    return r;
  };
  A.changed = function (opts) {
    opts = opts || {};
    A.save();
    A.renderExplorer();
    if (!opts.keepView) A.renderRight();
    A.renderRibbon();
    if (P.nav && P.nav.refresh) P.nav.refresh();
  };

  // ------------------------------------------------------------------ projects
  A.refreshList = function () { return P.backend.listProjects().then(function (l) { st.projects = l || []; }).catch(function () { st.projects = []; }); };
  A.setProject = function (p, view) {
    st.project = C.upgrade(p); st.undo = []; st.blobs = {}; st.editing = null;
    st.results = (p.queries || []);
    st.view = view || { type: 'summary' }; st.right = 'view';
    if (st.tab === 'home') st.tab = 'project';
    try { localStorage.setItem('pjq.last', p.id); } catch (e) { /* ignore */ }
    A.renderAll();
    if (U.isMobile()) U.setPane('left');
  };
  A.openProject = function (id) {
    U.busy(L('Membuka proyek…', 'Opening project…'));
    return P.backend.loadProject(id).then(function (p) { U.busy(false); A.setProject(p); }).catch(function (e) { U.busy(false); U.toast(U.errMsg(e), 'error'); });
  };
  A.ownProjects = function () { return st.projects.filter(function (m) { return !m.sample; }).length; };
  A.newProject = function () {
    if (!A.loginOk()) return A.requireLogin(L('Masuk untuk membuat proyek sendiri.', 'Sign in to create your own project.')).then(function (ok) { if (ok) A.newProject(); });
    var lim = P.account.check(C.newProject('x'), {}, A.ownProjects() + 1);
    if (lim) return A.limitModal(lim);
    return U.prompt(L('Proyek baru', 'New project'), L('Nama proyek', 'Project name'), L('Proyek penelitian', 'Research project')).then(function (name) {
      if (!name) return;
      var p = C.newProject(name, { coder: (P.account.session() && P.account.session().name) || L('Peneliti 1', 'Researcher 1') });
      C.log(p, 'project.new', name);
      st.projects.unshift({ id: p.id, name: p.name, updatedAt: p.updatedAt });
      A.setProject(p, { type: 'summary' }); A.save(true);
      P.account.log('project', name);
    });
  };
  A.openSample = function (key) {
    if (key === 'audio') return A.openAudioSample();
    var ex = st.projects.filter(function (m) { return m.sample && m.sampleKey === key; })[0];
    if (ex) return A.openProject(ex.id);
    var p = P.samples.build(key); p.sampleKey = key;
    st.projects.unshift({ id: p.id, name: p.name, sample: true, sampleKey: key });
    A.setProject(p, { type: 'summary' }); A.save(true);
    P.account.log('sample', key);
    U.toast(L('Proyek contoh dibuka.', 'Sample project opened.'), 'ok');
  };
  A.openAudioSample = function () {
    U.busy(L('Memuat contoh audio…', 'Loading audio sample…'));
    Promise.all([fetch('contoh-data/contoh_wawancara_audio.mp3').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }), fetch('contoh-data/contoh_wawancara_audio.vtt').then(function (r) { return r.text(); })])
      .then(function (r) {
        var p = C.newProject(L('Contoh: Wawancara audio', 'Sample: Audio interview'), { sample: true }); p.sampleKey = 'audio';
        p.description = L('Wawancara singkat berbahasa Inggris dengan suara sintetis, untuk mencoba pemutar media, transkrip bertanda waktu, dan coding pada garis waktu.', 'A short English interview with a synthetic voice, to try the media player, time-stamped transcript and timeline coding.');
        var tr = C.transcriptToText(P.importer.parseVttSrt(r[1])), last = tr.segments[tr.segments.length - 1];
        var s = C.addSource(p, { name: 'Interview audio', kind: 'media', text: tr.text, segments: tr.segments, mime: 'audio/mpeg', blob: 'b_audio', duration: last ? last.t1 : 0, meta: { sample: 1 } });
        var c = C.addCode(p, 'Access to care'); C.addCode(p, 'Medication beliefs'); C.addCode(p, 'Family support');
        C.code(p, { code: c.id, src: s.id, t0: tr.segments[1] ? tr.segments[1].t0 : 0, t1: tr.segments[1] ? tr.segments[1].t1 : 5 });
        return P.backend.putBlob(p.id, 'b_audio', new Uint8Array(r[0]), 'audio/mpeg').then(function () { return p; });
      }).then(function (p) {
        U.busy(false); st.projects.unshift({ id: p.id, name: p.name, sample: true, sampleKey: 'audio' });
        A.setProject(p, { type: 'source', id: p.sources[0].id }); A.save(true);
      }).catch(function (e) { U.busy(false); U.toast(L('Contoh audio tidak dapat dimuat: ', 'The audio sample could not be loaded: ') + U.errMsg(e), 'error'); });
  };
  A.closeProject = function () {
    A.save(true); st.project = null; st.view = { type: 'home' }; st.tab = 'home';
    try { localStorage.removeItem('pjq.last'); } catch (e) { /* ignore */ }
    A.refreshList().then(A.renderAll);
  };
  A.renameProject = function () {
    var p = st.project; if (!p) return;
    U.prompt(L('Ganti nama proyek', 'Rename project'), L('Nama', 'Name'), p.name).then(function (v) { if (!v) return; p.name = v; C.log(p, 'project.rename', v); A.save(); A.renderTop(); });
  };
  A.deleteProject = function (id) {
    var m = st.projects.filter(function (x) { return x.id === id; })[0] || (st.project && st.project.id === id ? st.project : null); if (!m) return;
    U.confirm(L('Hapus proyek', 'Delete project'), L('Hapus "' + m.name + '" beserta semua dokumen dan coding-nya? Tindakan ini tidak dapat dibatalkan.', 'Delete "' + m.name + '" with all its documents and coding? This cannot be undone.'), L('Hapus', 'Delete'), true).then(function (ok) {
      if (!ok) return;
      U.busy(L('Menghapus…', 'Deleting…'));
      P.backend.deleteProject(id).then(function () { U.busy(false); if (st.project && st.project.id === id) { st.project = null; st.view = { type: 'home' }; st.tab = 'home'; } return A.refreshList(); }).then(A.renderAll)
        .catch(function (e) { U.busy(false); U.toast(U.errMsg(e), 'error'); });
    });
  };

  // ------------------------------------------------------------------ blobs (documents, pictures, media)
  A.getBlob = function (key) {
    if (!st.project || !key) return Promise.resolve(null);
    if (st.blobs[key]) return Promise.resolve(st.blobs[key]);
    return P.backend.getBlob(st.project.id, key).then(function (b) { if (b) st.blobs[key] = b; return b; });
  };
  A.blobUrl = function (src) {
    return A.getBlob(src.blob).then(function (b) { if (!b) return null; return URL.createObjectURL(new Blob([b], { type: src.mime || 'application/octet-stream' })); });
  };

  // ------------------------------------------------------------------ login & limits
  A.loginOk = function () { return !P.account.enabled() || P.account.signedIn(); };
  A.limitModal = function (lim) {
    var F = P.account.FREE, msg = {
      projects: L('Paket Gratis memuat ' + F.projects + ' proyek milik sendiri (proyek contoh tidak dihitung).', 'The Free plan includes ' + F.projects + ' project of your own (sample projects do not count).'),
      sources: L('Paket Gratis memuat sampai ' + F.sources + ' dokumen per proyek.', 'The Free plan allows up to ' + F.sources + ' sources per project.'),
      words: L('Paket Gratis memuat sampai ' + U.fmtNum(F.words) + ' kata per proyek.', 'The Free plan allows up to ' + U.fmtNum(F.words) + ' words per project.'),
      media: L('Paket Gratis memuat audio/video sampai ' + Math.round(F.media / 60) + ' menit per proyek.', 'The Free plan allows up to ' + Math.round(F.media / 60) + ' minutes of audio/video per project.')
    }[lim.key];
    U.modal(L('Batas paket Gratis', 'Free plan limit'), h('div', null, h('p', { text: msg }), h('p', { text: L('Upgrade ke Premium untuk proyek, dokumen, kata, dan media tanpa batas. Proyek contoh selalu bisa dipakai tanpa batas.', 'Upgrade to Premium for unlimited projects, sources, words and media. Sample projects are always unlimited.') })),
      [{ label: L('Nanti', 'Later'), onclick: U.closeModal }, { label: L('Lihat paket Premium', 'See Premium plans'), primary: true, onclick: function () { U.closeModal(); P.account.log('upgrade_click', lim.key); A.openPlans(); } }]);
    return Promise.resolve(false);
  };
  // check limits for data about to be added; returns true when allowed
  A.allow = function (add) {
    var p = st.project; if (!p) return false;
    if (p.sample && (add.sources || add.words || add.media)) {
      // adding the user's own data turns the sample into an own project
      if (A.ownProjects() >= P.account.FREE.projects && P.account.enabled() && !P.account.isPremium()) { A.limitModal({ key: 'projects' }); return false; }
    }
    var lim = P.account.check(p, add); if (lim) { A.limitModal(lim); return false; }
    return true;
  };

  // ------------------------------------------------------------------ import
  A.importFiles = function (files) {
    if (!files || !files.length) return;
    if (!st.project) {
      var proj = files.filter(function (f) { return P.importer.kindOf(f.name) === 'project'; });
      if (proj.length) return A.importProjectFile(proj[0], false);
      return U.toast(L('Buat atau buka proyek dulu, lalu impor berkas.', 'Create or open a project first, then import files.'), 'error');
    }
    if (!A.loginOk()) return A.requireLogin(L('Masuk untuk mengimpor data Anda sendiri.', 'Sign in to import your own data.')).then(function (ok) { if (ok) A.importFiles(files); });
    var chain = Promise.resolve(), added = [];
    files.forEach(function (f, i) {
      chain = chain.then(function () {
        U.busy(L('Membaca ', 'Reading ') + f.name + (files.length > 1 ? ' (' + (i + 1) + '/' + files.length + ')' : ''));
        return P.importer.readAny(f).then(function (r) { U.busy(false); return addImported(r, f); }).then(function (s) { if (s) added = added.concat(s); })
          .catch(function (e) { U.busy(false); U.toast(f.name + ': ' + U.errMsg(e), 'error'); });
      });
    });
    return chain.then(function () {
      if (added.length) {
        A.changed(); A.open({ type: 'source', id: added[0].id });
        U.toast(L(added.length + ' sumber diimpor.', added.length + ' source(s) imported.'), 'ok');
        P.account.log('upload', added.map(function (s) { return s.kind; }).join(','));
      }
    });
  };
  function mediaInfo(bytes, mime) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(new Blob([bytes], { type: mime })), el = document.createElement(/^video/.test(mime) ? 'video' : 'audio');
      el.preload = 'metadata'; el.onloadedmetadata = function () { var d = el.duration; URL.revokeObjectURL(url); resolve({ duration: isFinite(d) ? d : 0, width: el.videoWidth || 0, height: el.videoHeight || 0 }); };
      el.onerror = function () { URL.revokeObjectURL(url); resolve({ duration: 0 }); }; el.src = url;
    });
  }
  function imageInfo(bytes, mime) {
    return new Promise(function (resolve) { var url = URL.createObjectURL(new Blob([bytes], { type: mime })), im = new Image(); im.onload = function () { resolve({ width: im.naturalWidth, height: im.naturalHeight }); URL.revokeObjectURL(url); }; im.onerror = function () { resolve({ width: 0, height: 0 }); }; im.src = url; });
  }
  function storeBlob(src, data, mime) { var key = 'b_' + src.id; src.blob = key; src.mime = mime; st.blobs[key] = data; return P.backend.putBlob(st.project.id, key, data, mime); }
  function ownSource(p) { if (p.sample) { p.sample = false; p.name = p.name.replace(/^(Contoh|Sample|Latihan|Practice):\s*/, ''); } }
  function addImported(r, file) {
    var p = st.project;
    if (r.kind === 'project') return A.importProjectFile(file, true).then(function () { return null; });
    if (r.kind === 'doc' || r.kind === 'pdf') {
      var words = C.countWords(r.text);
      if (!A.allow({ sources: 1, words: words })) return null;
      A.snapshot(L('impor ', 'import ') + r.name); ownSource(p);
      var s = C.addSource(p, { name: r.name, kind: r.kind === 'pdf' ? 'pdf' : 'text', text: r.text, paras: r.paras, pages: r.pages });
      if (r.kind === 'pdf') return storeBlob(s, r.data, r.mime).then(function () { if (!r.text.trim()) U.toast(L('PDF ini tidak memuat teks (hasil pindai). Coding wilayah halaman tetap bisa dipakai.', 'This PDF has no text (scanned). Page-region coding still works.'), ''); return [s]; });
      return [s];
    }
    if (r.kind === 'image') {
      if (!A.allow({ sources: 1 })) return null;
      return imageInfo(r.data, r.mime).then(function (info) { A.snapshot(L('impor ', 'import ') + r.name); ownSource(p); var s = C.addSource(p, { name: r.name, kind: 'image', text: '', width: info.width, height: info.height }); return storeBlob(s, r.data, r.mime).then(function () { return [s]; }); });
    }
    if (r.kind === 'media') {
      return mediaInfo(r.data, r.mime).then(function (info) {
        if (!A.allow({ sources: 1, media: info.duration })) return null;
        A.snapshot(L('impor ', 'import ') + r.name); ownSource(p);
        var s = C.addSource(p, { name: r.name, kind: 'media', text: '', duration: info.duration, segments: [] });
        return storeBlob(s, r.data, r.mime).then(function () { return [s]; });
      });
    }
    if (r.kind === 'transcript') return P.tools.attachTranscript(r).then(function (s) { return s ? [s] : null; });
    if (r.kind === 'survey') return P.tools.surveyWizard(r).then(function (list) { return list && list.length ? list : null; });
    if (r.kind === 'ref') {
      if (!r.records.length) { U.toast(L('Tidak ada referensi yang terbaca.', 'No references found.'), 'error'); return null; }
      var w = r.records.reduce(function (a, x) { return a + C.countWords(x.title + ' ' + x.abstract); }, 0);
      if (!A.allow({ sources: r.records.length, words: w })) return null;
      A.snapshot(L('impor referensi', 'import references')); ownSource(p);
      return P.importer.buildReferences(p, r.records, { className: L('Referensi', 'Reference') });
    }
    return null;
  }
  // .qdpx or .pjq/.json: open as a new project, or merge into the current one
  A.importProjectFile = function (file, intoCurrent) {
    U.busy(L('Membaca proyek…', 'Reading project…'));
    return P.importer.readBytes(file).then(function (u8) {
      var e = P.importer.ext(file.name);
      if (e === 'qdpx') return P.qdpx.importProject(u8);
      if (e === 'pjq') return P.zip.read(u8).then(function (files) {
        var proj = JSON.parse(P.zip.text(files['project.json'])), blobs = {};
        Object.keys(files).forEach(function (n) { var m = n.match(/^blobs\/(.+)$/); if (m) { var src = proj.sources.filter(function (s) { return s.blob === m[1]; })[0]; blobs[m[1]] = { data: files[n], mime: src ? src.mime : '' }; } });
        return { project: proj, blobs: blobs, warnings: [] };
      });
      return { project: JSON.parse(P.importer.decode(u8)), blobs: {}, warnings: [] };
    }).then(function (r) {
      U.busy(false);
      var p = C.upgrade(r.project);
      if (intoCurrent && st.project) {
        return U.confirm(L('Gabungkan proyek', 'Merge project'), L('Gabungkan "' + p.name + '" ke proyek ini? Sumber yang sama (nama dan panjang teks sama) disatukan; coding setiap peneliti dipertahankan sehingga kesepakatan antar-coder dapat dihitung.', 'Merge "' + p.name + '" into this project? Identical sources (same name and text length) are matched; each researcher\'s coding is kept so inter-coder agreement can be computed.'), L('Gabungkan', 'Merge')).then(function (ok) {
          if (!ok) return;
          A.snapshot(L('gabung proyek', 'merge project'));
          var before = st.project.sources.map(function (s) { return s.id; });
          var stats = C.mergeProject(st.project, p);
          var jobs = st.project.sources.filter(function (s) { return before.indexOf(s.id) < 0 && s.blob && r.blobs[s.blob]; }).map(function (s) { var b = r.blobs[s.blob]; return P.backend.putBlob(st.project.id, s.blob, b.data, b.mime); });
          return Promise.all(jobs).then(function () { A.changed(); U.toast(L('Digabung: ', 'Merged: ') + stats.sources + L(' sumber, ', ' sources, ') + stats.codes + L(' kode, ', ' codes, ') + stats.codings + ' coding.', 'ok'); P.account.log('project', 'merge'); });
        });
      }
      if (!A.loginOk()) return A.requireLogin(L('Masuk untuk membuka proyek Anda sendiri.', 'Sign in to open your own project.')).then(function (ok) { if (ok) return A.importProjectFile(file, false); });
      var lim = P.account.check(p, {}, A.ownProjects() + 1); if (lim) return A.limitModal(lim);
      var oldId = p.id; p.id = C.uid('p'); p.sample = false;
      var jobs = Object.keys(r.blobs).map(function (k) { return P.backend.putBlob(p.id, k, r.blobs[k].data, r.blobs[k].mime); });
      return Promise.all(jobs).then(function () { return P.backend.saveProject(p); }).then(A.refreshList).then(function () {
        A.setProject(p); U.toast(L('Proyek "' + p.name + '" dibuka', 'Project "' + p.name + '" opened') + (r.origin ? ' (' + r.origin + ')' : '') + '.', 'ok');
        if (r.warnings && r.warnings.length) U.toast(L('Catatan impor: ', 'Import notes: ') + r.warnings.slice(0, 4).join('; '), '');
        P.account.log('project', 'import ' + P.importer.ext(file.name) + ' ' + oldId.slice(0, 4));
      });
    }).catch(function (e) { U.busy(false); U.toast(U.errMsg(e), 'error'); });
  };
  A.importCodebook = function () {
    U.pickFiles('.csv,.txt,.xlsx,.qdc').then(function (fs) {
      if (!fs[0]) return;
      P.importer.readAny(fs[0]).then(function (r) {
        var t = r.table || (r.text ? P.importer.parseCSV(r.text) : null); if (!t) throw new Error('UNSUPPORTED');
        var ci = t.cols.map(function (c) { return c.toLowerCase(); }), iName = Math.max(0, ci.findIndex(function (c) { return /^(kode|code|nama|name)$/.test(c); })),
          iPar = ci.findIndex(function (c) { return /induk|parent/.test(c); }), iDesc = ci.findIndex(function (c) { return /desk|desc|definisi|definition/.test(c); });
        var n = 0;
        A.mutate(L('impor codebook', 'import codebook'), function (p) {
          t.rows.forEach(function (row) {
            var name = String(row[iName] || '').trim(); if (!name) return;
            var parentPath = iPar >= 0 ? String(row[iPar] || '').trim() : '', parent = '';
            if (parentPath) parentPath.split(/\s*[\\>/]\s*/).forEach(function (part) { parent = C.ensureCode(p, part, parent).id; });
            var c = C.ensureCode(p, name, parent); if (iDesc >= 0 && row[iDesc]) c.desc = String(row[iDesc]); n++;
          });
        });
        U.toast(L(n + ' kode diimpor.', n + ' codes imported.'), 'ok');
      }).catch(function (e) { U.toast(U.errMsg(e), 'error'); });
    });
  };

  // ------------------------------------------------------------------ export
  A.exportPjq = function () {
    var p = st.project; if (!p) return;
    U.busy(L('Menyusun salinan proyek…', 'Packing project copy…'));
    var files = [{ name: 'project.json', data: JSON.stringify(p) }];
    var jobs = p.sources.filter(function (s) { return s.blob; }).map(function (s) { return A.getBlob(s.blob).then(function (b) { if (b) files.push({ name: 'blobs/' + s.blob, data: b }); }); });
    Promise.all(jobs).then(function () { return P.zip.writeDeflated(files); }).then(function (u8) { U.busy(false); U.download(U.safeName(p.name) + '.pjq', 'application/zip', u8); P.account.log('export', 'pjq'); })
      .catch(function (e) { U.busy(false); U.toast(U.errMsg(e), 'error'); });
  };
  A.exportQdpx = function () {
    var p = st.project; if (!p) return;
    U.busy(L('Menyusun berkas REFI-QDA…', 'Building REFI-QDA file…'));
    P.qdpx.exportProject(p, A.getBlob, { origin: 'Primajana Q ' + P.about.version }).then(function (u8) { U.busy(false); U.download(U.safeName(p.name) + '.qdpx', 'application/zip', u8); P.account.log('export', 'qdpx'); U.toast(L('Berkas .qdpx dapat dibuka di NVivo, ATLAS.ti, dan MAXQDA.', 'The .qdpx file opens in NVivo, ATLAS.ti and MAXQDA.'), 'ok'); })
      .catch(function (e) { U.busy(false); U.toast(U.errMsg(e), 'error'); });
  };
  function csv(rows) { return '﻿' + rows.map(function (r) { return r.map(function (v) { v = v === undefined || v === null ? '' : String(v); return /[",;\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n'); }
  A.exportCodebookCsv = function () {
    var p = st.project; if (!p) return;
    var rows = [[L('Kode', 'Code'), L('Kode induk', 'Parent code'), L('Deskripsi', 'Description'), L('Sumber', 'Sources'), L('Referensi', 'References')]];
    p.codes.forEach(function (c) { var s = C.codeStats(p, c.id); rows.push([c.name, c.parent ? C.codePath(p, c.parent) : '', c.desc || '', s.sources, s.refs]); });
    U.download(U.safeName(p.name) + '_codebook.csv', 'text/csv', csv(rows)); P.account.log('export', 'codebook');
  };
  A.exportSegmentsCsv = function () {
    var p = st.project; if (!p) return;
    var segs = C.codedSegments(p), rows = [[L('Kode', 'Code'), L('Sumber', 'Source'), L('Kasus', 'Cases'), L('Peneliti', 'Researcher'), L('Awal', 'Start'), L('Akhir', 'End'), L('Waktu', 'Time'), L('Wilayah', 'Region'), L('Teks', 'Text')]];
    segs.forEach(function (s) { rows.push([s.code, s.source, s.cases, s.coder, s.start, s.end, s.time, s.region, s.text]); });
    U.download(U.safeName(p.name) + '_segmen_terkode.csv', 'text/csv', csv(rows)); P.account.log('export', 'segments');
  };
  A.exportR = function () {
    var p = st.project; if (!p) return;
    U.busy(L('Menyusun paket RStudio…', 'Building the RStudio package…'));
    P.rexport.build(p, P.lang(), A.getBlob).then(function (u8) { U.busy(false); U.download(U.safeName(p.name) + '_RStudio.zip', 'application/zip', u8); P.account.log('rexport', p.name); })
      .catch(function (e) { U.busy(false); U.toast(U.errMsg(e), 'error'); });
  };

  // ------------------------------------------------------------------ top bar & ribbon
  A.renderTop = function () {
    var p = st.project;
    document.querySelectorAll('.tab').forEach(function (b) { var on = b.getAttribute('data-tab') === st.tab; b.classList.toggle('active', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); b.disabled = !p && b.getAttribute('data-tab') !== 'home'; });
    var pn = $('projName'); pn.textContent = p ? p.name + (p.sample ? ' · ' + L('contoh', 'sample') : '') : ''; pn.hidden = !p;
    $('saveChip').hidden = !p; if (p) setSave(st.saveState);
    var coder = p ? C.byId(p.coders, p.currentCoder) : null, cb = $('coderBtn');
    cb.hidden = !p; if (coder) { U.clear(cb); U.append(cb, [h('span', { class: 'dot', style: { background: coder.color } }), h('span', { text: coder.name })]); }
    if (P.tools && P.tools.renderAccount) P.tools.renderAccount();
    A.fitTopbar();
  };
  // Keep everything in the top bar reachable on every screen: items that do not fit move into the ⋮ menu,
  // in this order (least important first). The tabs scroll sideways when even that is not enough.
  var FIT_STEPS = ['#citeBtn', '#shareBtn', '#aboutBtn', '#helpBtn', '.acct-email', '#saveChip span', '#navBtn span', '#coderBtn span:last-child', '#projName', '.brand-name',
    '#saveChip', '#coderBtn', '#navBtn', '#settingsBtn', '#langSelect', '.acct-btn .plan-badge', '.acct-btn.signin span'];
  var MENU_ITEMS = { citeBtn: 1, shareBtn: 1, aboutBtn: 1, helpBtn: 1, navBtn: 1, settingsBtn: 1, langSelect: 1, coderBtn: 1, projName: 1 };
  A.fitTopbar = function () {
    var tb = document.querySelector('.topbar'); if (!tb) return;
    tb.querySelectorAll('.tb-hide').forEach(function (e) { e.classList.remove('tb-hide'); });
    tb.classList.remove('has-more'); tb.classList.add('fit-measure');
    function over() { return tb.scrollWidth > tb.clientWidth + 1; }
    if (over()) {
      tb.classList.add('has-more');
      for (var i = 0; i < FIT_STEPS.length && over(); i++) tb.querySelectorAll(FIT_STEPS[i]).forEach(function (e) { e.classList.add('tb-hide'); });
    }
    var hidden = Object.keys(MENU_ITEMS).some(function (id) { var e = $(id); return e && !e.hidden && (e.classList.contains('tb-hide') || e.offsetParent === null); });
    tb.classList.toggle('has-more', hidden || tb.classList.contains('has-more'));
    tb.classList.remove('fit-measure');
    var tabs = tb.querySelector('.tabs'); if (tabs && tabs._scUpdate) tabs._scUpdate();
  };
  var fitRaf = 0;
  window.addEventListener('resize', function () { if (!fitRaf) fitRaf = requestAnimationFrame(function () { fitRaf = 0; A.fitTopbar(); }); });
  function rbtn(ic, label, onclick, opts) {
    opts = opts || {};
    return h('button', { type: 'button', class: 'rbtn', disabled: opts.disabled, title: opts.tip || null, 'data-tour': opts.tour || null, onclick: onclick },
      h('span', { class: 'ico', html: U.ICON[ic] || '' }), h('span', { class: 'rlabel', text: label + (opts.caret ? ' ▾' : '') }));
  }
  function sep() { return h('div', { class: 'rsep' }); }
  A.renderRibbon = function () {
    var rb = $('ribbon'), p = st.project; U.clear(rb);
    if (st.tab === 'home' || !p) {
      U.append(rb, [rbtn('plus', L('Proyek baru', 'New project'), A.newProject, { tip: L('Buat proyek analisis kualitatif baru', 'Create a new qualitative project'), tour: 'new' }),
        rbtn('open', L('Buka', 'Open'), function (e) { A.projectMenu(e.currentTarget); }, { caret: true, tip: L('Buka proyek yang tersimpan', 'Open a saved project') }),
        rbtn('flask', L('Contoh', 'Samples'), function (e) { A.sampleMenu(e.currentTarget); }, { caret: true, tip: L('Buka proyek contoh (data sintetis)', 'Open a sample project (synthetic data)'), tour: 'samples' }),
        rbtn('import', L('Impor proyek', 'Import project'), function () { U.pickFiles('.qdpx,.pjq,.json').then(function (f) { if (f[0]) A.importProjectFile(f[0], false); }); }, { tip: L('Buka berkas .qdpx (NVivo, ATLAS.ti, MAXQDA) atau salinan .pjq', 'Open a .qdpx (NVivo, ATLAS.ti, MAXQDA) or .pjq copy') }),
        sep(), rbtn('compass', 'Navigator', function () { P.nav.open(); }, { tip: L('Panduan memilih pendekatan dan langkah analisis', 'Guide to choosing an approach and analysis steps') }),
        rbtn('book', L('Pustaka', 'Library'), function () { P.tools.library(); }, { tip: L('Penjelasan setiap kueri dan visualisasi', 'What each query and visualisation does') })]);
      return;
    }
    var noSrc = !p.sources.length, noCode = !p.codes.length, pending = p.codings.filter(function (c) { return c.ai; }).length;
    if (st.tab === 'project') U.append(rb, [
      rbtn('import', L('Impor data', 'Import data'), function (e) { A.importMenu(e.currentTarget); }, { caret: true, tour: 'import', tip: L('Dokumen, PDF, gambar, audio/video, transkrip, survei, referensi', 'Documents, PDFs, pictures, audio/video, transcripts, surveys, references') }),
      rbtn('code', L('Kode baru', 'New code'), function () { P.tools.newCode(); }, { tip: L('Buat kode (bisa juga langsung saat memilih teks)', 'Create a code (or directly while selecting text)') }),
      rbtn('case', L('Kasus & atribut', 'Cases & attributes'), function () { P.tools.classSheet(); }, { tip: L('Kasus (partisipan, lokasi) dan atributnya (umur, jenis kelamin…)', 'Cases (participants, sites) and their attributes (age, sex…)') }),
      rbtn('memo', 'Memo', function () { P.tools.newMemo(); }, { tip: L('Tulis memo analitis', 'Write an analytic memo') }),
      rbtn('set', 'Set', function () { P.tools.newSet(); }, { tip: L('Kelompokkan sumber atau kode', 'Group sources or codes') }),
      rbtn('users', L('Peneliti', 'Researchers'), function () { P.tools.coders(); }, { tip: L('Peneliti (coder) dan peneliti aktif', 'Researchers (coders) and the active researcher') }),
      sep(),
      rbtn('open', L('Proyek', 'Project'), function (e) { A.projectMenu(e.currentTarget); }, { caret: true, tip: L('Buka, gabungkan, salin, ganti nama, hapus', 'Open, merge, copy, rename, delete') }),
      rbtn('undo', L('Urungkan', 'Undo'), A.undo, { disabled: !st.undo.length, tip: L('Batalkan perubahan terakhir (Ctrl+Z)', 'Undo the last change (Ctrl+Z)') + (st.undo.length ? ': ' + st.undo[st.undo.length - 1].label : '') })]);
    if (st.tab === 'coding') U.append(rb, [
      rbtn('wand', L('Autocode', 'Autocode'), function (e) { P.tools.autocodeMenu(e.currentTarget); }, { caret: true, disabled: noSrc, tip: L('Coding otomatis menurut pembicara, judul, tema, sentimen, atau pola coding Anda', 'Automatic coding by speaker, heading, theme, sentiment or your coding patterns') }),
      rbtn('ai', L('Asisten AI', 'AI assistant'), function (e) { P.tools.aiMenu(e.currentTarget); }, { caret: true, disabled: noSrc, tip: L('Ringkas, saran kode, autocode dengan codebook, tanya data (kunci API milik Anda)', 'Summarise, suggest codes, autocode with codebook, ask the data (your own API key)') }),
      rbtn('review', L('Tinjau saran', 'Review suggestions') + (pending ? ' (' + pending + ')' : ''), function () { P.tools.review(); }, { disabled: !pending, tip: L('Terima atau tolak coding otomatis/AI', 'Accept or reject automatic/AI coding') }),
      sep(),
      rbtn('import', L('Impor codebook', 'Import codebook'), A.importCodebook, { tip: L('CSV dengan kolom Kode, Kode induk, Deskripsi (analisis isi terarah)', 'CSV with Code, Parent code, Description columns (directed content analysis)') }),
      rbtn('users', L('Peneliti', 'Researchers'), function () { P.tools.coders(); }),
      rbtn('merge', L('Gabung proyek tim', 'Merge team project'), function () { U.pickFiles('.pjq,.qdpx,.json').then(function (f) { if (f[0]) A.importProjectFile(f[0], true); }); }, { tip: L('Satukan coding rekan dari berkas .pjq/.qdpx', 'Combine a colleague\'s coding from a .pjq/.qdpx file') }),
      rbtn('undo', L('Urungkan', 'Undo'), A.undo, { disabled: !st.undo.length })]);
    if (st.tab === 'analysis') {
      var qm = function (cat) { return function (e) { P.results.menu(e.currentTarget, cat); }; };
      U.append(rb, [
        rbtn('search', L('Eksplorasi', 'Explore'), qm('explore'), { caret: true, disabled: noSrc, tour: 'explore' }),
        rbtn('grid', L('Kueri coding', 'Coding queries'), qm('coding'), { caret: true, disabled: noCode }),
        rbtn('list', L('Ringkasan', 'Summaries'), qm('summary'), { caret: true }),
        rbtn('users', L('Reliabilitas', 'Reliability'), qm('reliab'), { caret: true, disabled: noCode }),
        rbtn('chart', L('Visualisasi', 'Visualise'), qm('viz'), { caret: true }),
        sep(),
        rbtn('map', L('Peta konsep', 'Concept map'), function (e) { P.tools.mapMenu(e.currentTarget); }, { caret: true, tip: L('Peta pikiran dan peta konsep yang dapat disunting', 'Editable mind maps and concept maps') }),
        rbtn('framework', L('Matriks framework', 'Framework matrix'), function () { P.tools.newFramework(); }, { disabled: !p.cases.length || noCode, tip: L('Matriks kasus × kode dengan ringkasan (metode framework)', 'Case × code matrix with summaries (framework method)') })]);
    }
    if (st.tab === 'report') U.append(rb, [
      rbtn('word', L('Laporan Word', 'Word report'), function () { P.tools.reportDialog('docx'); }, { tour: 'report', tip: L('Laporan lengkap: ringkasan, codebook, tema–subtema–kutipan, hasil kueri, ceklis', 'Full report: summary, codebook, themes with quotes, query results, checklists') }),
      rbtn('pdfred', 'PDF', function () { P.tools.reportDialog('pdf'); }, { tip: L('Cetak laporan sebagai PDF', 'Print the report as PDF') }),
      rbtn('html', 'HTML', function () { P.tools.reportDialog('html'); }),
      sep(),
      rbtn('check', 'COREQ / SRQR', function () { P.tools.checklist('coreq'); }, { tip: L('Ceklis pelaporan penelitian kualitatif', 'Qualitative research reporting checklists') }),
      rbtn('rlogo', L('Migrasi ke RStudio', 'Migrate to RStudio'), A.exportR, { tip: L('Data, skrip R dengan pengecekan otomatis, proyek RStudio, dan panduan', 'Data, R script with automatic checks, RStudio project and guide') }),
      rbtn('qdpx', 'REFI-QDA (.qdpx)', A.exportQdpx, { tip: L('Buka proyek ini di NVivo, ATLAS.ti, MAXQDA', 'Open this project in NVivo, ATLAS.ti, MAXQDA') }),
      rbtn('export', L('Ekspor data', 'Export data'), function (e) {
        U.dropdown(e.currentTarget, [{ label: L('Salinan proyek (.pjq)', 'Project copy (.pjq)'), hint: L('Termasuk dokumen dan media', 'Includes documents and media'), onclick: A.exportPjq },
          { label: L('Codebook (CSV)', 'Codebook (CSV)'), onclick: A.exportCodebookCsv }, { label: L('Segmen terkode (CSV)', 'Coded segments (CSV)'), onclick: A.exportSegmentsCsv }]);
      }, { caret: true })]);
  };
  A.projectMenu = function (anchor) {
    var items = [{ header: L('Proyek tersimpan', 'Saved projects') }];
    if (!st.projects.length) items.push({ label: L('Belum ada proyek', 'No projects yet'), disabled: true, onclick: function () {} });
    st.projects.slice(0, 20).forEach(function (m) { items.push({ label: m.name + (m.sample ? ' (' + L('contoh', 'sample') + ')' : ''), hint: m.updatedAt ? U.fmtDate(m.updatedAt, true) : '', onclick: function () { A.openProject(m.id); } }); });
    items.push({ sep: true }, { label: L('Proyek baru…', 'New project…'), onclick: A.newProject },
      { label: L('Impor proyek (.qdpx / .pjq)…', 'Import project (.qdpx / .pjq)…'), onclick: function () { U.pickFiles('.qdpx,.pjq,.json').then(function (f) { if (f[0]) A.importProjectFile(f[0], false); }); } });
    if (st.project) items.push({ label: L('Gabung proyek tim ke proyek ini…', 'Merge a team project into this one…'), onclick: function () { U.pickFiles('.pjq,.qdpx,.json').then(function (f) { if (f[0]) A.importProjectFile(f[0], true); }); } },
      { label: L('Ganti nama proyek…', 'Rename project…'), onclick: A.renameProject }, { label: L('Simpan salinan (.pjq)', 'Save a copy (.pjq)'), onclick: A.exportPjq },
      { label: L('Tutup proyek', 'Close project'), onclick: A.closeProject }, { sep: true }, { label: L('Hapus proyek ini…', 'Delete this project…'), onclick: function () { A.deleteProject(st.project.id); } });
    U.dropdown(anchor, items, L('Proyek', 'Project'));
  };
  A.sampleMenu = function (anchor) {
    U.dropdown(anchor, P.samples.list.map(function (s) { return { label: s.title[P.lang()], hint: s.desc[P.lang()], onclick: function () { A.openSample(s.key); } }; }), L('Proyek contoh', 'Sample projects'));
  };
  A.importMenu = function (anchor) {
    var I = P.importer.EXT, acc = function (k) { return I[k].map(function (e) { return '.' + e; }).join(','); };
    var pick = function (accept) { return function () { U.pickFiles(accept, true).then(A.importFiles); }; };
    U.dropdown(anchor, [
      { label: L('Dokumen (Word, teks, RTF, HTML)', 'Documents (Word, text, RTF, HTML)'), hint: '.docx .odt .txt .md .rtf .html', onclick: pick(acc('doc')) },
      { label: 'PDF', hint: L('Teks dan wilayah halaman dapat dikode', 'Text and page regions can be coded'), onclick: pick(acc('pdf')) },
      { label: L('Gambar / foto', 'Pictures / photos'), hint: '.png .jpg .gif .webp', onclick: pick(acc('image')) },
      { label: L('Audio / video', 'Audio / video'), hint: '.mp3 .wav .m4a .mp4 .webm .mov', onclick: pick(acc('media')) },
      { label: L('Transkrip bertanda waktu', 'Time-stamped transcript'), hint: L('.vtt .srt, atau .txt dengan [00:01:23]', '.vtt .srt, or .txt with [00:01:23]'), onclick: pick(acc('transcript') + ',.txt') },
      { label: L('Survei / data tabel', 'Survey / table data'), hint: L('.csv .xlsx: jawaban terbuka menjadi sumber, kolom lain menjadi atribut', '.csv .xlsx: open answers become sources, other columns attributes'), onclick: pick(acc('survey')) },
      { label: L('Referensi pustaka', 'Literature references'), hint: L('.ris .bib .nbib (Zotero, Mendeley, EndNote, PubMed)', '.ris .bib .nbib (Zotero, Mendeley, EndNote, PubMed)'), onclick: pick(acc('ref')) },
      { sep: true }, { label: L('Tempel teks…', 'Paste text…'), onclick: P.tools.pasteText }], L('Impor data', 'Import data'));
  };

  // ------------------------------------------------------------------ explorer (left pane)
  A.renderExplorer = function () {
    var host = $('explorer'); if (!host) return;
    if (st.editing) return;   // the options panel of a query is shown instead
    var p = st.project, keepScroll = host.scrollTop; U.clear(host);
    if (!p) {
      U.append(host, h('div', { class: 'ex-sec' }, h('div', { class: 'ex-head' }, h('h4', { text: L('Proyek tersimpan', 'Saved projects') })),
        h('div', { class: 'ex-body' }, st.projects.length ? st.projects.map(function (m) {
          return h('div', { class: 'ex-item', role: 'button', tabindex: 0, onclick: function () { A.openProject(m.id); } }, icon('open'), h('span', { class: 'nm', text: m.name }), m.sample ? h('span', { class: 'kind-chip', text: L('contoh', 'sample') }) : null,
            h('button', { class: 'icon-btn more', title: L('Hapus', 'Delete'), onclick: function (e) { e.stopPropagation(); A.deleteProject(m.id); } }, icon('trash')));
        }) : h('div', { class: 'ex-empty', text: L('Belum ada proyek. Buat proyek baru atau buka contoh.', 'No projects yet. Create one or open a sample.') }))));
      return;
    }
    var f = st.filter.toLowerCase(), match = function (s) { return !f || String(s).toLowerCase().indexOf(f) >= 0; };
    var search = h('input', { class: 'inp', type: 'search', placeholder: L('Cari sumber, kode, kasus, memo…', 'Search sources, codes, cases, memos…'), value: st.filter, 'aria-label': L('Cari', 'Search') });
    search.addEventListener('input', U.debounce(function () { st.filter = search.value; A.renderExplorer(); var s = $('explorer').querySelector('input[type=search]'); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } }, 200));
    host.appendChild(h('div', { class: 'ex-search' }, search));
    host.appendChild(h('div', { class: 'ex-item' + (st.view.type === 'summary' ? ' on' : ''), role: 'button', tabindex: 0, onclick: function () { A.open({ type: 'summary' }); } }, icon('info'), h('span', { class: 'nm', text: L('Ringkasan proyek', 'Project summary') })));
    // sources by folder
    var srcItems = [], folders = {};
    p.sources.filter(function (s) { return match(s.name); }).forEach(function (s) { (folders[s.folder || ''] = folders[s.folder || ''] || []).push(s); });
    Object.keys(folders).sort().forEach(function (fd) {
      if (fd) srcItems.push(h('div', { class: 'ex-folder', text: fd }));
      folders[fd].forEach(function (s) {
        var n = p.codings.filter(function (c) { return c.src === s.id && c.kind === 'code' && !c.ai; }).length;
        srcItems.push(itemEl({ type: 'source', id: s.id }, { pdf: 'pdf', image: 'image', media: 'media', survey: 'survey', ref: 'ref' }[s.kind] || 'doc', s.name, n ? String(n) : '', function (e) { P.tools.sourceMenu(e.currentTarget, s); }, { dropSource: s }));
      });
    });
    host.appendChild(section('sources', L('Sumber', 'Sources'), p.sources.length, srcItems, function (e) { A.importMenu(e.currentTarget); }));
    // codes tree
    var codeItems = [];
    (function walk(parent, depth) {
      C.children(p.codes, parent).forEach(function (c) {
        var kids = C.children(p.codes, c.id), stx = C.codeStats(p, c.id, 'code', kids.length ? true : undefined), visible = match(c.name) || (f && C.descendants(p.codes, c.id).some(function (d) { return match(C.byId(p.codes, d).name); }));
        if (!visible) return;
        var open = !!st.openCodes[c.id] || !!f;
        codeItems.push(itemEl({ type: 'code', id: c.id }, null, c.name, stx.sources + ' · ' + stx.refs, function (e) { P.tools.codeMenu(e.currentTarget, c); },
          { depth: depth, color: c.color, twisty: kids.length ? open : null, onTwist: function () { st.openCodes[c.id] = !st.openCodes[c.id]; A.renderExplorer(); }, code: c, tip: (c.desc || '') + (c.aggregate ? ' (' + L('agregat', 'aggregate') + ')' : '') }));
        if (kids.length && open) walk(c.id, depth + 1);
      });
    })('', 0);
    host.appendChild(section('codes', L('Kode', 'Codes'), p.codes.length, codeItems, function () { P.tools.newCode(); }, L('sumber · referensi', 'sources · references')));
    host.appendChild(section('cases', L('Kasus', 'Cases'), p.cases.length, p.cases.filter(function (k) { return match(k.name); }).map(function (k) {
      return itemEl({ type: 'case', id: k.id }, 'case', k.name, '', function (e) { P.tools.caseMenu(e.currentTarget, k); }, { kase: k });
    }), function () { P.tools.classSheet(); }));
    host.appendChild(section('memos', 'Memo', p.memos.length, p.memos.filter(function (m) { return match(m.name); }).map(function (m) {
      return itemEl({ type: 'memo', id: m.id }, 'memo', m.name, m.linked ? '↗' : '', function (e) { U.dropdown(e.currentTarget, [{ label: L('Hapus memo', 'Delete memo'), onclick: function () { A.mutate(L('hapus memo', 'delete memo'), function (pp) { pp.memos = pp.memos.filter(function (x) { return x.id !== m.id; }); }); if (st.view.id === m.id) A.open({ type: 'summary' }); } }]); });
    }), function () { P.tools.newMemo(); }));
    host.appendChild(section('sets', 'Set', p.sets.length, p.sets.filter(function (s) { return match(s.name); }).map(function (s) { return itemEl({ type: 'set', id: s.id }, 'set', s.name, String(s.items.length), function (e) { P.tools.setMenu(e.currentTarget, s); }); }), function () { P.tools.newSet(); }));
    host.appendChild(section('maps', L('Peta', 'Maps'), p.maps.length, p.maps.filter(function (m) { return match(m.name); }).map(function (m) { return itemEl({ type: 'map', id: m.id }, 'map', m.name, '', function (e) { U.dropdown(e.currentTarget, [{ label: L('Ganti nama', 'Rename'), onclick: function () { U.prompt(L('Nama peta', 'Map name'), L('Nama', 'Name'), m.name).then(function (v) { if (v) A.mutate(L('ganti nama peta', 'rename map'), function () { m.name = v; }); }); } }, { label: L('Hapus', 'Delete'), onclick: function () { A.mutate(L('hapus peta', 'delete map'), function (pp) { pp.maps = pp.maps.filter(function (x) { return x !== m; }); }); if (st.view.id === m.id) A.open({ type: 'summary' }); } }]); }); }), function (e) { P.tools.mapMenu(e.currentTarget); }));
    host.appendChild(section('frameworks', L('Matriks framework', 'Framework matrices'), p.frameworks.length, p.frameworks.map(function (fw) { return itemEl({ type: 'framework', id: fw.id }, 'framework', fw.name, '', function (e) { U.dropdown(e.currentTarget, [{ label: L('Hapus', 'Delete'), onclick: function () { A.mutate(L('hapus matriks', 'delete matrix'), function (pp) { pp.frameworks = pp.frameworks.filter(function (x) { return x !== fw; }); }); } }]); }); }), function () { P.tools.newFramework(); }));
    host.scrollTop = keepScroll;
  };
  function section(key, title, n, items, onAdd, sub) {
    var sec = h('div', { class: 'ex-sec' + (st.openSecs[key] || st.filter ? '' : ' closed'), 'data-sec': key });
    sec.appendChild(h('div', { class: 'ex-head', onclick: function () { st.openSecs[key] = !st.openSecs[key]; sec.classList.toggle('closed'); } },
      h('span', { class: 'caret', html: U.ICON.down }), h('h4', null, title, h('span', { class: 'n', text: '(' + n + ')' + (sub ? ' · ' + sub : '') })),
      onAdd ? h('button', { class: 'icon-btn ex-add', title: L('Tambah', 'Add'), onclick: function (e) { e.stopPropagation(); onAdd(e); } }, icon('plus')) : null));
    sec.appendChild(h('div', { class: 'ex-body' }, items.length ? items : h('div', { class: 'ex-empty', text: L('Kosong', 'Empty') })));
    return sec;
  }
  function itemEl(ref, ic, name, count, onMore, o) {
    o = o || {};
    var on = st.view.type === ref.type && st.view.id === ref.id;
    var el = h('div', { class: 'ex-item' + (on ? ' on' : ''), role: 'button', tabindex: 0, 'data-tip': o.tip || null, style: o.depth ? { paddingLeft: (6 + o.depth * 16) + 'px' } : null,
      onclick: function () { A.open(ref); if (U.isMobile()) U.setPane('right'); }, onkeydown: function (e) { if (e.key === 'Enter') A.open(ref); } },
      o.twisty !== undefined ? (o.twisty === null ? h('span', { class: 'tw' }) : h('button', { class: 'tw' + (o.twisty ? ' open' : ''), 'aria-label': L('Buka/tutup', 'Expand/collapse'), onclick: function (e) { e.stopPropagation(); o.onTwist(); }, html: U.ICON.caret })) : null,
      o.color ? h('span', { class: 'dot', style: { background: o.color } }) : (ic ? icon(ic) : null),
      h('span', { class: 'nm', text: name }), count ? h('span', { class: 'cnt', text: count }) : null,
      onMore ? h('button', { class: 'icon-btn more', title: L('Tindakan', 'Actions'), onclick: function (e) { e.stopPropagation(); onMore(e); } }, icon('more')) : null);
    // drag & drop: codes onto codes (reparent), text selection onto codes/cases (code it)
    if (o.code) {
      el.draggable = true;
      el.addEventListener('dragstart', function (e) { e.dataTransfer.setData('application/x-pjq-code', o.code.id); e.dataTransfer.effectAllowed = 'move'; });
    }
    if (o.code || o.kase) {
      el.addEventListener('dragover', function (e) { var ty = e.dataTransfer.types; if (ty.indexOf('application/x-pjq-code') >= 0 || ty.indexOf('application/x-pjq-sel') >= 0) { e.preventDefault(); el.classList.add('drop'); } });
      el.addEventListener('dragleave', function () { el.classList.remove('drop'); });
      el.addEventListener('drop', function (e) {
        e.preventDefault(); el.classList.remove('drop');
        var cid = e.dataTransfer.getData('application/x-pjq-code'), sel = e.dataTransfer.getData('application/x-pjq-sel');
        if (sel) { var s = JSON.parse(sel); A.codeSelection(s, o.code ? o.code.id : o.kase.id, o.kase ? 'case' : 'code'); return; }
        if (cid && o.code && cid !== o.code.id) {
          var moving = C.byId(st.project.codes, cid);
          A.mutate(L('pindah kode', 'move code'), function (p) { if (!C.moveCode(p, cid, o.code.id)) U.toast(L('Kode tidak bisa dipindah ke turunannya sendiri.', 'A code cannot move under its own child.'), 'error'); st.openCodes[o.code.id] = true; });
          U.toast(L('"' + moving.name + '" dipindah ke bawah "' + o.code.name + '".', '"' + moving.name + '" moved under "' + o.code.name + '".'), 'ok');
        }
      });
    }
    return el;
  }
  // a code dropped on the "Codes" header becomes top-level
  A.codeSelection = function (sel, nodeId, kind) {
    A.mutate(L('coding', 'coding'), function (p) {
      if (sel.r) C.code(p, { kind: kind, code: nodeId, src: sel.src, r: sel.r });
      else if (sel.t0 !== undefined) C.code(p, { kind: kind, code: nodeId, src: sel.src, t0: sel.t0, t1: sel.t1 });
      else C.code(p, { kind: kind, code: nodeId, src: sel.src, s: sel.s, e: sel.e, coder: kind === 'case' ? '' : undefined });
    }, { keepView: false });
    if (kind !== 'case') { st.recentCodes = [nodeId].concat(st.recentCodes.filter(function (x) { return x !== nodeId; })).slice(0, 6); }
  };

  // ------------------------------------------------------------------ right pane
  A.open = function (view) {
    st.view = view; st.right = 'view';
    if (view.type === 'results') st.right = 'results';
    A.renderExplorer(); A.renderRight();
    var r = document.querySelector('.right'); if (r && !view.pos) r.scrollTop = 0;
  };
  A.renderRight = function () {
    var host = $('rightBody'), p = st.project; if (!host) return;
    var sw = $('rightSwitch'); U.clear(sw);
    if (p) {
      var seg = h('div', { class: 'seg' },
        h('button', { type: 'button', class: st.right === 'view' ? 'on' : '', onclick: function () { st.right = 'view'; A.renderRight(); } }, icon('doc'), h('span', { text: L('Tampilan', 'View') })),
        h('button', { type: 'button', class: st.right === 'results' ? 'on' : '', 'data-tour': 'results', onclick: function () { st.right = 'results'; A.renderRight(); } }, icon('chart'), h('span', { text: L('Hasil analisis', 'Results') }), st.results.length ? h('span', { class: 'count', text: String(st.results.length) }) : null));
      U.append(sw, [seg]);
      if (st.right === 'results') U.append(sw, P.results.tools());
    }
    var pc = $('paneCount'); if (pc) pc.textContent = st.results.length ? String(st.results.length) : '';
    U.clear(host);
    if (!p) { host.appendChild(P.views.home()); return; }
    if (st.right === 'results') { host.appendChild(P.results.list()); return; }
    host.appendChild(P.views.render(st.view));
  };
  A.renderAll = function () { U.lang = U.lang || 'id'; applyStatic(); A.renderTop(); A.renderRibbon(); A.renderExplorer(); A.renderRight(); };
  function applyStatic() {
    document.documentElement.lang = P.lang();
    document.querySelectorAll('[data-id]').forEach(function (el) { el.textContent = P.lang() === 'en' ? el.getAttribute('data-en') : el.getAttribute('data-id'); });
    document.querySelectorAll('[data-tip-id]').forEach(function (el) { var v = P.lang() === 'en' ? el.getAttribute('data-tip-en') : el.getAttribute('data-tip-id'); el.setAttribute('data-tip', v); el.setAttribute('aria-label', v); });
  }
  A.setLang = function (lang, persist) {
    U.lang = lang === 'en' ? 'en' : 'id'; $('langSelect').value = U.lang;
    try { localStorage.setItem('pjq.lang', U.lang); } catch (e) { /* ignore */ }
    if (persist) P.backend.setSetting('lang', U.lang).catch(function () {});
    A.renderAll(); if (P.nav && P.nav.refresh) P.nav.refresh();
  };
  A.setTab = function (tab) {
    st.tab = tab; A.renderTop(); A.renderRibbon();
    var b = document.querySelector('.tab.active'); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    var rb = $('ribbon'); if (rb) rb.scrollLeft = 0;
  };

  // ------------------------------------------------------------------ boot
  A.boot = function () {
    var lang = 'id'; try { lang = localStorage.getItem('pjq.lang') || (/^en/i.test(navigator.language || '') ? 'en' : 'id'); } catch (e) { /* ignore */ }
    U.lang = lang; $('langSelect').value = lang;
    $('topLogo').innerHTML = $('logoSvg').innerHTML;
    U.initTips(); U.initSplitter(); U.setPane('left'); U.autoScrollHints();
    document.querySelectorAll('.tab').forEach(function (b) { b.addEventListener('click', function () { A.setTab(b.getAttribute('data-tab')); if (b.getAttribute('data-tab') === 'home') { st.view = st.project ? st.view : { type: 'home' }; } }); });
    $('langSelect').addEventListener('change', function () { A.setLang($('langSelect').value, true); });
    $('projName').addEventListener('click', A.renameProject);
    $('coderBtn').addEventListener('click', function () { P.tools.coders(); });
    $('paneSwitch').querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { U.setPane(b.getAttribute('data-pane')); }); });
    $('settingsBtn').addEventListener('click', function () { P.tools.settings(); });
    $('helpBtn').addEventListener('click', function () { P.tools.startTour(true); });
    $('aboutBtn').addEventListener('click', function () { P.tools.about(); });
    $('citeBtn').addEventListener('click', function () { P.tools.cite(); });
    $('shareBtn').addEventListener('click', function () { P.tools.share(); });
    $('navBtn').addEventListener('click', function () { P.nav.toggle(); });
    $('moreBtn').addEventListener('click', function (e) { P.tools.moreMenu(e.currentTarget); });
    // drag & drop files
    var main = $('main');
    main.addEventListener('dragover', function (e) { if (e.dataTransfer.types.indexOf('Files') >= 0) { e.preventDefault(); main.classList.add('drop'); } });
    main.addEventListener('dragleave', function (e) { if (e.target === main) main.classList.remove('drop'); });
    main.addEventListener('drop', function (e) { if (!e.dataTransfer.files.length) return; e.preventDefault(); main.classList.remove('drop'); A.importFiles(Array.prototype.slice.call(e.dataTransfer.files)); });
    document.addEventListener('keydown', function (e) {
      var tag = (e.target.tagName || '').toLowerCase(), editing = tag === 'input' || tag === 'textarea' || e.target.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !editing) { e.preventDefault(); A.undo(); }
      if (e.key === 'Escape') { U.closeMenu(); if (P.views && P.views.hideSelBar) P.views.hideSelBar(); }
    });
    window.addEventListener('beforeunload', function (e) { if (st.saveState === 'busy') { A.save(true); e.preventDefault(); e.returnValue = ''; } });
    P.about.visit();
    P.account.onChange(function () { A.renderTop(); });
    A.renderAll();
    var last = null; try { last = localStorage.getItem('pjq.last'); } catch (e) { /* ignore */ }
    A.refreshList().then(function () {
      if (last && st.projects.some(function (m) { return m.id === last; })) return A.openProject(last);
      A.renderAll();
    }).then(function () {
      if (!U.tourSeen('main')) setTimeout(function () { P.tools.startTour(false); }, 500);
    });
    if (P.account.signedIn()) P.account.refresh().catch(function () {});
    if (P.backend.auth.available && P.backend.auth.remembered && P.backend.auth.remembered()) P.backend.auth.preload();
  };
})(PJQ);
