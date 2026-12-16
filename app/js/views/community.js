/** community.js: Komunitas Primajana: aksi sosial, kegiatan (berlangsung/akan datang/dokumentasi), daftar relawan, usulan aksi. */
import { api, fmt } from '/assets/pj/pj.js';
import { h, icon, fill } from '../ui.js';
import { appbar, barBtn, utabs, steps, emptyIll, remindButton, requestModal, itemArt, illus, shareLink } from '../portal-ui.js';

const FIELDS = [['Pendidikan', 'cap', 'blue'], ['Lingkungan', 'leaf', 'green'], ['Kesehatan', 'heart', 'pink'], ['Sosial', 'users', 'peach']];

export async function render() {
  const d = await api('portalItems', { feature: 'komunitas' });
  const st = { tab: 'berlangsung', field: '' };
  const box = h('div');
  const draw = () => {
    const phase = st.tab === 'dokumentasi' ? 'riwayat' : st.tab;
    const items = d.items.filter(i => i.phase === phase && (!st.field || i.category === st.field));
    const label = { berlangsung: 'yang Berlangsung', akan_datang: 'yang Akan Datang', dokumentasi: 'di Dokumentasi' }[st.tab];
    fill(box, items.length ? h('div', { class: 'pa-opps' }, items.map(it => h('article', { class: 'pa-card', style: { display: 'grid', gap: '10px' } }, itemArt(it),
      h('div', { class: 'pa-tags', style: { paddingRight: 0 } }, it.category ? h('span', { class: 'pa-tag', text: it.category }) : null),
      h('h3', { style: { fontWeight: 800 }, text: it.name }), it.subtitle ? h('p', { class: 'pa-muted small', text: it.subtitle }) : null,
      it.startsAt ? h('span', { class: 'pa-dl' }, icon('calendar', 16), h('b', { text: fmt.date(it.startsAt) + (it.endsAt ? ' – ' + fmt.date(it.endsAt) : '') })) : null,
      it.location ? h('span', { class: 'pa-dl' }, icon('map', 16), it.location) : null,
      it.description ? h('p', { class: 'small', style: { whiteSpace: 'pre-wrap' }, text: it.description }) : null,
      phase !== 'riwayat' ? h('button', { class: 'pa-btn', type: 'button', text: it.cta || 'Ikut Kegiatan', onclick: () => volunteer(it) }) : null)))
      : h('div', { class: 'pa-card pa-empty' }, h('div', { class: 'pa-empty-ico', style: { width: '72px', height: '72px', borderRadius: '50%', background: 'var(--po-soft)', color: 'var(--po)', display: 'grid', placeItems: 'center' } }, icon('calendar', 30)),
        h('h3', { text: 'Belum Ada Kegiatan ' + label }), h('p', { text: 'Aksi sosial Komunitas Primajana akan tampil di sini saat sedang berjalan.' }), st.tab !== 'dokumentasi' ? remindButton('komunitas', d.reminded, 'Ingatkan Saya') : null));
  };
  const fieldsEl = h('div', { class: 'pc-fields', role: 'tablist' }, FIELDS.map(([name, ic, tone]) => h('button', { type: 'button', role: 'tab', dataset: { v: name }, 'aria-selected': 'false',
    onclick: () => { st.field = st.field === name ? '' : name; [...fieldsEl.children].forEach(b => b.setAttribute('aria-selected', String(b.dataset.v === st.field))); draw(); } },
    h('span', { class: 'ico tone-' + tone, style: { color: 'var(--pn)' } }, icon(ic, 24)), name)));
  draw();
  const volunteer = it => requestModal({ feature: it ? 'komunitas' : 'relawan', featureLabel: it ? 'Komunitas' : 'Relawan Komunitas', item: it || null, title: it ? 'Ikut ' + it.name : 'Daftar jadi relawan',
    fields: [{ key: 'Bidang aksi', type: 'select', options: FIELDS.map(f => f[0]), value: it?.category || 'Pendidikan' }, { key: 'Domisili', placeholder: 'cth. Denpasar, Bali' }, { key: 'Keahlian/minat', type: 'textarea', placeholder: 'cth. Mengajar anak, desain, dokumentasi' }],
    submitText: 'Daftar Sekarang' });
  return h('div', { class: 'pa-page' },
    appbar('Komunitas Primajana', { action: barBtn('share', 'Bagikan', { tone: 'blue', onclick: () => shareLink(location.origin + '/#/komunitas', 'Komunitas Primajana') }) }),
    h('section', { class: 'ph-community', style: { gridTemplateColumns: 'minmax(0,1fr)' } }, h('div', { class: 'ill', html: illus('community') }),
      h('div', null, h('h3', { style: { fontSize: '1.6rem' }, text: 'Komunitas Primajana' }), h('div', { class: 'tag', text: 'Aksi Sosial Bersama Sahabat Primajana' })),
      h('p', { text: 'Bersama membangun kepedulian, berbagi manfaat, dan menciptakan perubahan positif.' })),
    h('section', null, h('h2', { class: 'pa-card-title', text: 'Bidang Aksi' }), fieldsEl),
    h('section', null, h('h2', { class: 'pa-card-title', text: 'Kegiatan Komunitas' }), utabs([['berlangsung', 'Berlangsung'], ['akan_datang', 'Akan Datang'], ['dokumentasi', 'Dokumentasi']], st.tab, v => { st.tab = v; draw(); }), h('div', { style: { marginTop: '12px' } }, box)),
    steps([['Daftar sebagai relawan', 'Lengkapi data diri dan bidang aksi yang kamu minati.'], ['Pilih kegiatan', 'Ikuti aksi sosial yang sesuai waktu dan lokasimu.'], ['Beraksi bersama', 'Hadir, berkontribusi, dan bagikan cerita kebaikanmu.']], { title: 'Cara Bergabung', accentLast: false }),
    h('div', { class: 'pc-volunteer' }, h('div', null, h('b', { text: 'Daftar jadi relawan' }), h('p', { text: 'Dapatkan kabar setiap ada aksi sosial baru.' })), h('button', { class: 'pa-btn pa-btn-white', type: 'button', text: 'Daftar', onclick: () => volunteer(null) })),
    h('div', { class: 'pa-card', style: { display: 'flex', alignItems: 'center', gap: '14px' } }, h('span', { class: 'pa-iconbtn', style: { background: 'var(--pg-soft)', color: 'var(--pg)' } }, icon('sparkle', 22)),
      h('div', { style: { flex: 1 } }, h('b', { text: 'Punya ide aksi sosial?' }), h('p', { class: 'pa-muted small', text: 'Usulkan kegiatanmu dan wujudkan bersama komunitas.' })),
      h('button', { class: 'link-btn', type: 'button', style: { fontWeight: 800 }, text: 'Usulkan', onclick: () => requestModal({ feature: 'komunitas', featureLabel: 'Usulan aksi sosial', title: 'Usulkan aksi sosial',
        fields: [{ key: 'Nama kegiatan', required: true }, { key: 'Bidang aksi', type: 'select', options: FIELDS.map(f => f[0]) }, { key: 'Lokasi', placeholder: 'cth. Gianyar' }, { key: 'Deskripsi', type: 'textarea', required: true }] }) })));
}
