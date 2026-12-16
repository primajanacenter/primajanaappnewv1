# Panduan Deploy Primajana Stats (Google Apps Script)

Ada tiga cara deploy:

- **Cara C — 3 berkas** (paling mudah, tanpa terminal): salin-tempel isi folder `apps-script-sederhana/`.
- **Cara A — clasp:** lewat terminal, terhubung dengan GitHub.
- **Cara B — 27 berkas:** salin-tempel semua isi folder `src/`.

---

## Cara C — 3 berkas (disarankan untuk pemula)

1. Buka https://script.google.com → **Proyek baru** → klik "Proyek tanpa judul" → beri nama `Primajana Stats`.
2. **Setelan proyek** (ikon roda gigi di kiri) → centang **Tampilkan file manifes "appsscript.json" di editor**.
3. Kembali ke **Editor** (ikon `< >`):
   - Klik `appsscript.json`, hapus semua isinya, lalu tempel isi `apps-script-sederhana/appsscript.json`.
   - Klik berkas skrip bawaan (`Kode.gs` atau `Code.gs`; namanya bebas), hapus semua isinya, lalu tempel isi `apps-script-sederhana/Kode.gs`.
   - Klik **+** → **HTML**, beri nama `Index` (tanpa `.html`), hapus isi bawaannya, lalu tempel isi `apps-script-sederhana/Index.html`.
4. Klik **Simpan** (ikon disket, atau Ctrl+S).
5. Lanjutkan ke bagian [Deploy web app](#deploy-web-app).

Tips menyalin dari GitHub: buka berkasnya → klik tombol **Raw** → Ctrl+A → Ctrl+C. Atau klik ikon **Copy raw file**.

---

## Persiapan (sekali saja)

1. Siapkan akun Google. Akun pribadi Gmail bisa, akun Google Workspace kampus/rumah sakit juga bisa.
2. Aktifkan **Google Apps Script API** di https://script.google.com/home/usersettings (ubah ke *On*). Langkah ini hanya diperlukan untuk Cara A.
3. Pasang **Node.js 20 atau lebih baru** dari https://nodejs.org. Ini juga hanya untuk Cara A.

---

## Cara A — clasp (disarankan)

```bash
# 1. Ambil kode
git clone https://github.com/<akun-anda>/<repo-anda>.git
cd <repo-anda>/stats        # semua perintah npm/clasp dijalankan dari folder stats
npm install

# 2. Login ke Google (browser akan terbuka)
npx clasp login
```

**3. Buat proyek Apps Script kosong:**
- Buka https://script.google.com → **Proyek baru**.
- Beri nama "Primajana Stats".
- Buka **Setelan proyek** (ikon roda gigi) → salin **ID Skrip**.

**4. Hubungkan folder ini dengan proyek tersebut:**

```bash
cp .clasp.json.example .clasp.json
# buka .clasp.json lalu ganti PASTE_YOUR_SCRIPT_ID_HERE dengan ID Skrip
```

**5. Uji lalu unggah:**

```bash
npm test          # semua uji harus lulus
npm run push      # mengunggah isi folder src/ (menimpa berkas di proyek)
```

**6. Deploy sebagai web app** (lihat bagian [Deploy web app](#deploy-web-app) di bawah), atau dari terminal:

```bash
npm run deploy
npx clasp list-deployments     # salin ID deployment dan URL web app
```

Untuk memperbarui aplikasi setelah kode diubah:

```bash
npm run push
npx clasp update-deployment <ID_DEPLOYMENT>
```

Dengan cara ini URL web app tidak berubah.

---

## Cara B — salin-tempel di editor Apps Script

1. Buka https://script.google.com → **Proyek baru** → beri nama "Primajana Stats".
2. Buka **Setelan proyek** → centang **Tampilkan file manifes "appsscript.json" di editor**.
3. Kembali ke **Editor**, lalu buat berkas berikut dengan nama persis sama:

   | Berkas di repo | Di editor Apps Script | Jenis |
   |---|---|---|
   | `src/appsscript.json` | `appsscript.json` (timpa isinya) | — |
   | `src/Code.js` | `Code.gs` (timpa isi bawaan) | Skrip |
   | `src/Db.js` | `Db.gs` | Skrip |
   | `src/Index.html` | `Index` | HTML |
   | `src/Styles.html` | `Styles` | HTML |
   | `src/StatsCore.html` | `StatsCore` | HTML |
   | `src/StatsAdv.html` | `StatsAdv` | HTML |
   | `src/Analyses.html` | `Analyses` | HTML |
   | `src/Analyses2.html` | `Analyses2` | HTML |
   | `src/I18n.html` | `I18n` | HTML |
   | `src/I18n2.html` | `I18n2` | HTML |
   | `src/I18n3.html` | `I18n3` | HTML |
   | `src/I18n4.html` | `I18n4` | HTML |
   | `src/Account.html` | `Account` | HTML |
   | `src/RExport.html` | `RExport` | HTML |
   | `src/About.html` | `About` | HTML |
   | `src/Validation.html` | `Validation` | HTML |
   | `src/GeoIdn.html` | `GeoIdn` | HTML |
   | `src/Geo.html` | `Geo` | HTML |
   | `src/Analyses3.html` | `Analyses3` | HTML |
   | `src/Guide.html` | `Guide` | HTML |
   | `src/Samples.html` | `Samples` | HTML |
   | `src/Charts.html` | `Charts` | HTML |
   | `src/Import.html` | `Import` | HTML |
   | `src/Docx.html` | `Docx` | HTML |
   | `src/Api.html` | `Api` | HTML |
   | `src/App.html` | `App` | HTML |

   Klik **+** → **HTML** untuk berkas HTML (tulis namanya tanpa `.html`), atau **+** → **Skrip** untuk `.gs`. Hapus seluruh isi bawaan sebelum menempel.
4. Klik **Simpan** (ikon disket).

---

## Deploy web app

1. Di editor Apps Script: **Terapkan** → **Deployment baru**.
2. Klik ikon roda gigi di samping "Pilih jenis" → **Aplikasi web**.
3. Isi:
   - **Deskripsi:** Primajana Stats v1.0
   - **Jalankan sebagai:** **Pengguna yang mengakses aplikasi web** (*User accessing the web app*)
   - **Yang memiliki akses:** **Siapa saja yang memiliki Akun Google** (*Anyone with Google account*)
4. Klik **Terapkan** → **Izinkan akses** → pilih akun Anda.
5. Salin **URL aplikasi web** (berakhiran `/exec`). URL inilah yang dibagikan ke pengguna.

> **Kenapa "Pengguna yang mengakses"?** Setiap pengguna menjalankan aplikasi dengan akunnya sendiri, sehingga data yang diunggahnya tersimpan di spreadsheet "Primajana Stats – Database" di Drive-nya sendiri. Anda sebagai pemilik aplikasi **tidak dapat melihat data pengguna**. Ini penting untuk data kesehatan.

### Peringatan "Google belum memverifikasi aplikasi ini"

Saat pertama kali membuka aplikasi, setiap pengguna diminta memberi izin. Izin yang diminta:
- **Spreadsheet:** untuk membuat dan menulis database di Drive pengguna sendiri.
- **Alamat email:** untuk ditampilkan di aplikasi.

Karena aplikasinya belum diverifikasi Google, akan muncul peringatan. Pengguna dapat memilih **Lanjutan → Buka Primajana Stats (tidak aman)** untuk melanjutkan.

- Untuk pemakaian internal atau di bawah 100 pengguna, cara ini lazim dipakai.
- Untuk distribusi luas, ajukan verifikasi OAuth di Google Cloud Console. Alternatifnya, jika semua pengguna berada di satu domain Google Workspace, atur layar izin sebagai *Internal* sehingga tidak perlu verifikasi.
- Beberapa admin Workspace memblokir aplikasi yang belum diverifikasi. Jika begitu, minta admin menambahkan aplikasi ini ke daftar tepercaya.

---

## Deploy otomatis dari GitHub (opsional)

File `.github/workflows/stats-deploy.yml` (di **akar repo**, bukan di dalam `stats/`) men-deploy dari tab **Actions → stats-deploy → Run workflow**. Tambahkan *secrets* repositori di **Settings → Secrets and variables → Actions**:

| Secret | Isi |
|---|---|
| `CLASPRC_JSON` | isi berkas `~/.clasprc.json` setelah `npx clasp login` di komputer Anda |
| `SCRIPT_ID` | ID Skrip |
| `DEPLOYMENT_ID` | (opsional) ID deployment yang ingin diperbarui agar URL tetap |

Workflow `stats-test.yml` menjalankan semua uji setiap ada perubahan di folder `stats/`.

---

## Mencoba

1. Buka URL web app → tab **Data** → **Impor data** → pilih `contoh-data/contoh_hipertensi_dm.csv`.
2. Tab **Analisis** → mis. **Epidemiologi & diagnostik** → **Tabel 2×2** → paparan `merokok` (Ya), luaran `diabetes` (Ya).
3. Ganti bahasa di pojok kanan atas (ID ↔ EN).
4. Buka **Pengaturan** (ikon roda gigi) → **Buka Google Spreadsheet database** untuk melihat tempat data disimpan.

## Pemecahan masalah

| Gejala | Solusi |
|---|---|
| `clasp push` gagal: "User has not enabled the Apps Script API" | Aktifkan di https://script.google.com/home/usersettings, tunggu 1–2 menit |
| Halaman kosong / "Gagal terhubung ke server" | Pastikan semua berkas HTML sudah dibuat dengan nama yang tepat dan deployment memakai versi terbaru |
| Perubahan kode tidak muncul | URL `/exec` memakai versi deployment. Perbarui deployment (`clasp update-deployment`) atau gunakan URL `/dev` untuk pengujian |
| "Kapasitas database penuh" | Hapus dataset lama. Satu spreadsheet maksimal 10 juta sel |
| Excel gagal dibaca | Butuh internet untuk memuat pembaca Excel. Alternatifnya, simpan sebagai CSV |
| Angka terbaca sebagai teks | Buka **Atur variabel** dan ubah tipe ke *Numerik*. Pastikan sel tidak berisi satuan (mis. "70 kg") |
