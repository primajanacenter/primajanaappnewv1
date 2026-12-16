# Pasang Primajana Stats di Google Apps Script (3 berkas)

Folder ini berisi versi Apps Script yang paling mudah dipasang: cukup salin-tempel 3 berkas.

| Berkas di folder ini | Nama di editor Apps Script | Cara membuat |
|---|---|---|
| `appsscript.json` | `appsscript.json` | Setelan proyek → centang "Tampilkan file manifes", lalu timpa isinya |
| `Kode.gs` | `Kode` atau `Code` (nama bebas) | Pakai berkas skrip bawaan, lalu timpa isinya |
| `Index.html` | `Index` | Klik **+** → **HTML** → beri nama `Index` |

Panduan lengkap ada di `docs/DEPLOY.md`, bagian **Cara C**.

Jangan mengedit berkas di folder ini secara langsung. Isinya dibuat otomatis dari folder `src/` dengan perintah `npm run build:gas`.
