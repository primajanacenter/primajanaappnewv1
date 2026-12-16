/*
 * Primajana Q — storage backend for the website (GitHub Pages etc.).
 *
 *   PJQ.backend = { auth, mode(), listProjects(), loadProject(id), saveProject(p), deleteProject(id),
 *                   putBlob(pid, key, bytes, mime), getBlob(pid, key), deleteBlobs(pid), getSettings(), setSetting(k, v), copyLocalToGoogle() }
 *
 * Two stores:
 *   - LocalStore : IndexedDB in this browser (default, no sign-in).
 *   - GoogleStore: a "Primajana Q" folder in the user's own Google Drive (scope drive.file: the app sees only files it created).
 *                  Each project is one JSON file; documents, PDFs, pictures and audio/video are separate files next to it.
 */
(function (root) {
  'use strict';
  var CFG = root.PRIMAJANA_CONFIG || {};
  function checkId(id) { if (!/^[a-z0-9]{4,40}$/i.test(String(id))) throw new Error('Invalid id'); return String(id); }
  function meta(p) {
    var st = { sources: p.sources.length, codes: p.codes.length, cases: p.cases.length };
    return { id: p.id, name: p.name, updatedAt: p.updatedAt, createdAt: p.createdAt, sample: !!p.sample, sampleKey: p.sampleKey || '', sources: st.sources, codes: st.codes, cases: st.cases };
  }

  // =====================================================================
  // LocalStore — IndexedDB (falls back to memory)
  // =====================================================================
  function LocalStore() {
    var mem = { kv: {}, blobs: {} }, dbp = null;
    function open() {
      if (dbp) return dbp;
      dbp = new Promise(function (resolve) {
        try {
          if (!root.indexedDB) return resolve(null);
          var req = root.indexedDB.open('primajana-q', 1);
          req.onupgradeneeded = function () { req.result.createObjectStore('kv'); req.result.createObjectStore('blobs'); };
          req.onsuccess = function () { resolve(req.result); };
          req.onerror = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
      return dbp;
    }
    function op(store, mode, fn) {
      return open().then(function (db) {
        if (!db) return fn(null, mem[store]);
        return new Promise(function (resolve, reject) {
          var t = db.transaction(store, mode), s = t.objectStore(store), out = {};
          var r = fn(s, null, out);
          t.oncomplete = function () { resolve(out.req ? out.req.result : r); };
          t.onerror = function () { reject(t.error); };
          t.onabort = function () { reject(t.error || new Error('STORAGE_FULL')); };
        });
      });
    }
    function get(store, k) { return op(store, 'readonly', function (s, m, out) { if (!s) return m[k]; out.req = s.get(k); }); }
    function set(store, k, v) { return op(store, 'readwrite', function (s, m) { if (!s) { m[k] = v; return; } s.put(v, k); }); }
    function del(store, k) { return op(store, 'readwrite', function (s, m) { if (!s) { delete m[k]; return; } s.delete(k); }); }
    function keys(store) { return op(store, 'readonly', function (s, m, out) { if (!s) return Object.keys(m); out.req = s.getAllKeys(); }); }
    var S = {
      kind: 'local',
      listProjects: function () { return get('kv', 'index').then(function (x) { return (x || []).slice().sort(function (a, b) { return b.updatedAt - a.updatedAt; }); }); },
      loadProject: function (id) { return get('kv', 'p:' + checkId(id)).then(function (p) { if (!p) throw new Error('PROJECT_NOT_FOUND'); return typeof p === 'string' ? JSON.parse(p) : p; }); },
      saveProject: function (p) {
        checkId(p.id);
        return set('kv', 'p:' + p.id, JSON.stringify(p)).then(function () { return get('kv', 'index'); }).then(function (idx) {
          idx = (idx || []).filter(function (m) { return m.id !== p.id; }); idx.push(meta(p)); return set('kv', 'index', idx);
        }).then(function () { return { ok: true }; });
      },
      deleteProject: function (id) {
        checkId(id);
        return del('kv', 'p:' + id).then(function () { return get('kv', 'index'); }).then(function (idx) { return set('kv', 'index', (idx || []).filter(function (m) { return m.id !== id; })); })
          .then(function () { return S.deleteBlobs(id); }).then(function () { return { ok: true }; });
      },
      putBlob: function (pid, key, bytes, mime) { return set('blobs', checkId(pid) + '/' + key, { data: bytes, mime: mime || '' }); },
      getBlob: function (pid, key) { return get('blobs', checkId(pid) + '/' + key).then(function (x) { return x ? x.data : null; }); },
      deleteBlobs: function (pid) { return keys('blobs').then(function (ks) { return Promise.all((ks || []).filter(function (k) { return String(k).indexOf(pid + '/') === 0; }).map(function (k) { return del('blobs', k); })); }); },
      getSettings: function () { return get('kv', 'settings').then(function (s) { return s || {}; }); },
      setSetting: function (k, v) { return S.getSettings().then(function (s) { s[k] = v; return set('kv', 'settings', s); }); },
      usage: function () { return root.navigator && navigator.storage && navigator.storage.estimate ? navigator.storage.estimate() : Promise.resolve(null); }
    };
    return S;
  }

  // =====================================================================
  // GoogleStore — files in a "Primajana Q" folder of the user's Drive
  // =====================================================================
  var DRIVE = 'https://www.googleapis.com/drive/v3/files', UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
  function GoogleStore(getToken, fetchFn) {
    var f = fetchFn || root.fetch.bind(root), folder = null, fileIds = {}, blobIds = {}, email = '';
    function req(method, url, body, headers, raw) {
      return getToken().then(function (tok) {
        var h = Object.assign({ Authorization: 'Bearer ' + tok }, headers || {});
        if (body && !headers) h['Content-Type'] = 'application/json';
        return f(url, { method: method, headers: h, body: body && !headers ? JSON.stringify(body) : body });
      }).then(function (r) {
        if (raw && r.ok) return r;
        return r.text().then(function (txt) {
          var j = {}; try { j = txt ? JSON.parse(txt) : {}; } catch (e) { j = {}; }
          if (!r.ok) { var e = new Error((j.error && j.error.message) || ('HTTP ' + r.status)); e.status = r.status; throw e; }
          return j;
        });
      });
    }
    function list(q, fields) {
      var out = [];
      function page(token) {
        return req('GET', DRIVE + '?q=' + encodeURIComponent(q + ' and trashed=false') + '&spaces=drive&pageSize=1000&fields=' + encodeURIComponent('nextPageToken,files(' + (fields || 'id,name,appProperties,modifiedTime') + ')') + (token ? '&pageToken=' + token : ''))
          .then(function (j) { out = out.concat(j.files || []); return j.nextPageToken ? page(j.nextPageToken) : out; });
      }
      return page();
    }
    function ensureFolder() {
      if (folder) return Promise.resolve(folder);
      return list("appProperties has { key='pjq' and value='root' }").then(function (fs) {
        if (fs.length) { folder = fs[0].id; return folder; }
        return req('POST', DRIVE, { name: 'Primajana Q', mimeType: 'application/vnd.google-apps.folder', appProperties: { pjq: 'root' }, description: 'Primajana Q projects' }).then(function (j) { folder = j.id; return folder; });
      });
    }
    // multipart upload (metadata + content), create or update
    function upload(id, metaObj, content, mime) {
      var boundary = 'pjq' + Math.random().toString(36).slice(2);
      var head = '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(metaObj) + '\r\n--' + boundary + '\r\nContent-Type: ' + (mime || 'application/octet-stream') + '\r\n\r\n';
      var body = new Blob([head, content, '\r\n--' + boundary + '--'], { type: 'multipart/related; boundary=' + boundary });
      return req(id ? 'PATCH' : 'POST', UPLOAD + (id ? '/' + id : '') + '?uploadType=multipart&fields=id,modifiedTime', body, { 'Content-Type': 'multipart/related; boundary=' + boundary });
    }
    function download(id) { return req('GET', DRIVE + '/' + id + '?alt=media', null, null, true).then(function (r) { return r.arrayBuffer(); }).then(function (b) { return new Uint8Array(b); }); }
    function projectFiles() { return ensureFolder().then(function () { return list("appProperties has { key='pjq' and value='project' }"); }); }
    var S = {
      kind: 'google',
      setEmail: function (e) { email = e; },
      email: function () { return email; },
      folderUrl: function () { return folder ? 'https://drive.google.com/drive/folders/' + folder : ''; },
      listProjects: function () {
        return projectFiles().then(function (fs) {
          // appProperties hold at most 124 bytes each, so project details are spread over short keys
          return fs.map(function (x) { var a = x.appProperties || {}; fileIds[a.pid] = x.id; var n = String(a.n || '0/0/0').split('/');
            return { id: a.pid, name: x.name.replace(/\.pjq\.json$/, ''), updatedAt: Number(a.u) || Date.parse(x.modifiedTime), sample: a.s === '1', sampleKey: a.k || '', sources: +n[0] || 0, codes: +n[1] || 0, cases: +n[2] || 0 }; })
            .sort(function (a, b) { return b.updatedAt - a.updatedAt; });
        });
      },
      loadProject: function (id) {
        checkId(id);
        var p = fileIds[id] ? Promise.resolve(fileIds[id]) : S.listProjects().then(function () { if (!fileIds[id]) throw new Error('PROJECT_NOT_FOUND'); return fileIds[id]; });
        return p.then(download).then(function (u8) { return JSON.parse(new TextDecoder().decode(u8)); });
      },
      saveProject: function (p) {
        checkId(p.id);
        return ensureFolder().then(function () { return fileIds[p.id] ? fileIds[p.id] : S.listProjects().then(function () { return fileIds[p.id] || null; }); }).then(function (id) {
          var m = meta(p), md = { name: String(p.name).replace(/[\\/]/g, '-') + '.pjq.json', appProperties: { pjq: 'project', pid: p.id, u: String(m.updatedAt), s: m.sample ? '1' : '0', k: String(m.sampleKey || '').slice(0, 20), n: m.sources + '/' + m.codes + '/' + m.cases } };
          if (!id) md.parents = [folder];
          return upload(id, md, JSON.stringify(p), 'application/json').then(function (j) { fileIds[p.id] = j.id; return { ok: true }; });
        });
      },
      deleteProject: function (id) {
        checkId(id);
        return S.listProjects().then(function () { return fileIds[id] ? req('DELETE', DRIVE + '/' + fileIds[id]) : null; }).then(function () { delete fileIds[id]; return S.deleteBlobs(id); }).then(function () { return { ok: true }; });
      },
      putBlob: function (pid, key, bytes, mime) {
        checkId(pid);
        return ensureFolder().then(function () {
          return upload(blobIds[pid + '/' + key] || null, blobIds[pid + '/' + key] ? { appProperties: { pjq: 'blob', pid: pid, key: key } } : { name: pid + '_' + key, parents: [folder], appProperties: { pjq: 'blob', pid: pid, key: key } }, bytes, mime);
        }).then(function (j) { blobIds[pid + '/' + key] = j.id; return { ok: true }; });
      },
      getBlob: function (pid, key) {
        checkId(pid);
        var k = pid + '/' + key;
        var idP = blobIds[k] ? Promise.resolve(blobIds[k]) : list("appProperties has { key='pid' and value='" + pid + "' } and appProperties has { key='key' and value='" + String(key).replace(/'/g, '') + "' }").then(function (fs) { if (fs[0]) blobIds[k] = fs[0].id; return blobIds[k] || null; });
        return idP.then(function (id) { return id ? download(id) : null; });
      },
      deleteBlobs: function (pid) {
        return list("appProperties has { key='pjq' and value='blob' } and appProperties has { key='pid' and value='" + pid + "' }").then(function (fs) {
          return Promise.all(fs.map(function (x) { return req('DELETE', DRIVE + '/' + x.id).catch(function () {}); }));
        });
      },
      getSettings: function () {
        return ensureFolder().then(function () { return list("appProperties has { key='pjq' and value='settings' }"); }).then(function (fs) { if (!fs[0]) return {}; fileIds._settings = fs[0].id; return download(fs[0].id).then(function (u) { try { return JSON.parse(new TextDecoder().decode(u)); } catch (e) { return {}; } }); });
      },
      setSetting: function (k, v) {
        return S.getSettings().then(function (s) { s[k] = v; return upload(fileIds._settings || null, fileIds._settings ? {} : { name: 'pengaturan.json', parents: [folder], appProperties: { pjq: 'settings' } }, JSON.stringify(s), 'application/json'); }).then(function (j) { fileIds._settings = j.id; });
      }
    };
    return S;
  }

  // =====================================================================
  // Google sign-in (Google Identity Services, token model) — same as Primajana Stats
  // =====================================================================
  var SCOPES = 'https://www.googleapis.com/auth/drive.file openid email profile';
  function Auth(clientId) {
    var token = null, expires = 0, tokenClient = null, pending = null, gisP = null, user = '';
    try { var saved = JSON.parse(sessionStorage.getItem('pjq.gtoken') || 'null'); if (saved && saved.expires > Date.now() + 60000) { token = saved.token; expires = saved.expires; user = saved.email || ''; } } catch (e) { /* ignore */ }
    function loadGis() {
      if (gisP) return gisP;
      gisP = new Promise(function (resolve, reject) {
        if (root.google && root.google.accounts && root.google.accounts.oauth2) return resolve();
        var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
        s.onload = function () { resolve(); }; s.onerror = function () { gisP = null; reject(new Error('Google sign-in could not be loaded')); };
        document.head.appendChild(s);
      });
      return gisP;
    }
    function requestToken(prompt) {
      return loadGis().then(function () {
        return new Promise(function (resolve, reject) {
          pending = { resolve: resolve, reject: reject };
          if (!tokenClient) tokenClient = root.google.accounts.oauth2.initTokenClient({
            client_id: clientId, scope: SCOPES,
            callback: function (r) {
              var p = pending; pending = null; if (!p) return;
              if (r.error) return p.reject(new Error(r.error_description || r.error));
              token = r.access_token; expires = Date.now() + (Number(r.expires_in) || 3600) * 1000; p.resolve(token);
            },
            error_callback: function (e) { var p = pending; pending = null; if (p) p.reject(new Error(e && e.type === 'popup_closed' ? 'POPUP_CLOSED' : (e && e.message) || 'Sign-in failed')); }
          });
          tokenClient.requestAccessToken({ prompt: prompt });
        });
      });
    }
    var A = {
      available: !!clientId,
      preload: function () { return clientId ? loadGis().catch(function () {}) : Promise.resolve(); },
      signedIn: function () { return !!token && expires > Date.now() + 30000; },
      email: function () { return user; },
      remembered: function () { try { return localStorage.getItem('pjq.google') === '1'; } catch (e) { return false; } },
      getToken: function () { return A.signedIn() ? Promise.resolve(token) : Promise.reject(new Error('GOOGLE_SESSION_EXPIRED')); },
      renew: function () { return requestToken('').then(function () { try { sessionStorage.setItem('pjq.gtoken', JSON.stringify({ token: token, expires: expires, email: user })); } catch (e) { /* ignore */ } return token; }); },
      signIn: function () {
        return requestToken(A.remembered() ? '' : 'consent').then(function (tok) {
          return fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + tok } }).then(function (r) { return r.ok ? r.json() : {}; });
        }).then(function (info) {
          user = info.email || '';
          try { localStorage.setItem('pjq.google', '1'); sessionStorage.setItem('pjq.gtoken', JSON.stringify({ token: token, expires: expires, email: user })); } catch (e) { /* ignore */ }
          return user;
        });
      },
      signOut: function () {
        if (token && root.google && root.google.accounts && root.google.accounts.oauth2) { try { root.google.accounts.oauth2.revoke(token, function () {}); } catch (e) { /* ignore */ } }
        token = null; expires = 0; user = '';
        try { localStorage.removeItem('pjq.google'); sessionStorage.removeItem('pjq.gtoken'); } catch (e) { /* ignore */ }
      }
    };
    return A;
  }

  function createBackend(opts) {
    opts = opts || {};
    var local = LocalStore(), auth = Auth(opts.clientId), google = null;
    function store() {
      if (auth.signedIn()) { if (!google) { google = GoogleStore(auth.getToken, opts.fetch); google.setEmail(auth.email()); } return google; }
      return local;
    }
    var B = {
      auth: {
        available: auth.available, preload: auth.preload, getToken: auth.getToken, signedIn: auth.signedIn, email: auth.email, remembered: auth.remembered, renew: auth.renew,
        signIn: function () { return auth.signIn().then(function (e) { google = null; return e; }); },
        signOut: function () { auth.signOut(); google = null; }
      },
      mode: function () { return store().kind; },
      folderUrl: function () { return google && google.folderUrl ? google.folderUrl() : ''; },
      local: local,
      listProjects: function () { return store().listProjects(); },
      loadProject: function (id) { return store().loadProject(id); },
      saveProject: function (p) { return store().saveProject(p); },
      deleteProject: function (id) { return store().deleteProject(id); },
      putBlob: function (pid, k, b, m) { return store().putBlob(pid, k, b, m); },
      getBlob: function (pid, k) { return store().getBlob(pid, k); },
      deleteBlobs: function (pid) { return store().deleteBlobs(pid); },
      getSettings: function () { return store().getSettings(); },
      setSetting: function (k, v) { return store().setSetting(k, v); },
      usage: function () { return local.usage(); },
      // copy every project (and its files) from this browser into Google Drive
      copyLocalToGoogle: function (onProgress) {
        if (store().kind !== 'google') return Promise.reject(new Error('NOT_SIGNED_IN'));
        var g = store();
        return local.listProjects().then(function (list) {
          var chain = Promise.resolve(), done = 0;
          list.forEach(function (m) {
            chain = chain.then(function () { return local.loadProject(m.id); }).then(function (p) {
              var blobs = p.sources.filter(function (s) { return s.blob; });
              return blobs.reduce(function (c, s) { return c.then(function () { return local.getBlob(p.id, s.blob); }).then(function (b) { return b ? g.putBlob(p.id, s.blob, b, s.mime) : null; }); }, Promise.resolve()).then(function () { return g.saveProject(p); });
            }).then(function () { done++; if (onProgress) onProgress(done / list.length); });
          });
          return chain.then(function () { return list.length; });
        });
      }
    };
    return B;
  }

  var exported = { createBackend: createBackend, LocalStore: LocalStore, GoogleStore: GoogleStore };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  else { root.PJQ = root.PJQ || {}; root.PJQ.backend = createBackend({ clientId: CFG.googleClientId }); }
})(typeof window !== 'undefined' ? window : globalThis);
