/** home.js: beranda tampilan baru "Satu Wadah untuk Banyak Pencapaian". */
import { api, session, fmt } from '/assets/pj/pj.js';
import { h, icon } from '../ui.js';
import { state } from '../state.js';
import { featIcon, illus, section, searchBox } from '../portal-ui.js';
import { oppCard, OPP_TYPE_LIST } from './opps.js';

export const PRESS_URL = 'https://primajana.com/press/index.html';

/** Fitur Primajana (urutan = urutan tampil). */
export const FEATURES = [
  { id: 'konsultan', name: 'Konsultan', href: '#/konsultan' },
  { id: 'pendampingan', name: 'Pendampingan', href: '#/pendampingan' },
  { id: 'review', name: 'Review', href: '#/review' },
  { id: 'event', name: 'Event', href: '#/event' },
  { id: 'produk', name: 'Produk', href: '#/produk' },
  { id: 'press', name: 'Press', href: PRESS_URL, external: true },
  { id: 'pelatihan', name: 'Pelatihan', href: '#/pelatihan' },
  { id: 'kolaborasi', name: 'Kolaborasi', href: '#/kolaborasi' },
  { id: 'sewa', name: 'Sewa', href: '#/sewa' },
  { id: 'mentor', name: 'Mentor', href: '#/mentor' },
  { id: 'kids', name: 'Kids', href: '#/kids' },
  { id: 'sekolah', name: 'Program Sekolah', href: '#/sekolah' },
  { id: 'pengembangan', name: 'Pengembangan & Pengujian', href: '#/pengembangan' }
];

export async function render() {
  const s = session.get();
  const first = (state.session?.user?.name || s?.user?.name || '').split(' ')[0];
  const data = await api('portalHome', {}).catch(() => ({ opportunities: [], researchPrice: 10000, rewardPct: 2 }));

  const search = searchBox('Cari lomba, beasiswa, pekerjaan, dan lainnya', { onsubmit: v => { location.hash = '#/peluang' + (v.trim() ? '?q=' + encodeURIComponent(v.trim()) : ''); } });
  search.appendChild(h('a', { class: 'pa-filter-btn', href: '#/peluang', 'aria-label': 'Filter peluang', style: { width: '40px', height: '40px', borderRadius: '12px', marginRight: '-6px', background: 'var(--pn-soft)', color: 'var(--pn)' } }, icon('filter', 20)));

  const feats = h('section', { class: 'pa-card' }, h('h2', { class: 'pa-card-title', text: 'Fitur Primajana' }),
    h('nav', { class: 'ph-feats', 'aria-label': 'Fitur Primajana' }, FEATURES.map(f => h('a', { class: 'ph-feat', href: f.href, target: f.external ? '_blank' : null, rel: f.external ? 'noopener' : null },
      h('span', { class: 'ph-feat-ico', html: featIcon(f.id) }), h('span', { text: f.name })))));

  const support = h('section', null, section('Dukungan Primajana'), h('p', { class: 'pa-sub', text: 'Temukan dan bagikan berbagai peluang terbaru.' }),
    h('div', { class: 'ph-support' },
      h('div', { class: 'pa-card' }, h('span', { class: 'ico tone-blue', html: featIcon('upload', 36) }), h('b', { text: 'Upload Info' }), h('p', { text: 'Bagikan informasi berbagai peluang.' }),
        h('a', { class: 'pa-btn pa-btn-block', href: '#/peluang/unggah', text: 'Upload Sekarang' })),
      h('div', { class: 'pa-card' }, h('span', { class: 'ico tone-blue', html: featIcon('cari', 36) }), h('b', { text: 'Cari Info' }), h('p', { text: 'Temukan peluang sesuai kebutuhanmu.' }),
        h('a', { class: 'pa-btn pa-btn-ghost pa-btn-block', href: '#/peluang', text: 'Cari Sekarang' }))));

  const cats = h('section', null, section('Kategori Peluang', '#/peluang'),
    h('div', { class: 'pa-chips' }, [['', 'Semua', 'grid']].concat(OPP_TYPE_LIST).map(([v, label, ico], i) => h('button', { type: 'button', 'aria-selected': String(i === 0),
      onclick: () => { location.hash = '#/peluang' + (v ? '?k=' + v : ''); } }, h('span', { class: 'pa-chip-ico' }, icon(ico, 18)), label))));

  const opps = data.opportunities || [];
  const latest = h('section', null, section('Peluang Terbaru', '#/peluang'),
    opps.length ? h('div', { class: 'pa-opps' }, opps.map(o => oppCard(o)))
      : h('div', { class: 'pa-card pa-empty' }, h('div', { class: 'pa-empty-ill', html: illus('bulb') }), h('h3', { text: 'Belum ada info peluang' }),
        h('p', { text: 'Punya info lomba, beasiswa, magang, atau lowongan? Bagikan ke Sahabat Primajana.' }), h('a', { class: 'pa-btn', href: '#/peluang/unggah', text: 'Upload Info' })));

  const research = h('div', { class: 'ph-two' },
    h('section', { class: 'pa-card ph-research' },
      h('div', { class: 'ph-research-head' }, h('span', { class: 'ico', html: featIcon('riset', 44) }), h('h3', { text: 'Butuh Informan dan Responden Penelitian?' })),
      h('p', { class: 'pa-muted small', text: 'Temukan informan dan responden untuk mendukung kebutuhan penelitianmu melalui jaringan Primajana.' }),
      h('div', { class: 'ph-price' }, h('span', { class: 'pa-muted', text: 'Mulai' }), h('b', null, fmt.rp(data.researchPrice || 10000), h('small', { text: '/Upload' }))),
      h('a', { class: 'pa-btn pa-btn-block', href: '#/riset/pasang' }, h('span', { style: { color: 'var(--po)', display: 'inline-flex' } }, icon('plus', 20)), 'Pasang Kebutuhan Penelitian')),
    h('section', { class: 'pa-card ph-research ph-join' },
      h('div', { class: 'ph-research-head' }, h('span', { class: 'ico', style: { background: '#fff' }, html: featIcon('informan', 44) }), h('h3', { text: 'Ikut Menjadi Informan & Responden' })),
      h('p', { class: 'pa-muted small', text: 'Bantu penelitian Sahabat Primajana dengan mengisi kuesioner, ikut wawancara, atau diskusi kelompok.' }),
      h('a', { class: 'pa-btn pa-btn-block', href: '#/riset' }, icon('user', 18), 'Lihat Kebutuhan Informan & Responden')));

  const community = h('div', { class: 'ph-two' },
    h('section', { class: 'ph-community' }, h('div', { class: 'ill', html: illus('community') }),
      h('div', null, h('h3', { text: 'Komunitas Primajana' }), h('div', { class: 'tag', text: 'Aksi Sosial Bersama Sahabat Primajana' })),
      h('p', { text: 'Bersama membangun kepedulian, berbagi manfaat, dan menciptakan perubahan positif.' }),
      h('a', { class: 'pa-btn pa-btn-o pa-btn-block', href: '#/komunitas', text: 'Lihat Kegiatan Komunitas' })),
    h('section', { class: 'ph-reward' },
      h('div', null, h('span', { class: 'pa-eyebrow', text: 'Referral' }), h('h3', { text: 'Hadiah Primajana' }),
        h('p', { text: 'Ajak teman bergabung dan dapatkan ' + (data.rewardPct || 2) + '% dari biaya layanan melalui program referral Primajana.' }),
        h('a', { class: 'pa-btn', href: '#/hadiah', text: 'Ajak Teman Sekarang' })),
      h('div', { class: 'ph-reward-ill', html: illus('gift') })));

  return h('div', { class: 'pa-page ph' },
    h('div', { class: 'ph-greet' }, h('h1', { text: first ? 'Halo, ' + first + '!' : 'Halo, Sahabat Primajana!' }), h('p', { text: 'Siap meraih pencapaian baru hari ini?' })),
    search,
    h('section', { class: 'ph-banner' },
      h('div', null, h('span', { class: 'pa-eyebrow', text: 'Primajana' }), h('h2', { text: 'Satu Wadah untuk Banyak Pencapaian' }),
        h('p', { text: 'Temukan peluang, kembangkan potensi, dan wujudkan pencapaian bersama Primajana.' })),
      h('div', { class: 'ph-banner-ill', html: illus('bulb') })),
    feats, support, cats, latest, research, community);
}
