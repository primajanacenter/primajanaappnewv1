/** classes.js: daftar kelas (TKA, LPDP, SKD, kelas baru), halaman kelas, dan pemutar pelajaran. */
import { api, session, fmt, goLogin } from '/assets/pj/pj.js';
import { h, fill, toast, empty, chip, backLink, icon, setBusy } from '../ui.js';

export async function render(name, params, query) {
  if (name === 'course') return course(params[0]);
  if (name === 'lesson') return lesson(params[0]);
  return list(query);
}

async function list(query) {
  const data = await api('getCourses', { module: query.m || '' });
  const title = { tka: 'Siap TKA SMA', lpdp: 'LPDP', cpns: 'CPNS', skd: 'SKD' }[query.m] || 'Semua kelas';
  return h('div', null,
    h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: 'Kelas' }), h('h1', { text: title }),
      h('p', { text: 'Pelajaran bertanda gratis bisa dibuka tanpa membeli. Pelajaran premium terbuka setelah Anda punya akses.' })),
      query.m ? h('a', { class: 'btn btn-ghost', href: '#/kelas', text: 'Semua kelas' }) : null),
    data.courses.length ? h('div', { class: 'tiles' }, data.courses.map(c => h('a', { class: 'tile', href: '#/kelas/' + c.courseId },
      h('span', { class: 'eyebrow', text: c.moduleName }), h('b', { text: c.title }), h('small', { text: c.description }),
      h('div', { class: 'row', style: { marginTop: 'auto', gap: '6px' } },
        chip(c.lessons + ' pelajaran'), c.unlocked ? chip('Terbuka', 'ok') : c.free ? chip(c.free + ' gratis', 'primary') : null,
        c.done ? chip(c.done + ' selesai', 'ok') : null)))) : empty('Belum ada kelas', 'Kelas akan muncul di sini setelah admin mengimpor konten.'));
}

async function course(id) {
  const d = await api('getCourse', { courseId: id });
  const secs = d.course.sections.length ? d.course.sections : [...new Set(d.lessons.map(l => l.section))];
  const groups = secs.map(s => ({ s, items: d.lessons.filter(l => (l.section || '') === s) })).filter(g => g.items.length);
  const rest = d.lessons.filter(l => !secs.includes(l.section || ''));
  if (rest.length) groups.push({ s: 'Lainnya', items: rest });
  const done = d.lessons.filter(l => l.status === 'done').length;
  return h('div', null,
    backLink(['cpns', 'tka', 'lpdp'].includes(d.course.module) ? '#/pusat-tes' : '#/kelas?m=' + d.course.module, d.course.moduleName),
    h('div', { class: 'page-head' }, h('div', null, h('h1', { text: d.course.title }), h('p', { text: d.course.description }),
      d.loggedIn && d.lessons.length ? h('p', { class: 'small', text: done + ' dari ' + d.lessons.length + ' pelajaran selesai' }) : null),
      d.unlocked ? chip('Akses aktif', 'ok') : null),
    !d.unlocked && d.products.length ? h('div', { class: 'panel stack', style: { marginBottom: 'var(--sp-5)', borderColor: 'var(--accent)' } },
      h('b', { text: 'Buka semua pelajaran premium' }),
      h('div', { class: 'row' }, d.products.map(p => h('a', { class: 'btn ' + (p.module === 'bundle' ? 'btn-secondary' : 'btn-accent'), href: '#/beli/' + p.code, text: p.name + ' · ' + fmt.rp(p.price) })))) : null,
    groups.map(g => h('section', null, h('h2', { class: 'section-title', text: g.s }),
      h('div', { class: 'list' }, g.items.map(l => h('a', { class: 'list-item', href: l.locked ? (d.loggedIn ? '#/toko' : '#/masuk?next=' + encodeURIComponent('#/kelas/' + id)) : '#/pelajaran/' + l.lessonId },
        h('span', { class: 'li-ico' + (l.status === 'done' ? ' done' : '') }, icon(l.status === 'done' ? 'check' : l.locked ? 'lock' : l.kind === 'quiz' ? 'quiz' : 'file', 18)),
        h('div', { class: 'grow' }, h('div', { class: 'title', text: l.title })),
        l.access === 'free' ? chip('Gratis', 'primary') : l.locked ? h('span', { class: 'small lock', text: 'Premium' }) : null))))));
}

/* ================= Pemutar pelajaran ================= */

async function lesson(id) {
  let d;
  try { d = await api('getLesson', { lessonId: id }); }
  catch (e) {
    if (e.code === 'UNAUTHENTICATED') { goLogin('#/pelajaran/' + id); return h('div'); }
    if (e.code === 'LOCKED') return h('div', { class: 'pj-empty' }, h('div', { class: 'pj-empty-icon' }, icon('lock', 26)), h('h2', { text: 'Pelajaran premium' }), h('p', { class: 'muted', text: e.message }), h('a', { class: 'btn btn-accent', href: '#/toko', text: 'Lihat paket akses' }));
    throw e;
  }
  const L = d.lesson;
  let stage;
  if (L.kind === 'html') stage = htmlStage(d);
  else if (L.kind === 'quiz') stage = quizStage(d);
  else if (L.kind === 'video') stage = videoStage(d.body);
  else stage = h('div', { class: 'article panel', html: markdown(d.body) });
  const doneBtn = session.get() ? h('button', { class: 'btn btn-secondary btn-sm', text: 'Tandai selesai', onclick: async e => {
    const b = e.currentTarget;
    setBusy(b, true);
    try { await api('saveLessonProgress', { lessonId: L.lessonId, status: 'done' }); setBusy(b, false); toast('Ditandai selesai.', 'ok'); b.textContent = 'Selesai'; b.disabled = true; } catch (err) { setBusy(b, false); toast(err.message, 'error'); }
  } }) : null;
  if (session.get()) api('saveLessonProgress', { lessonId: L.lessonId, status: 'started' }, { quiet: true }).catch(() => {});
  return h('div', null,
    backLink('#/kelas/' + L.courseId, L.courseTitle),
    h('div', { class: 'lesson-bar' }, h('div', null, h('div', { class: 'eyebrow', text: L.section }), h('h1', { style: { fontSize: 'var(--fs-xl)' }, text: L.title })),
      h('div', { class: 'row' }, d.prev ? h('a', { class: 'btn btn-ghost btn-sm', href: '#/pelajaran/' + d.prev, text: 'Sebelumnya' }) : null, doneBtn,
        d.next ? h('a', { class: 'btn btn-primary btn-sm', href: '#/pelajaran/' + d.next, text: 'Berikutnya' }) : null)),
    stage);
}

/**
 * Halaman HTML lama ditampilkan di iframe ber-sandbox (tanpa akses ke sesi/akun di halaman induk).
 * localStorage di dalam iframe diganti penyimpanan per kelas yang disinkronkan ke halaman induk,
 * dan klik tautan antarhalaman diteruskan ke pemutar.
 */
function htmlStage(d) {
  const nsKey = 'pjls:' + d.lesson.courseId;
  let seed = {};
  try { seed = JSON.parse(localStorage.getItem(nsKey) || '{}'); } catch { seed = {}; }
  const shim = '<script>(function(){var m=' + JSON.stringify(seed).replace(/</g, '\\u003c') + ';function send(k,v){try{parent.postMessage({pj:"ls",k:k,v:v},"*")}catch(e){}}' +
    'var S={getItem:function(k){return Object.prototype.hasOwnProperty.call(m,k)?m[k]:null},setItem:function(k,v){m[k]=String(v);send(k,String(v))},removeItem:function(k){delete m[k];send(k,null)},clear:function(){Object.keys(m).forEach(function(k){send(k,null)});m={}},key:function(i){return Object.keys(m)[i]||null},get length(){return Object.keys(m).length}};' +
    'try{Object.defineProperty(window,"localStorage",{value:S,configurable:true});Object.defineProperty(window,"sessionStorage",{value:S,configurable:true})}catch(e){}' +
    'document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a)return;var href=a.getAttribute("href");if(!href||href.charAt(0)==="#"||/^(javascript|mailto|tel):/i.test(href))return;e.preventDefault();parent.postMessage({pj:"nav",href:href,blank:a.target==="_blank"},"*")},true);' +
    '})();<\/script>';
  let html = String(d.body || '');
  html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + shim) : shim + html;
  const frame = h('iframe', { class: 'lesson-frame', title: d.lesson.title, sandbox: 'allow-scripts allow-modals allow-popups allow-forms allow-popups-to-escape-sandbox', referrerpolicy: 'no-referrer' });
  frame.srcdoc = html;
  const onMsg = e => {
    if (e.source !== frame.contentWindow || !e.data || !e.data.pj) return;
    if (e.data.pj === 'ls') {
      try { const cur = JSON.parse(localStorage.getItem(nsKey) || '{}'); if (e.data.v === null) delete cur[e.data.k]; else cur[String(e.data.k).slice(0, 200)] = String(e.data.v).slice(0, 200000); localStorage.setItem(nsKey, JSON.stringify(cur)); } catch { /* penuh */ }
    } else if (e.data.pj === 'nav') {
      const href = String(e.data.href || '');
      const file = href.split(/[?#]/)[0].split('/').pop();
      if (/^https?:/i.test(href)) { window.open(href, '_blank', 'noopener'); return; }
      if (d.fileMap && d.fileMap[file]) { location.hash = '#/pelajaran/' + d.fileMap[file]; return; }
      if (href.charAt(0) === '/') { location.href = href; return; }
      location.href = (d.basePath || '/') + href.replace(/^\.\//, '');
    }
  };
  window.addEventListener('message', onMsg);
  window.addEventListener('hashchange', () => window.removeEventListener('message', onMsg), { once: true });
  // Penanda selama isi pelajaran dirender di dalam bingkai
  const veil = h('div', { class: 'frame-veil', role: 'status' }, h('span', { class: 'spin-sm' }), 'Menyiapkan pelajaran');
  const wrap = h('div', { class: 'frame-wrap' }, frame, veil);
  frame.addEventListener('load', () => { veil.classList.add('off'); setTimeout(() => veil.remove(), 300); }, { once: true });
  return wrap;
}

function quizStage(d) {
  let q;
  try { q = JSON.parse(d.body || '{}'); } catch { q = { questions: [] }; }
  const qs = q.questions || [];
  if (!qs.length) return empty('Belum ada soal', 'Admin belum mengisi soal untuk pelajaran ini.');
  let answered = 0, right = 0;
  const score = h('div', { class: 'panel', style: { position: 'sticky', top: '72px', zIndex: 5 } });
  const updateScore = () => fill(score, h('b', { text: 'Skor: ' + right + ' / ' + qs.length }), h('span', { class: 'muted small', text: ', terjawab ' + answered }));
  updateScore();
  return h('div', { class: 'stack', style: { maxWidth: '760px' } }, score, qs.map((x, i) => {
    const exp = h('div', { class: 'small', hidden: true, style: { marginTop: '10px' } });
    const opts = x.options.map((o, j) => h('button', { class: 'quiz-opt', text: String.fromCharCode(65 + j) + '. ' + o, onclick: () => {
      if (opts.some(b => b.disabled)) return;
      opts.forEach((b, k) => { b.disabled = true; if (k === Number(x.answer)) b.classList.add('right'); });
      answered++;
      if (j === Number(x.answer)) right++; else opts[j].classList.add('wrong');
      exp.hidden = false; fill(exp, h('b', { text: j === Number(x.answer) ? 'Benar. ' : 'Kurang tepat. ' }), x.explanation || '');
      updateScore();
      if (answered === qs.length && session.get()) api('saveLessonProgress', { lessonId: d.lesson.lessonId, status: 'done', score: Math.round(right / qs.length * 100) }).catch(() => {});
    } }));
    return h('div', { class: 'quiz-q' }, h('div', { class: 'small muted', text: 'Soal ' + (i + 1) }), h('p', { style: { fontWeight: 600, whiteSpace: 'pre-wrap' }, text: x.text }), opts, exp);
  }));
}

function videoStage(url) {
  const u = String(url || '').trim();
  const yt = u.match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/);
  const drive = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  const src = yt ? 'https://www.youtube-nocookie.com/embed/' + yt[1] : drive ? 'https://drive.google.com/file/d/' + drive[1] + '/preview' : '';
  if (!src) return empty('Video belum tersedia', '');
  return h('div', { style: { position: 'relative', paddingTop: '56.25%' } }, h('iframe', { src, title: 'Video', allow: 'encrypted-media; fullscreen', allowfullscreen: true, style: { position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, borderRadius: '12px' } }));
}

/** Markdown sederhana & aman (teks di-escape dulu). */
export function markdown(src) {
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const out = []; let list = null;
  String(src || '').split(/\r?\n/).forEach(line => {
    const m = line.match(/^(#{1,4})\s+(.*)$/), li = line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/);
    if (li) { if (!list) { list = /^\s*\d/.test(line) ? 'ol' : 'ul'; out.push('<' + list + '>'); } out.push('<li>' + inline(li[1]) + '</li>'); return; }
    if (list) { out.push('</' + list + '>'); list = null; }
    if (m) out.push('<h' + (m[1].length + 1) + '>' + inline(m[2]) + '</h' + (m[1].length + 1) + '>');
    else if (line.trim()) out.push('<p>' + inline(line) + '</p>');
  });
  if (list) out.push('</' + list + '>');
  return out.join('');
}
