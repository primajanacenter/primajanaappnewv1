# Konten premium (TKA, LPDP, Kelas SKD): cara kerja dan cara memperbarui

## Aturan utama

**File premium tidak boleh ada di GitHub.** Semua file di GitHub Pages bisa dibuka siapa pun lewat URL,
tanpa login dan tanpa pemeriksaan pembayaran. Konten premium disimpan di Google Drive dan hanya dikirim
oleh server (`getLesson`) ke akun yang punya akses dari pembayaran Mayar.

| Kelas | ID kelas | Gratis | Dibuka oleh produk (scope) |
|---|---|---|---|
| TKA per mapel (21) | `tka-<mapel>` | Paket 1 | `TKA-<MAPEL>` (`tka.<mapel>`), `BND-TKA` (`tka.all`), All Access |
| TKA tes minat | `tka-minat` | – | semua produk TKA (`tka.minat`) |
| TBS LPDP | `lpdp-tbs` | Sinonim-Antonim + latihan 1 | `LPDP-TBS` (`lpdp.tbs`) |
| SKD Materi Inti | `skd-materi-inti` | Pancasila + latihan 1, Pengantar TIU | `SKD-LENGKAP`, per bagian: `SKD-MATERI`, `SKD-LATIHAN`, `SKD-TRYOUT-1/3` |

## Yang ada di GitHub (publik)

- `tka/sma/`: halaman informasi TKA (beranda, daftar mapel, FAQ, harga, tes minat gratis).
  Tombol tryout dan beli diarahkan ke aplikasi (`/#/pelajaran/…`, `/#/kelas/…`).
- `404.html`: alamat lama (`/tka/sma/tryout-…`, `/lpdp/…`, `/cpns-dosen/…`, termasuk tautan rahasia lama)
  dialihkan ke pelajaran yang sama di aplikasi, lalu server memeriksa aksesnya.

## Memperbarui konten

1. Taruh file sumber di `private/sumber/tka/`, `private/sumber/lpdp/`, `private/sumber/cpns-dosen/`.
   Folder `private/` tidak ikut ke GitHub (lihat `.gitignore`).
2. Jalankan `python3 scripts/build_konten_premium.py`. Hasilnya `private/konten-premium.zip`.
3. Uji: `node server/test/konten.js`. Semua harus lulus: tamu dan pengguna yang belum bayar tidak bisa membuka
   pelajaran premium, dan setiap kelas terbuka setelah produknya dibayar.
4. Unggah `konten-premium.zip` ke Google Drive (jangan dibagikan). Salin ID file dari URL-nya.
5. Apps Script → Project Settings → Script Properties → `KONTEN_ZIP_ID` = ID tadi.
6. Jalankan fungsi `importKontenAwal` dari editor. Kalau log menulis "waktu hampir habis", jalankan lagi.
   Impor ulang memperbarui isi, tidak menggandakan.

## Pembeli lama

Pembeli yang dulu menerima tautan rahasia lewat Mayar kini membuka konten lewat akun. Akses mereka terbuka bila
transaksinya tercatat dari webhook dengan email yang sama dengan akun mereka. Bila email pembayarannya berbeda,
mereka bisa memakai "Klaim pembelian" di halaman Langganan & akses (`/#/akses`), atau admin memberi akses manual
di Dashboard → Pengguna.
