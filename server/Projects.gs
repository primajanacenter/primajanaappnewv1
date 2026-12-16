/**
 * Projects.gs — manajemen proyek ala Trello/Asana untuk tim Primajana.
 *
 * Papan (board) berisi kolom (columns_json) dan kartu (card). Kartu bisa ditautkan ke order jasa
 * (link_type = "order"), sehingga memindah kartu order di papan "Order Jasa" otomatis mengubah status order
 * dan memberi tahu klien lewat push.
 *
 * Papan bawaan (dibuat setupSheets): Order Jasa, Konten & Produk, Penerbitan (Press), Pemasaran.
 */

var ORDER_BOARD_ID = 'order-jasa';
var ORDER_COLUMNS = [
  { id: 'baru', name: 'Baru' }, { id: 'dikerjakan', name: 'Dikerjakan' }, { id: 'revisi', name: 'Revisi' },
  { id: 'review', name: 'Review internal' }, { id: 'selesai', name: 'Selesai' }
];

function defaultBoards_() {
  return [
    { board_id: ORDER_BOARD_ID, name: 'Order Jasa', module: 'jasa', description: 'Order layanan yang sudah dibayar. Kartu dibuat otomatis.', columns_json: JSON.stringify(ORDER_COLUMNS), order: 1 },
    { board_id: 'konten-produk', name: 'Konten & Produk', module: 'umum', description: 'Produksi materi, soal, kelas, dan produk baru.',
      columns_json: JSON.stringify([{ id: 'ide', name: 'Ide' }, { id: 'rencana', name: 'Direncanakan' }, { id: 'produksi', name: 'Produksi' }, { id: 'review', name: 'Review' }, { id: 'terbit', name: 'Terbit' }]), order: 2 },
    { board_id: 'press', name: 'Penerbitan (Press)', module: 'press', description: 'Alur naskah sampai buku terbit.',
      columns_json: JSON.stringify([{ id: 'naskah', name: 'Naskah masuk' }, { id: 'editing', name: 'Editing' }, { id: 'layout', name: 'Layout & Cover' }, { id: 'isbn', name: 'ISBN' }, { id: 'terbit', name: 'Terbit' }]), order: 3 },
    { board_id: 'pemasaran', name: 'Pemasaran', module: 'umum', description: 'Kampanye, konten media sosial, promo.',
      columns_json: JSON.stringify([{ id: 'backlog', name: 'Backlog' }, { id: 'minggu-ini', name: 'Minggu ini' }, { id: 'jalan', name: 'Berjalan' }, { id: 'selesai', name: 'Selesai' }]), order: 4 }
  ];
}

function seedBoards_() {
  if (readAll_('boards').length) return 0;
  var now = nowIso_();
  defaultBoards_().forEach(function (b) { insert_('boards', Object.assign(b, { status: 'active', members: '', created_by: 'system', created_at: now })); });
  return 4;
}

function boardView_(b) {
  return { boardId: b.board_id, name: b.name, module: b.module, description: b.description, columns: parseJsonSafe_(b.columns_json, []), status: b.status || 'active', order: toNum_(b.order) || 99 };
}

function cardView_(c, users) {
  var a = users && c.assignee_id ? users[c.assignee_id] : null;
  return {
    cardId: c.card_id, boardId: c.board_id, column: c.column, title: c.title, description: c.description, assigneeId: c.assignee_id,
    assigneeName: a ? a.name || a.email : '', due: c.due ? String(isoOf_(c.due)).slice(0, 10) : '', labels: String(c.labels || '').split(',').filter(Boolean),
    priority: c.priority || 'normal', order: toNum_(c.order), checklist: parseJsonSafe_(c.checklist_json, []), linkType: c.link_type, linkId: c.link_id,
    status: c.status || 'open', createdAt: isoOf_(c.created_at), updatedAt: isoOf_(c.updated_at)
  };
}

function staffMap_() {
  var m = {};
  readAll_('users').forEach(function (u) {
    if (STAFF_ROLES.indexOf(String(u.role)) >= 0 || u.role === 'mentor' || superadminEmails_().indexOf(String(u.email).toLowerCase()) >= 0) m[u.user_id] = { name: u.name, email: u.email, role: u.role };
  });
  return m;
}

/** adminBoards (projects.manage): semua papan + kartu + daftar staf. */
function handleAdminBoards_(payload, user) {
  requirePerm_(user, 'projects.manage');
  var staff = staffMap_();
  var boards = readAll_('boards').filter(function (b) { return b.status !== 'archived'; }).map(boardView_).sort(function (a, b) { return a.order - b.order; });
  var bid = String(payload.boardId || (boards[0] && boards[0].boardId) || '');
  var cards = readAll_('cards').filter(function (c) { return c.board_id === bid && c.status !== 'archived'; }).map(function (c) { return cardView_(c, staff); })
    .sort(function (a, b) { return a.order - b.order; });
  var mine = payload.mine ? readAll_('cards').filter(function (c) { return c.assignee_id === user.userId && c.status !== 'archived'; }).map(function (c) { return cardView_(c, staff); }) : [];
  return {
    boards: boards, boardId: bid, cards: cards, myCards: mine,
    staff: Object.keys(staff).map(function (id) { return { userId: id, name: staff[id].name || staff[id].email, role: staff[id].role }; })
  };
}

/** adminSaveBoard (projects.manage): { board: { boardId?, name, module, description, columns:[{id,name}] } } */
function handleAdminSaveBoard_(payload, user) {
  requirePerm_(user, 'projects.manage');
  var d = payload.board || {};
  var cols = (d.columns || []).map(function (c) { return { id: cleanText_(c.id || c.name, 40).toLowerCase().replace(/[^a-z0-9-]/g, '-'), name: cleanText_(c.name, 40) }; }).filter(function (c) { return c.id && c.name; });
  if (!cleanText_(d.name, 80) || cols.length < 2) throw new AppError_('BAD_REQUEST', 'Isi nama papan dan minimal 2 kolom.');
  var id = withLock_(function () {
    var ex = d.boardId ? findOne_('boards', 'board_id', d.boardId) : null;
    var rec = { name: cleanText_(d.name, 80), module: MODULES[d.module] ? d.module : 'umum', description: cleanText_(d.description, 300), columns_json: JSON.stringify(cols), status: d.status === 'archived' ? 'archived' : 'active' };
    if (ex) { if (ex.board_id === ORDER_BOARD_ID) rec.columns_json = ex.columns_json; update_('boards', ex._row, rec); return ex.board_id; }
    var nid = 'b-' + Utilities.getUuid().slice(0, 8);
    insert_('boards', Object.assign(rec, { board_id: nid, order: 99, created_by: user.email, created_at: nowIso_() }));
    return nid;
  });
  audit_(user, 'save_board', id, d.name);
  return { boardId: id };
}

/** adminSaveCard (projects.manage): { card: {...} } */
function handleAdminSaveCard_(payload, user) {
  requirePerm_(user, 'projects.manage');
  var d = payload.card || {};
  var board = findOne_('boards', 'board_id', String(d.boardId || ''));
  if (!board) throw new AppError_('BAD_REQUEST', 'Papan tidak ditemukan.');
  var cols = parseJsonSafe_(board.columns_json, []).map(function (c) { return c.id; });
  var col = cols.indexOf(d.column) >= 0 ? d.column : cols[0];
  var rec = {
    board_id: board.board_id, column: col, title: cleanText_(d.title, 200), description: cleanLong_(d.description, 4000),
    assignee_id: cleanText_(d.assigneeId, 40), due: /^\d{4}-\d{2}-\d{2}$/.test(String(d.due || '')) ? d.due : '',
    labels: (d.labels || []).map(function (l) { return cleanText_(l, 24); }).join(','), priority: ['rendah', 'normal', 'tinggi', 'urgent'].indexOf(d.priority) >= 0 ? d.priority : 'normal',
    checklist_json: JSON.stringify((d.checklist || []).slice(0, 40).map(function (x) { return { text: cleanText_(x.text, 200), done: Boolean(x.done) }; })),
    status: d.status === 'archived' ? 'archived' : 'open', updated_at: nowIso_()
  };
  if (!rec.title) throw new AppError_('BAD_REQUEST', 'Judul kartu wajib diisi.');
  var before = null;
  var saved = withLock_(function () {
    var ex = d.cardId ? findOne_('cards', 'card_id', d.cardId) : null;
    if (ex) { before = ex; return update_('cards', ex._row, rec); }
    rec.card_id = newId_('card'); rec.order = Date.now(); rec.created_by = user.email; rec.created_at = nowIso_();
    rec.link_type = cleanText_(d.linkType, 20); rec.link_id = cleanText_(d.linkId, 60);
    insert_('cards', rec);
    return findOne_('cards', 'card_id', rec.card_id);
  });
  afterCardChange_(before, saved, user);
  return { card: cardView_(saved, staffMap_()) };
}

/** adminMoveCard (projects.manage): { cardId, column, order } — dipakai drag & drop. */
function handleAdminMoveCard_(payload, user) {
  requirePerm_(user, 'projects.manage');
  var before = null;
  var saved = withLock_(function () {
    var c = findOne_('cards', 'card_id', String(payload.cardId || ''));
    if (!c) throw new AppError_('NOT_FOUND', 'Kartu tidak ditemukan.');
    before = Object.assign({}, c);
    return update_('cards', c._row, { column: cleanText_(payload.column, 40), order: toNum_(payload.order) || Date.now(), updated_at: nowIso_() });
  });
  afterCardChange_(before, saved, user);
  return { card: cardView_(saved, staffMap_()) };
}

/** Sinkron kartu ↔ order jasa & beri tahu penanggung jawab baru. */
function afterCardChange_(before, card, user) {
  if (card.assignee_id && (!before || before.assignee_id !== card.assignee_id) && card.assignee_id !== user.userId) {
    pushNotify_(card.assignee_id, 'Tugas baru untuk Anda', card.title, '/#/admin/proyek/' + card.board_id);
  }
  if (card.link_type === 'order' && card.link_id && (!before || before.column !== card.column || before.assignee_id !== card.assignee_id)) {
    try { syncOrderFromCard_(card, user); } catch (e) { console.warn('sync order: ' + e); }
  }
}

/** adminCardComments (projects.manage): { cardId, text? } → tambah (bila text) lalu kembalikan semua komentar. */
function handleAdminCardComments_(payload, user) {
  requirePerm_(user, 'projects.manage');
  var cardId = String(payload.cardId || '');
  var text = cleanLong_(payload.text, 2000);
  if (text) {
    withLock_(function () { insert_('card_comments', { comment_id: newId_('cmt'), card_id: cardId, user_id: user.userId, text: text, created_at: nowIso_() }); });
    var c = findOne_('cards', 'card_id', cardId);
    if (c && c.assignee_id && c.assignee_id !== user.userId) pushNotify_(c.assignee_id, 'Komentar baru: ' + c.title, text.slice(0, 100), '/#/admin/proyek/' + c.board_id);
  }
  var staff = staffMap_();
  return { comments: findAll_('card_comments', 'card_id', cardId).map(function (m) {
    return { id: m.comment_id, by: (staff[m.user_id] || {}).name || 'Tim', text: m.text, at: isoOf_(m.created_at) };
  }) };
}
