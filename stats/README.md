# Primajana Stats

> **Super app (Desember 2026):** server akun & langganan kini menjadi satu dengan server terpadu di folder `/server` (lihat `docs/SETUP.md` di akar repo). Folder `server/` lama sudah dihapus; isi `serverUrl` dengan URL server terpadu ditambah `?app=stats` atau `?app=q`. Harga & tautan Mayar diatur dari Dashboard Primajana → Produk.

**Analisis statistik untuk penelitian kesehatan** · *Statistical analysis for health research*

Primajana Stats adalah aplikasi web statistik, mirip jamovi/SPSS. Antarmukanya tersedia dalam **Bahasa Indonesia** (bahasa awal) dan **English**. Ada dua cara menjalankannya dari kode yang sama:

1. **Website** (`index.html`, mis. di GitHub Pages): langsung dibuka di browser, seperti Datawrapper. Data disimpan di browser, atau di Google Spreadsheet milik pengguna lewat tombol **Masuk dengan Google**. Panduan: **[docs/WEBSITE.md](docs/WEBSITE.md)**.
2. **Google Apps Script** (`src/`): web app di akun Google, dengan data di Spreadsheet di Drive masing-masing pengguna. Panduan: [docs/DEPLOY.md](docs/DEPLOY.md).

[English below ↓](#english)

![Tampilan Primajana Stats](docs/screenshot.png)

---

## Fitur

| Kategori | Analisis |
|---|---|
| Deskriptif | Statistik deskriptif (rerata, SD, median, kuartil, skewness/kurtosis, Shapiro-Wilk, histogram, box plot) · Tabel frekuensi |
| Uji beda | Uji t independen (Student & Welch, Levene, d Cohen) · Mann-Whitney U · Uji t berpasangan · Wilcoxon · Uji t satu sampel · ANOVA satu arah, Welch ANOVA, Kruskal-Wallis, post hoc Bonferroni/Holm · Chi-square, Yates, Fisher, Cramér's V |
| Epidemiologi & diagnostik | Tabel 2×2: OR, RR/PR, RD, NNT/NNH, fraksi atribut (desain kohort, kasus-kontrol, potong lintang) · Uji diagnostik: sensitivitas, spesifisitas, PPV, NPV, LR+/LR−, Youden, PPV/NPV menurut prevalensi · Kurva ROC (AUC DeLong, titik potong Youden) |
| Korelasi & regresi | Pearson & Spearman · Regresi linear berganda (β, VIF, plot residual) · Regresi logistik biner (OR yang disesuaikan, Nagelkerke, Hosmer-Lemeshow, tabel klasifikasi) |
| Regresi & ANOVA lanjutan | ANOVA faktorial / ANCOVA (JK tipe III, interaksi, rerata marginal, Levene) · ANOVA pengukuran berulang (Mauchly, Greenhouse-Geisser, Huynh-Feldt, post hoc, Friedman) · Regresi Poisson (IRR, offset) · Binomial negatif · Logistik ordinal · Logistik multinomial |
| Survival | Kaplan-Meier (median survival + IK), uji log-rank, kurva survival · Regresi Cox (HR, Efron, C-index) · Tabel kehidupan aktuarial |
| Besar sampel & power | Beda dua rerata, berpasangan, dua proporsi, kasus-kontrol, estimasi proporsi/rerata (koreksi populasi, design effect), korelasi, survival (Schoenfeld), power, kurva power |
| Multivariat & prediktif | Analisis faktor/PCA (KMO, Bartlett, varimax, scree) · K-means · Analisis diskriminan · Mediasi (bootstrap, Sobel) · Model prediksi risiko klinis (AUC, kalibrasi, koreksi optimisme bootstrap, skor poin) |
| Pemodelan kesehatan | Mantel-Haenszel (Breslow-Day) · Insidensi per orang-waktu (IRR eksak) · Standardisasi langsung (Fay-Feuer) & SMR · Model SIR/SEIR (vaksinasi, intervensi) · R0 dari laju pertumbuhan · Tabel kehidupan & harapan hidup · DALY (YLL + YLD) |
| Peta dan spasial | Peta tematik (choropleth: kuantil, Jenks, interval sama, manual) · Simbol proporsional · Peta titik · Peta kepadatan (heatmap) · Peta klaster titik (Clark-Evans) · Dot density · Moran's I dan LISA · Hotspot Getis-Ord Gi* · Batas 38 provinsi dan 514 kabupaten/kota bawaan, atau unggah GeoJSON/TopoJSON/Shapefile · Peta interaktif dengan peta dasar publik (OpenStreetMap, CARTO, citra satelit Esri, OpenTopoMap) |
| Ekonomi kesehatan | CEA/CUA (ICER, dominasi, NMB, bidang CE, CEAC) · Pohon keputusan + tornado · Model Markov kohort · Costing (ABC, unit cost) · Perbandingan biaya per pasien (bootstrap) · Analisis dampak anggaran |

Fitur lain:
- **Mode Navigator:** panduan langkah demi langkah dari menyiapkan data, mengenali variabel, memilih uji lewat pertanyaan sederhana, mengisi pengaturan, membaca hasil, sampai mengunduh Word/PDF. Data contoh bisa dibuka dengan satu klik.
- **Pustaka uji:** penjelasan setiap uji (apa itu, kapan dipakai, syarat variabel dan skala data, asumsi, contoh sederhana, contoh pertanyaan penelitian, cara membaca hasil).
- **Tooltip** di setiap isian dan tombol.
- **Tampilan ponsel:** panel Data dan Hasil bergantian, menu analisis tampil sebagai lembar bawah.
- Impor **CSV** (pemisah koma, titik koma, atau tab; desimal koma Indonesia dikenali otomatis) dan **Excel** (.xlsx/.xls/.ods).
- Tipe variabel numerik, nominal, dan ordinal, beserta pengaturan urutan kategori (kategori pertama menjadi referensi).
- Hasil langsung diperbarui setiap kali opsi diubah, seperti di jamovi. Analisis tersimpan per dataset dan dimuat ulang saat dataset dibuka lagi.
- **Interpretasi otomatis yang lengkap** untuk setiap analisis (Indonesia/English): penjelasan hasil, kesimpulan H₀, peringatan asumsi, dan kalimat siap pakai format APA. Teksnya bisa diedit.
- **Hasil bisa diedit:** judul analisis, judul tabel, sembunyikan tabel atau grafik, tambah catatan peneliti, dan duplikat analisis.
- **Editor grafik:** judul, subjudul, label sumbu, keterangan, palet warna (termasuk abu-abu untuk cetak hitam-putih), ukuran, rentang sumbu, elemen visual (label nilai, garis rerata, kurva normal, legenda, pita IK, titik potong optimal, dll.), dan garis referensi berlabel.
- **Unduh Word (.docx)** dengan tabel bergaya APA, grafik, interpretasi, dan nomor halaman; **PDF** A4 dengan margin rapi; atau **HTML**.
- **Tur panduan** saat pertama kali membuka aplikasi, dan untuk hasil analisis pertama (tombol ? untuk mengulang).
- Pemisah desimal mengikuti bahasa (0,05 / 0.05) atau bisa diatur manual.
- **Privasi:** aplikasi berjalan sebagai akun pengguna, jadi setiap orang memakai spreadsheet "Primajana Stats – Database" di Drive-nya sendiri. Perhitungan statistik dilakukan di browser.

## Akurasi

Semua perhitungan diuji otomatis terhadap **scipy, statsmodels, lifelines, scikit-learn, pingouin, dan factor_analyzer** (`test/stats.test.js`, `test/stats-adv.test.js`). Algoritmanya mengikuti standar yang sama dengan R/SPSS:
- Shapiro-Wilk: Royston AS R94
- Mann-Whitney dan Wilcoxon: eksak bila n < 50 tanpa *ties*, selain itu pendekatan normal dengan koreksi kontinuitas
- AUC: metode DeLong
- Kaplan-Meier: IK log-log (Greenwood eksponensial)

## Struktur proyek

```
src/                 ← kode yang di-push ke Apps Script (rootDir clasp)
  appsscript.json    manifest: web app, berjalan sebagai pengguna, akses: siapa pun berakun Google
  Code.js            doGet() dan fungsi API server (api_*)
  Db.js              "database" Google Spreadsheet
  Index.html         kerangka halaman
  Styles.html        CSS
  StatsCore.html     mesin statistik dasar (JavaScript murni)
  StatsAdv.html      mesin statistik lanjutan (GLM, Cox, multivariat, epidemiologi, ekonomi kesehatan)
  Analyses.html      definisi analisis dasar, opsi, dan tabel hasil
  Analyses2.html     definisi analisis lanjutan
  Charts.html        grafik SVG tanpa dependensi
  I18n.html          terjemahan Indonesia & English
  I18n2.html         terjemahan untuk analisis lanjutan, tooltip, dan Navigator
  I18n3.html         terjemahan peta, menu, sitasi, lisensi, bagikan, statistik
  I18n4.html         terjemahan panduan di layar Navigator, migrasi ke RStudio, akun, dan paket
  Account.html       akun Google, sesi, paket Gratis/Premium, batas 30 baris
  RExport.html       pembuat skrip R dan panduan migrasi ke RStudio
  About.html         metadata, format sitasi, tautan bagikan, penghitung penggunaan
  Validation.html    hasil validasi (dibuat otomatis: npm run validate)
  GeoIdn.html        batas wilayah Indonesia (38 provinsi, 514 kabupaten/kota)
  Geo.html           mesin geografis: pencocokan nama wilayah, klasifikasi, bobot spasial, Moran, LISA, Gi*
  Analyses3.html     analisis peta dan spasial
  Guide.html         penjelasan setiap uji, tooltip isian, pohon keputusan Navigator
  Samples.html       salinan data contoh (dibuat otomatis oleh web/build-samples.js)
  Import.html        pembaca CSV / Excel
  Docx.html          pembuat dokumen Word (.docx) tanpa pustaka luar
  Api.html           pembungkus google.script.run
  App.html           antarmuka pengguna
index.html           website siap pakai (hasil `npm run build:web`, jangan diedit langsung)
config.js            pengaturan website (Google Client ID)
privacy.html         kebijakan privasi website
web/                 backend website (IndexedDB + Google Sheets API) dan skrip build
test/                uji otomatis (node --test)
dev/                 pratinjau lokal dengan backend tiruan
contoh-data/         dataset contoh (sintetis) untuk mencoba
docs/DEPLOY.md       panduan deploy lengkap
server/              server akun, Premium (webhook Mayar.id), riwayat, dan statistik (Apps Script + Spreadsheet)
LICENSE.txt          lisensi freeware; NOTICE.txt: lisensi pihak ketiga; CITATION.cff: data sitasi
```

## Mulai cepat

Aplikasi ini berada di folder `stats/` dalam repo induk. Jalankan semua perintah dari folder `stats/`. Workflow GitHub-nya ada di `.github/workflows/stats-*.yml` di akar repo.

Panduan langkah demi langkah ada di **[docs/DEPLOY.md](docs/DEPLOY.md)**.

```bash
npm install                          # memasang clasp
npx clasp login                      # login akun Google
cp .clasp.json.example .clasp.json   # isi scriptId (lihat docs/DEPLOY.md)
npm test                             # jalankan semua uji
npm run push                         # unggah src/ ke Apps Script
npm run deploy                       # buat deployment web app
```

Untuk mencoba antarmuka tanpa Google, jalankan `npm run preview` lalu buka `dev/preview.html` di browser. Data pratinjau disimpan di localStorage browser.

## Menambah bahasa atau analisis

- **Bahasa:** salin blok `dict.en` di `src/I18n.html`, terjemahkan, lalu tambahkan opsinya di `#langSelect` (Index.html) dan di dialog pengaturan (App.html). Uji `test/app.test.js` akan gagal kalau ada kunci terjemahan yang terlewat.
- **Analisis:** tambahkan objek `{ id, cat, title, fields, run }` di `src/Analyses.html`, lalu tambahkan teks terjemahannya dan sebuah skenario di `test/app.test.js`.

## Batasan

- Satu spreadsheet menampung paling banyak 10 juta sel. Versi web membatasi impor 2 juta sel per dataset.
- Membaca berkas Excel butuh internet, karena pustaka SheetJS dimuat dari CDN. CSV bisa dibaca tanpa internet.
- Aplikasi yang belum diverifikasi Google akan menampilkan peringatan "Google belum memverifikasi aplikasi ini" saat izin pertama. Lihat docs/DEPLOY.md.

## Lisensi

Freeware dengan kode tertutup: **Primajana Stats Freeware License 1.0**. Lihat [LICENSE.txt](LICENSE.txt) dan [NOTICE.txt](NOTICE.txt). Hak cipta (c) 2026 Ngakan Putu Anom Harjana, dosen dan peneliti Universitas Udayana. Hosting dan pengelolaan aplikasi: PT Primajana Bagia Mesari. DOI Zenodo: [10.5281/zenodo.24717471](https://zenodo.org/records/24717471).

## Baru di versi 4.3

- **Lebar panel dapat diatur seperti RStudio**: seret garis pemisah antara panel data (kiri) dan panel hasil (kanan). Tombol pada garis pemisah memperlebar salah satu panel sepenuhnya, klik dua kali mengembalikan ukuran semula, dan pintasan Ctrl+Shift+1 / Ctrl+Shift+2 / Ctrl+Shift+0 menampilkan panel data, panel hasil, atau keduanya. Ukuran diingat per perangkat. Di HP tetap memakai tab Data dan Hasil.
- **Skrip Migrasi ke RStudio lebih tahan banting**: hanya karakter ASCII (aman untuk semua versi R dan pengaturan bahasa, termasuk R lama di Windows), paket dipasang dari CRAN dengan alamat server yang jelas, setiap analisis dijalankan terpisah sehingga satu error tidak menghentikan analisis lain, folder kerja diarahkan otomatis ke folder skrip, dan ringkasan akhir menampilkan analisis yang gagal beserta sessionInfo().

## Baru di versi 4.2

- **Akun Google** (tanpa kata sandi): wajib untuk mengunggah dataset sendiri; data contoh tetap bisa dipakai tanpa masuk. Dataset dan hasil tersimpan di Google Drive pengguna.
- **Area Member**: profil, status paket, data tersimpan, dan riwayat aktivitas.
- **Gratis dan Premium**: semua uji dan peta gratis untuk data contoh dan dataset sampai 30 baris. Dataset lebih besar dianalisis pada 30 baris pertama sampai pengguna upgrade. Paket Premium: Rp30.000/bulan, Rp79.000/3 bulan, Rp149.000/6 bulan, Rp249.000/12 bulan, dibayar lewat Mayar.id dan aktif otomatis melalui webhook (lihat `server/BACA-SAYA.md`).
- Menu analisis dan peta tampil sebagai panel yang pas di layar HP dan tablet serta dapat digulir; bilah atas tidak lagi melebar di HP.

## Baru di versi 4.1

- **Migrasi ke RStudio**: tombol di atas hasil membuat paket zip berisi data, skrip R lengkap untuk setiap analisis, proyek RStudio (.Rproj), dan panduan Word langkah demi langkah dengan cara membaca keluaran R dan interpretasinya. Setiap langkah diikuti pengecekan otomatis (`cek()`) yang membandingkan angka R dengan angka Primajana Stats. Prosedur acak (bootstrap, k-means, simulasi) memakai pembangkit acak dan seed yang sama dengan aplikasi.
- **Panduan di layar Navigator**: tombol *Tunjukkan di layar* menampilkan langkah demi langkah dengan sorotan pada bagian layar yang dimaksud, termasuk setiap isian uji yang dipilih.
- **Urutan hasil**: pilih *Lama di atas* (bawaan) atau *Baru di atas*; laporan Word/PDF mengikuti urutan yang sama.
- Menu **Analisis** dan **Peta** terpisah, dan daftar menu dapat digulir di HP.

## Cara mengutip

Harjana, N. P. A. (2026). *Primajana Stats* (Versi 4.3.0) [Perangkat lunak komputer]. Universitas Udayana. https://doi.org/10.5281/zenodo.24717471

Format lain (Vancouver, Harvard, IEEE, BibTeX, RIS) ada di menu **Kutip** aplikasi dan di [CITATION.cff](CITATION.cff). Laporan validasi: [docs/VALIDASI.md](docs/VALIDASI.md).

---

<a id="english"></a>
## English

Primajana Stats is a statistics web app for health research, similar to jamovi/SPSS, running on **Google Apps Script**. Each user's data are stored in a **Google Sheet in their own Drive**. The interface is available in **Bahasa Indonesia** (default) and **English**, switchable at any time.

**Analyses:**
- Descriptives and frequencies
- t-tests (Student/Welch/paired/one-sample), Mann-Whitney, Wilcoxon
- One-way ANOVA, Welch ANOVA, Kruskal-Wallis, Bonferroni/Holm post hoc tests
- Chi-square, Fisher's exact test
- 2×2 epidemiology (OR, RR/PR, RD, NNT)
- Diagnostic accuracy (sensitivity, specificity, PPV/NPV, likelihood ratios)
- ROC curves (DeLong AUC, Youden cut-off)
- Pearson/Spearman correlation
- Linear and binary logistic regression
- Kaplan-Meier survival with the log-rank test
- Factorial ANOVA/ANCOVA, repeated-measures ANOVA, Poisson, negative binomial, ordinal and multinomial regression
- Cox regression, actuarial life tables, sample size & power
- PCA/factor analysis, K-means, discriminant analysis, mediation, clinical prediction models
- Mantel-Haenszel, person-time rates, standardisation/SMR, SIR/SEIR, R0, life expectancy, DALY
- Cost-effectiveness (ICER, CE plane, CEAC), decision trees, Markov models, costing, budget impact

All results are verified against scipy/statsmodels/lifelines in the automated tests.

**Website:** `index.html` is a stand-alone build (browser storage, optional "Sign in with Google" that stores data in the user's own Google Sheet via the Sheets API with the `drive.file` scope). Host it on GitHub Pages: see [docs/WEBSITE.md](docs/WEBSITE.md). Rebuild with `npm run build:web`.

**Apps Script deploy:** see [docs/DEPLOY.md](docs/DEPLOY.md). In short: `npm install` → `npx clasp login` → put your script id in `.clasp.json` → `npm run push` → `npm run deploy`. Alternatively, copy the files from `src/` into the Apps Script editor by hand.

**Privacy:** the web app executes as the accessing user (`USER_ACCESSING`), so each user's datasets live in their own "Primajana Stats – Database" spreadsheet. Statistics are computed in the browser.

**Local preview:** `npm run preview`, then open `dev/preview.html` (uses a localStorage mock backend).

**Tests:** `npm test` (Node ≥ 20). To regenerate the reference values: `pip install numpy scipy statsmodels lifelines scikit-learn && python test/make_reference.py`.
