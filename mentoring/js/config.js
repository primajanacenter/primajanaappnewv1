/*
 * KONFIGURASI PRIMAJANA MENTOR — WAJIB DIISI setelah setup (lihat README).
 * File ini juga dibaca oleh service worker (sw.js), jadi jangan pakai kode yang butuh DOM di sini.
 * Semua nilai di sini aman untuk repo publik (tidak ada kunci rahasia).
 */
var PM_CONFIG = {
  // SUPER APP: URL Web App server terpadu (folder server/). HARUS SAMA dengan API_URL di /assets/pj/pj.js.
  API_URL: 'https://script.google.com/macros/s/AKfycbz3XEBqStwHC-VfYl2v5bqDg0GNZqHToRZVYXN0I0mjxZfklxDosT2k091-txqjZ3FHLw/exec',

  // Alamat situs utama (untuk tombol "Kembali ke Primajana")
  MAIN_SITE: 'https://primajana.com/',
  // Halaman masuk terpadu (akun Primajana dipakai bersama semua modul)
  LOGIN_URL: '/#/masuk?next=' + encodeURIComponent('/mentoring/'),

  // Push notification (Firebase Cloud Messaging, gratis). Kosongkan apiKey jika belum dipakai.
  FIREBASE: {
    apiKey: 'AIzaSyD5NcYmJRcB0hnw-PB2hKzSMsr9tFjdMfw',
    authDomain: 'primajana-super-app.firebaseapp.com',
    projectId: 'primajana-super-app',
    messagingSenderId: '322908309265',
    appId: '1:322908309265:web:57167959e896468ea76eb0',
  },
  // Firebase Console → Project settings → Cloud Messaging → Web Push certificates → Key pair
  FIREBASE_VAPID_KEY: 'BANTBPtdZvAmL7piPIwckR1rMZQBbeGc5IM2Za15GJrKqYNYvDdJ-f56AB2s1XzSOr_mGXVtoe2gilEW5SLjDbk',

  // Server STUN/TURN untuk video call. STUN Google gratis sudah cukup untuk sebagian besar jaringan.
  // Jika banyak pengguna gagal tersambung (jaringan kantor/kampus ketat), tambahkan server TURN di sini.
  ICE_SERVERS: [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  ],

  // Cadangan video jika koneksi langsung gagal: ruang Jitsi Meet (gratis, open source)
  JITSI_DOMAIN: 'meet.jit.si',
};
