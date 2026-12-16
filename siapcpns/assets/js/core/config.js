/**
 * config.js — konfigurasi frontend.
 *
 * PENTING: file ini ada di repo PUBLIK dan bisa dibaca siapa pun.
 * Hanya isi dengan nilai yang memang aman untuk publik.
 *
 *  BOLEH di sini : URL Web App Apps Script, Google OAuth Client ID, nama aplikasi, GA Measurement ID.
 *  DILARANG      : API key Mayar, token webhook, ID Spreadsheet, password apa pun.
 *                  Semua rahasia disimpan di Script Properties (Apps Script).
 */

export const CONFIG = {
  APP_NAME: "Siap CPNS",
  APP_SHORT: "SC",
  ORG_NAME: "Primajana",          // lembaga induk (logo: assets/img/primajana-*.png)
  APP_VERSION: "0.2.0",

  // Fase 0–1: true (data contoh, tanpa backend).
  // Fase 2  : ubah ke false setelah Web App Apps Script di-deploy.
  USE_MOCK: false,

  // SUPER APP: URL Web App server terpadu (folder server/). HARUS SAMA dengan API_URL di /assets/pj/pj.js.
  APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbz3XEBqStwHC-VfYl2v5bqDg0GNZqHToRZVYXN0I0mjxZfklxDosT2k091-txqjZ3FHLw/exec",

  // Diisi di Fase 2: OAuth Client ID dari Google Cloud Console (untuk Google Sign-In).
  GOOGLE_CLIENT_ID: "147292358449-k4p0l3fnur271gmduq0su3lcp15l8va1.apps.googleusercontent.com",

  // Opsional (Fase 1): link Google Form untuk daftar tunggu sebelum fitur akun siap.
  // Kosongkan jika belum ada; tombol daftar tunggu akan disembunyikan.
  WAITLIST_URL: "",

  // Google Analytics 4 Measurement ID. Kosongkan untuk mematikan.
  // ID ini memang publik (terlihat di setiap situs yang memakai GA), jadi aman ditaruh di sini.
  GA_MEASUREMENT_ID: "G-88JFB45J62",

  // Batas waktu permintaan ke backend (ms).
  REQUEST_TIMEOUT: 20000,

  // Tautan resmi yang ditampilkan di aplikasi.
  OFFICIAL_LINKS: {
    sscasn: "https://sscasn.bkn.go.id",
    bkn: "https://www.bkn.go.id",
    menpan: "https://www.menpan.go.id",
  },
};
