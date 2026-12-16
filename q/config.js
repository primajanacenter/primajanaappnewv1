// Primajana Q: pengaturan website / website settings.
// Ubah berkas ini langsung di GitHub (ikon pensil), lalu Commit.
window.PRIMAJANA_CONFIG = {
  // 1) OAuth Client ID dari Google Cloud untuk "Masuk dengan Google" (menyimpan proyek di Google Drive pengguna).
  //    Boleh memakai Client ID yang sama dengan Primajana Stats bila keduanya di domain yang sama (primajana.com).
  //    Bila kosong: proyek hanya tersimpan di browser, login dan batas paket gratis tidak aktif (cocok untuk uji coba lokal).
  googleClientId: '25874103193-s0585438t2fsmqoh01euqhr25f9257lm.apps.googleusercontent.com',

  // 2) SUPER APP: URL server terpadu + ?app=q (sama dengan API_URL di /assets/pj/pj.js). URL server Primajana Q (akun, langganan Premium, riwayat, statistik kunjungan) dari server/BACA-SAYA.md.
  //    Server ini TERPISAH dari server Primajana Stats.  Contoh: 'https://script.google.com/macros/s/XXXXXXXX/exec'
  //    Bila kosong: tanpa Area Member, tanpa Premium, tanpa statistik kunjungan.
  serverUrl: 'https://script.google.com/macros/s/AKfycbz3XEBqStwHC-VfYl2v5bqDg0GNZqHToRZVYXN0I0mjxZfklxDosT2k091-txqjZ3FHLw/exec?app=q',

  // 3) Batas paket Gratis untuk data milik pengguna sendiri (proyek contoh selalu tanpa batas).
  freeLimits: { projects: 1, sources: 3, words: 10000, mediaMinutes: 10 },

  // DOI Zenodo Primajana Q (isi setelah rilis diunggah ke Zenodo). Dipakai di semua format sitasi.
  doi: '',
  zenodo: '',

  // Alamat resmi aplikasi yang dipakai pada tombol Bagikan dan sitasi.
  publicUrl: 'https://primajana.com/q/'

  // Harga dan tautan pembayaran Mayar diatur di lembar "paket" pada spreadsheet server Primajana Q (bukan di sini).
};
