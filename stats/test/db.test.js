// Tests the Apps Script server code (Code.js + Db.js) against an in-memory mock of SpreadsheetApp.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeSheet(name) {
  const sh = { name, cells: [], maxRows: 1000, maxCols: 26, frozen: 0 };
  const lastRow = () => { for (let r = sh.cells.length - 1; r >= 0; r--) if (sh.cells[r] && sh.cells[r].some(v => v !== '' && v !== undefined)) return r + 1; return 0; };
  const api = {
    getName: () => name,
    getLastRow: lastRow,
    getMaxRows: () => sh.maxRows,
    getMaxColumns: () => sh.maxCols,
    deleteColumns: (c, n) => { sh.maxCols -= n; sh.cells.forEach(r => r && r.splice(c - 1, n)); },
    insertColumnsAfter: (c, n) => { sh.maxCols += n; },
    deleteRows: (r, n) => { sh.maxRows -= n; sh.cells.splice(r - 1, n); },
    insertRowsAfter: (r, n) => { sh.maxRows += n; },
    deleteRow: r => { sh.cells.splice(r - 1, 1); sh.maxRows--; },
    setFrozenRows: n => { sh.frozen = n; },
    appendRow: row => { const r = lastRow(); if (r + 1 > sh.maxRows) sh.maxRows = r + 1; sh.cells[r] = row.slice(); },
    getRange: (r, c, nr, nc) => {
      nr = nr || 1; nc = nc || 1;
      if (r + nr - 1 > sh.maxRows || c + nc - 1 > sh.maxCols) throw new Error(`Range out of bounds ${name} r${r}+${nr} c${c}+${nc} (max ${sh.maxRows}x${sh.maxCols})`);
      const range = {
        setValues: vals => { assert.strictEqual(vals.length, nr); vals.forEach((row, i) => { assert.strictEqual(row.length, nc); sh.cells[r - 1 + i] = sh.cells[r - 1 + i] || []; row.forEach((v, j) => { sh.cells[r - 1 + i][c - 1 + j] = typeof v === 'string' && v[0] === "'" ? v.slice(1) : v; }); }); return range; },
        getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const row = sh.cells[r - 1 + i]; const v = row ? row[c - 1 + j] : undefined; return v === undefined ? '' : v; })),
        setValue: v => range.setValues([[v]]),
        getValue: () => range.getValues()[0][0],
        setNumberFormat: () => range,
        setFontWeight: () => range
      };
      return range;
    }
  };
  return api;
}

function makeEnv() {
  const files = {};
  let props = {};
  const SpreadsheetApp = {
    create: (title) => {
      const id = 'ss' + Object.keys(files).length;
      const sheets = [makeSheet('Sheet1')];
      const ss = {
        getId: () => id, getUrl: () => 'https://docs.google.com/spreadsheets/d/' + id,
        getSheetByName: n => sheets.find(s => s.getName() === n) || null,
        insertSheet: n => { const s = makeSheet(n); sheets.push(s); return s; },
        getSheets: () => sheets.slice(),
        deleteSheet: s => { sheets.splice(sheets.indexOf(s), 1); }
      };
      files[id] = ss; return ss;
    },
    openById: id => { if (!files[id]) throw new Error('not found'); return files[id]; }
  };
  const ctx = {
    SpreadsheetApp,
    PropertiesService: { getUserProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    LockService: { getUserLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    Session: { getActiveUser: () => ({ getEmail: () => 'peneliti@example.com' }) },
    HtmlService: {}, console
  };
  vm.createContext(ctx);
  for (const f of ['Db.js', 'Code.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx, { filename: f });
  return { ctx, files };
}
const plain = x => JSON.parse(JSON.stringify(x));

test('bootstrap creates the database spreadsheet once', () => {
  const { ctx, files } = makeEnv();
  const b = ctx.api_bootstrap();
  assert.strictEqual(b.email, 'peneliti@example.com');
  assert.deepStrictEqual(plain(b.datasets), []);
  ctx.api_bootstrap();
  assert.strictEqual(Object.keys(files).length, 1);
  const names = files.ss0.getSheets().map(s => s.getName()).sort();
  assert.deepStrictEqual(names, ['_analyses', '_datasets', '_settings', '_variables']);
});

test('dataset upload in chunks, read back, variables, analyses, delete', () => {
  const { ctx } = makeEnv();
  ctx.api_bootstrap();
  const vars = [{ name: 'usia', type: 'continuous' }, { name: 'sex', type: 'nominal', levels: ['L', 'P'] }, { name: 'catatan', type: 'nominal' }];
  const rows = Array.from({ length: 2500 }, (_, i) => [String(20 + i % 50), i % 2 ? 'P' : 'L', i === 7 ? '=HYPERLINK("x")' : 'ok']);
  const { id } = ctx.api_createDataset({ name: 'Survei 2026', vars, nRows: rows.length });
  assert.match(id, /^[a-z0-9]{6,24}$/);
  assert.strictEqual(plain(ctx.api_listDatasets()).length, 0, 'not listed while uploading');
  for (let i = 0; i < rows.length; i += 1000) ctx.api_appendRows(id, rows.slice(i, i + 1000));
  ctx.api_finishDataset(id);
  const list = plain(ctx.api_listDatasets());
  assert.strictEqual(list.length, 1);
  assert.strictEqual(list[0].nRows, 2500);
  const first = plain(ctx.api_getDataset(id, 0, 1000));
  assert.strictEqual(first.total, 2500);
  assert.strictEqual(first.rows.length, 1000);
  assert.deepStrictEqual(first.vars.map(v => v.name), ['usia', 'sex', 'catatan']);
  assert.strictEqual(first.rows[7][2], '=HYPERLINK("x")', 'formula-like text stored as text');
  const last = plain(ctx.api_getDataset(id, 2000, 1000));
  assert.strictEqual(last.rows.length, 500);
  assert.deepStrictEqual(last.rows[499], rows[2499]);

  ctx.api_updateVars(id, [{ name: 'usia', type: 'continuous' }, { name: 'sex', type: 'ordinal', levels: ['P', 'L'] }, { name: 'catatan', type: 'bogus' }]);
  const v2 = plain(ctx.api_getDataset(id, 0, 10)).vars;
  assert.strictEqual(v2[1].type, 'ordinal'); assert.deepStrictEqual(v2[1].levels, ['P', 'L']); assert.strictEqual(v2[2].type, 'nominal');

  const big = { note: 'x'.repeat(120000) };   // forces chunked JSON storage across cells
  ctx.api_saveAnalyses(id, [{ id: 'a1', type: 'descriptives', options: big, custom: { title: 'Judul saya', charts: { 0: { palette: 'gray' } } } }, { id: 'a2', type: 'km', options: { time: 't' } }]);
  const an = plain(ctx.api_getAnalyses(id));
  assert.strictEqual(an.length, 2); assert.strictEqual(an[0].options.note.length, 120000);
  assert.strictEqual(an[0].custom.title, 'Judul saya'); assert.strictEqual(an[0].custom.charts['0'].palette, 'gray');
  ctx.api_saveAnalyses(id, [{ id: 'a2', type: 'km', options: {} }]);
  assert.strictEqual(plain(ctx.api_getAnalyses(id)).length, 1);

  ctx.api_renameDataset(id, 'Survei final');
  assert.strictEqual(plain(ctx.api_listDatasets())[0].name, 'Survei final');
  ctx.api_setSetting('lang', 'en'); ctx.api_setSetting('lang', 'id');
  assert.strictEqual(plain(ctx.api_bootstrap()).settings.lang, 'id');

  ctx.api_deleteDataset(id);
  assert.strictEqual(plain(ctx.api_listDatasets()).length, 0);
  assert.deepStrictEqual(plain(ctx.api_getAnalyses(id)), []);
});

test('rejects invalid ids', () => {
  const { ctx } = makeEnv();
  ctx.api_bootstrap();
  assert.throws(() => ctx.api_getDataset('../_settings', 0, 10));
  assert.throws(() => ctx.api_deleteDataset('d_x!'));
});
