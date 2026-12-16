/** admin/content.js: CMS: kelas, pelajaran, sunting isi, unggah, revisi, dan generator AI. */
import { api, fmt } from '/assets/pj/pj.js';
import { h, pending, fill, toast, modal, busyButton, field, chip, readFile, empty } from '../ui.js';
import { markdown } from '../views/classes.js';

const KIND = { html: 'Halaman HTML interaktif', article: 'Artikel (Markdown)', quiz: 'Kuis pilihan ganda', video: 'Video (YouTube/Drive)' };

export async function render() {
  const wrap = h('div');
  let open = null;
  const load = async () => {
    pending(wrap, 'page');
    const d = await api('adminContent', {});
    fill(wrap, 
      h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: 'Konten' }), h('h1', { text: 'Kelas & konten' }),
        h('p', { text: 'Buat, unggah, sunting, dan revisi materi & soal. Isi disimpan privat di Google Drive dan hanya dikirim ke pengguna yang berhak.' })),
        h('button', { class: 'btn btn-primary', text: 'Kelas baru', onclick: () => courseForm(null, d, load) })),
      d.courses.length ? h('div', { class: 'stack' }, d.courses.map(c => {
        const det = h('details', { class: 'panel', open: open === c.courseId, ontoggle: e => { if (e.target.open) open = c.courseId; } },
          h('summary', { style: { cursor: 'pointer', display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' } },
            h('b', { text: c.title }), chip(d.modules[c.module] || c.module), chip(c.lessons.length + ' pelajaran'), chip(c.status, c.status === 'live' ? 'ok' : 'warn'), h('span', { class: 'xsmall muted code', text: c.scope })),
          h('div', { class: 'row', style: { margin: '12px 0' } },
            h('button', { class: 'btn btn-secondary btn-sm', text: 'Ubah kelas', onclick: () => courseForm(c, d, load) }),
            h('button', { class: 'btn btn-secondary btn-sm', text: 'Tambah pelajaran', onclick: () => lessonForm(null, c, d, load) }),
            h('button', { class: 'btn btn-secondary btn-sm', text: 'Unggah file', onclick: () => uploadForm(c, load) }),
            h('a', { class: 'btn btn-ghost btn-sm', href: '#/kelas/' + c.courseId, target: '_blank', text: 'Lihat sebagai pengguna' })),
          c.lessons.length ? h('div', { class: 'list' }, c.lessons.map(l => h('div', { class: 'list-item' },
            h('span', { class: 'xsmall muted', style: { width: '28px' }, text: l.order }),
            h('div', { class: 'grow' }, h('div', { class: 'title', text: l.title }), h('div', { class: 'sub', text: [l.section, KIND[l.kind], 'v' + l.version, l.updatedBy && 'oleh ' + l.updatedBy + ' ' + fmt.ago(l.updatedAt)].filter(Boolean).join(' · ') })),
            chip(l.access === 'free' ? 'gratis' : 'premium', l.access === 'free' ? 'primary' : ''), l.status !== 'live' ? chip(l.status, 'warn') : null,
            h('button', { class: 'btn btn-ghost btn-sm', text: 'Info', onclick: () => lessonForm(l, c, d, load) }),
            h('button', { class: 'btn btn-secondary btn-sm', text: 'Sunting isi', onclick: () => editor(l, d, load) })))) : h('p', { class: 'muted small', text: 'Belum ada pelajaran.' }));
        return det;
      })) : empty('Belum ada kelas', 'Impor konten awal (importKontenAwal) atau buat kelas baru.'));
  };
  await load();
  return wrap;
}

function courseForm(c, d, reload) {
  c = c || { courseId: '', module: 'umum', title: '', description: '', scope: '', altScopes: ['all.access'], basePath: '', sections: [], status: 'draft', order: 999 };
  const F = {
    id: h('input', { class: 'input code', value: c.courseId, disabled: Boolean(c.courseId), placeholder: 'mis. tka-kimia-intensif' }),
    module: h('select', { class: 'input' }, Object.entries(d.modules).map(([k, l]) => h('option', { value: k, text: l, selected: k === c.module }))),
    title: h('input', { class: 'input', value: c.title }), desc: h('textarea', { class: 'input', text: c.description }),
    scope: h('input', { class: 'input code', value: c.scope, list: 'scope-list', placeholder: 'mis. tka.kimia' }), alt: h('input', { class: 'input code', value: (c.altScopes || []).join(',') }),
    sections: h('input', { class: 'input', value: (c.sections || []).join(','), placeholder: 'Materi,Latihan,Tryout' }), status: h('select', { class: 'input' }, [['live', 'Terbit'], ['draft', 'Draf']].map(([k, l]) => h('option', { value: k, text: l, selected: c.status === k }))),
    order: h('input', { class: 'input', type: 'number', value: c.order })
  };
  const dl = h('datalist', { id: 'scope-list' }, Object.keys(d.scopes).map(s => h('option', { value: s })));
  const btn = h('button', { class: 'btn btn-primary', text: 'Simpan kelas' });
  const f = h('form', { class: 'stack' }, dl, h('div', { class: 'form-grid' }, field('ID kelas', F.id), field('Modul', F.module), field('Status', F.status), field('Urutan', F.order)),
    field('Judul', F.title), field('Deskripsi', F.desc),
    h('div', { class: 'form-grid' }, field('Scope akses premium', F.scope, 'Pembeli produk yang memberi scope ini bisa membuka pelajaran premium.'), field('Scope alternatif', F.alt, 'dipisah koma'), field('Bagian (section)', F.sections)),
    h('div', null, btn));
  const m = modal(c.courseId ? 'Ubah kelas' : 'Kelas baru', f, { wide: true });
  f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, async () => {
    await api('adminSaveCourse', { course: { courseId: F.id.value, module: F.module.value, title: F.title.value, description: F.desc.value, scope: F.scope.value, altScopes: F.alt.value, sections: F.sections.value, status: F.status.value, order: F.order.value } });
    toast('Kelas disimpan.', 'ok'); m.close(); reload();
  })(); });
}

function lessonForm(l, c, d, reload) {
  l = l || { lessonId: '', section: c.sections[0] || '', title: '', kind: 'quiz', access: 'premium', order: 999, status: 'draft' };
  const F = {
    title: h('input', { class: 'input', value: l.title }), section: h('input', { class: 'input', value: l.section, list: 'sec-list' }),
    kind: h('select', { class: 'input', disabled: Boolean(l.lessonId) }, Object.entries(KIND).map(([k, v]) => h('option', { value: k, text: v, selected: k === l.kind }))),
    access: h('select', { class: 'input' }, [['premium', 'Premium'], ['free', 'Gratis']].map(([k, v]) => h('option', { value: k, text: v, selected: k === l.access }))),
    order: h('input', { class: 'input', type: 'number', value: l.order }), status: h('select', { class: 'input' }, [['live', 'Terbit'], ['draft', 'Draf'], ['archived', 'Arsip']].map(([k, v]) => h('option', { value: k, text: v, selected: k === l.status })))
  };
  const btn = h('button', { class: 'btn btn-primary', text: 'Simpan' });
  const f = h('form', { class: 'stack' }, h('datalist', { id: 'sec-list' }, c.sections.map(s => h('option', { value: s }))),
    field('Judul pelajaran', F.title), h('div', { class: 'form-grid' }, field('Bagian', F.section), field('Jenis', F.kind), field('Akses', F.access), field('Urutan', F.order), field('Status', F.status)), h('div', null, btn));
  const m = modal(l.lessonId ? 'Info pelajaran' : 'Pelajaran baru', f);
  f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, async () => {
    const r = await api('adminSaveLesson', { lesson: { lessonId: l.lessonId, courseId: c.courseId, title: F.title.value, section: F.section.value, kind: F.kind.value, access: F.access.value, order: F.order.value, status: F.status.value } });
    toast('Tersimpan.', 'ok'); m.close(); await reload();
    if (!l.lessonId) editor({ lessonId: r.lessonId, title: F.title.value, kind: F.kind.value }, d, reload);
  })(); });
}

function uploadForm(c, reload) {
  const file = h('input', { class: 'input', type: 'file', accept: '.html,.htm,.md,.txt,.json', required: true });
  const title = h('input', { class: 'input', placeholder: 'kosongkan = nama file' });
  const section = h('input', { class: 'input', value: c.sections[0] || '' });
  const access = h('select', { class: 'input' }, h('option', { value: 'premium', text: 'Premium' }), h('option', { value: 'free', text: 'Gratis' }));
  const btn = h('button', { class: 'btn btn-primary', text: 'Unggah' });
  const f = h('form', { class: 'stack' }, h('p', { class: 'small muted', text: 'Berkas HTML menjadi halaman interaktif, .md atau .txt menjadi artikel, .json menjadi kuis. Pelajaran baru disimpan sebagai draf.' }),
    field('File', file), h('div', { class: 'form-grid' }, field('Judul', title), field('Bagian', section), field('Akses', access)), h('div', null, btn));
  const m = modal('Unggah pelajaran ke ' + c.title, f);
  f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, async () => {
    const fl = await readFile(file.files[0], 3);
    await api('adminUploadLesson', { courseId: c.courseId, title: title.value, section: section.value, access: access.value, file: fl }, { timeout: 90000 });
    toast('Terunggah sebagai draf. Terbitkan lewat "Info".', 'ok'); m.close(); reload();
  })(); });
}

async function editor(l, d, reload) {
  const src = await api('adminGetLessonSource', { lessonId: l.lessonId });
  const kind = src.lesson.kind;
  const ta = h('textarea', { class: 'input editor', spellcheck: 'false' });
  ta.value = src.body;
  const preview = h('div', { class: 'panel', style: { minHeight: '300px' } });
  const note = h('input', { class: 'input', placeholder: 'catatan revisi (mis. perbaiki kunci soal 3)' });
  const drawPreview = () => {
    if (kind === 'html') { const fr = h('iframe', { class: 'lesson-frame', style: { minHeight: '420px' }, sandbox: 'allow-scripts allow-modals' }); fr.srcdoc = ta.value; fill(preview, fr); }
    else if (kind === 'quiz') {
      try { const q = JSON.parse(ta.value); fill(preview, ...(q.questions || []).map((x, i) => h('div', { class: 'quiz-q' }, h('b', { text: (i + 1) + '. ' + x.text }), h('ol', { type: 'A' }, x.options.map((o, j) => h('li', { style: j === Number(x.answer) ? { color: 'var(--ok)', fontWeight: 700 } : null, text: o }))), x.explanation ? h('p', { class: 'small muted', text: x.explanation }) : null))); }
      catch (e) { fill(preview, h('p', { class: 'muted', text: 'JSON belum valid: ' + e.message })); }
    } else if (kind === 'article') preview.innerHTML = '<div class="article">' + markdown(ta.value) + '</div>';
    else preview.textContent = ta.value;
  };
  drawPreview();
  let t; ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(drawPreview, 600); });
  const save = h('button', { class: 'btn btn-primary', text: 'Simpan revisi' });
  save.addEventListener('click', busyButton(save, async () => { const r = await api('adminSaveLessonBody', { lessonId: l.lessonId, body: ta.value, note: note.value }, { timeout: 90000 }); toast('Tersimpan sebagai versi ' + r.version + '.', 'ok'); m.close(); reload(); }));
  const ai = d.aiEnabled && (kind === 'quiz' || kind === 'article') ? h('button', { class: 'btn btn-secondary', text: 'Buat dengan AI', onclick: () => aiForm(kind, txt => { ta.value = kind === 'quiz' ? mergeQuiz(ta.value, txt) : txt; drawPreview(); }) }) : null;
  const revs = h('details', null, h('summary', { text: 'Riwayat revisi (' + src.revisions.length + ')' }), h('div', { class: 'list', style: { marginTop: '8px' } }, src.revisions.map(r => h('div', { class: 'list-item' },
    h('div', { class: 'grow' }, h('div', { class: 'title', text: 'Versi ' + r.version + (r.version === src.lesson.version ? ' (aktif)' : '') }), h('div', { class: 'sub', text: (r.note || '') + ' · ' + r.by + ' · ' + fmt.dateTime(r.at) })),
    r.version !== src.lesson.version ? h('button', { class: 'btn btn-ghost btn-sm', text: 'Pulihkan', onclick: async () => { try { await api('adminRestoreRevision', { revId: r.revId }); toast('Dipulihkan.', 'ok'); m.close(); reload(); } catch (e) { toast(e.message, 'error'); } } }) : null))));
  const help = kind === 'quiz' ? h('p', { class: 'xsmall muted', text: 'Format: {"questions":[{"text":"…","options":["A","B","C","D","E"],"answer":0,"explanation":"…"}]}. Nilai answer adalah nomor urut pilihan benar mulai 0.' })
    : kind === 'video' ? h('p', { class: 'xsmall muted', text: 'Isi satu URL YouTube atau Google Drive.' }) : null;
  const m = modal('Sunting: ' + src.lesson.title, h('div', { class: 'stack' },
    h('div', { class: 'cols-2' }, h('div', { class: 'stack' }, ta, help), preview),
    h('div', { class: 'row' }, note, save, ai), revs), { wide: true });
}

function mergeQuiz(cur, add) {
  try { const a = JSON.parse(cur || '{}'), b = JSON.parse(add); return JSON.stringify({ questions: (a.questions || []).concat(b.questions || []) }, null, 1); } catch { return add; }
}

function aiForm(kind, onDone) {
  const topic = h('input', { class: 'input', required: true, placeholder: kind === 'quiz' ? 'mis. Silogisme TIU tingkat HOTS' : 'mis. Strategi analogi kata TBS LPDP' });
  const aud = h('input', { class: 'input', value: 'peserta ujian di Indonesia' });
  const count = h('input', { class: 'input', type: 'number', min: '3', max: '30', value: '10' });
  const level = h('select', { class: 'input' }, ['mudah', 'sedang', 'sulit (HOTS)'].map(x => h('option', { text: x, selected: x === 'sedang' })));
  const extra = h('textarea', { class: 'input', placeholder: 'Catatan tambahan: kisi-kisi, gaya bahasa, hal yang harus dihindari…' });
  const btn = h('button', { class: 'btn btn-primary', text: 'Buat draf' });
  const f = h('form', { class: 'stack' }, field('Topik', topic), h('div', { class: 'form-grid' }, field('Sasaran', aud), kind === 'quiz' ? field('Jumlah soal', count) : null, kind === 'quiz' ? field('Tingkat', level) : null), field('Catatan', extra),
    h('p', { class: 'xsmall muted', text: 'Hasil AI adalah draf. Periksa kebenaran isi dan kunci jawaban sebelum disimpan.' }), h('div', null, btn));
  const m = modal('Generator konten AI', f);
  f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, async () => {
    const r = await api('adminGenerateContent', { kind, topic: topic.value, audience: aud.value, count: count.value, level: level.value, extra: extra.value }, { timeout: 120000 });
    onDone(r.body); toast('Draf dimasukkan ke editor.', 'ok'); m.close();
  })(); });
}
