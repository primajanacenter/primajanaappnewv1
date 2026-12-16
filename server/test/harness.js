// Simulasi layanan Google Apps Script + API Mayar untuk menguji server di Node.js (tanpa akun Google).
// Dipakai oleh test/run.js. Tidak perlu di-upload ke Apps Script.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');

class Sheet {
  constructor(n) { this.name = n; this.rows = []; this.maxRows = 1000; this.maxCols = 26; }
  getName() { return this.name; }
  getLastRow() { return this.rows.length; }
  getMaxRows() { return this.maxRows; }
  getMaxColumns() { return this.maxCols; }
  insertColumnsAfter(a, n) { this.maxCols += n; }
  appendRow(r) { this.rows.push(r.map(norm)); }
  getDataRange() { const w = this.rows.reduce((m, r) => Math.max(m, r.length), 0); return this.getRange(1, 1, this.rows.length, w); }
  getRange(r, c, nr = 1, nc = 1) {
    if (typeof r === 'string') return { setNumberFormat() { return this; } };
    const sh = this;
    const rng = {
      getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = sh.rows[r - 1 + i] || []; out.push(Array.from({ length: nc }, (_, j) => row[c - 1 + j] === undefined ? '' : row[c - 1 + j])); } return out; },
      setValues(v) { for (let i = 0; i < nr; i++) { sh.rows[r - 1 + i] = sh.rows[r - 1 + i] || []; for (let j = 0; j < nc; j++) sh.rows[r - 1 + i][c - 1 + j] = norm(v[i][j]); } return rng; },
      getValue() { return (sh.rows[r - 1] || [])[c - 1] ?? ''; }, setValue(v) { sh.rows[r - 1] = sh.rows[r - 1] || []; sh.rows[r - 1][c - 1] = norm(v); return rng; },
      setFontWeight() { return rng; }, setBackground() { return rng; }, setFontColor() { return rng; }, setNumberFormat() { return rng; }, setFormulas() { return rng; }, setFormula() { return rng; },
      createTextFinder(t) {
        let exact = false;
        const tf = {
          matchEntireCell(x) { exact = x; return tf; }, matchCase() { return tf; },
          findAll() { const res = []; for (let i = 0; i < nr; i++) { const v = String((sh.rows[r - 1 + i] || [])[c - 1] ?? ''); if (exact ? v === String(t) : v.includes(String(t))) res.push({ getRow: () => r + i }); } return res; },
          findNext() { return tf.findAll()[0] || null; }
        };
        return tf;
      }
    };
    return rng;
  }
  setFrozenRows() {}
  deleteRow(r) { this.rows.splice(r - 1, 1); }
  setName(n) { this.name = n; return this; }
  clear() { this.rows = []; }
}
function norm(v) {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'string' && v.startsWith("'")) return v.slice(1);
  return v === '' ? '' : String(v);
}

function create(opts = {}) {
  const sheets = {};
  const ss = { getId: () => 'SS1', getUrl: () => 'https://docs/SS1', getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = new Sheet(n)), getSheets: () => Object.values(sheets), deleteSheet: s => { delete sheets[s.name]; } };
  const props = Object.assign({
    SPREADSHEET_ID: 'SS1', GOOGLE_CLIENT_ID: 'client-1.apps.googleusercontent.com,client-stats.apps.googleusercontent.com', SUPERADMIN_EMAILS: 'owner@primajana.com',
    APP_BASE_URL: 'https://primajana.com', WEBAPP_URL: 'https://script.google.com/macros/s/X/exec', MAYAR_API_KEY: 'test-key', MAYAR_BASE_URL: 'https://api.mayar.io',
    WEBHOOK_TOKEN: 'tok_abcdefghijklmnopqrstuvwxyz123456', FCM_PROJECT_ID: 'pj', FCM_SERVICE_ACCOUNT: JSON.stringify({ private_key: 'k', client_email: 'sa@x' })
  }, opts.props || {});
  const cache = {};
  const drive = { files: {}, folders: {}, seq: 0 };
  const mail = [];
  const pushes = [];
  // ---- Mayar palsu ----
  const mayar = { payments: {}, trx: {}, members: {}, seq: 0, calls: [] };
  const googleTokens = {};   // id_token / access_token → klaim
  function reply(code, obj) { return { getResponseCode: () => code, getContentText: () => JSON.stringify(obj) }; }
  function mayarMock(url, o) {
    const [p, qs] = url.split('/hl/v2')[1].split('?');
    const q = Object.fromEntries(new URLSearchParams(qs || ''));
    const method = String(o.method || 'get').toLowerCase();
    const body = o.payload ? JSON.parse(o.payload) : null;
    mayar.calls.push({ method, p, q, body });
    if ((o.headers || {}).Authorization !== 'Bearer test-key') return reply(401, { statusCode: 401, messages: 'Unauthorized' });
    if (method === 'post' && p === '/payments/create') {
      const id = 'pr_' + (++mayar.seq), tid = 'tx_' + mayar.seq;
      mayar.payments[id] = { id, transactionId: tid, status: 'unpaid', amount: body.amount, body };
      mayar.trx[tid] = { id: tid, status: 'unpaid', amount: body.amount, customer: { email: body.email }, paymentLink: { id } };
      return reply(200, { statusCode: 200, messages: 'success', data: { id, transactionId: tid, link: 'https://sandbox.myr.id/pl/' + id } });
    }
    let m = p.match(/^\/payments\/(.+)$/);
    if (method === 'get' && m) { const x = mayar.payments[decodeURIComponent(m[1])]; return x ? reply(200, { statusCode: 200, data: { id: x.id, status: x.status, amount: x.amount, transactions: [] } }) : reply(404, { statusCode: 404 }); }
    m = p.match(/^\/transactions\/(.+)$/);
    if (method === 'get' && m) { const x = mayar.trx[decodeURIComponent(m[1])]; return x ? reply(200, { statusCode: 200, data: x }) : reply(404, { statusCode: 404, messages: 'not found' }); }
    if (method === 'get' && p === '/transactions') {
      const list = Object.values(mayar.trx).filter(t => t.status === 'paid' && t.listed);
      return reply(200, { statusCode: 200, data: list.map(t => Object.assign({ paymentLinkId: t.paymentLink && t.paymentLink.id, createdAt: Date.now() }, t)), hasMore: false });
    }
    if (method === 'get' && p === '/memberships/members') {
      const list = Object.values(mayar.members).filter(x => x.productId === q.productId && (!q.searchTerm || x.customer.email === q.searchTerm));
      return reply(200, { statusCode: 200, data: list, hasMore: false });
    }
    m = p.match(/^\/memberships\/members\/(.+)$/);
    if (method === 'get' && m) { const x = Object.values(mayar.members).find(y => y.memberId === decodeURIComponent(m[1])); return x ? reply(200, { statusCode: 200, data: x }) : reply(404, {}); }
    if (p === '/webhooks/update' || p === '/webhooks/test') return reply(200, { statusCode: 200, messages: 'success' });
    if (p === '/products') return reply(200, { statusCode: 200, data: [{ id: 'prod-q', name: 'Primajana Q', type: 'membership', amount: 39000, link: 'x' }], hasMore: false });
    return reply(404, { statusCode: 404, messages: 'unknown ' + p });
  }
  function fetch(url, o = {}) {
    if (/tokeninfo\?id_token=/.test(url) || /tokeninfo\?access_token=/.test(url)) {
      const t = decodeURIComponent(url.split('=')[1]);
      const c = googleTokens[t];
      return c ? reply(200, c) : reply(400, { error: 'invalid' });
    }
    if (/oauth2\/v3\/userinfo/.test(url)) return reply(200, { name: 'Pengguna Stats', picture: '' });
    if (/oauth2\.googleapis\.com\/token/.test(url)) return reply(200, { access_token: 'AT' });
    if (/api\.mayar\./.test(url)) return mayarMock(url, o);
    return reply(404, {});
  }
  const triggers = [];
  const g = {
    console: { log() {}, warn() {}, error: (...a) => { if (process.env.DEBUG) console.error(...a); } },
    JSON, Math, Date, Number, String, Object, Array, Boolean, RegExp, Error, isNaN, parseInt, parseFloat, encodeURIComponent, decodeURIComponent, URLSearchParams,
    SpreadsheetApp: { openById: () => ss, getActiveSpreadsheet: () => ss, create: () => ss, flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (props[k] === undefined ? null : props[k]), setProperty: (k, v) => { props[k] = String(v); }, getProperties: () => Object.assign({}, props), deleteProperty: k => { delete props[k]; } }) },
    CacheService: { getScriptCache: () => ({
      get: k => (cache[k] && cache[k].exp > Date.now() ? cache[k].v : null),
      put: (k, v, s) => { if (String(v).length > 100000) throw new Error('Argument too large'); cache[k] = { v: String(v), exp: Date.now() + (s || 600) * 1000 }; },
      putAll: (m, s) => { Object.keys(m).forEach(k => { cache[k] = { v: String(m[k]), exp: Date.now() + (s || 600) * 1000 }; }); },
      getAll: ks => { const o = {}; ks.forEach(k => { if (cache[k] && cache[k].exp > Date.now()) o[k] = cache[k].v; }); return o; },
      remove: k => { delete cache[k]; }
    }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, s) => Array.from(crypto.createHash('sha256').update(String(s), 'utf8').digest()).map(b => (b > 127 ? b - 256 : b)),
      computeHmacSha256Signature: (v, k) => Array.from(crypto.createHmac('sha256', k).update(v).digest()).map(b => (b > 127 ? b - 256 : b)),
      computeRsaSha256Signature: () => [1, 2, 3],
      base64Encode: b => Buffer.from(typeof b === 'string' ? b : b.map(x => x & 255)).toString('base64'),
      base64EncodeWebSafe: b => Buffer.from(typeof b === 'string' ? b : b.map(x => x & 255)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      base64Decode: s => Array.from(Buffer.from(s, 'base64')),
      base64DecodeWebSafe: s => Array.from(Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64')),
      newBlob: (data, mime, name) => {
        const buf = Array.isArray(data) ? Buffer.from(data.map(x => x & 255)) : Buffer.from(String(data), 'utf8');
        const blob = { getDataAsString: () => buf.toString('utf8'), getName: () => name, getBytes: () => Array.from(buf), setContentType() { return blob; }, mime, name };
        return blob;
      },
      getUuid: () => crypto.randomUUID(),
      sleep() {},
      unzip: blob => {
        const tmp = require('os').tmpdir() + '/pj-' + Date.now() + '.zip';
        fs.writeFileSync(tmp, Buffer.from(blob.getBytes()));
        const out = require('child_process').execFileSync('python3', ['-I', '-c', 'import zipfile,json,base64,sys;z=zipfile.ZipFile(sys.argv[1]);print(json.dumps({n:base64.b64encode(z.read(n)).decode() for n in z.namelist()}))', tmp], { maxBuffer: 1 << 28 });
        const m = JSON.parse(out.toString());
        return Object.keys(m).map(n => g.Utilities.newBlob(Array.from(Buffer.from(m[n], 'base64')), 'application/octet-stream', n));
      },
      formatDate(d, tz, fmt) {
        const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
        const wd = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[p.weekday];
        const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+p.month - 1];
        return fmt.replace('yyyy', p.year).replace('yy', p.year.slice(2)).replace('MMM', mon).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute).replace(/\bu\b/, wd);
      }
    },
    DriveApp: (() => {
      function folder(id, name) {
        const f = drive.folders[id] = drive.folders[id] || { id, name, children: {} };
        return {
          getId: () => id, getUrl: () => 'https://drive/' + id,
          createFile: blob => { const fid = 'FILE' + (++drive.seq); drive.files[fid] = { text: blob.getDataAsString(), bytes: blob.getBytes(), name: blob.getName ? blob.getName() : blob.name, folder: id };
            return { getId: () => fid, setSharing() {}, moveTo() {} }; },
          getFoldersByName: n => { const kid = f.children[n]; let used = false; return { hasNext: () => Boolean(kid) && !used, next: () => { used = true; return folder(kid, n); } }; },
          createFolder: n => { const kid = 'FOLD' + (++drive.seq); f.children[n] = kid; return folder(kid, n); }
        };
      }
      return {
        Access: { ANYONE_WITH_LINK: 1 }, Permission: { VIEW: 1 },
        createFolder: n => folder('FOLD' + (++drive.seq), n),
        getFolderById: id => folder(id),
        getFileById: id => ({ getBlob: () => g.Utilities.newBlob(drive.files[id].bytes || drive.files[id].text, 'text/plain', drive.files[id].name) })
      };
    })(),
    MailApp: { sendEmail: m => mail.push(m), getRemainingDailyQuota: () => 100 },
    ContentService: { MimeType: { JSON: 'json', JAVASCRIPT: 'js' }, createTextOutput: t => ({ text: t, setMimeType() { return this; } }) },
    HtmlService: { createHtmlOutput: h => ({ html: h, setTitle() { return this; } }) },
    ScriptApp: { getProjectTriggers: () => triggers, deleteTrigger: t => { triggers.splice(triggers.indexOf(t), 1); }, getService: () => ({ getUrl: () => props.WEBAPP_URL }),
      newTrigger: h => { const b = { timeBased: () => b, everyMinutes: () => b, everyHours: () => b, everyDays: () => b, atHour: () => b, onMonthDay: () => b, inTimezone: () => b, create: () => triggers.push({ getHandlerFunction: () => h }) }; return b; } },
    UrlFetchApp: {
      fetch,
      fetchAll: rs => rs.map(r => { if (/fcm\.googleapis/.test(r.url)) { pushes.push(JSON.parse(r.payload)); return reply(200, {}); } return fetch(r.url, r); })
    },
    Logger: { log: (...a) => { if (process.env.DEBUG) console.log(...a); } },
    Session: { getScriptTimeZone: () => 'Asia/Jakarta' },
    AnalyticsData: {}
  };
  vm.createContext(g);
  const dir = path.join(__dirname, '..');
  fs.readdirSync(dir).filter(f => f.endsWith('.gs')).sort().forEach(f => { vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), g, { filename: f }); });

  // Helper panggilan HTTP palsu
  function post(body, params = {}) {
    const res = g.doPost({ parameter: params, postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } });
    return JSON.parse(res.text.replace(/^[\w$]+\(|\);$/g, ''));
  }
  function call(action, payload, token) {
    const r = post({ action, payload: payload || {}, token: token || null });
    if (!r.ok) { const e = new Error(action + ': ' + (r.error && r.error.message) + ' [' + (r.error && r.error.code) + ']'); e.code = r.error && r.error.code; throw e; }
    return r.data;
  }
  function mentor(action, data, token) {
    const r = post({ action: 'mentor.' + action, data: data || {}, token });
    if (!r.ok) { const e = new Error('mentor.' + action + ': ' + r.error.message + ' [' + r.error.code + ']'); e.code = r.error.code; throw e; }
    return r.data;
  }
  function webhook(event, data, token) {
    return post({ event, data }, { hook: 'mayar', token: token || props.WEBHOOK_TOKEN });
  }
  function googleLogin(email, name) {
    const tok = 'h.' + crypto.randomBytes(6).toString('hex') + '.s';
    googleTokens[tok] = { aud: 'client-1.apps.googleusercontent.com', iss: 'https://accounts.google.com', exp: Math.floor(Date.now() / 1000) + 3000, email, email_verified: 'true', name: name || email.split('@')[0], picture: '', sub: 'sub-' + email };
    return call('authGoogle', { idToken: tok });
  }
  function rows(name) { const sh = sheets[name]; if (!sh) return []; const h = sh.rows[0]; return sh.rows.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); }
  return { g, props, sheets, cache, drive, mail, pushes, mayar, googleTokens, post, call, mentor, webhook, googleLogin, rows };
}

module.exports = { create };
