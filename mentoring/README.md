# Primajana Mentor

> **Super app (Desember 2026):** backend Mentoring kini menjadi bagian dari server terpadu (`/server`, file `Mentor_*.gs`). Akun klien/mentor memakai akun Primajana terpadu (login di `/app`), pembelian kredit otomatis lewat Mayar (produk MENTOR-CHAT/MENTOR-VIDEO), dan admin dikelola dari Dashboard Primajana. Panduan setup: `docs/SETUP.md` di akar repo. Bagian di bawah ini adalah dokumentasi lama untuk referensi.

Aplikasi web (PWA, bisa dipasang di HP) untuk konsultasi **chat** dan **video call** antara klien dan mentor Primajana. Cara kerjanya meniru Halodoc dan Gojek: pencocokan mentor otomatis, batas respons 30 detik, rating, saldo, dan riwayat transaksi.

| Bagian | Teknologi | Biaya |
|---|---|---|
| Tampilan (frontend) | HTML/CSS/JS biasa, di GitHub Pages (folder `mentor/`) | Gratis |
| Server (backend) | Google Apps Script (folder `backend/`) | Gratis |
| Database | Google Sheets (dibuat otomatis) | Gratis |
| File & lampiran | Google Drive | Gratis |
| Video call | WebRTC peer-to-peer (open source, terenkripsi DTLS-SRTP, video **tidak lewat server**). Cadangan: Jitsi Meet | Gratis |
| Push notification | Firebase Cloud Messaging | Gratis |
| Pembayaran | 2 link produk Mayar (chat & video), diverifikasi admin di aplikasi | Biaya Mayar |

---

## Isi paket

```
primajana-mentor/
├── backend/          → disalin ke Google Apps Script
│   ├── Code.gs       router API, database, login, pengaturan, unggah file
│   ├── Domain.gs     mentor, matching 30 detik, pesanan, chat, video, notifikasi
│   ├── Finance.gs    kredit, pembayaran Mayar, saldo & penarikan, dashboard admin
│   ├── Push.gs       push notification (FCM)
│   ├── Setup.gs      setup() sekali jalan + data demo
│   └── appsscript.json
├── mentor/           → disalin ke repo GitHub situs primajana.com
│   ├── index.html, manifest.webmanifest, sw.js
│   ├── css/app.css
│   ├── js/config.js  ← WAJIB diisi (URL API, Firebase)
│   ├── js/*.js       halaman klien, mentor, admin, sesi
│   └── icons/
└── test/             uji otomatis (tidak perlu di-upload)
```

---

## Langkah 1 — Siapkan backend (Google Apps Script), ±15 menit

1. Masuk ke Google dengan akun milik Primajana (sebaiknya akun khusus, misalnya `app@primajana.com`). Buka **https://script.google.com** lalu klik **New project**. Beri nama `Primajana Mentor API`.
2. Buat 5 file script lewat ikon **+ → Script**: `Code`, `Domain`, `Finance`, `Push`, `Setup`. Salin isi file `.gs` yang sesuai dari folder `backend/`. Hapus `myFunction` bawaan.
3. Buka **Project Settings** (ikon roda gigi), centang **Show "appsscript.json" manifest file in editor**. Buka file `appsscript.json` lalu ganti isinya dengan file dari folder `backend/`.
4. Masih di **Project Settings**, bagian **Script Properties**, tambahkan:

   | Property | Isi |
   |---|---|
   | `ADMIN_EMAIL` | email admin pertama |
   | `ADMIN_PASSWORD` | kata sandi admin, minimal 8 karakter. Boleh dihapus setelah setup. |
   | `APP_URL` | `https://primajana.com/mentor` |

5. Kembali ke editor. Pilih file `Setup.gs`, pilih fungsi **setup**, lalu klik **Run**. Izinkan akses yang diminta: Sheets, Drive, layanan eksternal, dan trigger. Setelah selesai, log akan menampilkan link spreadsheet database.
   - Ingin data contoh? Jalankan juga fungsi **seedDemo**. Fungsi ini membuat 3 mentor demo dengan kata sandi `demo12345`.
6. Klik **Deploy → New deployment → Select type: Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**

   Klik **Deploy**, lalu salin **Web app URL** (berakhiran `/exec`).

> **Setiap kali kode backend diubah:** buka **Deploy → Manage deployments → Edit (ikon pensil) → Version: New version → Deploy**. URL-nya tetap sama.

## Langkah 2 — Pasang frontend di GitHub

1. Buka `mentor/js/config.js`, lalu isi `API_URL` dengan Web app URL dari langkah 1.6.
2. Salin seluruh folder `mentor/` ke **root repo GitHub** situs primajana.com, lalu commit dan push.
3. Aplikasi akan tersedia di **https://primajana.com/mentor/**. GitHub Pages otomatis memakai HTTPS, dan HTTPS wajib untuk PWA, kamera, dan notifikasi.
4. Tambahkan tombol di website utama, terpisah dari tombol `/portal`:

```html
<a href="/mentor/" style="display:inline-block;padding:12px 20px;border-radius:12px;background:#0f4c5c;color:#fff;font-weight:700;text-decoration:none">
  Konsultasi dengan mentor
</a>
<!-- Tombol untuk calon mentor -->
<a href="/mentor/#/register-mentor">Daftar Jadi Mentor</a>
```

## Langkah 3 — Atur harga & link Mayar

Masuk ke aplikasi sebagai admin, lalu buka **Pengaturan**. Isi:
- Harga chat & video, harus **sama persis** dengan harga produk di Mayar.
- Link produk Mayar untuk chat dan untuk video.
- Nomor WhatsApp bantuan.

Pengaturan lain sudah terisi sesuai kebutuhan Anda: bagi hasil 70:30, batas respons 30 detik, maksimal 3 mentor dicoba, sesi 60 menit, minimum penarikan Rp100.000, PPh 2,5%.

## Langkah 4 — Push notification (sangat disarankan untuk mentor), ±15 menit

Tanpa langkah ini aplikasi tetap berjalan, tetapi mentor hanya tahu ada permintaan saat aplikasinya terbuka.

1. Buka **https://console.firebase.google.com**, klik **Add project** (Analytics boleh dimatikan).
2. Di **Project settings → General → Your apps**, klik ikon **Web (</>)** dan daftarkan aplikasi. Salin nilai `apiKey`, `authDomain`, `projectId`, `messagingSenderId`, dan `appId` ke bagian `FIREBASE` di `mentor/js/config.js`.
3. Di **Project settings → Cloud Messaging → Web Push certificates**, klik **Generate key pair**. Salin hasilnya ke `FIREBASE_VAPID_KEY` di `config.js`.
4. Di **Project settings → Service accounts**, klik **Generate new private key**. Sebuah file JSON akan terunduh.
5. Di Apps Script, buka **Script Properties** dan tambahkan:
   - `FCM_PROJECT_ID` = Project ID Firebase
   - `FCM_SERVICE_ACCOUNT` = **seluruh isi** file JSON tersebut
6. **Jangan pernah** memasukkan file JSON service account ke repo GitHub. Isi `config.js` aman untuk repo publik, tetapi file JSON tidak.
7. Commit `config.js`, lalu login sebagai admin dan buka **Akun → Aktifkan notifikasi**. Setelah itu jalankan fungsi `testPush` di Apps Script.

Catatan iPhone: push hanya bisa dipakai jika aplikasi **dipasang ke Layar Utama** lewat Safari (iOS 16.4 ke atas).

---

## Alur bisnis

### Pembayaran (rekomendasi untuk Mayar tanpa webhook)
Sistem memakai **kredit sesi**, mirip saldo di aplikasi kesehatan:
1. Klien klik **Beli sesi**, halaman Mayar terbuka, lalu klien membayar.
2. Klien kembali ke aplikasi dan mengisi **nomor invoice Mayar** serta email yang dipakai membayar. Bukti bayar boleh dilampirkan.
3. Admin membuka **Pembayaran**, mencocokkan data dengan dashboard Mayar, lalu klik **Setujui**. Kredit langsung masuk ke akun klien.
4. Klien memakai 1 kredit setiap kali memesan. **Kredit kembali otomatis** bila mentor tidak ditemukan atau pesanan dibatalkan, jadi tidak perlu refund uang.

Model ini dipilih karena aplikasi tidak bisa membaca status pembayaran Mayar secara otomatis tanpa webhook. Dengan memisahkan pembayaran dari pemesanan, proses matching 30 detik tidak tertahan oleh verifikasi. Jika ingin lebih cepat, aktifkan "Kredit langsung aktif sebelum diverifikasi" di Pengaturan. Kredit yang pembayarannya ditolak akan ditarik kembali.

### Matching mentor (seperti Gojek)
- **Sekarang (instan):** hanya mentor yang **Online** yang dihubungi.
- **Terjadwal:** hanya mentor yang jadwal mingguannya mencakup slot itu dan tidak bentrok dengan sesi lain.
- **Urutan:** mentor pilihan klien (jika ada), lalu rating tertinggi, lalu tingkat penerimaan, lalu yang paling sedikit sesi hari ini (pemerataan).
- Mentor punya **30 detik** untuk menerima. Selama itu ada bunyi, getaran, dan push notification. Jika tidak merespons atau menolak, permintaan dialihkan otomatis ke mentor berikutnya, **maksimal 3 mentor**. Setelah itu pesanan gagal dan kredit dikembalikan.
- Mentor yang **2 kali berturut-turut** melewatkan permintaan otomatis dijadikan Offline.
- Pengingat dikirim 10 menit sebelum sesi terjadwal. Sesi otomatis selesai setelah 60 menit.

### Honor mentor
- Setiap sesi selesai, **70% harga** masuk ke saldo mentor.
- Mentor mengajukan penarikan dengan minimum Rp100.000. PPh 21 (2,5%, bisa diubah) dipotong otomatis.
- Admin membuka **Penarikan**, mentransfer jumlah *Ditransfer* lewat internet banking, lalu klik **Sudah transfer** dan mengisi nomor referensi.

> Tarif PPh 2,5% adalah asumsi umum untuk honor bukan pegawai (50% × 5%). Mohon konfirmasi ke konsultan pajak.

### Dashboard admin
- **Ringkasan:** pesanan hari ini, sesi berlangsung, tingkat keberhasilan matching, rata-rata waktu dapat mentor, mentor online, rating rata-rata, dan grafik 14 hari.
- **Keuangan:** kas masuk, pendapatan diakui, bagian Primajana, saldo mentor (utang honor), honor yang sudah ditransfer, PPh dipotong, dan kredit klien yang belum dipakai. Tersedia laporan bulanan, rekap per mentor, dan jurnal transaksi. Semua bisa diekspor ke CSV.
- **Mentor & Performa:** tingkat penerimaan, jumlah terlewat/ditolak, kecepatan respons, rating, pendapatan, dan label otomatis (mis. "Penerimaan rendah", "Respons lambat"). Admin juga bisa menyetujui atau menangguhkan mentor dan memberi lencana terverifikasi.
- **Pesanan:** semua pesanan, dengan tombol refund kredit. **Isi chat tidak bisa dibaca admin**, sesuai privasi yang Anda minta.
- **Klien:** daftar klien, penyesuaian kredit, penangguhan akun, dan tambah admin.
- **Pengaturan:** harga, link Mayar, aturan, bidang mentoring, dan opsi auto-approve mentor.

---

## Batasan (karena memakai layanan gratis)

- **Kapasitas:** Apps Script akun Google biasa sanggup menangani 10 mentor × 5 sesi/hari dengan nyaman. Aplikasi memakai *polling*, yaitu memeriksa data setiap 2–6 detik. Jika suatu saat ada lebih dari ±50 pengguna aktif bersamaan, pertimbangkan Google Workspace atau server sendiri.
- **Video:** koneksi langsung (P2P) berhasil di sebagian besar jaringan. Di jaringan yang sangat ketat (sebagian Wi-Fi kantor/kampus), koneksi bisa gagal. Untuk itu ada tombol **Jitsi** sebagai cadangan, dengan catatan meet.jit.si meminta salah satu peserta login Google/GitHub untuk membuka ruang. Jika sering gagal, isi server TURN di `ICE_SERVERS` pada `config.js`.
- **Zona waktu:** form jadwal memakai WITA (UTC+8). Klien di WIB/WIT tetap melihat jam dalam WITA.
- **Arsip:** chat & notifikasi berumur lebih dari 90 hari dipindah ke sheet `_Arsip` setiap tanggal 1. Data pesanan dan keuangan tidak diarsipkan.
- **Lupa kata sandi:** belum ada reset lewat email. Pengguna menghubungi admin lewat WhatsApp bantuan.

## Memperbarui tampilan
Setelah mengubah file di `mentor/`, naikkan versi `?v=1` menjadi `?v=2` di `index.html` dan `sw.js`, serta ubah `VERSION` di `sw.js`. Dengan begitu HP pengguna akan mengambil versi baru.

## Uji lokal (opsional, butuh Node.js)
```bash
node test/run.js        # 34 skenario backend (matching 30 dtk, 3x gagal, honor, PPh, keamanan)
node test/server.js     # coba aplikasi di http://localhost:8787/mentor/ dengan database simulasi
                        # admin@primajana.com / admin12345 · ayu@contoh.com / klien1234 · rina.demo@primajana.com / demo12345
```
