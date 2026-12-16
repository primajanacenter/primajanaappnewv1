/**
 * PortalSeed.gs — isi awal fitur Primajana sesuai rancangan UI/UX (dipakai setupPortal bila sheet portal_items kosong).
 * Setelah terisi, semua item dikelola dari Dashboard admin → Fitur & layanan (tambah, ubah harga, ganti gambar, hapus).
 *
 * Kunci singkat: f fitur, cat kategori, n nama, sub subjudul, d deskripsi, p harga, u satuan harga, pl label harga,
 * b lencana, tags, bl poin-poin, i ilustrasi, t warna, a aksi (wa|form|link), l link, c teks tombol, loc lokasi, m mode, ft unggulan.
 */
function portalSeedItems_() {
  var S = [];
  function add(o) { S.push(o); }

  // ---------- Konsultan (27 layanan) ----------
  [['Pengajuan HKI', 350000, '', 'hki', 'violet'], ['Design PPT', 100000, '', 'ppt', 'peach'], ['Transkrip Verbatim', 3000, 'menit', 'mic', 'teal'],
   ['Cek Turnitin', 10000, '3 kali', 'turnitin', 'blue'], ['Design Prototype Aplikasi', 100000, '', 'phone', 'violet'], ['Design Poster', 125000, '', 'poster', 'pink'],
   ['Design Infografis', 125000, '', 'infografis', 'green'], ['Enumerator Penelitian', 100000, '', 'enumerator', 'yellow'], ['Parafrase', 10000, '', 'parafrase', 'teal'],
   ['Design Banner', 85000, '', 'banner', 'peach'], ['Project Plan', 150000, '', 'gantt', 'blue'], ['Design Portofolio', 150000, '', 'folder', 'yellow'],
   ['Penyusunan TOR', 125000, '', 'tor', 'green'], ['Design Profil Lembaga', 200000, '', 'building', 'blue'], ['Design Modul', 125000, '', 'bookopen', 'violet'],
   ['Curriculum Vitae', 25000, '', 'cv', 'peach'], ['Modul', 250000, '', 'books', 'yellow'], ['Daftar Pustaka Mendeley', 25000, '', 'shelf', 'pink'],
   ['Perancangan Inovasi', 65000, '', 'bulb', 'navy'], ['Business Model', 250000, '', 'canvas', 'teal'], ['Proposal Pendanaan', 350000, '', 'coins', 'green'],
   ['Personal Statement', 100000, '', 'speech', 'blue'], ['Proposal Rencana Kontribusi', 125000, '', 'heart', 'peach'], ['Surat Rekomendasi', 25000, '', 'envelope', 'pink'],
   ['Hasil & Pembahasan Systematic Review', 350000, '', 'review', 'violet'], ['Analisis Data Kuantitatif', 150000, '', 'analisis', 'violet', 'Mulai dari'],
   ['Konversi Skripsi ke Artikel Ilmiah', 150000, '', 'artikel', 'peach']].forEach(function (r) {
    add({ f: 'konsultan', n: r[0], p: r[1], u: r[2], i: r[3], t: r[4], pl: r[5] || 'Harga', c: 'Pesan' });
  });

  // ---------- Pendampingan ----------
  [['Esai untuk Lomba', 'Lomba & kompetisi', 'pen', 'peach'], ['Karya Tulis Ilmiah (KTI)', 'Lomba & kompetisi', 'flask', 'blue'],
   ['Program Kreativitas Mahasiswa (PKM)', 'Pendanaan mahasiswa', 'rocket', 'violet'], ['Olimpiade Penelitian Siswa Indonesia (OPSI)', 'Penelitian siswa', 'microscope', 'green'],
   ['Festival Inovasi & Kewirausahaan', 'Inovasi & bisnis', 'gear', 'yellow'], ['Pendampingan Skripsi', 'Tugas akhir S1', 'cap', 'blue'],
   ['Pendampingan Thesis', 'Tugas akhir S2', 'cap', 'teal'], ['Pendampingan Disertasi', 'Tugas akhir S3', 'cap', 'pink'], ['Publikasi di Jurnal Ilmiah', 'Publikasi', 'journal', 'blue']].forEach(function (r) {
    add({ f: 'pendampingan', n: r[0], sub: r[1], i: r[2], t: r[3], c: 'Order' });
  });

  // ---------- Review ----------
  [['Esai untuk Lomba', 42000, 'pen', 'peach'], ['Karya Tulis Ilmiah (KTI)', 80000, 'flask', 'blue'], ['Infografis', 75000, 'infografis', 'green'], ['Poster', 75000, 'poster', 'pink'],
   ['Business Plan', 85000, 'folder', 'yellow'], ['Proposal Pendanaan', 150000, 'coins', 'peach'], ['Program Kreativitas Mahasiswa (PKM)', 100000, 'rocket', 'violet'],
   ['Olimpiade Penelitian Siswa Indonesia', 100000, 'microscope', 'teal'], ['Penulisan Fiksi', 100000, 'bookopen', 'violet'], ['Esai Beasiswa', 60000, 'cap', 'peach'],
   ['CV Beasiswa', 25000, 'cv', 'blue'], ['Study Plan', 50000, 'gantt', 'green'], ['Personal Statement', 60000, 'speech', 'pink'], ['Proposal Rencana Kontribusi', 85000, 'heart', 'pink'],
   ['Design Portofolio', 100000, 'folder', 'blue'], ['Draft Surat Rekomendasi', 10000, 'envelope', 'teal']].forEach(function (r) {
    add({ f: 'review', n: r[0], p: r[1], i: r[2], t: r[3], c: 'Order' });
  });

  // ---------- Produk ----------
  add({ f: 'produk', cat: 'Analisis Data', n: 'Alat Analisis Data', d: 'Platform interaktif untuk mengolah, memvisualisasikan, dan menggali insight dari data penelitian atau bisnis.', i: 'laptopchart', t: 'navy', a: 'link', l: '/stats/', c: 'Coba Sekarang', ft: true });
  add({ f: 'produk', cat: 'Persiapan Tes', n: 'Paket Latihan Tes Bakat Skolastik LPDP', d: 'Latihan soal TBS LPDP lengkap dengan pembahasan.', i: 'test-lpdp', t: 'blue', a: 'link', l: '#/kelas/lpdp-tbs', c: 'Beli Paket' });
  add({ f: 'produk', cat: 'Persiapan Tes', n: 'Paket Persiapan CPNS', d: 'Latihan SKD (TWK, TIU, TKP) format CAT, pembahasan detail.', i: 'test-skd', t: 'pink', a: 'link', l: '#/pusat-tes', c: 'Beli Paket' });
  add({ f: 'produk', cat: 'Persiapan Tes', n: 'Tes Kemampuan Akademik (TKA) SMA/MA', d: 'Simulasi dan latihan soal TKA untuk siswa SMA/MA.', i: 'test-tka', t: 'green', a: 'link', l: '#/kelas?m=tka', c: 'Beli Paket' });
  add({ f: 'produk', cat: 'Karier', n: 'Kenaikan Pangkat Karir Dosen', d: 'Panduan dari menyiapkan berkas hingga lolos penilaian.', i: 'career', t: 'violet', a: 'wa', c: 'Pesan' });
  add({ f: 'produk', cat: 'E-Book', n: '33 Teknik Membuat Ide dan Contohnya', d: 'E-book Primajana Education, tersedia di Google Play.', i: 'ebook', t: 'yellow', a: 'link', l: 'https://play.google.com/store/search?q=Primajana&c=books', c: 'Beli E-book' });
  add({ f: 'produk', cat: 'Analisis Data', n: 'Primajana Q: Analisis Kualitatif', d: 'Koding wawancara, FGD, dan dokumen penelitian kualitatif langsung di browser.', i: 'qual', t: 'teal', a: 'link', l: '/q/', c: 'Coba Sekarang' });
  add({ f: 'produk', cat: 'Bundel', n: 'Bundel Hemat Primajana', d: 'Paket gabungan produk digital dengan harga lebih murah.', i: 'gift', t: 'peach', a: 'link', l: '#/toko?m=bundle', c: 'Lihat Bundel' });

  // ---------- Kolaborasi ----------
  add({ f: 'kolaborasi', n: 'Kolaborasi Narasumber', sub: 'Pemateri untuk acara & kelas', p: 250000, b: 'Narasumber', i: 'speaker', t: 'blue', a: 'form', c: 'Ajukan Kolaborasi',
    tags: ['Esai', 'Karya Tulis Ilmiah', 'Skripsi & Beasiswa', 'Publikasi di Jurnal', 'Program Kreativitas Mahasiswa', 'Pendanaan', 'Pembawa Acara'] });
  add({ f: 'kolaborasi', n: 'Kolaborasi Juri', sub: 'Penilai lomba & kompetisi', p: 300000, b: 'Juri', i: 'jury', t: 'peach', a: 'form', c: 'Ajukan Kolaborasi',
    tags: ['Esai', 'Karya Tulis Ilmiah', 'Program Kreativitas Mahasiswa', 'Pembawa Acara'] });

  // ---------- Disewa ----------
  add({ f: 'sewa', n: 'Sewa Proyektor', sub: 'Untuk presentasi, kelas, dan seminar.', p: 100000, i: 'projector', t: 'blue', a: 'form' });
  add({ f: 'sewa', n: 'Sewa Zoom', sub: 'Akun Zoom untuk webinar dan rapat online.', p: 50000, i: 'zoom', t: 'teal', a: 'form' });
  add({ f: 'sewa', n: 'Sewa Tempat Les', sub: 'Ruang belajar untuk kelas dan bimbingan.', p: 100000, i: 'classroom', t: 'yellow', a: 'form' });

  // ---------- Kids ----------
  add({ f: 'kids', n: 'Kelas Komputer', d: 'Belajar dasar komputer bersama pengajar secara privat.', p: 35000, u: 'jam', b: 'Private', i: 'kidscomputer', t: 'violet', a: 'form', c: 'Daftar', m: ['online', 'offline'], loc: 'Gianyar, Bali' });
  add({ f: 'kids', n: 'Public Speaking', d: 'Latih keberanian berbicara dan tampil di depan umum secara privat.', p: 35000, u: 'jam', b: 'Private', i: 'kidsspeak', t: 'peach', a: 'form', c: 'Daftar', m: ['online', 'offline'], loc: 'Gianyar, Bali' });

  // ---------- Program Sekolah ----------
  var kir = ['Tidak ada batas maksimal siswa yang ikut', 'Siswa mendapat nilai ekstrakurikuler', 'Mendampingi siswa mengikuti lomba'];
  add({ f: 'sekolah', n: 'Ekstra Karya Ilmiah Remaja (Offline)', sub: 'Denpasar, Badung, Gianyar', p: 500000, pl: 'Biaya program', u: '', b: 'Offline', i: 'school', t: 'green', a: 'form', c: 'Ajukan Program', bl: kir, m: ['offline'], loc: '4 kali pertemuan' });
  add({ f: 'sekolah', n: 'Ekstra Karya Ilmiah Remaja (Online)', sub: 'Daring, dari sekolah mana pun', p: 300000, pl: 'Biaya program', u: '', b: 'Online', i: 'schoolonline', t: 'blue', a: 'form', c: 'Ajukan Program', bl: kir, m: ['online'], loc: '4 kali pertemuan' });

  // ---------- Pengembangan & Pengujian ----------
  add({ f: 'pengembangan', n: 'Pengembangan Aplikasi dan Pengujian', d: 'Bantuan membangun aplikasi dari inovasimu sekaligus mengujinya sebelum digunakan.', p: 1000000, pl: 'Mulai dari', i: 'appdev', t: 'blue', a: 'form', c: 'Order', tags: ['Pengembangan', 'Pengujian'] });

  return S;
}
