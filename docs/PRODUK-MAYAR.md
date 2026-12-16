# Katalog Produk & Pemetaan Mayar

Semua produk dari semua modul ada di **satu sheet `products`** dan dikelola dari **Dashboard → Produk & Mayar**. Daftar awal lengkap (128 produk) ada di `docs/produk-awal.csv`.

## Tiga cara bayar

| Cara bayar (`billing`) | Bagaimana pembeli membayar | Setup di Mayar | Kapan dipakai |
|---|---|---|---|
| `in_app` — Tagihan dari aplikasi | Aplikasi membuat tagihan Mayar (Payment Request API) atas nama akun pengguna, pembeli diarahkan ke halaman bayar Mayar | **Tidak perlu** | Default semua produk. Tercatat di Mayar sebagai payment request dan di server sebagai transaksi |
| `membership` — Membership Mayar | Tombol beli membuka link produk Membership Mayar. Mayar menagih ulang otomatis tiap periode | Buat produk **Membership** (beberapa tier bila perlu), lalu isi ID produk, ID tier, dan link di Dashboard | Langganan yang ingin diperpanjang otomatis |
| `link` — Produk digital Mayar | Tombol beli membuka link produk digital/kursus Mayar | Isi ID produk & link di Dashboard | Produk yang sudah lama dijual di Mayar (kursus SKD, TBS LPDP, TKA per mapel, Karier Dosen) |

> Bila `billing` = membership/link tetapi **ID produk Mayar belum diisi**, aplikasi otomatis memakai `in_app`. Tanpa ID, webhook tidak bisa mencocokkan pembelian lewat link.

## Produk awal per modul

| Modul | Kode | Harga | Hak yang diberikan | Cara bayar awal | Link Mayar yang sudah ada |
|---|---|---|---|---|---|
| Siap CPNS | CPNS-P1M / P3M / P6M | 30rb / 75rb / 150rb | `cpns.premium` 30/90/180 hari | in_app | — (disarankan dibuat Membership 3 tier) |
| Siap CPNS | CPNS-SKB | 85rb | `cpns.skb` 30 hari | in_app | — |
| Siap CPNS | CPNS-TRYOUT/AKBAR/LIVE/REKAMAN/KONSUL | 10/10/25/10/30rb | item satuan (dibeli dari halaman Siap CPNS) | in_app | — |
| Kelas SKD | SKD-LENGKAP | 199rb | `skd.lengkap` selamanya | link | course/skd-cpns |
| Kelas SKD | SKD-MATERI / SKD-LATIHAN | 79rb / 99rb | `skd.materi` / `skd.latihan` | link | course/skd-cpns-paket-materi, …-latihan-soal |
| Kelas SKD | SKD-TRYOUT-1 / SKD-TRYOUT-3 | 20rb / 50rb | tryout paket 1 / paket 1–3 | link | course/skd-cpns-tryout-1, …-tryout-3 |
| Primajana Stats | STATS-1M/3M/6M/12M | 30/79/149/249rb | `stats.premium` | in_app | — (disarankan Membership 4 tier) |
| Primajana Q | Q-1M/3M/6M/12M | 39/99/189/319rb | `q.premium` | in_app | — (disarankan Membership 4 tier) |
| Siap TKA | TKA-<MAPEL> (21 produk) | 50rb | `tka.<mapel>` + `tka.minat`, selamanya | link | pl/tryout-<mapel> |
| LPDP | LPDP-TBS | 79rb | `lpdp.tbs` selamanya | link | course/lpdp-tbs |
| Mentoring | MENTOR-CHAT / MENTOR-VIDEO | 50rb / 100rb per sesi | kredit sesi (bisa beli 1–20) | in_app | — |
| Bundel | BND-ASN | 149rb (normal 210rb) | CPNS Premium 90 hr + SKB 30 hr + 1 kredit chat | in_app | — |
| Bundel | BND-PENELITI | 249rb (normal 338rb) | Stats + Q 180 hari | in_app | — |
| Bundel | BND-LPDP | 139rb (normal 189rb) | TBS LPDP + Review Esai Beasiswa + 1 kredit chat | in_app | — |
| Bundel | BND-TKA | 199rb (normal 1,05jt) | `tka.all` + `tka.minat` selamanya | in_app | — |
| Bundel | BND-ALL | 499rb / tahun | CPNS Premium & SKB, Kelas SKD, Stats, Q, LPDP, TKA 365 hari | in_app | — (bisa dibuat Membership tahunan) |
| Jasa | KON-*, BEA-*, BEA-REV-*, LMB-*, TA-*, KOL-* (71 layanan) | sesuai halaman layanan | order jasa + kartu papan proyek | in_app | — |
| Press | PRS-MANDIRI … PRS-DOKTOR | 500rb – 3jt | order penerbitan | in_app | — |

Link Mayar di atas sudah terisi di katalog; tinggal **mengisi ID produk Mayar** agar pembelian lewat link itu aktif otomatis.

## Cara mengisi ID produk Mayar

1. Dashboard → **Produk & Mayar** → klik produk.
2. Klik **Cari di Mayar** → pilih produk yang sesuai (daftar diambil dari API Mayar). ID dan link terisi otomatis.
3. Untuk Membership dengan beberapa tier (mis. 1/3/6 bulan dalam satu produk Mayar): buat satu baris produk di katalog per tier, isi **ID produk yang sama**, lalu klik **Pilih tier** untuk mengisi ID tier masing-masing.
4. Ubah **Cara bayar** ke `membership` atau `link`, simpan.

## Apa yang terjadi saat orang membayar (otomatis, tanpa admin)

| Kejadian | Yang dilakukan server |
|---|---|
| Lunas lewat tagihan aplikasi | Webhook `payment.received` → cek ulang status & nominal ke API Mayar → aktifkan hak → catat pemasukan di buku besar → komisi afiliasi → push "Pembayaran berhasil" |
| Lunas lewat link produk | Webhook dengan `productId` → cocokkan ke katalog → cek transaksi ke API Mayar (status, nominal, email) → buat/ temukan akun dari email pembeli → aktifkan hak |
| Email pembeli belum punya akun | Akun "invited" dibuat; hak langsung tercatat dan aktif saat orang itu login dengan email yang sama (Google atau daftar email + kode verifikasi) |
| Membeli dengan email lain | Pengguna mengklaim di **Akun → Langganan & akses → Klaim pembelian** (ID transaksi + email pembayar). Pembayaran berikutnya dengan email itu otomatis masuk ke akunnya |
| Membership baru / perpanjang / ganti tier | Event `membership.*` atau `payment.received` → ambil data anggota dari API Mayar (`expiredAt`) → akses = akhir periode + 3 hari |
| Membership berhenti / kedaluwarsa | Akses tetap sampai akhir periode yang dibayar, lalu masa tenggang 3 hari, lalu tertutup. Push pengingat H-3, saat masuk masa tenggang, dan hari terakhir |
| Webhook terlewat | Setiap 15 menit: cek ulang tagihan pending + tarik daftar transaksi lunas dari Mayar. Setiap hari 02.00: sinkronisasi seluruh anggota membership |
| Produk Mayar belum dipetakan | Transaksi ditandai **review** di Dashboard → Keuangan. Klik **Petakan**, pilih kode produk → akses pembeli langsung aktif |

## Hak akses (scope) & masa tenggang

- Satu baris per pengguna × scope di sheet `access`: `period_end` (akhir periode dibayar) dan `access_until` (+3 hari tenggang). Ubah lama tenggang di **Dashboard → Pengaturan** (`grace_days`).
- Membeli lagi saat masih aktif **menambah** masa aktif dari tanggal akhir, bukan dari hari ini.
- Pembelian "selamanya" tidak pernah dipendekkan oleh membership atau bundel.
- Admin bisa memberi/mencabut akses manual dari **Dashboard → Pengguna → (pilih pengguna)**, tercatat di jejak audit.

## Membuat produk atau bundel baru

Dashboard → Produk & Mayar → **+ Produk baru** (khusus admin keuangan/superadmin). Isi kolom **Hak yang diberikan (JSON)**, contoh bundel skripsi:

```json
[{"scope":"stats.premium","days":90},{"credit":"chat","qty":2},{"service":"KON-ANALISIS"}]
```

Jenis hak: `scope` (+ `days`, 0 = selamanya), `credit` (`chat`/`video` + `qty`), `service` (kode layanan jasa → order otomatis berstatus "perlu detail").
