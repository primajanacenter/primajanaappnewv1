/**
 * Catalog.gs — katalog produk terpadu semua modul (sheet "products") + checkout dari aplikasi.
 *
 * Kolom penting:
 *   code             kode unik produk, mis. CPNS-P3M, STATS-6M, TKA-BIOLOGI, BND-ASN, BEA-ESAI
 *   module           cpns | tka | lpdp | stats | q | mentoring | jasa | press | bundle
 *   type             subscription | one_time | credit | service | bundle | item
 *   billing          in_app      → aplikasi membuat tagihan Mayar (Payment Request API) atas nama akun pengguna
 *                    membership  → tombol beli membuka mayar_link (produk Membership Mayar, perpanjangan otomatis)
 *                    link        → tombol beli membuka mayar_link (produk digital Mayar)
 *                    Bila billing = membership/link tetapi mayar_link kosong, aplikasi memakai in_app.
 *   duration_days    masa aktif untuk tagihan in_app (0 = selamanya). Membership mengikuti masa aktif di Mayar.
 *   grants_json      hak yang diberikan setelah lunas, contoh:
 *                    [{"scope":"cpns.premium","days":90},{"credit":"chat","qty":1},{"service":"BEA-REV-ESAI"}]
 *   mayar_product_id ID produk Mayar (wajib untuk billing membership/link agar webhook bisa mencocokkan)
 *   mayar_tier_id    (opsional) ID tier membership Mayar, bila satu produk Mayar punya beberapa tier
 *   qty_max          jumlah maksimal per pembelian (kredit mentoring, transkrip per menit, dll.)
 *
 * Semua harga dibaca dari sheet (server), tidak pernah dari frontend.
 */

var CATALOG_CACHE_SEC = 300;
var LIFETIME_END = '2099-12-31T16:59:59.000Z';

/* ================= Data awal (dipakai setupSheets bila sheet products kosong) ================= */

function defaultProducts_() {
  var P = [];
  function add(code, module, name, type, price, opt) {
    opt = opt || {};
    P.push({
      code: code, module: module, name: name, type: type, billing: opt.billing || 'in_app', price: price,
      price_before: opt.before || '', duration_days: opt.days === undefined ? '' : opt.days,
      grants_json: JSON.stringify(opt.grants || []), description: opt.desc || '', badge: opt.badge || '',
      mayar_link: opt.link || '', status: opt.status || 'active', order: P.length + 1, qty_max: opt.qtyMax || 1
    });
  }
  function sub(code, module, name, price, days, scopes, opt) {
    opt = opt || {};
    opt.days = days;
    opt.grants = scopes.map(function (s) { return { scope: s, days: days }; });
    add(code, module, name, 'subscription', price, opt);
  }
  function life(code, module, name, price, scopes, opt) {
    opt = opt || {};
    opt.days = 0;
    opt.grants = scopes.map(function (s) { return { scope: s, days: 0 }; });
    add(code, module, name, 'one_time', price, opt);
  }

  // Siap CPNS
  sub('CPNS-P1M', 'cpns', 'Siap CPNS Premium 1 bulan', 30000, 30, ['cpns.premium'], { desc: 'Semua materi & latihan soal TWK, TIU, TKP dan Kelas SKD Materi Inti.' });
  sub('CPNS-P3M', 'cpns', 'Siap CPNS Premium 3 bulan', 75000, 90, ['cpns.premium'], { before: 90000, badge: 'Paling populer' });
  sub('CPNS-P6M', 'cpns', 'Siap CPNS Premium 6 bulan', 150000, 180, ['cpns.premium'], { before: 180000, badge: 'Paling lama' });
  sub('CPNS-SKB', 'cpns', 'Premium SKB 30 hari (semua instansi)', 85000, 30, ['cpns.skb']);
  [['CPNS-TRYOUT', 'Paket Tryout SKD (satuan)', 10000], ['CPNS-AKBAR', 'Tiket Tryout Akbar', 10000], ['CPNS-LIVE', 'Tiket Live Mentoring', 25000],
   ['CPNS-REKAMAN', 'Rekaman Mentoring', 10000], ['CPNS-KONSUL', 'Konsultasi CPNS via chat (60 menit)', 30000]].forEach(function (r) {
    add(r[0], 'cpns', r[1], 'item', r[2], { desc: 'Harga default. Dibeli langsung dari halaman terkait di Siap CPNS.' });
  });

  // Kelas SKD Materi Inti (produk kursus Mayar lama: primajana.myr.id/course/skd-cpns-…)
  life('SKD-LENGKAP', 'cpns', 'Paket Lengkap SKD CPNS (materi, latihan dan 4 tryout)', 199000, ['skd.lengkap'], { before: 349000, badge: 'Paling direkomendasikan', billing: 'link', link: 'https://primajana.myr.id/course/skd-cpns/', desc: '67 materi interaktif TWK/TIU/TKP, 18 paket latihan HOTS, 4 simulasi CAT. Sekali beli.' });
  life('SKD-MATERI', 'cpns', 'Paket Materi Inti SKD (pemula)', 79000, ['skd.materi'], { before: 149000, billing: 'link', link: 'https://primajana.myr.id/course/skd-cpns-paket-materi', desc: 'Materi inti TWK, TIU, TKP prinsip 80/20.' });
  life('SKD-LATIHAN', 'cpns', 'Paket Latihan Soal Intensif SKD', 99000, ['skd.latihan'], { before: 199000, billing: 'link', link: 'https://primajana.myr.id/course/skd-cpns-latihan-soal', desc: 'Latihan soal HOTS per materi.' });
  life('SKD-TRYOUT-1', 'cpns', '1 Paket Tryout SKD (CAT)', 20000, ['skd.tryout1'], { before: 35000, billing: 'link', link: 'https://primajana.myr.id/course/skd-cpns-tryout-1' });
  life('SKD-TRYOUT-3', 'cpns', '3 Paket Tryout SKD (CAT)', 50000, ['skd.tryout1', 'skd.tryout3'], { before: 75000, billing: 'link', link: 'https://primajana.myr.id/course/skd-cpns-tryout-3' });

  // Primajana Stats & Q
  sub('STATS-1M', 'stats', 'Primajana Stats Premium 1 bulan', 30000, 30, ['stats.premium']);
  sub('STATS-3M', 'stats', 'Primajana Stats Premium 3 bulan', 79000, 90, ['stats.premium'], { before: 90000 });
  sub('STATS-6M', 'stats', 'Primajana Stats Premium 6 bulan', 149000, 180, ['stats.premium'], { before: 180000, badge: 'Paling hemat' });
  sub('STATS-12M', 'stats', 'Primajana Stats Premium 12 bulan', 249000, 365, ['stats.premium'], { before: 360000 });
  sub('Q-1M', 'q', 'Primajana Q Premium 1 bulan', 39000, 30, ['q.premium']);
  sub('Q-3M', 'q', 'Primajana Q Premium 3 bulan', 99000, 90, ['q.premium'], { before: 117000 });
  sub('Q-6M', 'q', 'Primajana Q Premium 6 bulan', 189000, 180, ['q.premium'], { before: 234000, badge: 'Paling hemat' });
  sub('Q-12M', 'q', 'Primajana Q Premium 12 bulan', 319000, 365, ['q.premium'], { before: 468000 });

  // Siap TKA (per mapel, sekali beli)
  var mapel = ['antropologi', 'bahasa-arab', 'bahasa-indonesia', 'bahasa-indonesia-tingkat-lanjut', 'bahasa-inggris', 'bahasa-inggris-tingkat-lanjut',
    'bahasa-jepang', 'bahasa-jerman', 'bahasa-korea', 'bahasa-mandarin', 'bahasa-prancis', 'biologi', 'ekonomi', 'fisika', 'geografi', 'kimia',
    'matematika', 'matematika-tingkat-lanjut', 'pendidikan-pancasila', 'sejarah', 'sosiologi'];
  mapel.forEach(function (m) {
    var title = m.split('-').map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(' ');
    life('TKA-' + m.toUpperCase(), 'tka', 'TKA Premium ' + title, 50000, ['tka.' + m, 'tka.minat'], { desc: 'Tryout paket 2 sampai 6 dengan pembahasan, sekali beli.',
      billing: 'link', link: 'https://primajana.myr.id/pl/tryout-' + m });
  });

  life('LPDP-TBS', 'lpdp', 'Tes Bakat Skolastik LPDP Paket Lengkap', 79000, ['lpdp.tbs'], { before: 249000, billing: 'link', link: 'https://primajana.myr.id/course/lpdp-tbs', desc: '12 materi inti, 3 set latihan per materi.' });

  // Mentoring (kredit sesi)
  add('MENTOR-CHAT', 'mentoring', 'Kredit 1 sesi konsultasi chat (60 menit)', 'credit', 50000, { grants: [{ credit: 'chat', qty: 1 }], qtyMax: 20 });
  add('MENTOR-VIDEO', 'mentoring', 'Kredit 1 sesi konsultasi video call (60 menit)', 'credit', 100000, { grants: [{ credit: 'video', qty: 1 }], qtyMax: 20 });

  // Bundel (rekomendasi)
  add('BND-ASN', 'bundle', 'Bundel Pejuang ASN', 'bundle', 149000, { before: 210000, days: 90, badge: 'Hemat 29%',
    desc: 'Siap CPNS Premium 3 bulan, Premium SKB 30 hari dan 1 sesi konsultasi chat mentor.',
    grants: [{ scope: 'cpns.premium', days: 90 }, { scope: 'cpns.skb', days: 30 }, { credit: 'chat', qty: 1 }] });
  add('BND-PENELITI', 'bundle', 'Bundel Peneliti Kesehatan', 'bundle', 249000, { before: 338000, days: 180, badge: 'Hemat 26%',
    desc: 'Primajana Stats dan Primajana Q selama 6 bulan.',
    grants: [{ scope: 'stats.premium', days: 180 }, { scope: 'q.premium', days: 180 }] });
  add('BND-LPDP', 'bundle', 'Bundel Beasiswa LPDP', 'bundle', 139000, { before: 189000, badge: 'Hemat 26%',
    desc: 'TBS LPDP lengkap, Review Esai Beasiswa dan 1 sesi konsultasi chat mentor.',
    grants: [{ scope: 'lpdp.tbs', days: 0 }, { service: 'BEA-REV-ESAI' }, { credit: 'chat', qty: 1 }] });
  life('BND-TKA', 'bundle', 'TKA All Access (21 mapel)', 199000, ['tka.all', 'tka.minat'], { before: 1050000, badge: 'Hemat 81%', desc: 'Semua paket premium 21 mata pelajaran dan tes minat.' });
  add('BND-ALL', 'bundle', 'Primajana All Access 12 bulan', 'bundle', 499000, { days: 365, badge: 'Terlengkap',
    desc: 'Semua produk digital: Siap CPNS Premium dan SKB, Kelas SKD, Primajana Stats, Primajana Q, TBS LPDP, dan TKA.',
    grants: ['cpns.premium', 'cpns.skb', 'skd.lengkap', 'stats.premium', 'q.premium', 'lpdp.tbs', 'tka.all', 'tka.minat'].map(function (s) { return { scope: s, days: 365 }; }) });

  // Jasa — Konsultan
  [['KON-HKI', 'Pengajuan HKI', 350000], ['KON-PPT', 'Design PPT', 100000], ['KON-TRANSKRIP', 'Transkrip Verbatim (per menit)', 3000, 600],
   ['KON-TURNITIN', 'Cek Turnitin (3 kali)', 10000, 10], ['KON-PROTOTYPE', 'Design Prototype Aplikasi', 100000], ['KON-POSTER', 'Design Poster', 125000],
   ['KON-INFOGRAFIS', 'Design Infografis', 125000], ['KON-ENUMERATOR', 'Enumerator Penelitian', 100000], ['KON-PARAFRASE', 'Parafrase', 10000, 50],
   ['KON-BANNER', 'Design Banner', 85000], ['KON-PROJECTPLAN', 'Project Plan', 150000], ['KON-PORTOFOLIO', 'Design Portofolio', 150000],
   ['KON-TOR', 'Penyusunan TOR', 125000], ['KON-PROFIL', 'Design Profil Lembaga', 200000], ['KON-DESIGN-MODUL', 'Design Modul', 125000],
   ['KON-CV', 'Curriculum Vitae', 25000], ['KON-MODUL', 'Penyusunan Modul', 250000], ['KON-MENDELEY', 'Daftar Pustaka Mendeley', 25000],
   ['KON-INOVASI', 'Perancangan Inovasi', 65000], ['KON-BMC', 'Business Model', 250000], ['KON-PROPOSAL', 'Proposal Pendanaan', 350000],
   ['KON-SR', 'Hasil & Pembahasan Systematic Review', 350000], ['KON-ANALISIS', 'Analisis Data Kuantitatif (mulai)', 150000, 1, true],
   ['KON-ARTIKEL', 'Konversi Skripsi ke Artikel Ilmiah', 150000]].forEach(function (r) {
    add(r[0], 'jasa', r[1], 'service', r[2], { qtyMax: r[3] || 1, desc: r[4] ? 'Harga final ditentukan admin setelah melihat kebutuhan.' : '' });
  });
  // Jasa — Beasiswa
  [['ESAI', 'Esai Beasiswa', 100000, 60000], ['CV', 'CV Beasiswa', 35000, 25000], ['SP', 'Study Plan', 85000, 50000], ['PS', 'Personal Statement', 100000, 60000],
   ['PRK', 'Proposal Rencana Kontribusi', 125000, 85000], ['PORTO', 'Design Portofolio Beasiswa', 150000, 100000], ['REKOM', 'Draft Surat Rekomendasi', 25000, 10000]].forEach(function (r) {
    add('BEA-' + r[0], 'jasa', 'Pendampingan ' + r[1], 'service', r[2]);
    add('BEA-REV-' + r[0], 'jasa', 'Review ' + r[1] + ' (langsung perbaikan)', 'service', r[3]);
  });
  // Jasa — Lomba
  [['ESAI', 'Esai', 85000, 42000], ['KTI', 'Karya Tulis Ilmiah', 150000, 80000], ['INFOGRAFIS', 'Infografis', 125000, 75000], ['POSTER', 'Poster', 125000, 75000],
   ['BP', 'Business Plan', 150000, 85000], ['PROPOSAL', 'Proposal Pendanaan', 250000, 150000], ['PKM', 'Program Kreativitas Mahasiswa', 150000, 100000],
   ['OPSI', 'Olimpiade Penelitian Siswa Indonesia', 150000, 100000], ['FIKSI', 'Penulisan Fiksi', 150000, 100000]].forEach(function (r) {
    add('LMB-CHAT-' + r[0], 'jasa', 'Bimbingan Chat Lomba ' + r[1], 'service', 35000);
    add('LMB-' + r[0], 'jasa', 'Pendampingan Lomba ' + r[1], 'service', r[2]);
    add('LMB-REV-' + r[0], 'jasa', 'Review Karya Lomba ' + r[1], 'service', r[3]);
  });
  // Jasa — Tugas akhir & kolaborasi
  add('TA-PENELITIAN', 'jasa', 'Pendampingan Tugas Akhir (Penelitian)', 'service', 850000);
  add('TA-KUESIONER', 'jasa', 'Penyusunan Kuesioner Penelitian', 'service', 50000);
  add('TA-WAWANCARA', 'jasa', 'Pedoman Wawancara Penelitian', 'service', 55000);
  add('KOL-NARASUMBER', 'jasa', 'Kolaborasi Narasumber', 'service', 250000);
  add('KOL-JURI', 'jasa', 'Kolaborasi Juri', 'service', 300000);
  add('KOL-MC', 'jasa', 'Kolaborasi Pembawa Acara', 'service', 0, { desc: 'Harga ditentukan admin.' });
  // Primajana Press
  [['PRS-MANDIRI', 'Paket Penerbitan Mandiri', 500000], ['PRS-PRO', 'Paket Penerbitan Profesional', 1275000], ['PRS-LENGKAP', 'Paket Penerbitan Lengkap', 1475000],
   ['PRS-BACHELOR', 'Bachelor Edition: Skripsi menjadi Buku Ajar', 2000000], ['PRS-MASTER', 'Master Edition: Tesis menjadi Buku', 2500000],
   ['PRS-DOKTOR', 'Doctoral Edition: Disertasi menjadi Buku Referensi', 3000000]].forEach(function (r) {
    add(r[0], 'press', r[1], 'service', r[2], { desc: 'Termasuk ISBN, royalti penulis 40%.' });
  });
  return P;
}

function seedProducts_() {
  if (readAll_('products').length) return 0;
  var now = nowIso_();
  var rows = defaultProducts_().map(function (p) { p.created_at = now; p.updated_at = now; return p; });
  insertMany_('products', rows);
  return rows.length;
}

/* ================= Baca katalog ================= */

function allProducts_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('products_v2');
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* baca ulang */ } }
  var list = readAll_('products').filter(function (p) { return p.code; }).map(productView_);
  try { cache.put('products_v2', JSON.stringify(list), CATALOG_CACHE_SEC); } catch (e) { /* terlalu besar: lewati cache */ }
  return list;
}

function clearCatalogCache_() {
  var c = CacheService.getScriptCache();
  c.remove('products_v2'); c.remove('plans_v1');
}

function productView_(p) {
  return {
    code: String(p.code).trim(), module: String(p.module || 'umum'), name: String(p.name || p.code), description: String(p.description || ''),
    type: String(p.type || 'one_time'), billing: String(p.billing || 'in_app'), price: Math.round(toNum_(p.price)),
    priceBefore: toNum_(p.price_before) || null, durationDays: p.duration_days === '' ? null : toNum_(p.duration_days),
    grants: parseJsonSafe_(p.grants_json, []), mayarProductId: String(p.mayar_product_id || '').trim(),
    mayarTierId: String(p.mayar_tier_id || '').trim(), mayarLink: String(p.mayar_link || '').trim(), badge: String(p.badge || ''),
    status: String(p.status || 'active').toLowerCase(), order: toNum_(p.order) || 999, qtyMax: Math.max(1, toNum_(p.qty_max) || 1)
  };
}

function productByCode_(code) {
  code = String(code || '').trim().toUpperCase();
  return allProducts_().filter(function (p) { return p.code.toUpperCase() === code; })[0] || null;
}

/** Cocokkan produk dari ID produk Mayar (dan tier bila ada). */
function productsByMayarId_(mayarId) {
  mayarId = String(mayarId || '').trim();
  if (!mayarId) return [];
  return allProducts_().filter(function (p) { return p.mayarProductId && p.mayarProductId === mayarId; });
}

function pickProductForTier_(list, tierId) {
  if (!list.length) return null;
  if (tierId) { var t = list.filter(function (p) { return p.mayarTierId === tierId; })[0]; if (t) return t; }
  return list.filter(function (p) { return !p.mayarTierId; })[0] || list[0];
}

/**
 * Cara beli efektif: membership/link hanya bila link DAN ID produk Mayar sudah diisi (tanpa ID, webhook tidak
 * bisa mencocokkan pembelian). Sebelum itu aplikasi otomatis memakai tagihan in_app.
 */
function effectiveBilling_(p) {
  if ((p.billing === 'membership' || p.billing === 'link') && p.mayarLink && p.mayarProductId) return p.billing;
  return 'in_app';
}

function publicProduct_(p) {
  return {
    code: p.code, module: p.module, moduleName: MODULES[p.module] || p.module, name: p.name, description: p.description, type: p.type,
    billing: effectiveBilling_(p), price: p.price, priceBefore: p.priceBefore, durationDays: p.durationDays, badge: p.badge,
    qtyMax: p.qtyMax, link: effectiveBilling_(p) === 'in_app' ? '' : p.mayarLink,
    includes: p.grants.map(grantLabel_).filter(Boolean), scopes: p.grants.filter(function (g) { return g.scope; }).map(function (g) { return g.scope; })
  };
}

var SCOPE_LABEL = {
  'cpns.premium': 'Siap CPNS Premium', 'cpns.skb': 'Premium SKB', 'stats.premium': 'Primajana Stats Premium', 'q.premium': 'Primajana Q Premium',
  'lpdp.tbs': 'TBS LPDP', 'skd.lengkap': 'Kelas SKD lengkap', 'skd.materi': 'Materi Inti SKD',
  'skd.latihan': 'Latihan Soal SKD', 'skd.tryout1': 'Tryout SKD paket 1', 'skd.tryout3': 'Tryout SKD paket 1 sampai 3', 'tka.all': 'TKA semua mapel', 'tka.minat': 'Tes minat TKA'
};

function scopeLabel_(s) {
  if (SCOPE_LABEL[s]) return SCOPE_LABEL[s];
  if (/^tka\./.test(s)) return 'TKA ' + s.slice(4).split('-').map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(' ');
  return s;
}

function grantLabel_(g) {
  if (g.scope) return scopeLabel_(g.scope) + (g.days ? ', ' + g.days + ' hari' : ', selamanya');
  if (g.credit) return (g.qty || 1) + ' kredit sesi ' + (g.credit === 'video' ? 'video call' : 'chat') + ' mentor';
  if (g.service) { var s = productByCode_(g.service); return 'Layanan: ' + (s ? s.name : g.service); }
  return '';
}

/* ================= Handler publik ================= */

/** getCatalog (optional): { module? } → produk aktif + hak akses pengguna. */
function handleGetCatalog_(payload, user) {
  var mod = String(payload.module || '');
  var list = allProducts_().filter(function (p) {
    return p.status === 'active' && p.type !== 'item' && (!mod || p.module === mod || (mod === 'jasa' && p.module === 'press'));
  }).sort(function (a, b) { return a.order - b.order; }).map(publicProduct_);
  return { products: list, modules: MODULES, access: user ? myAccessView_(user.userId) : [], env: paymentEnv_() };
}

/** getProduct (optional): { code } */
function handleGetProduct_(payload, user) {
  var p = productByCode_(payload.code);
  if (!p || p.status !== 'active') throw new AppError_('NOT_FOUND', 'Produk tidak ditemukan.');
  return { product: publicProduct_(p), access: user ? myAccessView_(user.userId) : [], env: paymentEnv_() };
}

/**
 * checkoutProduct (required): { code, qty?, orderId? }
 *  → in_app: { trxId, paymentUrl, ... }   → membership/link: { redirect: mayar_link, email }
 */
function handleCheckoutProduct_(payload, user) {
  var p = productByCode_(payload.code);
  if (!p || p.status !== 'active' || p.type === 'item') throw new AppError_('NOT_FOUND', 'Produk tidak ditemukan.');
  if (p.type === 'service' && !payload.orderId) throw new AppError_('BAD_REQUEST', 'Layanan jasa dipesan lewat formulir order.');
  var billing = effectiveBilling_(p);
  if (billing !== 'in_app') {
    audit_(user, 'checkout_link', p.code, { billing: billing });
    return { redirect: p.mayarLink, email: user.email, billing: billing,
      note: 'Bayar dengan email ' + user.email + ' agar akses aktif otomatis di akun Anda.' };
  }
  if (paymentEnv_() === 'off') throw new AppError_('PAYMENT_OFF', 'Pembayaran belum dibuka. Coba lagi nanti.');
  var qty = Math.max(1, Math.min(p.qtyMax, Math.round(toNum_(payload.qty) || 1)));
  var unit = p.price;
  var order = null;
  if (payload.orderId) {
    order = findOne_('service_orders', 'order_id', String(payload.orderId));
    if (!order || order.user_id !== user.userId) throw new AppError_('NOT_FOUND', 'Order tidak ditemukan.');
    if (order.status !== 'menunggu_pembayaran') throw new AppError_('BAD_REQUEST', 'Order ini tidak sedang menunggu pembayaran.');
    unit = Math.round(toNum_(order.price)); qty = 1;
  }
  if (!(unit > 0)) throw new AppError_('BAD_REQUEST', 'Harga produk belum ditentukan.');
  var amount = unit * qty;
  var refPct = 0;
  if (p.module === 'cpns' || p.type === 'bundle') { try { refPct = referralDiscountFor_(user); } catch (e) { refPct = 0; } }
  if (refPct) amount = discountedPrice_(amount, refPct);

  var mine = findAll_('transactions', 'user_id', user.userId);
  var refId = order ? order.order_id : p.code;
  var reuse = mine.filter(function (t) {
    return t.status === 'pending' && t.product_code === p.code && String(t.ref_id) === refId && Number(t.amount) === amount && t.payment_url && !isExpired_(t) &&
      Date.now() - new Date(t.created_at).getTime() < PAY_REUSE_MINUTES * 60000;
  }).pop();
  if (reuse) return { trxId: reuse.trx_id, paymentUrl: reuse.payment_url, expiresAt: reuse.expires_at, reused: true };
  checkPayRate_(mine);
  return startPayment_(user, {
    plan_id: p.code, plan_name: p.name + (qty > 1 ? ' × ' + qty : ''), duration_days: p.durationDays || 0, amount: amount,
    kind: order ? 'service_order' : 'catalog', ref_id: refId, product_code: p.code, module: p.module, qty: qty,
    grants_json: JSON.stringify(order ? [{ order: order.order_id }] : multiplyGrants_(p.grants, qty)),
    description: p.name + (qty > 1 ? ' (' + qty + ' unit)' : '') + (refPct ? ', diskon ajakan ' + refPct + '%' : ''),
    discount: refPct ? unit * qty - amount : '', returnPath: '/#/status/'
  });
}

function multiplyGrants_(grants, qty) {
  return grants.map(function (g) { return g.credit ? Object.assign({}, g, { qty: (g.qty || 1) * qty }) : g; });
}

/* ================= Admin: kelola produk ================= */

/** adminProducts (required, products.view) */
function handleAdminProducts_(payload, user) {
  requirePerm_(user, 'products.view');
  return {
    products: readAll_('products').map(function (r) { var v = productView_(r); v.row = r._row; return v; }).sort(function (a, b) { return a.order - b.order; }),
    modules: MODULES, scopes: knownScopes_(), webhookReady: Boolean(getConfigOptional_('WEBHOOK_TOKEN', ''))
  };
}

function knownScopes_() {
  var set = {};
  allProducts_().forEach(function (p) { p.grants.forEach(function (g) { if (g.scope) set[g.scope] = scopeLabel_(g.scope); }); });
  return set;
}

/** adminSaveProduct (required, products.edit; admin_konten boleh ubah teks tanpa harga) */
function handleAdminSaveProduct_(payload, user) {
  requirePerm_(user, 'products.view');
  var d = payload.product || {};
  var code = String(d.code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (code.length < 3) throw new AppError_('BAD_REQUEST', 'Kode produk minimal 3 karakter (huruf, angka, tanda minus).');
  var grants = d.grants;
  if (typeof grants === 'string') grants = parseJsonSafe_(grants, null);
  if (!Array.isArray(grants)) throw new AppError_('BAD_REQUEST', 'Format hak akses (grants) tidak valid.');
  var types = ['subscription', 'one_time', 'credit', 'service', 'bundle', 'item'];
  var billings = ['in_app', 'membership', 'link'];
  var row = {
    module: MODULES[d.module] ? d.module : 'umum', name: cleanText_(d.name, 160), description: cleanLong_(d.description, 1000),
    type: types.indexOf(d.type) >= 0 ? d.type : 'one_time', billing: billings.indexOf(d.billing) >= 0 ? d.billing : 'in_app',
    duration_days: d.durationDays === null || d.durationDays === '' || d.durationDays === undefined ? '' : Math.max(0, Math.round(toNum_(d.durationDays))),
    grants_json: JSON.stringify(grants.slice(0, 20)), mayar_product_id: cleanText_(d.mayarProductId, 80), mayar_tier_id: cleanText_(d.mayarTierId, 80),
    mayar_link: /^https:\/\//.test(String(d.mayarLink || '')) ? cleanText_(d.mayarLink, 300) : '', badge: cleanText_(d.badge, 40),
    status: d.status === 'inactive' ? 'inactive' : 'active', order: Math.round(toNum_(d.order)) || 999, qty_max: Math.max(1, Math.round(toNum_(d.qtyMax) || 1)),
    updated_at: nowIso_()
  };
  if (!row.name) throw new AppError_('BAD_REQUEST', 'Nama produk wajib diisi.');
  var canPrice = can_(user, 'products.edit');
  var saved = withLock_(function () {
    var ex = findOne_('products', 'code', code);
    if (canPrice) { row.price = Math.max(0, Math.round(toNum_(d.price))); row.price_before = toNum_(d.priceBefore) || ''; }
    else if (!ex) throw new AppError_('FORBIDDEN', 'Hanya admin keuangan yang bisa membuat produk baru.');
    if (ex) return update_('products', ex._row, row);
    row.code = code; row.created_at = nowIso_();
    insert_('products', row);
    return findOne_('products', 'code', code);
  });
  clearCatalogCache_();
  audit_(user, 'save_product', code, { price: row.price, billing: row.billing, mayar: row.mayar_product_id });
  return { product: productView_(saved) };
}

/** Kompatibilitas Shop.gs: harga produk satuan Siap CPNS diambil dari katalog bila ada. */
function catalogItemPrice_(kind) {
  var map = { tryout: 'CPNS-TRYOUT', akbar: 'CPNS-AKBAR', live: 'CPNS-LIVE', rec: 'CPNS-REKAMAN', consult: 'CPNS-KONSUL', skb: 'CPNS-SKB' };
  var p = map[kind] ? productByCode_(map[kind]) : null;
  return p && p.status === 'active' && p.price > 0 ? p.price : 0;
}
