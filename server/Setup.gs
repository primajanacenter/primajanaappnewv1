/**
 * Setup.gs — jalankan SEKALI dari editor Apps Script setelah Script Properties diisi (docs/SETUP.md).
 *
 *   1. setupSheets      → membuat/merapikan semua sheet, mengisi katalog produk, papan proyek, pengaturan mentoring
 *   2. installTriggers  → memasang semua tugas terjadwal (Triggers.gs)
 *   3. (opsional) importKontenAwal → impor kelas & soal premium dari konten-premium.zip
 *   4. (opsional) Migrate.gs       → pindahkan data dari server-server lama
 *
 * Aman dijalankan ulang: sheet yang sudah ada tidak dihapus, hanya header baris 1 yang dipastikan sesuai SCHEMA,
 * dan data awal hanya diisi bila sheet masih kosong.
 */
function setupSheets() {
  var ss = SpreadsheetApp.openById(getConfig_('SPREADSHEET_ID'));
  Object.keys(SCHEMA).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    var h = SCHEMA[name];
    if (sh.getMaxColumns() < h.length) sh.insertColumnsAfter(sh.getMaxColumns(), h.length - sh.getMaxColumns());
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#e3ebf7');
    // Simpan semua sebagai teks agar tanggal/nomor HP tidak diubah otomatis oleh Spreadsheet.
    sh.getRange(1, 1, sh.getMaxRows(), h.length).setNumberFormat('@');
    sh.setFrozenRows(1);
  });
  setupMentoringSheets_(ss);
  var def = ss.getSheetByName('Sheet1') || ss.getSheetByName('Lembar1');
  if (def && def.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(def);
  var np = seedProducts_();
  if (np) Logger.log('Katalog produk diisi ' + np + ' produk awal (ubah harga/ID Mayar dari dashboard admin → Produk).');
  var nb = seedBoards_();
  if (nb) Logger.log('Papan proyek bawaan dibuat: Order Jasa, Konten & Produk, Penerbitan, Pemasaran.');
  if (!getConfigOptional_('SESSION_SECRET', '')) sessionSecret_();
  uploadRootFolder_(); contentFolder_();
  clearCatalogCache_(); clearCourseCache_();
  setupPortal();   // tampilan baru: produk RISET-* & isi awal fitur
  Logger.log('Selesai: ' + Object.keys(SCHEMA).length + ' sheet inti + ' + Object.keys(MT_SCHEMA).length + ' sheet mentoring.');
  Logger.log('Langkah berikut: installTriggers(), lalu Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).');
}

/** Uji cepat tanpa frontend: cek konfigurasi & koneksi ke Spreadsheet. */
function testBackend() {
  checkConfig();
  Object.keys(SCHEMA).forEach(function (name) {
    var sh = sheet_(name);
    Logger.log(name + ': ' + Math.max(0, sh.getLastRow() - 1) + ' baris data');
  });
  Logger.log('Mode pembayaran: ' + paymentEnv_());
  Logger.log('Ping: ' + JSON.stringify(handlePing_({})));
}

/**
 * Siapkan file BANK SOAL Siap CPNS (QUESTIONS_SPREADSHEET_ID): sheet packages & questions.
 */
function setupQuestionSheets() {
  var ss = SpreadsheetApp.openById(getConfig_('QUESTIONS_SPREADSHEET_ID'));
  Object.keys(QSCHEMA).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    var h = QSCHEMA[name];
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#fbf0d9');
    sh.getRange(1, 1, sh.getMaxRows(), h.length).setNumberFormat('@');
    sh.setFrozenRows(1);
    Logger.log('Sheet bank soal siap: ' + name);
  });
  var def = ss.getSheetByName('Sheet1') || ss.getSheetByName('Lembar1');
  if (def && def.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(def);
}

/** Versi isi paket demo (ikut ID soal agar rapor lama tidak tertukar). */
var DEMO_VERSION = 'v3';

/** Masukkan paket DEMO-01 (15 soal contoh) ke bank soal Siap CPNS. Aman dijalankan ulang. */
function importDemoPackage() {
  var data = getDemoPackageData_();
  var pkg = data.package;
  withLock_(function () {
    var existing = findOne_('packages', 'package_id', pkg.package_id);
    if (existing) update_('packages', existing._row, pkg); else insert_('packages', pkg);
    var sh = sheet_('questions');
    findAll_('questions', 'package_id', pkg.package_id).map(function (q) { return q._row; })
      .sort(function (a, b) { return b - a; })
      .forEach(function (r) { sh.deleteRow(r); });
    data.questions.forEach(function (q) {
      var row = {
        question_id: pkg.package_id + '-' + DEMO_VERSION + '-' + ('00' + q.number).slice(-3),
        package_id: pkg.package_id, number: q.number, subtest: q.subtest, topic_id: q.topic_id,
        level: q.level, text: q.text, context: q.context || '', answer: q.answer || '',
        explanation: q.explanation, status: 'live', source: 'demo'
      };
      ['a', 'b', 'c', 'd', 'e'].forEach(function (l, i) { row['option_' + l] = q.options[i] || ''; row['score_' + l] = q.scores ? q.scores[i] : ''; });
      insert_('questions', row);
    });
  });
  clearPackageCache_(pkg.package_id);
  Logger.log('Paket ' + pkg.package_id + ' dimasukkan: ' + data.questions.length + ' soal.');
}
