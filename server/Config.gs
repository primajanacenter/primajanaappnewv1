/**
 * Config.gs — semua konfigurasi & rahasia dibaca dari Script Properties.
 *
 * JANGAN PERNAH menulis nilai rahasia langsung di file ini (repo publik!).
 * Isi lewat: Apps Script editor → Project Settings → Script Properties. Panduan lengkap: docs/SETUP.md.
 *
 * WAJIB
 *   SPREADSHEET_ID        ID Spreadsheet database utama (satu file untuk semua modul)
 *   GOOGLE_CLIENT_ID      OAuth Client ID untuk "Masuk dengan Google". Boleh beberapa, dipisah koma
 *                         (mis. client ID lama Siap CPNS, Stats, dan Q agar semua halaman lama tetap bisa login)
 *   SUPERADMIN_EMAILS     email pemilik bisnis (dipisah koma) → otomatis peran superadmin
 *   APP_BASE_URL          https://primajana.com
 *   WEBAPP_URL            URL Web App ini (berakhiran /exec)
 *   MAYAR_API_KEY         API key Mayar (Integrasi → API Key)
 *   MAYAR_BASE_URL        https://api.mayar.id (produksi) atau https://api.mayar.io (sandbox)
 *   WEBHOOK_TOKEN         string acak panjang (jalankan generateWebhookToken)
 *
 * SIAP CPNS (bank soal & materi, sama seperti sebelumnya)
 *   QUESTIONS_FOLDER_ID dan/atau QUESTIONS_SPREADSHEET_ID, MATERIALS_SPREADSHEET_ID
 *
 * OPSIONAL
 *   FCM_PROJECT_ID, FCM_SERVICE_ACCOUNT, FIREBASE_WEB_CONFIG   push notification ke HP
 *   ANTHROPIC_API_KEY atau GEMINI_API_KEY (+ AI_MODEL)          generator konten AI di dashboard
 *   KONTEN_ZIP_ID                                               ID file konten-premium.zip di Drive (impor awal)
 *   NOTIF_CHANNEL = push (bawaan) | email | both                 saluran pengingat Siap CPNS
 *   GA_PROPERTY_ID                                              Google Analytics (dashboard Siap CPNS)
 *   Dibuat otomatis: SESSION_SECRET, UPLOAD_FOLDER_ID, CONTENT_FOLDER_ID
 */

var REQUIRED_KEYS = {
  'Inti': ['SPREADSHEET_ID', 'GOOGLE_CLIENT_ID', 'SUPERADMIN_EMAILS', 'APP_BASE_URL', 'WEBAPP_URL'],
  'Pembayaran Mayar': ['MAYAR_API_KEY', 'MAYAR_BASE_URL', 'WEBHOOK_TOKEN'],
  'Siap CPNS': ['QUESTIONS_FOLDER_ID atau QUESTIONS_SPREADSHEET_ID', 'MATERIALS_SPREADSHEET_ID'],
  'Push HP (opsional)': ['FCM_PROJECT_ID', 'FCM_SERVICE_ACCOUNT', 'FIREBASE_WEB_CONFIG'],
  'Generator AI (opsional)': ['ANTHROPIC_API_KEY atau GEMINI_API_KEY']
};

/** Ambil satu properti. Lempar error jelas jika belum diisi. */
function getConfig_(key) {
  var value = PropertiesService.getScriptProperties().getProperty(key);
  if (!value) throw new AppError_('CONFIG_MISSING', 'Script Property "' + key + '" belum diisi.');
  return value;
}

/** Ambil properti opsional. */
function getConfigOptional_(key, fallback) {
  var value = PropertiesService.getScriptProperties().getProperty(key);
  return value || fallback;
}

/** Jalankan dari editor untuk mengecek properti yang belum diisi (nilai TIDAK ditampilkan). */
function checkConfig() {
  var props = PropertiesService.getScriptProperties().getProperties();
  Object.keys(REQUIRED_KEYS).forEach(function (group) {
    REQUIRED_KEYS[group].forEach(function (key) {
      var ok = key.split(' atau ').some(function (k) { return props[k]; });
      Logger.log(group + ' · ' + key + ': ' + (ok ? 'terisi' : 'BELUM DIISI'));
    });
  });
}
