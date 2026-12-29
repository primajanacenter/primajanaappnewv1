# Dompetku

Aplikasi web untuk mencatat pemasukan, pengeluaran, anggaran, utang piutang, target tabungan, tagihan rutin, dan aset pribadi. Tampilannya di GitHub Pages, servernya Google Apps Script, dan datanya di Google Spreadsheet milikmu sendiri.

© 2026 Rita Primayuni. Hak cipta dilindungi. Lihat [LICENSE](LICENSE).

## Pemasangan

Kerjakan dari laptop, sekitar 15 menit.

### 1. Siapkan Spreadsheet

1. Buat Spreadsheet kosong di <https://sheets.new>, beri nama **Dompetku**. Jangan dibagikan ke siapa pun.
2. Buka **Ekstensi > Apps Script**.
3. Hapus isi `Code.gs`, lalu tempel isi `apps-script/Code.gs`.
4. Klik **+ > Skrip**, beri nama `Setup`, lalu tempel isi `apps-script/Setup.gs`.
5. Simpan, lalu muat ulang tab Spreadsheet. Menu **Dompetku** akan muncul setelah beberapa detik.
6. Pilih **Dompetku > 1. Siapkan Spreadsheet**. Google meminta izin karena skrip ini perlu mengakses Spreadsheet dan Drive (untuk foto struk). Bila muncul "Google belum memverifikasi aplikasi ini", pilih **Lanjutan > Buka (nama proyek)**. Peringatan itu muncul karena skripnya buatan sendiri.
7. Bila tab belum terbentuk setelah memberi izin, pilih menu nomor 1 sekali lagi.
8. Pilih **Dompetku > 2. Atur PIN** dan ketik PIN 6 angka.

### 2. Terbitkan Apps Script

1. Di editor Apps Script, pilih **Deploy > New deployment**.
2. Klik ikon roda gigi, pilih **Web app**.
3. **Execute as: Me**, dan **Who has access: Anyone** (bukan "Anyone with Google account").
4. Klik **Deploy**, lalu salin **Web app URL** yang berakhiran `/exec`.
5. Buka URL itu di browser. Bila muncul "Dompetku aktif", server sudah siap.

### 3. Hubungkan dan push

1. Buka `js/config.js`, tempel URL tadi di `API_URL`.
2. Taruh folder `dompetku` di dalam repo, lalu:

   ```bash
   git add dompetku
   git commit -m "Tambah aplikasi Dompetku"
   git push
   ```

3. Di GitHub, buka **Settings > Pages**. Pilih **Deploy from a branch**, branch `main`, folder `/ (root)`.
4. Setelah 1 sampai 2 menit, aplikasi ada di `https://NAMA-USER.github.io/NAMA-REPO/dompetku/`.

### 4. Pasang di HP

- **Android (Chrome):** menu titik tiga > **Tambahkan ke layar utama**.
- **iPhone (Safari):** tombol Bagikan > **Tambah ke Layar Utama**.

Lalu masuk dengan PIN dan isi saldo awal di **Lainnya > Rekening dan dompet**.

## Memperbarui

- **Tampilan:** ubah file lalu push. Aplikasi mengambil versi baru saat dibuka dengan internet.
- **Apps Script:** setelah mengubah kode, pilih **Deploy > Manage deployments > Edit (pensil) > Version: New version > Deploy**. Jangan membuat deployment baru, karena URL-nya akan berubah.

## Keamanan

- PIN tidak ada di repo maupun di Spreadsheet. Yang disimpan hanya hash bersalt di Script Properties.
- Setelah 5 kali PIN salah, percobaan dikunci 15 menit, lalu makin lama sampai 24 jam. Perangkat yang pernah masuk dihitung terpisah.
- Sesi berakhir setelah 12 jam. Aplikasi terkunci setelah ditinggalkan 5 menit (atur di `js/config.js`).
- URL Apps Script boleh publik. Tanpa PIN, tidak ada data yang dikirim.
- Data dan foto di perangkat dienkripsi dengan kunci dari PIN. PIN 6 angka tetap bisa ditebak oleh orang yang menguasai perangkat dan punya keahlian, jadi tetap pakai kunci layar HP.
- Foto struk disimpan privat di folder Drive **Dompetku Lampiran**.
- Jangan pernah commit ekspor CSV, nomor rekening, atau PIN ke repo publik.

## Hal yang perlu diketahui

- **Offline:** catatan disimpan di perangkat dan dikirim saat internet kembali. Jangan hapus data browser sebelum statusnya "Tersimpan di Spreadsheet".
- **Dua perangkat:** bila baris yang sama diubah di dua tempat, perubahan yang terakhir terkirim yang dipakai.
- **Mengedit langsung di Spreadsheet:** boleh, asal kolom `id` dan judul kolom tidak diubah. Kolom tambahan taruh di sebelah kanan. Tekan **Sinkronkan sekarang** di aplikasi untuk mengambil hasilnya.
- **Tagihan rutin** hanya diingatkan di dalam aplikasi, belum lewat notifikasi HP.
- **Harga emas dan investasi** diisi manual.
- **Menghapus transaksi** tidak menghapus fotonya di Drive.
- **Cadangan:** pakai **File > Riwayat versi** di Spreadsheet, atau **Unduh semua transaksi** di Pengaturan.

## Bila ada masalah

| Pesan | Yang perlu dilakukan |
| --- | --- |
| Server tidak bisa dihubungi | Periksa URL di `config.js` dan pastikan aksesnya **Anyone** |
| PIN belum dibuat | Menu Dompetku > 2. Atur PIN |
| Terlalu banyak PIN salah | Tunggu, atau menu Dompetku > Buka kunci PIN |
| Lupa PIN | Menu Dompetku > 2. Atur PIN untuk membuat yang baru |
| Judul kolom berubah | Kembalikan nama dan urutan kolom, atau pakai Riwayat versi |
| HP hilang | Menu Dompetku > Keluarkan semua perangkat, lalu ganti PIN |

## Isi folder

```
dompetku/
  index.html          halaman utama
  css/style.css       tampilan
  js/config.js        URL Apps Script dan pengaturan kunci
  js/store.js         enkripsi, antrean offline, sinkronisasi
  js/app.js           layar, formulir, perhitungan
  sw.js               membuka aplikasi saat offline
  manifest.json       pemasangan di layar utama
  icons/  fonts/      ikon dan huruf
  apps-script/        kode untuk ditempel di Google Apps Script
```
