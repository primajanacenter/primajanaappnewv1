// Tests web/backend-web.js: the browser store and the Google Sheets store (against a fake Sheets/Drive REST API).
const test = require('node:test');
const assert = require('node:assert');
const W = require('../web/backend-web.js');

// ---------------------------------------------------------------------------
// Fake Google Sheets + Drive REST API (only what the backend uses)
// ---------------------------------------------------------------------------
function fakeGoogle() {
  const files = {}; let nextSheet = 1; let calls = 0;
  function parseRange(r) {
    const m = /^'((?:[^']|'')+)'!([A-Z]+)(\d+)(?::([A-Z]+)(\d*))?$/.exec(r);
    if (!m) throw new Error('bad range ' + r);
    const col = s => s.split('').reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0);
    return { title: m[1].replace(/''/g, "'"), c1: col(m[3] ? m[2] : 'A'), r1: +m[3], c2: m[4] ? col(m[4]) : null, r2: m[5] ? +m[5] : null };
  }
  function sheetOf(ss, title) { const s = ss.sheets.find(x => x.title === title); if (!s) throw httpErr(400, 'Unable to parse range: ' + title); return s; }
  function httpErr(status, message) { const e = new Error(message); e.status = status; return e; }
  function respond(status, body) { return Promise.resolve({ ok: status < 300, status, text: () => Promise.resolve(JSON.stringify(body)) }); }
  async function fetch(url, opt) {
    calls++;
    assert.match(opt.headers.Authorization, /^Bearer tok/);
    const u = new URL(url), method = opt.method, body = opt.body ? JSON.parse(opt.body) : null;
    try {
      if (u.host === 'www.googleapis.com' && u.pathname === '/drive/v3/files') {
        const list = Object.values(files).filter(f => f.appProperties && f.appProperties.primajanaStats === 'db');
        return respond(200, { files: list.map(f => ({ id: f.id, name: f.title })) });
      }
      let m = /^\/drive\/v3\/files\/(.+)$/.exec(u.pathname);
      if (m && method === 'PATCH') { files[m[1]].appProperties = body.appProperties; return respond(200, {}); }
      if (u.pathname === '/v4/spreadsheets' && method === 'POST') {
        const id = 'SS' + Object.keys(files).length;
        files[id] = { id, title: body.properties.title, sheets: body.sheets.map(s => ({ id: nextSheet++, title: s.properties.title, rows: s.properties.gridProperties.rowCount, cols: s.properties.gridProperties.columnCount, cells: [] })) };
        return respond(200, { spreadsheetId: id });
      }
      m = /^\/v4\/spreadsheets\/([^/:]+)(.*)$/.exec(u.pathname);
      const ss = files[m[1]], rest = decodeURIComponent(m[2]);
      if (rest === '' && method === 'GET') return respond(200, { sheets: ss.sheets.map(s => ({ properties: { sheetId: s.id, title: s.title } })) });
      if (rest === ':batchUpdate') {
        for (const rq of body.requests) {
          if (rq.addSheet) { const p = rq.addSheet.properties; if (ss.sheets.some(s => s.title === p.title)) throw httpErr(400, 'exists'); ss.sheets.push({ id: nextSheet++, title: p.title, rows: p.gridProperties.rowCount, cols: p.gridProperties.columnCount, cells: [] }); }
          else if (rq.deleteSheet) ss.sheets = ss.sheets.filter(s => s.id !== rq.deleteSheet.sheetId);
          else if (rq.deleteDimension) { const r = rq.deleteDimension.range, s = ss.sheets.find(x => x.id === r.sheetId); s.cells.splice(r.startIndex, r.endIndex - r.startIndex); s.rows -= (r.endIndex - r.startIndex); }
          else throw httpErr(400, 'unsupported request');
        }
        return respond(200, {});
      }
      m = /^\/values\/(.+?)(:append)?$/.exec(rest);
      const rg = parseRange(m[1]), sh = sheetOf(ss, rg.title);
      if (m[2]) { // append after last non-empty row
        assert.strictEqual(u.searchParams.get('valueInputOption'), 'RAW');
        let last = sh.cells.length; while (last > 0 && !(sh.cells[last - 1] || []).some(v => v !== '' && v !== undefined)) last--;
        body.values.forEach((row, i) => { if (row.length > sh.cols) throw httpErr(400, 'too many columns'); sh.cells[last + i] = row.slice(); });
        sh.rows = Math.max(sh.rows, last + body.values.length);
        return respond(200, {});
      }
      if (method === 'PUT') {
        assert.strictEqual(u.searchParams.get('valueInputOption'), 'RAW');
        body.values.forEach((row, i) => {
          const r = rg.r1 - 1 + i; if (r >= sh.rows) throw httpErr(400, 'Range exceeds grid limits (rows)');
          sh.cells[r] = sh.cells[r] || [];
          row.forEach((v, j) => { const c = rg.c1 - 1 + j; if (c >= sh.cols) throw httpErr(400, 'Range exceeds grid limits (cols)'); sh.cells[r][c] = v; });
        });
        return respond(200, {});
      }
      if (method === 'GET') {
        const r2 = rg.r2 || sh.cells.length, c2 = rg.c2 || sh.cols, values = [];
        for (let r = rg.r1 - 1; r < Math.min(r2, sh.cells.length); r++) {
          const row = (sh.cells[r] || []).slice(rg.c1 - 1, c2); while (row.length && (row[row.length - 1] === '' || row[row.length - 1] === undefined)) row.pop();
          values.push(row.map(v => v === undefined ? '' : v));
        }
        while (values.length && !values[values.length - 1].length) values.pop();
        return respond(200, { values });
      }
      throw httpErr(400, 'unhandled ' + method + ' ' + url);
    } catch (e) { return respond(e.status || 500, { error: { message: e.message } }); }
  }
  return { fetch, files, calls: () => calls };
}

async function exercise(store) {
  const vars = [{ name: 'usia', type: 'continuous' }, { name: 'kelompok', type: 'nominal', levels: ['A', 'B'] }, { name: 'catatan', type: 'nominal' }];
  const rows = Array.from({ length: 9000 }, (_, i) => [String(20 + (i % 60)), i % 2 ? 'B' : 'A', i === 3 ? '=1+2' : 'x']);
  const { id } = await store.createDataset({ name: 'Survei', vars, nRows: rows.length });
  assert.strictEqual((await store.listDatasets()).length, 0, 'hidden while uploading');
  for (let i = 0; i < rows.length; i += W.CHUNK_ROWS) await store.appendRows(id, rows.slice(i, i + W.CHUNK_ROWS));
  await store.finishDataset(id);
  const list = await store.listDatasets();
  assert.strictEqual(list.length, 1); assert.strictEqual(list[0].nRows, 9000); assert.strictEqual(list[0].name, 'Survei');
  const a = await store.getDataset(id, 0, 4000), b = await store.getDataset(id, 8000, 4000);
  assert.strictEqual(a.total, 9000); assert.strictEqual(a.rows.length, 4000); assert.strictEqual(b.rows.length, 1000);
  assert.deepStrictEqual(a.vars.map(v => v.name), ['usia', 'kelompok', 'catatan']);
  assert.strictEqual(a.rows[3][2], '=1+2', 'formula-like text kept as text');
  assert.deepStrictEqual(b.rows[999], rows[8999]);
  await store.updateVars(id, [{ name: 'usia', type: 'continuous' }, { name: 'kelompok', type: 'ordinal', levels: ['B', 'A'] }, { name: 'catatan', type: 'x' }]);
  const v = (await store.getDataset(id, 0, 1)).vars;
  assert.strictEqual(v[1].type, 'ordinal'); assert.deepStrictEqual(v[1].levels, ['B', 'A']); assert.strictEqual(v[2].type, 'nominal');
  await store.saveAnalyses(id, [{ id: 'a1', type: 'descriptives', options: { note: 'y'.repeat(100000) } }]);
  assert.strictEqual((await store.getAnalyses(id))[0].options.note.length, 100000);
  await store.saveAnalyses(id, []);
  assert.deepStrictEqual(await store.getAnalyses(id), []);
  await store.renameDataset(id, 'Survei final');
  assert.strictEqual((await store.listDatasets())[0].name, 'Survei final');
  await store.setSetting('lang', 'en'); await store.setSetting('lang', 'id'); await store.setSetting('decimal', 'comma');
  assert.deepStrictEqual(await store.getSettings(), { lang: 'id', decimal: 'comma' });
  // second dataset, then delete the first
  const { id: id2 } = await store.createDataset({ name: 'Kedua', vars: [{ name: 'x', type: 'continuous' }], nRows: 2 });
  await store.appendRows(id2, [['1'], ['2']]); await store.finishDataset(id2);
  await store.deleteDataset(id);
  const after = await store.listDatasets();
  assert.deepStrictEqual(after.map(d => d.name), ['Kedua']);
  assert.deepStrictEqual(await store.getAnalyses(id), []);
  await assert.rejects(store.getDataset(id, 0, 10));
  assert.throws(() => store.getDataset('../x', 0, 1));
}

test('LocalStore (memory fallback in Node)', async () => { await exercise(W.LocalStore()); });

test('GoogleStore against a fake Sheets/Drive API', async () => {
  const g = fakeGoogle();
  const store = W.GoogleStore(() => Promise.resolve('tok123'), g.fetch);
  const info = await store.info();
  assert.match(info.dbUrl, /^https:\/\/docs\.google\.com\/spreadsheets\/d\/SS0\/edit$/);
  await exercise(store);
  // a new session finds the same database through its appProperties instead of creating another one
  const store2 = W.GoogleStore(() => Promise.resolve('tok456'), g.fetch);
  assert.deepStrictEqual((await store2.listDatasets()).map(d => d.name), ['Kedua']);
  assert.strictEqual(Object.keys(g.files).length, 1);
  const titles = g.files.SS0.sheets.map(s => s.title);
  assert.ok(['_datasets', '_variables', '_analyses', '_settings'].every(t => titles.includes(t)));
  assert.strictEqual(titles.filter(t => t.startsWith('d_')).length, 1);
});

test('router uses browser storage when signed out', async () => {
  const B = W.createBackend({ clientId: '' });
  assert.strictEqual(B.auth.available, false);
  assert.strictEqual(B.auth.mode(), 'local');
  const boot = await B.api_bootstrap();
  assert.strictEqual(boot.storage, 'local');
  assert.deepStrictEqual(boot.datasets, []);
});

test('column letters', () => {
  assert.deepStrictEqual([1, 26, 27, 52, 702, 703].map(W.colLetter), ['A', 'Z', 'AA', 'AZ', 'ZZ', 'AAA']);
});

test('public auth exposes everything the app calls (sign-in, token for the account server, preload)', () => {
  const B = W.createBackend({ clientId: 'x.apps.googleusercontent.com' });
  for (const k of ['available', 'signedIn', 'email', 'remembered', 'signIn', 'signOut', 'mode', 'getToken', 'preload']) assert.ok(k in B.auth && B.auth[k] !== undefined, 'auth.' + k);
  for (const k of ['signedIn', 'email', 'signIn', 'signOut', 'getToken', 'preload']) assert.strictEqual(typeof B.auth[k], 'function', 'auth.' + k + ' is a function');
  // every auth.<name>( call in App.html must exist on the public auth object
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'App.html'), 'utf8');
  const used = new Set([...src.matchAll(/P\.api\.auth\.([a-zA-Z]+)\(/g)].map(m => m[1]).concat([...src.matchAll(/\ba\.(getToken|signIn|signOut|signedIn|email|preload|remembered)\(/g)].map(m => m[1])));
  for (const k of used) if (['then', 'catch'].indexOf(k) < 0) assert.strictEqual(typeof B.auth[k], 'function', 'App.html calls auth.' + k + '()');
});
