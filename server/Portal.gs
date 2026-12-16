/**
 * Portal.gs — tampilan baru Primajana (beranda "Satu Wadah untuk Banyak Pencapaian").
 *
 * Isi:
 *  1. Item fitur (sheet portal_items): Konsultan, Pendampingan, Review, Event, Produk, Pelatihan, Kolaborasi, Disewa,
 *     Kids, Program Sekolah, Pengembangan & Pengujian, Komunitas. Admin menambah/mengubah/menghapus dari dashboard.
 *  2. Permintaan (portal_requests): klik Pesan/Order (lalu WhatsApp admin) dan formulir pengajuan. Tampil di dashboard
 *     admin dan di tab Aktivitas pengguna. Bila admin menandai selesai dengan nominal dibayar, hadiah referral 2% dihitung.
 *  3. Info peluang (opportunities): diunggah pengguna yang login, tayang setelah disetujui admin. Bisa disimpan (bookmarks).
 *  4. Kebutuhan penelitian (research_posts): peneliti memasang kebutuhan responden/informan/FGD, membayar lewat Mayar
 *     (produk RISET-*), tayang setelah disetujui admin. Pengguna lain ikut (research_joins).
 *  5. Pengingat (reminders): "Ingatkan Saya" untuk Event/Pelatihan/Komunitas. Saat admin menerbitkan item baru,
 *     semua yang meminta pengingat mendapat notifikasi push.
 *  6. Hadiah Primajana: memakai ulang program afiliasi (Affiliate.gs). Setiap pengguna otomatis terdaftar dengan
 *     tarif REWARD_RATE_PCT (bawaan 2%) dari semua layanan yang dibayar teman yang diajak.
 */

var PORTAL_FEATURES = {
  konsultan: 'Konsultan', pendampingan: 'Pendampingan', review: 'Review', event: 'Event', produk: 'Produk', pelatihan: 'Pelatihan',
  kolaborasi: 'Kolaborasi', sewa: 'Disewa', kids: 'Kids', sekolah: 'Program Sekolah', pengembangan: 'Pengembangan & Pengujian',
  komunitas: 'Komunitas', mentor: 'Mentor', relawan: 'Relawan Komunitas', umum: 'Lainnya'
};
/** Fitur yang itemnya punya jadwal (tab Berlangsung / Akan Datang / Riwayat) dan bisa diberi pengingat. */
var PORTAL_TIMED = { event: 1, pelatihan: 1, komunitas: 1 };
var REQUEST_STATUSES = { baru: 'Baru', dihubungi: 'Sudah dihubungi', diproses: 'Diproses', selesai: 'Selesai', dibatalkan: 'Dibatalkan' };
var OPP_TYPES = { lomba: 'Info Lomba', beasiswa: 'Info Beasiswa', magang: 'Info Magang', cfp: 'Info Call for Paper', kerja: 'Info Lowongan', lainnya: 'Info Lainnya' };
var OPP_STATUS = { draft: 'Draf', pending: 'Menunggu persetujuan', approved: 'Tayang', rejected: 'Ditolak', archived: 'Diarsipkan' };
var RESEARCH_KINDS = { responden: 'Responden', informan: 'Informan', fgd: 'Peserta FGD' };
var RESEARCH_STATUS = { menunggu_pembayaran: 'Menunggu pembayaran', pending: 'Menunggu persetujuan', approved: 'Tayang', rejected: 'Ditolak', closed: 'Selesai' };
var RESEARCH_PRODUCT = { responden: 'RISET-RESPONDEN', informan: 'RISET-INFORMAN', fgd: 'RISET-FGD' };

function portalWhatsapp_() {
  return String(appSetting_('support_whatsapp', '') || getConfigOptional_('SUPPORT_WHATSAPP', '') || '6285935201571').replace(/[^\d]/g, '');
}
function rewardRatePct_() {
  var v = Number(getConfigOptional_('REWARD_RATE_PCT', ''));
  return v > 0 ? Math.min(v, affCfg_().maxRatePct) : 2;
}
function isoDateOnly_(v) { var s = String(v || '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }
function endOfDayMs_(d) { return d ? msOf_(d + 'T23:59:59+08:00') : 0; }
function cleanUrl_(v) { var s = String(v || '').trim(); return /^https?:\/\/\S+$/i.test(s) ? s.slice(0, 500) : ''; }
function cleanWa_(v) { var s = String(v || '').replace(/[^\d]/g, '').replace(/^0/, '62'); return s.length >= 9 ? s : ''; }
function driveImageUrl_(id) { return 'https://lh3.googleusercontent.com/d/' + id; }

function rateLimit_(key, max, seconds) {
  var c = CacheService.getScriptCache();
  var n = Number(c.get(key) || 0);
  if (n >= max) throw new AppError_('RATE_LIMITED', 'Terlalu banyak permintaan. Coba lagi sebentar lagi.');
  c.put(key, String(n + 1), seconds);
}

/* ======================================================================== */
/* 1. Item fitur                                                            */
/* ======================================================================== */

function portalItemView_(r, staff) {
  var v = {
    id: String(r.item_id), feature: String(r.feature), category: String(r.category || ''), name: String(r.name || ''), subtitle: String(r.subtitle || ''),
    description: String(r.description || ''), price: Math.round(toNum_(r.price)), priceUnit: String(r.price_unit || ''), priceLabel: String(r.price_label || ''),
    badge: String(r.badge || ''), tags: String(r.tags || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
    bullets: String(r.bullets || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean),
    illus: String(r.illus || ''), imageUrl: String(r.image_url || ''), tone: String(r.tone || ''), action: String(r.action || 'wa'), link: String(r.link || ''),
    cta: String(r.cta || ''), waText: String(r.wa_text || ''), location: String(r.location || ''),
    mode: String(r.mode || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
    startsAt: isoOf_(r.starts_at), endsAt: isoOf_(r.ends_at), featured: isTrueish_(r.featured), order: toNum_(r.order) || 999,
    status: String(r.status || 'active')
  };
  if (PORTAL_TIMED[v.feature]) v.phase = portalPhase_(v);
  if (staff) { v.createdAt = isoOf_(r.created_at); v.updatedAt = isoOf_(r.updated_at); }
  return v;
}

function portalPhase_(v) {
  var now = Date.now(), s = msOf_(v.startsAt), e = msOf_(v.endsAt);
  if (e && e < now) return 'riwayat';
  if (s && s > now) return 'akan_datang';
  return 'berlangsung';
}

function allPortalItems_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('portal_items_v1');
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* baca ulang */ } }
  var list = readAll_('portal_items').filter(function (r) { return r.item_id && r.feature; }).map(function (r) { return portalItemView_(r, false); });
  try { cache.put('portal_items_v1', JSON.stringify(list), 300); } catch (e) { /* terlalu besar */ }
  return list;
}
function clearPortalCache_() { CacheService.getScriptCache().remove('portal_items_v1'); }

/** portalItems (optional): { feature } → item aktif fitur itu + status pengingat pengguna. */
function handlePortalItems_(payload, user) {
  var f = String(payload.feature || '');
  if (!PORTAL_FEATURES[f]) throw new AppError_('BAD_REQUEST', 'Fitur tidak dikenal.');
  var items = allPortalItems_().filter(function (i) { return i.feature === f && i.status === 'active'; })
    .map(function (i) { if (PORTAL_TIMED[f]) i.phase = portalPhase_(i); return i; })
    .sort(function (a, b) { return a.order - b.order || (msOf_(a.startsAt) - msOf_(b.startsAt)); });
  var out = { feature: f, label: PORTAL_FEATURES[f], items: items, whatsapp: portalWhatsapp_() };
  if (PORTAL_TIMED[f]) out.reminded = Boolean(user && findAll_('reminders', 'user_id', user.userId).some(function (r) { return r.feature === f; }));
  return out;
}

/** portalHome (optional): data ringkas untuk beranda. */
function handlePortalHome_(payload, user) {
  var opps = approvedOpps_().slice(0, 4).map(function (o) { return oppView_(o, false); });
  if (user) markBookmarks_(user, 'opp', opps);
  var prices = Object.keys(RESEARCH_PRODUCT).map(function (k) { return researchPrice_(k); }).filter(function (p) { return p > 0; });
  return { opportunities: opps, researchPrice: prices.length ? Math.min.apply(null, prices) : 10000, whatsapp: portalWhatsapp_(), rewardPct: rewardRatePct_(), oppTypes: OPP_TYPES };
}

/* ======================================================================== */
/* 2. Permintaan (pesan WA & formulir)                                      */
/* ======================================================================== */

function requestView_(r, staff) {
  var v = {
    id: r.request_id, feature: r.feature, featureLabel: PORTAL_FEATURES[r.feature] || r.feature, itemId: r.item_id, itemName: r.item_name,
    price: toNum_(r.price), details: parseJsonSafe_(r.details_json, {}), status: r.status, statusLabel: REQUEST_STATUSES[r.status] || r.status,
    createdAt: isoOf_(r.created_at), updatedAt: isoOf_(r.updated_at), whatsapp: String(r.whatsapp || '').replace(/^'/, '')
  };
  if (staff) Object.assign(v, { userId: r.user_id, email: r.email, name: r.name, amountPaid: toNum_(r.amount_paid), adminNote: r.admin_note, handledBy: r.handled_by, commissionId: r.commission_id, ledgerId: r.ledger_id });
  return v;
}

/**
 * portalRequest (optional): { feature, itemId?, itemName?, details?: {label: nilai}, whatsapp?, form?: bool }
 * Tombol Pesan/Order cepat tidak wajib login (tetap membuka WhatsApp; dicatat bila login). Formulir wajib login.
 */
function handlePortalRequest_(payload, user) {
  var f = String(payload.feature || '');
  if (!PORTAL_FEATURES[f]) throw new AppError_('BAD_REQUEST', 'Fitur tidak dikenal.');
  if (!user) {
    if (payload.form) throw new AppError_('UNAUTHENTICATED', 'Silakan masuk terlebih dahulu untuk mengirim pengajuan.');
    return { logged: false };
  }
  rateLimit_('preq_' + user.userId, 30, 3600);
  var item = payload.itemId ? allPortalItems_().filter(function (i) { return i.id === String(payload.itemId); })[0] : null;
  var details = {};
  var src = payload.details && typeof payload.details === 'object' ? payload.details : {};
  Object.keys(src).slice(0, 20).forEach(function (k) { var val = cleanLong_(src[k], 1500); if (val) details[cleanText_(k, 60)] = val; });
  var wa = cleanWa_(payload.whatsapp) || cleanWa_(user.phone);
  if (payload.form && !wa) throw new AppError_('BAD_REQUEST', 'Isi nomor WhatsApp yang aktif.');
  var id = 'REQ-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyMMdd') + '-' + Utilities.getUuid().slice(0, 4).toUpperCase();
  var row = {
    request_id: id, user_id: user.userId, email: user.email, name: cleanText_(payload.name || user.name, 120), whatsapp: wa ? "'" + wa : '',
    feature: f, item_id: item ? item.id : '', item_name: cleanText_(item ? item.name : (payload.itemName || PORTAL_FEATURES[f]), 200),
    price: item ? item.price : Math.max(0, Math.round(toNum_(payload.price))), details_json: JSON.stringify(details), status: 'baru',
    amount_paid: '', admin_note: '', handled_by: '', commission_id: '', ledger_id: '', created_at: nowIso_(), updated_at: nowIso_()
  };
  withLock_(function () {
    insert_('portal_requests', row);
    if (wa && !user.phone) { try { update_('users', user._row, { phone: wa }); } catch (e) { /* abaikan */ } }
  });
  try { notifyStaff_('portal.manage', 'Permintaan baru: ' + PORTAL_FEATURES[f], row.item_name + ' dari ' + (user.name || user.email), '/#/admin/portal/permintaan', 'portal'); } catch (e) { /* abaikan */ }
  return { request: requestView_(row, false) };
}

/** myActivity (required): semua aktivitas pengguna untuk tab Aktivitas. */
function handleMyActivity_(payload, user) {
  var reqs = findAll_('portal_requests', 'user_id', user.userId).reverse().slice(0, 100).map(function (r) { return requestView_(r, false); });
  var orders = findAll_('service_orders', 'user_id', user.userId).reverse().slice(0, 50).map(function (o) { return svcOrderView_(o, false); });
  var opps = findAll_('opportunities', 'user_id', user.userId).reverse().map(function (o) { return oppView_(o, true); });
  var research = findAll_('research_posts', 'user_id', user.userId).reverse().map(function (p) { return researchView_(p, true); });
  var joinedIds = findAll_('research_joins', 'user_id', user.userId).map(function (j) { return String(j.post_id); });
  var joined = joinedIds.length ? readAll_('research_posts').filter(function (p) { return joinedIds.indexOf(String(p.post_id)) >= 0; }).map(function (p) { return researchView_(p, false); }) : [];
  var bm = findAll_('bookmarks', 'user_id', user.userId).filter(function (b) { return b.kind === 'opp'; }).map(function (b) { return String(b.ref_id); });
  var saved = bm.length ? readAll_('opportunities').filter(function (o) { return o.status === 'approved' && bm.indexOf(String(o.opp_id)) >= 0; }).map(function (o) { var v = oppView_(o, false); v.saved = true; return v; }) : [];
  return { requests: reqs, orders: orders, opportunities: opps, research: research, joined: joined, saved: saved, reminders: findAll_('reminders', 'user_id', user.userId).map(function (r) { return r.feature; }) };
}

/* ======================================================================== */
/* 3. Info peluang                                                          */
/* ======================================================================== */

function oppView_(o, mine) {
  var dl = isoDateOnly_(isoOf_(o.deadline) ? Utilities.formatDate(new Date(msOf_(o.deadline)), 'Asia/Makassar', 'yyyy-MM-dd') : o.deadline);
  var left = dl ? Math.ceil((endOfDayMs_(dl) - Date.now()) / 86400000) : null;
  var v = {
    id: String(o.opp_id), type: o.type, typeLabel: OPP_TYPES[o.type] || 'Info', title: o.title, organizer: o.organizer, level: o.level, target: o.target,
    deadline: dl, eventDate: isoDateOnly_(o.event_date), fee: o.fee === 'berbayar' ? 'berbayar' : 'gratis', mode: o.mode, detail: parseJsonSafe_(o.detail_json, {}),
    description: o.description, link: o.link, contact: o.contact, posterUrl: o.poster_url, createdAt: isoOf_(o.created_at), approvedAt: isoOf_(o.reviewed_at),
    daysLeft: left, closingSoon: left !== null && left >= 0 && left <= 14, expired: left !== null && left < 0,
    isNew: o.status === 'approved' && Date.now() - msOf_(o.reviewed_at) < 7 * 86400000, author: o.author
  };
  if (mine) { v.status = o.status; v.statusLabel = OPP_STATUS[o.status] || o.status; v.rejectReason = o.reject_reason; }
  return v;
}

function approvedOpps_() {
  var now = Date.now();
  return readAll_('opportunities').filter(function (o) {
    if (o.status !== 'approved') return false;
    var dl = isoDateOnly_(o.deadline);
    return !dl || endOfDayMs_(dl) >= now;
  }).sort(function (a, b) { return msOf_(b.reviewed_at) - msOf_(a.reviewed_at); });
}

function markBookmarks_(user, kind, list) {
  var set = {};
  findAll_('bookmarks', 'user_id', user.userId).forEach(function (b) { if (b.kind === kind) set[String(b.ref_id)] = 1; });
  list.forEach(function (x) { x.saved = Boolean(set[x.id]); });
  return set;
}

/** listOpportunities (optional): { type?, q?, sort?: terbaru|deadline|gratis, saved? } */
function handleListOpportunities_(payload, user) {
  var list = approvedOpps_().map(function (o) { return oppView_(o, false); });
  var set = user ? markBookmarks_(user, 'opp', list) : {};
  if (payload.saved) list = list.filter(function (o) { return set[o.id]; });
  var t = String(payload.type || '');
  if (t && OPP_TYPES[t]) list = list.filter(function (o) { return o.type === t; });
  var q = String(payload.q || '').trim().toLowerCase();
  if (q) list = list.filter(function (o) { return (o.title + ' ' + o.organizer + ' ' + o.typeLabel + ' ' + o.description + ' ' + o.target).toLowerCase().indexOf(q) >= 0; });
  if (payload.sort === 'gratis') list = list.filter(function (o) { return o.fee === 'gratis'; });
  if (payload.sort === 'deadline') list.sort(function (a, b) { return (a.deadline || '9999') < (b.deadline || '9999') ? -1 : 1; });
  return { items: list.slice(0, 200), types: OPP_TYPES };
}

/** getOpportunity (optional): { id } — milik sendiri boleh dilihat walau belum tayang. */
function handleGetOpportunity_(payload, user) {
  var o = findOne_('opportunities', 'opp_id', String(payload.id || ''));
  var mine = Boolean(o && user && o.user_id === user.userId);
  if (!o || (o.status !== 'approved' && !mine && !(user && can_(user, 'portal.manage')))) throw new AppError_('NOT_FOUND', 'Info tidak ditemukan.');
  var v = oppView_(o, mine);
  if (user) markBookmarks_(user, 'opp', [v]);
  return { item: v, types: OPP_TYPES };
}

/**
 * saveOpportunity (required): { opp: {...}, submit: bool, poster?: {name,mime,b64} }
 * Draf boleh belum lengkap. Kirim → status pending (menunggu admin).
 */
function handleSaveOpportunity_(payload, user) {
  rateLimit_('opp_' + user.userId, 30, 3600);
  var d = payload.opp || {};
  var submit = Boolean(payload.submit);
  var type = OPP_TYPES[d.type] ? d.type : 'lomba';
  var row = {
    type: type, title: cleanText_(d.title, 160), organizer: cleanText_(d.organizer, 160), level: cleanText_(d.level, 40), target: cleanText_(d.target, 60),
    deadline: isoDateOnly_(d.deadline), event_date: isoDateOnly_(d.eventDate), fee: d.fee === 'berbayar' ? 'berbayar' : 'gratis',
    mode: ['online', 'offline', 'hybrid'].indexOf(d.mode) >= 0 ? d.mode : 'online', description: cleanLong_(d.description, 4000),
    link: cleanUrl_(d.link), contact: cleanText_(d.contact, 160), updated_at: nowIso_()
  };
  var det = {};
  var srcDet = d.detail && typeof d.detail === 'object' ? d.detail : {};
  Object.keys(srcDet).slice(0, 6).forEach(function (k) { var val = cleanText_(srcDet[k], 300); if (val) det[cleanText_(k, 40)] = val; });
  row.detail_json = JSON.stringify(det);
  if (submit) {
    if (row.title.length < 5) throw new AppError_('BAD_REQUEST', 'Judul info minimal 5 karakter.');
    if (row.organizer.length < 2) throw new AppError_('BAD_REQUEST', 'Isi nama penyelenggara.');
    if (!row.deadline) throw new AppError_('BAD_REQUEST', 'Isi tanggal deadline.');
    if (endOfDayMs_(row.deadline) < Date.now()) throw new AppError_('BAD_REQUEST', 'Deadline sudah lewat.');
    if (!row.link) throw new AppError_('BAD_REQUEST', 'Isi link pendaftaran atau sumber resmi (diawali https://).');
    if (row.description.length < 20) throw new AppError_('BAD_REQUEST', 'Deskripsi & persyaratan minimal 20 karakter.');
    if (!d.agree) throw new AppError_('BAD_REQUEST', 'Centang pernyataan bahwa informasi benar dan berasal dari sumber resmi.');
  } else if (!row.title) row.title = 'Draf tanpa judul';
  var poster = null;
  if (payload.poster && payload.poster.b64) {
    if (!/^image\/(png|jpe?g|webp)$/.test(String(payload.poster.mime))) throw new AppError_('BAD_REQUEST', 'Poster harus JPG atau PNG.');
    if (String(payload.poster.b64).length > 7 * 1024 * 1024) throw new AppError_('BAD_REQUEST', 'Ukuran poster maksimal 5 MB.');
    poster = saveUploadToDrive_(payload.poster, 'Poster Info Peluang', true);
    row.poster_url = driveImageUrl_(poster.id); row.poster_id = poster.id;
  }
  var id = String(d.id || '');
  var saved = withLock_(function () {
    var ex = id ? findOne_('opportunities', 'opp_id', id) : null;
    if (ex) {
      if (ex.user_id !== user.userId) throw new AppError_('NOT_FOUND', 'Info tidak ditemukan.');
      if (ex.status === 'approved') throw new AppError_('BAD_REQUEST', 'Info yang sudah tayang tidak bisa diubah. Hubungi admin bila perlu koreksi.');
      if (submit) { row.status = 'pending'; row.reject_reason = ''; }
      return update_('opportunities', ex._row, row);
    }
    row.opp_id = newId_('opp'); row.user_id = user.userId; row.email = user.email; row.author = cleanText_(user.name || user.email.split('@')[0], 80);
    row.status = submit ? 'pending' : 'draft'; row.created_at = nowIso_();
    insert_('opportunities', row);
    return findOne_('opportunities', 'opp_id', row.opp_id);
  });
  if (submit) { try { notifyStaff_('portal.manage', 'Info peluang menunggu persetujuan', saved.title, '/#/admin/portal/peluang', 'portal'); } catch (e) { /* abaikan */ } }
  return { item: oppView_(saved, true) };
}

/** deleteOpportunity (required): hapus draf/ditolak milik sendiri. */
function handleDeleteOpportunity_(payload, user) {
  return withLock_(function () {
    var o = findOne_('opportunities', 'opp_id', String(payload.id || ''));
    if (!o || o.user_id !== user.userId) throw new AppError_('NOT_FOUND', 'Info tidak ditemukan.');
    if (o.status === 'approved') throw new AppError_('BAD_REQUEST', 'Info yang sudah tayang tidak bisa dihapus sendiri.');
    deleteRow_('opportunities', o._row);
    return { deleted: true };
  });
}

/** toggleBookmark (required): { kind: 'opp', id } */
function handleToggleBookmark_(payload, user) {
  var kind = payload.kind === 'opp' ? 'opp' : '';
  var id = String(payload.id || '');
  if (!kind || !id) throw new AppError_('BAD_REQUEST', 'Data tidak lengkap.');
  return withLock_(function () {
    var ex = findAll_('bookmarks', 'user_id', user.userId).filter(function (b) { return b.kind === kind && String(b.ref_id) === id; })[0];
    if (ex) { deleteRow_('bookmarks', ex._row); return { saved: false }; }
    insert_('bookmarks', { user_id: user.userId, kind: kind, ref_id: id, created_at: nowIso_() });
    return { saved: true };
  });
}

/* ======================================================================== */
/* 4. Kebutuhan penelitian (informan & responden)                           */
/* ======================================================================== */

function researchPrice_(kind) {
  var p = productByCode_(RESEARCH_PRODUCT[kind] || RESEARCH_PRODUCT.responden);
  return p && p.status === 'active' ? p.price : 10000;
}

function researchView_(p, mine) {
  var end = isoDateOnly_(p.ends_at);
  var v = {
    id: String(p.post_id), kind: p.kind, kindLabel: RESEARCH_KINDS[p.kind] || p.kind, title: p.title, researcher: p.researcher, purpose: p.purpose,
    needed: toNum_(p.needed), ageRange: p.age_range, profile: p.profile, domicile: p.domicile, criteria: p.criteria, method: p.method,
    link: p.status === 'approved' || mine ? p.link : '', startsAt: isoDateOnly_(p.starts_at), endsAt: end, duration: p.duration, incentive: p.incentive,
    joined: toNum_(p.joined), closed: Boolean(end && endOfDayMs_(end) < Date.now()) || p.status === 'closed', createdAt: isoOf_(p.created_at)
  };
  if (mine) Object.assign(v, { status: p.status, statusLabel: RESEARCH_STATUS[p.status] || p.status, price: toNum_(p.price), trxId: p.trx_id, rejectReason: p.reject_reason, consentUrl: p.consent_url });
  return v;
}

/** listResearch (optional): { kind?, q? } → kebutuhan penelitian yang tayang. */
function handleListResearch_(payload, user) {
  var now = Date.now();
  var list = readAll_('research_posts').filter(function (p) { var e = isoDateOnly_(p.ends_at); return p.status === 'approved' && (!e || endOfDayMs_(e) >= now); })
    .sort(function (a, b) { return msOf_(b.reviewed_at) - msOf_(a.reviewed_at); }).map(function (p) { return researchView_(p, false); });
  var k = String(payload.kind || '');
  if (RESEARCH_KINDS[k]) list = list.filter(function (p) { return p.kind === k; });
  var q = String(payload.q || '').trim().toLowerCase();
  if (q) list = list.filter(function (p) { return (p.title + ' ' + p.researcher + ' ' + p.profile + ' ' + p.criteria + ' ' + p.domicile).toLowerCase().indexOf(q) >= 0; });
  var out = { items: list.slice(0, 200), kinds: RESEARCH_KINDS, prices: {} };
  Object.keys(RESEARCH_KINDS).forEach(function (kk) { out.prices[kk] = researchPrice_(kk); });
  if (user) {
    var joined = {};
    findAll_('research_joins', 'user_id', user.userId).forEach(function (j) { joined[String(j.post_id)] = 1; });
    out.items.forEach(function (p) { p.hasJoined = Boolean(joined[p.id]); });
    var prof = findOne_('research_profiles', 'user_id', user.userId);
    out.profile = prof ? { status: prof.status, age: prof.age, domicile: prof.domicile } : null;
  }
  return out;
}

/** saveResearchProfile (required): { status, age, domicile } */
function handleSaveResearchProfile_(payload, user) {
  var row = { status: cleanText_(payload.status, 60), age: Math.max(0, Math.min(99, Math.round(toNum_(payload.age)))) || '', domicile: cleanText_(payload.domicile, 80), updated_at: nowIso_() };
  withLock_(function () { upsertBy_('research_profiles', 'user_id', user.userId, row); });
  return { profile: { status: row.status, age: row.age, domicile: row.domicile } };
}

/**
 * saveResearch (required): { post: {...} } → simpan & buat tagihan Mayar. Setelah lunas: status pending (ditinjau admin).
 * Mengirim ulang id yang sama (status menunggu_pembayaran) memperbarui data dan memakai ulang tagihan bila masih berlaku.
 */
function handleSaveResearch_(payload, user) {
  rateLimit_('rsv_' + user.userId, 20, 3600);
  var d = payload.post || {};
  var kind = RESEARCH_KINDS[d.kind] ? d.kind : 'responden';
  var row = {
    kind: kind, title: cleanText_(d.title, 200), researcher: cleanText_(d.researcher, 160), purpose: cleanLong_(d.purpose, 2000),
    needed: Math.max(1, Math.min(100000, Math.round(toNum_(d.needed)))), age_range: cleanText_(d.ageRange, 40), profile: cleanText_(d.profile, 80),
    domicile: cleanText_(d.domicile, 120), criteria: cleanText_(d.criteria, 300), method: ['online', 'tatap_muka', 'hybrid'].indexOf(d.method) >= 0 ? d.method : 'online',
    link: cleanUrl_(d.link), starts_at: isoDateOnly_(d.startsAt), ends_at: isoDateOnly_(d.endsAt), duration: cleanText_(d.duration, 40),
    incentive: cleanText_(d.incentive, 120), updated_at: nowIso_()
  };
  if (row.title.length < 8) throw new AppError_('BAD_REQUEST', 'Judul penelitian minimal 8 karakter.');
  if (row.researcher.length < 3) throw new AppError_('BAD_REQUEST', 'Isi nama peneliti dan institusi.');
  if (row.purpose.length < 15) throw new AppError_('BAD_REQUEST', 'Jelaskan singkat tujuan penelitian (minimal 15 karakter).');
  if (!toNum_(d.needed)) throw new AppError_('BAD_REQUEST', 'Isi jumlah yang dibutuhkan.');
  if (!row.ends_at) throw new AppError_('BAD_REQUEST', 'Isi tanggal selesai pengambilan data.');
  if (endOfDayMs_(row.ends_at) < Date.now()) throw new AppError_('BAD_REQUEST', 'Tanggal selesai sudah lewat.');
  if (kind === 'responden' && !row.link) throw new AppError_('BAD_REQUEST', 'Isi link kuesioner (diawali https://).');
  if (!d.agree) throw new AppError_('BAD_REQUEST', 'Centang jaminan kerahasiaan data informan/responden.');
  if (payload.consent && payload.consent.b64) {
    if (String(payload.consent.mime) !== 'application/pdf') throw new AppError_('BAD_REQUEST', 'Surat izin harus PDF.');
    if (String(payload.consent.b64).length > 7 * 1024 * 1024) throw new AppError_('BAD_REQUEST', 'Ukuran surat izin maksimal 5 MB.');
    row.consent_url = saveUploadToDrive_(payload.consent, 'Surat Izin Penelitian', false).url;
  }
  var price = researchPrice_(kind);
  var id = String(d.id || '');
  var post = withLock_(function () {
    var ex = id ? findOne_('research_posts', 'post_id', id) : null;
    if (ex) {
      if (ex.user_id !== user.userId) throw new AppError_('NOT_FOUND', 'Data tidak ditemukan.');
      if (['menunggu_pembayaran', 'rejected'].indexOf(ex.status) < 0) throw new AppError_('BAD_REQUEST', 'Kebutuhan ini sudah dibayar dan tidak bisa diubah. Hubungi admin bila perlu koreksi.');
      if (ex.status === 'rejected') { row.status = ex.paid_at ? 'pending' : 'menunggu_pembayaran'; row.reject_reason = ''; }
      row.price = ex.paid_at ? ex.price : price;
      return update_('research_posts', ex._row, row);
    }
    Object.assign(row, { post_id: newId_('rsc'), user_id: user.userId, email: user.email, price: price, status: price > 0 ? 'menunggu_pembayaran' : 'pending', joined: 0, created_at: nowIso_() });
    insert_('research_posts', row);
    return findOne_('research_posts', 'post_id', row.post_id);
  });
  if (post.status !== 'menunggu_pembayaran') {
    try { notifyStaff_('portal.manage', 'Kebutuhan penelitian menunggu persetujuan', post.title, '/#/admin/portal/riset', 'portal'); } catch (e) { /* abaikan */ }
    return { post: researchView_(post, true), next: 'review' };
  }
  return { post: researchView_(post, true), payment: researchPayment_(post, user), next: 'pay' };
}

/** payResearch (required): { id } → tagihan untuk kebutuhan yang belum dibayar. */
function handlePayResearch_(payload, user) {
  var p = findOne_('research_posts', 'post_id', String(payload.id || ''));
  if (!p || p.user_id !== user.userId) throw new AppError_('NOT_FOUND', 'Data tidak ditemukan.');
  if (p.status !== 'menunggu_pembayaran') throw new AppError_('BAD_REQUEST', 'Kebutuhan ini tidak sedang menunggu pembayaran.');
  return { payment: researchPayment_(p, user) };
}

function researchPayment_(post, user) {
  if (paymentEnv_() === 'off') throw new AppError_('PAYMENT_OFF', 'Pembayaran belum dibuka. Coba lagi nanti.');
  var amount = Math.round(toNum_(post.price)) || researchPrice_(post.kind);
  var code = RESEARCH_PRODUCT[post.kind] || RESEARCH_PRODUCT.responden;
  var mine = findAll_('transactions', 'user_id', user.userId);
  var reuse = mine.filter(function (t) {
    return t.status === 'pending' && String(t.ref_id) === String(post.post_id) && Number(t.amount) === amount && t.payment_url && !isExpired_(t);
  }).pop();
  var pay = reuse ? { trxId: reuse.trx_id, paymentUrl: reuse.payment_url, expiresAt: reuse.expires_at, reused: true } : (checkPayRate_(mine), startPayment_(user, {
    plan_id: code, plan_name: 'Pasang kebutuhan ' + (RESEARCH_KINDS[post.kind] || 'penelitian'), duration_days: 0, amount: amount,
    kind: 'research', ref_id: post.post_id, product_code: code, module: 'riset', qty: 1,
    grants_json: JSON.stringify([{ research: post.post_id }]), description: 'Pasang kebutuhan penelitian: ' + String(post.title).slice(0, 80), returnPath: '/#/status/'
  }));
  withLock_(function () { var r = findOne_('research_posts', 'post_id', post.post_id); if (r) update_('research_posts', r._row, { trx_id: pay.trxId }); });
  return pay;
}

/** Dipanggil applyGrantsLocked_ saat tagihan lunas. */
function markResearchPaidLocked_(postId, trxId) {
  var p = findOne_('research_posts', 'post_id', String(postId));
  if (!p || p.status !== 'menunggu_pembayaran') return false;
  update_('research_posts', p._row, { status: 'pending', paid_at: nowIso_(), trx_id: trxId || p.trx_id, updated_at: nowIso_() });
  try { notifyStaff_('portal.manage', 'Kebutuhan penelitian menunggu persetujuan', String(p.title), '/#/admin/portal/riset', 'portal'); } catch (e) { /* abaikan */ }
  return true;
}

/** joinResearch (required): { id } → catat ikut serta, kembalikan link. */
function handleJoinResearch_(payload, user) {
  var id = String(payload.id || '');
  return withLock_(function () {
    var p = findOne_('research_posts', 'post_id', id);
    if (!p || p.status !== 'approved') throw new AppError_('NOT_FOUND', 'Penelitian tidak ditemukan atau sudah ditutup.');
    var ex = findAll_('research_joins', 'user_id', user.userId).some(function (j) { return String(j.post_id) === id; });
    if (!ex) {
      insert_('research_joins', { post_id: id, user_id: user.userId, created_at: nowIso_() });
      update_('research_posts', p._row, { joined: toNum_(p.joined) + 1 });
    }
    return { link: p.link, joined: true };
  });
}

/* ======================================================================== */
/* 5. Pengingat                                                             */
/* ======================================================================== */

/** remindMe (required): { feature, on? } → nyalakan/matikan pengingat fitur. */
function handleRemindMe_(payload, user) {
  var f = String(payload.feature || '');
  if (!PORTAL_TIMED[f]) throw new AppError_('BAD_REQUEST', 'Pengingat tidak tersedia untuk fitur ini.');
  return withLock_(function () {
    var ex = findAll_('reminders', 'user_id', user.userId).filter(function (r) { return r.feature === f; })[0];
    var want = payload.on === undefined ? !ex : Boolean(payload.on);
    if (want && !ex) insert_('reminders', { user_id: user.userId, feature: f, created_at: nowIso_() });
    if (!want && ex) deleteRow_('reminders', ex._row);
    return { feature: f, reminded: want };
  });
}

function notifyReminders_(feature, item) {
  var label = PORTAL_FEATURES[feature] || 'Primajana';
  var subs = readAll_('reminders').filter(function (r) { return r.feature === feature; }).slice(0, 500);
  subs.forEach(function (r) { try { pushNotify_(r.user_id, label + ' baru: ' + item.name, item.subtitle || item.description || 'Lihat detailnya di aplikasi Primajana.', '/#/' + (feature === 'komunitas' ? 'komunitas' : feature)); } catch (e) { /* abaikan */ } });
  return subs.length;
}

/* ======================================================================== */
/* 6. Hadiah Primajana (referral 2%)                                        */
/* ======================================================================== */

/** Daftarkan pengguna ke program hadiah (memakai sheet affiliates) bila belum ada. Dipanggil di dalam lock. */
function ensureRewardMemberLocked_(userId, name, email) {
  var a = affiliateRow_(userId);
  if (a) return a;
  insert_('affiliates', {
    user_id: userId, name: cleanText_(name || email, 80), email: email || '', phone: '', status: 'approved', rate_pct: rewardRatePct_(),
    method: '', provider: '', account_no: '', account_name: '', channel: 'Hadiah Primajana (otomatis)', applied_at: nowIso_(), approved_at: nowIso_(), admin_note: ''
  });
  return affiliateRow_(userId);
}

/** getRewards (required): kode, saldo, teman, riwayat. */
function handleGetRewards_(payload, user) {
  withLock_(function () { ensureRewardMemberLocked_(user.userId, user.name, user.email); });
  var a = handleGetAffiliate_({}, user);
  var refs = findAll_('referrals', 'referrer_id', user.userId);
  var base = String(getConfigOptional_('APP_BASE_URL', 'https://primajana.com')).replace(/\/+$/, '');
  return {
    code: a.code, link: base + '/?ref=' + encodeURIComponent(a.code), status: a.status, ratePct: a.ratePct || rewardRatePct_(),
    program: a.program, stats: a.stats || { available: 0, holding: 0, total: 0, paid: 0, requested: 0, count: 0 }, friends: refs.length,
    commissions: a.commissions || [], payouts: a.payouts || [], canRequest: Boolean(a.canRequest), openRequest: Boolean(a.openRequest), payment: a.payment || null,
    friendsList: refs.slice(-20).reverse().map(function (r) { return { joinedAt: toIso_(r.created_at), status: r.status }; })
  };
}

/** rewardWithdraw (required): { method, provider, accountNo, accountName, phone } → simpan rekening lalu ajukan pencairan. */
function handleRewardWithdraw_(payload, user) {
  var pay = affPaymentFields_(payload);
  withLock_(function () {
    var a = ensureRewardMemberLocked_(user.userId, user.name, user.email);
    update_('affiliates', a._row, pay);
  });
  return handleRequestPayout_({}, user);
}

/** Komisi manual untuk permintaan yang dibayar di luar aplikasi (WA/transfer). Dipanggil di dalam lock. */
function creditRewardManualLocked_(req, amount) {
  var ref = findOne_('referrals', 'referee_id', req.user_id);
  if (!ref || !ref.referrer_id || ref.referrer_id === req.user_id) return null;
  if (findOne_('commissions', 'trx_id', req.request_id)) return null;
  var refUser = findOne_('users', 'user_id', ref.referrer_id);
  var aff = ensureRewardMemberLocked_(ref.referrer_id, refUser && refUser.name, refUser && refUser.email);
  if (!aff || aff.status !== 'approved') return null;
  var rate = affRate_(aff), cfg = affCfg_();
  var row = {
    commission_id: newId_('com'), affiliate_id: aff.user_id, referee_id: req.user_id, trx_id: req.request_id, kind: 'layanan', product: String(req.item_name || ''),
    amount: amount, rate_pct: rate, commission: Math.floor(amount * rate / 100), status: 'earned', created_at: nowIso_(),
    available_at: new Date(Date.now() + cfg.holdDays * 86400000).toISOString(), payout_id: '', note: 'Dibayar di luar aplikasi'
  };
  insert_('commissions', row);
  return row;
}

/* ======================================================================== */
/* Admin                                                                    */
/* ======================================================================== */

/** adminPortal (portal.manage): { section: items|permintaan|peluang|riset|hadiah, feature?, status? } */
function handleAdminPortal_(payload, user) {
  requirePerm_(user, 'portal.manage');
  var sec = String(payload.section || 'items');
  var counts = {
    permintaan: readAll_('portal_requests').filter(function (r) { return r.status === 'baru'; }).length,
    peluang: readAll_('opportunities').filter(function (o) { return o.status === 'pending'; }).length,
    riset: readAll_('research_posts').filter(function (p) { return p.status === 'pending'; }).length,
    hadiah: readAll_('payouts').filter(function (p) { return p.status === 'requested'; }).length
  };
  var out = { section: sec, counts: counts, features: PORTAL_FEATURES, timed: PORTAL_TIMED, whatsapp: portalWhatsapp_() };
  var st = String(payload.status || '');
  if (sec === 'items') {
    out.items = readAll_('portal_items').filter(function (r) { return r.item_id; }).map(function (r) { return portalItemView_(r, true); })
      .filter(function (i) { return !payload.feature || i.feature === payload.feature; }).sort(function (a, b) { var fk = Object.keys(PORTAL_FEATURES); return (fk.indexOf(a.feature) - fk.indexOf(b.feature)) || a.order - b.order; });
    out.reminders = {};
    readAll_('reminders').forEach(function (r) { out.reminders[r.feature] = (out.reminders[r.feature] || 0) + 1; });
  } else if (sec === 'permintaan') {
    out.statuses = REQUEST_STATUSES;
    out.requests = readAll_('portal_requests').filter(function (r) { return r.request_id && (!st || r.status === st) && (!payload.feature || r.feature === payload.feature); })
      .reverse().slice(0, 300).map(function (r) { return requestView_(r, true); });
  } else if (sec === 'peluang') {
    out.statuses = OPP_STATUS;
    out.items = readAll_('opportunities').filter(function (o) { return o.opp_id && o.status !== 'draft' && (!st || o.status === st); })
      .reverse().slice(0, 300).map(function (o) { var v = oppView_(o, true); v.email = o.email; return v; });
  } else if (sec === 'riset') {
    out.statuses = RESEARCH_STATUS;
    out.items = readAll_('research_posts').filter(function (p) { return p.post_id && (!st || p.status === st); })
      .reverse().slice(0, 300).map(function (p) { var v = researchView_(p, true); v.email = p.email; v.link = p.link; return v; });
  } else if (sec === 'hadiah') {
    var now = Date.now();
    out.program = affCfg_(); out.ratePct = rewardRatePct_();
    out.payouts = readAll_('payouts').slice().reverse().slice(0, 150).map(function (p) { return publicPayout_(p, true); });
    var coms = readAll_('commissions');
    out.totals = affSummary_(coms, now);
    out.members = readAll_('affiliates').length;
  }
  return out;
}

/** adminPortalSaveItem (portal.manage): { item: {...}, image?: {name,mime,b64} } */
function handleAdminPortalSaveItem_(payload, user) {
  requirePerm_(user, 'portal.manage');
  var d = payload.item || {};
  var f = String(d.feature || '');
  if (!PORTAL_FEATURES[f]) throw new AppError_('BAD_REQUEST', 'Pilih fitur.');
  var row = {
    feature: f, category: cleanText_(d.category, 80), name: cleanText_(d.name, 160), subtitle: cleanText_(d.subtitle, 200), description: cleanLong_(d.description, 2000),
    price: Math.max(0, Math.round(toNum_(d.price))), price_unit: cleanText_(d.priceUnit, 30), price_label: cleanText_(d.priceLabel, 40), badge: cleanText_(d.badge, 40),
    tags: (Array.isArray(d.tags) ? d.tags : String(d.tags || '').split(',')).map(function (s) { return cleanText_(s, 40); }).filter(Boolean).slice(0, 12).join(','),
    bullets: (Array.isArray(d.bullets) ? d.bullets : String(d.bullets || '').split('\n')).map(function (s) { return cleanText_(s, 160); }).filter(Boolean).slice(0, 10).join('\n'),
    illus: cleanText_(d.illus, 40), image_url: d.imageUrl === '' ? '' : (cleanUrl_(d.imageUrl) || ''), tone: cleanText_(d.tone, 20),
    action: ['wa', 'form', 'link'].indexOf(d.action) >= 0 ? d.action : 'wa', link: cleanText_(d.link, 400), cta: cleanText_(d.cta, 30), wa_text: cleanLong_(d.waText, 500),
    location: cleanText_(d.location, 120), mode: (Array.isArray(d.mode) ? d.mode : String(d.mode || '').split(',')).map(function (s) { return String(s).trim(); }).filter(function (s) { return s === 'online' || s === 'offline'; }).join(','),
    starts_at: d.startsAt ? isoOf_(d.startsAt) : '', ends_at: d.endsAt ? isoOf_(d.endsAt) : '', featured: d.featured ? 'ya' : '',
    status: d.status === 'inactive' ? 'inactive' : 'active', order: Math.round(toNum_(d.order)) || 999, updated_at: nowIso_()
  };
  if (!row.name) throw new AppError_('BAD_REQUEST', 'Nama item wajib diisi.');
  if (row.link && !/^(https?:\/\/|\/|#\/)/.test(row.link)) throw new AppError_('BAD_REQUEST', 'Link harus diawali https://, / atau #/.');
  if (payload.image && payload.image.b64) {
    if (!/^image\/(png|jpe?g|webp)$/.test(String(payload.image.mime))) throw new AppError_('BAD_REQUEST', 'Gambar harus JPG, PNG, atau WEBP.');
    var up = saveUploadToDrive_(payload.image, 'Gambar Fitur', true);
    row.image_url = driveImageUrl_(up.id);
  }
  var isNew = false;
  var saved = withLock_(function () {
    var ex = d.id ? findOne_('portal_items', 'item_id', String(d.id)) : null;
    if (ex) return update_('portal_items', ex._row, row);
    isNew = true;
    row.item_id = newId_('itm'); row.created_at = nowIso_();
    insert_('portal_items', row);
    return findOne_('portal_items', 'item_id', row.item_id);
  });
  clearPortalCache_();
  audit_(user, 'portal_save_item', saved.item_id, { feature: f, name: row.name, price: row.price });
  var v = portalItemView_(saved, true);
  var notified = 0;
  if ((isNew || payload.notify) && PORTAL_TIMED[f] && v.status === 'active' && v.phase !== 'riwayat') notified = notifyReminders_(f, v);
  return { item: v, notified: notified };
}

/** adminPortalDeleteItem (portal.manage): { id } */
function handleAdminPortalDeleteItem_(payload, user) {
  requirePerm_(user, 'portal.manage');
  withLock_(function () {
    var ex = findOne_('portal_items', 'item_id', String(payload.id || ''));
    if (!ex) throw new AppError_('NOT_FOUND', 'Item tidak ditemukan.');
    deleteRow_('portal_items', ex._row);
  });
  clearPortalCache_();
  audit_(user, 'portal_delete_item', String(payload.id), {});
  return { deleted: true };
}

/** adminPortalUpdateRequest (portal.manage): { id, status?, note?, amountPaid?, recordLedger? } */
function handleAdminPortalUpdateRequest_(payload, user) {
  requirePerm_(user, 'portal.manage');
  var st = String(payload.status || '');
  if (st && !REQUEST_STATUSES[st]) throw new AppError_('BAD_REQUEST', 'Status tidak dikenal.');
  var res = withLock_(function () {
    var r = findOne_('portal_requests', 'request_id', String(payload.id || ''));
    if (!r) throw new AppError_('NOT_FOUND', 'Permintaan tidak ditemukan.');
    var patch = { updated_at: nowIso_(), handled_by: user.email };
    if (st) patch.status = st;
    if (payload.note !== undefined) patch.admin_note = cleanLong_(payload.note, 1000);
    var amount = Math.max(0, Math.round(toNum_(payload.amountPaid)));
    if (amount) patch.amount_paid = amount;
    var row = update_('portal_requests', r._row, patch);
    var extra = {};
    if ((st || row.status) === 'selesai' && amount > 0) {
      if (!row.commission_id) { var c = creditRewardManualLocked_(row, amount); if (c) { update_('portal_requests', row._row, { commission_id: c.commission_id }); extra.commission = c.commission; } }
      if (payload.recordLedger && !row.ledger_id && !findOne_('ledger', 'ref', row.request_id)) {
        var module = 'portal';
        var entry = { entry_id: newId_('led'), date: nowIso_(), type: 'income', category: MODULES[module], module: module, amount: amount, ref: row.request_id,
          counterparty: row.email, note: cleanText_((PORTAL_FEATURES[row.feature] || '') + ': ' + row.item_name, 200), method: 'manual:whatsapp', attachment_url: '',
          created_by: user.email, created_at: nowIso_(), void: '' };
        insert_('ledger', entry);
        update_('portal_requests', row._row, { ledger_id: entry.entry_id });
        extra.ledgerId = entry.entry_id;
      }
    }
    return { request: requestView_(findOne_('portal_requests', 'request_id', row.request_id), true), extra: extra };
  });
  if (st && res.request.userId) { try { pushNotify_(res.request.userId, 'Permintaan ' + res.request.itemName, 'Status: ' + REQUEST_STATUSES[st], '/#/aktivitas'); } catch (e) { /* abaikan */ } }
  audit_(user, 'portal_request', String(payload.id), { status: st, amount: payload.amountPaid || '' });
  return res;
}

/** adminReviewOpportunity (portal.manage): { id, action: approve|reject|archive, reason? } */
function handleAdminReviewOpportunity_(payload, user) {
  requirePerm_(user, 'portal.manage');
  var a = String(payload.action || '');
  var map = { approve: 'approved', reject: 'rejected', archive: 'archived' };
  if (!map[a]) throw new AppError_('BAD_REQUEST', 'Aksi tidak dikenal.');
  var reason = cleanText_(payload.reason, 300);
  if (a === 'reject' && !reason) throw new AppError_('BAD_REQUEST', 'Tulis alasan penolakan agar pengirim bisa memperbaiki.');
  var row = withLock_(function () {
    var o = findOne_('opportunities', 'opp_id', String(payload.id || ''));
    if (!o) throw new AppError_('NOT_FOUND', 'Info tidak ditemukan.');
    return update_('opportunities', o._row, { status: map[a], reject_reason: a === 'reject' ? reason : '', reviewed_by: user.email, reviewed_at: nowIso_(), updated_at: nowIso_() });
  });
  try {
    if (a === 'approve') pushNotify_(row.user_id, 'Info kamu sudah tayang', row.title, '/#/peluang/' + row.opp_id);
    if (a === 'reject') pushNotify_(row.user_id, 'Info belum bisa ditayangkan', reason, '/#/peluang/unggah?id=' + row.opp_id);
  } catch (e) { /* abaikan */ }
  audit_(user, 'opp_' + a, row.opp_id, { reason: reason });
  return { item: oppView_(row, true) };
}

/** adminReviewResearch (portal.manage): { id, action: approve|reject|close|markpaid, reason? } */
function handleAdminReviewResearch_(payload, user) {
  requirePerm_(user, 'portal.manage');
  var a = String(payload.action || '');
  var reason = cleanText_(payload.reason, 300);
  if (a === 'reject' && !reason) throw new AppError_('BAD_REQUEST', 'Tulis alasan penolakan agar peneliti bisa memperbaiki.');
  var row = withLock_(function () {
    var p = findOne_('research_posts', 'post_id', String(payload.id || ''));
    if (!p) throw new AppError_('NOT_FOUND', 'Data tidak ditemukan.');
    var patch = { reviewed_by: user.email, reviewed_at: nowIso_(), updated_at: nowIso_() };
    if (a === 'approve') { if (!p.paid_at && toNum_(p.price) > 0) throw new AppError_('BAD_REQUEST', 'Belum dibayar. Tandai lunas dulu bila sudah transfer manual.'); patch.status = 'approved'; patch.reject_reason = ''; }
    else if (a === 'reject') { patch.status = 'rejected'; patch.reject_reason = reason; }
    else if (a === 'close') patch.status = 'closed';
    else if (a === 'markpaid') { patch.status = p.status === 'menunggu_pembayaran' ? 'pending' : p.status; patch.paid_at = p.paid_at || nowIso_(); }
    else throw new AppError_('BAD_REQUEST', 'Aksi tidak dikenal.');
    return update_('research_posts', p._row, patch);
  });
  try {
    if (a === 'approve') pushNotify_(row.user_id, 'Kebutuhan penelitian tayang', row.title, '/#/riset');
    if (a === 'reject') pushNotify_(row.user_id, 'Kebutuhan penelitian perlu diperbaiki', reason, '/#/riset/pasang?id=' + row.post_id);
  } catch (e) { /* abaikan */ }
  audit_(user, 'research_' + a, row.post_id, { reason: reason });
  return { item: researchView_(row, true) };
}

/** adminRewardPayout (finance.edit): { payoutId, action: paid|reject, paidVia?, refNo?, note? } — pencairan hadiah. */
function handleAdminRewardPayout_(payload, user) {
  requirePerm_(user, 'finance.edit');
  return handleAdminPayoutAction_(payload, user);
}

/* ======================================================================== */
/* Setup                                                                    */
/* ======================================================================== */

/**
 * setupPortal: jalankan sekali dari editor Apps Script setelah memperbarui kode (setupSheets juga memanggilnya).
 * Menambah sheet baru, produk RISET-* (harga pasang kebutuhan penelitian), dan isi awal fitur (bila sheet portal_items kosong).
 */
function setupPortal() {
  var now = nowIso_();
  var added = 0;
  [['RISET-RESPONDEN', 'Pasang kebutuhan responden (per upload)'], ['RISET-INFORMAN', 'Pasang kebutuhan informan (per upload)'], ['RISET-FGD', 'Pasang kebutuhan peserta FGD (per upload)']].forEach(function (r, i) {
    if (findOne_('products', 'code', r[0])) return;
    insert_('products', { code: r[0], module: 'riset', name: r[1], description: 'Ditagih dari halaman Pasang Kebutuhan Penelitian.', type: 'item', billing: 'in_app', price: 10000,
      price_before: '', duration_days: 0, grants_json: '[]', mayar_product_id: '', mayar_tier_id: '', mayar_link: '', badge: '', status: 'active', order: 900 + i, qty_max: 1, created_at: now, updated_at: now });
    added++;
  });
  clearCatalogCache_();
  var seeded = 0;
  if (!readAll_('portal_items').length) {
    var rows = portalSeedItems_().map(function (it, i) {
      return {
        item_id: 'itm_' + ('000' + (i + 1)).slice(-4), feature: it.f, category: it.cat || '', name: it.n, subtitle: it.sub || '', description: it.d || '',
        price: it.p || '', price_unit: it.u || '', price_label: it.pl || '', badge: it.b || '', tags: (it.tags || []).join(','), bullets: (it.bl || []).join('\n'),
        illus: it.i || '', image_url: '', tone: it.t || '', action: it.a || 'wa', link: it.l || '', cta: it.c || '', wa_text: '', location: it.loc || '',
        mode: (it.m || []).join(','), starts_at: '', ends_at: '', featured: it.ft ? 'ya' : '', status: 'active', order: i + 1, created_at: now, updated_at: now
      };
    });
    insertMany_('portal_items', rows);
    seeded = rows.length;
  }
  clearPortalCache_();
  Logger.log('Portal siap: ' + added + ' produk riset baru, ' + seeded + ' item fitur awal.');
  return { products: added, items: seeded };
}
