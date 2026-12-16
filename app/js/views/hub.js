/** hub.js: halaman kumpulan layanan. Pusat Tes (CPNS, TKA, LPDP) dan Primajana Press. */
import { api, fmt } from '/assets/pj/pj.js';
import { h, icon, chip } from '../ui.js';
import { state } from '../state.js';

export async function render(name) {
  return name === 'press' ? press() : tests();
}

function head(eyebrow, title, desc) {
  return h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: eyebrow }), h('h1', { text: title }), desc ? h('p', { text: desc }) : null));
}

function linkCard(x, owned) {
  return h('a', { class: 'link-card', href: x.href, target: x.external ? '_blank' : null, rel: x.external ? 'noopener' : null },
    h('span', { class: 'test-ico' }, icon(x.icon, 20)),
    h('div', { class: 'grow' }, h('b', { text: x.name }), h('p', { text: x.desc })),
    owned ? chip('Aktif', 'ok') : null,
    icon('right', 18, 'muted'));
}

function group(id, ico, title, desc, items, buy) {
  const scopes = new Set((state.session?.access || []).filter(a => a.active).map(a => a.scope));
  return h('section', { class: 'hub-group', id },
    h('div', { class: 'hub-head' }, h('span', { class: 'hub-ico' }, icon(ico, 24)),
      h('div', { class: 'grow' }, h('h2', { text: title }), h('p', { text: desc })),
      buy ? h('a', { class: 'btn btn-secondary btn-sm', href: buy, text: 'Lihat paket' }) : null),
    h('div', { class: 'link-list' }, items.map(x => linkCard(x, (x.scopes || []).some(s => scopes.has(s))))));
}

function tests() {
  const page = h('div', null,
    head('Pusat Tes', 'Persiapan tes dalam satu tempat', 'Tryout, latihan, dan kelas materi untuk seleksi CPNS, TKA SMA, dan beasiswa LPDP. Progres tersimpan di akun Anda.'),
    h('div', { class: 'hub-tabs' },
      h('a', { href: '#/pusat-tes', 'data-t': 'cpns' }, icon('landmark', 18), 'CPNS'),
      h('a', { href: '#/pusat-tes', 'data-t': 'tka' }, icon('pencil', 18), 'TKA'),
      h('a', { href: '#/pusat-tes', 'data-t': 'lpdp' }, icon('cap', 18), 'LPDP')),
    group('cpns', 'landmark', 'CPNS', 'Seleksi Kompetensi Dasar (TWK, TIU, TKP) dan Seleksi Kompetensi Bidang.', [
      { icon: 'clipboard', name: 'Aplikasi Siap CPNS', desc: 'Tryout CAT, latihan harian, peringkat nasional, dan Tryout Akbar.', href: '/siapcpns/', scopes: ['cpns.premium'] },
      { icon: 'book', name: 'Kelas SKD Materi Inti', desc: 'Materi ringkas 80/20 dengan tiga set latihan per materi.', href: '#/kelas/skd-materi-inti', scopes: ['skd.lengkap', 'skd.materi'] },
      { icon: 'quiz', name: 'Tryout SKD', desc: 'Simulasi CAT lengkap dengan pembahasan.', href: '#/kelas?m=cpns', scopes: ['skd.tryout1', 'skd.tryout3'] },
      { icon: 'briefcase', name: 'Latihan SKB', desc: 'Soal Seleksi Kompetensi Bidang sesuai formasi.', href: '/siapcpns/pages/paket-skb.html', scopes: ['cpns.skb'] }
    ], '#/toko?m=cpns'),
    group('tka', 'pencil', 'TKA SMA', 'Tes Kemampuan Akademik untuk siswa SMA dan sederajat.', [
      { icon: 'quiz', name: 'Tryout per mata pelajaran', desc: '21 mata pelajaran, paket pertama gratis.', href: '#/kelas?m=tka', scopes: ['tka.all'] },
      { icon: 'flag', name: 'Tes minat pilih mapel', desc: 'Rekomendasi mata pelajaran pilihan sesuai minat.', href: '#/kelas/tka-minat', scopes: ['tka.minat'] }
    ], '#/toko?m=tka'),
    group('lpdp', 'cap', 'LPDP', 'Tes Bakat Skolastik dan persiapan seleksi beasiswa LPDP.', [
      { icon: 'quiz', name: 'TBS LPDP', desc: 'Verbal, kuantitatif, pemecahan masalah, dan SJT.', href: '#/kelas/lpdp-tbs', scopes: ['lpdp.tbs'] },
      { icon: 'message', name: 'Mentoring wawancara', desc: 'Latihan wawancara dan review esai bersama mentor.', href: '/mentoring/' },
      { icon: 'file', name: 'Pendampingan beasiswa', desc: 'Review esai, CV, dan berkas oleh tim Primajana.', href: '#/layanan?g=Beasiswa' }
    ], '#/toko?m=lpdp'));
  const tabs = page.querySelectorAll('.hub-tabs a');
  tabs.forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    tabs.forEach(x => x.classList.toggle('on', x === a));
    page.querySelector('#' + a.dataset.t)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  tabs[0].classList.add('on');
  return page;
}

async function press() {
  const data = await api('getCatalog', { module: 'press' });
  const list = data.products.filter(p => p.module === 'press');
  return h('div', null,
    head('Primajana Press', 'Terbitkan karya Anda menjadi buku', 'Skripsi, tesis, disertasi, atau naskah ajar diterbitkan ber-ISBN. Proses naskah dipantau langsung dari aplikasi.'),
    h('div', { class: 'press-facts' },
      fact('shield', 'ISBN resmi', 'Didaftarkan ke Perpusnas tanpa biaya tambahan.'),
      fact('receipt', 'Royalti 40%', 'Penulis menerima 40% dari penjualan buku.'),
      fact('clock', 'Status real-time', 'Setiap tahap produksi dikabarkan lewat notifikasi.')),
    h('div', { class: 'sec-head' }, h('h2', { text: 'Paket penerbitan' }), h('a', { href: '/press/katalog.html' }, 'Katalog buku', icon('external', 15))),
    h('div', { class: 'products' }, list.map(p => h('article', { class: 'product' },
      h('h3', { text: p.name }),
      h('div', { class: 'price' }, fmt.rp(p.price)),
      p.description ? h('p', { class: 'small muted', text: p.description }) : null,
      h('a', { class: 'btn btn-primary', href: '#/layanan/' + p.code, text: 'Ajukan naskah' })))));
}

function fact(ico, title, desc) {
  return h('div', { class: 'fact' }, h('span', { class: 'test-ico' }, icon(ico, 20)), h('div', null, h('b', { text: title }), h('p', { text: desc })));
}
