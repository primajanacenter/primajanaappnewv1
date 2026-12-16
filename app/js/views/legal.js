/** legal.js: Syarat Layanan dan Kebijakan Privasi umum untuk seluruh layanan Primajana.
 * CATATAN PENGELOLA: teks ini draf kerja. Tinjau bersama penasihat hukum sebelum dianggap final,
 * lalu perbarui tanggal BERLAKU setiap kali isi diubah. */
import { h } from '../ui.js';

const BERLAKU = '4 Desember 2026';
const KONTAK = {
  email: 'haloprimajana@gmail.com',
  wa: '+62 859-3520-1571',
  waLink: 'https://wa.me/6285935201571',
  jam: 'Senin sampai Jumat, pukul 08.00 sampai 17.00 WITA',
  badan: 'PT Primajana Bagia Mesari, Denpasar, Bali'
};

/* Setiap bagian: [judul, isi]. Isi berupa string (paragraf) atau array (butir bernomor). */
const SYARAT = [
  ['Tentang Primajana', [
    'Primajana adalah platform layanan akademik yang dikelola oleh ' + KONTAK.badan + '. Satu akun Primajana dipakai untuk semua layanan: Pusat Tes (persiapan CPNS, TKA, dan LPDP), Layanan Jasa, Mentoring, Primajana Press, Primajana Stats, dan Primajana Q.',
    'Dengan membuat akun, masuk, atau membayar layanan, Anda menyetujui Syarat Layanan ini dan Kebijakan Privasi Primajana. Jika tidak setuju, mohon tidak menggunakan layanan.',
    'Ketentuan tambahan yang tampil di halaman produk atau layanan tertentu berlaku bersama Syarat Layanan ini. Bila ada perbedaan, ketentuan di halaman produk yang berlaku untuk produk tersebut.'
  ]],
  ['Akun', [
    'Anda dapat masuk dengan akun Google atau dengan email dan kata sandi. Anda bertanggung jawab menjaga kerahasiaan akses akun Anda.',
    'Satu akun untuk satu orang. Akun tidak boleh dipinjamkan, dibagikan, atau diperjualbelikan.',
    'Data yang Anda isi harus benar. Email akun sebaiknya sama dengan email yang dipakai saat membayar agar akses aktif otomatis.',
    'Pengguna berusia di bawah 18 tahun wajib menggunakan layanan dengan sepengetahuan dan persetujuan orang tua atau wali.',
    'Kami dapat membatasi atau menangguhkan akun yang menyalahgunakan layanan, misalnya menyebarkan konten berbayar, mencoba membobol sistem, memakai identitas orang lain, atau berlaku kasar kepada mentor dan tim.'
  ]],
  ['Harga dan pembayaran', [
    'Harga, durasi, dan isi setiap produk ditampilkan sebelum pembayaran. Harga dapat berubah sewaktu-waktu, tetapi tidak memengaruhi pembelian yang sudah dibayar.',
    'Pembayaran diproses oleh penyedia pembayaran pihak ketiga, Mayar.id. Primajana tidak menerima atau menyimpan data kartu, rekening, maupun PIN Anda.',
    'Akses aktif otomatis setelah pembayaran terkonfirmasi oleh Mayar. Bila Anda membayar dengan email yang berbeda dari email akun, gunakan fitur klaim pembelian di halaman Langganan Saya.',
    'Tautan pembayaran memiliki batas waktu. Bila sudah kedaluwarsa, buat pembayaran baru dari aplikasi.',
    'Diskon dari kode ajakan atau promo hanya berlaku sesuai ketentuan yang ditampilkan dan tidak dapat diuangkan.'
  ]],
  ['Langganan, masa aktif, dan perpanjangan', [
    'Produk berlangganan berlaku selama durasi yang tertera. Pembelian ulang saat masih aktif menambah masa aktif yang tersisa.',
    'Setelah periode berakhir, akses tetap terbuka selama 3 hari masa tenggang agar Anda sempat memperpanjang.',
    'Produk yang dibeli sebagai Membership di Mayar diperpanjang sesuai jadwal tagihan Mayar. Anda dapat menghentikan langganan kapan saja melalui Mayar; akses tetap berlaku sampai akhir periode yang sudah dibayar.',
    'Produk sekali bayar berlaku sesuai keterangan di halaman produk, misalnya selamanya atau untuk jumlah sesi tertentu.'
  ]],
  ['Layanan Jasa dan Primajana Press', [
    'Pengerjaan dimulai setelah pembayaran terkonfirmasi dan detail kebutuhan lengkap. Tenggat dihitung dari saat detail dinyatakan lengkap oleh tim.',
    'Jumlah revisi, format hasil, dan cakupan pekerjaan mengikuti keterangan paket. Permintaan di luar cakupan dapat dikenai biaya tambahan setelah disepakati.',
    'Anda menjamin bahwa bahan yang Anda kirim tidak melanggar hak pihak lain. Layanan kami adalah pendampingan dan penyuntingan; tanggung jawab atas keaslian dan penggunaan karya akademik tetap pada Anda sesuai aturan institusi masing-masing.',
    'Kami tidak menerima pesanan yang bertujuan menggantikan ujian, menyamar sebagai peserta, atau melanggar integritas akademik.',
    'Untuk Primajana Press, hak cipta naskah tetap milik penulis. Hak terbit, royalti, dan jadwal produksi mengikuti perjanjian penerbitan yang ditandatangani terpisah.'
  ]],
  ['Mentoring', [
    'Sesi Mentoring menggunakan kredit yang dibeli di aplikasi. Kredit dipakai saat sesi dijadwalkan.',
    'Pembatalan, perubahan jadwal, dan pengembalian kredit mengikuti ketentuan yang tertera di halaman Mentoring.',
    'Mentor adalah mitra independen. Pendapat mentor tidak mewakili keputusan instansi atau panitia seleksi mana pun.'
  ]],
  ['Pengembalian dana', [
    'Bila dana terpotong tetapi akses atau pesanan tidak aktif dalam 1 x 24 jam, hubungi kami dengan menyertakan kode transaksi. Kami akan mengaktifkan akses atau mengembalikan dana penuh.',
    'Pembayaran ganda untuk tagihan yang sama dikembalikan setelah diverifikasi.',
    'Layanan Jasa yang belum mulai dikerjakan dapat dibatalkan dengan pengembalian dana penuh. Setelah pengerjaan dimulai, pengembalian dihitung sesuai bagian pekerjaan yang belum dikerjakan.',
    'Produk digital yang sudah aktif dan sudah dipakai tidak dapat dikembalikan, kecuali terjadi gangguan dari pihak kami yang membuat produk tidak dapat digunakan.',
    'Pengembalian dana dikirim melalui Mayar atau transfer bank dan dapat memerlukan waktu hingga 14 hari kerja.'
  ]],
  ['Konten dan hak kekayaan intelektual', [
    'Soal, pembahasan, materi kelas, perangkat lunak, desain, dan merek Primajana dilindungi hukum. Konten diberikan untuk penggunaan pribadi selama akses Anda aktif.',
    'Anda dilarang menyalin, merekam, menjual, membagikan ulang, atau mempublikasikan konten berbayar tanpa izin tertulis dari Primajana.',
    'Hasil kerja Layanan Jasa menjadi milik Anda setelah pelunasan, kecuali bahan pihak ketiga yang tunduk pada lisensinya masing-masing.'
  ]],
  ['Hubungan dengan instansi dan penyelenggara seleksi', [
    'Primajana adalah layanan persiapan independen. Kami tidak berafiliasi dengan BKN, KemenPANRB, Kementerian Pendidikan, LPDP, maupun instansi pemerintah dan penyelenggara seleksi lain.',
    'Soal latihan dan tryout disusun oleh tim Primajana dan bukan soal resmi. Informasi dan pendaftaran resmi hanya melalui kanal resmi masing-masing penyelenggara, misalnya SSCASN untuk CPNS.'
  ]],
  ['Batasan tanggung jawab', [
    'Skor, peringkat, prediksi, dan rekomendasi di aplikasi adalah perkiraan berdasarkan latihan dan tidak menjamin kelulusan seleksi, diterimanya beasiswa, atau hasil penilaian pihak lain.',
    'Hasil analisis di Primajana Stats dan Primajana Q bergantung pada data dan pilihan metode dari Anda. Periksa kembali sebelum dipakai untuk keputusan penting.',
    'Kami berupaya menjaga layanan tetap tersedia, tetapi gangguan teknis atau pemeliharaan dapat terjadi. Bila gangguan dari pihak kami menghilangkan masa aktif, kami akan menggantinya.',
    'Sepanjang diizinkan hukum, tanggung jawab Primajana terbatas pada nilai pembayaran untuk layanan yang bersangkutan.'
  ]],
  ['Perubahan ketentuan', 'Syarat Layanan dapat diperbarui. Perubahan penting diumumkan di aplikasi sebelum berlaku. Produk yang sudah dibeli tetap mengikuti ketentuan saat pembelian sampai masa aktifnya berakhir.'],
  ['Hukum yang berlaku', 'Syarat Layanan ini tunduk pada hukum Republik Indonesia. Perselisihan diselesaikan terlebih dahulu secara musyawarah. Bila tidak tercapai kesepakatan, perselisihan diselesaikan melalui pengadilan negeri di wilayah domisili Primajana.']
];

const PRIVASI = [
  ['Ruang lingkup', 'Kebijakan ini menjelaskan bagaimana ' + KONTAK.badan + ' (Primajana) mengumpulkan, memakai, dan melindungi data pribadi Anda di seluruh layanan Primajana, sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi.'],
  ['Data yang kami kumpulkan', [
    'Data akun: nama, alamat email, dan foto profil dari Google saat Anda masuk dengan Google. Bila mendaftar dengan email, kata sandi Anda disimpan dalam bentuk tersandi dan tidak dapat dibaca oleh tim.',
    'Data yang Anda isi: nomor WhatsApp, profil belajar (misalnya jenjang, jurusan, target seleksi, perkiraan tanggal tes), serta detail kebutuhan saat memesan layanan.',
    'Hasil belajar: jawaban, skor, dan progres pada tryout, latihan, dan kelas.',
    'Berkas dan percakapan: naskah, lampiran, dan berkas yang Anda unggah untuk Layanan Jasa atau Primajana Press, serta pesan dan catatan sesi Mentoring.',
    'Transaksi: produk yang dibeli, nominal, status pembayaran, dan kode transaksi dari Mayar. Data kartu, rekening, dan PIN diproses langsung oleh Mayar dan tidak kami terima.',
    'Kode ajakan: bila Anda memakai atau membagikan kode ajakan, kami mencatat hubungan ajakan untuk memberi diskon dan komisi.',
    'Data teknis: token notifikasi perangkat bila Anda mengaktifkan notifikasi, jenis browser, serta laporan galat tanpa nama atau email.'
  ]],
  ['Untuk apa data dipakai', [
    'Menjalankan akun, menyimpan progres, dan mengaktifkan akses setelah pembayaran.',
    'Mengerjakan pesanan Layanan Jasa dan Primajana Press, serta menjadwalkan sesi Mentoring.',
    'Mengirim notifikasi terkait akun Anda, misalnya status pembayaran, masa aktif langganan, dan progres pesanan. Notifikasi dapat dimatikan di pengaturan perangkat atau halaman Akun.',
    'Menampilkan skor, peringkat, dan rekomendasi belajar. Peringkat publik hanya menampilkan nama tersamar, tanpa email atau foto.',
    'Menyusun statistik gabungan tanpa identitas untuk memperbaiki materi dan layanan.',
    'Memenuhi kewajiban hukum, misalnya pencatatan transaksi dan perpajakan.'
  ]],
  ['Siapa yang dapat melihat data Anda', [
    'Tim Primajana yang berwenang, sesuai perannya. Misalnya tim keuangan melihat transaksi, dan tim layanan melihat detail pesanan yang ditanganinya.',
    'Mentor hanya melihat nama dan informasi yang diperlukan untuk sesi yang Anda jadwalkan bersamanya.',
    'Penyedia layanan pihak ketiga yang membantu kami: Google (login, penyimpanan data, dan email), Mayar.id (pembayaran), Firebase Cloud Messaging (notifikasi), dan GitHub Pages (hosting situs).',
    'Pada Primajana Stats dan Primajana Q, data penelitian Anda diolah di browser Anda. Bila Anda memakai fitur AI dengan kunci API sendiri, data yang Anda kirim diproses oleh penyedia AI yang Anda pilih sesuai kebijakan penyedia tersebut.',
    'Kami tidak menjual atau menyewakan data pribadi Anda kepada pihak mana pun.'
  ]],
  ['Penyimpanan dan keamanan', [
    'Data disimpan pada layanan Google Workspace yang dikelola Primajana dengan akses terbatas. Berkas berbayar dan unggahan disimpan privat dan hanya dikirim kepada pengguna yang berhak.',
    'Sesi masuk berlaku hingga 30 hari dan dapat diakhiri kapan saja dari halaman Akun, termasuk dari semua perangkat sekaligus.',
    'Browser Anda menyimpan sebagian data secara lokal, misalnya status masuk dan salinan halaman untuk dibuka tanpa sinyal. Data ini dapat dihapus dengan membersihkan data situs di browser.'
  ]],
  ['Berapa lama data disimpan', 'Data disimpan selama akun Anda aktif. Bila Anda meminta penghapusan akun, data pribadi dihapus dalam 5 hari kerja, kecuali data yang wajib disimpan menurut peraturan (misalnya catatan transaksi) dan karya yang sudah diterbitkan atas persetujuan Anda.'],
  ['Hak Anda', [
    'Meminta akses atau salinan data pribadi Anda.',
    'Meminta perbaikan data yang tidak akurat.',
    'Meminta penghapusan akun dan data pribadi.',
    'Menarik persetujuan pemrosesan data tertentu, misalnya notifikasi atau program ajakan.',
    'Kirim permintaan ke ' + KONTAK.email + ' dari email akun Anda. Kami menanggapi dalam 5 hari kerja.'
  ]],
  ['Pengguna di bawah umur', 'Layanan seperti TKA ditujukan juga untuk siswa SMA. Pengguna berusia di bawah 18 tahun harus mendapat persetujuan orang tua atau wali. Orang tua atau wali dapat meminta akses atau penghapusan data anaknya melalui kontak di bawah.'],
  ['Perubahan kebijakan', 'Bila kebijakan ini berubah, versi terbaru ditampilkan di halaman ini beserta tanggal berlakunya. Perubahan penting juga diumumkan di aplikasi.']
];

export async function render(name) {
  const isPriv = name === 'privasi';
  const sections = isPriv ? PRIVASI : SYARAT;
  const title = isPriv ? 'Kebijakan Privasi' : 'Syarat Layanan';
  const all = sections.concat([['Kontak', null]]);

  const toc = h('nav', { class: 'legal-toc', 'aria-label': 'Daftar isi' },
    h('p', { class: 'legal-toc-title', text: 'Daftar isi' }),
    h('ol', null, all.map(([t], i) => h('li', null, h('a', { href: '#/' + name, 'data-s': 's' + (i + 1), text: t })))));
  toc.addEventListener('click', e => {
    const a = e.target.closest('a[data-s]'); if (!a) return;
    e.preventDefault(); document.getElementById(a.dataset.s)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  const body = h('article', { class: 'legal-body' },
    all.map(([t, isi], i) => {
      const n = i + 1;
      let content;
      if (isi === null) {
        content = h('div', { class: 'legal-contact' },
          h('p', null, 'Pertanyaan, keluhan, atau permintaan terkait ' + (isPriv ? 'data pribadi' : 'layanan') + ' dapat dikirim ke:'),
          h('dl', null,
            h('dt', { text: 'Email' }), h('dd', null, h('a', { href: 'mailto:' + KONTAK.email, text: KONTAK.email })),
            h('dt', { text: 'WhatsApp' }), h('dd', null, h('a', { href: KONTAK.waLink, target: '_blank', rel: 'noopener', text: KONTAK.wa })),
            h('dt', { text: 'Jam layanan' }), h('dd', { text: KONTAK.jam }),
            h('dt', { text: 'Pengelola' }), h('dd', { text: KONTAK.badan })));
      } else if (Array.isArray(isi)) {
        content = h('ol', { class: 'legal-list' }, isi.map((x, j) => h('li', null, h('span', { class: 'legal-num', text: n + '.' + (j + 1) }), h('span', { text: x }))));
      } else {
        content = h('p', { text: isi });
      }
      return h('section', { id: 's' + n, class: 'legal-sec' }, h('h2', null, h('span', { class: 'legal-n', text: String(n) }), t), content);
    }));

  return h('div', { class: 'legal' },
    h('div', { class: 'legal-head' },
      h('p', { class: 'eyebrow', text: 'Ketentuan Primajana' }),
      h('h1', { text: title }),
      h('p', { class: 'muted', text: 'Berlaku sejak ' + BERLAKU + ' untuk seluruh layanan Primajana.' }),
      h('div', { class: 'seg legal-switch', role: 'tablist' },
        h('a', { href: '#/syarat', role: 'tab', 'aria-selected': String(!isPriv), text: 'Syarat Layanan' }),
        h('a', { href: '#/privasi', role: 'tab', 'aria-selected': String(isPriv), text: 'Kebijakan Privasi' }))),
    h('div', { class: 'legal-grid' }, toc, body));
}
