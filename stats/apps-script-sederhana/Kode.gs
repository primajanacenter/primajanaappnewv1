/**
 * Primajana Stats — Kode.gs (versi sederhana: Code.js + Db.js digabung).
 * Dibuat otomatis oleh web/build-gas-simple.js dari folder src/.
 */

/**
 * Primajana Stats: Google Apps Script web app entry point.
 *
 * The web app runs as the user accessing it (see appsscript.json), so every
 * user's data lives in a spreadsheet in their own Google Drive (see Db.js).
 * All statistics are computed in the browser; the server only stores data.
 */

var APP_NAME = 'Primajana Stats';
var APP_VERSION = '1.0.0';

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle(APP_NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}


// ---------------------------------------------------------------------------
// Public API called from the browser with google.script.run
// Each function returns a plain JSON-serialisable object.
// ---------------------------------------------------------------------------

function api_bootstrap() {
  var db = Db.open();
  return {
    email: Session.getActiveUser().getEmail(),
    version: APP_VERSION,
    dbUrl: db.getUrl(),
    settings: Db.getSettings(),
    datasets: Db.listDatasets()
  };
}

function api_listDatasets() { return Db.listDatasets(); }

/** meta = { name, vars: [{ name, type, levels }], nRows } -> { id } */
function api_createDataset(meta) { return Db.createDataset(meta); }

/** Append a chunk of rows (array of string arrays) to a dataset being uploaded. */
function api_appendRows(id, rows) { return Db.appendRows(id, rows); }

/** Mark an uploaded dataset as complete. */
function api_finishDataset(id) { return Db.finishDataset(id); }

/** -> { meta, vars, rows, total } for rows [offset, offset + limit) */
function api_getDataset(id, offset, limit) { return Db.getDataset(id, offset, limit); }

function api_updateVars(id, vars) { return Db.updateVars(id, vars); }

function api_renameDataset(id, name) { return Db.renameDataset(id, name); }

function api_deleteDataset(id) { return Db.deleteDataset(id); }

/** analyses = [{ id, type, options }] (replaces the saved list for that dataset) */
function api_saveAnalyses(datasetId, analyses) { return Db.saveAnalyses(datasetId, analyses); }

function api_getAnalyses(datasetId) { return Db.getAnalyses(datasetId); }

function api_setSetting(key, value) { return Db.setSetting(key, value); }


/**
 * Primajana Stats: spreadsheet "database".
 *
 * One spreadsheet per user ("Primajana Stats – Database") in the user's own Drive.
 * Its id is kept in UserProperties. Sheets:
 *   _datasets   id | name | nRows | nCols | createdAt | updatedAt | status
 *   _variables  datasetId | part | json      (variable definitions, chunked JSON)
 *   _analyses   datasetId | part | json      (saved analyses, chunked JSON)
 *   _settings   key | value
 *   d_<id>      one sheet per dataset: row 1 = variable names, then data (stored as text)
 */
var Db = (function () {
  var PROP_KEY = 'PJS_DB_ID';
  var DB_NAME = 'Primajana Stats – Database';
  var MAX_CELLS = 9500000;           // Google Sheets limit is 10 million cells per spreadsheet
  var CHUNK = 45000;                 // a cell holds at most 50,000 characters
  var SCHEMA = {
    _datasets: ['id', 'name', 'nRows', 'nCols', 'createdAt', 'updatedAt', 'status'],
    _variables: ['datasetId', 'part', 'json'],
    _analyses: ['datasetId', 'part', 'json'],
    _settings: ['key', 'value']
  };
  var cached = null;

  function open() {
    if (cached) return cached;
    var props = PropertiesService.getUserProperties(), id = props.getProperty(PROP_KEY), ss = null;
    if (id) {
      try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; }   // deleted or no access -> recreate
    }
    if (!ss) {
      ss = SpreadsheetApp.create(DB_NAME);
      props.setProperty(PROP_KEY, ss.getId());
    }
    ensureSchema_(ss);
    cached = ss;
    return ss;
  }

  function ensureSchema_(ss) {
    Object.keys(SCHEMA).forEach(function (name) {
      var sh = ss.getSheetByName(name);
      if (!sh) {
        sh = ss.insertSheet(name);
        sh.getRange(1, 1, 1, SCHEMA[name].length).setValues([SCHEMA[name]]).setFontWeight('bold');
        sh.setFrozenRows(1);
      }
    });
    // remove the default empty sheet created with a new spreadsheet
    ss.getSheets().forEach(function (sh) {
      var n = sh.getName();
      if (!SCHEMA[n] && n.indexOf('d_') !== 0 && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh);
    });
  }

  function withLock_(fn) {
    var lock = LockService.getUserLock();
    lock.waitLock(30000);
    try { return fn(); } finally { lock.releaseLock(); }
  }

  function checkId_(id) {
    if (!/^[a-z0-9]{6,24}$/.test(String(id))) throw new Error('Invalid dataset id');
    return String(id);
  }
  function newId_() { return 'ds' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
  function now_() { return Date.now(); }   // stored as a number so Sheets never converts it to a date
  function safeText_(v, max) { v = String(v || '').substring(0, max || 200); return /^[=+\-@]/.test(v) ? "'" + v : v; }

  function table_(name) { return open().getSheetByName(name); }
  function rows_(name) {
    var sh = table_(name), n = sh.getLastRow() - 1;
    if (n < 1) return [];
    return sh.getRange(2, 1, n, SCHEMA[name].length).getValues();
  }
  function findRow_(name, key) { // 1-based sheet row of first row whose column A == key
    var r = rows_(name);
    for (var i = 0; i < r.length; i++) if (String(r[i][0]) === key) return i + 2;
    return -1;
  }

  // chunked JSON storage ------------------------------------------------
  function deleteKeyRows_(sheetName, key) {
    var sh = table_(sheetName), r = rows_(sheetName);
    for (var i = r.length - 1; i >= 0; i--) if (String(r[i][0]) === key) sh.deleteRow(i + 2);
  }
  function putJson_(sheetName, key, obj) {
    var s = JSON.stringify(obj), parts = [];
    for (var i = 0; i < s.length; i += CHUNK) parts.push(s.substring(i, i + CHUNK));
    if (!parts.length) parts.push('null');
    deleteKeyRows_(sheetName, key);
    var sh = table_(sheetName), start = sh.getLastRow() + 1;
    var range = sh.getRange(start, 1, parts.length, 3);
    range.setNumberFormat('@');
    range.setValues(parts.map(function (p, k) { return [key, k, p]; }));
  }
  function getJson_(sheetName, key) {
    var parts = rows_(sheetName).filter(function (r) { return String(r[0]) === key; })
      .sort(function (a, b) { return Number(a[1]) - Number(b[1]); }).map(function (r) { return String(r[2]); });
    if (!parts.length) return null;
    try { return JSON.parse(parts.join('')); } catch (e) { return null; }
  }

  // cells used by the whole spreadsheet
  function usedCells_() {
    return open().getSheets().reduce(function (acc, sh) { return acc + sh.getMaxRows() * sh.getMaxColumns(); }, 0);
  }

  function sanitizeRow_(row, nCols) {
    var out = new Array(nCols);
    for (var j = 0; j < nCols; j++) {
      var v = (row && row[j] !== undefined && row[j] !== null) ? String(row[j]) : '';
      if (v.length > 5000) v = v.substring(0, 5000);
      if (/^[=+]/.test(v)) v = "'" + v;           // never let Sheets evaluate a value as a formula
      out[j] = v;
    }
    return out;
  }

  function cleanVars_(vars) {
    return (vars || []).map(function (v) {
      var type = ['continuous', 'nominal', 'ordinal'].indexOf(v.type) >= 0 ? v.type : 'nominal';
      return { name: String(v.name || '').substring(0, 200), type: type, levels: (v.levels || []).slice(0, 500).map(String), label: v.label ? String(v.label).substring(0, 500) : '' };
    });
  }

  // ---------------------------------------------------------------------
  // Public functions
  // ---------------------------------------------------------------------
  function listDatasets() {
    var out = [], stale = [], cutoff = Date.now() - 24 * 3600 * 1000;
    rows_('_datasets').forEach(function (r) {
      var d = { id: String(r[0]), name: String(r[1]), nRows: Number(r[2]), nCols: Number(r[3]), createdAt: Number(r[4]) || 0, updatedAt: Number(r[5]) || 0, status: String(r[6]) };
      if (d.status === 'ready') out.push(d);
      else if (d.createdAt < cutoff) stale.push(d.id);
    });
    stale.forEach(function (id) { try { deleteDataset(id); } catch (e) { /* ignore */ } });
    out.sort(function (a, b) { return b.updatedAt - a.updatedAt; });
    return out;
  }

  function createDataset(meta) {
    return withLock_(function () {
      var vars = cleanVars_(meta.vars), nCols = vars.length, nRows = Math.max(0, Number(meta.nRows) || 0);
      if (!nCols) throw new Error('No variables');
      if (nCols > 1000) throw new Error('Too many variables (max 1000)');
      var need = (nRows + 1) * nCols;
      if (usedCells_() + need > MAX_CELLS) throw new Error('CAPACITY');
      var ss = open(), id = newId_(), sh = ss.insertSheet('d_' + id);
      // size the sheet exactly
      var mc = sh.getMaxColumns(), mr = sh.getMaxRows();
      if (mc > nCols) sh.deleteColumns(nCols + 1, mc - nCols); else if (mc < nCols) sh.insertColumnsAfter(mc, nCols - mc);
      var wantRows = Math.max(2, nRows + 1);
      if (mr > wantRows) sh.deleteRows(wantRows + 1, mr - wantRows); else if (mr < wantRows) sh.insertRowsAfter(mr, wantRows - mr);
      var head = sh.getRange(1, 1, 1, nCols);
      head.setNumberFormat('@').setValues([sanitizeRow_(vars.map(function (v) { return v.name; }), nCols)]).setFontWeight('bold');
      sh.setFrozenRows(1);
      var name = safeText_(meta.name || 'Dataset'), ts = now_();
      table_('_datasets').appendRow([id, name, 0, nCols, ts, ts, 'uploading']);
      putJson_('_variables', id, vars);
      return { id: id };
    });
  }

  function appendRows(id, rows) {
    id = checkId_(id);
    return withLock_(function () {
      var sh = open().getSheetByName('d_' + id);
      if (!sh) throw new Error('Dataset not found');
      var nCols = sh.getMaxColumns(), clean = (rows || []).map(function (r) { return sanitizeRow_(r, nCols); });
      if (!clean.length) return { added: 0 };
      var r = findRow_('_datasets', id), meta = table_('_datasets').getRange(r, 1, 1, 7).getValues()[0];
      var current = Number(meta[2]) || 0, start = current + 2, end = start + clean.length - 1;
      if (end > sh.getMaxRows()) {
        if (usedCells_() + (end - sh.getMaxRows()) * nCols > MAX_CELLS) throw new Error('CAPACITY');
        sh.insertRowsAfter(sh.getMaxRows(), end - sh.getMaxRows());
      }
      var range = sh.getRange(start, 1, clean.length, nCols);
      range.setNumberFormat('@');
      range.setValues(clean);
      table_('_datasets').getRange(r, 3).setValue(current + clean.length);
      table_('_datasets').getRange(r, 6).setValue(now_());
      return { added: clean.length, total: current + clean.length };
    });
  }

  function finishDataset(id) {
    id = checkId_(id);
    return withLock_(function () {
      var r = findRow_('_datasets', id);
      if (r < 0) throw new Error('Dataset not found');
      var sh = open().getSheetByName('d_' + id), n = Number(table_('_datasets').getRange(r, 3).getValue()) || 0;
      if (sh.getMaxRows() > n + 1 && n + 1 >= 2) sh.deleteRows(n + 2, sh.getMaxRows() - (n + 1));
      table_('_datasets').getRange(r, 6, 1, 2).setValues([[now_(), 'ready']]);
      return { ok: true };
    });
  }

  function getDataset(id, offset, limit) {
    id = checkId_(id);
    var r = findRow_('_datasets', id);
    if (r < 0) throw new Error('Dataset not found');
    var m = table_('_datasets').getRange(r, 1, 1, 7).getValues()[0];
    var meta = { id: id, name: String(m[1]), nRows: Number(m[2]), nCols: Number(m[3]), updatedAt: Number(m[5]) || 0 };
    var sh = open().getSheetByName('d_' + id), total = meta.nRows;
    offset = Math.max(0, Number(offset) || 0);
    limit = Math.max(1, Math.min(20000, Number(limit) || 5000));
    var n = Math.min(limit, total - offset), rows = [];
    if (n > 0) {
      rows = sh.getRange(offset + 2, 1, n, meta.nCols).getValues().map(function (row) {
        return row.map(function (v) { return v instanceof Date ? v.toISOString().substring(0, 10) : String(v); });
      });
    }
    var res = { meta: meta, rows: rows, total: total, offset: offset };
    if (offset === 0) res.vars = getJson_('_variables', id) || [];
    return res;
  }

  function updateVars(id, vars) {
    id = checkId_(id);
    return withLock_(function () {
      var clean = cleanVars_(vars), r = findRow_('_datasets', id);
      if (r < 0) throw new Error('Dataset not found');
      putJson_('_variables', id, clean);
      table_('_datasets').getRange(r, 6).setValue(now_());
      return { ok: true };
    });
  }

  function renameDataset(id, name) {
    id = checkId_(id);
    return withLock_(function () {
      var r = findRow_('_datasets', id);
      if (r < 0) throw new Error('Dataset not found');
      table_('_datasets').getRange(r, 2).setValue(safeText_(name));
      table_('_datasets').getRange(r, 6).setValue(now_());
      return { ok: true };
    });
  }

  function deleteDataset(id) {
    id = checkId_(id);
    return withLock_(function () {
      var ss = open(), sh = ss.getSheetByName('d_' + id);
      if (sh) ss.deleteSheet(sh);
      var r = findRow_('_datasets', id);
      if (r > 0) table_('_datasets').deleteRow(r);
      deleteKeyRows_('_variables', id);
      deleteKeyRows_('_analyses', id);
      return { ok: true };
    });
  }

  function saveAnalyses(datasetId, analyses) {
    datasetId = checkId_(datasetId);
    return withLock_(function () {
      var clean = (analyses || []).slice(0, 200).map(function (a) {
        return { id: String(a.id).substring(0, 40), type: String(a.type).substring(0, 40), options: a.options || {}, custom: a.custom || {} };
      });
      putJson_('_analyses', datasetId, clean);
      return { ok: true, count: clean.length };
    });
  }

  function getAnalyses(datasetId) {
    datasetId = checkId_(datasetId);
    return getJson_('_analyses', datasetId) || [];
  }

  function getSettings() {
    var out = {};
    rows_('_settings').forEach(function (r) { out[String(r[0])] = String(r[1]); });
    return out;
  }

  function setSetting(key, value) {
    key = String(key).substring(0, 50);
    if (!/^[a-zA-Z0-9_.-]+$/.test(key)) throw new Error('Invalid key');
    return withLock_(function () {
      var r = findRow_('_settings', key), sh = table_('_settings');
      if (r > 0) sh.getRange(r, 2).setValue(safeText_(value, 1000));
      else sh.appendRow([key, safeText_(value, 1000)]);
      return { ok: true };
    });
  }

  return {
    open: open, listDatasets: listDatasets, createDataset: createDataset, appendRows: appendRows, finishDataset: finishDataset,
    getDataset: getDataset, updateVars: updateVars, renameDataset: renameDataset, deleteDataset: deleteDataset,
    saveAnalyses: saveAnalyses, getAnalyses: getAnalyses, getSettings: getSettings, setSetting: setSetting
  };
})();
