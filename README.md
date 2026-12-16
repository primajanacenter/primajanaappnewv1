# Primajana Super App

Satu akun, satu server, satu dashboard, satu webhook Mayar untuk seluruh layanan Primajana.

| Bagian | Alamat | Isi |
|---|---|---|
| Aplikasi utama | `/` (primajana.com) | login terpadu, beranda berbentuk menu layanan (Layanan Jasa, Mentoring, Pusat Tes, Press, Stats, Q), toko & bundel, kelas (TKA, LPDP, SKD), order jasa, langganan saya, notifikasi |
| Dashboard admin | `/#/admin` | ringkasan bisnis, keuangan & laba bersih, buku besar & pengeluaran, transaksi, produk & pemetaan Mayar, order jasa, papan proyek (kanban), konten & kelas (CMS + AI), pengguna & peran, pengaturan & log webhook |
| Siap CPNS | `/siapcpns/` | tryout CAT, latihan harian, materi, SKB, Tryout Akbar, afiliasi |
| Mentoring | `/mentoring/` | konsultasi chat & video call (PWA) |
| Primajana Stats & Q | `/stats/`, `/q/` | analisis statistik & kualitatif |
| Katalog buku Press | `/press/katalog.html` | daftar buku terbitan Primajana Press |
| Server | `server/` | Google Apps Script + Google Spreadsheet (+ Drive untuk konten premium) |

**Tampilan baru (Satu Wadah untuk Banyak Pencapaian):** lihat [`docs/TAMPILAN-BARU.md`](docs/TAMPILAN-BARU.md).

Mulai di [`docs/SETUP.md`](docs/SETUP.md). **Memperbarui server Apps Script:** [`docs/DEPLOY-APPS-SCRIPT.md`](docs/DEPLOY-APPS-SCRIPT.md). **Konten premium TKA/LPDP/SKD:** [`docs/KONTEN-PREMIUM.md`](docs/KONTEN-PREMIUM.md). **Formulir order via WA:** [`docs/ORDER-JASA-WA.md`](docs/ORDER-JASA-WA.md). Produk dan Mayar ada di [`docs/PRODUK-MAYAR.md`](docs/PRODUK-MAYAR.md), arsitektur di [`docs/ARSITEKTUR.md`](docs/ARSITEKTUR.md).

## Folder

```
app/                 kode aplikasi utama & dashboard admin (ES modules, tanpa build); /app/ lama diarahkan ke /
assets/pj/           gaya bersama (token desain Siap CPNS), sesi terpadu
server/              SATU proyek Apps Script (40 file .gs) + test/ (uji tanpa Google)
siapcpns/ mentoring/ stats/ q/          modul aplikasi
tka/sma/             halaman informasi TKA (publik); tryout-nya ada di server sebagai kelas
press/               katalog buku terbitan
index.html           kerangka aplikasi utama (beranda di primajana.com)
sw.js, manifest      service worker (push) dan PWA, berlaku untuk seluruh situs
404.html             alamat lama yang sudah tidak ada diarahkan ke beranda
scripts/             build_konten_premium.py
docs/                panduan setup, katalog produk awal (produk-awal.csv), arsitektur
private/             (TIDAK di Git) sumber soal & materi berbayar + konten-premium.zip
```

## Uji di komputer

```bash
node server/test/run.js          # 32 skenario: login, pembayaran, webhook, membership & masa tenggang, bundel,
                                 # order jasa + kanban, mentoring, CMS, impor konten, Stats/Q, keuangan
node server/test/konten.js        # semua konten premium terkunci & terbuka setelah bayar (butuh private/konten-premium.zip)
node server/test/order.js         # formulir order jasa tanpa login & pembayaran manual
node server/test/portal.js        # tampilan baru: fitur, permintaan, info peluang, penelitian, hadiah 2%
node server/test/devserver.js    # situs + server tiruan → http://localhost:8787/__login?email=owner@primajana.com
```

## Keamanan

Jangan commit nilai rahasia (API key Mayar, token webhook, ID spreadsheet, service account). Semuanya di Apps Script → Script Properties. Folder `private/` berisi konten berbayar dan sudah diabaikan oleh `.gitignore`.
