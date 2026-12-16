/**
 * pj.js — inti bersama semua halaman Primajana (aplikasi utama, Siap CPNS, Mentoring, Kelas).
 *
 * PENTING: file ini ada di repo PUBLIK. Hanya isi nilai yang aman untuk publik:
 *   BOLEH  : URL Web App Apps Script (/exec), Google OAuth Client ID, konfigurasi web Firebase
 *   DILARANG: API key Mayar, token webhook, ID Spreadsheet, kata sandi.
 *
 * Satu sesi login (localStorage "pj.session") dipakai bersama di seluruh primajana.com.
 */
export const PJ_CONFIG = {
  // Ganti dengan URL Web App server super app (Deploy → Web app, berakhiran /exec). Lihat docs/SETUP.md langkah 5.
  API_URL: 'https://script.google.com/macros/s/AKfycbz3XEBqStwHC-VfYl2v5bqDg0GNZqHToRZVYXN0I0mjxZfklxDosT2k091-txqjZ3FHLw/exec',
  // OAuth Client ID "Sign in with Google" (Google Cloud Console). Harus juga ada di Script Property GOOGLE_CLIENT_ID.
  GOOGLE_CLIENT_ID: '147292358449-k4p0l3fnur271gmduq0su3lcp15l8va1.apps.googleusercontent.com',
  // Alamat aplikasi utama
  APP_PATH: '/',
  REQUEST_TIMEOUT: 30000,
  WHATSAPP: '6285935201571'
};

const KEY = 'pj.session';
const mem = {};

export const session = {
  get() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { s = mem[KEY] || null; }
    if (!s || !s.token) return null;
    if (s.expiresAt && Date.now() > Date.parse(s.expiresAt) - 60000) return null;
    return s;
  },
  token() { return this.get()?.token || null; },
  user() { return this.get()?.user || null; },
  set(token, user, expiresAt) {
    const s = { token, user, expiresAt: expiresAt || new Date(Date.now() + 29 * 864e5).toISOString() };
    mem[KEY] = s;
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* mode privat */ }
    return s;
  },
  updateUser(user) { const s = this.get(); if (s) this.set(s.token, { ...s.user, ...user }, s.expiresAt); },
  clear() { delete mem[KEY]; try { localStorage.removeItem(KEY); } catch { /* abaikan */ } }
};

export class ApiError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

/** Panggil server: api('getCatalog', { module: 'stats' }) → data */
export async function api(action, payload = {}, opts = {}) {
  if (PJ_CONFIG.API_URL.includes('GANTI_')) throw new ApiError('CONFIG', 'Server belum diatur. Isi API_URL di assets/pj/pj.js.');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeout || PJ_CONFIG.REQUEST_TIMEOUT);
  let res;
  try {
    res = await fetch(PJ_CONFIG.API_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctrl.signal, redirect: 'follow',
      body: JSON.stringify(Object.assign({ action, payload, token: opts.token === undefined ? session.token() : opts.token }, opts.quiet ? { _q: 1 } : {}))
    });
  } catch (e) {
    throw new ApiError('NETWORK', e.name === 'AbortError' ? 'Server terlalu lama merespons. Coba lagi.' : 'Tidak bisa terhubung ke server. Periksa koneksi internet.');
  } finally { clearTimeout(timer); }
  let j;
  try { j = await res.json(); } catch { throw new ApiError('BAD_RESPONSE', 'Respons server tidak valid.'); }
  if (!j.ok) {
    const err = j.error || {};
    if (err.code === 'UNAUTHENTICATED' && session.token()) session.clear();
    throw new ApiError(err.code || 'ERROR', err.message || 'Terjadi kesalahan.');
  }
  return j.data;
}

/** Arahkan ke halaman masuk aplikasi utama lalu kembali ke halaman ini. */
export function goLogin(next = location.pathname + location.search + location.hash) {
  location.href = PJ_CONFIG.APP_PATH + '#/masuk?next=' + encodeURIComponent(next);
}

export const fmt = {
  rp: n => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID'),
  date: (iso, opt) => iso ? new Date(iso).toLocaleDateString('id-ID', opt || { day: 'numeric', month: 'short', year: 'numeric' }) : '-',
  dateTime: iso => iso ? new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-',
  ago: iso => {
    if (!iso) return '';
    const s = (Date.now() - Date.parse(iso)) / 1000;
    if (s < 60) return 'baru saja';
    if (s < 3600) return Math.floor(s / 60) + ' menit lalu';
    if (s < 86400) return Math.floor(s / 3600) + ' jam lalu';
    return Math.floor(s / 86400) + ' hari lalu';
  }
};
