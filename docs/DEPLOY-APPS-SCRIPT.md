# Memperbarui server Apps Script (copy-paste manual)

Pakai panduan ini setiap kali isi folder `server/` berubah. Panduan ini juga memperbaiki error
`Action "saveOpportunity" / "portalItems" / "listOpportunities" tidak dikenal`.

## Kenapa error itu muncul

Semua file `.gs` dalam satu proyek Apps Script berbagi satu ruang nama. Kalau ada file lain
(misalnya `Code.gs` bawaan, `Kode.gs` dari Stats, atau salinan Router lama) yang juga punya
`doPost`, `doGet` atau `getRoutes_`, **file yang letaknya lebih bawah di daftar file akan menimpa yang baru**.
Server lalu memakai daftar action lama yang belum punya fitur Portal.

## Langkah

1. **Buka proyek Apps Script** yang URL `/exec`-nya dipakai situs
   (`AKfycbz3XEBq…/exec`, lihat `assets/pj/pj.js`).
2. **Hapus semua file yang tidak ada di daftar di bawah** (klik ⋮ di samping nama file → Delete).
   Termasuk `Code.gs` bawaan, salinan lama, dan file dari proyek Stats/Q.
3. **Tempel ulang isi setiap file** dari folder `server/` di zip ini. Nama file di editor
   tidak perlu berakhiran `.gs`, cukup `Router`, `Portal`, dst.
4. **`appsscript.json`**: Project Settings → centang *Show "appsscript.json" manifest file in editor*,
   lalu tempel isi `server/appsscript.json`.
5. **Simpan** (Ctrl+S).
6. **Jalankan pemeriksaan**: pilih fungsi `cekServer` di menu atas → **Run** → buka *Execution log*.
   Harus muncul `SEMUA OK.`. Kalau ada masalah, log-nya menyebutkan apa yang harus diperbaiki.
7. **Deploy versi baru**: Deploy → Manage deployments → ✏️ (Edit) pada deployment yang **sudah ada**
   → Version: **New version** → Deploy. Jangan membuat *New deployment*, karena URL-nya akan berubah.
8. **Cek di browser**: buka URL `/exec`. Balasannya harus berisi
   `"build":"2026-12-16.1"` dan `"routes":153`. Kalau `build` tidak muncul atau nilainya beda,
   URL itu masih menjalankan versi lama (ulangi langkah 7 pada deployment yang benar).
9. Di situs, **muat ulang paksa** (Ctrl+Shift+R) atau tutup lalu buka lagi aplikasi PWA-nya.

## Daftar file yang seharusnya ada (45 file)

`appsscript.json` dan 44 file skrip berikut:

`Access` `Admin` `AdminHub` `Affiliate` `Akbar` `Analytics` `Auth` `Catalog` `Config` `Consult` `Courses` `Db` `Finance` `GuestOrders` `Legacy` `Materi` `Membership` `Mentor_Core` `Mentor_Domain` `Mentor_Finance` `Mentoring` `Migrate` `Notify` `Ops` `Payment` `Plan` `Portal` `PortalSeed` `PostSkd` `Practice` `Projects` `Push` `Referral` `Roles` `Router` `SampleData` `ServiceOrders` `Setup` `Shop` `Skb` `Triggers` `Tryout` `Users` `Webhook`
