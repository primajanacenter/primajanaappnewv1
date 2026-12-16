# Arsitektur Super App Primajana

## Prinsip

1. **Satu akun** untuk semua layanan. Sesi terpadu `pj.session` (token `pj1.…`, HMAC, 30 hari) disimpan di `localStorage` domain primajana.com dan dipakai bersama oleh `/app`, `/siapcpns`, `/mentoring`, `/tools`, dan Kelas.
2. **Satu server** Google Apps Script (`server/`) dengan **satu Spreadsheet** database.
3. **Satu webhook Mayar**. Semua status pembayaran diverifikasi ulang ke API Mayar.
4. **Konten berbayar tidak ada di repo publik.** Soal & materi premium disimpan di Google Drive dan hanya dikirim server kepada pemilik akses.
5. Frontend tanpa build: HTML/CSS/JS ES modules, bisa langsung di-host GitHub Pages.

## Peran & izin

| Peran | Akses |
|---|---|
| `user` | aplikasi pengguna |
| `mentor` | aplikasi Mentoring sebagai mentor (status di `mentor_status`) |
| `admin_konten` | ringkasan, konten & kelas, order jasa, papan proyek, pengguna (lihat), produk (teks saja), admin mentoring |
| `admin_keuangan` | ringkasan, keuangan, transaksi, pengeluaran, produk & harga, papan proyek, pengguna (lihat), admin mentoring |
| `superadmin` | semua, termasuk peran, pengaturan, jejak audit |

Kolom `users.modules` (mis. `tka,lpdp`) membatasi staf ke modul tertentu. Email di `SUPERADMIN_EMAILS` selalu superadmin.

## File server

| File | Isi |
|---|---|
| `Router.gs` | pintu masuk: webhook (`?hook=mayar`), protokol Stats/Q (`?app=`), modul Mentoring (`mentor.*`), batch, semua action |
| `Auth.gs`, `Roles.gs` | login Google/email-sandi/kode verifikasi, sesi pj1, peran & izin, utilitas, audit, pengaturan |
| `Catalog.gs` | katalog produk, checkout katalog, admin produk |
| `Access.gs` | hak akses per scope, masa tenggang, penerapan grants |
| `Payment.gs` | Payment Request Mayar, verifikasi, aktivasi (generik) |
| `Webhook.gs` | satu webhook: tagihan aplikasi, pembelian lewat link, klaim pembelian |
| `Membership.gs` | sinkronisasi membership Mayar, pengingat masa aktif |
| `Triggers.gs` | rekonsiliasi 15 menit, tarik transaksi lunas, semua tugas terjadwal |
| `Finance.gs` | buku besar, laporan, pengeluaran, ekspor CSV, unggahan Drive |
| `Courses.gs` | kelas, pelajaran, revisi, generator AI, impor konten |
| `ServiceOrders.gs`, `Projects.gs` | order jasa & papan proyek (kanban) |
| `Push.gs` | kotak masuk & push FCM |
| `AdminHub.gs` | ringkasan dashboard, pengguna & peran, pengaturan, log webhook, audit, bantuan Mayar |
| `Legacy.gs` | kompatibilitas Primajana Stats & Q |
| `Mentor_*.gs` | modul Mentoring (diporting) |
| `Users.gs`, `Tryout.gs`, `Practice.gs`, `Materi.gs`, `Plan.gs`, `Akbar.gs`, `PostSkd.gs`, `Skb.gs`, `Consult.gs`, `Mentoring.gs`, `Shop.gs`, `Referral.gs`, `Affiliate.gs`, `Notify.gs`, `Ops.gs`, `Admin.gs`, `Analytics.gs` | modul Siap CPNS (dipertahankan, kini memakai akses & katalog terpadu) |
| `Migrate.gs` | pindah data dari server lama & Supabase |
| `Setup.gs`, `Config.gs`, `Db.gs` | setup, konfigurasi, lapisan database |

## Sheet utama

`users`, `access`, `subscriptions`, `products`, `transactions`, `ledger`, `webhook_log`, `service_orders`, `boards`, `cards`, `card_comments`, `courses`, `lessons`, `content_revisions`, `lesson_progress`, `push_tokens`, `notifications`, `audit_log`, `settings`, `app_activity`, `app_counters`, sheet Siap CPNS (`profiles`, `attempts`, `practice_answers`, `entitlements`, `referrals`, `affiliates`, `commissions`, `payouts`, …), dan sheet Mentoring berawalan `mt_`.

## Kapasitas

Target 1.000 akun baru per hari masih dalam batas Apps Script (6 menit/eksekusi, ±30 eksekusi bersamaan, URL Fetch 20.000/hari akun biasa, 100.000/hari Workspace). Langkah yang sudah dipasang: cache sesi & katalog, pencarian TextFinder per kolom, batch request, rekonsiliasi berbatas laju. Bila sheet `transactions`/`ledger` mendekati ratusan ribu baris, arsipkan per tahun ke spreadsheet terpisah. Chat Mentoring memakai polling: bila sesi bersamaan sudah puluhan, pertimbangkan akun Google Workspace (kuota lebih besar).

## Keamanan

- Rahasia hanya di Script Properties. Repo publik hanya berisi URL `/exec`, OAuth Client ID, dan konfigurasi web Firebase (memang publik).
- Identitas pengguna hanya dari token terverifikasi (Google tokeninfo atau sesi pj1 bertanda tangan).
- Akun email/sandi wajib verifikasi kode. Bila pemilik email asli login dengan Google, sandi yang belum terverifikasi dibatalkan (mencegah pengambilalihan).
- Halaman HTML pelajaran dijalankan di iframe ber-sandbox tanpa `allow-same-origin`, sehingga tidak bisa membaca sesi login.
- Konten yang dilindungi server adalah soal dan materi di Kelas (Pusat Tes), dikirim hanya kepada pengguna yang punya akses.
- Semua tindakan admin penting tercatat di `audit_log`.
