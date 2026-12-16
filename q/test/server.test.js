// Tests for the Primajana Q server (server/Kode.gs) with in-memory stand-ins for the Apps Script services.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

function colIdx(a) { let n = 0; for (const ch of a) n = n * 26 + ch.charCodeAt(0) - 64; return n; }
function makeEnv(fetchMock) {
  const sheets = {};
  function Sheet(name) {
    const data = [];
    const s = {
      name, data,
      getLastRow: () => data.length,
      appendRow: r => { data.push(r.slice()); },
      setFrozenRows() {}, setColumnWidths() {}, clear() { data.length = 0; },
      getRange(a, c, nr, nc) {
        let r0, c0, rows, cols;
        if (typeof a === 'string') {
          const m = /^([A-Z]+)(\d*)(?::([A-Z]+)(\d*))?$/.exec(a);
          c0 = colIdx(m[1]); r0 = m[2] ? +m[2] : 1; const c1 = m[3] ? colIdx(m[3]) : c0; const r1 = m[4] ? +m[4] : (m[2] ? r0 : Math.max(1, data.length));
          rows = r1 - r0 + 1; cols = c1 - c0 + 1;
        } else { r0 = a; c0 = c; rows = nr || 1; cols = nc || 1; }
        const rng = {
          getValues: () => { const out = []; for (let i = 0; i < rows; i++) { const row = []; for (let j = 0; j < cols; j++) { const v = (data[r0 - 1 + i] || [])[c0 - 1 + j]; row.push(v === undefined ? '' : v); } out.push(row); } return out; },
          getValue: () => rng.getValues()[0][0],
          setValues: vals => { vals.forEach((row, i) => { while (data.length < r0 + i) data.push([]); row.forEach((v, j) => { data[r0 - 1 + i][c0 - 1 + j] = v; }); }); return rng; },
          setValue: v => rng.setValues([[v]]), setFormulas: () => rng, setFormula: () => rng, setFontWeight: () => rng, setFontSize: () => rng, setBackground: () => rng, setNumberFormat: () => rng,
          createTextFinder: txt => { let mc = true, ent = false; const f = { matchEntireCell: b => { ent = b; return f; }, matchCase: b => { mc = b; return f; },
            findNext: () => { for (let i = 0; i < data.length; i++) for (let j = c0 - 1; j < c0 - 1 + (typeof a === 'string' && !/\d/.test(a) ? cols : Math.max(cols, 50)); j++) { const v = String((data[i] || [])[j] ?? ''); const x = mc ? v : v.toLowerCase(), y = mc ? txt : String(txt).toLowerCase(); if (ent ? x === y : x.includes(y)) return { getRow: () => i + 1 }; } return null; } }; return f; }
        };
        return rng;
      },
      createTextFinder: txt => s.getRange('A:Z').createTextFinder(txt)
    };
    return s;
  }
  const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = Sheet(n)), setActiveSheet() {} };
  const props = {}, cache = {};
  const ctx = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      base64EncodeWebSafe: s => Buffer.from(typeof s === 'string' ? Buffer.from(s, 'utf8') : Buffer.from(s.map(b => b & 255))).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      base64DecodeWebSafe: s => [...Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')],
      newBlob: bytes => ({ getDataAsString: () => Buffer.from(bytes).toString('utf8') }),
      computeHmacSha256Signature: (v, k) => [...crypto.createHmac('sha256', k).update(v).digest()].map(b => (b > 127 ? b - 256 : b))
    },
    UrlFetchApp: { fetch: fetchMock },
    ContentService: { MimeType: { JSON: 'json', JAVASCRIPT: 'js' }, createTextOutput: s => ({ s, setMimeType() { return this; } }) },
    ScriptApp: { getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/X/exec' }) },
    Logger: { log() {} }, console
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'server', 'Kode.gs'), 'utf8').replace("var CLIENT_ID = '';", "var CLIENT_ID = 'cid.apps.googleusercontent.com';"), ctx);
  ctx.setup();
  const post = (body, params) => JSON.parse(ctx.doPost({ parameter: params || {}, postData: { contents: JSON.stringify(body) } }).s);
  return { ctx, sheets, props, post };
}
const googleOk = (url) => {
  if (/tokeninfo/.test(url)) return { getResponseCode: () => /good/.test(url) ? 200 : 400, getContentText: () => JSON.stringify({ aud: 'cid.apps.googleusercontent.com', email: 'Ani@Gmail.com', email_verified: 'true', sub: '123' }) };
  if (/userinfo/.test(url)) return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ name: 'Ani', picture: 'https://x/p.png' }) };
  if (/forward-target/.test(url)) return { getResponseCode: () => 200, getContentText: () => '{"ok":true}' };
  if (/transactions/.test(url)) return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ data: { status: /bad/.test(url) ? 'unpaid' : 'paid', customer: { email: 'ani@gmail.com' } } }) };
  throw new Error('unexpected ' + url);
};

test('server: login, session, history and activity log', () => {
  const { post, sheets } = makeEnv(googleOk);
  assert.strictEqual(post({ a: 'login', accessToken: 'bad' }).error, 'AUTH_INVALID');
  const r = post({ a: 'login', accessToken: 'good' });
  assert.ok(r.ok && r.session && r.user.email === 'ani@gmail.com' && r.user.plan === 'free' && r.user.name === 'Ani');
  assert.strictEqual(sheets.pengguna.data.length, 2);
  const r2 = post({ a: 'login', accessToken: 'good' });
  assert.strictEqual(sheets.pengguna.data.length, 2, 'no duplicate user');
  assert.strictEqual(sheets.pengguna.data[1][6], 2, 'login count');
  assert.strictEqual(post({ a: 'me', session: r2.session }).user.email, 'ani@gmail.com');
  assert.strictEqual(post({ a: 'me', session: r2.session.slice(0, -2) + 'xx' }).error, 'SESSION_INVALID');
  assert.ok(post({ a: 'log', session: r2.session, type: 'upload', detail: 'survei.csv 120 baris' }).ok);
  assert.strictEqual(post({ a: 'log', session: r2.session, type: 'evil' }).error, 'type');
  const h = post({ a: 'history', session: r2.session });
  assert.ok(h.items.length >= 3 && h.items[0].type === 'upload');
});

test('server: Mayar webhook extends premium once, verifies with the API and rejects bad keys', () => {
  const env = makeEnv(googleOk), { post, sheets, props } = env;
  const s = post({ a: 'login', accessToken: 'good' }).session;
  const key = props.WEBHOOK_KEY;
  const pay = (id, amount, extra) => post({ event: 'payment.received', data: Object.assign({ id, status: true, customerEmail: 'ANI@gmail.com', customerName: 'Ani', amount, productName: 'Primajana Q Premium' }, extra || {}) }, { a: 'mayar', key });
  assert.strictEqual(post({ event: 'payment.received', data: { id: 'x' } }, { a: 'mayar', key: 'nope' }).error, 'KEY');
  assert.strictEqual(pay('t1', 99000).status, 'diterapkan');
  assert.ok(pay('t1', 99000).duplicate, 'idempotent');
  let u = post({ a: 'me', session: s }).user;
  assert.strictEqual(u.plan, 'premium');
  const d1 = new Date(u.premiumUntil), exp = new Date(); exp.setMonth(exp.getMonth() + 3);
  assert.ok(Math.abs(d1 - exp) < 5 * 60e3, '3 months from now');
  pay('t2', 39000); u = post({ a: 'me', session: s }).user;
  const exp2 = new Date(d1); exp2.setMonth(exp2.getMonth() + 1);
  assert.ok(Math.abs(new Date(u.premiumUntil) - exp2) < 5 * 60e3, 'stacked month');
  assert.strictEqual(pay('t3', 12345).status, 'perlu dicek', 'unknown plan');
  props.MAYAR_API_KEY = 'k';
  const r4 = pay('t4', 39000); assert.strictEqual(r4.status, 'diterapkan', JSON.stringify(sheets.pembayaran.data[sheets.pembayaran.data.length - 1]));
  assert.strictEqual(pay('bad5', 39000).status, 'perlu dicek', 'API says unpaid');
  assert.strictEqual(sheets.pembayaran.data.filter(r => r[9] === 'diterapkan').length, 3);
  delete props.MAYAR_API_KEY;
  // payment before registration creates the account
  assert.strictEqual(post({ event: 'payment.received', data: { id: 't6', status: true, customerEmail: 'budi@x.id', amount: 319000 } }, { a: 'mayar', key }).status, 'diterapkan');
  assert.ok(sheets.pengguna.data.some(r => r[0] === 'budi@x.id' && r[7] === 'premium'));
  const pl = post({ a: 'plans' });
  assert.deepStrictEqual(pl.plans.map(p => p.code), ['q1', 'q3', 'q6', 'q12']);
  assert.strictEqual(post({ a: 'history', session: s }).payments.length, 5);
});

test('server: payments for other products are forwarded (one Mayar webhook for several apps)', () => {
  const { post, sheets, props } = makeEnv(googleOk), key = props.WEBHOOK_KEY;
  const stats = { event: 'payment.received', data: { id: 's1', status: true, customerEmail: 'c@x.id', amount: 30000, productName: 'Primajana Stats Premium 1 bulan' } };
  assert.strictEqual(post(stats, { a: 'mayar', key }).status, 'perlu dicek', 'without FORWARD_URL it is kept for checking');
  props.FORWARD_URL = 'https://script.google.com/macros/s/forward-target/exec?a=mayar&key=abc';
  stats.data.id = 's2';
  assert.strictEqual(post(stats, { a: 'mayar', key }).forwarded, 200);
  assert.strictEqual(sheets.pembayaran.data[sheets.pembayaran.data.length - 1][9], 'diteruskan');
  assert.ok(!sheets.pengguna.data.some(r => r[0] === 'c@x.id' && r[7] === 'premium'), 'no Primajana Q premium for a Stats purchase');
  const own = { event: 'payment.received', data: { id: 'q1', status: true, customerEmail: 'c@x.id', amount: 39000, productName: 'Primajana Q Premium 1 bulan' } };
  assert.strictEqual(post(own, { a: 'mayar', key }).status, 'diterapkan', 'own products are never forwarded');
});

test('server: public counters still work', () => {
  const { ctx } = makeEnv(googleOk);
  const hit = JSON.parse(ctx.doGet({ parameter: { a: 'hit', type: 'visit', vid: 'abcdefgh12', lang: 'id', v: '4.2.0' } }).s);
  assert.ok(hit.ok);
  const st = JSON.parse(ctx.doGet({ parameter: { a: 'stats' } }).s);
  assert.strictEqual(st.visits, 1); assert.strictEqual(st.visitors, 1);
});
