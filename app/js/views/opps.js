/** opps.js: Info peluang: Cari Info (daftar), detail, dan Upload Info (draf → kirim → disetujui admin). */
import { api, session, fmt } from '/assets/pj/pj.js';
import { h, icon, toast, modal, field, busyButton, readFile, confirmBox, fill } from '../ui.js';
import { appbar, barBtn, searchBox, chips, requireLogin, infoGrid, shareLink, emptyIll } from '../portal-ui.js';

export const OPP_TYPE_LIST = [['lomba', 'Info Lomba', 'trophy'], ['beasiswa', 'Info Beasiswa', 'cap'], ['magang', 'Info Magang', 'briefcase'], ['cfp', 'Call for Paper', 'file'], ['kerja', 'Lowongan', 'building'], ['lainnya', 'Info Lainnya', 'sparkle']];
const TYPE_ICON = Object.fromEntries(OPP_TYPE_LIST.map(([v, , i]) => [v, i]));
const SHORT = { lomba: 'Lomba', beasiswa: 'Beasiswa', magang: 'Magang', cfp: 'Call for Paper', kerja: 'Lowongan', lainnya: 'Lainnya' };
const DETAIL_FIELDS = {
  lomba: [['Bidang lomba', 'cth. Esai, KTI, Desain'], ['Hadiah', 'cth. Total hadiah dan sertifikat']],
  beasiswa: [['Jenjang', 'cth. S1, S2, S3'], ['Cakupan beasiswa', 'cth. Biaya kuliah penuh dan uang saku']],
  magang: [['Posisi', 'cth. UI/UX Designer'], ['Kompensasi', 'cth. Uang saku Rp1.500.000/bulan']],
  cfp: [['Topik/bidang', 'cth. Pendidikan, Kesehatan'], ['Luaran publikasi', 'cth. Prosiding terindeks, jurnal Sinta']],
  kerja: [['Posisi', 'cth. Staf administrasi'], ['Gaji/kompensasi', 'cth. Sesuai UMR, BPJS']],
  lainnya: [['Kategori', 'cth. Pelatihan gratis, volunteer'], ['Manfaat', 'cth. Sertifikat, relasi']]
};
const LEVELS = ['Internasional', 'Nasional', 'Provinsi', 'Kabupaten/Kota', 'Kampus/Sekolah'];
const TARGETS = ['Mahasiswa', 'Siswa SMA/SMK', 'Siswa SMP', 'Umum', 'Dosen/Guru', 'Fresh graduate'];
const MODE = { online: 'Online', offline: 'Offline', hybrid: 'Hybrid' };

export async function render(name, params, query) {
  if (name === 'opp-upload') return upload(query);
  if (name === 'opp') return detail(params[0]);
  return list(query);
}

/* ---------- Kartu ---------- */
function bookmarkBtn(o) {
  const b = h('button', { class: 'pa-bm' + (o.saved ? ' on' : ''), type: 'button', 'aria-label': o.saved ? 'Hapus dari simpanan' : 'Simpan info', 'aria-pressed': String(Boolean(o.saved)) }, icon('bookmark', 22));
  b.addEventListener('click', async e => {
    e.preventDefault(); e.stopPropagation();
    if (!requireLogin()) return;
    try { const r = await api('toggleBookmark', { kind: 'opp', id: o.id }); o.saved = r.saved; b.classList.toggle('on', r.saved); b.setAttribute('aria-pressed', String(r.saved)); toast(r.saved ? 'Disimpan.' : 'Dihapus dari simpanan.'); }
    catch (err) { toast(err.message, 'error'); }
  });
  return b;
}

export function oppCard(o) {
  const tags = [h('span', { class: 'pa-tag', text: o.typeLabel })];
  if (o.closingSoon) tags.push(h('span', { class: 'pa-tag warn', text: 'Segera Berakhir' }));
  else if (o.isNew) tags.push(h('span', { class: 'pa-tag ok', text: 'Baru' }));
  tags.push(h('span', { class: 'pa-tag ' + (o.fee === 'berbayar' ? 'bad' : 'ok'), text: o.fee === 'berbayar' ? 'Berbayar' : 'Gratis' }));
  return h('article', { class: 'pa-opp' },
    h('div', { class: 'pa-opp-ico t-' + o.type }, o.posterUrl ? h('img', { src: o.posterUrl, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : icon(TYPE_ICON[o.type] || 'sparkle', 26)),
    h('div', null,
      h('div', { class: 'pa-tags' }, tags),
      h('h3', { text: o.title }),
      h('div', { class: 'org' }, icon('building', 15), h('span', { text: o.organizer || '-' })),
      h('div', { class: 'pa-opp-foot' },
        h('span', { class: 'pa-dl' }, icon('clock', 17), 'Deadline ', h('b', { text: o.deadline ? fmt.date(o.deadline) : '-' })),
        h('a', { class: 'pa-btn pa-btn-sm', href: '#/peluang/' + o.id, text: 'Lihat Detail' }))),
    bookmarkBtn(o));
}

/* ---------- Cari Info ---------- */
async function list(query) {
  const st = { k: query.k || '', q: query.q || '', sort: 'terbaru', saved: query.saved === '1' };
  const res = h('div', { class: 'pa-opps' });
  const count = h('span');
  let all = [];
  const savedBtn = barBtn('bookmark', 'Info tersimpan', { tone: st.saved ? 'on' : '', onclick: () => { if (!requireLogin()) return; st.saved = !st.saved; savedBtn.classList.toggle('on', st.saved); draw(); } });
  const draw = () => {
    const q = st.q.trim().toLowerCase();
    let items = all.filter(o => (!st.k || o.type === st.k) && (!st.saved || o.saved) && (!q || (o.title + ' ' + o.organizer + ' ' + o.typeLabel + ' ' + (o.description || '') + ' ' + (o.target || '')).toLowerCase().includes(q)));
    if (st.sort === 'gratis') items = items.filter(o => o.fee === 'gratis');
    if (st.sort === 'deadline') items = items.slice().sort((a, b) => (a.deadline || '9999') < (b.deadline || '9999') ? -1 : 1);
    count.textContent = items.length + ' info ditemukan';
    fill(res, items.length ? items.map(oppCard) : [emptyIll('calendar', st.saved ? 'Belum ada info tersimpan' : 'Info belum ditemukan', st.saved ? 'Ketuk ikon simpan pada info peluang untuk menyimpannya di sini.' : 'Coba kata kunci atau kategori lain, atau bagikan info yang kamu punya.', h('a', { class: 'pa-btn', href: '#/peluang/unggah', text: 'Upload Info' }))]);
    res.style.gridTemplateColumns = items.length ? '' : '1fr';
  };
  const search = searchBox('Cari lomba, beasiswa, magang…', { value: st.q, oninput: v => { st.q = v; draw(); } });
  const filterBtn = h('button', { class: 'pa-filter-btn', type: 'button', 'aria-label': 'Filter & urutkan', onclick: () => filterModal(st, () => { cats.set(st.k); sort.set(st.sort); draw(); }) }, icon('filter', 22));
  const cats = chips([['', 'Semua']].concat(OPP_TYPE_LIST.map(([v]) => [v, SHORT[v]])), st.k, v => { st.k = v; draw(); });
  const sort = chips([['terbaru', 'Terbaru'], ['deadline', 'Deadline'], ['gratis', 'Gratis']], st.sort, v => { st.sort = v; draw(); }, 'sort');
  const page = h('div', { class: 'pa-page' },
    appbar('Cari Info', { action: savedBtn }),
    h('div', { class: 'pa-search-row' }, search, filterBtn), cats,
    h('div', { class: 'pa-result-bar' }, count, sort),
    res,
    h('a', { class: 'pa-cta-banner', href: '#/peluang/unggah' }, h('span', { class: 'ico' }, icon('upload', 26)), h('div', { class: 'grow' }, h('b', { text: 'Punya info peluang?' }), h('span', { text: 'Bagikan ke Sahabat Primajana lewat Upload Info.' })), icon('right', 20)));
  const r = await api('listOpportunities', {});
  all = r.items;
  draw();
  return page;
}

function filterModal(st, apply) {
  const type = h('select', { class: 'input' }, [['', 'Semua jenis']].concat(OPP_TYPE_LIST).map(([v, l]) => h('option', { value: v, text: l, selected: v === st.k })));
  const sort = h('select', { class: 'input' }, [['terbaru', 'Terbaru'], ['deadline', 'Deadline terdekat'], ['gratis', 'Hanya yang gratis']].map(([v, l]) => h('option', { value: v, text: l, selected: v === st.sort })));
  const m = modal('Filter info', h('form', { class: 'pa-form stack', onsubmit: e => { e.preventDefault(); st.k = type.value; st.sort = sort.value; m.close(); apply(); } },
    field('Jenis info', type), field('Urutkan', sort), h('button', { class: 'pa-btn pa-btn-block', text: 'Terapkan' })));
}

/* ---------- Detail ---------- */
async function detail(id) {
  const { item: o } = await api('getOpportunity', { id });
  const saveBtn = bookmarkBtn(o);
  saveBtn.className = 'pa-iconbtn' + (o.saved ? ' on' : '');
  saveBtn.addEventListener('click', () => setTimeout(() => saveBtn.className = 'pa-iconbtn' + (o.saved ? ' on' : ''), 400));
  const shareBtn = barBtn('share', 'Bagikan', { tone: 'blue', onclick: () => shareLink(location.origin + '/#/peluang/' + o.id, o.title) });
  const det = Object.entries(o.detail || {});
  return h('div', { class: 'pa-page narrow' },
    appbar('Detail Info', { back: '#/peluang', action: [shareBtn, saveBtn] }),
    o.status && o.status !== 'approved' ? h('div', { class: 'callout ' + (o.status === 'rejected' ? 'callout-warn' : 'callout-info') }, h('strong', { text: o.statusLabel }),
      h('p', { text: o.status === 'rejected' ? 'Alasan: ' + (o.rejectReason || '-') : o.status === 'pending' ? 'Info kamu sedang ditinjau admin dan akan tayang setelah disetujui.' : 'Info ini masih draf.' }),
      o.status !== 'pending' ? h('a', { class: 'pa-btn pa-btn-sm', href: '#/peluang/unggah?id=' + o.id, text: 'Ubah & kirim' }) : null) : null,
    o.posterUrl ? h('div', { class: 'pa-detail-poster' }, h('img', { src: o.posterUrl, alt: 'Poster ' + o.title, referrerpolicy: 'no-referrer' })) : null,
    h('section', { class: 'pa-card stack' },
      h('div', { class: 'pa-tags' }, h('span', { class: 'pa-tag', text: o.typeLabel }), o.closingSoon ? h('span', { class: 'pa-tag warn', text: o.daysLeft === 0 ? 'Berakhir hari ini' : 'Sisa ' + o.daysLeft + ' hari' }) : null,
        h('span', { class: 'pa-tag ' + (o.fee === 'berbayar' ? 'bad' : 'ok'), text: o.fee === 'berbayar' ? 'Berbayar' : 'Gratis' })),
      h('h2', { style: { fontSize: '1.35rem', fontWeight: 800, lineHeight: 1.3 }, text: o.title }),
      h('div', { class: 'pa-muted', style: { display: 'flex', gap: '6px', alignItems: 'center' } }, icon('building', 16), o.organizer),
      infoGrid([['Deadline', o.deadline ? fmt.date(o.deadline) : '-'], ['Pelaksanaan', o.eventDate ? fmt.date(o.eventDate) : '-'], ['Tingkat', o.level], ['Sasaran', o.target], ['Mode', MODE[o.mode] || o.mode], ['Biaya', o.fee === 'berbayar' ? 'Berbayar' : 'Gratis']].concat(det)),
      o.description ? h('div', null, h('h3', { class: 'pa-card-title', text: 'Deskripsi & persyaratan' }), h('p', { class: 'pa-prose', text: o.description })) : null,
      o.contact ? h('p', { class: 'small' }, h('b', { text: 'Narahubung: ' }), o.contact) : null,
      h('p', { class: 'xsmall pa-muted', text: 'Dibagikan oleh ' + (o.author || 'Sahabat Primajana') + '. Pastikan kembali informasi di sumber resmi sebelum mendaftar.' }),
      o.link ? h('a', { class: 'pa-btn pa-btn-block', href: o.link, target: '_blank', rel: 'noopener nofollow' }, 'Daftar / Kunjungi Sumber Resmi', icon('external', 18)) : null));
}

/* ---------- Upload Info ---------- */
async function upload(query) {
  if (!requireLogin('#/peluang/unggah')) return h('div');
  let cur = { type: 'lomba', fee: 'gratis', mode: 'online', detail: {} };
  if (query.id) { try { cur = (await api('getOpportunity', { id: query.id })).item; } catch (e) { toast(e.message, 'error'); } }
  const st = { type: cur.type || 'lomba', fee: cur.fee || 'gratis', mode: cur.mode || 'online', poster: null, id: cur.id || '' };

  // Poster
  const fileIn = h('input', { type: 'file', accept: 'image/png,image/jpeg', hidden: true });
  const drop = h('div', { class: 'pa-drop' });
  const drawDrop = src => fill(drop, src ? h('img', { src, alt: 'Pratinjau poster' }) : icon('image', 34), h('b', { text: src ? 'Poster dipilih' : 'Unggah poster info' }), h('small', { text: 'JPG atau PNG · rasio 4:5 · maks. 5 MB' }),
    h('button', { type: 'button', class: 'pa-btn pa-btn-sm', text: src ? 'Ganti Gambar' : 'Pilih Gambar', onclick: () => fileIn.click() }));
  drawDrop(cur.posterUrl);
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files[0]; if (!f) return;
    try { st.poster = await readFile(f, 5); drawDrop(URL.createObjectURL(f)); } catch (e) { toast(e.message, 'error'); }
  });

  // Informasi utama
  const type = h('select', { class: 'input' }, OPP_TYPE_LIST.map(([v, l]) => h('option', { value: v, text: l, selected: v === st.type })));
  const title = h('input', { class: 'input', placeholder: 'cth. Lomba Esai Nasional 2027', value: cur.title && cur.title !== 'Draf tanpa judul' ? cur.title : '', maxlength: 160 });
  const org = h('input', { class: 'input', placeholder: 'cth. Universitas, lembaga, atau perusahaan', value: cur.organizer || '' });
  const level = h('select', { class: 'input' }, LEVELS.map(v => h('option', { value: v, text: v, selected: v === (cur.level || 'Nasional') })));
  const target = h('select', { class: 'input' }, TARGETS.map(v => h('option', { value: v, text: v, selected: v === (cur.target || 'Mahasiswa') })));
  const today = new Date().toISOString().slice(0, 10);
  const deadline = h('input', { class: 'input', type: 'date', min: today, value: cur.deadline || '' });
  const eventDate = h('input', { class: 'input', type: 'date', value: cur.eventDate || '' });
  const fee = h('div', { class: 'pa-seg', role: 'tablist' }, [['gratis', 'Gratis'], ['berbayar', 'Berbayar']].map(([v, l]) => h('button', { type: 'button', role: 'tab', dataset: { v }, text: l, 'aria-selected': String(st.fee === v), onclick: () => { st.fee = v; [...fee.children].forEach(b => b.setAttribute('aria-selected', String(b.dataset.v === v))); } })));
  const mode = h('div', { class: 'pa-opts', role: 'tablist' }, Object.entries(MODE).map(([v, l]) => h('button', { type: 'button', role: 'tab', dataset: { v }, text: l, 'aria-selected': String(st.mode === v), onclick: () => { st.mode = v; [...mode.children].forEach(b => b.setAttribute('aria-selected', String(b.dataset.v === v))); } })));

  // Detail sesuai jenis
  const detWrap = h('div', { class: 'pa-card pa-fs' });
  const desc = h('textarea', { class: 'input', rows: 4, placeholder: 'Jelaskan ketentuan, syarat peserta, dan benefit', text: cur.description || '' });
  let detInputs = {};
  const drawDetail = () => {
    const prev = Object.fromEntries(Object.entries(detInputs).map(([k, el]) => [k, el.value]));
    detInputs = {};
    const rows = DETAIL_FIELDS[st.type].map(([label, ph]) => { const el = h('input', { class: 'input', placeholder: ph, value: prev[label] || (cur.detail || {})[label] || '' }); detInputs[label] = el; return field(label, el); });
    fill(detWrap, h('h3', null, 'Detail ' + SHORT[st.type], h('span', { class: 'pa-tag', text: SHORT[st.type] })), ...rows, field('Deskripsi & persyaratan', desc));
  };
  type.addEventListener('change', () => { st.type = type.value; drawDetail(); });
  drawDetail();

  const link = h('input', { class: 'input', type: 'url', placeholder: 'https://', value: cur.link || '' });
  const contact = h('input', { class: 'input', placeholder: 'Nama / nomor WhatsApp / email', value: cur.contact || '' });
  const agree = h('input', { type: 'checkbox' });

  const collect = () => ({ id: st.id, type: st.type, title: title.value, organizer: org.value, level: level.value, target: target.value, deadline: deadline.value, eventDate: eventDate.value,
    fee: st.fee, mode: st.mode, detail: Object.fromEntries(Object.entries(detInputs).map(([k, el]) => [k, el.value])), description: desc.value, link: link.value, contact: contact.value, agree: agree.checked });
  const save = async submit => {
    const r = await api('saveOpportunity', { opp: collect(), submit, poster: st.poster }, { timeout: 90000 });
    st.id = r.item.id; st.poster = null;
    if (submit) { toast('Info terkirim. Admin akan meninjau sebelum tayang.', 'ok'); location.hash = '#/aktivitas?tab=info'; }
    else toast('Draf disimpan.', 'ok');
  };
  const draftBtn = h('button', { type: 'button', class: 'pa-btn pa-btn-ghost', text: 'Simpan Draf' });
  draftBtn.addEventListener('click', busyButton(draftBtn, () => save(false)));
  const sendBtn = h('button', { type: 'submit', class: 'pa-btn', text: 'Kirim Info' });
  const form = h('form', { class: 'pa-page narrow pa-form' },
    appbar('Upload Info', { back: '#/peluang', action: h('a', { href: '#/aktivitas?tab=info', text: 'Draf' }) }),
    h('section', { class: 'pa-card pa-fs' }, h('h3', { text: 'Poster / Gambar' }), drop, fileIn),
    h('section', { class: 'pa-card pa-fs' }, h('h3', { text: 'Informasi Utama' }), field('Jenis info', type), field('Judul info', title), field('Penyelenggara', org),
      h('div', { class: 'pa-two' }, field('Tingkat', level), field('Sasaran', target)), h('div', { class: 'pa-two' }, field('Deadline', deadline), field('Pelaksanaan', eventDate)),
      h('div', { class: 'field' }, h('label', { text: 'Biaya' }), fee), h('div', { class: 'field' }, h('label', { text: 'Pelaksanaan' }), mode)),
    detWrap,
    h('section', { class: 'pa-card pa-fs' }, h('h3', { text: 'Pendaftaran & Kontak' }), field('Link pendaftaran / sumber resmi', link), field('Narahubung (opsional)', contact),
      h('label', { class: 'pa-check' }, agree, h('span', { text: 'Saya menyatakan informasi ini benar dan berasal dari sumber resmi.' }))),
    h('div', { class: 'pa-actions' }, draftBtn, sendBtn));
  form.addEventListener('submit', e => { e.preventDefault(); busyButton(sendBtn, () => save(true))(); });
  return form;
}

export async function deleteDraft(id, after) {
  if (!await confirmBox('Hapus draf?', 'Draf info ini akan dihapus.')) return;
  try { await api('deleteOpportunity', { id }); toast('Draf dihapus.'); after && after(); } catch (e) { toast(e.message, 'error'); }
}
export { SHORT as OPP_SHORT };
export function isLogged() { return Boolean(session.get()); }
