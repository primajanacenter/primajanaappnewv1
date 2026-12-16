/** research.js: Informan & Responden (ikut penelitian) dan Pasang Kebutuhan Penelitian (bayar Mayar, ditinjau admin). */
import { api, session, fmt } from '/assets/pj/pj.js';
import { h, icon, toast, modal, field, busyButton, readFile, fill } from '../ui.js';
import { appbar, barBtn, searchBox, chips, requireLogin, emptyIll, featIcon } from '../portal-ui.js';

const KINDS = [['responden', 'Responden', 'Isi kuesioner', 'checkCircle'], ['informan', 'Informan', 'Wawancara', 'message'], ['fgd', 'Peserta FGD', 'Diskusi kelompok', 'users']];
const KIND_CTA = { responden: 'Isi Kuesioner', informan: 'Daftar Wawancara', fgd: 'Daftar FGD' };
const METHOD = { online: 'online', tatap_muka: 'Tatap muka', hybrid: 'Hybrid' };
const METHOD_TAG = { responden: { online: 'Kuesioner online', tatap_muka: 'Kuesioner tatap muka', hybrid: 'Kuesioner hybrid' }, informan: { online: 'Wawancara online', tatap_muka: 'Wawancara tatap muka', hybrid: 'Wawancara hybrid' }, fgd: { online: 'FGD online', tatap_muka: 'Tatap muka', hybrid: 'FGD hybrid' } };
const PROFILES = ['Mahasiswa', 'Siswa SMA/SMK', 'Guru/Dosen', 'Pekerja/Karyawan', 'Pelaku UMKM', 'Tenaga kesehatan', 'Orang tua', 'Umum'];

export async function render(name, params, query) {
  return name === 'riset-pasang' ? pasang(query) : list(query);
}

/* ---------- Informan & Responden ---------- */
async function list(query) {
  const st = { kind: query.k || '', q: '' };
  const res = h('div', { class: 'pa-opps' });
  let data = { items: [], prices: {} };
  const draw = () => {
    const q = st.q.toLowerCase();
    let items = data.items.filter(p => (!st.kind || p.kind === st.kind) && (!q || (p.title + ' ' + p.researcher + ' ' + p.profile + ' ' + p.criteria + ' ' + p.domicile).toLowerCase().includes(q)));
    const prof = data.profile;
    if (prof?.status) items = items.slice().sort((a, b) => (b.profile === prof.status) - (a.profile === prof.status));
    fill(res, items.length ? items.map(card) : [emptyIll('enumerator', 'Belum ada penelitian yang dibuka', 'Kebutuhan informan dan responden baru akan tampil di sini. Aktifkan notifikasi agar tidak ketinggalan.')]);
    res.style.gridTemplateColumns = items.length ? '' : '1fr';
  };
  const card = p => {
    const btn = h('button', { class: 'pa-btn pa-btn-block' + (p.hasJoined ? ' pa-btn-ghost' : ''), type: 'button', text: p.hasJoined ? 'Sudah ikut · Buka lagi' : KIND_CTA[p.kind] });
    btn.addEventListener('click', busyButton(btn, async () => {
      if (!requireLogin()) return;
      const r = await api('joinResearch', { id: p.id });
      p.hasJoined = true; btn.textContent = 'Sudah ikut · Buka lagi'; btn.classList.add('pa-btn-ghost');
      if (r.link) window.open(r.link, '_blank', 'noopener');
      else toast('Terima kasih! Peneliti akan menghubungimu.', 'ok');
    }));
    return h('article', { class: 'pa-card pr-card' },
      h('div', { class: 'pa-tags', style: { paddingRight: 0 } }, h('span', { class: 'pa-tag ' + (p.kind === 'informan' ? 'warn' : p.kind === 'fgd' ? 'violet' : ''), text: p.kindLabel === 'Peserta FGD' ? 'FGD' : p.kindLabel }),
        h('span', { class: 'pa-tag', style: { background: 'var(--pbg)', color: 'var(--pmuted)' }, text: (METHOD_TAG[p.kind] || {})[p.method] || p.method }), p.incentive ? h('span', { class: 'pa-tag ok', text: 'Ada insentif' }) : null),
      h('h3', { text: p.title }), h('small', { class: 'pa-muted', text: p.researcher || 'Peneliti mitra Primajana' }),
      h('div', { class: 'pr-meta' },
        h('div', null, h('small', { text: 'Kriteria' }), h('b', { text: [p.profile, p.ageRange].filter(Boolean).join(', ') || 'Umum' })),
        h('div', null, h('small', { text: 'Durasi' }), h('b', { text: p.duration ? '± ' + p.duration : '-' })),
        h('div', null, h('small', { text: 'Dibutuhkan' }), h('b', { text: p.needed + ' ' + (p.kind === 'responden' ? 'responden' : p.kind === 'fgd' ? 'peserta' : 'informan') })),
        h('div', null, h('small', { text: 'Berakhir' }), h('b', { text: p.endsAt ? fmt.date(p.endsAt) : '-' }))),
      p.criteria || p.domicile || p.incentive ? h('small', { class: 'pa-muted', text: [p.domicile && 'Domisili: ' + p.domicile, p.criteria, p.incentive && 'Insentif: ' + p.incentive].filter(Boolean).join(' · ') }) : null,
      btn);
  };
  const profileCard = h('div', { class: 'pa-card pr-profile' });
  const drawProfile = () => fill(profileCard, h('span', { class: 'ico' }, icon('user', 22)),
    h('div', { class: 'grow' }, h('b', { text: data.profile?.status ? 'Profil responden: ' + data.profile.status : 'Lengkapi profil responden' }), h('small', { text: 'Agar kami tampilkan penelitian yang paling cocok.' })),
    h('button', { type: 'button', text: data.profile?.status ? 'Ubah' : 'Lengkapi', onclick: () => editProfile(data, () => { drawProfile(); draw(); }) }));
  const page = h('div', { class: 'pa-page' },
    h('div', { class: 'pa-hero pa-hero-navy', 'data-bar': '1', style: { flexDirection: 'column', alignItems: 'stretch' } },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px', position: 'relative', zIndex: 1 } },
        h('a', { class: 'pa-back', href: '#/', 'aria-label': 'Kembali', style: { background: 'rgba(255,255,255,.14)', color: '#fff' } }, icon('left', 20)),
        h('b', { style: { flex: 1, fontSize: '1.1rem' }, text: 'Informan & Responden' }),
        h('a', { class: 'pa-iconbtn', href: '#/aktivitas?tab=riset', 'aria-label': 'Riwayat penelitian saya', style: { background: 'rgba(255,255,255,.14)', color: '#fff' } }, icon('history', 20))),
      h('div', { class: 'pa-hero-body' }, h('h2', { text: 'Bantu penelitian, ikut jadi informan & responden' }), h('p', { text: 'Pilih penelitian yang sesuai profilmu, lalu isi kuesioner atau ikut wawancara.' })),
      searchBox('Cari topik penelitian…', { oninput: v => { st.q = v; draw(); } })),
    chips([['', 'Semua'], ['responden', 'Responden'], ['informan', 'Informan'], ['fgd', 'FGD']], st.kind, v => { st.kind = v; draw(); }),
    session.get() ? profileCard : null,
    res,
    h('div', { class: 'pa-card' }, h('b', { text: 'Privasi kamu terjaga' }), h('p', { class: 'pa-muted small', style: { marginTop: '4px' }, text: 'Setiap peneliti wajib menjaga kerahasiaan data dan hanya memakainya untuk penelitian. Kamu bebas berhenti kapan saja.' })),
    h('a', { class: 'pa-cta-banner', href: '#/riset/pasang' }, h('div', { class: 'grow' }, h('b', { text: 'Butuh informan untuk penelitianmu?' }), h('span', { id: 'riset-price', text: 'Pasang kebutuhan mulai Rp10.000 / upload.' })), icon('right', 20)));
  data = await api('listResearch', {});
  const min = Math.min(...Object.values(data.prices || { a: 10000 }));
  page.querySelector('#riset-price').textContent = 'Pasang kebutuhan mulai ' + fmt.rp(min) + ' / upload.';
  if (session.get()) drawProfile();
  draw();
  return page;
}

function editProfile(data, done) {
  const p = data.profile || {};
  const status = h('select', { class: 'input' }, PROFILES.map(v => h('option', { value: v, text: v, selected: v === p.status })));
  const age = h('input', { class: 'input', type: 'number', min: 10, max: 99, value: p.age || '', placeholder: 'cth. 21' });
  const dom = h('input', { class: 'input', value: p.domicile || '', placeholder: 'cth. Denpasar, Bali' });
  const btn = h('button', { class: 'pa-btn pa-btn-block', text: 'Simpan profil' });
  const f = h('form', { class: 'pa-form stack' }, field('Status / profil', status), h('div', { class: 'pa-two' }, field('Usia', age), field('Domisili', dom)), btn);
  const m = modal('Profil responden', f);
  f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, async () => { const r = await api('saveResearchProfile', { status: status.value, age: age.value, domicile: dom.value }); data.profile = r.profile; m.close(); toast('Profil disimpan.', 'ok'); done(); })(); });
}

/* ---------- Pasang Kebutuhan Penelitian ---------- */
async function pasang(query) {
  if (!requireLogin('#/riset/pasang')) return h('div');
  const [info, act] = await Promise.all([api('listResearch', {}), query.id ? api('myActivity', {}) : null]);
  const cur = act ? act.research.find(p => p.id === query.id) || {} : {};
  const prices = info.prices || {};
  const st = { kind: cur.kind || 'responden', method: cur.method || 'online', consent: null };
  const u = session.user() || {};

  const kinds = h('div', { class: 'pa-kinds', role: 'tablist' }, KINDS.map(([v, l, sub, ico]) => h('button', { type: 'button', role: 'tab', dataset: { v }, 'aria-selected': String(st.kind === v), onclick: () => setKind(v) }, icon(ico, 22), h('b', { text: l }), h('small', { text: sub }))));
  const title = h('input', { class: 'input', placeholder: 'cth. Pengaruh Media Sosial terhadap Minat Baca', value: cur.title || '' });
  const researcher = h('input', { class: 'input', placeholder: 'cth. Nama Anda — Universitas', value: cur.researcher || (u.name ? u.name + ' — ' : '') });
  const purpose = h('textarea', { class: 'input', rows: 3, placeholder: 'Jelaskan singkat tujuan penelitian dan penggunaan data', text: cur.purpose || '' });
  const needed = h('input', { class: 'input', type: 'number', min: 1, placeholder: 'cth. 100', value: cur.needed || '' });
  const age = h('input', { class: 'input', placeholder: 'cth. 18–25 tahun', value: cur.ageRange || '' });
  const profile = h('select', { class: 'input' }, PROFILES.map(v => h('option', { value: v, text: v, selected: v === (cur.profile || 'Mahasiswa') })));
  const dom = h('input', { class: 'input', placeholder: 'cth. Bali, atau seluruh Indonesia', value: cur.domicile || '' });
  const crit = h('input', { class: 'input', placeholder: 'cth. Pernah mengikuti lomba ilmiah', value: cur.criteria || '' });
  const method = h('div', { class: 'pa-opts', role: 'tablist' }, [['online', 'Online'], ['tatap_muka', 'Tatap Muka'], ['hybrid', 'Hybrid']].map(([v, l]) => h('button', { type: 'button', role: 'tab', dataset: { v }, text: l, 'aria-selected': String(st.method === v), onclick: () => { st.method = v; [...method.children].forEach(b => b.setAttribute('aria-selected', String(b.dataset.v === v))); } })));
  const linkLabel = h('label');
  const link = h('input', { class: 'input', type: 'url', placeholder: 'https://', value: cur.link || '' });
  const today = new Date().toISOString().slice(0, 10);
  const start = h('input', { class: 'input', type: 'date', min: today, value: cur.startsAt || '' });
  const end = h('input', { class: 'input', type: 'date', min: today, value: cur.endsAt || '' });
  const dur = h('input', { class: 'input', placeholder: 'cth. 10 menit', value: cur.duration || '' });
  const inc = h('input', { class: 'input', placeholder: 'cth. Saldo e-wallet', value: cur.incentive || '' });
  const consentIn = h('input', { type: 'file', accept: 'application/pdf', hidden: true, id: 'consent-file' });
  const consentName = h('small', { text: 'Opsional · PDF maks. 5 MB' });
  consentIn.addEventListener('change', async () => { const f = consentIn.files[0]; if (!f) return; try { st.consent = await readFile(f, 5); consentName.textContent = f.name; } catch (e) { toast(e.message, 'error'); } });
  const agree = h('input', { type: 'checkbox' });
  const sumLabel = h('span'); const sumVal = h('b'); const total = h('b');
  function setKind(v) {
    st.kind = v;
    [...kinds.children].forEach(b => b.setAttribute('aria-selected', String(b.dataset.v === v)));
    linkLabel.textContent = v === 'responden' ? 'Link kuesioner' : 'Link pendaftaran (opsional)';
    const pr = prices[v] || 10000;
    sumLabel.textContent = 'Pasang kebutuhan ' + KINDS.find(k => k[0] === v)[1];
    sumVal.textContent = fmt.rp(pr); total.textContent = fmt.rp(pr);
  }
  setKind(st.kind);
  const minPrice = Math.min(...Object.values(prices).concat([10000]));
  const payBtn = h('button', { class: 'pa-btn pa-btn-block', type: 'submit' }, h('span', { style: { color: 'var(--po)', display: 'inline-flex' } }, icon('plus', 20)), 'Bayar & Pasang');
  const form = h('form', { class: 'pa-page narrow pa-form' },
    appbar('Pasang Kebutuhan Penelitian', { back: '#/riset' }),
    cur.status === 'rejected' ? h('div', { class: 'callout callout-warn' }, h('strong', { text: 'Perlu diperbaiki' }), h('p', { text: cur.rejectReason || '' })) : null,
    h('div', { class: 'pa-hero pa-hero-navy' }, h('span', { class: 'pa-hero-ico', style: { background: '#fff' }, html: featIcon('riset', 40) }),
      h('div', { class: 'pa-hero-body' }, h('h2', { style: { fontSize: '1.1rem' }, text: 'Temukan informan dan responden lewat jaringan Primajana' }), h('p', null, 'Mulai ', h('b', { text: fmt.rp(minPrice) }), ' / upload'))),
    h('section', { class: 'pa-card pa-fs' }, h('h3', { text: 'Yang Kamu Butuhkan' }), kinds),
    h('section', { class: 'pa-card pa-fs' }, h('h3', { text: 'Tentang Penelitian' }), field('Judul penelitian', title), field('Nama peneliti & institusi', researcher), field('Tujuan penelitian', purpose)),
    h('section', { class: 'pa-card pa-fs' }, h('h3', { text: 'Kriteria Responden' }), h('div', { class: 'pa-two' }, field('Jumlah dibutuhkan', needed), field('Rentang usia', age)),
      field('Status / profil', profile), field('Domisili', dom), field('Kriteria tambahan (opsional)', crit)),
    h('section', { class: 'pa-card pa-fs' }, h('h3', { text: 'Pelaksanaan' }), h('div', { class: 'field' }, h('label', { text: 'Metode' }), method),
      h('div', { class: 'field' }, linkLabel, link), h('div', { class: 'pa-two' }, field('Mulai', start), field('Selesai', end)), h('div', { class: 'pa-two' }, field('Estimasi durasi', dur), field('Insentif (opsional)', inc)),
      h('div', { class: 'pa-attach' }, icon('clip', 22), h('div', { class: 'grow' }, h('b', { text: 'Surat izin / informed consent' }), consentName), h('label', { for: 'consent-file', text: 'Unggah' }), consentIn)),
    h('section', { class: 'pa-card pa-fs' }, h('h3', { text: 'Ringkasan Biaya' }), h('div', { class: 'pa-sum' }, sumLabel, sumVal), h('div', { class: 'pa-total' }, h('span', { text: 'Total' }), total),
      h('label', { class: 'pa-check' }, agree, h('span', { text: 'Saya menjamin kerahasiaan data informan/responden dan hanya menggunakannya untuk penelitian ini.' })), payBtn,
      h('p', { class: 'xsmall pa-muted', text: 'Setelah pembayaran berhasil, admin meninjau kebutuhanmu sebelum tayang (biasanya kurang dari 1×24 jam).' })));
  form.addEventListener('submit', e => { e.preventDefault(); busyButton(payBtn, async () => {
    const r = await api('saveResearch', { post: { id: cur.id || '', kind: st.kind, title: title.value, researcher: researcher.value, purpose: purpose.value, needed: needed.value, ageRange: age.value, profile: profile.value,
      domicile: dom.value, criteria: crit.value, method: st.method, link: link.value, startsAt: start.value, endsAt: end.value, duration: dur.value, incentive: inc.value, agree: agree.checked }, consent: st.consent }, { timeout: 90000 });
    cur.id = r.post.id;
    if (r.next === 'pay' && r.payment?.paymentUrl) { toast('Mengarahkan ke pembayaran…'); location.href = r.payment.paymentUrl; return; }
    toast('Terkirim. Admin akan meninjau sebelum tayang.', 'ok'); location.hash = '#/aktivitas?tab=riset';
  })(); });
  return form;
}
