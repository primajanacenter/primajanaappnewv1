/**
 * Courses.gs — Kelas & konten (CMS) untuk semua modul belajar: Siap TKA, LPDP, SKD Materi Inti,
 * dan kelas baru yang dibuat dari dashboard.
 *
 * Penyimpanan:
 *   sheet "courses"  → daftar kelas (scope = hak akses yang dibutuhkan untuk pelajaran premium)
 *   sheet "lessons"  → pelajaran. Isi pelajaran disimpan sebagai FILE di Google Drive (folder privat
 *                      CONTENT_FOLDER_ID), sehingga tidak pernah ada di repo GitHub publik.
 *   sheet "content_revisions" → riwayat revisi (setiap simpan = file baru, bisa dipulihkan).
 *
 * Jenis pelajaran (kind):
 *   html     halaman interaktif lengkap (soal/materi lama) — ditampilkan di iframe ber-sandbox
 *   article  teks Markdown sederhana
 *   quiz     JSON { questions: [{ text, options: [..], answer: <index>, explanation }] }
 *   video    URL YouTube/Drive di isi
 *
 * Pelajaran "free" bisa dibuka tanpa login. Pelajaran "premium" butuh scope kelas (atau alt_scopes).
 */

var LESSON_KINDS = ['html', 'article', 'quiz', 'video'];
var LESSON_RATE_PER_HOUR = 400;

/* ================= Folder & file konten ================= */

function contentFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('CONTENT_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* buat ulang */ } }
  var f = DriveApp.createFolder('Primajana Super App, Konten Premium (JANGAN DIBAGIKAN)');
  props.setProperty('CONTENT_FOLDER_ID', f.getId());
  return f;
}

function writeContentFile_(courseId, name, text, mime) {
  var folder = subFolder_(contentFolder_(), courseId || 'umum');
  var f = folder.createFile(Utilities.newBlob(text, mime || 'text/html', name));
  return f.getId();
}

function readContentFile_(fileId) {
  if (!fileId) return '';
  var key = 'lsn_' + fileId;
  var hit = getLarge_(key);
  if (hit !== null) return hit;
  var text = DriveApp.getFileById(fileId).getBlob().getDataAsString('UTF-8');
  putLarge_(key, text, 21600);
  return text;
}

/** CacheService membatasi 100 KB per kunci → simpan dalam potongan. */
function putLarge_(key, text, ttl) {
  try {
    var cache = CacheService.getScriptCache();
    var size = 90000, parts = Math.ceil(text.length / size) || 1;
    if (parts > 20) return;
    var map = {}; map[key] = String(parts);
    for (var i = 0; i < parts; i++) map[key + '_' + i] = text.slice(i * size, (i + 1) * size);
    cache.putAll(map, ttl || 3600);
  } catch (e) { /* lewati cache */ }
}

function getLarge_(key) {
  try {
    var cache = CacheService.getScriptCache();
    var n = Number(cache.get(key) || 0);
    if (!n) return null;
    var keys = []; for (var i = 0; i < n; i++) keys.push(key + '_' + i);
    var got = cache.getAll(keys);
    var out = '';
    for (var j = 0; j < n; j++) { if (got[key + '_' + j] === undefined) return null; out += got[key + '_' + j]; }
    return out;
  } catch (e) { return null; }
}

/* ================= Baca kelas ================= */

function coursesAll_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('courses_v1');
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* baca ulang */ } }
  var list = readAll_('courses').filter(function (c) { return c.course_id; }).map(function (c) {
    return {
      courseId: String(c.course_id), module: String(c.module || 'umum'), title: String(c.title || ''), description: String(c.description || ''),
      scope: String(c.scope || ''), altScopes: String(c.alt_scopes || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
      basePath: String(c.base_path || ''), sections: String(c.sections || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
      cover: String(c.cover_url || ''), productCode: String(c.product_code || ''), status: String(c.status || 'live'), order: toNum_(c.order) || 999
    };
  });
  try { cache.put('courses_v1', JSON.stringify(list), 600); } catch (e) { /* abaikan */ }
  return list;
}

function lessonsAll_() {
  var cache = CacheService.getScriptCache();
  var hit = getLarge_('lessons_v1');
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* baca ulang */ } }
  var list = readAll_('lessons').filter(function (l) { return l.lesson_id; }).map(lessonView_);
  putLarge_('lessons_v1', JSON.stringify(list), 600);
  return list;
}

function lessonView_(l) {
  return {
    lessonId: String(l.lesson_id), courseId: String(l.course_id), section: String(l.section || ''), title: String(l.title || ''),
    kind: LESSON_KINDS.indexOf(String(l.kind)) >= 0 ? String(l.kind) : 'html',
    access: l.access === 'free' ? 'free' : /^scope:[\w.,\- ]+$/.test(String(l.access)) ? String(l.access) : 'premium',
    order: toNum_(l.order) || 999, fileId: String(l.file_id || ''), status: String(l.status || 'live'), version: toNum_(l.version) || 1,
    updatedAt: isoOf_(l.updated_at), updatedBy: String(l.updated_by || ''),
    fileName: (String(l.body || '').match(/^file:(.+)$/) || [])[1] || ''
  };
}

function clearCourseCache_() {
  var c = CacheService.getScriptCache();
  c.remove('courses_v1'); c.remove('lessons_v1');
}

function courseById_(id) { return coursesAll_().filter(function (c) { return c.courseId === id; })[0] || null; }

function courseScopes_(c) { return [c.scope].concat(c.altScopes).filter(Boolean); }

/**
 * access pelajaran: "free" | "premium" (scope kelas) | "scope:a,b" (scope khusus ATAU scope kelas).
 * Dengan "scope:" satu kelas bisa dijual per bagian (mis. paket materi saja, paket tryout saja).
 */
function lessonScopes_(course, lesson) {
  var extra = /^scope:/.test(lesson.access) ? lesson.access.slice(6).split(',').map(function (s) { return s.trim(); }).filter(Boolean) : [];
  return extra.concat(courseScopes_(course));
}

function canOpenLesson_(user, course, lesson) {
  if (lesson.access === 'free') return true;
  return hasAnyScope_(user, lessonScopes_(course, lesson));
}

/** Produk yang membuka sebuah kelas (untuk tombol "Beli akses"). */
function productsForCourse_(c) {
  var scopes = courseScopes_(c);
  lessonsAll_().forEach(function (l) { if (l.courseId === c.courseId && /^scope:/.test(l.access)) lessonScopes_(c, l).forEach(function (s) { if (scopes.indexOf(s) < 0) scopes.push(s); }); });
  return allProducts_().filter(function (p) {
    return p.status === 'active' && p.type !== 'item' && p.grants.some(function (g) { return g.scope && scopes.indexOf(g.scope) >= 0; });
  }).sort(function (a, b) { return a.price - b.price; }).slice(0, 6).map(publicProduct_);
}

/* ================= Handler pengguna ================= */

/** getCourses (optional): { module? } */
function handleGetCourses_(payload, user) {
  var mod = String(payload.module || '');
  var lessons = lessonsAll_();
  var progress = user ? progressMap_(user.userId) : {};
  return {
    courses: coursesAll_().filter(function (c) { return c.status === 'live' && (!mod || c.module === mod); })
      .sort(function (a, b) { return a.order - b.order; })
      .map(function (c) {
        var ls = lessons.filter(function (l) { return l.courseId === c.courseId && l.status === 'live'; });
        return {
          courseId: c.courseId, module: c.module, moduleName: MODULES[c.module] || c.module, title: c.title, description: c.description,
          cover: c.cover, lessons: ls.length, free: ls.filter(function (l) { return l.access === 'free'; }).length,
          done: ls.filter(function (l) { return progress[l.lessonId] === 'done'; }).length,
          unlocked: user ? hasAnyScope_(user, courseScopes_(c)) : false
        };
      })
  };
}

/** getCourse (optional): { courseId } → daftar pelajaran + status kunci. */
function handleGetCourse_(payload, user) {
  var c = courseById_(String(payload.courseId || ''));
  if (!c || (c.status !== 'live' && !isStaff_(user))) throw new AppError_('NOT_FOUND', 'Kelas tidak ditemukan.');
  var unlocked = user ? hasAnyScope_(user, courseScopes_(c)) : false;
  var progress = user ? progressMap_(user.userId) : {};
  var lessons = lessonsAll_().filter(function (l) { return l.courseId === c.courseId && (l.status === 'live' || isStaff_(user)); })
    .sort(function (a, b) { return a.order - b.order; })
    .map(function (l) {
      return { lessonId: l.lessonId, section: l.section, title: l.title, kind: l.kind, access: l.access === 'free' ? 'free' : 'premium',
        locked: l.access !== 'free' && !unlocked && !(user && canOpenLesson_(user, c, l)), status: progress[l.lessonId] || '' };
    });
  return {
    course: { courseId: c.courseId, module: c.module, moduleName: MODULES[c.module] || c.module, title: c.title, description: c.description,
      sections: c.sections, basePath: c.basePath, cover: c.cover },
    unlocked: unlocked, loggedIn: Boolean(user), lessons: lessons, products: unlocked ? [] : productsForCourse_(c)
  };
}

/** getLesson (optional): { lessonId } → isi pelajaran bila berhak. */
function handleGetLesson_(payload, user) {
  var l = lessonsAll_().filter(function (x) { return x.lessonId === String(payload.lessonId || ''); })[0];
  if (!l || (l.status !== 'live' && !isStaff_(user))) throw new AppError_('NOT_FOUND', 'Pelajaran tidak ditemukan.');
  var c = courseById_(l.courseId);
  if (!c) throw new AppError_('NOT_FOUND', 'Kelas tidak ditemukan.');
  if (!canOpenLesson_(user, c, l)) {
    throw new AppError_(user ? 'LOCKED' : 'UNAUTHENTICATED', user ? 'Pelajaran ini khusus pemilik akses ' + c.title + '.' : 'Silakan masuk untuk membuka pelajaran ini.');
  }
  if (user && l.access !== 'free' && !isStaff_(user)) lessonRateGuard_(user.userId);
  var body = readContentFile_(l.fileId);
  try { insert_('access_log', { at: nowIso_(), user_id: user ? user.userId : '', kind: 'lesson', ref_id: l.lessonId, ua: '' }); } catch (e) { /* abaikan */ }
  var siblings = lessonsAll_().filter(function (x) { return x.courseId === c.courseId && x.status === 'live'; }).sort(function (a, b) { return a.order - b.order; });
  var idx = siblings.map(function (x) { return x.lessonId; }).indexOf(l.lessonId);
  return {
    lesson: { lessonId: l.lessonId, courseId: c.courseId, courseTitle: c.title, section: l.section, title: l.title, kind: l.kind, version: l.version },
    body: body, basePath: c.basePath,
    fileMap: lessonFileMap_(c.courseId),
    prev: idx > 0 ? siblings[idx - 1].lessonId : '', next: idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1].lessonId : ''
  };
}

/** Peta nama file asli → lessonId (agar tautan antarhalaman lama tetap jalan di dalam aplikasi). */
function lessonFileMap_(courseId) {
  var map = {};
  lessonsAll_().forEach(function (l) { if (l.courseId === courseId && l.fileName) map[l.fileName] = l.lessonId; });
  return map;
}

function lessonRateGuard_(userId) {
  var cache = CacheService.getScriptCache();
  var key = 'lr_' + userId + '_' + new Date().getUTCHours();
  var n = Number(cache.get(key) || 0) + 1;
  cache.put(key, String(n), 3700);
  if (n > LESSON_RATE_PER_HOUR) throw new AppError_('RATE_LIMITED', 'Terlalu banyak pelajaran dibuka dalam satu jam. Coba lagi nanti.');
}

function progressMap_(userId) {
  var m = {};
  try { findAll_('lesson_progress', 'user_id', userId).forEach(function (p) { m[p.lesson_id] = p.status; }); } catch (e) { /* abaikan */ }
  return m;
}

/** saveLessonProgress (required): { lessonId, status: done|started, score? } */
function handleSaveLessonProgress_(payload, user) {
  var l = lessonsAll_().filter(function (x) { return x.lessonId === String(payload.lessonId || ''); })[0];
  if (!l) throw new AppError_('NOT_FOUND', 'Pelajaran tidak ditemukan.');
  var status = payload.status === 'done' ? 'done' : 'started';
  withLock_(function () {
    var row = findAll_('lesson_progress', 'user_id', user.userId).filter(function (p) { return p.lesson_id === l.lessonId; })[0];
    var rec = { status: status, score: payload.score === undefined ? '' : toNum_(payload.score), updated_at: nowIso_() };
    if (row) { if (row.status !== 'done' || status === 'done') update_('lesson_progress', row._row, rec); }
    else insert_('lesson_progress', Object.assign(rec, { user_id: user.userId, lesson_id: l.lessonId, course_id: l.courseId }));
  });
  return { ok: true };
}

/* ================= Admin konten ================= */

/** adminContent (content.edit): semua kelas & pelajaran. */
function handleAdminContent_(payload, user) {
  requirePerm_(user, 'content.edit');
  var lessons = lessonsAll_();
  return {
    courses: coursesAll_().filter(function (c) { return can_(user, 'content.edit', c.module); }).sort(function (a, b) { return a.order - b.order; }).map(function (c) {
      var ls = lessons.filter(function (l) { return l.courseId === c.courseId; }).sort(function (a, b) { return a.order - b.order; });
      return Object.assign({}, c, { lessons: ls });
    }),
    modules: MODULES, kinds: LESSON_KINDS, scopes: knownScopes_(), aiEnabled: Boolean(aiProvider_())
  };
}

/** adminSaveCourse (content.edit): { course } */
function handleAdminSaveCourse_(payload, user) {
  var d = payload.course || {};
  requirePerm_(user, 'content.edit', d.module);
  var id = String(d.courseId || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').slice(0, 60);
  if (id.length < 3) throw new AppError_('BAD_REQUEST', 'ID kelas minimal 3 karakter (huruf kecil, angka, tanda minus).');
  var row = {
    module: MODULES[d.module] ? d.module : 'umum', title: cleanText_(d.title, 160), description: cleanLong_(d.description, 2000),
    scope: cleanText_(d.scope, 60).replace(/[^a-z0-9.\-_]/gi, ''), alt_scopes: cleanText_(csv_(d.altScopes), 200),
    base_path: cleanText_(d.basePath, 120), sections: cleanText_(csv_(d.sections), 400),
    cover_url: cleanText_(d.cover, 400), product_code: cleanText_(d.productCode, 40), status: d.status === 'draft' ? 'draft' : 'live',
    order: Math.round(toNum_(d.order)) || 999, updated_at: nowIso_()
  };
  if (!row.title) throw new AppError_('BAD_REQUEST', 'Judul kelas wajib diisi.');
  withLock_(function () {
    var ex = findOne_('courses', 'course_id', id);
    if (ex) update_('courses', ex._row, row);
    else { row.course_id = id; row.created_at = nowIso_(); insert_('courses', row); }
  });
  clearCourseCache_();
  audit_(user, 'save_course', id, { title: row.title, scope: row.scope });
  return { courseId: id };
}

/** adminSaveLesson (content.edit): metadata pelajaran { lessonId?, courseId, section, title, kind, access, order, status } */
function handleAdminSaveLesson_(payload, user) {
  var d = payload.lesson || {};
  var c = courseById_(String(d.courseId || ''));
  if (!c) throw new AppError_('BAD_REQUEST', 'Kelas tidak ditemukan.');
  requirePerm_(user, 'content.edit', c.module);
  var meta = {
    course_id: c.courseId, section: cleanText_(d.section, 80), title: cleanText_(d.title, 200),
    kind: LESSON_KINDS.indexOf(d.kind) >= 0 ? d.kind : 'html',
    access: d.access === 'free' ? 'free' : /^scope:[\w.,\- ]+$/.test(String(d.access || '')) ? String(d.access).replace(/\s+/g, '') : 'premium',
    order: Math.round(toNum_(d.order)) || 999, status: ['live', 'draft', 'archived'].indexOf(d.status) >= 0 ? d.status : 'live',
    updated_by: user.email, updated_at: nowIso_()
  };
  if (!meta.title) throw new AppError_('BAD_REQUEST', 'Judul pelajaran wajib diisi.');
  var id = withLock_(function () {
    var ex = d.lessonId ? findOne_('lessons', 'lesson_id', String(d.lessonId)) : null;
    if (ex) { update_('lessons', ex._row, meta); return ex.lesson_id; }
    var nid = c.courseId + '-' + Utilities.getUuid().slice(0, 8);
    var starter = meta.kind === 'quiz' ? JSON.stringify({ questions: [] }, null, 1) : meta.kind === 'article' ? '# ' + meta.title + '\n\nTulis materi di sini.' : meta.kind === 'video' ? 'https://www.youtube.com/watch?v=' : '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>' + meta.title + '</title></head><body><h1>' + meta.title + '</h1></body></html>';
    var fid = writeContentFile_(c.courseId, nid + extFor_(meta.kind), starter, mimeFor_(meta.kind));
    insert_('lessons', Object.assign(meta, { lesson_id: nid, file_id: fid, version: 1, created_at: nowIso_() }));
    insert_('content_revisions', { rev_id: newId_('rev'), lesson_id: nid, version: 1, file_id: fid, note: 'dibuat', created_by: user.email, created_at: nowIso_() });
    return nid;
  });
  clearCourseCache_();
  audit_(user, 'save_lesson', id, { title: meta.title, access: meta.access, status: meta.status });
  return { lessonId: id };
}

function extFor_(kind) { return kind === 'quiz' ? '.json' : kind === 'article' ? '.md' : kind === 'video' ? '.txt' : '.html'; }
function mimeFor_(kind) { return kind === 'quiz' ? 'application/json' : kind === 'html' ? 'text/html' : 'text/plain'; }

/** adminGetLessonSource (content.edit): { lessonId } → isi mentah + riwayat revisi. */
function handleAdminGetLessonSource_(payload, user) {
  var row = findOne_('lessons', 'lesson_id', String(payload.lessonId || ''));
  if (!row) throw new AppError_('NOT_FOUND', 'Pelajaran tidak ditemukan.');
  var c = courseById_(row.course_id);
  requirePerm_(user, 'content.edit', c && c.module);
  return {
    lesson: lessonView_(row), body: readContentFile_(row.file_id),
    revisions: findAll_('content_revisions', 'lesson_id', row.lesson_id).reverse().slice(0, 30).map(function (r) {
      return { revId: r.rev_id, version: toNum_(r.version), note: r.note, by: r.created_by, at: isoOf_(r.created_at) };
    })
  };
}

/** adminSaveLessonBody (content.edit): { lessonId, body, note } → revisi baru. */
function handleAdminSaveLessonBody_(payload, user) {
  var body = String(payload.body || '');
  if (body.length > 3 * 1024 * 1024) throw new AppError_('BAD_REQUEST', 'Isi terlalu besar (maks. 3 MB).');
  var res = withLock_(function () {
    var row = findOne_('lessons', 'lesson_id', String(payload.lessonId || ''));
    if (!row) throw new AppError_('NOT_FOUND', 'Pelajaran tidak ditemukan.');
    var c = courseById_(row.course_id);
    requirePerm_(user, 'content.edit', c && c.module);
    if (row.kind === 'quiz') validateQuiz_(body);
    var ver = (toNum_(row.version) || 1) + 1;
    var fid = writeContentFile_(row.course_id, row.lesson_id + '-v' + ver + extFor_(row.kind), body, mimeFor_(row.kind));
    update_('lessons', row._row, { file_id: fid, version: ver, updated_by: user.email, updated_at: nowIso_() });
    insert_('content_revisions', { rev_id: newId_('rev'), lesson_id: row.lesson_id, version: ver, file_id: fid, note: cleanText_(payload.note || 'disunting', 200), created_by: user.email, created_at: nowIso_() });
    return { lessonId: row.lesson_id, version: ver };
  });
  clearCourseCache_();
  audit_(user, 'edit_lesson_body', res.lessonId, { version: res.version });
  return res;
}

function validateQuiz_(text) {
  var j = parseJsonSafe_(text, null);
  if (!j || !Array.isArray(j.questions)) throw new AppError_('BAD_REQUEST', 'Format kuis harus JSON { "questions": [...] }.');
  j.questions.forEach(function (q, i) {
    if (!q.text || !Array.isArray(q.options) || q.options.length < 2) throw new AppError_('BAD_REQUEST', 'Soal ' + (i + 1) + ': teks & minimal 2 pilihan wajib ada.');
    if (!(Number(q.answer) >= 0 && Number(q.answer) < q.options.length)) throw new AppError_('BAD_REQUEST', 'Soal ' + (i + 1) + ': kunci jawaban (answer) harus nomor urut pilihan mulai 0.');
  });
}

/** adminRestoreRevision (content.edit): { revId } */
function handleAdminRestoreRevision_(payload, user) {
  var rev = findOne_('content_revisions', 'rev_id', String(payload.revId || ''));
  if (!rev) throw new AppError_('NOT_FOUND', 'Revisi tidak ditemukan.');
  var body = readContentFile_(rev.file_id);
  return handleAdminSaveLessonBody_({ lessonId: rev.lesson_id, body: body, note: 'pulihkan versi ' + rev.version }, user);
}

/** adminUploadLesson (content.edit): { lessonId? | courseId+title+section+access, file: { name, mime, b64 } } */
function handleAdminUploadLesson_(payload, user) {
  var f = payload.file || {};
  var text = Utilities.newBlob(Utilities.base64Decode(String(f.b64 || ''))).getDataAsString('UTF-8');
  var lessonId = payload.lessonId;
  if (!lessonId) {
    var kind = /\.json$/i.test(f.name) ? 'quiz' : /\.(md|txt)$/i.test(f.name) ? 'article' : 'html';
    lessonId = handleAdminSaveLesson_({ lesson: { courseId: payload.courseId, section: payload.section, title: payload.title || String(f.name || '').replace(/\.\w+$/, ''), kind: kind, access: payload.access, order: payload.order, status: payload.status || 'draft' } }, user).lessonId;
  }
  return handleAdminSaveLessonBody_({ lessonId: lessonId, body: text, note: 'unggah ' + cleanText_(f.name, 80) }, user);
}

/* ================= Generator konten AI (opsional) ================= */

function aiProvider_() {
  if (getConfigOptional_('ANTHROPIC_API_KEY', '')) return 'anthropic';
  if (getConfigOptional_('GEMINI_API_KEY', '')) return 'gemini';
  return '';
}

function aiComplete_(prompt) {
  var p = aiProvider_();
  if (!p) throw new AppError_('CONFIG_MISSING', 'Generator AI belum aktif. Isi Script Property ANTHROPIC_API_KEY atau GEMINI_API_KEY.');
  var res, j;
  if (p === 'anthropic') {
    res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-api-key': getConfig_('ANTHROPIC_API_KEY'), 'anthropic-version': '2023-06-01' },
      payload: JSON.stringify({ model: getConfigOptional_('AI_MODEL', 'claude-sonnet-5-5'), max_tokens: 8000, messages: [{ role: 'user', content: prompt }] })
    });
    j = parseJsonSafe_(res.getContentText(), {});
    if (res.getResponseCode() >= 300) throw new AppError_('AI_ERROR', 'Generator AI gagal: ' + String((j.error && j.error.message) || res.getResponseCode()).slice(0, 160));
    return (j.content || []).map(function (c) { return c.text || ''; }).join('');
  }
  var model = getConfigOptional_('AI_MODEL', 'gemini-2.5-flash');
  res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(getConfig_('GEMINI_API_KEY')), {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
  });
  j = parseJsonSafe_(res.getContentText(), {});
  if (res.getResponseCode() >= 300) throw new AppError_('AI_ERROR', 'Generator AI gagal: ' + String((j.error && j.error.message) || res.getResponseCode()).slice(0, 160));
  return (((j.candidates || [])[0] || {}).content || { parts: [] }).parts.map(function (x) { return x.text || ''; }).join('');
}

/**
 * adminGenerateContent (content.edit): { kind: quiz|article, topic, audience, count, level, extra }
 * → draf (BELUM disimpan). Admin meninjau, menyunting, lalu menyimpan ke pelajaran.
 */
function handleAdminGenerateContent_(payload, user) {
  requirePerm_(user, 'content.edit');
  var topic = cleanText_(payload.topic, 300);
  if (topic.length < 3) throw new AppError_('BAD_REQUEST', 'Tulis topik yang ingin dibuat.');
  var audience = cleanText_(payload.audience || 'peserta ujian di Indonesia', 120);
  var extra = cleanLong_(payload.extra, 1500);
  var kind = payload.kind === 'article' ? 'article' : 'quiz';
  var prompt;
  if (kind === 'quiz') {
    var n = Math.max(3, Math.min(30, Math.round(toNum_(payload.count) || 10)));
    prompt = 'Buat ' + n + ' soal pilihan ganda berbahasa Indonesia tentang "' + topic + '" untuk ' + audience + ', tingkat ' + cleanText_(payload.level || 'sedang', 30) +
      '. Setiap soal punya 5 pilihan, satu jawaban benar, dan pembahasan singkat yang menjelaskan alasannya. ' + (extra ? 'Catatan tambahan: ' + extra + '. ' : '') +
      'Jawab HANYA dengan JSON valid tanpa teks lain, format: {"questions":[{"text":"...","options":["...","...","...","...","..."],"answer":0,"explanation":"..."}]} ' +
      'dengan "answer" = nomor urut pilihan yang benar mulai 0.';
  } else {
    prompt = 'Tulis materi belajar berbahasa Indonesia tentang "' + topic + '" untuk ' + audience + ' dalam format Markdown: judul, ringkasan, poin kunci, contoh, ' +
      'strategi mengerjakan soal, dan jebakan umum. Gunakan bahasa yang jelas dan akurat. ' + (extra ? 'Catatan tambahan: ' + extra : '');
  }
  var text = aiComplete_(prompt).trim();
  if (kind === 'quiz') {
    var m = text.match(/\{[\s\S]*\}/);
    var j = parseJsonSafe_(m ? m[0] : '', null);
    if (!j || !Array.isArray(j.questions)) throw new AppError_('AI_ERROR', 'Hasil AI tidak berformat kuis. Coba lagi.');
    text = JSON.stringify(j, null, 1);
  }
  audit_(user, 'ai_generate', kind, { topic: topic });
  return { kind: kind, body: text, note: 'Draf dari AI. Periksa kebenaran isi sebelum diterbitkan.' };
}

/* ================= Impor konten awal (dari private/konten-premium.zip) ================= */

/**
 * Jalankan dari editor: isi Script Property KONTEN_ZIP_ID dengan ID file konten-premium.zip di Drive.
 * Aman diulang: pelajaran yang sudah ada (lesson_id sama) dilewati. Bila waktu habis (6 menit),
 * jalankan lagi — proses melanjutkan dari pelajaran yang belum ada.
 */
function importKontenAwal() {
  var zipId = getConfig_('KONTEN_ZIP_ID');
  var started = Date.now();
  var blobs = Utilities.unzip(DriveApp.getFileById(zipId).getBlob().setContentType('application/zip'));
  var files = {};
  blobs.forEach(function (b) { files[b.getName()] = b; });
  var manifest = JSON.parse(files['manifest.json'].getDataAsString('UTF-8'));
  var existingC = {}; readAll_('courses').forEach(function (c) { existingC[c.course_id] = true; });
  manifest.courses.forEach(function (c) {
    if (existingC[c.course_id]) return;
    insert_('courses', { course_id: c.course_id, module: c.module, title: c.title, description: c.description, scope: c.scope, alt_scopes: c.alt_scopes,
      base_path: c.base_path, sections: c.sections, status: 'live', order: c.order, created_at: nowIso_(), updated_at: nowIso_() });
  });
  var existingL = {}; readAll_('lessons').forEach(function (l) { existingL[l.lesson_id] = true; });
  var added = 0, skipped = 0;
  for (var i = 0; i < manifest.lessons.length; i++) {
    var l = manifest.lessons[i];
    if (existingL[l.lesson_id]) { skipped++; continue; }
    if (Date.now() - started > 300000) { Logger.log('Waktu hampir habis. Jalankan importKontenAwal() lagi untuk melanjutkan.'); break; }
    var blob = files[l.file];
    if (!blob) { Logger.log('File tidak ada di zip: ' + l.file); continue; }
    var fname = l.file.split('/').pop();
    var fid = writeContentFile_(l.course_id, fname, blob.getDataAsString('UTF-8'), 'text/html');
    insert_('lessons', { lesson_id: l.lesson_id, course_id: l.course_id, section: l.section, title: l.title, kind: 'html', access: l.access,
      order: l.order, file_id: fid, body: 'file:' + fname, status: 'live', version: 1, updated_by: 'impor', updated_at: nowIso_(), created_at: nowIso_() });
    insert_('content_revisions', { rev_id: newId_('rev'), lesson_id: l.lesson_id, version: 1, file_id: fid, note: 'impor awal', created_by: 'impor', created_at: nowIso_() });
    added++;
  }
  clearCourseCache_();
  Logger.log('Impor konten: ' + manifest.courses.length + ' kelas, ' + added + ' pelajaran baru, ' + skipped + ' sudah ada.');
}
