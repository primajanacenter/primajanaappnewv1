/*
 * Dompetku - penyimpanan lokal terenkripsi, sinkronisasi, dan sesi
 * Copyright (c) 2026 Rita Primayuni. Hak cipta dilindungi.
 *
 * Salinan data di perangkat dienkripsi (AES-GCM) dengan kunci yang diturunkan dari PIN.
 * Perubahan masuk ke antrean dulu, lalu dikirim ke Apps Script saat ada internet.
 */
import { API_URL } from './config.js';

const COLS = ['tx', 'accounts', 'cats', 'budgets', 'debts', 'goals', 'bills', 'assets', 'settings'];
export const S = { db: null, rev: -1, queue: [], files: [], token: '', status: '', busy: false };
let key = null,
  salt = null,
  secret = '',
  again = false,
  writes = Promise.resolve(),
  listener = () => {};
export const onChange = (f) => (listener = f);

/* ---------- IndexedDB ---------- */
const idb = new Promise((ok, no) => {
  const r = indexedDB.open('dompetku', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
async function kv(mode, fn) {
  const t = (await idb).transaction('kv', mode),
    r = fn(t.objectStore('kv'));
  return new Promise((ok, no) => {
    t.oncomplete = () => ok(r.result);
    t.onerror = t.onabort = () => no(t.error);
  });
}
const get = (k) => kv('readonly', (s) => s.get(k));
const set = (k, v) => kv('readwrite', (s) => s.put(v, k));
const drop = (k) => kv('readwrite', (s) => s.delete(k));

/* ---------- Enkripsi ---------- */
async function derive(pin, s) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: s, iterations: 400000 },
    raw,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
async function seal(k, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return {
    iv,
    data: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(obj))),
  };
}
const open = async (k, box) =>
  JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.iv }, k, box.data)));

/** Menyimpan keadaan sekarang ke perangkat. Penulisan diantre supaya urutannya benar. */
function persist() {
  if (!key) return writes;
  const k = key,
    s = salt,
    pending = S.queue.length + S.files.length;
  const state = JSON.parse(JSON.stringify({ db: S.db, rev: S.rev, queue: S.queue, files: S.files }));
  writes = writes.catch(() => {}).then(async () => set('vault', { salt: s, pending, box: await seal(k, state) }));
  writes.catch(() => {
    S.status = 'penuh';
    listener();
  });
  return writes;
}

/* ---------- Server ---------- */
export const apiUrl = () => API_URL || localStorage.getItem('dompetku-url') || '';
export const validUrl = (u) => /^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(u);
const fail = (code, msg) => Object.assign(new Error(msg), { code });

async function api(action, body = {}) {
  const c = new AbortController(),
    t = setTimeout(() => c.abort(), 60000);
  let r;
  try {
    // text/plain menghindari pemeriksaan CORS awal yang tidak didukung Apps Script.
    const res = await fetch(apiUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, ...body }),
      signal: c.signal,
    });
    r = JSON.parse(await res.text());
  } catch {
    throw fail(
      'NET',
      navigator.onLine ? 'Server tidak bisa dihubungi. Periksa URL dan izin akses Web App.' : 'Tidak ada internet.',
    );
  } finally {
    clearTimeout(t);
  }
  if (!r.ok) throw fail(r.code, r.msg);
  return r;
}

async function login(pin) {
  const r = await api('login', { pin, device: localStorage.getItem('dompetku-device') || '' });
  localStorage.setItem('dompetku-device', r.device);
  S.token = r.token;
  secret = pin;
}
/** Masuk lagi di belakang layar selama aplikasi terbuka. PIN hanya ada di memori dan hilang saat dikunci. */
async function ensure() {
  if (S.token) return false;
  if (!secret) throw fail('PIN', 'PIN sudah diganti di perangkat lain. Masukkan PIN baru.');
  await login(secret).catch((e) => {
    if (e.code === 'PIN') secret = '';
    throw e;
  });
  return true;
}

/* ---------- Buka dan kunci ---------- */
/**
 * Membuka aplikasi dengan PIN. Bila ada salinan lokal, data langsung tampil lalu disegarkan di belakang.
 * S.status 'pin' berarti PIN sudah diganti di perangkat lain dan PIN baru perlu dimasukkan.
 */
export async function unlock(pin) {
  if (S.status === 'pin' && S.db) {
    await login(pin);
    await rekey(pin);
    S.status = '';
    sync(true);
    return;
  }
  const v = await get('vault');
  if (v) {
    const k = await derive(pin, v.salt);
    const d = await open(k, v.box).catch(() => null);
    if (d) {
      key = k;
      salt = v.salt;
      Object.assign(S, d, { token: '', status: '' });
      secret = pin;
      sync(true);
      return;
    }
  }
  await login(pin);
  if (v?.pending)
    throw fail('LAMA', `Masukkan PIN lama dulu. Ada ${v.pending} perubahan yang belum terkirim di perangkat ini.`);
  const r = await api('sync', { token: S.token, ops: [], full: true });
  Object.assign(S, { db: fromServer(r.data), rev: r.rev, queue: [], files: [], status: '' });
  await rekey(pin);
}
async function rekey(pin) {
  await writes.catch(() => {});
  const old = key;
  salt = crypto.getRandomValues(new Uint8Array(16));
  const next = await derive(pin, salt);
  for (const id of S.files) {
    const box = old && (await get('f:' + id));
    if (box) await set('f:' + id, await seal(next, await open(old, box)));
  }
  key = next;
  await persist();
}
export async function lock() {
  await writes.catch(() => {});
  key = salt = null;
  secret = '';
  Object.assign(S, { db: null, rev: -1, queue: [], files: [], token: '', status: '' });
}
export async function changePin(old, pin) {
  await ensure();
  S.token = (await api('pin', { token: S.token, old, pin })).token;
  secret = pin;
  await rekey(pin);
}
export async function forget() {
  if (S.token) await api('logout', { token: S.token }).catch(() => {});
  await lock();
  await kv('readwrite', (s) => s.clear());
  localStorage.removeItem('dompetku-device');
}

/* ---------- Perubahan data ---------- */
const rows = (db, c) =>
  c === 'budgets'
    ? Object.entries(db.budgets).map(([id, n]) => ({ id, n }))
    : c === 'settings'
      ? [{ id: 'gold', v: db.gold }]
      : db[c];
const same = (a, b) => {
  const f = (o) =>
    JSON.stringify(
      Object.keys(o)
        .sort()
        .map((k) => [k, o[k]]),
    );
  return f(a) === f(b);
};
export const clone = (o) => JSON.parse(JSON.stringify(o));

/** Daftar perubahan untuk mengubah data a menjadi data b. */
export function diff(a, b) {
  const ops = [];
  for (const c of COLS) {
    const old = new Map(rows(a, c).map((r) => [r.id, r]));
    for (const r of rows(b, c)) {
      const o = old.get(r.id);
      if (!o || !same(o, r)) ops.push({ c, id: r.id, row: clone(r) });
      old.delete(r.id);
    }
    for (const id of old.keys()) ops.push({ c, id, del: 1 });
  }
  return ops;
}
export function apply(db, ops) {
  for (const { c, id, row, del } of ops) {
    if (c === 'budgets') {
      if (del) delete db.budgets[id];
      else db.budgets[id] = row.n;
    } else if (c === 'settings') db.gold = del ? 0 : row.v;
    else {
      const i = db[c].findIndex((x) => x.id === id);
      if (del) {
        if (i >= 0) db[c].splice(i, 1);
      } else if (i >= 0) db[c][i] = clone(row);
      else db[c].push(clone(row));
    }
  }
}
function fromServer(d) {
  return {
    ...d,
    budgets: Object.fromEntries(d.budgets.filter((b) => b.n > 0).map((b) => [b.id, b.n])),
    gold: d.settings.find((s) => s.id === 'gold')?.v || 0,
    settings: undefined,
  };
}

export function commit(ops) {
  for (const o of ops) {
    S.queue = S.queue.filter((q) => q.c !== o.c || q.id !== o.id);
    S.queue.push(o);
  }
  persist();
  sync();
}

/** Mengirim antrean lalu mengambil data terbaru bila perlu. Aman diulang karena tiap baris punya id tetap. */
export async function sync(full = false) {
  if (!S.db || S.status === 'pin') return;
  if (S.busy) {
    again = again || (full ? 'full' : 'ya');
    return;
  }
  S.busy = true;
  let fresh = false;
  listener();
  try {
    fresh = await ensure();
    if (!S.db) return;
    if (fresh) full = true;
    const token = S.token;
    const sent = S.queue.slice(0, 500);
    if (sent.length || full) {
      const r = await api('sync', { token, ops: sent, rev: S.rev, full: full && S.queue.length <= 500 });
      if (!S.db) return;
      S.queue = S.queue.filter((q) => !sent.includes(q));
      if (S.queue.length) again = again || 'ya';
      if (r.data) {
        S.db = fromServer(r.data);
        apply(S.db, S.queue);
        S.pulled = true;
      }
      S.rev = r.rev;
      await persist();
    }
    for (const id of [...S.files]) {
      const box = await get('f:' + id);
      if (!key) return;
      if (box) await api('upload', { token, id, ...(await open(key, box)) });
      S.files = S.files.filter((x) => x !== id);
      await persist();
      await drop('f:' + id);
    }
    S.status = '';
  } catch (e) {
    if (e.code === 'AUTH') S.token = '';
    S.status = e.code === 'PIN' ? 'pin' : e.code === 'NET' ? 'offline' : 'galat';
    S.msg = e.message;
    again = e.code === 'AUTH' && !fresh ? 'full' : false;
  } finally {
    S.busy = false;
    listener();
    if (again) {
      const f = again === 'full';
      again = false;
      sync(f);
    }
  }
}
addEventListener('online', () => sync(true));
setInterval(() => {
  if (S.db && (S.queue.length || S.files.length || !S.token)) sync();
}, 60000);

/* ---------- Lampiran ---------- */
const mem = new Map();
/** Mengecilkan foto supaya hemat kuota. PDF dikirim apa adanya. */
export async function prepare(file) {
  let blob = file;
  if (file.type !== 'application/pdf') {
    const img = await createImageBitmap(file).catch(() => {
      throw fail('FILE', 'Foto ini tidak bisa dibaca. Pakai JPG, PNG, atau PDF.');
    });
    const s = Math.min(1, 1600 / Math.max(img.width, img.height)),
      cv = document.createElement('canvas');
    cv.width = Math.round(img.width * s);
    cv.height = Math.round(img.height * s);
    const g = cv.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, cv.width, cv.height);
    g.drawImage(img, 0, 0, cv.width, cv.height);
    blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.78));
  }
  if (blob.size > 8e6) throw fail('FILE', 'File terlalu besar. Batasnya 8 MB.');
  const url = await new Promise((ok) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.readAsDataURL(blob);
  });
  return { mime: blob.type, data: url.split(',')[1] };
}
export async function addFile(id, f) {
  mem.set(id, f);
  await set('f:' + id, await seal(key, f));
  S.files.push(id);
  await persist();
}
export async function getFile(id) {
  if (mem.has(id)) return mem.get(id);
  const box = await get('f:' + id);
  const f = box ? await open(key, box) : null;
  if (!f) await ensure();
  const r = f || (await api('file', { token: S.token, id }));
  if (mem.size > 20) mem.clear();
  mem.set(id, r);
  return r;
}
