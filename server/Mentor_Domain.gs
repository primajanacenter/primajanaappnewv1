/**
 * Mentor_Domain.gs — mentor, pencocokan 30 detik, pesanan, sesi chat/video (diporting dari Primajana Mentor).
 */


/* ===================== MENTOR ===================== */

const MENTOR_TEXT_FIELDS = {
  headline: 120, bio: 2000, education: 1500, experience: 2000, achievements: 1500, skills: 500,
  languages: 120, city: 60, linkedin: 200, docUrl: 500, bankName: 60, bankAccount: 40, bankHolder: 80, npwp: 30,
};

function api_registerMentor(d, user) {
  const s = settings_();
  const auto = bool_(s.mentor_auto_approve);
  if (T_('Mentors').get(user.id)) fail_('Anda sudah terdaftar sebagai mentor.');
  const m = { userId: user.id, isOnline: false, availability: defaultAvailability_(), verified: false,
    ratingAvg: 0, ratingCount: 0, sessionsDone: 0, offered: 0, accepted: 0, rejected: 0, missed: 0,
    consecutiveMissed: 0, totalResponseMs: 0, approvedAt: auto ? nowIso_() : '', updatedAt: nowIso_() };
  Object.assign(m, mentorPatch_(d));
  if (!m.categories) fail_('Pilih minimal satu bidang mentoring.');
  if (!m.services) m.services = 'chat,video';
  T_('Mentors').insert(m);
  const row = findOne_('users', 'user_id', user.id);
  update_('users', row._row, { role: 'mentor', mentor_status: auto ? 'active' : 'pending', phone: d.phone ? str_(d.phone, 20) : row.phone });
  admins_().forEach(a => notify_(a.id, 'Pendaftaran mentor baru', user.name + (auto ? ' (langsung aktif)' : ' menunggu verifikasi'), '#/a/mentors'));
  return { user: mtPublicUser_(T_('Users').get(user.id)), pending: !auto };
}

function defaultAvailability_() {
  const w = [['09:00', '12:00'], ['13:00', '17:00']];
  return JSON.stringify({ '1': w, '2': w, '3': w, '4': w, '5': w, '6': [], '7': [] });
}

function mentorPatch_(d) {
  const p = {};
  Object.keys(MENTOR_TEXT_FIELDS).forEach(k => { if (d[k] !== undefined) p[k] = str_(d[k], MENTOR_TEXT_FIELDS[k]); });
  if (d.yearsExp !== undefined) p.yearsExp = Math.max(0, Math.min(60, Math.round(num_(d.yearsExp))));
  if (d.categories !== undefined) {
    const valid = categories_(false).map(c => c.id);
    const arr = (Array.isArray(d.categories) ? d.categories : list_(d.categories)).filter(c => valid.indexOf(c) >= 0);
    p.categories = arr.join(',');
  }
  if (d.services !== undefined) {
    const arr = (Array.isArray(d.services) ? d.services : list_(d.services)).filter(x => x === 'chat' || x === 'video');
    if (!arr.length) fail_('Pilih minimal satu layanan (chat atau video).');
    p.services = arr.join(',');
  }
  if (p.bankAccount && !/^[0-9 \-]{5,40}$/.test(p.bankAccount)) fail_('Nomor rekening hanya boleh angka.');
  return p;
}

function api_getMyMentorProfile(d, user) {
  return mentorPublic_(T_('Mentors').get(user.id), user, true);
}

function api_updateMentorProfile(d, user) {
  const m = T_('Mentors').get(user.id);
  if (!m) fail_('Profil mentor tidak ditemukan.');
  const p = mentorPatch_(d);
  if (p.categories === '') fail_('Pilih minimal satu bidang mentoring.');
  p.updatedAt = nowIso_();
  T_('Mentors').update(m, p);
  const up = {};
  if (d.name) up.name = str_(d.name, 80);
  if (d.phone !== undefined) up.phone = str_(d.phone, 20);
  if (d.photoUrl !== undefined) up.photoUrl = str_(d.photoUrl, 500);
  if (Object.keys(up).length) T_('Users').update(user, up);
  return mentorPublic_(m, user, true);
}

function api_setAvailability(d, user) {
  const m = T_('Mentors').get(user.id);
  const av = {};
  for (let day = 1; day <= 7; day++) {
    const wins = (d.availability && d.availability[day]) || [];
    av[day] = wins
      .filter(w => Array.isArray(w) && /^\d\d:\d\d$/.test(w[0]) && /^\d\d:\d\d$/.test(w[1]) && w[1] > w[0])
      .slice(0, 6)
      .sort((a, b) => a[0] < b[0] ? -1 : 1);
  }
  T_('Mentors').update(m, { availability: JSON.stringify(av), updatedAt: nowIso_() });
  return av;
}

function api_setOnline(d, user) {
  if (user.status !== 'active') fail_('Akun mentor Anda belum diverifikasi admin.');
  const m = T_('Mentors').get(user.id);
  const on = bool_(d.online);
  T_('Mentors').update(m, { isOnline: on, consecutiveMissed: on ? 0 : m.consecutiveMissed, lastSeen: nowIso_(), updatedAt: nowIso_() });
  touchSeen_(user.id);
  return { online: on };
}

function touchSeen_(uid) { CacheService.getScriptCache().put('seen_' + uid, String(Date.now()), 3600); }
function lastSeenMs_(m) {
  const c = CacheService.getScriptCache().get('seen_' + m.userId);
  return Math.max(num_(c), ms_(m.lastSeen));
}
function isOnline_(m) { return bool_(m.isOnline) && Date.now() - lastSeenMs_(m) < 90 * 1000; }

function mentorStats_(m) {
  const offered = num_(m.offered), accepted = num_(m.accepted);
  return {
    acceptanceRate: offered ? Math.round(accepted / offered * 100) : null,
    avgResponseSec: accepted ? Math.round(num_(m.totalResponseMs) / accepted / 1000) : null,
  };
}

/** Data mentor untuk ditampilkan. private=true menyertakan data rekening & jadwal mentah. */
function mentorPublic_(m, u, priv) {
  if (!m || !u) return null;
  const r = {
    id: u.id, name: u.name, photoUrl: u.photoUrl, status: u.status,
    headline: m.headline, bio: m.bio, categories: list_(m.categories), services: list_(m.services),
    education: m.education, experience: m.experience, achievements: m.achievements, skills: m.skills,
    languages: m.languages, city: m.city, yearsExp: num_(m.yearsExp), linkedin: m.linkedin,
    verified: bool_(m.verified), online: isOnline_(m),
    ratingAvg: Math.round(num_(m.ratingAvg) * 10) / 10, ratingCount: num_(m.ratingCount), sessionsDone: num_(m.sessionsDone),
    availability: parseJson_(m.availability, {}),
  };
  Object.assign(r, mentorStats_(m));
  if (priv) Object.assign(r, {
    email: u.email, phone: u.phone, docUrl: m.docUrl, bankName: m.bankName, bankAccount: m.bankAccount,
    bankHolder: m.bankHolder, npwp: m.npwp, isOnlineFlag: bool_(m.isOnline),
    offered: num_(m.offered), accepted: num_(m.accepted), rejected: num_(m.rejected), missed: num_(m.missed),
  });
  return r;
}

function activeMentors_() {
  const users = {};
  T_('Users').filter(u => u.role === 'mentor').forEach(u => { users[u.id] = u; });
  return T_('Mentors').filter(m => users[m.userId] && users[m.userId].status === 'active')
    .map(m => ({ m: m, u: users[m.userId] }));
}

function api_listMentors(d) {
  let arr = activeMentors_().map(x => mentorPublic_(x.m, x.u, false));
  if (d.category) arr = arr.filter(m => m.categories.indexOf(d.category) >= 0);
  if (d.type) arr = arr.filter(m => m.services.indexOf(d.type) >= 0);
  if (d.onlineOnly) arr = arr.filter(m => m.online);
  if (d.q) { const q = String(d.q).toLowerCase(); arr = arr.filter(m => (m.name + ' ' + m.headline + ' ' + m.skills).toLowerCase().indexOf(q) >= 0); }
  arr.sort((a, b) => (b.online - a.online) || (effRating_(b) - effRating_(a)) || (b.sessionsDone - a.sessionsDone));
  arr.forEach(m => { delete m.availability; delete m.bio; delete m.education; delete m.experience; delete m.achievements; });
  return arr;
}

function api_getMentor(d) {
  const u = T_('Users').get(d.id);
  if (!u || u.role !== 'mentor' || u.status !== 'active') fail_('Mentor tidak ditemukan.');
  const prof = mentorPublic_(T_('Mentors').get(u.id), u, false);
  const clients = {};
  T_('Users').rows().forEach(x => { clients[x.id] = x.name; });
  prof.reviews = T_('Orders').filter(o => o.mentorId === u.id && num_(o.rating) > 0)
    .sort((a, b) => ms_(b.ratedAt) - ms_(a.ratedAt)).slice(0, 30)
    .map(o => ({ rating: num_(o.rating), review: o.review, at: o.ratedAt, type: o.type, by: mtMaskName_(clients[o.clientId] || 'Klien') }));
  return prof;
}

function mtMaskName_(n) { return String(n).split(' ').map(w => w[0] + (w.length > 2 ? '***' : '*')).join(' '); }
function effRating_(m) { const c = num_(m.ratingCount); return c ? num_(m.ratingAvg) : 4.5; }

/* ===================== KETERSEDIAAN & MATCHING ===================== */

function inAvailability_(m, startMs, minutes) {
  const tz = settings_().timezone || 'Asia/Makassar';
  const av = parseJson_(m.availability, {});
  const s = new Date(startMs), e = new Date(startMs + minutes * 60000);
  const day = Utilities.formatDate(s, tz, 'u');
  if (Utilities.formatDate(e, tz, 'u') !== day && Utilities.formatDate(e, tz, 'HH:mm') !== '00:00') return false;
  const st = Utilities.formatDate(s, tz, 'HH:mm');
  let en = Utilities.formatDate(e, tz, 'HH:mm'); if (en === '00:00') en = '24:00';
  return (av[day] || []).some(w => st >= w[0] && en <= w[1]);
}

/** Apakah mentor punya pesanan lain yang bentrok di rentang waktu [startMs, endMs). */
function hasConflict_(mentorId, startMs, endMs, exceptOrderId, orders) {
  return orders.some(o => {
    if (o.id === exceptOrderId) return false;
    if (o.status === 'OFFERED' && o.currentMentorId === mentorId) {
      const s = o.mode === 'scheduled' ? ms_(o.scheduledAt) : Date.now();
      return s < endMs && s + sessionMs_() > startMs;
    }
    if ((o.status === 'ACCEPTED' || o.status === 'ACTIVE') && o.mentorId === mentorId) {
      return ms_(o.startAt) < endMs && ms_(o.endAt) > startMs;
    }
    return false;
  });
}

function sessionMs_() { return num_(settings_().session_minutes || 60) * 60000; }

/**
 * Daftar mentor kandidat untuk sebuah pesanan, sudah diurutkan:
 * 1) mentor pilihan klien (hanya pada percobaan pertama), 2) rating tertinggi,
 * 3) tingkat penerimaan tertinggi, 4) paling sedikit sesi hari ini (pemerataan).
 */
function candidates_(o) {
  const tried = list_(o.tried);
  const orders = T_('Orders').rows();
  const startMs = o.mode === 'scheduled' ? ms_(o.scheduledAt) : Date.now();
  const endMs = startMs + sessionMs_();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const todayCount = {};
  orders.forEach(x => { if (x.mentorId && ms_(x.acceptedAt) >= today.getTime()) todayCount[x.mentorId] = (todayCount[x.mentorId] || 0) + 1; });

  let arr = activeMentors_().filter(x => {
    const m = x.m;
    if (m.userId === o.clientId || tried.indexOf(m.userId) >= 0) return false;
    if (list_(m.services).indexOf(o.type) < 0) return false;
    if (o.categoryId && list_(m.categories).indexOf(o.categoryId) < 0) return false;
    if (o.mode === 'instant' && !isOnline_(m)) return false;
    if (o.mode === 'scheduled' && !inAvailability_(m, startMs, num_(settings_().session_minutes))) return false;
    return !hasConflict_(m.userId, startMs, endMs, o.id, orders);
  });
  arr.sort((a, b) => {
    const ra = effRating_(a.m), rb = effRating_(b.m);
    if (rb !== ra) return rb - ra;
    const aa = mentorStats_(a.m).acceptanceRate, ab = mentorStats_(b.m).acceptanceRate;
    if ((ab == null ? 80 : ab) !== (aa == null ? 80 : aa)) return (ab == null ? 80 : ab) - (aa == null ? 80 : aa);
    return (todayCount[a.m.userId] || 0) - (todayCount[b.m.userId] || 0);
  });
  if (!tried.length && o.preferredMentorId) {
    const i = arr.findIndex(x => x.m.userId === o.preferredMentorId);
    if (i > 0) arr.unshift(arr.splice(i, 1)[0]);
  }
  return arr;
}

/** Mentor yang bisa dipilih klien untuk layanan/slot tertentu (dipakai di halaman pemesanan). */
function api_availableMentors(d) {
  const type = d.type === 'video' ? 'video' : 'chat';
  const mode = d.mode === 'scheduled' ? 'scheduled' : 'instant';
  const o = { id: '_', clientId: '', type: type, mode: mode, categoryId: str_(d.category), scheduledAt: str_(d.scheduledAt), tried: '' };
  if (mode === 'scheduled' && !ms_(o.scheduledAt)) fail_('Pilih tanggal dan jam.');
  return candidates_(o).map(x => {
    const p = mentorPublic_(x.m, x.u, false);
    delete p.availability; delete p.bio; delete p.education; delete p.experience; delete p.achievements;
    return p;
  });
}

/** Tawarkan pesanan ke mentor berikutnya; jika habis percobaan → pesanan gagal & kredit dikembalikan. */
function offerNext_(o) {
  const s = settings_();
  if (num_(o.attempts) >= num_(s.max_attempts || 3)) return failOrder_(o, 'Belum ada mentor yang merespons. Kredit Anda sudah dikembalikan.');
  const cands = candidates_(o);
  if (!cands.length) {
    return failOrder_(o, num_(o.attempts) ? 'Tidak ada mentor lain yang tersedia saat ini. Kredit Anda sudah dikembalikan.'
      : 'Belum ada mentor yang tersedia untuk pilihan ini. Kredit Anda sudah dikembalikan.');
  }
  const m = cands[0].m;
  T_('Orders').update(o, {
    status: 'OFFERED', currentMentorId: m.userId, offerAt: nowIso_(), attempts: num_(o.attempts) + 1,
    tried: list_(o.tried).concat([m.userId]).join(','), updatedAt: nowIso_(),
  });
  T_('Mentors').update(m, { offered: num_(m.offered) + 1 });
  const when = o.mode === 'scheduled' ? 'Jadwal ' + fmtLocal_(o.scheduledAt) : 'Untuk sekarang';
  notify_(m.userId, 'Permintaan konsultasi ' + (o.type === 'video' ? 'video call' : 'chat') + ' baru',
    when + '. Terima dalam ' + num_(s.offer_timeout_sec) + ' detik', '#/m/home', { urgent: true, orderId: o.id });
  return o;
}

function failOrder_(o, reason) {
  T_('Orders').update(o, { status: 'FAILED', currentMentorId: '', failReason: reason, updatedAt: nowIso_() });
  addCredit_(o.clientId, o.type, 1, 'REFUND', o.id, 'Pesanan tidak mendapat mentor');
  notify_(o.clientId, 'Mentor belum ditemukan', reason, '#/orders');
  return o;
}

function fmtLocal_(iso) {
  return Utilities.formatDate(new Date(ms_(iso)), settings_().timezone || 'Asia/Makassar', 'dd MMM yyyy HH:mm') + ' WITA';
}

/* ===================== PESANAN ===================== */

function api_createOrder(d, user) {
  const s = settings_();
  const type = d.type === 'video' ? 'video' : d.type === 'chat' ? 'chat' : fail_('Pilih jenis layanan.');
  const mode = d.mode === 'scheduled' ? 'scheduled' : 'instant';
  const topic = str_(d.topic, 1000);
  if (topic.length < 10) fail_('Ceritakan kebutuhan Anda minimal 10 karakter agar mentor bisa bersiap.');
  let scheduledAt = '';
  if (mode === 'scheduled') {
    const t = ms_(d.scheduledAt);
    if (!t) fail_('Pilih tanggal dan jam sesi.');
    if (t < Date.now() + 30 * 60000) fail_('Jadwal minimal 30 menit dari sekarang.');
    if (t > Date.now() + 30 * 864e5) fail_('Jadwal maksimal 30 hari ke depan.');
    scheduledAt = new Date(t).toISOString();
  }
  const open = T_('Orders').filter(o => o.clientId === user.id && ['SEARCHING', 'OFFERED'].indexOf(o.status) >= 0);
  if (open.length) fail_('Anda masih punya pesanan yang sedang mencari mentor.');
  const bal = creditBalance_(user.id);
  if (bal[type] < 1) fail_('Kredit ' + type + ' Anda habis. Silakan beli paket terlebih dahulu.', 'NO_CREDIT');

  const o = T_('Orders').insert({
    id: id_('O'), clientId: user.id, type: type, categoryId: str_(d.category, 40), mode: mode, scheduledAt: scheduledAt,
    topic: topic, preferredMentorId: str_(d.mentorId, 40), status: 'SEARCHING', attempts: 0, tried: '',
    price: price_(type), reminded: false, createdAt: nowIso_(), updatedAt: nowIso_(),
  });
  addCredit_(user.id, type, -1, 'ORDER', o.id, 'Dipakai untuk pesanan');
  offerNext_(o);
  return orderView_(o, user);
}

function api_respondOffer(d, user) {
  const o = T_('Orders').get(d.orderId);
  if (!o || o.status !== 'OFFERED' || o.currentMentorId !== user.id) fail_('Permintaan ini sudah tidak berlaku.', 'EXPIRED');
  const s = settings_();
  const elapsed = Date.now() - ms_(o.offerAt);
  const m = T_('Mentors').get(user.id);
  if (elapsed > (num_(s.offer_timeout_sec) + 3) * 1000) {
    processTimeouts_();
    fail_('Waktu merespons sudah habis. Permintaan dialihkan ke mentor lain.', 'EXPIRED');
  }
  if (!bool_(d.accept)) {
    T_('Mentors').update(m, { rejected: num_(m.rejected) + 1, consecutiveMissed: 0 });
    offerNext_(o);
    return { accepted: false };
  }
  T_('Mentors').update(m, { accepted: num_(m.accepted) + 1, totalResponseMs: num_(m.totalResponseMs) + elapsed, consecutiveMissed: 0 });
  const now = Date.now();
  const start = o.mode === 'scheduled' ? ms_(o.scheduledAt) : now;
  T_('Orders').update(o, {
    mentorId: user.id, currentMentorId: '', acceptedAt: nowIso_(),
    status: o.mode === 'scheduled' ? 'ACCEPTED' : 'ACTIVE',
    startAt: new Date(start).toISOString(), endAt: new Date(start + sessionMs_()).toISOString(), updatedAt: nowIso_(),
  });
  if (o.mode === 'instant') {
    sysMsg_(o.id, 'Sesi dimulai. Mentor ' + user.name + ' sudah bergabung. Durasi ' + num_(s.session_minutes) + ' menit.');
    notify_(o.clientId, 'Mentor ditemukan', user.name + ' menerima konsultasi Anda. Sesi dimulai sekarang.', '#/session/' + o.id, { urgent: true });
  } else {
    sysMsg_(o.id, 'Jadwal dikonfirmasi oleh ' + user.name + ' untuk ' + fmtLocal_(o.scheduledAt) + '.');
    notify_(o.clientId, 'Jadwal dikonfirmasi', user.name + ' akan menemani Anda pada ' + fmtLocal_(o.scheduledAt), '#/orders');
  }
  return { accepted: true, order: orderView_(o, user) };
}

/** Diproses saat ada permintaan masuk (dibatasi tiap 3 detik) dan oleh trigger tiap menit. */
function processTimeouts_() {
  const s = settings_();
  const limit = num_(s.offer_timeout_sec || 30) * 1000;
  const now = Date.now();
  T_('Orders').filter(o => o.status === 'OFFERED' && now - ms_(o.offerAt) > limit).forEach(o => {
    const m = T_('Mentors').get(o.currentMentorId);
    if (m) {
      const cm = num_(m.consecutiveMissed) + 1;
      const patch = { missed: num_(m.missed) + 1, consecutiveMissed: cm };
      if (cm >= 2 && bool_(m.isOnline)) {
        patch.isOnline = false;
        notify_(m.userId, 'Status Anda diubah ke Offline', 'Anda melewatkan 2 permintaan berturut-turut. Aktifkan lagi saat siap.', '#/m/home');
      } else {
        notify_(m.userId, 'Permintaan terlewat', 'Permintaan konsultasi dialihkan ke mentor lain.', '#/m/home');
      }
      T_('Mentors').update(m, patch);
    }
    offerNext_(o);
  });
  // Sesi terjadwal yang sudah tiba waktunya → aktif
  T_('Orders').filter(o => o.status === 'ACCEPTED' && ms_(o.startAt) <= now).forEach(o => {
    T_('Orders').update(o, { status: 'ACTIVE', updatedAt: nowIso_() });
    sysMsg_(o.id, 'Sesi terjadwal dimulai sekarang.');
    notify_(o.clientId, 'Sesi Anda dimulai', 'Buka aplikasi untuk mulai konsultasi.', '#/session/' + o.id, { urgent: true });
    notify_(o.mentorId, 'Sesi Anda dimulai', 'Klien menunggu di ruang konsultasi.', '#/session/' + o.id, { urgent: true });
  });
  // Pengingat 10 menit sebelum sesi terjadwal
  T_('Orders').filter(o => o.status === 'ACCEPTED' && !bool_(o.reminded) && ms_(o.startAt) - now <= 10 * 60000).forEach(o => {
    T_('Orders').update(o, { reminded: true });
    notify_(o.clientId, 'Sesi dimulai 10 menit lagi', 'Siapkan pertanyaan Anda.', '#/orders');
    notify_(o.mentorId, 'Sesi dimulai 10 menit lagi', 'Topik: ' + str_(o.topic, 80), '#/m/orders');
  });
  // Sesi yang melewati batas waktu → selesai otomatis
  T_('Orders').filter(o => o.status === 'ACTIVE' && ms_(o.endAt) <= now).forEach(o => completeOrder_(o, 'system'));
}

function maybeProcessTimeouts_() {
  const c = CacheService.getScriptCache();
  if (c.get('tmo_run')) return;
  c.put('tmo_run', '1', 3);
  processTimeouts_();
}

function completeOrder_(o, by) {
  const s = settings_();
  const price = num_(o.price);
  const mentorShare = Math.round(price * num_(s.mentor_share_pct) / 100);
  T_('Orders').update(o, {
    status: 'COMPLETED', completedAt: nowIso_(), endedBy: by, mentorShare: mentorShare,
    platformShare: price - mentorShare, updatedAt: nowIso_(),
  });
  T_('MentorLedger').insert({ id: id_('L'), mentorId: o.mentorId, kind: 'EARNING', amount: mentorShare, refId: o.id,
    note: 'Honor sesi ' + o.type + ' (' + num_(s.mentor_share_pct) + '%)', createdAt: nowIso_() });
  const m = T_('Mentors').get(o.mentorId);
  if (m) T_('Mentors').update(m, { sessionsDone: num_(m.sessionsDone) + 1 });
  sysMsg_(o.id, 'Sesi selesai.');
  notify_(o.clientId, 'Sesi selesai', 'Beri penilaian untuk mentor Anda.', '#/session/' + o.id);
  notify_(o.mentorId, 'Sesi selesai', 'Honor ' + mtRupiah_(mentorShare) + ' masuk ke saldo Anda.', '#/m/wallet');
  return o;
}

function mtRupiah_(n) { return 'Rp' + String(Math.round(num_(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

function api_cancelOrder(d, user) {
  const o = T_('Orders').get(d.orderId);
  if (!o) fail_('Pesanan tidak ditemukan.');
  const s = settings_();
  const hoursLeft = (ms_(o.startAt || o.scheduledAt) - Date.now()) / 36e5;
  if (user.role === 'client') {
    if (o.clientId !== user.id) fail_('Pesanan tidak ditemukan.');
    if (o.status === 'SEARCHING' || o.status === 'OFFERED') {
      // boleh dibatalkan kapan saja selama belum diterima
    } else if (o.status === 'ACCEPTED') {
      if (hoursLeft < num_(s.cancel_hours_before)) fail_('Pembatalan hanya bisa paling lambat ' + s.cancel_hours_before + ' jam sebelum sesi.');
      notify_(o.mentorId, 'Jadwal dibatalkan klien', fmtLocal_(o.startAt), '#/m/orders');
    } else fail_('Pesanan ini tidak bisa dibatalkan.');
    T_('Orders').update(o, { status: 'CANCELLED', currentMentorId: '', failReason: 'Dibatalkan klien', updatedAt: nowIso_() });
    addCredit_(o.clientId, o.type, 1, 'REFUND', o.id, 'Pesanan dibatalkan');
    return orderView_(o, user);
  }
  // mentor membatalkan jadwal yang sudah diterima → dicarikan mentor lain
  if (o.mentorId !== user.id || o.status !== 'ACCEPTED') fail_('Pesanan ini tidak bisa dibatalkan.');
  if (hoursLeft < num_(s.cancel_hours_before)) fail_('Pembatalan oleh mentor paling lambat ' + s.cancel_hours_before + ' jam sebelum sesi. Hubungi admin.');
  T_('Orders').update(o, { status: 'SEARCHING', mentorId: '', acceptedAt: '', startAt: '', endAt: '', updatedAt: nowIso_() });
  sysMsg_(o.id, 'Mentor sebelumnya berhalangan. Sistem mencarikan mentor pengganti.');
  notify_(o.clientId, 'Mentor berhalangan', 'Kami sedang mencarikan mentor pengganti untuk jadwal Anda.', '#/orders');
  offerNext_(o);
  return true;
}

function api_rateOrder(d, user) {
  const o = T_('Orders').get(d.orderId);
  if (!o || o.clientId !== user.id || o.status !== 'COMPLETED') fail_('Pesanan tidak bisa dinilai.');
  if (num_(o.rating)) fail_('Anda sudah memberi penilaian.');
  const r = Math.round(num_(d.rating));
  if (r < 1 || r > 5) fail_('Pilih 1 sampai 5 bintang.');
  T_('Orders').update(o, { rating: r, review: str_(d.review, 1000), ratedAt: nowIso_() });
  const m = T_('Mentors').get(o.mentorId);
  const c = num_(m.ratingCount);
  T_('Mentors').update(m, { ratingAvg: Math.round((num_(m.ratingAvg) * c + r) / (c + 1) * 100) / 100, ratingCount: c + 1 });
  notify_(o.mentorId, 'Ulasan baru: ' + r + ' dari 5', str_(d.review, 80) || 'Klien memberi penilaian.', '#/m/orders');
  return true;
}

function orderForUser_(orderId, user) {
  const o = T_('Orders').get(orderId);
  if (!o) fail_('Pesanan tidak ditemukan.');
  if (user.role !== 'admin' && o.clientId !== user.id && o.mentorId !== user.id && o.currentMentorId !== user.id) fail_('Pesanan tidak ditemukan.');
  return o;
}

function orderView_(o, viewer) {
  const s = settings_();
  const client = T_('Users').get(o.clientId);
  const mentorU = o.mentorId ? T_('Users').get(o.mentorId) : null;
  const mentorM = o.mentorId ? T_('Mentors').get(o.mentorId) : null;
  const cat = T_('Categories').get(o.categoryId);
  const v = {
    id: o.id, type: o.type, mode: o.mode, scheduledAt: o.scheduledAt, topic: o.topic, status: o.status,
    category: cat ? cat.name : '', attempts: num_(o.attempts), maxAttempts: num_(s.max_attempts),
    offerAt: o.offerAt, offerTimeoutSec: num_(s.offer_timeout_sec), startAt: o.startAt, endAt: o.endAt,
    completedAt: o.completedAt, price: num_(o.price), rating: num_(o.rating), review: o.review,
    failReason: o.failReason, createdAt: o.createdAt, serverTime: nowIso_(),
    client: client ? { id: client.id, name: client.name, photoUrl: client.photoUrl } : null,
    mentor: mentorU ? { id: mentorU.id, name: mentorU.name, photoUrl: mentorU.photoUrl, headline: mentorM ? mentorM.headline : '',
      ratingAvg: mentorM ? Math.round(num_(mentorM.ratingAvg) * 10) / 10 : 0 } : null,
  };
  if (viewer && (viewer.role === 'mentor' || viewer.role === 'admin')) {
    v.mentorShare = num_(o.mentorShare) || Math.round(num_(o.price) * num_(s.mentor_share_pct) / 100);
  }
  if (viewer && viewer.role === 'admin') Object.assign(v, { platformShare: num_(o.platformShare), tried: o.tried, endedBy: o.endedBy });
  return v;
}

function api_getOrder(d, user) { return orderView_(orderForUser_(d.orderId, user), user); }

function api_myOrders(d, user) {
  const key = user.role === 'mentor' ? 'mentorId' : 'clientId';
  return T_('Orders').filter(o => o[key] === user.id)
    .sort((a, b) => ms_(b.createdAt) - ms_(a.createdAt)).slice(0, 100)
    .map(o => orderView_(o, user));
}

/* ===================== SESI: CHAT & VIDEO ===================== */

function sysMsg_(orderId, text) {
  insertMsg_({ id: id_('C'), orderId: orderId, senderId: 'system', kind: 'system', text: text, createdAt: nowIso_() });
}
function insertMsg_(msg) {
  T_('Messages').insert(msg);
  CacheService.getScriptCache().put('mts_' + msg.orderId, String(ms_(msg.createdAt)), 21600);
}

function api_sendMessage(d, user) {
  const o = orderForUser_(d.orderId, user);
  if (o.status !== 'ACTIVE') fail_('Chat hanya bisa dipakai saat sesi berlangsung.');
  if (user.role === 'admin') fail_('Admin tidak dapat mengirim pesan di sesi.');
  const text = str_(d.text, 4000);
  const fileUrl = str_(d.fileUrl, 500);
  if (!text && !fileUrl) fail_('Pesan kosong.');
  if (fileUrl && !/^https:\/\/(drive\.google\.com|lh3\.googleusercontent\.com)\//.test(fileUrl)) fail_('Lampiran tidak valid.');
  const msg = { id: id_('C'), orderId: o.id, senderId: user.id, kind: fileUrl ? 'file' : 'text', text: text,
    fileUrl: fileUrl, fileName: str_(d.fileName, 120), createdAt: nowIso_() };
  insertMsg_(msg);
  const other = user.id === o.clientId ? o.mentorId : o.clientId;
  if (!isRecentlyActive_(other)) notify_(other, 'Pesan baru dari ' + user.name, text ? text.slice(0, 80) : 'Mengirim lampiran', '#/session/' + o.id);
  return msgView_(msg);
}

function isRecentlyActive_(uid) {
  return Date.now() - num_(CacheService.getScriptCache().get('seen_' + uid)) < 15000;
}

function msgView_(m) {
  return { id: m.id, senderId: m.senderId, kind: m.kind, text: m.text, fileUrl: m.fileUrl, fileName: m.fileName, createdAt: m.createdAt };
}

/** Polling ruang sesi: pesan baru + status pesanan + sinyal video. */
function api_getMessages(d, user) {
  if (user.role === 'admin') fail_('Isi percakapan bersifat privat antara klien dan mentor.', 'FORBIDDEN');
  const o = orderForUser_(d.orderId, user);
  touchSeen_(user.id);
  const since = num_(d.since);
  const cache = CacheService.getScriptCache();
  const last = num_(cache.get('mts_' + o.id));
  let msgs = [];
  if (!since || !last || last > since) {
    msgs = T_('Messages').findBy('orderId', o.id)
      .filter(m => ms_(m.createdAt) > since)
      .sort((a, b) => ms_(a.createdAt) - ms_(b.createdAt))
      .map(msgView_);
  }
  if (o.status === 'ACTIVE' && ms_(o.endAt) <= Date.now()) {
    const lock = LockService.getScriptLock();
    if (lock.tryLock(5000)) { try { _resetMemo_(); const fresh = T_('Orders').get(o.id); if (fresh.status === 'ACTIVE') completeOrder_(fresh, 'system'); } finally { lock.releaseLock(); } }
  }
  const other = user.id === o.clientId ? o.mentorId : o.clientId;
  return {
    order: orderView_(T_('Orders').get(o.id) || o, user),
    messages: msgs,
    signal: o.type === 'video' ? getSignal_(o.id) : null,
    otherOnline: other ? isRecentlyActive_(other) : false,
  };
}

function api_endSession(d, user) {
  const o = orderForUser_(d.orderId, user);
  if (o.status !== 'ACTIVE') fail_('Sesi tidak sedang berlangsung.');
  if (user.role === 'admin') fail_('Gunakan menu admin.');
  completeOrder_(o, user.role);
  return orderView_(o, user);
}

/* Sinyal WebRTC (pertukaran SDP) disimpan sementara di CacheService — media video tidak lewat server. */
function getSignal_(orderId) {
  return parseJson_(CacheService.getScriptCache().get('sig_' + orderId), { ver: 0, offer: '', answer: '', answerVer: 0, restart: 0 });
}

function api_putSignal(d, user) {
  const o = orderForUser_(d.orderId, user);
  if (o.type !== 'video' || o.status !== 'ACTIVE') fail_('Video hanya tersedia saat sesi video berlangsung.');
  const sig = getSignal_(o.id);
  const sdp = String(d.sdp || '').slice(0, 60000); // jangan di-trim: SDP wajib diakhiri CRLF
  if (d.kind === 'offer' && user.id === o.clientId) {
    sig.ver = Math.max(num_(sig.ver) + 1, num_(d.ver));
    sig.offer = sdp; sig.answer = ''; sig.answerVer = 0;
  } else if (d.kind === 'answer' && user.id === o.mentorId) {
    if (num_(d.ver) !== num_(sig.ver)) fail_('Sinyal kedaluwarsa, coba sambung ulang.');
    sig.answer = sdp; sig.answerVer = num_(d.ver);
  } else if (d.kind === 'restart') {
    sig.restart = num_(sig.restart) + 1;
  } else fail_('Sinyal tidak valid.');
  CacheService.getScriptCache().put('sig_' + o.id, JSON.stringify(sig), 21600);
  return sig;
}

/* ===================== SINKRONISASI (polling utama aplikasi) ===================== */

function api_sync(d, user) {
  touchSeen_(user.id);
  maybeProcessTimeouts_();
  const since = num_(d.since);
  const inbox = handleGetInbox_({}, user._core);
  const r = {
    serverTime: nowIso_(),
    unread: inbox.unread,
    newNotifs: inbox.items.filter(n => ms_(n.createdAt) > since).reverse().slice(-5)
      .map(n => ({ title: n.title, body: n.body, link: String(n.link || '').replace(/^\/mentoring\//, ''), createdAt: n.createdAt })),
  };
  if (user.role === 'client' || user.role === 'admin') {
    r.credits = creditBalance_(user.id);
    r.openOrders = T_('Orders').filter(o => o.clientId === user.id && ['SEARCHING', 'OFFERED', 'ACCEPTED', 'ACTIVE'].indexOf(o.status) >= 0)
      .map(o => orderView_(o, user));
  } else if (user.role === 'mentor') {
    const m = T_('Mentors').get(user.id);
    if (m && bool_(m.isOnline) && Date.now() - ms_(m.lastSeen) > 10 * 60000) T_('Mentors').update(m, { lastSeen: nowIso_() });
    r.online = m ? bool_(m.isOnline) : false;
    r.status = user.status;
    r.offers = T_('Orders').filter(o => o.status === 'OFFERED' && o.currentMentorId === user.id).map(o => {
      const v = orderView_(o, user);
      v.secondsLeft = Math.max(0, Math.round((ms_(o.offerAt) + num_(settings_().offer_timeout_sec) * 1000 - Date.now()) / 1000));
      return v;
    });
    r.openOrders = T_('Orders').filter(o => o.mentorId === user.id && (o.status === 'ACCEPTED' || o.status === 'ACTIVE'))
      .sort((a, b) => ms_(a.startAt) - ms_(b.startAt)).map(o => orderView_(o, user));
  }
  if (user.role === 'admin') {
    r.pendingPayments = 0;
    r.pendingWithdrawals = T_('Withdrawals').filter(w => w.status === 'REQUESTED').length;
    r.pendingMentors = T_('Users').filter(u => u.role === 'mentor' && u.status === 'pending').length;
  }
  return r;
}

