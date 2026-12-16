# Panduan Setup Super App Primajana

Panduan ini membangun **satu server** (Google Spreadsheet + Apps Script) dan menyambungkannya ke **satu webhook Mayar**, lalu menerbitkan situs di GitHub Pages. Waktu yang dibutuhkan sekitar 60–90 menit untuk pertama kali.

> Gunakan akun Google khusus bisnis (mis. `app@primajana.com`). Akun inilah yang memiliki database, file konten premium, dan menjalankan server.

---

## Ringkasan arsitektur

```
primajana.com (GitHub Pages, repo ini)
 ├─ /              aplikasi utama: login, beranda, toko, kelas, layanan jasa, akun, DASHBOARD ADMIN
 ├─ /siapcpns/     Siap CPNS (tryout, latihan, materi, SKB, Akbar)          ┐
 ├─ /mentoring/    konsultasi chat & video dengan mentor                     │  semua memanggil
 ├─ /stats/  /q/   Primajana Stats & Primajana Q                             │  SATU server
 ├─ /press/katalog.html  katalog buku terbitan                            ┘
 └─ /assets/pj/    gaya & skrip bersama (sesi login terpadu "pj.session")

server/ (Google Apps Script, satu proyek)  ──  1 Spreadsheet database  ──  Google Drive (konten premium & unggahan)
            ▲                                                     
            └── 1 webhook Mayar  (…/exec?hook=mayar&token=…)  +  Mayar API (verifikasi, membership, rekonsiliasi)
```

---

## Langkah 1 — Spreadsheet & proyek Apps Script

1. Buat Google Spreadsheet baru, beri nama **Primajana – Database**. Salin ID-nya dari URL (`https://docs.google.com/spreadsheets/d/<ID>/edit`).
2. Buka https://script.google.com → **New project** → beri nama **Primajana Super App**.
3. Masukkan semua file dari folder `server/` (kecuali folder `server/test/`). Ada dua cara:

   **Cara A — clasp (disarankan, 5 menit).** Di komputer dengan Node.js:
   ```bash
   npm install -g @google/clasp
   clasp login
   cd server
   clasp create --type standalone --title "Primajana Super App"   # atau: salin .clasp.json.example → .clasp.json lalu isi scriptId
   clasp push
   ```
   **Cara B — salin-tempel manual.** Untuk tiap file `.gs` di `server/`, klik **+ → Script** di editor, beri nama yang sama (tanpa `.gs`), lalu tempel isinya. Buka **Project Settings → centang "Show appsscript.json"**, lalu ganti isi `appsscript.json` dengan file dari repo.

## Langkah 2 — Script Properties

**Project Settings → Script Properties → Add script property.** Nilai rahasia hanya ada di sini, tidak pernah di GitHub.

| Property | Isi |
|---|---|
| `SPREADSHEET_ID` | ID spreadsheet dari langkah 1 |
| `GOOGLE_CLIENT_ID` | OAuth Client ID untuk "Masuk dengan Google". Isi **semua** client ID yang dipakai, dipisah koma: client ID Siap CPNS/aplikasi utama (`147292358449-…`) dan client ID Stats/Q (`25874103193-…`). |
| `SUPERADMIN_EMAILS` | email pemilik, mis. `owner@primajana.com` (dipisah koma bila lebih dari satu) |
| `APP_BASE_URL` | `https://primajana.com` |
| `WEBAPP_URL` | diisi setelah langkah 4 (URL berakhiran `/exec`) |
| `MAYAR_API_KEY` | Mayar → Integrasi → API Key (Read & Write) |
| `MAYAR_BASE_URL` | `https://api.mayar.io` untuk uji (sandbox) · `https://api.mayar.id` untuk produksi |
| `WEBHOOK_TOKEN` | string acak ≥ 32 karakter. Jalankan fungsi `generateWebhookToken` lalu salin hasilnya dari log |
| `QUESTIONS_FOLDER_ID` / `QUESTIONS_SPREADSHEET_ID`, `MATERIALS_SPREADSHEET_ID` | bank soal & materi Siap CPNS (sama seperti sebelumnya; lihat `siapcpns/docs/setup-fase-3.md` dan `setup-fase-6.md`) |
| `FCM_PROJECT_ID`, `FCM_SERVICE_ACCOUNT`, `FIREBASE_WEB_CONFIG` | push notification HP (langkah 7) |
| `ANTHROPIC_API_KEY` *atau* `GEMINI_API_KEY` | opsional, untuk tombol "Buat dengan AI" di dashboard konten |

Jalankan fungsi **`checkConfig`** untuk melihat mana yang belum terisi.

## Langkah 3 — Buat semua sheet & data awal

Di editor, pilih fungsi **`setupSheets`** → **Run** → izinkan akses (Spreadsheet, Drive, layanan eksternal, email, trigger).
Hasilnya: semua sheet database, **128 produk awal** di sheet `products` (lihat `docs/produk-awal.csv`), 4 papan proyek, pengaturan mentoring, folder Drive untuk unggahan & konten premium.

Lalu jalankan **`installTriggers`** (memasang tugas terjadwal: rekonsiliasi pembayaran 15 menit, sinkronisasi membership harian, timeout mentoring per menit, dll.).

## Langkah 4 — Deploy Web App

**Deploy → New deployment → Select type: Web app**
- Execute as: **Me**
- Who has access: **Anyone**

Salin **Web app URL** (berakhiran `/exec`), lalu:
1. Isi Script Property `WEBAPP_URL` dengan URL itu.
2. Isi URL yang sama di semua modul dengan satu perintah dari folder repo:
   ```bash
   python3 scripts/atur-server.py https://script.google.com/macros/s/<ID>/exec
   ```
   Skrip ini mengubah `assets/pj/pj.js`, `siapcpns/assets/js/core/config.js`, `mentoring/js/config.js`, `stats/config.js`, dan `q/config.js` (akhiran `?app=stats` dan `?app=q` dipertahankan). Setelah itu commit dan push.

> **Setiap kali kode server diubah:** Deploy → Manage deployments → Edit → Version: **New version** → Deploy. URL tetap sama.

## Langkah 5 — Satu webhook Mayar

Pilih salah satu:
- **Dari dashboard admin (paling mudah):** setelah situs online dan Anda login sebagai superadmin, buka **Dashboard → Pengaturan & log → "Daftarkan & uji webhook"**.
- **Manual di Mayar:** Integrasi → Webhook → isi `https://script.google.com/macros/s/<ID>/exec?hook=mayar&token=<WEBHOOK_TOKEN>` → Simpan → Test.

Hanya satu URL ini untuk SEMUA produk. Riwayat webhook di dashboard Mayar kadang tertulis gagal karena Apps Script membalas dengan redirect 302; pembayaran tetap diproses dan rekonsiliasi 15 menit menangkap yang terlewat. Lihat hasil sebenarnya di **Dashboard → Pengaturan & log → Log webhook**.

## Langkah 6 — Konten premium (soal & materi berbayar)

Konten berbayar sudah **dikeluarkan dari repo publik** ke folder `private/` (diabaikan Git). Untuk memasangnya:
1. (Bila mengubah file sumber di `private/sumber/`) jalankan `python3 scripts/build_konten_premium.py`.
2. Unggah `private/konten-premium.zip` ke Google Drive akun bisnis. Klik kanan → Bagikan → salin ID file dari tautan.
3. Isi Script Property `KONTEN_ZIP_ID` dengan ID itu, lalu jalankan fungsi **`importKontenAwal`**. Bila log menulis "waktu hampir habis", jalankan lagi (melanjutkan otomatis).
4. Hasil: 24 kelas (21 mapel TKA + tes minat TKA, TBS LPDP, SKD Materi Inti), 243 pelajaran. Kelola selanjutnya dari **Dashboard → Konten & kelas**.
5. **Simpan folder `private/` di tempat aman** (mis. Google Drive pribadi). Jangan pernah meng-commit-nya ke GitHub.

## Langkah 7 — Push notification HP (Firebase, gratis)

1. https://console.firebase.google.com → Add project (boleh memakai project Google Cloud yang sama).
2. Project settings → **General → Your apps → Web app** → daftarkan → salin konfigurasi `firebaseConfig`.
3. Project settings → **Cloud Messaging → Web Push certificates → Generate key pair** → salin key (VAPID).
4. Isi Script Property `FIREBASE_WEB_CONFIG` dengan JSON: `{"apiKey":"…","authDomain":"…","projectId":"…","messagingSenderId":"…","appId":"…","vapidKey":"<VAPID>"}`.
5. Project settings → **Service accounts → Generate new private key** → isi Script Property `FCM_SERVICE_ACCOUNT` dengan seluruh isi file JSON itu, dan `FCM_PROJECT_ID` dengan ID project.
6. Isi konfigurasi web yang sama di `mentoring/js/config.js` (`FIREBASE` dan `FIREBASE_VAPID_KEY`) agar aplikasi Mentoring juga bisa mendaftarkan perangkat.
7. Pengguna mengaktifkan notifikasi dari **Akun → Aktifkan notifikasi HP**. Di iPhone, aplikasi harus dipasang ke Layar Utama terlebih dahulu (iOS 16.4+).

## Langkah 8 — Google Sign-In

Google Cloud Console → APIs & Services → Credentials → OAuth Client ID (Web) yang dipakai: tambahkan **Authorized JavaScript origins** `https://primajana.com` (dan `http://localhost:8787` bila memakai server uji lokal). Pastikan client ID ada di Script Property `GOOGLE_CLIENT_ID` dan di `assets/pj/pj.js` → `GOOGLE_CLIENT_ID`.

## Langkah 9 — Pindahkan data lama (sekali)

Isi Script Property ID spreadsheet lama, lalu jalankan fungsinya **berurutan** (semua aman diulang):

| Property | Fungsi | Isi yang dipindah |
|---|---|---|
| `OLD_CPNS_SPREADSHEET_ID` | `migrateSiapCpns` | pengguna, profil, tryout, latihan, transaksi, afiliasi, Premium aktif |
| `OLD_MENTOR_SPREADSHEET_ID` | `migrateMentoring` | klien & mentor (sandi lama tetap berlaku), sesi, chat, kredit, saldo & penarikan |
| `OLD_STATS_SPREADSHEET_ID` | `migrateStats` | pengguna & Premium Stats, riwayat pembayaran, statistik kunjungan |
| `OLD_Q_SPREADSHEET_ID` | `migrateQ` | sama untuk Primajana Q |
| `OLD_ORDER_SPREADSHEET_ID` (+ opsional `OLD_ORDER_SHEET`) | `migrateOrders` | order jasa lama (kolom id, jenis, deadline, whatsapp, biaya, status, …) |

Setelah diperiksa, hapus Script Property `OLD_*` dan `SUPABASE_*`, lalu matikan deployment server-server lama (Apps Script lama → Deploy → Manage deployments → Archive) dan proyek Supabase.

## Langkah 10 — Sambungkan produk Mayar

Lihat **`docs/PRODUK-MAYAR.md`**. Ringkasnya: produk dengan cara bayar *Tagihan dari aplikasi* langsung berfungsi tanpa setup. Untuk produk Membership atau produk digital yang dijual lewat link Mayar, isi **ID produk Mayar** di Dashboard → Produk & Mayar.

## Langkah 11 — Terbitkan di GitHub

```bash
git add .
git commit -m "Super app Primajana: satu server, satu dashboard, satu webhook Mayar"
git push origin main
```
Pastikan `private/` tidak ikut (sudah diatur di `.gitignore`; cek dengan `git status`).

## Uji coba sebelum produksi

- **Di komputer tanpa Google/Mayar:** `node server/test/run.js` (32 skenario) dan `node server/test/devserver.js` lalu buka `http://localhost:8787/__login?email=owner@primajana.com`.
- **Sandbox Mayar:** pakai `MAYAR_BASE_URL = https://api.mayar.io` dan API key sandbox (https://web.mayar.io). Lakukan satu pembelian dari aplikasi, satu lewat link produk, dan satu membership. Periksa Dashboard → Keuangan dan Log webhook. Setelah lancar, ganti ke `https://api.mayar.id` + API key produksi, lalu daftarkan ulang webhook.

## Pemecahan masalah

| Gejala | Penyebab umum |
|---|---|
| "Server belum diatur" | `API_URL` di `assets/pj/pj.js` masih `GANTI_…` |
| Login Google gagal "Token login bukan untuk aplikasi ini" | client ID belum ada di Script Property `GOOGLE_CLIENT_ID` |
| Bayar sudah, akses belum aktif | cek Log webhook. Hasil `unmapped_product` → isi ID produk Mayar di Produk, lalu petakan transaksinya di Keuangan → "perlu dipetakan" |
| Perubahan kode server tidak berlaku | belum deploy *New version* |
| Push tidak muncul | `FIREBASE_WEB_CONFIG`/`FCM_SERVICE_ACCOUNT` kosong, atau izin notifikasi ditolak di browser |
