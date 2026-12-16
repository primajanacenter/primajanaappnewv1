# Menjadikan Primajana Q sebuah website (GitHub Pages)

> **Super app (Desember 2026):** server akun & langganan kini menjadi satu dengan server terpadu di folder `/server` (lihat `docs/SETUP.md` di akar repo). Folder `server/` lama sudah dihapus; isi `serverUrl` dengan URL server terpadu ditambah `?app=stats` atau `?app=q`. Harga & tautan Mayar diatur dari Dashboard Primajana → Produk.

Hasil akhirnya adalah alamat seperti **`https://NAMA-AKUN.github.io/NAMA-REPO/q/`**. Siapa pun bisa langsung membukanya di browser, seperti Datawrapper.

Semua langkah di bawah dilakukan lewat browser, tanpa terminal.

---

## Langkah 1 — Upload ke GitHub

1. Buka repo Anda di github.com → **Add file → Upload files**.
2. Seret folder **`q`** ke halaman itu → **Commit changes**.

Kalau folder `q` sudah pernah diupload, upload ulang saja. Berkas yang sama akan ditimpa.

Berkas penting untuk website (semuanya di dalam folder `q/`):

| Berkas | Fungsi |
|---|---|
| `index.html` | aplikasinya (satu berkas) |
| `config.js` | pengaturan: Client ID Google (Langkah 3) |
| `privacy.html` | kebijakan privasi (diminta Google di Langkah 3) |

---

## Langkah 2 — Nyalakan GitHub Pages

1. Di repo Anda: **Settings → Pages** (menu kiri).
2. **Source:** *Deploy from a branch*.
3. **Branch:** `main`, folder **`/ (root)`** → **Save**.
4. Tunggu 1–3 menit, lalu muat ulang halaman Settings → Pages. Akan muncul alamat situs, misalnya `https://namaanda.github.io/repo-anda/`.
5. **Alamat aplikasi = alamat itu + `q/`**, contohnya `https://namaanda.github.io/repo-anda/q/`.

> **Repo harus Public** untuk GitHub Pages gratis. Jika repo Anda Private, pilih salah satu: jadikan Public, berlangganan GitHub Pro, atau pakai **Netlify Drop** (https://app.netlify.com/drop: seret folder `q`, langsung dapat alamat).
>
> Catatan: GitHub Pages menerbitkan **seluruh isi repo** sebagai situs. Jangan menyimpan data pasien di repo.

Sampai langkah ini **website sudah bisa dipakai**. Data tersimpan di browser masing-masing pengguna, dan tombol "Masuk dengan Google" belum muncul.

---

## Langkah 3 — Tombol "Masuk dengan Google" (opsional, sekali saja)

Dengan tombol ini, pengguna bisa menyimpan dataset ke Google Spreadsheet di Drive mereka sendiri, sehingga data bisa dibuka dari laptop maupun HP.

### 3a. Buat proyek Google Cloud
1. Buka https://console.cloud.google.com, lalu login dengan akun Google Anda.
2. Klik pemilih proyek di atas → **Proyek baru** → nama: `Primajana Q` → **Buat**.

### 3b. Aktifkan API
1. Menu ☰ → **API & Layanan → Library**.
2. Cari **Google Drive API** → **Aktifkan**. (Primajana Q tidak memerlukan Google Sheets API.)

### 3c. Layar persetujuan (OAuth consent screen / "Google Auth Platform")
1. Menu ☰ → **API & Layanan → Layar persetujuan OAuth**. Di tampilan baru namanya **Google Auth Platform**. Klik **Mulai**.
2. **Nama aplikasi:** `Primajana Q` · **Email dukungan:** email Anda.
3. **Audiens:** **Eksternal**.
4. **Info kontak:** email Anda → setujui kebijakan → **Buat**.
5. Bagian **Akses Data** (*Data Access*) → **Tambahkan cakupan**, centang:
   - `.../auth/drive.file`
   - `openid`
   - `.../auth/userinfo.email`

   Ketiganya **tidak sensitif**, jadi tidak perlu verifikasi Google. → **Simpan**.
6. Bagian **Branding** (jika ada isian tautan): Halaman beranda = alamat aplikasi Anda; Kebijakan privasi = alamat aplikasi + `privacy.html`.
7. Bagian **Audiens** → **Publikasikan aplikasi** (*Publish app*) → status menjadi **Dalam produksi**.

   Jika tetap "Testing", hanya email yang Anda daftarkan sebagai *pengguna uji* yang bisa masuk.

### 3d. Buat Client ID
1. **Klien** (*Clients*), atau **Kredensial → Buat kredensial → ID klien OAuth**.
2. **Jenis aplikasi:** **Aplikasi web** · **Nama:** `Primajana Q web`.
3. **Asal JavaScript yang diizinkan** (*Authorized JavaScript origins*) → **Tambahkan URI** → `https://namaanda.github.io`.

   Isi tanpa nama repo, tanpa `/q`, dan tanpa garis miring di akhir.
4. **URI pengalihan:** biarkan kosong → **Buat**.
5. Salin **Client ID** (berakhiran `.apps.googleusercontent.com`).

### 3e. Pasang Client ID
1. Di GitHub, buka `q/config.js` → klik ikon **pensil** (Edit).
2. Ubah baris `googleClientId: ''` menjadi, misalnya, `googleClientId: '1234567890-abc123.apps.googleusercontent.com'`.
3. **Commit changes**, tunggu 1–2 menit, lalu buka ulang website. Tombol **Masuk dengan Google** akan muncul di kanan atas.

Jangan lupa mengganti tulisan *(isi alamat email pengelola)* di `privacy.html` dengan email Anda.

### 3f. Akun, Premium, dan riwayat (server)
Pasang server di folder `server/` (panduan: `server/BACA-SAYA.md`), lalu isi `serverUrl` di `config.js`. Server Primajana Q **terpisah** dari server Primajana Stats. Setelah `googleClientId` dan `serverUrl` terisi:
- memakai data sendiri wajib masuk dengan Google (proyek contoh tetap bebas dan tanpa batas);
- paket Gratis berlaku untuk data sendiri: 1 proyek, 3 dokumen, 10.000 kata, media 10 menit (ubah di `freeLimits`);
- Area Member, riwayat, dan pembayaran Mayar.id aktif.

> **Bila Primajana Stats sudah berjalan di domain yang sama** (misalnya `https://primajana.com/stats/` dan `https://primajana.com/q/`), Anda **tidak perlu** membuat proyek Google Cloud dan Client ID baru. Pakai Client ID yang sama di `q/config.js` dan di `server/Kode.gs` Primajana Q; pastikan Google Drive API aktif. Asal JavaScript `https://primajana.com` berlaku untuk kedua aplikasi.

---

## Cara kerja penyimpanan

| | Tanpa login | Masuk dengan Google |
|---|---|---|
| Lokasi data | browser di perangkat itu (IndexedDB) | folder "Primajana Q" di Google Drive pengguna: satu berkas `.pjq.json` per proyek, plus berkas dokumen/PDF/gambar/rekaman |
| Bisa dibuka di perangkat lain | tidak (kecuali lewat **Simpan salinan (.pjq)** lalu impor) | ya |
| Data terkirim ke server Anda | tidak | tidak (langsung browser ↔ Google) |
| Akses Google | — | hanya berkas yang dibuat aplikasi ini (`drive.file`) |

Saat pengguna pertama kali masuk, aplikasi menawarkan untuk menyalin proyek yang ada di browser ke Google Drive.

## Memperbarui website

`index.html` adalah hasil gabungan kode di `src/` dan `web/`. Jangan mengeditnya langsung: ubah sumbernya lalu jalankan `npm run build`, kemudian upload folder `q` lagi. Berkas `contoh-data/contoh_wawancara_audio.mp3` dan `.vtt` dipakai oleh proyek contoh audio, jadi ikut diunggah.

## Pemecahan masalah

| Gejala | Solusi |
|---|---|
| Alamat `.../q/` menampilkan 404 | Tunggu beberapa menit setelah mengaktifkan Pages. Pastikan berkas `q/index.html` ada di repo |
| Tombol "Masuk dengan Google" tidak muncul | `config.js` belum berisi Client ID, atau browser masih memakai versi lama (Ctrl+F5) |
| Error `origin_mismatch` | Asal JavaScript di Client ID harus persis `https://namaanda.github.io` atau `https://primajana.com` |
| "Akses diblokir: aplikasi sedang diuji" | Publikasikan aplikasi OAuth (Langkah 3c no. 7) atau tambahkan email sebagai pengguna uji |
| Jendela login tidak muncul | Izinkan pop-up untuk situs ini |
| "Sesi Google berakhir" | Token Google berlaku sekitar 1 jam. Klik "Masuk" lagi; proyek tidak hilang |
| PDF tidak terbaca | PDF.js dimuat dari internet saat pertama membuka PDF; periksa koneksi. PDF hasil pindai tidak memiliki teks, tetapi wilayah halaman tetap dapat dikode |
| Contoh audio tidak termuat | Pastikan folder `contoh-data/` ikut terunggah. Membuka `index.html` langsung dari disk (file://) memblokir pemuatan berkas; pakai `npm run serve` |
| Penyimpanan browser penuh | Hapus proyek lama atau masuk dengan Google agar rekaman disimpan di Drive |
