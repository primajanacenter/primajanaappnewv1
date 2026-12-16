# Tampilan Baru Primajana: "Satu Wadah untuk Banyak Pencapaian"

Dokumen ini menjelaskan perubahan versi tampilan baru dan langkah memasangnya. Semua fitur lama (Pusat Tes, Toko, Stats, Q, Siap CPNS, Mentoring, order jasa, dashboard keuangan) tetap ada.

## Yang berubah

| Bagian | Isi |
|---|---|
| Layar pembuka | Muncul sekali pada kunjungan pertama. **Download Aplikasi** memasang aplikasi (PWA) langsung dari browser; bila browser tidak mendukung, muncul panduan (iPhone: Bagikan → Tambahkan ke Layar Utama). **Lanjut Akses** menutup layar pembuka. |
| Beranda | Sapaan, pencarian peluang, banner, 13 Fitur Primajana, Dukungan Primajana (Upload Info, Cari Info), kategori & peluang terbaru, Informan & Responden, Komunitas, Hadiah Primajana. |
| Tab bawah (HP) / menu atas (desktop) | Beranda, Peluang, Komunitas, Aktivitas, Profil (+ Dashboard untuk staf). |
| Konsultan, Pendampingan, Review | Tombol **Pesan/Order** langsung membuka WhatsApp admin dengan pesan otomatis (nama layanan, harga, nama & email pengguna). Bila pengguna sudah masuk, permintaan juga tercatat di dashboard dan tab Aktivitas. |
| Kolaborasi, Disewa, Kids, Program Sekolah, Pengembangan & Pengujian, Pelatihan untuk lembaga, kerja sama Event, relawan Komunitas | Formulir → tersimpan sebagai **Permintaan** di dashboard → tombol **Lanjut ke WhatsApp** (pesan terisi otomatis termasuk nomor pengajuan). |
| Event, Pelatihan, Komunitas | Tab Berlangsung / Akan Datang / Riwayat dihitung otomatis dari tanggal mulai & selesai. **Ingatkan Saya / Kabari Saya**: saat admin menambah item baru, semua yang meminta pengingat mendapat notifikasi push. |
| Produk | Setiap produk membuka link produknya (bisa diubah admin). Bawaan: Alat Analisis Data → `/stats/`, LPDP → `#/kelas/lpdp-tbs`, CPNS → `#/pusat-tes`, TKA → `#/kelas?m=tka`, Primajana Q → `/q/`, Bundel → `#/toko?m=bundle`. |
| Press | Mengarah ke `https://primajana.com/press/index.html` tanpa perubahan tampilan. **Catatan:** file `press/index.html` tidak ada di zip yang dikirim. Pastikan file itu tetap ada di repo/hosting Anda agar tautan tidak 404. |
| Mentor | Memakai modul Mentoring yang sudah ada: daftar mentor, bidang, tarif chat/Zoom, tombol **Chat/Zoom** membuka pemesanan di `/mentoring/`. |
| Cari Info & Upload Info | Semua pengguna yang masuk bisa mengunggah info (poster, jenis, deadline, dll.). Bisa disimpan sebagai draf. Info **tayang setelah disetujui admin**. Pengguna bisa menyimpan (bookmark) info. |
| Informan & Responden | Peneliti memasang kebutuhan (responden/informan/FGD) dan **membayar lewat Mayar** (bawaan Rp10.000). Setelah lunas, **admin menyetujui** sebelum tayang. Pengguna lain klik Isi Kuesioner / Daftar Wawancara / Daftar FGD. |
| Hadiah Primajana | Memakai ulang program afiliasi. Setiap pengguna otomatis ikut. Pengajak mendapat **2%** dari semua layanan yang dibayar teman (pembayaran Mayar, dan pesanan WhatsApp yang ditandai admin "Selesai" dengan nominal). **Tarik saldo** diajukan pengguna, admin mentransfer manual lalu menandai "Sudah ditransfer". |
| Aktivitas | Pesanan & pengajuan, Info Saya (draf/menunggu/tayang/ditolak), Penelitian (yang dipasang & diikuti), Tersimpan. |
| Profil | Data akun, menu Hadiah, Aktivitas, Langganan, Order jasa, Notifikasi, Pusat Tes, Toko, Dashboard, pasang aplikasi, ketentuan. |
| Dashboard → **Fitur & layanan** (baru) | Item fitur (tambah, ubah harga/teks/tombol/link, unggah foto sendiri atau pilih ilustrasi, sembunyikan, hapus), Permintaan, Info peluang (setujui/tolak/arsipkan), Penelitian (setujui/tolak/tandai lunas/tutup), Hadiah & pencairan. Hak akses: `superadmin` dan `admin_konten` (pencairan: admin keuangan). |

## Langkah pemasangan

### 1. Server (Google Apps Script)
1. Buka proyek Apps Script super app. Salin **semua** file `server/*.gs` dari zip (file baru: `Portal.gs`, `PortalSeed.gs`; file yang berubah: `Db.gs`, `Roles.gs`, `Router.gs`, `Access.gs`, `Affiliate.gs`, `Setup.gs`).
2. Dari editor, pilih fungsi **`setupSheets`** lalu **Run**. Ini menambah sheet baru (`portal_items`, `portal_requests`, `opportunities`, `bookmarks`, `research_posts`, `research_joins`, `research_profiles`, `reminders`), produk `RISET-RESPONDEN/INFORMAN/FGD`, dan mengisi 60+ item fitur sesuai rancangan (aman dijalankan ulang; data yang ada tidak ditimpa). Alternatif: jalankan `setupPortal` saja.
3. **Deploy → Manage deployments → Edit (ikon pensil) → Version: New version → Deploy.** URL `/exec` tetap sama, jadi `assets/pj/pj.js` tidak perlu diubah.

### 2. Frontend (GitHub Pages)
Salin seluruh isi zip ke repo (timpa file lama), commit, dan push. File baru penting: `app/css/portal.css`, `app/js/illus.js`, `app/js/portal-ui.js`, `app/js/splash.js`, `app/js/views/{opps,research,features,community,rewards,activity}.js`, dan `app/js/admin/portal.js`.

### 3. Pengaturan yang disarankan
- **Nomor WhatsApp admin:** Dashboard → Pengaturan & log → *Nomor WhatsApp bantuan* (bawaan `6285935201571`).
- **Tarif mentor sesuai rancangan:** Dashboard → Produk & Mayar → `MENTOR-CHAT` = 50.000, `MENTOR-VIDEO` = 85.000. Halaman Mentor membaca harga dari sini.
- **Harga pasang kebutuhan penelitian:** Produk & Mayar → `RISET-RESPONDEN`, `RISET-INFORMAN`, `RISET-FGD`.
- **Program Hadiah** (Apps Script → Project Settings → Script Properties, semuanya opsional):
  - `REWARD_RATE_PCT` = 2 (persen hadiah)
  - `AFF_MIN_PAYOUT` = 100000 (minimal tarik saldo; turunkan, mis. 25000, agar lebih mudah dicairkan)
  - `AFF_PAYOUT_FEE` = 3000 (biaya transfer per pencairan, isi 0 untuk gratis)
  - `AFF_HOLD_DAYS` = 7, `AFF_WINDOW_DAYS` = 90
- **Link e-book** "33 Teknik Membuat Ide": ubah di Fitur & layanan → Produk (bawaan mengarah ke pencarian Google Play).
- **Foto/gambar asli:** Fitur & layanan → Ubah item → *Unggah foto/gambar sendiri*. Gambar disimpan di Google Drive (folder unggahan) dan langsung tampil.

## Uji di komputer
```bash
node server/test/run.js       # uji lama (32 skenario)
node server/test/portal.js    # uji tampilan baru: item, permintaan, peluang, penelitian + Mayar, hadiah 2%
node server/test/devserver.js # buka http://localhost:8787/__login?email=budi@gmail.com (pengguna) atau owner@primajana.com (admin)
```
