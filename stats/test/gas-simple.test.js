// The 3-file Apps Script version (apps-script-sederhana/) must be up to date and work.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { build } = require('../web/build-gas-simple.js');
const DIR = path.join(__dirname, '..', 'apps-script-sederhana');

test('apps-script-sederhana/ is up to date (run: npm run build:gas)', () => {
  const b = build();
  assert.ok(fs.readFileSync(path.join(DIR, 'Index.html'), 'utf8') === b.html, 'Index.html stale');
  assert.ok(fs.readFileSync(path.join(DIR, 'Kode.gs'), 'utf8') === b.gs, 'Kode.gs stale');
  assert.ok(fs.readFileSync(path.join(DIR, 'appsscript.json'), 'utf8') === b.manifest, 'appsscript.json stale');
  assert.ok(!/include\(/.test(b.html), 'no include() left in Index.html');
});

test('Kode.gs serves Index.html and its API works', () => {
  const calls = [];
  const out = { setTitle() { return out; }, addMetaTag() { return out; }, setXFrameOptionsMode() { return out; } };
  const props = {}, sheets = [];
  function sheet(name) {
    const cells = []; let maxR = 1000, maxC = 26;
    const last = () => { for (let r = cells.length - 1; r >= 0; r--) if (cells[r] && cells[r].some(v => v !== '' && v !== undefined)) return r + 1; return 0; };
    return { getName: () => name, getLastRow: last, getMaxRows: () => maxR, getMaxColumns: () => maxC, setFrozenRows() {},
      deleteColumns: (c, n) => { maxC -= n; }, insertColumnsAfter: (c, n) => { maxC += n; }, deleteRows: (r, n) => { maxR -= n; cells.splice(r - 1, n); }, insertRowsAfter: (r, n) => { maxR += n; },
      deleteRow: r => { cells.splice(r - 1, 1); maxR--; }, appendRow: row => { cells[last()] = row.slice(); },
      getRange: (r, c, nr = 1, nc = 1) => { const g = { setNumberFormat: () => g, setFontWeight: () => g,
        setValues: v => { v.forEach((row, i) => { cells[r - 1 + i] = cells[r - 1 + i] || []; row.forEach((x, j) => { cells[r - 1 + i][c - 1 + j] = typeof x === 'string' && x[0] === "'" ? x.slice(1) : x; }); }); return g; },
        getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => ((cells[r - 1 + i] || [])[c - 1 + j]) ?? '')),
        setValue: x => g.setValues([[x]]), getValue: () => g.getValues()[0][0] }; return g; } };
  }
  const ss = { getId: () => 'S1', getUrl: () => 'https://docs.google.com/spreadsheets/d/S1', getSheetByName: n => sheets.find(s => s.getName() === n) || null,
    insertSheet: n => { const s = sheet(n); sheets.push(s); return s; }, getSheets: () => sheets.slice(), deleteSheet: s => sheets.splice(sheets.indexOf(s), 1) };
  sheets.push(sheet('Sheet1'));
  const ctx = {
    HtmlService: { createHtmlOutputFromFile: n => { calls.push(n); return out; }, XFrameOptionsMode: { DEFAULT: 'DEFAULT' } },
    SpreadsheetApp: { create: () => ss, openById: () => ss },
    PropertiesService: { getUserProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    LockService: { getUserLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Session: { getActiveUser: () => ({ getEmail: () => 'a@b.c' }) }, console
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(DIR, 'Kode.gs'), 'utf8'), ctx, { filename: 'Kode.gs' });
  assert.strictEqual(ctx.doGet(), out);
  assert.deepStrictEqual(calls, ['Index']);
  const b = ctx.api_bootstrap();
  assert.strictEqual(b.email, 'a@b.c');
  const { id } = ctx.api_createDataset({ name: 'x', vars: [{ name: 'a', type: 'continuous' }], nRows: 2 });
  ctx.api_appendRows(id, [['1'], ['2']]); ctx.api_finishDataset(id);
  assert.strictEqual(ctx.api_listDatasets().length, 1);
});
