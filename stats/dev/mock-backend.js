/*
 * Mock of the Apps Script server functions (Code.js / Db.js) for local preview.
 * Data are kept in the browser's localStorage. Not deployed to Apps Script.
 */
(function () {
  var KEY = 'pjs.mockdb';
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } }
  var db = load() || { datasets: {}, vars: {}, rows: {}, analyses: {}, settings: {} };
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* quota: keep in memory */ } }
  function id() { return 'ds' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
  function now() { return new Date().toISOString(); }
  var api = window.PJS_MOCK_BACKEND = {
    api_bootstrap: function () {
      return { email: 'demo@example.com', version: '1.0.0-preview', dbUrl: 'https://docs.google.com/spreadsheets/', settings: db.settings, datasets: api.api_listDatasets() };
    },
    api_listDatasets: function () {
      return Object.keys(db.datasets).map(function (k) { return db.datasets[k]; }).filter(function (d) { return d.status === 'ready'; })
        .sort(function (a, b) { return a.updatedAt < b.updatedAt ? 1 : -1; });
    },
    api_createDataset: function (meta) {
      var i = id(); db.datasets[i] = { id: i, name: meta.name, nRows: 0, nCols: meta.vars.length, createdAt: now(), updatedAt: now(), status: 'uploading' };
      db.vars[i] = meta.vars; db.rows[i] = []; save(); return { id: i };
    },
    api_appendRows: function (i, rows) { db.rows[i] = db.rows[i].concat(rows); db.datasets[i].nRows = db.rows[i].length; save(); return { added: rows.length }; },
    api_finishDataset: function (i) { db.datasets[i].status = 'ready'; db.datasets[i].updatedAt = now(); save(); return { ok: true }; },
    api_getDataset: function (i, off, lim) {
      var d = db.datasets[i]; if (!d) throw new Error('Dataset not found');
      var r = { meta: d, rows: db.rows[i].slice(off, off + lim), total: db.rows[i].length, offset: off };
      if (!off) r.vars = db.vars[i]; return r;
    },
    api_updateVars: function (i, v) { db.vars[i] = v; save(); return { ok: true }; },
    api_renameDataset: function (i, n) { db.datasets[i].name = n; save(); return { ok: true }; },
    api_deleteDataset: function (i) { delete db.datasets[i]; delete db.vars[i]; delete db.rows[i]; delete db.analyses[i]; save(); return { ok: true }; },
    api_saveAnalyses: function (i, l) { db.analyses[i] = l; save(); return { ok: true }; },
    api_getAnalyses: function (i) { return db.analyses[i] || []; },
    api_setSetting: function (k, v) { db.settings[k] = v; save(); return { ok: true }; }
  };
})();
