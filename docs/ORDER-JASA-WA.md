# Formulir order jasa lewat WhatsApp (tanpa login)

Pengganti folder `order/` lama. Semua order sekarang masuk ke super app dan dikelola di **Dashboard → Order jasa**
serta papan kanban **Order Jasa**. Server terpisah `order/` lama (`AKfycbx0o41…`) tidak dipakai lagi.

## Alur

1. Klien chat admin di WhatsApp.
2. Admin membuka **Dashboard → Order jasa → Kirim formulir ke klien**, memilih layanan, lalu menyalin pesan
   (atau langsung membuka WhatsApp klien). Tautannya berbentuk
   `https://primajana.com/#/pesan-jasa?layanan=KON-PPT` atau `https://primajana.com/#/pesan-jasa` untuk formulir umum.
3. Klien mengisi nama, nomor WA, layanan (atau "Lainnya"), detail, deadline, harga yang dibayarkan
   (0 bila belum membayar), dan lampiran. Tidak perlu akun.
   Kalau klien kebetulan sedang login, order juga muncul di menu "Order saya" miliknya.
4. Order langsung berstatus **Diterima**, muncul sebagai kartu di papan **Order Jasa**, dan admin mendapat:
   - notifikasi di kotak masuk aplikasi (dan push di HP bila FCM aktif),
   - email ke `ORDER_NOTIFY_EMAIL` (Script Property, boleh beberapa alamat dipisah koma).
     Bila kosong, email dikirim ke `SUPERADMIN_EMAILS`. Isi `off` untuk mematikan email.
5. Klien mendapat ID order dan tombol konfirmasi ke WhatsApp admin.
6. Admin membuka order, mencocokkan **Harga yang dibayarkan (isian klien)** dengan dana yang masuk, lalu mengisi **Biaya disepakati** dan **Catat pembayaran masuk** (transfer, QRIS, e-wallet, tunai).
   Setiap pembayaran tercatat di **Buku Besar** (kategori Layanan Jasa). Status bayar: Belum bayar → DP → Lunas.
   Isian klien hanya informasi; tidak otomatis mengubah status bayar atau Buku Besar.
7. Progres diubah dari halaman order atau dengan memindah kartu di papan (Diterima → Dikerjakan → Revisi → Selesai).
8. Klien memantau di `https://primajana.com/#/cek-order` dengan ID order + nomor WA. Tautan hasil tampil
   setelah order selesai dan lunas.

## Alamat lama

`/order/`, `/order/formulir.html`, `/order/index1.html` → formulir baru;
`/order/status.html?id=…` → cek status; `/order/dashboard.html` → Dashboard → Order jasa.

## Keamanan

- Isian jebakan bot, batas 5 order per nomor WA per jam, dan 120 order per jam untuk seluruh formulir.
- Cek status butuh ID order **dan** nomor WA yang cocok, dibatasi 30 percobaan per ID per 10 menit.
- Tim mengelola order dengan akun Primajana yang punya izin `orders.manage` (bukan username/password terpisah).

## Setelah memasang

Jalankan `setupSheets()` sekali dari editor Apps Script untuk menambah kolom `source`, `paid_amount`, dan `client_paid` di sheet
`service_orders` (aman dijalankan ulang). `cekServer()` akan mengingatkan bila langkah ini terlewat.
