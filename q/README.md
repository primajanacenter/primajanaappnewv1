# Primajana Q

> **Super app (Desember 2026):** server akun & langganan kini menjadi satu dengan server terpadu di folder `/server` (lihat `docs/SETUP.md` di akar repo). Folder `server/` lama sudah dihapus; isi `serverUrl` dengan URL server terpadu ditambah `?app=stats` atau `?app=q`. Harga & tautan Mayar diatur dari Dashboard Primajana → Produk.

**Analisis data kualitatif untuk penelitian kesehatan** · *Qualitative data analysis for health research*

Primajana Q adalah aplikasi web untuk analisis data kualitatif dan metode campuran, setara fitur utama NVivo, dengan gaya dan alur kerja yang sama seperti [Primajana Stats](https://primajana.com/stats/). Antarmukanya tersedia dalam **Bahasa Indonesia** (bahasa awal) dan **English**. Aplikasi berupa satu berkas `index.html` yang dapat di-hosting di GitHub Pages (`https://primajana.com/q/`). Proyek disimpan di browser pengguna, atau di Google Drive pengguna sendiri lewat **Masuk dengan Google**.

[English below ↓](#english)

![Tampilan Primajana Q](docs/screenshot.png)

---

## Fitur

| Kategori | Fitur |
|---|---|
| Data | Word (.docx, gaya judul dipertahankan), .odt, .txt/.md, .rtf, .html · PDF (teks dan halaman, lewat PDF.js) · gambar · audio/video · transkrip bertanda waktu (.vtt, .srt, teks `[00:01:23]`) · survei CSV/Excel (jawaban terbuka menjadi sumber, kolom lain menjadi atribut kasus) · referensi Zotero/Mendeley/EndNote/PubMed (.ris, .bib, .nbib) · tempel teks · seret berkas ke jendela |
| Coding | Pilih teks lalu ketik kode (Enter) atau kode baru · in vivo · kode terakhir sekali klik · seret teks ke kode atau kasus · coding stripes per paragraf · sorot per kode/peneliti · hapus coding sebagian · kode bertingkat dengan seret-dan-lepas, warna, deskripsi, agregasi, gabung kode · coding wilayah pada halaman PDF dan gambar · coding rentang waktu pada garis waktu audio/video · anotasi · tautan lihat-juga · memo terkait · urungkan (Ctrl+Z) |
| Audio/video | Pemutar dengan garis waktu dan coding stripes, editor transkrip (Ctrl+Space putar/jeda, Ctrl+← mundur 3 detik, Ctrl+Enter baris baru, kecepatan putar), impor .vtt/.srt, **transkripsi otomatis Whisper di browser** (eksperimental, audio tidak dikirim ke mana pun) |
| Kasus & klasifikasi | Kasus (partisipan, lokasi) dengan atribut teks/angka/tanggal · lembar atribut yang dapat disunting · impor atribut dari CSV/Excel · kasus otomatis per sumber · kasus per pembicara FGD |
| Kueri | Frekuensi kata (kata persis, kata dasar bahasa Indonesia, sinonim proyek) + awan kata · pencarian teks (frasa, wildcard, kata mirip, AND/OR/NOT/NEAR, perluasan ke kalimat/paragraf) · pohon kata · kueri coding (DAN/ATAU/KECUALI/berdekatan) dengan syarat atribut · matriks coding (kode × kode/kasus/nilai atribut/sumber, klik sel untuk kutipan) · tabulasi silang · kueri gabungan teks + kode · kueri kelompok · ko-okurensi · simpan hasil sebagai kode |
| Ringkasan | Codebook (tree map, sunburst) · kepadatan coding per sumber · ringkasan kasus dan atribut · **kurva saturasi kode** |
| Reliabilitas | Perbandingan coding dua peneliti: persentase kesepakatan dan **kappa Cohen** per karakter (seperti NVivo) atau per paragraf · **alfa Krippendorff** untuk 2+ peneliti · gabung proyek tim (.pjq/.qdpx) dengan coding setiap peneliti dipertahankan |
| Visualisasi | Awan kata, tree map, sunburst, dendrogram (klaster kata/coding/atribut), peta panas, jaringan kode, diagram perbandingan, peta proyek, pohon kata, grafik sentimen · **peta pikiran dan peta konsep** yang dapat disunting · **matriks framework** (kasus × kode, isi otomatis dari kutipan) |
| Autocoding | Menurut pembicara, menurut judul dokumen, **tema otomatis**, **sentimen bahasa Indonesia** (termasuk ejaan sehari-hari dan negasi), pola dari coding Anda (Naive Bayes) · semua hasil otomatis menjadi saran yang ditinjau |
| Asisten AI (opsional) | Dengan **kunci API milik pengguna** (Anthropic, OpenAI, Gemini, atau OpenAI-compatible), dikirim langsung dari browser: ringkas dokumen, saran codebook, autocode dengan codebook, tanya data dengan rujukan kutipan |
| Navigator | Memilih pendekatan lewat pertanyaan sederhana: **analisis tematik** (Braun & Clarke), **analisis isi** (Hsieh & Shannon), **grounded theory**, **analisis framework** (Gale dkk.), **fenomenologi/IPA**, **studi kasus** (Yin); langkah demi langkah dengan tombol yang membuka fitur terkait |
| Laporan | **Word (.docx)**, PDF, HTML: ringkasan proyek, paragraf metode, codebook, **tema–subtema–kutipan** dengan atribusi partisipan, hasil kueri dan grafik, matriks framework, memo, **ceklis COREQ (32 butir) dan SRQR (21 butir)** dengan saran otomatis, jejak audit |
| Keterbukaan | **REFI-QDA (.qdpx)** ekspor dan impor untuk NVivo, ATLAS.ti, MAXQDA, dan lainnya · **Migrasi ke RStudio**: data CSV, skrip R dengan pengecekan otomatis `cek()`, proyek .Rproj, panduan Word · salinan proyek .pjq · codebook dan segmen terkode (CSV) |

Fitur lain yang sama dengan Primajana Stats: kartu hasil yang dapat diedit (judul, sembunyikan tabel/grafik, catatan peneliti, interpretasi otomatis yang dapat diedit), panel kiri–kanan yang dapat diatur seperti RStudio (Ctrl+Shift+1/2/0), tampilan ponsel, tur panduan, tooltip, Kutip dan Bagikan, Area Member, paket Gratis/Premium lewat Mayar.id.

## Paket

- **Gratis:** semua fitur. Proyek contoh tanpa batas; data milik pengguna sampai 1 proyek, 3 dokumen, 10.000 kata, dan media 10 menit per proyek (diatur di `config.js`).
- **Premium:** tanpa batas. Rp39.000/bulan, Rp99.000/3 bulan, Rp189.000/6 bulan, Rp319.000/12 bulan. Harga diubah di lembar `paket` server. Premium Primajana Q terpisah dari Premium Primajana Stats.

## Struktur proyek

```
src/                 kode sumber (digabung menjadi index.html)
  Index.html         kerangka halaman
  Styles.css         tampilan (sama dengan Primajana Stats, palet indigo)
  Core.js            model proyek: sumber, kode, kasus, atribut, coding, memo, anotasi, set, operasi rentang, gabung proyek
  Text.js            tokenisasi, kata umum ID/EN, stemming bahasa Indonesia, pencarian teks, frekuensi kata, pohon kata, sentimen
  Analysis.js        kueri coding, matriks, tabulasi silang, ko-okurensi, kappa, alfa Krippendorff, klaster, autocoding
  Queries.js         definisi kartu hasil (19 kueri/visualisasi) dan interpretasi otomatis dwibahasa
  Viz.js             grafik SVG tanpa dependensi
  Import.js          pembaca docx/odt/rtf/html/pdf/csv/xlsx/vtt/srt/ris/bib/nbib, impor survei dan referensi
  Qdpx.js            REFI-QDA (.qdpx) ekspor/impor
  Zip.js, Docx.js    ZIP dan Word tanpa pustaka luar
  Report.js          laporan Word/PDF/HTML
  RExport.js         paket Migrasi ke RStudio
  AI.js              asisten AI dengan kunci API pengguna
  Transcribe.js      transkripsi Whisper di browser (eksperimental)
  Guide.js           Navigator metode, pustaka fitur, ceklis COREQ/SRQR
  Account.js         akun, paket, batas Gratis
  About.js           metadata, sitasi, bagikan, penghitung kunjungan
  Samples.js         data contoh (dibuat oleh web/build-samples.js)
  UI.js, App.js, Viewer.js, Results.js, Tools.js   antarmuka
web/                 backend website (IndexedDB + Google Drive), skrip build, teks data contoh
index.html           website siap pakai (hasil `npm run build`; jangan diedit langsung)
config.js            pengaturan website (Client ID Google, URL server, batas Gratis)
privacy.html         kebijakan privasi
server/              server akun, Premium (webhook Mayar.id, penerusan ke server Stats), riwayat, statistik
test/                uji otomatis (node --test), nilai rujukan dari scikit-learn, krippendorff, SciPy
contoh-data/         data contoh sintetis (teks, CSV, audio)
docs/                WEBSITE.md (pasang website), VALIDASI.md (validasi)
```

## Mulai cepat

Letakkan folder ini sebagai `q/` di repo induk (di samping `stats/`). Jalankan perintah dari folder `q/`.

```bash
npm test          # semua uji
npm run build     # membuat ulang index.html dan src/Samples.js
npm run serve     # buka http://localhost:8080
```

Panduan memasang website, Google Sign-In, dan Drive: **[docs/WEBSITE.md](docs/WEBSITE.md)**. Panduan server dan Mayar: **[server/BACA-SAYA.md](server/BACA-SAYA.md)**. Workflow GitHub `.github/workflows/q-test.yml` disalin ke `.github/workflows/` di akar repo induk.

## Batasan

- Membaca PDF (PDF.js), Excel (SheetJS), dan transkripsi otomatis (Transformers.js + Whisper) membutuhkan internet saat pertama dipakai. Teks, Word, CSV, dan semua analisis berjalan tanpa internet.
- Proyek di browser bergantung pada kuota penyimpanan browser (biasanya beberapa GB). Rekaman besar sebaiknya disimpan dengan masuk Google Drive.
- Transkripsi otomatis berjalan di perangkat pengguna dan lambat untuk rekaman panjang di laptop biasa. Hasilnya wajib diperiksa.
- Analisis sentimen dan tema otomatis adalah alat bantu heuristik, bukan pengganti penilaian peneliti.
- Ekspor wilayah PDF ke .qdpx membutuhkan ukuran halaman, yang tercatat setelah halaman PDF pernah dibuka di tab Halaman.

## Baru di versi 1.0.1

- **Bilah atas menyesuaikan lebar layar.** Tombol yang tidak muat (Kutip, Bagikan, Tentang, Tur, Navigator, Pengaturan, Bahasa, nama proyek, peneliti aktif) otomatis pindah ke menu **⋮**, yang diberi titik penanda bila ada isinya. Tombol akun selalu terlihat. Tidak ada lagi tombol yang terpotong, dari layar 1920 px sampai ponsel 320 px.
- **Petunjuk geser dan gulir.** Tab, ribbon, tabel hasil, matriks framework, lembar kasus & atribut, peta, daftar penjelajah, dialog, dan Navigator menampilkan panah di sisi yang masih memiliki isi tersembunyi, plus petunjuk singkat "Geser untuk melihat lainnya ⇆" atau "Gulir ke bawah ↓" (muncul paling banyak 3 kali per jenis di setiap perangkat). Panah dapat diklik/ketuk; roda mouse menggeser ribbon dan tab ke samping.
- Tampilan lebih ringkas untuk ponsel lanskap dan layar sangat sempit.

## Lisensi

Freeware dengan kode tertutup: **Primajana Q Freeware License 1.0**. Lihat [LICENSE.txt](LICENSE.txt) dan [NOTICE.txt](NOTICE.txt). Hak cipta (c) 2026 Ngakan Putu Anom Harjana, dosen dan peneliti Universitas Udayana. Hosting dan pengelolaan: PT Primajana Bagia Mesari. DOI Zenodo diisi di `config.js` dan `CITATION.cff` setelah rilis.

## Cara mengutip

Harjana, N. P. A. (2026). *Primajana Q* (Versi 1.0.1) [Perangkat lunak komputer]. Universitas Udayana. https://primajana.com/q/

---

<a id="english"></a>
## English

Primajana Q is a web application for qualitative and mixed-methods analysis in health research, with the main features of NVivo and the look and workflow of Primajana Stats. It imports documents, PDFs, pictures, audio/video with time-stamped transcripts, surveys and reference libraries; supports text, region and timeline coding, cases and attributes, memos, annotations, links, sets and undo; runs word frequency, text search, word trees, coding and matrix queries, crosstabs, compound and group queries, co-occurrence, code saturation curves, Cohen's kappa and Krippendorff's alpha (validated against scikit-learn and the krippendorff package), cluster analysis (validated against SciPy) and many visualisations; offers mind maps, concept maps and framework matrices; autocodes by speaker, heading, theme, Indonesian/English sentiment and learned coding patterns; offers an optional AI assistant with the user's own API key and experimental in-browser Whisper transcription; and produces Word/PDF/HTML reports with themes, quotes and COREQ/SRQR checklists, REFI-QDA (.qdpx) files for NVivo, ATLAS.ti and MAXQDA, and an RStudio migration package whose R script checks its numbers against the app.

Research data stay in the user's browser or the user's own Google Drive. The separate Primajana Q server (Google Apps Script) keeps only accounts, subscriptions (Mayar.id webhooks, with forwarding of other products' payments to the Primajana Stats server) and anonymous visit counts.
