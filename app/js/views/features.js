/** features.js: halaman fitur Primajana: Konsultan, Pendampingan, Review, Event, Produk, Pelatihan, Kolaborasi, Disewa, Kids,
 *  Program Sekolah, Pengembangan & Pengujian, dan Mentor. Isi tiap fitur diambil dari server (dikelola admin di dashboard). */
import { api, session, fmt } from '/assets/pj/pj.js';
import { h, icon, toast, field, busyButton, fill } from '../ui.js';
import {
  appbar, barBtn, hero, section, searchBox, utabs, steps, serviceCard, helpCard, emptyIll, remindButton, requestModal, submitRequest,
  orderViaWa, waUrl, waText, itemArt, priceText, requireLogin, illus, featIcon
} from '../portal-ui.js';

const LABEL = { konsultan: 'Konsultan', pendampingan: 'Pendampingan', review: 'Review', event: 'Event', produk: 'Produk', pelatihan: 'Pelatihan', kolaborasi: 'Kolaborasi', sewa: 'Disewa', kids: 'Kids', sekolah: 'Program Sekolah', pengembangan: 'Pengembangan & Pengujian', mentor: 'Mentor' };
const PAGES = { konsultan, pendampingan, review, event: timed('event'), produk, pelatihan: timed('pelatihan'), kolaborasi, sewa, kids, sekolah, pengembangan, mentor };

export async function render(name, params) {
  const f = params[0];
  if (f === 'mentor') return mentor();
  const data = await api('portalItems', { feature: f });
  return PAGES[f](data);
}

const hist = () => barBtn('history', 'Riwayat pesanan', { href: session.get() ? '#/aktivitas' : '#/masuk?next=' + encodeURIComponent('#/aktivitas') });
const askAdmin = (f, extra) => () => { window.open(waUrl(waText(null, LABEL[f], extra)), '_blank', 'noopener'); };
const wa = f => it => orderViaWa(f, LABEL[f], it);
function act(f, it) {
  if (it.action === 'link' && it.link) { if (/^https?:/.test(it.link)) window.open(it.link, '_blank', 'noopener'); else location.href = it.link; return; }
  orderViaWa(f, LABEL[f], it);
}
function filterBox(placeholder, items, draw) {
  return searchBox(placeholder, { oninput: v => { const q = v.trim().toLowerCase(); draw(items.filter(it => !q || (it.name + ' ' + it.subtitle + ' ' + it.description + ' ' + it.category + ' ' + it.tags.join(' ')).toLowerCase().includes(q))); } });
}

/* ================= Konsultan ================= */
function konsultan(d) {
  const grid = h('div', { class: 'pa-grid five' });
  const count = h('span', { class: 'small pa-muted' });
  const draw = list => { count.textContent = list.length + ' layanan'; fill(grid, list.length ? list.map(it => serviceCard(it, wa('konsultan'))) : [h('p', { class: 'pa-muted', text: 'Layanan tidak ditemukan.' })]); };
  draw(d.items);
  const flow = ['Pilih Layanan', 'Diskusi', 'Bayar', 'Pengerjaan Tim', 'Revisi', 'Hasil Akhir'];
  return h('div', { class: 'pa-page' },
    appbar('Primajana Konsultan', { action: hist() }),
    hero({ eyebrow: 'Konsultan', title: 'Konsultan berbasis project', text: 'Dikerjakan sesuai kebutuhanmu oleh talenta terbaik di berbagai bidang.', ico: 'message' }),
    filterBox('Cari layanan konsultan…', d.items, draw),
    h('section', { class: 'pa-card' }, h('h3', { class: 'pa-card-title', text: 'Alur Layanan' }),
      h('ol', { class: 'pa-flow' }, flow.map((t, i) => h('li', { class: i === flow.length - 1 ? 'last' : '' }, h('span', { text: String(i + 1) }), t)))),
    h('section', null, section('Daftar Layanan', null, '', count), grid),
    helpCard('Butuh layanan lain?', 'Ceritakan kebutuhanmu, admin kami bantu carikan solusinya.', 'Hubungi Kami', askAdmin('konsultan')));
}

/* ================= Pendampingan ================= */
function pendampingan(d) {
  const list = h('div', { class: 'pa-rows two' }, d.items.map(it => h('div', { class: 'pa-row' }, itemArt(it), h('div', { class: 'grow' }, h('b', { text: it.name }), h('small', { text: it.subtitle })),
    h('button', { class: 'pa-btn', type: 'button', text: it.cta || 'Order', onclick: () => act('pendampingan', it) }))));
  return h('div', { class: 'pa-page' },
    appbar('Primajana Pendampingan', { action: hist() }),
    hero({ eyebrow: 'Pendampingan', title: 'Didampingi tim ahli, dari awal sampai selesai', text: 'Pendampingan intensif untuk lomba, karya ilmiah, tugas akhir, dan bidang lainnya bersama mentor berpengalaman.', chips: ['Mentor ahli', 'Sampai tuntas'], ill: 'cap' }),
    steps(['Infokan layanan yang ingin diikuti', 'Diskusi chat dengan mentor', 'Pengerjaan didampingi mentor sampai selesai', 'Finalisasi project', 'Hasil akhir selesai'], { title: 'Bagaimana Prosesnya?' }),
    h('section', null, section('Pilih Pendampingan', null, '', h('span', { class: 'small pa-muted', text: d.items.length + ' layanan' })), list),
    helpCard('Layanan yang kamu cari belum ada?', 'Hubungi admin, kami bantu sesuaikan pendampingan dengan kebutuhanmu.', 'Hubungi Admin', askAdmin('pendampingan')));
}

/* ================= Review ================= */
function review(d) {
  return h('div', { class: 'pa-page' },
    appbar('Primajana Review', { action: hist() }),
    hero({ eyebrow: 'Review', title: 'Solusi Tepat untuk Hasil yang Lebih Baik', text: 'Review profesional dari tim berpengalaman sebelum karyamu dikirim.', ill: 'review' }),
    h('section', null, section('Layanan Review', null, '', h('span', { class: 'small pa-muted', text: d.items.length + ' layanan' })),
      h('div', { class: 'pa-grid five pa-grid-review' }, d.items.map(it => serviceCard(it, wa('review'), { compact: true })))),
    steps([['Submit naskah atau dokumen untuk direview'], ['Pemeriksaan awal oleh Tim Primajana'], ['Review mendalam sesuai kebutuhan project'], ['Revisi, catatan, dan feedback detail'], ['Hasil review final siap digunakan']], { title: 'Proses Review oleh Tim Primajana' }),
    helpCard('Butuh layanan lain?', 'Layanan yang kamu butuhkan belum tersedia? Kami siap membantu.', 'Hubungi Admin', askAdmin('review')));
}

/* ================= Event & Pelatihan (berjadwal) ================= */
function timedCard(f, it) {
  const when = it.startsAt ? fmt.dateTime(it.startsAt) + (it.endsAt ? ' – ' + fmt.date(it.endsAt) : '') : '';
  return h('article', { class: 'pa-card', style: { display: 'grid', gap: '12px' } }, itemArt(it),
    h('div', { class: 'pa-tags', style: { paddingRight: 0 } }, it.category ? h('span', { class: 'pa-tag', text: it.category }) : null, it.mode.map(m => h('span', { class: 'pa-tag violet', text: m === 'online' ? 'Online' : 'Offline' })), h('span', { class: 'pa-tag ' + (it.price ? 'warn' : 'ok'), text: it.price ? fmt.rp(it.price) : 'Gratis' })),
    h('h3', { style: { fontWeight: 800, fontSize: '1.08rem' }, text: it.name }), it.subtitle ? h('p', { class: 'pa-muted small', text: it.subtitle }) : null,
    when ? h('span', { class: 'pa-dl' }, icon('calendar', 17), h('b', { text: when })) : null, it.location ? h('span', { class: 'pa-dl' }, icon('map', 17), it.location) : null,
    it.description ? h('p', { class: 'small', style: { whiteSpace: 'pre-wrap' }, text: it.description }) : null,
    it.phase !== 'riwayat' ? h('button', { class: 'pa-btn', type: 'button', text: it.cta || (it.action === 'link' ? 'Daftar Sekarang' : 'Daftar via WhatsApp'), onclick: () => act(f, it) }) : null);
}
function timed(f) {
  return d => {
    const isEvent = f === 'event';
    let tab = 'berlangsung';
    const box = h('div');
    const remind = () => remindButton(f, d.reminded, isEvent ? 'Ingatkan Saya' : 'Kabari Saya');
    const draw = (list = d.items) => {
      const items = isEvent ? list.filter(i => i.phase === tab) : list.filter(i => i.phase !== 'riwayat');
      const label = isEvent ? { berlangsung: 'yang Berlangsung', akan_datang: 'yang Akan Datang', riwayat: 'di Riwayat' }[tab] : 'yang Berlangsung';
      fill(box, items.length ? h('div', { class: 'pa-opps' }, items.map(it => timedCard(f, it)))
        : emptyIll(isEvent ? 'calendar' : 'monitor', 'Belum Ada ' + LABEL[f] + ' ' + label,
          isEvent ? 'Saat ini belum ada event Primajana yang sedang berjalan. Aktifkan pengingat agar tidak ketinggalan event berikutnya.' : 'Saat ini belum ada pelatihan yang dibuka. Kami akan mengabarimu saat jadwal pelatihan tersedia.',
          tab !== 'riwayat' ? remind() : null));
      if (!items.length && !isEvent) box.firstChild.classList.add('tone-peach');
    };
    draw();
    const searchArea = filterBox('Cari ' + (isEvent ? 'event' : 'pelatihan') + '…', d.items, draw);
    const head = isEvent
      ? h('div', { class: 'pa-hero pa-hero-navy', 'data-bar': '1', style: { flexDirection: 'column', alignItems: 'stretch', gap: '18px' } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px', position: 'relative', zIndex: 1 } },
          h('a', { class: 'pa-back', href: '#/', 'aria-label': 'Kembali', style: { background: 'rgba(255,255,255,.14)', color: '#fff' } }, icon('left', 20)),
          h('b', { style: { flex: 1, fontSize: '1.15rem' }, text: 'Primajana Event' }), remindIcon(f, d.reminded)),
        h('div', { class: 'pa-hero-body' }, h('h2', { text: 'Temukan Berbagai Event yang Dilakukan Primajana' })), searchArea)
      : h('div', { class: 'stack' }, appbar('Primajana Pelatihan', { action: remindIcon(f, d.reminded) }),
        h('div', null, h('span', { class: 'pa-eyebrow', style: { background: 'var(--po-soft)', color: 'var(--po-strong)' }, text: 'Pelatihan' }), h('h2', { style: { fontSize: 'clamp(1.5rem,5.6vw,2.2rem)', fontWeight: 800, lineHeight: 1.2 }, text: 'Temukan Berbagai Pelatihan yang Dilakukan Primajana' })), searchArea);
    return h('div', { class: 'pa-page' }, head,
      isEvent ? utabs([['berlangsung', 'Berlangsung'], ['akan_datang', 'Akan Datang'], ['riwayat', 'Riwayat']], tab, v => { tab = v; draw(); }) : null,
      box,
      isEvent
        ? h('div', { class: 'pa-card tone-peach', style: { display: 'grid', gap: '10px' } }, h('h3', { style: { fontWeight: 800, fontSize: '1.2rem' }, text: 'Ingin mengadakan event bersama Primajana?' }),
          h('p', { class: 'pa-muted', text: 'Kami bantu susun dan selenggarakan event sesuai kebutuhan lembaga atau kampusmu.' }),
          h('div', null, h('button', { class: 'pa-btn pa-btn-o', type: 'button', text: 'Ajukan Kerja Sama', onclick: () => requestModal({ feature: 'event', featureLabel: 'Kerja sama event', title: 'Ajukan kerja sama event',
            fields: [{ key: 'Nama lembaga', required: true, placeholder: 'cth. BEM Fakultas Teknik' }, { key: 'Jenis event', placeholder: 'cth. Seminar, webinar, lomba' }, { key: 'Perkiraan tanggal', type: 'date' }, { key: 'Catatan', type: 'textarea', placeholder: 'Ceritakan kebutuhan acaramu' }] }) })))
        : h('div', { class: 'pa-card', style: { display: 'flex', alignItems: 'center', gap: '14px', justifyContent: 'space-between', flexWrap: 'wrap' } },
          h('div', null, h('b', { style: { fontSize: '1.1rem' }, text: 'Pelatihan untuk lembaga?' }), h('p', { class: 'pa-muted small', text: 'Kami siapkan materi dan mentor sesuai kebutuhan instansimu.' })),
          h('button', { class: 'pa-btn', type: 'button', text: 'Hubungi', onclick: () => requestModal({ feature: 'pelatihan', featureLabel: 'Pelatihan untuk lembaga', title: 'Pelatihan untuk lembaga',
            fields: [{ key: 'Nama instansi', required: true }, { key: 'Topik pelatihan', placeholder: 'cth. Penulisan karya ilmiah' }, { key: 'Perkiraan peserta', type: 'number' }, { key: 'Catatan', type: 'textarea' }] }) })));
  };
}
function remindIcon(f, on) {
  const b = barBtn('bell', 'Pengingat ' + LABEL[f], { tone: on ? 'on' : '' });
  if (f === 'event') b.style.cssText = on ? '' : 'background:rgba(255,255,255,.14);color:#fff';
  b.addEventListener('click', async () => {
    if (!requireLogin()) return;
    try { const r = await api('remindMe', { feature: f }); b.classList.toggle('on', r.reminded); if (f === 'event') b.style.cssText = r.reminded ? '' : 'background:rgba(255,255,255,.14);color:#fff'; toast(r.reminded ? 'Pengingat aktif.' : 'Pengingat dimatikan.', 'ok'); } catch (e) { toast(e.message, 'error'); }
  });
  return b;
}

/* ================= Produk ================= */
function produk(d) {
  const featured = d.items.filter(i => i.featured);
  const rows = h('div', { class: 'pa-rows two' });
  const draw = list => fill(rows, list.filter(i => !i.featured || list.length < d.items.length).map(it => h('div', { class: 'pa-row', style: { alignItems: 'flex-start' } }, itemArt(it, 'big'),
    h('div', { class: 'grow' }, h('small', { style: { color: 'var(--po-strong)', fontWeight: 800, fontSize: '11px', letterSpacing: '.06em', textTransform: 'uppercase' }, text: it.category }), h('b', { text: it.name }),
      h('small', { style: { display: 'block', margin: '2px 0 8px' }, text: it.description }), h('button', { class: 'pa-btn pa-btn-sm', type: 'button', text: it.cta || 'Lihat', onclick: () => act('produk', it) })))));
  draw(d.items);
  return h('div', { class: 'pa-page' },
    appbar('Primajana Produk', { action: barBtn('bag', 'Langganan & akses saya', { href: '#/akses' }) }),
    hero({ eyebrow: 'Produk', title: 'Kumpulan Produk yang Dirancang Primajana' }),
    filterBox('Cari produk…', d.items, draw),
    featured.length ? h('section', null, section('Produk Unggulan'), h('div', { class: 'pa-opps' }, featured.map(it => h('article', { class: 'pa-card', style: { display: 'grid', gap: '10px', padding: '10px' } },
      itemArt(Object.assign({}, it, { tone: 'navy' })), h('div', { style: { padding: '0 6px 6px', display: 'grid', gap: '6px' } }, h('span', { class: 'pa-tag ok', style: { justifySelf: 'start' }, text: it.category }), h('h3', { style: { fontWeight: 800, fontSize: '1.15rem' }, text: it.name }),
        h('p', { class: 'pa-muted small', text: it.description }), h('button', { class: 'pa-btn pa-btn-block', type: 'button', text: it.cta || 'Coba Sekarang', onclick: () => act('produk', it) })))))) : null,
    h('section', null, section('Semua Produk'), rows));
}

/* ================= Kolaborasi ================= */
function kolaborasi(d) {
  const roles = d.items.map(i => i.badge || i.name.replace('Kolaborasi ', '')).concat(['Pembawa Acara']).filter((v, i, a) => a.indexOf(v) === i);
  const lembaga = h('input', { class: 'input', required: true, placeholder: 'cth. BEM Fakultas Teknik' });
  const acara = h('input', { class: 'input', required: true, placeholder: 'cth. Webinar Kepenulisan Esai' });
  const peran = h('select', { class: 'input' }, roles.map(r => h('option', { value: r, text: r })));
  const tgl = h('input', { class: 'input', type: 'date', min: new Date().toISOString().slice(0, 10) });
  const catatan = h('textarea', { class: 'input', rows: 3, placeholder: 'Ceritakan kebutuhan acaramu' });
  const waIn = h('input', { class: 'input', type: 'tel', required: true, value: session.user()?.phone || '', placeholder: '08xxxxxxxxxx' });
  const btn = h('button', { class: 'pa-btn pa-btn-o pa-btn-block', text: 'Kirim Pengajuan' });
  const form = h('form', { class: 'pa-card pa-fs pa-form', id: 'form-kolaborasi' }, h('h3', { text: 'Form Pengajuan' }), field('Nama lembaga / penyelenggara', lembaga), field('Nama acara', acara),
    h('div', { class: 'pa-two' }, field('Peran', peran), field('Tanggal', tgl)), field('Catatan', catatan), field('Nomor WhatsApp', waIn), btn);
  form.addEventListener('submit', e => { e.preventDefault(); if (!requireLogin()) return; busyButton(btn, async () => {
    const item = d.items.find(i => (i.badge || i.name.replace('Kolaborasi ', '')) === peran.value) || null;
    await submitRequest({ feature: 'kolaborasi', featureLabel: 'Kolaborasi', item, details: { 'Nama lembaga': lembaga.value, 'Nama acara': acara.value, Peran: peran.value, Tanggal: tgl.value, Catatan: catatan.value }, whatsapp: waIn.value });
    form.reset();
  })(); });
  return h('div', { class: 'pa-page' },
    appbar('Primajana Kolaborasi', { action: hist() }),
    hero({ eyebrow: 'Kolaborasi', title: 'Kolaborasi profesional dengan tim Primajana', text: 'Undang narasumber atau juri untuk acaramu, sekaligus perluas jejaring profesional.', ico: 'users' }),
    h('div', { class: 'pa-opps' }, d.items.map(it => h('article', { class: 'pa-card', style: { display: 'grid', gap: '10px', padding: '10px' } },
      h('div', { style: { position: 'relative' } }, itemArt(it), it.badge ? h('span', { class: 'pa-tag solid', style: { position: 'absolute', left: '10px', top: '10px' }, text: it.badge.toUpperCase() }) : null,
        it.price ? h('span', { class: 'pa-tag o', style: { position: 'absolute', right: '10px', bottom: '10px', fontSize: '13px' }, text: fmt.rp(it.price) }) : null),
      h('div', { style: { padding: '0 6px 6px', display: 'grid', gap: '8px' } }, h('div', null, h('h3', { style: { fontWeight: 800, fontSize: '1.08rem' }, text: it.name }), h('small', { class: 'pa-muted', text: it.subtitle })),
        it.tags.length ? h('div', null, h('small', { class: 'pa-muted', text: 'Bidang yang tersedia' }), h('div', { class: 'pa-tags', style: { marginTop: '6px', paddingRight: 0 } }, it.tags.map(t => h('span', { class: 'pa-tag', style: { background: 'var(--pbg)', color: 'var(--pfg)' }, text: t })))) : null,
        h('button', { class: 'pa-btn pa-btn-block', type: 'button', text: it.cta || 'Ajukan Kolaborasi', onclick: () => { peran.value = it.badge || roles[0]; form.scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => lembaga.focus(), 400); } }))))),
    form);
}

/* ================= Disewa ================= */
function sewa(d) {
  let picked = d.items[0] || null;
  const tgl = h('input', { class: 'input', type: 'date', required: true, min: new Date().toISOString().slice(0, 10) });
  const jam = h('input', { class: 'input', type: 'time', required: true });
  const durasi = h('input', { class: 'input', placeholder: 'cth. 3 jam / 1 hari' });
  const perlu = h('input', { class: 'input', placeholder: 'cth. Seminar proposal skripsi' });
  const waIn = h('input', { class: 'input', type: 'tel', required: true, value: session.user()?.phone || '', placeholder: '08xxxxxxxxxx' });
  const sum = h('div', { class: 'pa-picked' });
  const cards = h('div', { class: 'pa-rows two' });
  const draw = () => {
    fill(sum, h('small', { text: 'Dipilih' }), h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '10px' } }, h('b', { text: picked ? picked.name : '-' }), h('span', { text: picked ? fmt.rp(picked.price) + (picked.priceUnit ? '/' + picked.priceUnit : '') : '' })));
    fill(cards, d.items.map(it => h('div', { class: 'pa-row', style: picked === it ? { boxShadow: '0 0 0 2px var(--pn)' } : null }, itemArt(it),
      h('div', { class: 'grow' }, h('b', { text: it.name }), h('small', { text: it.subtitle }), h('div', { style: { color: 'var(--pn)', fontWeight: 800, marginTop: '4px' }, text: fmt.rp(it.price) + (it.priceUnit ? '/' + it.priceUnit : '') })),
      h('button', { class: 'pa-btn' + (picked === it ? '' : ' pa-btn-ghost'), type: 'button', text: picked === it ? 'Dipilih' : 'Pilih', onclick: () => { picked = it; draw(); } }))));
  };
  draw();
  const btn = h('button', { class: 'pa-btn pa-btn-block', text: 'Sewa Sekarang' });
  const form = h('form', { class: 'pa-card pa-fs pa-form' }, h('h3', { text: 'Atur Penyewaan' }), h('div', { class: 'pa-two' }, field('Tanggal', tgl), field('Jam mulai', jam)),
    h('div', { class: 'pa-two' }, field('Durasi', durasi), field('Nomor WhatsApp', waIn)), field('Keperluan', perlu), sum, btn);
  form.addEventListener('submit', e => { e.preventDefault(); if (!requireLogin()) return; if (!picked) return toast('Pilih yang ingin disewa.', 'error');
    busyButton(btn, async () => { await submitRequest({ feature: 'sewa', featureLabel: 'Sewa', item: picked, details: { Tanggal: tgl.value, 'Jam mulai': jam.value, Durasi: durasi.value, Keperluan: perlu.value }, whatsapp: waIn.value }); })(); });
  return h('div', { class: 'pa-page' },
    appbar('Primajana Disewa', { action: hist() }),
    hero({ eyebrow: 'Disewa', title: 'Sewa kebutuhan untuk kegiatanmu', tone: 'orange', ill: 'projector' }),
    h('section', null, section('Pilih yang Ingin Disewa'), cards), form);
}

/* ================= Kids ================= */
function kids(d) {
  let mode = 'offline';
  const list = h('div', { class: 'pa-opps' });
  const loc = h('div');
  const locName = (d.items.find(i => i.location) || {}).location || 'Gianyar, Bali';
  const draw = () => {
    const items = d.items.filter(i => !i.mode.length || i.mode.includes(mode));
    fill(loc, mode === 'offline' ? h('div', { class: 'pa-card', style: { display: 'flex', alignItems: 'center', gap: '12px' } }, h('span', { class: 'pa-iconbtn', style: { background: 'var(--tone-pink)', color: '#e0507a' } }, icon('map', 20)),
      h('div', { style: { flex: 1 } }, h('small', { class: 'pa-muted', text: 'Lokasi kelas' }), h('b', { style: { display: 'block' }, text: locName })),
      h('a', { href: 'https://www.google.com/maps/search/' + encodeURIComponent('Primajana ' + locName), target: '_blank', rel: 'noopener', style: { fontWeight: 800, color: 'var(--pn)', textDecoration: 'none' }, text: 'Lihat Peta' })) : null);
    fill(list, items.length ? items.map(it => h('article', { class: 'pa-card', style: { display: 'grid', gap: '10px', padding: '10px' } }, itemArt(it),
      h('div', { style: { padding: '0 8px 8px', display: 'grid', gap: '6px' } },
        h('div', { class: 'pa-tags', style: { paddingRight: 0 } }, it.badge ? h('span', { class: 'pa-tag violet', text: it.badge.toUpperCase() }) : null, h('span', { class: 'pa-tag ok', text: mode.toUpperCase() })),
        h('h3', { style: { fontWeight: 800, fontSize: '1.1rem' }, text: it.name }), h('p', { class: 'pa-muted small', text: it.description }),
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' } }, h('b', { style: { fontSize: '1.15rem' } }, fmt.rp(it.price), it.priceUnit ? h('small', { class: 'pa-muted', text: '/' + it.priceUnit }) : null),
          h('button', { class: 'pa-btn pa-btn-o', type: 'button', text: it.cta || 'Daftar', onclick: () => requestModal({ feature: 'kids', featureLabel: 'Kids', item: it, title: 'Daftar ' + it.name,
            fields: [{ key: 'Layanan', type: 'select', options: ['Offline', 'Online'], value: mode === 'online' ? 'Online' : 'Offline' }, { key: 'Nama anak', required: true }, { key: 'Usia anak', type: 'number', min: 3, required: true }, { key: 'Nama orang tua/wali', required: true, value: session.user()?.name || '' }, { key: 'Jadwal yang diinginkan', placeholder: 'cth. Sabtu sore' }] }) }))))) : [emptyIll('kidscomputer', 'Belum ada kelas ' + mode, 'Hubungi admin untuk info kelas terbaru.')]);
  };
  const seg = h('div', { class: 'pa-seg navy', role: 'tablist' }, [['online', 'Layanan Online'], ['offline', 'Layanan Offline']].map(([v, l]) => h('button', { type: 'button', role: 'tab', dataset: { v }, 'aria-selected': String(v === mode), text: l,
    onclick: () => { mode = v; [...seg.children].forEach(b => b.setAttribute('aria-selected', String(b.dataset.v === v))); draw(); } })));
  draw();
  return h('div', { class: 'pa-page' },
    appbar('Primajana Kids', { action: hist() }),
    hero({ eyebrow: 'Kids', title: 'Tumbuh kreatif dan percaya diri sejak dini', tone: 'orange', ico: 'sparkle' }),
    seg, loc, list,
    h('div', { class: 'pa-card stack' }, h('b', { style: { fontSize: '1.05rem' }, text: 'Untuk Orang Tua' }),
      ['Pendaftaran dan pembayaran dilakukan oleh orang tua/wali.', 'Jadwal kelas privat disepakati bersama pengajar.'].map(t => h('div', { style: { display: 'flex', gap: '8px', alignItems: 'flex-start' } }, h('span', { style: { color: 'var(--pg)' } }, icon('check', 18)), h('span', { class: 'small', text: t }))),
      h('button', { class: 'pa-btn pa-btn-ghost pa-btn-block', type: 'button', text: 'Konsultasi dengan Admin', onclick: askAdmin('kids') })));
}

/* ================= Program Sekolah ================= */
function sekolah(d) {
  const school = h('input', { class: 'input', required: true, placeholder: 'cth. SMA Negeri 1 Gianyar' });
  const prog = h('select', { class: 'input' }, d.items.map(it => h('option', { value: it.id, text: it.name.replace('Ekstra Karya Ilmiah Remaja', 'KIR') + ' — ' + fmt.rp(it.price) })));
  const kab = h('input', { class: 'input', required: true, placeholder: 'cth. Denpasar' });
  const siswa = h('input', { class: 'input', type: 'number', min: 1, placeholder: 'cth. 40' });
  const waIn = h('input', { class: 'input', type: 'tel', required: true, value: session.user()?.phone || '', placeholder: '08xxxxxxxxxx' });
  const btn = h('button', { class: 'pa-btn pa-btn-g pa-btn-block', text: 'Kirim Pengajuan' });
  const form = h('form', { class: 'pa-card pa-fs pa-form' }, h('h3', { text: 'Ajukan Program' }), field('Nama sekolah', school), field('Program', prog),
    h('div', { class: 'pa-two' }, field('Kabupaten/Kota', kab), field('Perkiraan siswa', siswa)), field('Nomor WhatsApp PIC', waIn), btn);
  form.addEventListener('submit', e => { e.preventDefault(); if (!requireLogin()) return; busyButton(btn, async () => {
    const item = d.items.find(i => i.id === prog.value);
    await submitRequest({ feature: 'sekolah', featureLabel: 'Program Sekolah', item, details: { 'Nama sekolah': school.value, 'Kabupaten/Kota': kab.value, 'Perkiraan siswa': siswa.value }, whatsapp: waIn.value });
    form.reset();
  })(); });
  const perks = [['users', 'Tanpa batas jumlah siswa'], ['sparkle', 'Nilai ekstrakurikuler'], ['flag', 'Pendampingan siswa']];
  return h('div', { class: 'pa-page' },
    appbar('Program Sekolah', { action: hist() }),
    h('section', { class: 'pa-hero pa-hero-green', style: { flexDirection: 'column', alignItems: 'stretch' } },
      h('div', { class: 'pa-hero-body' }, h('span', { class: 'pa-eyebrow', text: 'Ekstrakurikuler' }), h('h2', { text: 'Program Ekstra Karya Ilmiah Remaja' })),
      h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '8px', background: '#fff', borderRadius: '16px', padding: '12px', position: 'relative', zIndex: 1 } },
        perks.map(([i, t]) => h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', textAlign: 'center', color: 'var(--pfg)', fontSize: '12px', fontWeight: 650 } }, h('span', { style: { color: 'var(--pg)' } }, icon(i, 22)), t)))),
    h('section', null, section('Pilih Program'), h('div', { class: 'pa-opps' }, d.items.map(it => h('article', { class: 'pa-card', style: { display: 'grid', gap: '10px', padding: '10px' } },
      h('div', { style: { position: 'relative' } }, itemArt(it), it.badge ? h('span', { class: 'pa-tag ' + (/on/i.test(it.badge) ? 'solid' : 'ok'), style: { position: 'absolute', left: '10px', top: '10px', background: /on/i.test(it.badge) ? 'var(--pn)' : 'var(--pg)', color: '#fff' }, text: it.badge.toUpperCase() }) : null),
      h('div', { style: { padding: '0 6px 6px', display: 'grid', gap: '8px' } }, h('h3', { style: { fontWeight: 800 }, text: it.name }), it.subtitle ? h('span', { class: 'pa-dl' }, icon('map', 15), it.subtitle) : null,
        h('div', { class: 'pa-infogrid', style: { gridTemplateColumns: '1fr 1fr' } }, h('div', null, h('small', { text: it.priceLabel || 'Biaya program' }), h('b', { style: { color: 'var(--pg)' }, text: fmt.rp(it.price) })), h('div', null, h('small', { text: 'Durasi' }), h('b', { text: it.location || '4 kali pertemuan' }))),
        h('div', { class: 'stack', style: { gap: '4px' } }, it.bullets.map(b => h('div', { style: { display: 'flex', gap: '6px', fontSize: '13px' } }, h('span', { style: { color: 'var(--pg)' } }, icon('check', 16)), b))),
        h('button', { class: 'pa-btn pa-btn-block', type: 'button', text: it.cta || 'Ajukan Program', onclick: () => { prog.value = it.id; form.scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => school.focus(), 400); } })))))),
    steps(['Ajukan program dari aplikasi', 'Diskusi kebutuhan sekolah', 'Penjadwalan 4 kali pertemuan', 'Pelaksanaan bersama tim Primajana', 'Pendampingan lomba & penilaian'], { title: 'Alur Kerja Sama' }),
    form);
}

/* ================= Pengembangan & Pengujian ================= */
function pengembangan(d) {
  return h('div', { class: 'pa-page' },
    appbar('Pengembangan & Pengujian'),
    h('section', { class: 'pa-hero pa-hero-navy', style: { flexDirection: 'column', alignItems: 'stretch' } },
      h('div', { style: { maxWidth: '360px', width: '70%', margin: '0 auto', position: 'relative', zIndex: 1 }, html: illus('codegear') }),
      h('div', { class: 'pa-hero-body' }, h('span', { class: 'pa-eyebrow', style: { background: 'var(--po)' }, text: 'Pengembangan & Pengujian' }), h('h2', { text: 'Wujudkan inovasimu, dari ide hingga teruji' }),
        h('p', { text: 'Primajana membantu mengembangkan dan menguji inovasi agar siap digunakan.' }))),
    h('section', null, section('Apa yang Kami Bantu'), h('div', { class: 'pa-rows two' },
      [['Pengembangan Inovasi', 'Mendampingi penyempurnaan ide menjadi rancangan, prototipe, atau produk yang siap diuji.', 'pengembangan'], ['Pengujian Inovasi', 'Membantu menguji inovasi untuk mengetahui kelayakan, kinerja, dan dampaknya sebelum digunakan lebih luas.', 'review']]
        .map(([t, x, ic]) => h('div', { class: 'pa-row', style: { alignItems: 'flex-start' } }, h('span', { class: 'pa-art tone-blue', style: { width: '52px', borderRadius: '14px' }, html: featIcon(ic, 34) }), h('div', { class: 'grow' }, h('b', { text: t }), h('small', { text: x })))))),
    h('section', null, section('Layanan'), h('div', { class: 'pa-opps' }, d.items.map(it => h('article', { class: 'pa-card', style: { display: 'grid', gap: '10px', padding: '10px' } }, itemArt(it),
      h('div', { style: { padding: '0 8px 8px', display: 'grid', gap: '8px' } }, h('div', { class: 'pa-tags', style: { paddingRight: 0 } }, it.tags.map((t, i) => h('span', { class: 'pa-tag ' + (i ? 'ok' : ''), text: t.toUpperCase() }))),
        h('h3', { style: { fontWeight: 800, fontSize: '1.15rem' }, text: it.name }), h('p', { class: 'pa-muted small', text: it.description }),
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '10px' } }, h('div', null, h('small', { class: 'pa-muted', text: it.priceLabel || 'Harga' }), h('b', { style: { display: 'block', fontSize: '1.25rem' }, text: priceText(it) })),
          h('button', { class: 'pa-btn', type: 'button', text: it.cta || 'Order', onclick: () => requestModal({ feature: 'pengembangan', featureLabel: 'Pengembangan & Pengujian', item: it, title: it.name,
            fields: [{ key: 'Nama inovasi/aplikasi', required: true }, { key: 'Kebutuhan', type: 'textarea', required: true, placeholder: 'Ceritakan fitur, target pengguna, dan pengujian yang dibutuhkan' }, { key: 'Target selesai', type: 'date' }] }) }))))))));
}

/* ================= Mentor (memakai modul Mentoring) ================= */
const CAT_ICON = [[/esai/i, 'pencil', 'peach'], [/ilmiah|kti|riset|penelitian/i, 'file', 'blue'], [/pkm|lomba/i, 'trophy', 'violet'], [/beasiswa/i, 'cap', 'green'], [/tugas|skripsi|tesis/i, 'book', 'pink'], [/data|statist/i, 'chart', 'teal'], [/publikasi|jurnal/i, 'layers', 'blue'], [/bisnis|usaha/i, 'briefcase', 'yellow']];
function catStyle(name) { const m = CAT_ICON.find(([re]) => re.test(name)); return m ? [m[1], m[2]] : ['sparkle', 'violet']; }

async function mentor() {
  const [cfg, mentors] = await Promise.all([api('mentor.getPublicConfig', {}).catch(() => ({ prices: { chat: 50000, video: 85000 }, categories: [] })), api('mentor.listMentors', {}).catch(() => [])]);
  const st = { type: 'chat', cat: '', q: '' };
  const listEl = h('div', { class: 'pa-opps' });
  const headTitle = h('span');
  const book = (m, type) => { location.href = '/mentoring/#/book?type=' + type + (m ? '&mentor=' + encodeURIComponent(m.id) : '') + (st.cat ? '&cat=' + encodeURIComponent(st.cat) : ''); };
  const draw = () => {
    const q = st.q.toLowerCase();
    const items = (mentors || []).filter(m => (!st.cat || (m.categories || []).includes(st.cat)) && (!m.services?.length || m.services.includes(st.type)) && (!q || (m.name + ' ' + m.headline + ' ' + m.skills).toLowerCase().includes(q)));
    headTitle.textContent = items.length + ' mentor · ' + (st.type === 'chat' ? 'Chat ' : 'Zoom ') + fmt.rp(cfg.prices[st.type]) + '/jam';
    const catName = id => (cfg.categories.find(c => c.id === id) || {}).name || id;
    fill(listEl, items.length ? items.map(m => h('article', { class: 'pa-card pm-card' },
      h('div', { class: 'pm-photo' }, m.photoUrl ? h('img', { src: m.photoUrl, alt: '', referrerpolicy: 'no-referrer', loading: 'lazy' }) : (m.name || '?').charAt(0), h('span', { class: 'pm-online' + (m.online ? '' : ' off'), text: m.online ? 'Online' : 'Offline' })),
      h('div', null, h('h3', { text: m.name }), h('small', { class: 'pa-muted', text: m.online ? 'Online sekarang' : 'Bisa dijadwalkan' }),
        h('dl', null, h('dt', { text: 'Bidang' }), h('dd', { text: (m.categories || []).map(catName).join(', ') || '-' }), m.headline || m.skills ? [h('dt', { text: 'Keahlian' }), h('dd', { text: m.headline || m.skills })] : null),
        h('div', { class: 'pm-price' }, (!m.services?.length || m.services.includes('chat')) ? h('span', { class: 'pa-tag', text: 'Chat · ' + fmt.rp(cfg.prices.chat) + '/jam' }) : null,
          (!m.services?.length || m.services.includes('video')) ? h('span', { class: 'pa-tag warn', text: 'Zoom · ' + fmt.rp(cfg.prices.video) + '/jam' }) : null)),
      h('div', { class: 'pm-actions' }, h('a', { class: 'pa-btn pa-btn-ghost', href: '/mentoring/#/mentor/' + encodeURIComponent(m.id), text: 'Lihat Profil' }),
        h('button', { class: 'pa-btn pa-btn-o', type: 'button', onclick: () => book(m, st.type) }, icon(st.type === 'chat' ? 'message' : 'video', 16), (st.type === 'chat' ? 'Chat' : 'Zoom') + ' · ' + fmt.rp(cfg.prices[st.type]))))) :
      [emptyIll('speech', 'Mentor belum tersedia', 'Pilih bidang lain atau pesan konsultasi dan sistem akan mencarikan mentor yang siap.', h('button', { class: 'pa-btn', type: 'button', text: 'Pesan Konsultasi', onclick: () => book(null, st.type) }))]);
    listEl.style.gridTemplateColumns = items.length ? '' : '1fr';
  };
  const modes = h('div', { class: 'pm-modes', role: 'tablist' }, [['chat', 'Chat dengan Mentor', 'message'], ['video', 'Zoom dengan Mentor', 'video']].map(([v, l, ic]) => h('button', { type: 'button', role: 'tab', dataset: { v }, 'aria-selected': String(st.type === v),
    onclick: () => { st.type = v; [...modes.children].forEach(b => b.setAttribute('aria-selected', String(b.dataset.v === v))); draw(); } }, h('span', { class: 'ico' }, icon(ic, 20)), h('b', { text: l }), h('small', { text: fmt.rp(cfg.prices[v]) + '/jam' }))));
  const cats = h('div', { class: 'pm-cats' }, (cfg.categories || []).map(c => { const [ic, tone] = catStyle(c.name); return h('button', { type: 'button', dataset: { v: c.id }, 'aria-selected': 'false',
    onclick: e => { st.cat = st.cat === c.id ? '' : c.id; [...cats.children].forEach(b => b.setAttribute('aria-selected', String(b.dataset.v === st.cat))); draw(); } }, h('span', { class: 'ico tone-' + tone, style: { color: 'var(--pn)' } }, icon(ic, 22)), c.name); }));
  draw();
  return h('div', { class: 'pa-page' },
    h('div', { class: 'pa-hero pa-hero-navy', 'data-bar': '1', style: { flexDirection: 'column', alignItems: 'stretch', gap: '14px' } },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px', position: 'relative', zIndex: 1 } },
        h('a', { class: 'pa-back', href: '#/', 'aria-label': 'Kembali', style: { background: 'rgba(255,255,255,.14)', color: '#fff' } }, icon('left', 20)),
        h('b', { style: { flex: 1, fontSize: '1.15rem' }, text: 'Mentor Primajana' }),
        h('a', { class: 'pa-iconbtn', href: '/mentoring/#/orders', 'aria-label': 'Sesi konsultasi saya', style: { background: 'rgba(255,255,255,.14)', color: '#fff' } }, icon('message', 20))),
      searchBox('Cari mentor, bidang, atau topik', { oninput: v => { st.q = v; draw(); } })),
    h('section', null, section('Pilih Cara Konsultasi'), modes),
    cfg.categories?.length ? h('section', null, section('Cari Berdasarkan Bidang', null, '', st.cat ? null : h('span', { class: 'small pa-muted', text: 'Semua bidang' })), cats) : null,
    h('section', null, section('Mentor untuk Konsultasi', null, '', h('span', { class: 'small pa-muted' }, headTitle)), listEl),
    h('a', { class: 'pa-cta-banner', href: '/mentoring/#/register' }, h('div', { class: 'grow' }, h('b', { text: 'Ingin jadi mentor Primajana?' }), h('span', { text: 'Bagikan pengalamanmu dan dampingi lebih banyak Sahabat Primajana.' })), h('span', { class: 'pa-btn pa-btn-white pa-btn-sm', text: 'Daftar' })));
}
