# Menjadikan Primajana Stats sebuah website (GitHub Pages)

> **Super app (Desember 2026):** server akun & langganan kini menjadi satu dengan server terpadu di folder `/server` (lihat `docs/SETUP.md` di akar repo). Folder `server/` lama sudah dihapus; isi `serverUrl` dengan URL server terpadu ditambah `?app=stats` atau `?app=q`. Harga & tautan Mayar diatur dari Dashboard Primajana → Produk.

Hasil akhirnya adalah alamat seperti **`https://NAMA-AKUN.github.io/NAMA-REPO/stats/`**. Siapa pun bisa langsung membukanya di browser, seperti Datawrapper.

Semua langkah di bawah dilakukan lewat browser, tanpa terminal.

---

## Langkah 1 — Upload ke GitHub

1. Buka repo Anda di github.com → **Add file → Upload files**.
2. Seret folder **`stats`** ke halaman itu → **Commit changes**.

Kalau folder `stats` sudah pernah diupload, upload ulang saja. Berkas yang sama akan ditimpa.

Berkas penting untuk website (semuanya di dalam folder `stats/`):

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
5. **Alamat aplikasi = alamat itu + `stats/`**, contohnya `https://namaanda.github.io/repo-anda/stats/`.

> **Repo harus Public** untuk GitHub Pages gratis. Jika repo Anda Private, pilih salah satu: jadikan Public, berlangganan GitHub Pro, atau pakai **Netlify Drop** (https://app.netlify.com/drop: seret folder `stats`, langsung dapat alamat).
>
> Catatan: GitHub Pages menerbitkan **seluruh isi repo** sebagai situs. Jangan menyimpan data pasien di repo.

Sampai langkah ini **website sudah bisa dipakai**. Data tersimpan di browser masing-masing pengguna, dan tombol "Masuk dengan Google" belum muncul.

---

## Langkah 3 — Tombol "Masuk dengan Google" (opsional, sekali saja)

Dengan tombol ini, pengguna bisa menyimpan dataset ke Google Spreadsheet di Drive mereka sendiri, sehingga data bisa dibuka dari laptop maupun HP.

### 3a. Buat proyek Google Cloud
1. Buka https://console.cloud.google.com, lalu login dengan akun Google Anda.
2. Klik pemilih proyek di atas → **Proyek baru** → nama: `Primajana Stats` → **Buat**.

### 3b. Aktifkan API
1. Menu ☰ → **API & Layanan → Library**.
2. Cari **Google Sheets API** → **Aktifkan**.
3. Cari **Google Drive API** → **Aktifkan**.

### 3c. Layar persetujuan (OAuth consent screen / "Google Auth Platform")
1. Menu ☰ → **API & Layanan → Layar persetujuan OAuth**. Di tampilan baru namanya **Google Auth Platform**. Klik **Mulai**.
2. **Nama aplikasi:** `Primajana Stats` · **Email dukungan:** email Anda.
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
2. **Jenis aplikasi:** **Aplikasi web** · **Nama:** `Primajana Stats web`.
3. **Asal JavaScript yang diizinkan** (*Authorized JavaScript origins*) → **Tambahkan URI** → `https://namaanda.github.io`.

   Isi tanpa nama repo, tanpa `/stats`, dan tanpa garis miring di akhir.
4. **URI pengalihan:** biarkan kosong → **Buat**.
5. Salin **Client ID** (berakhiran `.apps.googleusercontent.com`).

### 3e. Pasang Client ID
1. Di GitHub, buka `stats/config.js` → klik ikon **pensil** (Edit).
2. Ubah baris `googleClientId: ''` menjadi, misalnya, `googleClientId: '1234567890-abc123.apps.googleusercontent.com'`.
3. **Commit changes**, tunggu 1–2 menit, lalu buka ulang website. Tombol **Masuk dengan Google** akan muncul di kanan atas.

Jangan lupa mengganti tulisan *(isi alamat email pengelola)* di `privacy.html` dengan email Anda.

### 3f. Akun, Premium, dan riwayat (server)
Pasang server di folder `server/` (panduan: `server/BACA-SAYA.md`), lalu isi `serverUrl` di `config.js`. Setelah `googleClientId` dan `serverUrl` terisi:
- mengunggah dataset sendiri wajib masuk dengan Google (data contoh tetap bebas);
- dataset di atas 30 baris dianalisis pada 30 baris pertama sampai pengguna berlangganan Premium;
- Area Member, riwayat, dan pembayaran Mayar.id aktif.

Pada layar persetujuan OAuth, tambahkan cakupan `openid`, `email`, `profile`, dan `drive.file`. Selama aplikasi OAuth masih berstatus *Testing*, hanya akun yang didaftarkan sebagai *test user* yang bisa masuk. Klik **Publish app** agar semua akun Google bisa masuk; cakupan `drive.file` tidak memerlukan verifikasi khusus dari Google.

---

## Cara kerja penyimpanan

| | Tanpa login | Masuk dengan Google |
|---|---|---|
| Lokasi data | browser di perangkat itu (IndexedDB) | Spreadsheet "Primajana Stats – Database" di Drive pengguna |
| Bisa dibuka di perangkat lain | tidak (kecuali lewat **Simpan proyek** lalu impor berkas .json) | ya |
| Data terkirim ke server Anda | tidak | tidak (langsung browser ↔ Google) |
| Akses Google | — | hanya berkas yang dibuat aplikasi ini (`drive.file`) |

Dataset di browser dan dataset di Google terpisah. Untuk memindahkan dataset dari browser ke Google, pakai **Simpan proyek** saat belum login, lalu masuk dengan Google dan **Impor data** berkas `.json` tersebut.

## Memperbarui website

`index.html` adalah hasil gabungan dari kode di `src/` dan `web/`. Jangan mengeditnya langsung. Kalau ada perubahan, ubah sumbernya lalu jalankan `npm run build:web`, atau minta bantuan untuk membuat ulang `index.html`. Setelah itu upload folder `stats` lagi.

## Pemecahan masalah

| Gejala | Solusi |
|---|---|
| Alamat `.../stats/` menampilkan 404 | Tunggu beberapa menit setelah mengaktifkan Pages. Pastikan Branch = `main` dan folder `/ (root)`, dan berkas `stats/index.html` ada di repo |
| Tombol "Masuk dengan Google" tidak muncul | `config.js` belum berisi Client ID, atau browser masih memakai versi lama (tekan Ctrl+F5) |
| Error `origin_mismatch` / "redirect_uri_mismatch" | Asal JavaScript di Client ID harus persis `https://namaanda.github.io` |
| "Akses diblokir: aplikasi sedang diuji" | Publikasikan aplikasi (Langkah 3c no. 7) atau tambahkan email sebagai pengguna uji |
| Jendela login tidak muncul | Izinkan pop-up untuk situs ini di browser |
| "Sesi Google berakhir" | Sesi login berlaku sekitar 1 jam. Klik "Masuk dengan Google" lagi |
