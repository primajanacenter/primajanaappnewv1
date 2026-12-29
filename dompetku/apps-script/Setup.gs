/**
 * Dompetku - pemasangan dan menu di Spreadsheet
 * Copyright (c) 2026 Rita Primayuni. Hak cipta dilindungi.
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Dompetku')
    .addItem('1. Siapkan Spreadsheet', 'siapkan')
    .addItem('2. Atur PIN', 'aturPin')
    .addSeparator()
    .addItem('Buka kunci PIN', 'bukaKunci')
    .addItem('Keluarkan semua perangkat', 'keluarkanSemua')
    .addToUi();
}

/** Aman dijalankan ulang: tab dan data yang sudah ada tidak diubah. */
function siapkan() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  props_().setProperty('SPREADSHEET_ID', ss.getId());
  const semua = Object.keys(SCHEMA).map(function (k) { return SCHEMA[k]; }).concat([LAMPIRAN]);
  const dibuat = {};
  semua.forEach(function (sc) {
    if (ss.getSheetByName(sc.sheet)) return;
    const sh = ss.insertSheet(sc.sheet, ss.getNumSheets());
    const n = sc.cols.length;
    sh.getRange(1, 1, 1, n)
      .setValues([sc.cols.map(function (k) { return k[0]; })])
      .setFontWeight('bold').setBackground('#1f3fc4').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    dibuat[sc.sheet] = true;
  });
  const isi = function (c, rows) { if (dibuat[SCHEMA[c].sheet]) tambah_(ss.getSheetByName(SCHEMA[c].sheet), SCHEMA[c], rows); };
  isi('accounts', [['bank', 'Rekening bank', 'Bank', 0, 4], ['digital', 'Dompet digital', 'E-wallet', 0, 2], ['tunai', 'Tunai', 'Tunai', 0, 0]]);
  // Kategori dengan sistem = 1 dipakai otomatis dan tidak dihitung di laporan.
  isi('cats', [
    ['makan', 'Makan', 'keluar', 'food', 0, 0], ['belanja', 'Belanja harian', 'keluar', 'cart', 1, 0],
    ['transport', 'Transportasi', 'keluar', 'car', 4, 0], ['tagihan', 'Tagihan', 'keluar', 'bolt', 3, 0],
    ['cicilan', 'Cicilan', 'keluar', 'card', 2, 0], ['sehat', 'Kesehatan', 'keluar', 'heart', 0, 0],
    ['hibur', 'Hiburan', 'keluar', 'play', 2, 0], ['rumah', 'Rumah', 'keluar', 'house', 3, 0],
    ['pakaian', 'Pakaian', 'keluar', 'shirt', 4, 0], ['didik', 'Pendidikan', 'keluar', 'book', 1, 0],
    ['sosial', 'Sosial dan donasi', 'keluar', 'gift', 0, 0], ['admin', 'Biaya admin', 'keluar', 'coin', 3, 0],
    ['lain', 'Lainnya', 'keluar', 'dots', 2, 0],
    ['gaji', 'Gaji', 'masuk', 'work', 1, 0], ['samping', 'Usaha sampingan', 'masuk', 'laptop', 4, 0],
    ['hasil', 'Hasil investasi', 'masuk', 'chart', 2, 0], ['hadiah', 'Hadiah', 'masuk', 'gift', 0, 0],
    ['lainin', 'Lainnya', 'masuk', 'coin', 3, 0],
    ['utangpokok', 'Uang pinjaman', 'masuk', 'hand', 3, 1], ['bayarutang', 'Bayar utang', 'keluar', 'hand', 3, 1],
    ['kembali', 'Piutang kembali', 'masuk', 'hand', 1, 1], ['beripiutang', 'Beri pinjaman', 'keluar', 'hand', 0, 1],
    ['beliaset', 'Beli aset', 'keluar', 'gem', 2, 1],
  ]);
  isi('settings', [['gold', 0]]);
  folder_(); // sekaligus meminta izin Google Drive untuk lampiran
  ['Sheet1', 'Sheet 1', 'Sheet'].forEach(function (nama) {
    const s = ss.getSheetByName(nama);
    if (s && s.getLastRow() === 0) ss.deleteSheet(s);
  });
  SpreadsheetApp.getUi().alert('Spreadsheet siap. Lanjutkan dengan menu Dompetku, 2. Atur PIN.');
}

function aturPin() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Atur PIN Dompetku', 'Ketik PIN baru, 6 angka. Hindari 123456 atau tanggal lahir.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const pin = r.getResponseText().trim();
  if (!/^\d{6}$/.test(pin)) { ui.alert('PIN harus 6 angka. Belum ada yang diubah.'); return; }
  simpanPin_(pin);
  bukaKunci_();
  ui.alert('PIN disimpan. Semua perangkat perlu masuk lagi dengan PIN ini.');
}

function bukaKunci() {
  bukaKunci_();
  SpreadsheetApp.getUi().alert('Kunci dibuka. PIN bisa dicoba lagi.');
}

function bukaKunci_() {
  const p = props_();
  p.setProperty('PERCOBAAN', '{}');
  p.deleteProperty('PERCOBAAN_GANTI');
  const d = json_('PERANGKAT');
  Object.keys(d).forEach(function (k) { d[k].n = 0; d[k].until = 0; });
  p.setProperty('PERANGKAT', JSON.stringify(d));
}

function keluarkanSemua() {
  props_().setProperties({ SESI: '{}', PERANGKAT: '{}' });
  SpreadsheetApp.getUi().alert('Semua perangkat sudah dikeluarkan.');
}
