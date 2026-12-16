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
  var tpl = HtmlService.createTemplateFromFile('Index');
  tpl.appVersion = APP_VERSION;
  return tpl.evaluate()
    .setTitle(APP_NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

/** Inline another project file (used by <?!= include('Name') ?> in Index.html). */
function include(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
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
