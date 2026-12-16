/** admin/portal.js: kelola tampilan baru: item fitur (tambah/ubah/hapus, harga, gambar), permintaan WA & formulir,
 *  persetujuan info peluang, persetujuan kebutuhan penelitian, dan pencairan Hadiah Primajana. */
import { api, fmt } from '/assets/pj/pj.js';
import { h, icon, pending, fill, toast, modal, busyButton, field, chip, confirmBox, readFile, promptBox } from '../ui.js';
import { can } from '../state.js';
import { illus, ILLUS_KEYS } from '../illus.js';
import { itemArt } from '../portal-ui.js';

const TABS = [['items', 'Item fitur'], ['permintaan', 'Permintaan'], ['peluang', 'Info peluang'], ['riset', 'Penelitian'], ['hadiah', 'Hadiah & pencairan']];
const TONES = ['blue', 'peach', 'violet', 'teal', 'pink', 'green', 'yellow', 'navy'];
const KIND = { baru: 'warn', dihubungi: 'primary', diproses: 'accent', selesai: 'ok', dibatalkan: '', pending: 'warn', approved: 'ok', rejected: '', archived: '', menunggu_pembayaran: 'warn', closed: '', requested: 'warn', paid: 'ok' };
const ACTION_LABEL = { wa: 'WhatsApp admin (pesan otomatis)', form: 'Formulir pengajuan → WhatsApp', link: 'Buka link' };

export async function render(cur, sub) {
  let tab = TABS.some(t => t[0] === sub) ? sub : 'items';
  const st = { feature: '', status: '' };
  const wrap = h('div');
  const body = h('div');
  const nav = h('div', { class: 'filters' });
  const draw = async () => {
    pending(body, 'table');
    const d = await api('adminPortal', { section: tab, feature: st.feature, status: st.status });
    fill(nav, TABS.map(([k, l]) => h('button', { 'aria-pressed': String(tab === k), onclick: () => { tab = k; st.status = ''; history.replaceState(null, '', '#/admin/portal/' + k); draw(); } }, l, d.counts[k] ? h('b', { style: { marginLeft: '6px', color: 'var(--accent)' }, text: '(' + d.counts[k] + ')' }) : null)));
    fill(body, ({ items, permintaan, peluang, riset, hadiah })[tab](d, st, draw));
  };
  fill(wrap, h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: 'Tampilan baru' }), h('h1', { text: 'Fitur & layanan' }),
    h('p', { text: 'Isi halaman Konsultan, Pendampingan, Review, Event, Produk, Pelatihan, Kolaborasi, Disewa, Kids, Program Sekolah, Pengembangan, dan Komunitas. Semua perubahan langsung tampil di aplikasi.' }))),
    nav, body);
  await draw();
  return wrap;
}

/* ---------------- Item fitur ---------------- */
function items(d, st, reload) {
  const sel = h('select', { class: 'input', style: { maxWidth: '280px' }, onchange: e => { st.feature = e.target.value; reload(); } },
    h('option', { value: '', text: 'Semua fitur' }), Object.entries(d.features).filter(([k]) => !['mentor', 'relawan', 'umum'].includes(k)).map(([k, l]) => h('option', { value: k, text: l, selected: k === st.feature })));
  const groups = {};
  d.items.forEach(i => { (groups[i.feature] = groups[i.feature] || []).push(i); });
  return h('div', { class: 'stack' },
    h('div', { class: 'toolbar row' }, sel, h('button', { class: 'btn btn-primary', onclick: () => editItem({ feature: st.feature || 'konsultan', action: 'wa', status: 'active', tags: [], bullets: [], mode: [] }, d, reload) }, icon('plus', 16), 'Tambah item')),
    Object.keys(groups).length ? Object.entries(groups).map(([f, list]) => h('section', { class: 'panel stack' },
      h('h3', null, d.features[f] || f, ' ', h('span', { class: 'small muted', text: list.length + ' item' + (d.timed[f] ? ' · ' + (d.reminders[f] || 0) + ' orang minta diingatkan' : '') })),
      list.map(it => h('div', { class: 'ap-item' }, itemArt(it),
        h('div', null, h('b', { text: it.name }), h('div', { class: 'small muted', text: [it.price ? fmt.rp(it.price) + (it.priceUnit ? '/' + it.priceUnit : '') : 'tanpa harga', ACTION_LABEL[it.action] || it.action, it.phase ? { berlangsung: 'berlangsung', akan_datang: 'akan datang', riwayat: 'riwayat' }[it.phase] : '', it.featured ? 'unggulan' : ''].filter(Boolean).join(' · ') }),
          it.status !== 'active' ? chip('Disembunyikan') : null),
        h('div', { class: 'row' }, h('button', { class: 'btn btn-secondary btn-sm', onclick: () => editItem(it, d, reload) }, icon('edit', 14), 'Ubah'),
          h('button', { class: 'btn btn-ghost btn-sm', 'aria-label': 'Hapus ' + it.name, onclick: async () => { if (!await confirmBox('Hapus item?', '"' + it.name + '" akan hilang dari aplikasi. Tindakan ini tidak bisa dibatalkan (bisa juga cukup disembunyikan).', 'Hapus')) return; try { await api('adminPortalDeleteItem', { id: it.id }); toast('Item dihapus.'); reload(); } catch (e) { toast(e.message, 'error'); } } }, icon('trash', 14))))))) : h('p', { class: 'muted', text: 'Belum ada item.' }));
}

function editItem(it, d, reload) {
  const v = (x, def = '') => (x === undefined || x === null ? def : x);
  const feature = h('select', { class: 'input' }, Object.entries(d.features).filter(([k]) => !['mentor', 'relawan', 'umum'].includes(k)).map(([k, l]) => h('option', { value: k, text: l, selected: k === it.feature })));
  const name = h('input', { class: 'input', required: true, value: v(it.name) });
  const subtitle = h('input', { class: 'input', value: v(it.subtitle), placeholder: 'Teks kecil di bawah nama (opsional)' });
  const category = h('input', { class: 'input', value: v(it.category), placeholder: 'Produk: Persiapan Tes · Komunitas: Pendidikan/Lingkungan/Kesehatan/Sosial' });
  const desc = h('textarea', { class: 'input', rows: 3, text: v(it.description) });
  const price = h('input', { class: 'input', type: 'number', min: 0, value: v(it.price, '') });
  const unit = h('input', { class: 'input', value: v(it.priceUnit), placeholder: 'cth. jam, menit, 3 kali' });
  const plabel = h('input', { class: 'input', value: v(it.priceLabel), placeholder: 'Harga / Mulai dari / Biaya program' });
  const badge = h('input', { class: 'input', value: v(it.badge), placeholder: 'cth. Private, Narasumber, Offline' });
  const tags = h('input', { class: 'input', value: (it.tags || []).join(', '), placeholder: 'Dipisah koma' });
  const bullets = h('textarea', { class: 'input', rows: 3, text: (it.bullets || []).join('\n'), placeholder: 'Satu poin per baris' });
  const action = h('select', { class: 'input' }, Object.entries(ACTION_LABEL).map(([k, l]) => h('option', { value: k, text: l, selected: k === it.action })));
  const link = h('input', { class: 'input', value: v(it.link), placeholder: 'https://… atau #/kelas/lpdp-tbs atau /stats/' });
  const cta = h('input', { class: 'input', value: v(it.cta), placeholder: 'Teks tombol (cth. Pesan, Order, Daftar)' });
  const waText = h('textarea', { class: 'input', rows: 2, text: v(it.waText), placeholder: 'Kosongkan untuk pesan otomatis' });
  const loc = h('input', { class: 'input', value: v(it.location), placeholder: 'Lokasi / durasi' });
  const modeOn = h('input', { type: 'checkbox', checked: (it.mode || []).includes('online') || null });
  const modeOff = h('input', { type: 'checkbox', checked: (it.mode || []).includes('offline') || null });
  const toLocal = iso => iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
  const starts = h('input', { class: 'input', type: 'datetime-local', value: toLocal(it.startsAt) });
  const ends = h('input', { class: 'input', type: 'datetime-local', value: toLocal(it.endsAt) });
  const featured = h('input', { type: 'checkbox', checked: it.featured || null });
  const active = h('input', { type: 'checkbox', checked: it.status !== 'inactive' || null });
  const order = h('input', { class: 'input', type: 'number', value: v(it.order, 999) });
  const notify = h('input', { type: 'checkbox' });
  let image = null, illusKey = it.illus || 'bulb', tone = it.tone || 'blue', clearImg = false;
  const preview = h('div', { style: { width: '160px' } });
  const drawPrev = (src) => fill(preview, src ? h('div', { class: 'pa-art tone-' + tone }, h('img', { src, alt: '' })) : itemArt({ illus: illusKey, tone, imageUrl: clearImg ? '' : it.imageUrl }));
  drawPrev();
  const fileIn = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp' });
  fileIn.addEventListener('change', async () => { const f = fileIn.files[0]; if (!f) return; try { image = await readFile(f, 5); clearImg = false; drawPrev(URL.createObjectURL(f)); } catch (e) { toast(e.message, 'error'); } });
  const toneSel = h('select', { class: 'input', onchange: e => { tone = e.target.value; drawPrev(); } }, TONES.map(t => h('option', { value: t, text: t, selected: t === tone })));
  const pick = h('div', { class: 'ap-thumb-pick' }, ILLUS_KEYS.map(k => h('button', { type: 'button', 'aria-pressed': String(k === illusKey), title: k, onclick: e => { illusKey = k; [...pick.children].forEach(b => b.setAttribute('aria-pressed', String(b.title === k))); drawPrev(); } },
    h('div', { class: 'pa-art tone-' + 'blue', html: illus(k) }), h('small', { text: k }))));
  const btn = h('button', { class: 'btn btn-primary', text: 'Simpan' });
  const f = h('form', { class: 'stack' },
    h('div', { class: 'form-grid' }, field('Fitur', feature), field('Nama', name), field('Subjudul', subtitle), field('Kategori', category)),
    field('Deskripsi', desc),
    h('div', { class: 'form-grid' }, field('Harga (Rp, 0 = tanpa harga)', price), field('Satuan harga', unit), field('Label harga', plabel), field('Lencana', badge)),
    h('div', { class: 'form-grid' }, field('Aksi tombol', action), field('Link (bila aksi = link)', link), field('Teks tombol', cta), field('Urutan tampil', order)),
    field('Pesan WhatsApp khusus (opsional)', waText),
    h('div', { class: 'form-grid' }, field('Tag / bidang', tags), field('Poin-poin', bullets), field('Lokasi / durasi', loc)),
    h('div', { class: 'form-grid' }, field('Mulai (Event/Pelatihan/Komunitas)', starts), field('Selesai', ends)),
    h('div', { class: 'row', style: { gap: '18px', flexWrap: 'wrap' } }, h('label', { class: 'row' }, modeOn, 'Online'), h('label', { class: 'row' }, modeOff, 'Offline'), h('label', { class: 'row' }, featured, 'Unggulan (Produk)'), h('label', { class: 'row' }, active, 'Tampilkan di aplikasi'),
      d.timed[it.feature] && it.id ? h('label', { class: 'row' }, notify, 'Kirim ulang notifikasi pengingat') : null),
    h('div', { class: 'panel stack' }, h('b', { text: 'Gambar' }), h('div', { class: 'row', style: { alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap' } }, preview,
      h('div', { class: 'stack', style: { flex: 1, minWidth: '220px' } }, field('Unggah foto/gambar sendiri (JPG/PNG, maks. 5 MB)', fileIn), field('Warna latar', toneSel),
        it.imageUrl ? h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: 'Hapus foto, pakai ilustrasi', onclick: () => { clearImg = true; image = null; drawPrev(); } }) : null)),
      h('small', { class: 'muted', text: 'Atau pilih ilustrasi bawaan:' }), pick),
    h('div', null, btn));
  const m = modal(it.id ? 'Ubah item' : 'Tambah item', f, { wide: true });
  f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, async () => {
    const r = await api('adminPortalSaveItem', { notify: notify.checked, image, item: { id: it.id, feature: feature.value, name: name.value, subtitle: subtitle.value, category: category.value, description: desc.value, price: price.value, priceUnit: unit.value,
      priceLabel: plabel.value, badge: badge.value, tags: tags.value, bullets: bullets.value, action: action.value, link: link.value, cta: cta.value, waText: waText.value, location: loc.value,
      mode: [modeOn.checked && 'online', modeOff.checked && 'offline'].filter(Boolean), startsAt: starts.value ? new Date(starts.value).toISOString() : '', endsAt: ends.value ? new Date(ends.value).toISOString() : '',
      featured: featured.checked, status: active.checked ? 'active' : 'inactive', order: order.value, illus: illusKey, tone, imageUrl: clearImg ? '' : (it.imageUrl || '') } }, { timeout: 90000 });
    toast('Tersimpan.' + (r.notified ? ' Notifikasi dikirim ke ' + r.notified + ' orang.' : ''), 'ok'); m.close(); reload();
  })(); });
}

/* ---------------- Permintaan ---------------- */
function statusFilter(statuses, st, reload) {
  return h('div', { class: 'filters' }, h('button', { 'aria-pressed': String(!st.status), text: 'Semua', onclick: () => { st.status = ''; reload(); } }),
    Object.entries(statuses).map(([k, l]) => h('button', { 'aria-pressed': String(st.status === k), text: l, onclick: () => { st.status = k; reload(); } })));
}
function permintaan(d, st, reload) {
  return h('div', null, statusFilter(d.statuses, st, reload),
    d.requests.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
      h('thead', null, h('tr', null, ['Permintaan', 'Pengguna', 'Detail', 'Status', 'Dibayar'].map(x => h('th', { text: x })))),
      h('tbody', null, d.requests.map(r => h('tr', { class: 'click', onclick: () => editRequest(r, d, reload) },
        h('td', null, h('div', { class: 'code', text: r.id }), h('b', { text: r.itemName }), h('div', { class: 'xsmall muted', text: r.featureLabel + ' · ' + fmt.dateTime(r.createdAt) })),
        h('td', null, h('div', { text: r.name || '-' }), h('div', { class: 'xsmall muted', text: r.email }), r.whatsapp ? h('a', { href: 'https://wa.me/' + r.whatsapp, target: '_blank', rel: 'noopener', onclick: e => e.stopPropagation(), text: '+' + r.whatsapp }) : null),
        h('td', { class: 'small', text: Object.entries(r.details).map(([k, v]) => k + ': ' + v).join(' · ') || '-' }),
        h('td', null, chip(r.statusLabel, KIND[r.status])), h('td', { text: r.amountPaid ? fmt.rp(r.amountPaid) : '-' })))))) : h('p', { class: 'muted', text: 'Belum ada permintaan.' }));
}
function editRequest(r, d, reload) {
  const status = h('select', { class: 'input' }, Object.entries(d.statuses).map(([k, l]) => h('option', { value: k, text: l, selected: k === r.status })));
  const amount = h('input', { class: 'input', type: 'number', min: 0, value: r.amountPaid || r.price || '', placeholder: 'Nominal yang dibayar klien' });
  const ledger = h('input', { type: 'checkbox', checked: !r.ledgerId || null, disabled: r.ledgerId ? true : null });
  const note = h('textarea', { class: 'input', rows: 3, text: r.adminNote || '', placeholder: 'Catatan internal' });
  const btn = h('button', { class: 'btn btn-primary', text: 'Simpan & beri tahu pengguna' });
  const f = h('form', { class: 'stack' },
    h('div', { class: 'form-grid' }, h('div', null, h('div', { class: 'small muted', text: 'Pengguna' }), h('b', { text: (r.name || '') + ' · ' + r.email })), h('div', null, h('div', { class: 'small muted', text: 'Harga di aplikasi' }), h('b', { text: r.price ? fmt.rp(r.price) : '-' }))),
    h('div', { class: 'panel' }, Object.entries(r.details).length ? Object.entries(r.details).map(([k, v]) => h('div', null, h('span', { class: 'muted', text: k + ': ' }), v)) : h('span', { class: 'muted', text: 'Klik pesan cepat (tanpa formulir).' })),
    r.whatsapp ? h('a', { class: 'btn btn-ghost btn-sm', href: 'https://wa.me/' + r.whatsapp + '?text=' + encodeURIComponent('Halo ' + (r.name || '') + ', terkait permintaan ' + r.id + ' (' + r.itemName + ') di Primajana.'), target: '_blank', rel: 'noopener', text: 'Chat WhatsApp pengguna' }) : null,
    h('div', { class: 'form-grid' }, field('Status', status), field('Nominal dibayar (Rp)', amount, 'Isi saat selesai: hadiah referral 2% untuk pengajak dihitung otomatis')),
    h('label', { class: 'row' }, ledger, r.ledgerId ? 'Sudah tercatat di buku besar' : 'Catat sebagai pemasukan di buku besar saat selesai'),
    field('Catatan internal', note), h('div', null, btn));
  const m = modal(r.id + ' · ' + r.itemName, f, { wide: true });
  f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, async () => {
    const res = await api('adminPortalUpdateRequest', { id: r.id, status: status.value, note: note.value, amountPaid: amount.value, recordLedger: ledger.checked });
    toast('Tersimpan.' + (res.extra?.commission ? ' Hadiah referral ' + fmt.rp(res.extra.commission) + ' tercatat.' : ''), 'ok'); m.close(); reload();
  })(); });
}

/* ---------------- Info peluang ---------------- */
function peluang(d, st, reload) {
  const review = (o, action) => async () => {
    let reason = '';
    if (action === 'reject') { reason = await promptBox('Tolak info', 'Alasan (dikirim ke pengirim)', { placeholder: 'cth. Link sumber resmi tidak bisa dibuka' }); if (!reason) return; }
    try { await api('adminReviewOpportunity', { id: o.id, action, reason }); toast('Tersimpan.', 'ok'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  return h('div', null, statusFilter(d.statuses, st, reload),
    d.items.length ? h('div', { class: 'stack' }, d.items.map(o => h('div', { class: 'panel', style: { display: 'grid', gridTemplateColumns: o.posterUrl ? '90px 1fr' : '1fr', gap: '14px' } },
      o.posterUrl ? h('a', { href: o.posterUrl, target: '_blank', rel: 'noopener' }, h('img', { src: o.posterUrl, alt: '', style: { width: '90px', borderRadius: '8px' }, referrerpolicy: 'no-referrer' })) : null,
      h('div', { class: 'stack', style: { gap: '6px' } }, h('div', { class: 'row' }, chip(o.statusLabel, KIND[o.status]), chip(o.typeLabel), h('span', { class: 'xsmall muted', text: (o.author || '') + ' · ' + o.email + ' · ' + fmt.dateTime(o.createdAt) })),
        h('b', { text: o.title }), h('div', { class: 'small', text: o.organizer + ' · deadline ' + fmt.date(o.deadline) + ' · ' + (o.fee === 'berbayar' ? 'berbayar' : 'gratis') + ' · ' + [o.level, o.target, o.mode].filter(Boolean).join(' · ') }),
        Object.entries(o.detail).length ? h('div', { class: 'small muted', text: Object.entries(o.detail).map(([k, v]) => k + ': ' + v).join(' · ') }) : null,
        h('p', { class: 'small', style: { whiteSpace: 'pre-wrap' }, text: o.description }),
        o.link ? h('a', { class: 'small', href: o.link, target: '_blank', rel: 'noopener nofollow', text: 'Cek sumber: ' + o.link }) : null,
        o.rejectReason ? h('div', { class: 'small muted', text: 'Alasan ditolak: ' + o.rejectReason }) : null,
        h('div', { class: 'row' }, o.status !== 'approved' ? h('button', { class: 'btn btn-primary btn-sm', text: 'Setujui & tayangkan', onclick: review(o, 'approve') }) : null,
          o.status === 'pending' ? h('button', { class: 'btn btn-secondary btn-sm', text: 'Tolak', onclick: review(o, 'reject') }) : null,
          o.status === 'approved' ? h('button', { class: 'btn btn-ghost btn-sm', text: 'Turunkan (arsipkan)', onclick: review(o, 'archive') }) : null))))) : h('p', { class: 'muted', text: 'Tidak ada info.' }));
}

/* ---------------- Penelitian ---------------- */
function riset(d, st, reload) {
  const act = (p, action) => async () => {
    let reason = '';
    if (action === 'reject') { reason = await promptBox('Tolak kebutuhan penelitian', 'Alasan (dikirim ke peneliti)'); if (!reason) return; }
    if (action === 'markpaid' && !await confirmBox('Tandai lunas?', 'Gunakan hanya bila peneliti sudah membayar di luar aplikasi (transfer manual).')) return;
    try { await api('adminReviewResearch', { id: p.id, action, reason }); toast('Tersimpan.', 'ok'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  return h('div', null, statusFilter(d.statuses, st, reload),
    d.items.length ? h('div', { class: 'stack' }, d.items.map(p => h('div', { class: 'panel stack', style: { gap: '6px' } },
      h('div', { class: 'row' }, chip(p.statusLabel, KIND[p.status]), chip(p.kindLabel), h('span', { class: 'xsmall muted', text: p.email + ' · ' + fmt.dateTime(p.createdAt) + ' · ' + fmt.rp(p.price) })),
      h('b', { text: p.title }), h('div', { class: 'small', text: p.researcher }), h('p', { class: 'small', text: p.purpose }),
      h('div', { class: 'small muted', text: ['Dibutuhkan ' + p.needed, p.profile, p.ageRange, p.domicile, p.criteria, p.method, p.duration, p.incentive && 'insentif ' + p.incentive, 'sampai ' + fmt.date(p.endsAt), p.joined + ' sudah ikut'].filter(Boolean).join(' · ') }),
      h('div', { class: 'row' }, p.link ? h('a', { class: 'small', href: p.link, target: '_blank', rel: 'noopener nofollow', text: 'Buka link' }) : null, p.consentUrl ? h('a', { class: 'small', href: p.consentUrl, target: '_blank', rel: 'noopener', text: 'Surat izin' }) : null),
      p.rejectReason ? h('div', { class: 'small muted', text: 'Alasan ditolak: ' + p.rejectReason }) : null,
      h('div', { class: 'row' }, p.status === 'pending' ? h('button', { class: 'btn btn-primary btn-sm', text: 'Setujui & tayangkan', onclick: act(p, 'approve') }) : null,
        ['pending', 'menunggu_pembayaran'].includes(p.status) ? h('button', { class: 'btn btn-secondary btn-sm', text: 'Tolak', onclick: act(p, 'reject') }) : null,
        p.status === 'menunggu_pembayaran' ? h('button', { class: 'btn btn-ghost btn-sm', text: 'Tandai lunas (manual)', onclick: act(p, 'markpaid') }) : null,
        p.status === 'approved' ? h('button', { class: 'btn btn-ghost btn-sm', text: 'Tutup', onclick: act(p, 'close') }) : null)))) : h('p', { class: 'muted', text: 'Tidak ada data.' }));
}

/* ---------------- Hadiah ---------------- */
function hadiah(d, st, reload) {
  const t = d.totals || {};
  const pay = (p, action) => async () => {
    let refNo = '', note = '';
    if (action === 'paid') { refNo = await promptBox('Tandai sudah ditransfer', 'Nomor referensi transfer (opsional)'); if (refNo === null) return; }
    else { note = await promptBox('Tolak pencairan', 'Alasan (mis. nama rekening tidak sesuai)'); if (!note) return; }
    try { await api('adminRewardPayout', { payoutId: p.id, action, paidVia: p.method === 'ewallet' ? 'ewallet' : 'bank', refNo, note }); toast('Tersimpan.', 'ok'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const canPay = can('finance.edit');
  return h('div', { class: 'stack' },
    h('div', { class: 'kpis' }, [['Tarif hadiah', d.ratePct + '%'], ['Peserta program', String(d.members || 0)], ['Total hadiah', fmt.rp(t.total || 0)], ['Siap dicairkan', fmt.rp(t.available || 0)], ['Sudah dibayar', fmt.rp(t.paid || 0)]]
      .map(([k, v]) => h('div', { class: 'kpi' }, h('small', { text: k }), h('b', { text: v })))),
    h('p', { class: 'small muted', text: 'Minimal tarik ' + fmt.rp(d.program.minPayout) + ', biaya transfer ' + fmt.rp(d.program.fee) + ', masa tunggu ' + d.program.holdDays + ' hari. Ubah lewat Script Properties: REWARD_RATE_PCT, AFF_MIN_PAYOUT, AFF_PAYOUT_FEE, AFF_HOLD_DAYS.' }),
    !canPay ? h('div', { class: 'callout callout-warn', text: 'Hanya admin keuangan yang dapat menandai pencairan.' }) : null,
    d.payouts.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
      h('thead', null, h('tr', null, ['Diajukan', 'Penerima', 'Rekening', 'Nominal', 'Status', ''].map(x => h('th', { text: x })))),
      h('tbody', null, d.payouts.map(p => h('tr', null, h('td', { text: fmt.dateTime(p.requestedAt) }), h('td', null, h('div', { text: p.name || '' }), h('div', { class: 'xsmall muted', text: p.email || '' })),
        h('td', { class: 'small', text: (p.provider || '') + ' ' + (p.accountNo || p.accountMasked || '') + ' a.n. ' + (p.accountName || '') }), h('td', null, h('b', { text: fmt.rp(p.net) }), h('div', { class: 'xsmall muted', text: 'kotor ' + fmt.rp(p.gross) })),
        h('td', null, chip({ requested: 'Menunggu', paid: 'Ditransfer', rejected: 'Ditolak' }[p.status] || p.status, KIND[p.status])),
        h('td', null, p.status === 'requested' && canPay ? h('div', { class: 'row' }, h('button', { class: 'btn btn-primary btn-sm', text: 'Sudah ditransfer', onclick: pay(p, 'paid') }), h('button', { class: 'btn btn-ghost btn-sm', text: 'Tolak', onclick: pay(p, 'reject') })) : null)))))) : h('p', { class: 'muted', text: 'Belum ada permintaan pencairan.' }));
}
