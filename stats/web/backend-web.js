/*
 * Primajana Stats — backend for the stand-alone website (GitHub Pages etc.).
 *
 * Provides the same functions as the Apps Script server (src/Code.js):
 *   api_bootstrap, api_listDatasets, api_createDataset, api_appendRows, api_finishDataset,
 *   api_getDataset, api_updateVars, api_renameDataset, api_deleteDataset,
 *   api_saveAnalyses, api_getAnalyses, api_setSetting
 * Every function returns a Promise.
 *
 * Two stores:
 *   - LocalStore : IndexedDB in the user's browser (default, no login).
 *   - GoogleStore: a "Primajana Stats – Database" spreadsheet in the user's own Google Drive,
 *                  reached with the Google Sheets/Drive REST APIs after "Sign in with Google".
 *                  Scope drive.file: the app can only see files it created itself.
 */
(function (root) {
  'use strict';
  var CFG = root.PRIMAJANA_CONFIG || {};
  var DB_NAME = 'Primajana Stats – Database';
  var CHUNK_ROWS = 4000;
  function newId() { return 'ds' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
  function checkId(id) { if (!/^[a-z0-9]{6,24}$/.test(String(id))) throw new Error('Invalid dataset id'); return String(id); }
  function cleanVars(vars) {
    return (vars || []).map(function (v) {
      return { name: String(v.name || '').substring(0, 200), type: ['continuous', 'nominal', 'ordinal'].indexOf(v.type) >= 0 ? v.type : 'nominal',
        levels: (v.levels || []).slice(0, 500).map(String), label: v.label ? String(v.label).substring(0, 500) : '' };
    });
  }
  function cleanRow(r, n) { var o = new Array(n); for (var j = 0; j < n; j++) { var v = r && r[j] !== undefined && r[j] !== null ? String(r[j]) : ''; o[j] = v.length > 5000 ? v.substring(0, 5000) : v; } return o; }

  // =====================================================================
  // LocalStore — IndexedDB key/value (falls back to memory)
  // =====================================================================
  function KV() {
    var mem = {}, dbp = null;
    function open() {
      if (dbp) return dbp;
      dbp = new Promise(function (resolve) {
        try {
          if (!root.indexedDB) return resolve(null);
          var req = root.indexedDB.open('primajana-stats', 1);
          req.onupgradeneeded = function () { req.result.createObjectStore('kv'); };
          req.onsuccess = function () { resolve(req.result); };
          req.onerror = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
      return dbp;
    }
    function tx(mode, fn) {
      return open().then(function (db) {
        if (!db) { var o = fn(null); return o && typeof o === 'object' && 'result' in o ? o.result : o; }
        return new Promise(function (resolve, reject) {
          var t = db.transaction('kv', mode), store = t.objectStore('kv'), out = fn(store);
          t.oncomplete = function () { resolve(out && typeof out === 'object' && 'result' in out ? out.result : out); };
          t.onerror = function () { reject(t.error); };
          t.onabort = function () { reject(t.error || new Error('IndexedDB aborted (storage full?)')); };
        });
      });
    }
    return {
      get: function (k) { return tx('readonly', function (s) { if (!s) return { result: mem[k] }; return s.get(k); }); },
      set: function (k, v) { return tx('readwrite', function (s) { if (!s) { mem[k] = v; return null; } s.put(v, k); return null; }); },
      del: function (k) { return tx('readwrite', function (s) { if (!s) { delete mem[k]; return null; } s.delete(k); return null; }); },
      persistent: function () { return open().then(function (db) { return !!db; }); }
    };
  }

  function LocalStore() {
    var kv = KV();
    function index() { return kv.get('index').then(function (x) { return x || []; }); }
    function meta(id) { return kv.get('ds:' + id).then(function (m) { if (!m) throw new Error('Dataset not found'); return m; }); }
    var S = {
      kind: 'local',
      info: function () { return Promise.resolve({ email: '', dbUrl: '' }); },
      listDatasets: function () {
        return index().then(function (ids) { return Promise.all(ids.map(function (id) { return kv.get('ds:' + id); })); })
          .then(function (ms) { return ms.filter(function (m) { return m && m.status === 'ready'; }).sort(function (a, b) { return b.updatedAt - a.updatedAt; }); });
      },
      createDataset: function (m) {
        var vars = cleanVars(m.vars); if (!vars.length) return Promise.reject(new Error('No variables'));
        var id = newId(), now = Date.now();
        var d = { id: id, name: String(m.name || 'Dataset').substring(0, 200), nRows: 0, nCols: vars.length, chunks: 0, createdAt: now, updatedAt: now, status: 'uploading' };
        return index().then(function (ids) { ids.push(id); return kv.set('index', ids); })
          .then(function () { return kv.set('vars:' + id, vars); }).then(function () { return kv.set('ds:' + id, d); }).then(function () { return { id: id }; });
      },
      appendRows: function (id, rows) {
        id = checkId(id);
        return meta(id).then(function (d) {
          var clean = rows.map(function (r) { return cleanRow(r, d.nCols); });
          return kv.set('rows:' + id + ':' + d.chunks, clean).then(function () {
            d.chunks++; d.nRows += clean.length; d.updatedAt = Date.now(); return kv.set('ds:' + id, d);
          }).then(function () { return { added: clean.length, total: d.nRows }; });
        });
      },
      finishDataset: function (id) { return meta(checkId(id)).then(function (d) { d.status = 'ready'; d.updatedAt = Date.now(); return kv.set('ds:' + id, d); }).then(function () { return { ok: true }; }); },
      getDataset: function (id, offset, limit) {
        id = checkId(id);
        return meta(id).then(function (d) {
          var keys = []; for (var k = 0; k < d.chunks; k++) keys.push('rows:' + id + ':' + k);
          return Promise.all(keys.map(kv.get)).then(function (chunks) {
            var all = [].concat.apply([], chunks.map(function (c) { return c || []; }));
            var res = { meta: d, rows: all.slice(offset, offset + limit), total: all.length, offset: offset };
            if (!offset) return kv.get('vars:' + id).then(function (v) { res.vars = v || []; return res; });
            return res;
          });
        });
      },
      updateVars: function (id, vars) { id = checkId(id); return kv.set('vars:' + id, cleanVars(vars)).then(function () { return meta(id); }).then(function (d) { d.updatedAt = Date.now(); return kv.set('ds:' + id, d); }).then(function () { return { ok: true }; }); },
      renameDataset: function (id, name) { return meta(checkId(id)).then(function (d) { d.name = String(name).substring(0, 200); d.updatedAt = Date.now(); return kv.set('ds:' + id, d); }).then(function () { return { ok: true }; }); },
      deleteDataset: function (id) {
        id = checkId(id);
        return kv.get('ds:' + id).then(function (d) {
          var jobs = [kv.del('ds:' + id), kv.del('vars:' + id), kv.del('an:' + id)];
          for (var k = 0; d && k < d.chunks; k++) jobs.push(kv.del('rows:' + id + ':' + k));
          return Promise.all(jobs);
        }).then(index).then(function (ids) { return kv.set('index', ids.filter(function (x) { return x !== id; })); }).then(function () { return { ok: true }; });
      },
      saveAnalyses: function (id, list) { return kv.set('an:' + checkId(id), (list || []).slice(0, 200)).then(function () { return { ok: true }; }); },
      getAnalyses: function (id) { return kv.get('an:' + checkId(id)).then(function (x) { return x || []; }); },
      getSettings: function () { return kv.get('settings').then(function (s) { return s || {}; }); },
      setSetting: function (k, v) { return S.getSettings().then(function (s) { s[k] = String(v); return kv.set('settings', s); }).then(function () { return { ok: true }; }); }
    };
    return S;
  }

  // =====================================================================
  // GoogleStore — Google Sheets in the user's Drive (REST API)
  // =====================================================================
  var SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets', DRIVE = 'https://www.googleapis.com/drive/v3/files';
  var JSON_COLS = 60, JSON_CHUNK = 45000;
  var SCHEMA = {
    _datasets: ['id', 'name', 'nRows', 'nCols', 'createdAt', 'updatedAt', 'status'],
    _variables: ['key', 'parts', 'json'],
    _analyses: ['key', 'parts', 'json'],
    _settings: ['key', 'value']
  };
  function colLetter(n) { var s = ''; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
  function q(name) { return "'" + name.replace(/'/g, "''") + "'"; }

  function GoogleStore(getToken, fetchFn) {
    var f = fetchFn || root.fetch.bind(root), ssId = null, sheetIds = {}, email = '';
    function req(method, url, body) {
      return getToken().then(function (tok) {
        return f(url, { method: method, headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      }).then(function (r) {
        return r.text().then(function (txt) {
          var j = txt ? JSON.parse(txt) : {};
          if (!r.ok) { var e = new Error((j.error && j.error.message) || ('HTTP ' + r.status)); e.status = r.status; throw e; }
          return j;
        });
      });
    }
    function vurl(range, extra) { return SHEETS + '/' + ssId + '/values/' + encodeURIComponent(range) + (extra || ''); }
    function getValues(range) { return req('GET', vurl(range, '?valueRenderOption=UNFORMATTED_VALUE')).then(function (j) { return j.values || []; }); }
    function putValues(range, values) { return req('PUT', vurl(range, '?valueInputOption=RAW'), { range: range, majorDimension: 'ROWS', values: values }); }
    function batch(requests) { return req('POST', SHEETS + '/' + ssId + ':batchUpdate', { requests: requests }); }
    function loadSheetIds() {
      return req('GET', SHEETS + '/' + ssId + '?fields=sheets.properties(sheetId,title)').then(function (j) {
        sheetIds = {}; (j.sheets || []).forEach(function (s) { sheetIds[s.properties.title] = s.properties.sheetId; });
      });
    }
    function open() {
      if (ssId) return Promise.resolve(ssId);
      var qs = encodeURIComponent("appProperties has { key='primajanaStats' and value='db' } and trashed=false");
      return req('GET', DRIVE + '?q=' + qs + '&fields=files(id,name)&spaces=drive').then(function (j) {
        if (j.files && j.files.length) { ssId = j.files[0].id; return loadSheetIds().then(ensureSchema); }
        var sheets = Object.keys(SCHEMA).map(function (n) {
          return { properties: { title: n, gridProperties: { rowCount: 200, columnCount: n === '_variables' || n === '_analyses' ? JSON_COLS : SCHEMA[n].length, frozenRowCount: 1 } } };
        });
        return req('POST', SHEETS, { properties: { title: DB_NAME }, sheets: sheets }).then(function (ss) {
          ssId = ss.spreadsheetId;
          return req('PATCH', DRIVE + '/' + ssId, { appProperties: { primajanaStats: 'db' }, description: 'Primajana Stats database' });
        }).then(loadSheetIds).then(function () {
          return Promise.all(Object.keys(SCHEMA).map(function (n) { return putValues(q(n) + '!A1', [SCHEMA[n]]); }));
        });
      }).then(function () { return ssId; });
    }
    function ensureSchema() {
      var missing = Object.keys(SCHEMA).filter(function (n) { return sheetIds[n] === undefined; });
      if (!missing.length) return Promise.resolve();
      return batch(missing.map(function (n) { return { addSheet: { properties: { title: n, gridProperties: { rowCount: 200, columnCount: n === '_variables' || n === '_analyses' ? JSON_COLS : SCHEMA[n].length, frozenRowCount: 1 } } } }; }))
        .then(loadSheetIds).then(function () { return Promise.all(missing.map(function (n) { return putValues(q(n) + '!A1', [SCHEMA[n]]); })); });
    }
    function table(name) { var w = colLetter(name === '_datasets' ? 7 : name === '_settings' ? 2 : JSON_COLS); return getValues(q(name) + '!A2:' + w); }
    function findRow(rows, key) { for (var i = 0; i < rows.length; i++) if (String(rows[i][0]) === key) return i; return -1; }
    function deleteRow(name, idx0) { return batch([{ deleteDimension: { range: { sheetId: sheetIds[name], dimension: 'ROWS', startIndex: idx0 + 1, endIndex: idx0 + 2 } } }]); }
    function appendRow(name, row) {
      return req('POST', vurl(q(name) + '!A1', ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS'), { values: [row] });
    }
    function putJson(name, key, obj) {
      var s = JSON.stringify(obj), parts = [];
      for (var i = 0; i < s.length; i += JSON_CHUNK) parts.push(s.substring(i, i + JSON_CHUNK));
      if (parts.length > JSON_COLS - 2) return Promise.reject(new Error('Data too large to store'));
      var row = [key, parts.length].concat(parts); while (row.length < JSON_COLS) row.push('');
      return table(name).then(function (rows) {
        var i = findRow(rows, key);
        if (i < 0) return appendRow(name, row);
        return putValues(q(name) + '!A' + (i + 2) + ':' + colLetter(JSON_COLS) + (i + 2), [row]);
      });
    }
    function getJson(name, key) {
      return table(name).then(function (rows) {
        var i = findRow(rows, key); if (i < 0) return null;
        var n = Number(rows[i][1]) || 0, s = rows[i].slice(2, 2 + n).join('');
        try { return JSON.parse(s); } catch (e) { return null; }
      });
    }
    function delJson(name, key) { return table(name).then(function (rows) { var i = findRow(rows, key); return i < 0 ? null : deleteRow(name, i); }); }
    function dsRow(r) { return { id: String(r[0]), name: String(r[1] === undefined ? '' : r[1]), nRows: Number(r[2]) || 0, nCols: Number(r[3]) || 0, createdAt: Number(r[4]) || 0, updatedAt: Number(r[5]) || 0, status: String(r[6] || '') }; }
    function getMeta(id) {
      return table('_datasets').then(function (rows) { var i = findRow(rows, id); if (i < 0) throw new Error('Dataset not found'); return { i: i, d: dsRow(rows[i]) }; });
    }
    function putMeta(i, d) { return putValues(q('_datasets') + '!A' + (i + 2) + ':G' + (i + 2), [[d.id, d.name, d.nRows, d.nCols, d.createdAt, d.updatedAt, d.status]]); }

    var S = {
      kind: 'google',
      setEmail: function (e) { email = e; },
      info: function () { return open().then(function () { return { email: email, dbUrl: 'https://docs.google.com/spreadsheets/d/' + ssId + '/edit' }; }); },
      listDatasets: function () {
        return open().then(function () { return table('_datasets'); }).then(function (rows) {
          return rows.map(dsRow).filter(function (d) { return d.status === 'ready'; }).sort(function (a, b) { return b.updatedAt - a.updatedAt; });
        });
      },
      createDataset: function (m) {
        var vars = cleanVars(m.vars), n = vars.length, rowsWanted = Math.max(2, (Number(m.nRows) || 0) + 1), id = newId(), now = Date.now();
        if (!n) return Promise.reject(new Error('No variables'));
        return open().then(function () {
          return batch([{ addSheet: { properties: { title: 'd_' + id, gridProperties: { rowCount: rowsWanted, columnCount: n, frozenRowCount: 1 } } } }]);
        }).then(loadSheetIds).then(function () {
          return putValues(q('d_' + id) + '!A1:' + colLetter(n) + '1', [cleanRow(vars.map(function (v) { return v.name; }), n)]);
        }).then(function () { return appendRow('_datasets', [id, String(m.name || 'Dataset').substring(0, 200), 0, n, now, now, 'uploading']); })
          .then(function () { return putJson('_variables', id, vars); }).then(function () { return { id: id }; });
      },
      appendRows: function (id, rows) {
        id = checkId(id);
        return getMeta(id).then(function (x) {
          var d = x.d, clean = rows.map(function (r) { return cleanRow(r, d.nCols); }), start = d.nRows + 2, end = start + clean.length - 1;
          return putValues(q('d_' + id) + '!A' + start + ':' + colLetter(d.nCols) + end, clean).then(function () {
            d.nRows += clean.length; d.updatedAt = Date.now(); return putMeta(x.i, d);
          }).then(function () { return { added: clean.length, total: d.nRows }; });
        });
      },
      finishDataset: function (id) { return getMeta(checkId(id)).then(function (x) { x.d.status = 'ready'; x.d.updatedAt = Date.now(); return putMeta(x.i, x.d); }).then(function () { return { ok: true }; }); },
      getDataset: function (id, offset, limit) {
        id = checkId(id);
        return getMeta(id).then(function (x) {
          var d = x.d, n = Math.min(limit, d.nRows - offset), res = { meta: d, rows: [], total: d.nRows, offset: offset };
          var p = n > 0 ? getValues(q('d_' + id) + '!A' + (offset + 2) + ':' + colLetter(d.nCols) + (offset + 1 + n)).then(function (vals) {
            for (var i = 0; i < n; i++) { var r = vals[i] || []; res.rows.push(cleanRow(r, d.nCols)); }
          }) : Promise.resolve();
          return p.then(function () { return offset ? null : getJson('_variables', id); }).then(function (v) { if (!offset) res.vars = v || []; return res; });
        });
      },
      updateVars: function (id, vars) { id = checkId(id); return putJson('_variables', id, cleanVars(vars)).then(function () { return { ok: true }; }); },
      renameDataset: function (id, name) { return getMeta(checkId(id)).then(function (x) { x.d.name = String(name).substring(0, 200); x.d.updatedAt = Date.now(); return putMeta(x.i, x.d); }).then(function () { return { ok: true }; }); },
      deleteDataset: function (id) {
        id = checkId(id);
        return open().then(function () {
          return sheetIds['d_' + id] !== undefined ? batch([{ deleteSheet: { sheetId: sheetIds['d_' + id] } }]).then(loadSheetIds) : null;
        }).then(function () { return table('_datasets'); }).then(function (rows) { var i = findRow(rows, id); return i < 0 ? null : deleteRow('_datasets', i); })
          .then(function () { return delJson('_variables', id); }).then(function () { return delJson('_analyses', id); }).then(function () { return { ok: true }; });
      },
      saveAnalyses: function (id, list) { return putJson('_analyses', checkId(id), (list || []).slice(0, 200)).then(function () { return { ok: true }; }); },
      getAnalyses: function (id) { return getJson('_analyses', checkId(id)).then(function (x) { return x || []; }); },
      getSettings: function () { return open().then(function () { return table('_settings'); }).then(function (rows) { var o = {}; rows.forEach(function (r) { o[String(r[0])] = String(r[1] === undefined ? '' : r[1]); }); return o; }); },
      setSetting: function (k, v) {
        return open().then(function () { return table('_settings'); }).then(function (rows) {
          var i = findRow(rows, String(k));
          if (i < 0) return appendRow('_settings', [String(k), String(v)]);
          return putValues(q('_settings') + '!A' + (i + 2) + ':B' + (i + 2), [[String(k), String(v)]]);
        }).then(function () { return { ok: true }; });
      }
    };
    return S;
  }

  // =====================================================================
  // Google sign-in (Google Identity Services, token model)
  // =====================================================================
  var SCOPES = 'https://www.googleapis.com/auth/drive.file openid email profile';
  function Auth(clientId) {
    var token = null, expires = 0, tokenClient = null, pending = null, gisP = null, user = '';
    try { var saved = JSON.parse(sessionStorage.getItem('pjs.gtoken') || 'null'); if (saved && saved.expires > Date.now() + 60000) { token = saved.token; expires = saved.expires; user = saved.email || ''; } } catch (e) { /* ignore */ }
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
              token = r.access_token; expires = Date.now() + (Number(r.expires_in) || 3600) * 1000;
              p.resolve(token);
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
      remembered: function () { try { return localStorage.getItem('pjs.google') === '1'; } catch (e) { return false; } },
      getToken: function () {
        if (A.signedIn()) return Promise.resolve(token);
        return Promise.reject(new Error('GOOGLE_SESSION_EXPIRED'));
      },
      signIn: function () {
        return requestToken(A.remembered() ? '' : 'consent').then(function (tok) {
          return fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + tok } }).then(function (r) { return r.ok ? r.json() : {}; });
        }).then(function (info) {
          user = info.email || '';
          try { localStorage.setItem('pjs.google', '1'); sessionStorage.setItem('pjs.gtoken', JSON.stringify({ token: token, expires: expires, email: user })); } catch (e) { /* ignore */ }
          return user;
        });
      },
      signOut: function () {
        if (token && root.google && root.google.accounts && root.google.accounts.oauth2) { try { root.google.accounts.oauth2.revoke(token, function () {}); } catch (e) { /* ignore */ } }
        token = null; expires = 0; user = '';
        try { localStorage.removeItem('pjs.google'); sessionStorage.removeItem('pjs.gtoken'); } catch (e) { /* ignore */ }
      }
    };
    return A;
  }

  // =====================================================================
  // Router exposing the api_* functions to Api.html
  // =====================================================================
  function createBackend(opts) {
    opts = opts || {};
    var local = LocalStore(), auth = Auth(opts.clientId), google = null;
    function store() {
      if (auth.signedIn()) { if (!google) { google = GoogleStore(auth.getToken, opts.fetch); google.setEmail(auth.email()); } return google; }
      return local;
    }
    var B = {
      auth: {
        available: auth.available, preload: auth.preload, getToken: auth.getToken,
        signedIn: auth.signedIn, email: auth.email, remembered: auth.remembered,
        signIn: function () { return auth.signIn().then(function (e) { google = null; return e; }); },
        signOut: function () { auth.signOut(); google = null; },
        mode: function () { return auth.signedIn() ? 'google' : 'local'; }
      },
      api_bootstrap: function () {
        var s = store();
        return Promise.all([s.info(), s.getSettings(), s.listDatasets()]).then(function (r) {
          return { email: r[0].email, dbUrl: r[0].dbUrl, version: CFG.version || '1.0.0', settings: r[1], datasets: r[2], storage: s.kind };
        });
      },
      api_listDatasets: function () { return store().listDatasets(); },
      api_createDataset: function (m) { return store().createDataset(m); },
      api_appendRows: function (id, rows) { return store().appendRows(id, rows); },
      api_finishDataset: function (id) { return store().finishDataset(id); },
      api_getDataset: function (id, o, l) { return store().getDataset(id, o, l); },
      api_updateVars: function (id, v) { return store().updateVars(id, v); },
      api_renameDataset: function (id, n) { return store().renameDataset(id, n); },
      api_deleteDataset: function (id) { return store().deleteDataset(id); },
      api_saveAnalyses: function (id, l) { return store().saveAnalyses(id, l); },
      api_getAnalyses: function (id) { return store().getAnalyses(id); },
      api_setSetting: function (k, v) { return store().setSetting(k, v); }
    };
    return B;
  }

  var exported = { createBackend: createBackend, LocalStore: LocalStore, GoogleStore: GoogleStore, colLetter: colLetter, CHUNK_ROWS: CHUNK_ROWS };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  else root.PJS_BACKEND = createBackend({ clientId: CFG.googleClientId });
})(typeof window !== 'undefined' ? window : globalThis);
