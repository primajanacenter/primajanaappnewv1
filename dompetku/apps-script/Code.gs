/**
 * Dompetku - server (Google Apps Script)
 * Copyright (c) 2026 Rita Primayuni. Hak cipta dilindungi.
 *
 * Semua permintaan masuk lewat doPost dalam bentuk JSON: { action, token, ... }.
 * Hanya "login" yang boleh tanpa token. PIN tidak pernah disimpan apa adanya.
 */

const SESI_JAM = 12; // lama sesi setelah PIN benar
const BATAS_SALAH = 5; // jumlah PIN salah sebelum dikunci
const KUNCI_MENIT = 15; // lama kunci pertama, lalu berlipat dua sampai 24 jam
const FOLDER_LAMPIRAN = 'Dompetku Lampiran';

/** Kolom: [judul di Spreadsheet, nama di aplikasi, tipe]. s = teks, n = angka, j = masuk/keluar */
const SCHEMA = {
  tx: {
    sheet: 'Transaksi',
    cols: [
      ['id', 'id', 's'], ['tanggal', 'date', 's'], ['jenis', 'type', 'j'], ['nominal', 'amount', 'n'],
      ['kategori_id', 'cat', 's'], ['rekening_id', 'acc', 's'], ['rekening_tujuan_id', 'to', 's'],
      ['nama', 'title', 's'], ['catatan', 'note', 's'], ['tag', 'tags', 's'], ['biaya_admin', 'fee', 'n'],
      ['ref_id', 'ref', 's'], ['lampiran', 'files', 's'], ['dibuat', '_dibuat', 's'], ['diubah', '_diubah', 's'],
    ],
  },
  accounts: {
    sheet: 'Rekening',
    cols: [['id', 'id', 's'], ['nama', 'name', 's'], ['jenis', 'type', 's'], ['saldo_awal', 'opening', 'n'], ['warna', 'c', 'n']],
  },
  cats: {
    sheet: 'Kategori',
    cols: [['id', 'id', 's'], ['nama', 'name', 's'], ['jenis', 'kind', 'j'], ['ikon', 'icon', 's'], ['warna', 'c', 'n'], ['sistem', 'x', 'n']],
  },
  budgets: { sheet: 'Anggaran', cols: [['kategori_id', 'id', 's'], ['batas', 'n', 'n']] },
  debts: {
    sheet: 'UtangPiutang',
    cols: [
      ['id', 'id', 's'], ['jenis', 'kind', 's'], ['nama', 'name', 's'], ['pokok', 'principal', 'n'],
      ['sudah_dibayar_awal', 'before', 'n'], ['cicilan_bulanan', 'monthly', 'n'], ['tanggal_bayar', 'day', 'n'],
      ['jatuh_tempo', 'due', 's'], ['mulai', 'start', 's'], ['catatan', 'note', 's'],
    ],
  },
  goals: {
    sheet: 'Target',
    cols: [
      ['id', 'id', 's'], ['nama', 'name', 's'], ['target', 'target', 'n'], ['terkumpul_awal', 'before', 'n'],
      ['tenggat', 'due', 's'], ['rekening_id', 'acc', 's'], ['warna', 'c', 'n'],
    ],
  },
  bills: {
    sheet: 'Rutin',
    cols: [
      ['id', 'id', 's'], ['jenis', 'type', 'j'], ['nama', 'name', 's'], ['nominal', 'amount', 'n'],
      ['kategori_id', 'cat', 's'], ['rekening_id', 'acc', 's'], ['frekuensi', 'freq', 's'],
      ['tanggal', 'day', 'n'], ['bulan', 'month', 'n'], ['mulai', 'start', 's'],
    ],
  },
  assets: {
    sheet: 'Aset',
    cols: [
      ['id', 'id', 's'], ['jenis', 'kind', 's'], ['golongan', 'sub', 's'], ['nama', 'name', 's'],
      ['tanggal_beli', 'buy', 's'], ['harga_beli', 'cost', 'n'], ['nilai_sekarang', 'value', 'n'],
      ['susut_persen', 'rate', 'n'], ['gram', 'gram', 'n'], ['unit', 'units', 'n'], ['harga_rata', 'avg', 'n'],
      ['harga_kini', 'price', 'n'], ['lokasi', 'loc', 's'], ['luas_tanah', 'land', 'n'], ['luas_bangunan', 'build', 'n'],
      ['sertifikat', 'cert', 's'], ['nomor', 'serial', 's'], ['tanggal_penting', 'due', 's'], ['lampiran', 'files', 's'],
    ],
  },
  settings: { sheet: 'Pengaturan', cols: [['kunci', 'id', 's'], ['nilai', 'v', 'n']] },
};
const LAMPIRAN = { sheet: 'Lampiran', cols: [['id', 'id', 's'], ['file_drive_id', 'drive', 's'], ['tipe', 'mime', 's'], ['dibuat', 'at', 's']] };
const JENIS = { in: 'masuk', out: 'keluar', transfer: 'transfer' };
const JENIS_BALIK = { masuk: 'in', keluar: 'out', transfer: 'transfer' };

const ACTIONS = { login: login_, sync: sync_, upload: upload_, file: file_, pin: gantiPin_, logout: logout_ };

function doGet() {
  return ContentService.createTextOutput('Dompetku aktif. Buka aplikasinya lewat GitHub Pages.');
}

function doPost(e) {
  let out;
  try {
    const b = JSON.parse(e.postData.contents);
    if (!Object.prototype.hasOwnProperty.call(ACTIONS, b.action)) throw galat_('AKSI', 'Perintah tidak dikenal.');
    if (b.action !== 'login') periksaSesi_(b.token);
    out = Object.assign({ ok: true }, ACTIONS[b.action](b));
  } catch (x) {
    if (!x.code) console.error(x.stack || x);
    out = { ok: false, code: x.code || 'ERR', msg: x.code ? x.message : 'Terjadi kesalahan di server. Lihat menu Executions di Apps Script.' };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- PIN dan sesi ---------- */

function login_(b) {
  return denganKunci_(function () {
    const p = props_();
    if (!p.getProperty('PIN_HASH')) throw galat_('SETUP', 'PIN belum dibuat. Buka Spreadsheet, menu Dompetku, lalu Atur PIN.');
    // Perangkat yang pernah berhasil masuk punya hitungan sendiri, supaya tebakan
    // orang lain ke URL publik tidak ikut mengunci pemilik.
    const perangkat = json_('PERANGKAT');
    const dh = b.device ? sha_(String(b.device)) : '';
    const kenal = dh && perangkat[dh];
    const h = kenal ? perangkat[dh] : json_('PERCOBAAN');
    const simpan = function () {
      if (kenal) p.setProperty('PERANGKAT', JSON.stringify(perangkat));
      else p.setProperty('PERCOBAAN', JSON.stringify(h));
    };
    const now = Date.now();
    if (h.until > now) throw galat_('KUNCI', 'Terlalu banyak PIN salah. Coba lagi dalam ' + Math.ceil((h.until - now) / 60000) + ' menit.');
    if (!cocokPin_(b.pin)) {
      h.n = (h.n || 0) + 1;
      if (h.n % BATAS_SALAH === 0) h.until = now + Math.min(KUNCI_MENIT * Math.pow(2, h.n / BATAS_SALAH - 1), 1440) * 60000;
      simpan();
      throw galat_('PIN', 'PIN salah. Coba lagi.');
    }
    h.n = 0;
    h.until = 0;
    let device = b.device;
    if (kenal) h.t = now;
    else {
      p.setProperty('PERCOBAAN', '{}');
      device = acak_();
      perangkat[sha_(device)] = { n: 0, until: 0, t: now };
    }
    p.setProperty('PERANGKAT', JSON.stringify(terbaru_(perangkat, 10, 't')));
    return { token: sesiBaru_(), device: device };
  });
}

function gantiPin_(b) {
  return denganKunci_(function () {
    const p = props_();
    const h = json_('PERCOBAAN_GANTI');
    if (h.until > Date.now()) throw galat_('KUNCI', 'Terlalu banyak PIN lama yang salah. Coba lagi nanti.');
    if (!cocokPin_(b.old)) {
      h.n = (h.n || 0) + 1;
      if (h.n % BATAS_SALAH === 0) h.until = Date.now() + KUNCI_MENIT * 60000;
      p.setProperty('PERCOBAAN_GANTI', JSON.stringify(h));
      throw galat_('PIN', 'PIN lama tidak cocok.');
    }
    p.deleteProperty('PERCOBAAN_GANTI');
    simpanPin_(b.pin);
    return { token: sesiBaru_() };
  });
}

function logout_(b) {
  return denganKunci_(function () {
    const s = json_('SESI');
    delete s[sha_(b.token)];
    props_().setProperty('SESI', JSON.stringify(s));
    return {};
  });
}

/** Menyimpan PIN baru dan mengakhiri semua sesi lama. */
function simpanPin_(pin) {
  if (!/^\d{6}$/.test(String(pin))) throw galat_('PIN', 'PIN harus 6 angka.');
  const salt = acak_();
  props_().setProperties({ PIN_SALT: salt, PIN_HASH: hashPin_(pin, salt), SESI: '{}' });
}

function cocokPin_(pin) {
  const p = props_();
  return /^\d{6}$/.test(String(pin)) && hashPin_(pin, p.getProperty('PIN_SALT')) === p.getProperty('PIN_HASH');
}

function hashPin_(pin, salt) {
  let h = salt + ':' + pin;
  for (let i = 0; i < 300; i++) h = sha_(salt + h);
  return h;
}

function sesiBaru_() {
  const token = acak_();
  const s = json_('SESI');
  Object.keys(s).forEach(function (k) { if (s[k].t < Date.now()) delete s[k]; });
  s[sha_(token)] = { t: Date.now() + SESI_JAM * 3600000 };
  props_().setProperty('SESI', JSON.stringify(terbaru_(s, 10, 't')));
  return token;
}

function periksaSesi_(token) {
  const s = token && json_('SESI')[sha_(String(token))];
  if (!s || s.t < Date.now()) throw galat_('AUTH', 'Sesi sudah berakhir. Masukkan PIN lagi.');
}

/* ---------- Data ---------- */

/** Menulis perubahan dari aplikasi, lalu mengirim data lengkap bila aplikasi tertinggal. */
function sync_(b) {
  return denganKunci_(function () {
    const p = props_();
    const ss = buka_();
    const ops = b.ops || [];
    let rev = Number(p.getProperty('REV') || 0);
    const tertinggal = b.full || Number(b.rev) !== rev;
    if (ops.length) {
      terapkan_(ss, ops);
      SpreadsheetApp.flush();
      p.setProperty('REV', String(++rev));
    }
    const out = { rev: rev };
    if (tertinggal) {
      out.data = {};
      Object.keys(SCHEMA).forEach(function (c) { out.data[c] = bacaSemua_(ss, SCHEMA[c]); });
    }
    return out;
  });
}

/** ops: [{ c: koleksi, id, row }] untuk simpan, atau [{ c, id, del: 1 }] untuk hapus. */
function terapkan_(ss, ops) {
  const grup = {};
  ops.forEach(function (o) {
    if (!Object.prototype.hasOwnProperty.call(SCHEMA, o.c) || !/^[\w-]{1,40}$/.test(String(o.id)) || (!o.del && !o.row)) {
      throw galat_('DATA', 'Data yang dikirim tidak sesuai.');
    }
    (grup[o.c] = grup[o.c] || {})[o.id] = o; // perubahan terakhir yang dipakai
  });
  Object.keys(grup).forEach(function (c) {
    const sc = SCHEMA[c];
    const sh = tab_(ss, sc);
    const n = sc.cols.length;
    const lama = nilai_(sh, n);
    const baris = {};
    lama.forEach(function (r, i) { if (r[0] !== '') baris[String(r[0]).trim()] = i + 2; });
    const iDibuat = sc.cols.findIndex(function (k) { return k[1] === '_dibuat'; });
    const stempel = Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd HH:mm:ss');
    const baru = [];
    const hapus = [];
    Object.keys(grup[c]).forEach(function (id) {
      const o = grup[c][id];
      const no = baris[id];
      if (o.del) { if (no) hapus.push(no); return; }
      const row = sc.cols.map(function (k) {
        if (k[1] === 'id') return id;
        if (k[1] === '_dibuat') return no ? teks_(lama[no - 2][iDibuat], ss) || stempel : stempel;
        if (k[1] === '_diubah') return stempel;
        return keSel_(o.row[k[1]], k[2]);
      });
      if (no) sh.getRange(no, 1, 1, n).setValues([row]);
      else baru.push(row);
    });
    if (baru.length) tambah_(sh, sc, baru);
    hapus.sort(function (a, z) { return z - a; }).forEach(function (no) { sh.deleteRow(no); });
  });
}

function tambah_(sh, sc, rows) {
  const awal = sh.getLastRow() + 1;
  const kurang = awal + rows.length - 1 - sh.getMaxRows();
  if (kurang > 0) sh.insertRowsAfter(sh.getMaxRows(), kurang + 200);
  const r = sh.getRange(awal, 1, rows.length, sc.cols.length);
  r.setNumberFormats(rows.map(function () { return format_(sc); }));
  r.setValues(rows);
}

/** Kolom teks diberi format teks supaya tanggal dan nomor tidak diubah oleh Spreadsheet. */
function format_(sc) {
  return sc.cols.map(function (k) { return k[2] === 'n' ? '#,##0.########' : '@'; });
}

function bacaSemua_(ss, sc) {
  return nilai_(tab_(ss, sc), sc.cols.length)
    .filter(function (r) { return r[0] !== ''; })
    .map(function (r) {
      const o = {};
      sc.cols.forEach(function (k, i) {
        if (k[1].charAt(0) === '_') return;
        const t = k[2] === 'n' ? 0 : teks_(r[i], ss);
        o[k[1]] = k[2] === 'n' ? Number(r[i]) || 0 : k[2] === 'j' ? JENIS_BALIK[t.toLowerCase()] || t : t;
      });
      return o;
    });
}

function nilai_(sh, n) {
  const akhir = sh.getLastRow();
  return akhir < 2 ? [] : sh.getRange(2, 1, akhir - 1, n).getValues();
}

function tab_(ss, sc) {
  const sh = ss.getSheetByName(sc.sheet);
  if (!sh) throw galat_('SETUP', 'Tab ' + sc.sheet + ' tidak ada. Buka Spreadsheet, menu Dompetku, lalu Siapkan Spreadsheet.');
  const judul = sh.getRange(1, 1, 1, sc.cols.length).getValues()[0];
  if (sc.cols.some(function (k, i) { return String(judul[i]).trim() !== k[0]; })) {
    throw galat_('SETUP', 'Judul kolom di tab ' + sc.sheet + ' berubah. Kembalikan urutan dan namanya.');
  }
  return sh;
}

function keSel_(v, tipe) {
  if (tipe === 'n') { const x = Number(v); return isFinite(x) ? x : 0; }
  let t = v === undefined || v === null ? '' : String(v).slice(0, 2000);
  if (tipe === 'j') t = JENIS[t] || t;
  return t.charAt(0) === '=' ? ' ' + t : t; // teks berawalan = tidak boleh menjadi rumus
}

function teks_(v, ss) {
  if (v instanceof Date) return Utilities.formatDate(v, ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  return String(v === undefined || v === null ? '' : v).trim();
}

/* ---------- Lampiran (tetap privat di Google Drive) ---------- */

function upload_(b) {
  if (!/^[\w-]{1,40}$/.test(String(b.id)) || !/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(String(b.mime))) {
    throw galat_('DATA', 'Jenis lampiran tidak didukung.');
  }
  return denganKunci_(function () {
    const ss = buka_();
    const sh = tab_(ss, LAMPIRAN);
    if (cariLampiran_(sh, b.id)) return {}; // sudah pernah terkirim
    const ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'application/pdf': '.pdf' }[b.mime];
    const f = folder_().createFile(Utilities.newBlob(Utilities.base64Decode(b.data), b.mime, b.id + ext));
    tambah_(sh, LAMPIRAN, [[b.id, f.getId(), b.mime, new Date().toISOString()]]);
    return {};
  });
}

function file_(b) {
  const r = cariLampiran_(tab_(buka_(), LAMPIRAN), b.id);
  if (!r) throw galat_('FILE', 'Lampiran tidak ditemukan.');
  return { mime: String(r[2]), data: Utilities.base64Encode(DriveApp.getFileById(String(r[1])).getBlob().getBytes()) };
}

function cariLampiran_(sh, id) {
  return nilai_(sh, LAMPIRAN.cols.length).find(function (r) { return String(r[0]) === String(id); });
}

function folder_() {
  const p = props_();
  const id = p.getProperty('FOLDER_ID');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (x) { console.warn('Folder lampiran dibuat ulang.'); } }
  const f = DriveApp.createFolder(FOLDER_LAMPIRAN);
  p.setProperty('FOLDER_ID', f.getId());
  return f;
}

/* ---------- Pembantu ---------- */

function props_() { return PropertiesService.getScriptProperties(); }
function json_(k) { return JSON.parse(props_().getProperty(k) || '{}'); }
function acak_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); }
function galat_(code, msg) { const e = new Error(msg); e.code = code; return e; }

function buka_() {
  const id = props_().getProperty('SPREADSHEET_ID');
  if (!id) throw galat_('SETUP', 'Spreadsheet belum disiapkan. Buka menu Dompetku, lalu Siapkan Spreadsheet.');
  return SpreadsheetApp.openById(id);
}

function sha_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}

/** Menyisakan paling banyak n entri terbaru. */
function terbaru_(o, n, k) {
  const out = {};
  Object.keys(o).sort(function (a, z) { return o[z][k] - o[a][k]; }).slice(0, n).forEach(function (x) { out[x] = o[x]; });
  return out;
}

function denganKunci_(fn) {
  const l = LockService.getScriptLock();
  if (!l.tryLock(20000)) throw galat_('SIBUK', 'Server sedang sibuk. Coba lagi sebentar.');
  try { return fn(); } finally { l.releaseLock(); }
}
