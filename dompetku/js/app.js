/*
 * Dompetku - tampilan dan perhitungan
 * Copyright (c) 2026 Rita Primayuni. Hak cipta dilindungi.
 */
import { KUNCI_OTOMATIS_MENIT } from './config.js';
import * as store from './store.js';
const sync = store.S;
const COPYRIGHT = '\u00a9 2026 Rita Primayuni';
const $ = (s) => document.querySelector(s),
  app = $('#app'),
  dlg = $('#dlg');
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt() + ';');
const P = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  gem: 'M6 4h12l3 5-9 11L3 9zM3 9h18M9 9l3 11 3-11',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  plus: 'M12 5v14M5 12h14',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  eyeoff: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM4 4l16 16',
  lock: 'M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3',
  l: 'M15 5l-7 7 7 7',
  r: 'M9 5l7 7-7 7',
  x: 'M6 6l12 12M18 6 6 18',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l4 4',
  back: 'M9 6H21v12H9l-6-6zM12 9l5 6M17 9l-5 6',
  food: 'M6 3v7a2 2 0 0 0 4 0V3M8 12v9M17 3c-2 1-3 4-3 7h3zM17 3v18',
  cart: 'M3 4h3l2 11h10l2-8H7M9 20h.01M17 20h.01',
  car: 'M4 16v-4l2-6h12l2 6v4zM4 12h16M7 16v3M17 16v3',
  bolt: 'M13 3 5 14h6l-1 7 8-11h-6z',
  heart: 'M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z',
  play: 'M4 5h16v14H4zM10 9l5 3-5 3z',
  gift: 'M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9S7 9 7 6s4-2 5 3c1-5 5-6 5-3s-5 3-5 3',
  house: 'M4 11 12 4l8 7v9H4zM10 20v-6h4v6',
  shirt: 'M8 4 3 7l2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0z',
  book: 'M4 5h7a1 1 0 0 1 1 1v14a2 2 0 0 0-2-2H4zM20 5h-7a1 1 0 0 0-1 1v14a2 2 0 0 1 2-2h6z',
  work: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  laptop: 'M5 5h14v10H5zM2 19h20',
  coin: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8v8M9.5 10h3.5a1.5 1.5 0 0 1 0 4H9.500',
  swap: 'M4 8h14l-4-4M20 16H6l4 4',
  card: 'M3 6h18v12H3zM3 10h18',
  dots: 'M6 12h.01M12 12h.01M18 12h.01',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
  cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  chart: 'M5 20V11M12 20V4M19 20v-6',
  hand: 'M3 14l5-3 5 2h4a2 2 0 0 1 0 4h-6M3 20l4-1 6 1 8-6',
  pie: 'M12 4a8 8 0 1 0 8 8h-8zM15 3v6h6a6 6 0 0 0-6-6',
  tag: 'M4 4h8l8 8-8 8-8-8zM8 8h.01',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  db: 'M4 5h16v14H4zM4 10h16M4 14.500h16M10 5v14',
};
const I = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || P.dots}"/></svg>`;
const C = ['#f6b6c1', '#abdfc7', '#d0bff0', '#f3d3a2', '#b4d6f7'];
/* tanggal lokal */
const p2 = (n) => String(n).padStart(2, '0'),
  iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`,
  D = (s) => {
    const [a, b, c] = s.split('-');
    return new Date(a, b - 1, c || 1);
  };
const today = () => iso(new Date()),
  nowM = () => today().slice(0, 7),
  addM = (m, n) => {
    const d = D(m);
    d.setMonth(d.getMonth() + n);
    return iso(d).slice(0, 7);
  };
const onDay = (m, day) => {
  const d = D(m);
  return m + '-' + p2(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
};
const fd = (s, o = { day: 'numeric', month: 'short', year: 'numeric' }) =>
    s ? D(s).toLocaleDateString('id-ID', o) : '-',
  fm = (m) => fd(m, { month: 'long', year: 'numeric' });
const days = (s) => Math.round((D(s) - D(today())) / 864e5),
  when = (s) => {
    const n = days(s);
    return n < 0 ? `Terlambat ${-n} hari` : n == 0 ? 'Hari ini' : n == 1 ? 'Besok' : n <= 30 ? `${n} hari lagi` : fd(s);
  };
const num = (v) => +String(v ?? '').replace(/[^\d]/g, '') || 0,
  dot = (n) => Math.round(n).toLocaleString('id-ID');
const ui = {
  m: nowM(),
  hide: localStorage.getItem('dompetku-hide') == '1',
  q: '',
  type: '',
  acc: '',
  cat: '',
  ak: '',
  dk: '',
};
const R = (n) => (ui.hide ? 'Rp•••••' : (n < 0 ? '−' : '') + 'Rp' + dot(Math.abs(n))),
  S = (n) =>
    ui.hide
      ? '•••'
      : (n < 0 ? '−' : '') +
        'Rp' +
        (Math.abs(n) >= 1e9
          ? (Math.abs(n) / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M'
          : Math.abs(n) >= 1e6
            ? (Math.abs(n) / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt'
            : dot(Math.abs(n)));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* data: diubah di memori, lalu selisihnya masuk antrean sinkronisasi */
let db = null,
  last = null,
  undo = null;
function save(msg) {
  const ops = store.diff(last, db);
  undo = store.diff(db, last);
  last = store.clone(db);
  if (ops.length) store.commit(ops);
  render();
  toast(msg, ops.length);
}
let tt;
function toast(m, u) {
  const t = $('#toast');
  t.innerHTML = `<span>${h(m)}</span>${u ? '<button data-a="undo">Urungkan</button>' : '<span></span>'}`;
  try {
    t.hidePopover();
    t.showPopover();
  } catch {}
  clearTimeout(tt);
  tt = setTimeout(() => {
    try {
      t.hidePopover();
    } catch {}
  }, 5000);
}

/* perhitungan: saldo, sisa utang, dan target selalu dihitung dari transaksi */
const by = (l, id) => db[l].find((x) => x.id == id),
  cat = (id) => by('cats', id) || { name: 'Tanpa kategori', icon: 'dots', c: 2 },
  acc = (id) => by('accounts', id) || { name: 'Rekening dihapus', c: 3 };
const bal = (id) =>
  db.tx.reduce(
    (s, t) =>
      s +
      (t.type == 'in' && t.acc == id
        ? t.amount
        : t.type == 'out' && t.acc == id
          ? -t.amount
          : t.type == 'transfer'
            ? (t.to == id ? t.amount : 0) - (t.acc == id ? t.amount + (t.fee || 0) : 0)
            : 0),
    by('accounts', id).opening,
  );
const cash = () => db.accounts.reduce((s, a) => s + bal(a.id), 0),
  refsum = (id) => db.tx.reduce((s, t) => s + (t.ref == id ? t.amount : 0), 0);
function flow(m) {
  const o = { in: 0, out: 0, c: {} };
  for (const t of db.tx)
    if (t.date.startsWith(m)) {
      if (t.type == 'transfer') {
        if (t.fee) {
          o.out += t.fee;
          o.c.admin = (o.c.admin || 0) + t.fee;
        }
      } else if (!cat(t.cat).x) {
        o[t.type] += t.amount;
        if (t.type == 'out') o.c[t.cat] = (o.c[t.cat] || 0) + t.amount;
      }
    }
  return o;
}
const left = (d) => Math.max(0, d.principal - d.before - refsum(d.id)),
  saved = (g) => g.before + refsum(g.id);
const val = (a) =>
  a.kind == 'properti'
    ? a.value
    : a.kind == 'emas'
      ? a.gram * db.gold
      : a.kind == 'investasi'
        ? a.units * a.price
        : Math.round(a.cost * Math.pow(1 - (a.rate || 0) / 100, Math.max(0, -days(a.buy) / 365)));
const cost = (a) => (a.kind == 'investasi' ? a.units * a.avg : a.cost);
const aset = (k) => db.assets.reduce((s, a) => s + (!k || a.kind == k ? val(a) : 0), 0),
  dsum = (f) => db.debts.filter(f).reduce((s, d) => s + left(d), 0),
  piu = () => dsum((d) => d.kind == 'piutang'),
  uta = () => dsum((d) => d.kind != 'piutang'),
  net = () => cash() + aset() + piu() - uta();
function nextDue(b) {
  if (b.freq == 'tahun') {
    let y = +today().slice(0, 4),
      f = (y) => onDay(y + '-' + p2(b.month || 1), b.day);
    while (f(y) < b.start || db.tx.some((t) => t.ref == b.id && t.date.startsWith(y))) y++;
    return f(y);
  }
  let m = nowM();
  while (onDay(m, b.day) < b.start || db.tx.some((t) => t.ref == b.id && t.date.startsWith(m))) m = addM(m, 1);
  return onDay(m, b.day);
}
const ddue = (d) => (d.kind == 'cicilan' ? nextDue({ id: d.id, day: d.day, start: d.start || '0' }) : d.due);
const upcoming = () =>
  [
    ...db.bills.map((b) => ({
      date: nextDue(b),
      name: b.name,
      n: b.amount,
      type: b.type,
      a: 'pay',
      id: b.id,
      icon: cat(b.cat).icon,
      c: cat(b.cat).c,
    })),
    ...db.debts
      .filter((d) => left(d) > 0 && ddue(d))
      .map((d) => ({
        date: ddue(d),
        name: (d.kind == 'utang' ? 'Utang ke ' : d.kind == 'piutang' ? 'Piutang ' : 'Cicilan ') + d.name,
        n: Math.min(d.monthly || left(d), left(d)),
        type: d.kind == 'piutang' ? 'in' : 'out',
        a: 'payd',
        id: d.id,
        icon: 'hand',
        c: 3,
      })),
    ...db.assets
      .filter((a) => a.due)
      .map((a) => ({
        date: a.due,
        name:
          ({ properti: 'PBB ', investasi: 'Jatuh tempo ', barang: a.sub == 'Kendaraan' ? 'Pajak ' : 'Garansi ' }[
            a.kind
          ] || '') + a.name,
        a: 'asset',
        id: a.id,
        icon: 'gem',
        c: 2,
      })),
  ].sort((a, b) => (a.date < b.date ? -1 : 1));

/* potongan tampilan */
const ic = (n, c) => `<span class="ic" style="background:${C[c % 5]}">${I(n)}</span>`,
  bar = (p, w = '') => `<div class="bar"><i class="${w}" style="width:${Math.max(0, Math.min(100, p))}%"></i></div>`;
const top = (t, b, x = '') =>
  `<header class="top">${b ? `<a class="ib" href="#menu" aria-label="Kembali ke Lainnya">${I('l')}</a>` : ''}<h1>${t}</h1>${x}</header>`;
const addb = (a, l) => `<button class="btn m" data-a="${a}">${I('plus')}${l}</button>`;
const mon = () =>
  `<div class="mon"><button data-a="m" data-id="-1" aria-label="Bulan sebelumnya">${I('l')}</button><b>${fm(ui.m)}</b><button data-a="m" data-id="1" aria-label="Bulan berikutnya" ${ui.m >= nowM() ? 'disabled' : ''}>${I('r')}</button></div>`;
function txrow(t, wd) {
  const tr = t.type == 'transfer',
    c = cat(t.cat);
  return `<button class="row" data-a="tx" data-id="${h(t.id)}">${tr ? ic('swap', 4) : ic(c.icon, c.c)}<span><b>${h(t.title || c.name)}</b><small>${tr ? h(acc(t.acc).name) + ' ke ' + h(acc(t.to).name) : h(c.name) + ', ' + h(acc(t.acc).name)}${wd ? ', ' + fd(t.date, { day: 'numeric', month: 'short' }) : ''}</small></span><span class="r ${t.type == 'in' ? 'in' : ''}"><b>${t.type == 'in' ? '+' : t.type == 'out' ? '−' : ''}${R(t.amount)}</b></span></button>`;
}
const sorted = (l) =>
  l
    .map((t, i) => [t, i])
    .sort((a, b) => (a[0].date == b[0].date ? b[1] - a[1] : a[0].date < b[0].date ? 1 : -1))
    .map((x) => x[0]);
const duerow = (u) =>
  `<button class="row" data-a="${u.a}" data-id="${h(u.id)}">${ic(u.icon, u.c)}<span><b>${h(u.name)}</b><small class="${days(u.date) <= 2 && u.type != 'in' ? 'out' : ''}">${when(u.date)}</small></span>${u.n ? `<span class="r ${u.type == 'in' ? 'in' : ''}"><b>${u.type == 'in' ? '+' : ''}${R(u.n)}</b></span>` : I('r')}</button>`;
function budrow(id, m, f) {
  const c = cat(id),
    l = db.budgets[id],
    s = f.c[id] || 0,
    p = (s / l) * 100,
    sis = l - s,
    dl = m == nowM() ? new Date(D(m).getFullYear(), D(m).getMonth() + 1, 0).getDate() - new Date().getDate() + 1 : 0;
  return `<button class="item" style="display:block;width:100%" data-a="bud" data-id="${h(id)}"><span class="hd"><b>${h(c.name)}</b><span class="r"><b>${R(s)}</b> <small>dari ${R(l)}</small></span></span>${bar(p, p > 100 ? 'o' : p >= 80 ? 'w' : '')}<small class="${p > 100 ? 'out' : ''}">${p > 100 ? `Lewat ${R(-sis)}` : `Sisa ${R(sis)}${dl > 1 && sis > 0 ? `, sekitar ${R(sis / dl)} per hari` : ''}${p >= 80 ? ' (hampir habis)' : ''}`}</small></button>`;
}
const KIND = {
  properti: ['Properti dan tanah', 'house', 0],
  barang: ['Kendaraan dan elektronik', 'car', 4],
  emas: ['Emas dan logam mulia', 'gem', 3],
  investasi: ['Investasi', 'chart', 1],
};

const V = {
  beranda() {
    const f = flow((ui.m = nowM())),
      bs = Object.keys(db.budgets)
        .sort((a, b) => (f.c[b] || 0) / db.budgets[b] - (f.c[a] || 0) / db.budgets[a])
        .slice(0, 3);
    const kosong = !db.tx.length && !db.accounts.some((a) => a.opening);
    return (
      top('Dompetku', 0, `<button class="ib" data-a="lock" aria-label="Kunci aplikasi">${I('lock')}</button>`) +
      `<div class="cols"><div><div class="wallet"><div class="cards">${db.accounts.map((a) => `<button class="card" style="background:${C[a.c % 5]}" data-a="toacc" data-id="${h(a.id)}"><span>${h(a.name)}</span><span class="r">${R(bal(a.id))}</span></button>`).join('')}</div><div class="pocket"><small>Total saldo</small><strong>${R(cash())}</strong><button class="ey" data-a="hide" aria-label="${ui.hide ? 'Tampilkan' : 'Sembunyikan'} nominal">${I(ui.hide ? 'eyeoff' : 'eye')}</button><div class="duo"><div><small>Masuk bulan ini</small><b>${R(f.in)}</b></div><div><small>Keluar bulan ini</small><b>${R(f.out)}</b></div></div></div></div><div id="sync">${syncline()}</div>${kosong ? '<div class="empty" style="margin-top:12px"><p style="margin-bottom:12px">Mulai dengan mengisi saldo awal tiap rekening.</p><a class="btn m" style="text-decoration:none" href="#rekening">Isi saldo awal</a></div>' : ''}
 <section><div class="hd"><h2>Anggaran paling terpakai</h2><a class="lk" href="#anggaran">Lihat semua</a></div>${bs.map((b) => budrow(b, ui.m, f)).join('') || '<div class="empty">Belum ada anggaran.</div>'}</section></div>
 <div><section><div class="hd"><h2>Akan jatuh tempo</h2><a class="lk" href="#rutin">Atur tagihan</a></div>${upcoming().slice(0, 4).map(duerow).join('') || '<div class="empty">Tidak ada yang jatuh tempo.</div>'}</section>
 <section><div class="hd"><h2>Transaksi terakhir</h2><a class="lk" href="#transaksi">Lihat semua</a></div>${
   sorted(db.tx)
     .slice(0, 6)
     .map((t) => txrow(t, 1))
     .join('') || '<div class="empty">Belum ada transaksi. Tekan tombol tambah untuk mulai.</div>'
 }</section></div></div>`
    );
  },
  transaksi() {
    const sel = (id, l, o) =>
      `<select class="pick" id="${id}" aria-label="${l}"><option value="">${l}</option>${o.map((x) => `<option value="${h(x.id)}" ${ui[id] == x.id ? 'selected' : ''}>${h(x.name)}</option>`).join('')}</select>`;
    return `<div class="narrow">${top('Transaksi')}${mon()}<label class="srch">${I('search')}<input id="q" type="search" placeholder="Cari nama, catatan, atau tag" aria-label="Cari transaksi" value="${h(ui.q)}"></label><div class="chips scroll">${[
      ['', 'Semua'],
      ['in', 'Masuk'],
      ['out', 'Keluar'],
      ['transfer', 'Transfer'],
    ]
      .map(
        ([k, l]) => `<button class="chip" data-a="ftype" data-id="${k}" aria-pressed="${ui.type == k}">${l}</button>`,
      )
      .join(
        '',
      )}${sel('acc', 'Semua rekening', db.accounts)}${sel('cat', 'Semua kategori', db.cats)}</div><div id="tl">${tlist()}</div></div>`;
  },
  aset() {
    const n = net(),
      parts = [
        ['Saldo', cash(), '#1f3fc4'],
        ...Object.entries(KIND).map(([k, v]) => [v[0], aset(k), C[v[2]]]),
        ['Piutang', piu(), '#d0bff0'],
      ].filter((p) => p[1] > 0),
      tot = parts.reduce((s, p) => s + p[1], 0);
    return (
      top('Aset', 0, addb('newasset', 'Aset')) +
      `<div class="cols"><div><div class="sum"><small>Kekayaan bersih</small><strong>${R(n)}</strong><div class="duo"><div><small>Total harta</small><b>${R(tot)}</b></div><div><small>Total utang</small><b>${R(uta())}</b></div></div></div>
 <section><h2>Susunan harta</h2><div class="stackbar">${parts.map((p) => `<i title="${p[0]}" style="background:${p[2]};width:${(p[1] / tot) * 100}%"></i>`).join('')}</div>${parts.map((p) => `<div class="row" style="min-height:0"><i style="width:14px;height:14px;border-radius:5px;background:${p[2]}"></i><span>${p[0]}</span><span class="r"><b>${R(p[1])}</b><small>${((p[1] / tot) * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%</small></span></div>`).join('')}</section></div>
 <div>${
   Object.entries(KIND)
     .map(([k, v]) => {
       const l = db.assets.filter((a) => a.kind == k);
       return l.length
         ? `<section><div class="hd"><h2>${v[0]}</h2><b>${S(aset(k))}</b></div>${l
             .map((a) => {
               const g = val(a) - cost(a),
                 p = cost(a) ? (g / cost(a)) * 100 : 0;
               return `<button class="row" data-a="asset" data-id="${h(a.id)}">${ic(a.sub == 'Elektronik' ? 'laptop' : v[1], v[2])}<span><b>${h(a.name)}</b><small>${k == 'emas' ? a.gram.toLocaleString('id-ID') + ' gram' : h(a.sub || a.loc || '')}</small></span><span class="r"><b>${R(val(a))}</b><small class="${g < 0 ? 'out' : g > 0 ? 'in' : ''}">${g < 0 ? 'Turun' : g > 0 ? 'Naik' : 'Tetap'} ${g ? Math.abs(p).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%' : ''}</small></span></button>`;
             })
             .join('')}</section>`
         : '';
     })
     .join('') || '<div class="empty">Belum ada aset. Tambahkan rumah, kendaraan, emas, atau investasi.</div>'
 }
 <section><div class="hd"><span><h2>Harga emas per gram</h2><small>Dipakai untuk semua aset emas (isi manual)</small></span><button class="lk" data-a="gold">${R(db.gold)}</button></div></section></div></div>`
    );
  },
  menu() {
    const m = [
      ['laporan', 'chart', 4, 'Laporan', 'Arus kas dan pengeluaran per kategori'],
      ['anggaran', 'pie', 0, 'Anggaran', 'Batas belanja bulanan'],
      ['utang', 'hand', 3, 'Utang, piutang, cicilan', `Sisa utang ${S(uta())}, piutang ${S(piu())}`],
      ['target', 'target', 1, 'Target tabungan', db.goals.length + ' target berjalan'],
      ['rutin', 'cal', 2, 'Transaksi rutin dan tagihan', db.bills.length + ' jadwal'],
      ['rekening', 'card', 4, 'Rekening dan dompet', db.accounts.length + ' rekening'],
      ['kategori', 'tag', 0, 'Kategori', 'Atur kategori masuk dan keluar'],
      ['pengaturan', 'gear', 3, 'Pengaturan', 'PIN, sinkronisasi, unduh data'],
    ];
    return `<div class="narrow">${top('Lainnya')}${m.map(([u, i, c, t, s]) => `<a class="row" href="#${u}">${ic(i, c)}<span><b>${t}</b><small>${s}</small></span>${I('r')}</a>`).join('')}</div>`;
  },
  anggaran() {
    const f = flow(ui.m),
      k = Object.keys(db.budgets),
      tl = k.reduce((s, x) => s + db.budgets[x], 0),
      ts = k.reduce((s, x) => s + (f.c[x] || 0), 0);
    return `<div class="narrow">${top('Anggaran', 1, addb('newbud', 'Anggaran'))}${mon()}<div class="sum"><small>${tl >= ts ? 'Sisa anggaran' : 'Melewati anggaran'}</small><strong>${R(Math.abs(tl - ts))}</strong><small>Terpakai ${R(ts)} dari ${R(tl)}</small></div><section>${k.map((x) => budrow(x, ui.m, f)).join('') || '<div class="empty">Belum ada anggaran. Pilih kategori dan batas bulanannya.</div>'}</section></div>`;
  },
  utang() {
    const g = (k) => db.debts.filter((d) => d.kind == k),
      T = { cicilan: 'Cicilan', utang: 'Utang saya', piutang: 'Piutang (uang saya di orang lain)' };
    return `<div class="narrow">${top('Utang dan piutang', 1, addb('newdebt', 'Catat'))}<div class="sum duo" style="margin:0"><div><small>Harus saya bayar</small><b>${R(uta())}</b></div><div><small>Akan saya terima</small><b>${R(piu())}</b></div></div>${
      Object.keys(T)
        .map((k) =>
          g(k).length
            ? `<section><h2>${T[k]}</h2>${g(k)
                .map((d) => {
                  const s = left(d),
                    p = (1 - s / d.principal) * 100,
                    due = ddue(d);
                  return `<div class="item"><div class="hd"><span><b>${h(d.name)}</b><br><small>${s ? `${k == 'cicilan' ? R(d.monthly) + ' per bulan, berikutnya ' : 'Jatuh tempo '}${due ? fd(due) : 'tidak ditentukan'}` : 'Lunas'}</small></span><span class="r"><b>${R(s)}</b><br><small>sisa dari ${S(d.principal)}</small></span></div>${bar(p)}<small>${p.toLocaleString('id-ID', { maximumFractionDigits: 0 })}% sudah ${k == 'piutang' ? 'kembali' : 'dibayar'}${k == 'cicilan' && s ? `, sekitar ${Math.ceil(s / d.monthly)} kali lagi` : ''}${d.note ? '. ' + h(d.note) : ''}</small><div class="act">${s ? `<button class="btn m" data-a="payd" data-id="${h(d.id)}">${k == 'piutang' ? 'Catat diterima' : 'Catat bayar'}</button>` : ''}<button class="btn m s" data-a="edebt" data-id="${h(d.id)}">Ubah</button></div></div>`;
                })
                .join('')}</section>`
            : '',
        )
        .join('') || '<section class="empty">Belum ada catatan utang atau piutang.</section>'
    }</div>`;
  },
  target() {
    return `<div class="narrow">${top('Target tabungan', 1, addb('newgoal', 'Target'))}${
      db.goals
        .map((g) => {
          const s = saved(g),
            k = g.target - s,
            mo = Math.max(1, Math.round(days(g.due) / 30.4));
          return `<div class="item"><div class="hd"><span style="display:flex;gap:12px">${ic('target', g.c || 0)}<span><b>${h(g.name)}</b><br><small>${fd(g.due)}, di ${h(acc(g.acc).name)}</small></span></span><span class="r"><b>${R(s)}</b><br><small>dari ${R(g.target)}</small></span></div>${bar((s / g.target) * 100)}<small>${k <= 0 ? 'Tercapai' : `Kurang ${R(k)}. Sisihkan sekitar ${R(k / mo)} per bulan agar tepat waktu.`}</small><div class="act"><button class="btn m" data-a="payg" data-id="${h(g.id)}">Setor tabungan</button><button class="btn m s" data-a="egoal" data-id="${h(g.id)}">Ubah</button></div></div>`;
        })
        .join('') || '<div class="empty">Belum ada target. Contohnya dana darurat atau uang muka rumah.</div>'
    }</div>`;
  },
  rutin() {
    const l = db.bills.map((b) => ({ ...b, d: nextDue(b) })).sort((a, b) => (a.d < b.d ? -1 : 1)),
      mo = (t) => db.bills.reduce((s, b) => s + (b.type == t ? b.amount / (b.freq == 'tahun' ? 12 : 1) : 0), 0);
    return `<div class="narrow">${top('Rutin dan tagihan', 1, addb('newbill', 'Jadwal'))}<div class="sum duo" style="margin:0"><div><small>Tagihan per bulan</small><b>${R(mo('out'))}</b></div><div><small>Pemasukan rutin</small><b>${R(mo('in'))}</b></div></div><section>${l.map((b) => `<div class="item"><div class="hd"><span style="display:flex;gap:12px">${ic(cat(b.cat).icon, cat(b.cat).c)}<span><b>${h(b.name)}</b><br><small class="${days(b.d) <= 2 && b.type != 'in' ? 'out' : ''}">${fd(b.d)}${days(b.d) <= 30 ? ', ' + when(b.d).toLowerCase() : ''}</small></span></span><span class="r ${b.type}"><b>${b.type == 'in' ? '+' : '−'}${R(b.amount)}</b><br><small>tiap ${b.freq}</small></span></div><div class="act"><button class="btn m" data-a="pay" data-id="${h(b.id)}">${b.type == 'in' ? 'Catat diterima' : 'Catat bayar'}</button><button class="btn m s" data-a="ebill" data-id="${h(b.id)}">Ubah</button></div></div>`).join('') || '<div class="empty">Belum ada jadwal rutin.</div>'}</section></div>`;
  },
  laporan() {
    const ms = [5, 4, 3, 2, 1, 0].map((i) => addM(nowM(), -i));
    if (!ms.includes(ui.m)) ui.m = nowM();
    const fs = ms.map(flow),
      mx = Math.max(1, ...fs.flatMap((f) => [f.in, f.out])),
      f = flow(ui.m),
      pv = flow(addM(ui.m, -1)),
      cs = Object.entries(f.c).sort((a, b) => b[1] - a[1]),
      s = f.in - f.out,
      big = cs[0]?.[1] || 1;
    return (
      top('Laporan', 1) +
      `<div class="cols"><div><div class="sum"><small>${s >= 0 ? 'Sisa uang' : 'Kekurangan'} ${fm(ui.m)}</small><strong>${R(Math.abs(s))}</strong><small>${f.in ? `${Math.abs(Math.round((s / f.in) * 100))}% dari pemasukan ${s >= 0 ? 'tidak terpakai' : 'lebih banyak keluar'}` : 'Belum ada pemasukan bulan ini'}</small><div class="duo"><div><small>Pemasukan</small><b>${R(f.in)}</b></div><div><small>Pengeluaran</small><b>${R(f.out)}</b></div></div></div><section><div class="hd"><h2>Arus kas 6 bulan</h2></div><div class="key"><span>Masuk</span><span>Keluar</span></div><div class="chart">${ms.map((m, i) => `<button data-a="setm" data-id="${m}" aria-pressed="${m == ui.m}" aria-label="${fm(m)}, masuk ${R(fs[i].in)}, keluar ${R(fs[i].out)}"><div><i style="height:${(fs[i].in / mx) * 100}%"></i><i style="height:${(fs[i].out / mx) * 100}%"></i></div>${fd(m, { month: 'short' })}</button>`).join('')}</div><small>Tekan satu bulan untuk melihat rinciannya.</small></section></div><div><section><h2>Pengeluaran per kategori</h2>${
        cs
          .map(([id, n]) => {
            const c = cat(id),
              d = n - (pv.c[id] || 0);
            return `<button class="item" style="display:block;width:100%" data-a="tocat" data-id="${h(id)}"><span class="hd"><b>${h(c.name)}</b><b>${R(n)}</b></span>${bar((n / big) * 100)}<small>${Math.round((n / f.out) * 100)}% dari total. ${!pv.c[id] ? 'Tidak ada bulan sebelumnya' : d == 0 ? 'Sama dengan bulan sebelumnya' : `${d > 0 ? 'Naik' : 'Turun'} ${R(Math.abs(d))} dari bulan sebelumnya`}</small></button>`;
          })
          .join('') || '<div class="empty">Belum ada pengeluaran di bulan ini.</div>'
      }</section></div></div>`
    );
  },
  rekening() {
    return `<div class="narrow">${top('Rekening', 1, addb('newacc', 'Rekening'))}<div class="sum"><small>Total saldo</small><strong>${R(cash())}</strong></div><section>${db.accounts.map((a) => `<button class="row" data-a="eacc" data-id="${h(a.id)}">${ic(a.type == 'Tunai' ? 'coin' : 'card', a.c)}<span><b>${h(a.name)}</b><small>${h(a.type)}</small></span><span class="r"><b>${R(bal(a.id))}</b></span></button>`).join('')}</section></div>`;
  },
  kategori() {
    return `<div class="narrow">${top('Kategori', 1, addb('newcat', 'Kategori'))}${[
      ['out', 'Pengeluaran'],
      ['in', 'Pemasukan'],
    ]
      .map(
        ([k, l]) =>
          `<section><h2>${l}</h2>${db.cats
            .filter((c) => c.kind == k && !c.x)
            .map(
              (c) =>
                `<button class="row" data-a="ecat" data-id="${h(c.id)}">${ic(c.icon, c.c)}<span><b>${h(c.name)}</b></span>${I('r')}</button>`,
            )
            .join('')}</section>`,
      )
      .join('')}</div>`;
  },
  pengaturan() {
    return `<div class="narrow">${top('Pengaturan', 1)}<div id="sync">${syncline()}</div>${[
      ['sync', 'swap', 1, 'Sinkronkan sekarang', 'Kirim perubahan dan ambil data terbaru'],
      ['pin', 'lock', 4, 'Ganti PIN', 'Perangkat lain perlu masuk lagi'],
      ['gold', 'gem', 3, 'Harga emas per gram', db.gold ? R(db.gold) : 'Belum diisi'],
      ['csv', 'list', 2, 'Unduh semua transaksi', 'File CSV untuk Excel atau Spreadsheet'],
      ['forget', 'x', 0, 'Keluar dari perangkat ini', 'Menghapus salinan data di browser ini'],
    ]
      .map(
        ([a, i, c, t, s]) =>
          `<button class="row" data-a="${a}">${ic(i, c)}<span><b>${t}</b><small>${s}</small></span>${I('r')}</button>`,
      )
      .join('')}</div>`;
  },
};
function syncline() {
  const n = sync.queue.length + sync.files.length,
    w = n ? `${n} perubahan menunggu dikirim` : '',
    [c, t] =
      sync.status == 'pin'
        ? ['bad', 'PIN sudah diganti. Tekan untuk memasukkan PIN baru']
        : sync.status == 'penuh'
          ? ['bad', 'Gagal menyimpan di perangkat ini. Periksa ruang penyimpanan']
          : sync.busy
            ? ['wait', 'Menyinkronkan...']
            : sync.status == 'offline'
              ? ['wait', (navigator.onLine ? 'Server belum terhubung' : 'Sedang offline') + (w ? ', ' + w : '')]
              : sync.status == 'galat'
                ? ['bad', sync.msg]
                : n
                  ? ['wait', w]
                  : ['', 'Tersimpan di Spreadsheet'];
  return `<button class="sync ${c}" data-a="sync">${h(t)}</button>`;
}
function tlist() {
  const q = ui.q.toLowerCase(),
    l = sorted(
      db.tx.filter(
        (t) =>
          t.date.startsWith(ui.m) &&
          (!ui.type || t.type == ui.type) &&
          (!ui.acc || t.acc == ui.acc || t.to == ui.acc) &&
          (!ui.cat || t.cat == ui.cat || (ui.cat == 'admin' && t.fee)) &&
          (!q || [t.title, t.note, t.tags, cat(t.cat).name].join(' ').toLowerCase().includes(q)),
      ),
    );
  if (!l.length) return `<div class="empty">Tidak ada transaksi yang cocok di ${fm(ui.m)}.</div>`;
  const s = (k) => l.reduce((a, t) => a + (t.type == k ? t.amount : 0), 0);
  let o = `<p><small>${l.length} transaksi. Masuk ${R(s('in'))}, keluar ${R(s('out'))}</small></p>`,
    d = '';
  for (const t of l) {
    if (t.date != d) {
      d = t.date;
      const n = l
        .filter((x) => x.date == d)
        .reduce((a, x) => a + (x.type == 'in' ? x.amount : x.type == 'out' ? -x.amount : 0), 0);
      o += `<div class="day"><span>${days(d) == 0 ? 'Hari ini' : days(d) == -1 ? 'Kemarin' : fd(d, { weekday: 'long', day: 'numeric', month: 'long' })}</span><span>${n > 0 ? '+' : ''}${n ? R(n) : ''}</span></div>`;
    }
    o += txrow(t);
  }
  return o;
}

const view = () => (V[location.hash.slice(1)] ? location.hash.slice(1) : 'beranda');
let shown = '';
function render() {
  if (!db) return;
  const v = view(),
    y = scrollY;
  app.innerHTML = `<div class="w">${V[v]()}<footer class="cr">${COPYRIGHT}. Hak cipta dilindungi.</footer></div>`;
  const n = (k, i, l) =>
    `<a href="#${k}" ${k == v || (k == 'menu' && !['beranda', 'transaksi', 'aset'].includes(v)) ? 'aria-current="page"' : ''}>${I(i)}${l}</a>`;
  $('#nav').innerHTML =
    '<b>Dompetku</b>' +
    n('beranda', 'home', 'Beranda') +
    n('transaksi', 'list', 'Transaksi') +
    `<button data-a="newtx" aria-label="Catat transaksi">${I('plus')}<span>Catat transaksi</span></button>` +
    n('aset', 'gem', 'Aset') +
    n('menu', 'grid', 'Lainnya');
  scrollTo(0, v == shown ? y : 0);
  shown = v;
}
addEventListener('hashchange', () => {
  if (dlg.open) dlg.close();
  render();
});
const go = (v) => {
  if (view() == v) render();
  else location.hash = v;
};

/* formulir */
let F = null;
const tmp = new Map(),
  ids = (s) =>
    String(s || '')
      .split(',')
      .filter(Boolean);
/** Mengisi tempat lampiran dengan foto atau tautan PDF. */
function loadFiles() {
  for (const el of dlg.querySelectorAll('[data-file]')) {
    const id = el.dataset.file;
    Promise.resolve(tmp.get(id) || store.getFile(id)).then(
      (f) => {
        if (!el.isConnected) return;
        const u = URL.createObjectURL(
            new Blob([Uint8Array.from(atob(f.data), (c) => c.charCodeAt())], { type: f.mime }),
          ),
          a = document.createElement('a');
        a.href = u;
        a.target = '_blank';
        a.rel = 'noopener';
        if (f.mime == 'application/pdf') a.textContent = 'Buka PDF';
        else {
          const m = new Image();
          m.src = u;
          m.alt = 'Lampiran';
          a.append(m);
          a.style.cssText = 'width:100%;height:100%';
        }
        el.replaceWith(a);
      },
      (e) => {
        el.textContent = e.message;
      },
    );
  }
}
/** Menyimpan lampiran baru yang benar-benar dipakai saat formulir disimpan. */
const keep = async (s) => {
  for (const id of ids(s))
    if (tmp.has(id)) {
      await store.addFile(id, tmp.get(id));
      tmp.delete(id);
    }
};
async function pickFiles(input) {
  const list = [...input.files],
    f = F;
  read();
  for (const x of list)
    try {
      const o = await store.prepare(x),
        id = 'f' + uid();
      if (F != f) return;
      tmp.set(id, o);
      f.vals.files = [...ids(f.vals.files), id].join(',');
      f.err.files = '';
    } catch (e) {
      f.err.files = h(e.message);
    }
  if (F == f) {
    read();
    draw();
  }
}
function form(o, vals = {}) {
  F = { o, vals, err: {} };
  draw();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
function draw() {
  const { o, vals: v, err } = F,
    fs = o.fields(v);
  dlg.innerHTML = `<form novalidate><div class="dh"><h2 id="dt">${o.title}</h2><button type="button" class="ib" data-a="close" aria-label="Tutup">${I('x')}</button></div>${o.pre ? o.pre(v) : ''}${fs
    .map((f) => {
      const id = 'f-' + f.k,
        x = v[f.k] ?? '',
        e = `<small>${f.hint || ''}</small><small class="err" id="e-${f.k}">${err[f.k] || ''}</small>`;
      if (f.t == 'seg')
        return `<fieldset class="f"><legend>${f.l}</legend><div class="seg">${f.o.map(([a, b]) => `<label><input type="radio" name="${f.k}" id="${id}-${a}" value="${a}" ${x == a ? 'checked' : ''}><span>${b}</span></label>`).join('')}</div></fieldset>`;
      if (f.t == 'cat')
        return `<fieldset class="f"><legend>${f.l}</legend><div class="cg">${f.o.map((c) => `<label><input type="radio" name="${f.k}" id="${id}-${h(c.id)}" value="${h(c.id)}" ${x == c.id ? 'checked' : ''}><span>${ic(c.icon, c.c)}${h(c.name)}</span></label>`).join('')}</div>${e}</fieldset>`;
      if (f.t == 'files')
        return `<div class="f"><label>${f.l} <small>(boleh kosong)</small></label><div class="files">${ids(x)
          .map(
            (i) =>
              `<div><span data-file="${h(i)}">Memuat</span><button type="button" class="rm" data-a="rmfile" data-id="${h(i)}" aria-label="Hapus lampiran">${I('x')}</button></div>`,
          )
          .join(
            '',
          )}<label>${I('plus')}Tambah<input type="file" id="f-file" accept="image/*,application/pdf" multiple aria-label="Tambah lampiran"></label></div>${e}</div>`;
      const at = `id="${id}" name="${f.k}" aria-describedby="e-${f.k}"`;
      return `<div class="f"><label for="${id}">${f.l}${f.opt ? ' <small>(boleh kosong)</small>' : ''}</label>${f.t == 'select' ? `<select ${at}>${f.o.map(([a, b]) => `<option value="${h(a)}" ${x == a ? 'selected' : ''}>${h(b)}</option>`).join('')}</select>` : f.t == 'area' ? `<textarea ${at}>${h(x)}</textarea>` : f.t == 'money' ? `<input ${at} data-money inputmode="numeric" autocomplete="off" class="${f.big ? 'big' : ''}" placeholder="Rp0" value="${x ? 'Rp' + dot(x) : ''}">` : `<input ${at} type="${f.t || 'text'}" ${f.t == 'number' ? 'step="any" min="0"' : ''} ${f.max ? `maxlength="${f.max}" inputmode="numeric"` : ''} value="${h(x)}">`}${e}</div>`;
    })
    .join(
      '',
    )}<div class="foot">${o.del ? '<button type="button" class="btn d" data-a="fdel">Hapus</button>' : ''}${o.again ? '<button type="submit" class="btn s" value="again">Simpan, catat lagi</button>' : ''}<button type="submit" class="btn" value="ok">${o.ok || 'Simpan'}</button></div></form>`;
  loadFiles();
}
function read() {
  for (const f of F.o.fields(F.vals)) {
    const e = dlg.querySelector('form').elements[f.k];
    if (!e || f.t == 'files') continue;
    F.vals[f.k] = f.t == 'money' ? num(e.value) : f.t == 'number' ? (e.value === '' ? '' : +e.value) : e.value;
  }
  return F.vals;
}
dlg.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.money !== undefined) {
    const n = num(t.value);
    t.value = n ? 'Rp' + dot(n) : '';
  }
});
dlg.addEventListener('change', (e) => {
  if (e.target.id == 'f-file') {
    pickFiles(e.target);
    return;
  }
  if (F && F.o.live?.includes(e.target.name)) {
    const id = e.target.id;
    read();
    F.o.fix?.(F.vals, e.target.name);
    draw();
    document.getElementById(id)?.focus();
  }
});
let saving = false;
dlg.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (saving) return;
  const v = read(),
    err = {};
  for (const f of F.o.fields(v))
    if ((!f.opt && f.t != 'seg' && !v[f.k] && v[f.k] !== 0) || (f.t == 'money' && !f.opt && !f.zero && !v[f.k]))
      err[f.k] = f.need || 'Isi dulu bagian ini.';
  Object.assign(err, F.o.check?.(v));
  F.err = err;
  const k = Object.keys(err)[0];
  if (k) {
    draw();
    (document.getElementById('f-' + k) || dlg.querySelector(`[name="${k}"]`))?.focus();
    return;
  }
  const o = F.o,
    f = F,
    again = e.submitter?.value == 'again';
  saving = true;
  let bad;
  try {
    await keep(v.files);
    bad = await o.save(v);
  } catch (x) {
    bad = {};
    toast(x.message);
  } finally {
    saving = false;
  }
  if (F != f) return;
  if (bad) {
    F.err = bad;
    draw();
    return;
  }
  if (again) txform({ type: v.type, acc: v.acc, to: v.to, date: v.date });
  else dlg.close();
});
dlg.addEventListener('close', () => {
  F = null;
  tmp.clear();
  dlg.innerHTML = '';
});
dlg.addEventListener('click', (e) => {
  if (e.target == dlg) dlg.close();
});
const put = (l, v, msg) => {
  if (v.id) {
    const i = db[l].findIndex((x) => x.id == v.id);
    if (i < 0) db[l].push(v);
    else db[l][i] = v;
  } else db[l].push({ ...v, id: uid() });
  save(msg);
};
const del = (l, id, msg) => () => {
  db[l] = db[l].filter((x) => x.id != id);
  dlg.close();
  save(msg);
};
const accO = () => db.accounts.map((a) => [a.id, `${a.name} (${R(bal(a.id))})`]),
  catO = (k) => db.cats.filter((c) => c.kind == k && !c.x);
const defAcc = () => sorted(db.tx).find((t) => t.type == 'out')?.acc || db.accounts[0]?.id;

function favs() {
  const m = {};
  for (const t of db.tx)
    if (t.type == 'out' && !t.ref && t.title) ((m[t.title + t.cat] ??= { n: 0, t }).n++, (m[t.title + t.cat].t = t));
  return Object.values(m)
    .sort((a, b) => b.n - a.n)
    .slice(0, 5)
    .map((x) => x.t);
}
let FV = [];
function txform(v = {}) {
  const e = v.id;
  FV = favs();
  form(
    {
      title: e ? 'Ubah transaksi' : 'Catat transaksi',
      again: !e,
      live: ['type'],
      fix: (x) => {
        x.cat = '';
      },
      pre: (x) =>
        e || x.type != 'out'
          ? ''
          : `<div class="chips scroll" style="margin-bottom:10px">${FV.map((t, i) => `<button type="button" class="chip" data-a="fav" data-id="${i}">${h(t.title)}</button>`).join('')}</div>`,
      fields: (x) => [
        {
          k: 'type',
          l: 'Jenis',
          t: 'seg',
          o: [
            ['out', 'Keluar'],
            ['in', 'Masuk'],
            ['transfer', 'Transfer'],
          ],
        },
        { k: 'amount', l: 'Nominal', t: 'money', big: 1, need: 'Isi nominalnya.' },
        ...(x.type == 'transfer'
          ? [
              { k: 'acc', l: 'Dari', t: 'select', o: accO() },
              { k: 'to', l: 'Ke', t: 'select', o: accO() },
              { k: 'fee', l: 'Biaya admin', t: 'money', opt: 1 },
            ]
          : [
              {
                k: 'cat',
                l: 'Kategori',
                t: 'cat',
                o: x.cat && cat(x.cat).x ? [cat(x.cat)] : catO(x.type),
                need: 'Pilih satu kategori.',
              },
              { k: 'acc', l: x.type == 'in' ? 'Masuk ke' : 'Dibayar dari', t: 'select', o: accO() },
            ]),
        {
          k: 'title',
          l: x.type == 'in' ? 'Sumber' : x.type == 'out' ? 'Nama barang atau tempat' : 'Keterangan',
          opt: 1,
        },
        { k: 'date', l: 'Tanggal', t: 'date' },
        { k: 'note', l: 'Catatan', t: 'area', opt: 1 },
        { k: 'tags', l: 'Tag', opt: 1, hint: 'Pisahkan dengan koma, misalnya liburan, kantor' },
        { k: 'files', l: 'Foto struk atau bukti', t: 'files', opt: 1 },
      ],
      check: (x) =>
        x.type == 'transfer' && x.acc == x.to && !x.ref ? { to: 'Pilih rekening tujuan yang berbeda.' } : {},
      save: (x) =>
        put(
          'tx',
          {
            ...x,
            fee: x.type == 'transfer' ? x.fee || 0 : 0,
            to: x.type == 'transfer' ? x.to : '',
            cat: x.type == 'transfer' ? '' : x.cat,
          },
          e ? 'Perubahan disimpan' : 'Transaksi disimpan',
        ),
      del: e && del('tx', v.id, 'Transaksi dihapus'),
    },
    { type: 'out', acc: defAcc(), to: db.accounts.find((a) => a.id != (v.acc || defAcc()))?.id, date: today(), ...v },
  );
}
const payForm = (title, ok, v, mk, msg, hint) =>
  form(
    {
      title,
      ok,
      fields: () => [
        { k: 'amount', l: 'Nominal', t: 'money', big: 1, hint },
        { k: 'acc', l: v.lab || 'Rekening', t: 'select', o: accO() },
        { k: 'date', l: 'Tanggal', t: 'date' },
        { k: 'note', l: 'Catatan', opt: 1 },
      ],
      check: (x) => (v.max && x.amount > v.max ? { amount: `Paling banyak ${R(v.max)}, sesuai sisanya.` } : {}),
      save: (x) => {
        db.tx.push({ id: uid(), tags: '', fee: 0, date: x.date, amount: x.amount, acc: x.acc, note: x.note, ...mk(x) });
        save(msg);
      },
    },
    { amount: v.amount, acc: v.acc, date: today() },
  );
const viaO = () => [['', 'Jangan catat ke rekening'], ...accO()];
function debtform(v = { kind: 'utang' }) {
  const e = v.id;
  form(
    {
      title: e ? 'Ubah catatan' : 'Catat utang atau piutang',
      live: ['kind'],
      fields: (x) => [
        ...(e
          ? []
          : [
              {
                k: 'kind',
                l: 'Jenis',
                t: 'seg',
                o: [
                  ['utang', 'Utang'],
                  ['piutang', 'Piutang'],
                  ['cicilan', 'Cicilan'],
                ],
              },
            ]),
        {
          k: 'name',
          l: x.kind == 'cicilan' ? 'Nama cicilan' : x.kind == 'piutang' ? 'Siapa yang meminjam' : 'Meminjam dari',
        },
        { k: 'principal', l: x.kind == 'cicilan' ? 'Total yang harus dibayar' : 'Jumlah pinjaman', t: 'money' },
        { k: 'before', l: 'Sudah dibayar sebelum dicatat di sini', t: 'money', opt: 1 },
        ...(x.kind == 'cicilan'
          ? [
              { k: 'monthly', l: 'Cicilan per bulan', t: 'money' },
              { k: 'day', l: 'Tanggal bayar tiap bulan', t: 'number' },
            ]
          : [
              { k: 'due', l: 'Jatuh tempo', t: 'date', opt: 1 },
              ...(e
                ? []
                : [
                    {
                      k: 'via',
                      l: x.kind == 'utang' ? 'Uang diterima di' : 'Uang diambil dari',
                      t: 'select',
                      o: viaO(),
                      opt: 1,
                    },
                  ]),
            ]),
        { k: 'note', l: 'Catatan', t: 'area', opt: 1 },
      ],
      check: (x) =>
        x.kind == 'cicilan' && (x.day < 1 || x.day > 31)
          ? { day: 'Isi antara 1 dan 31.' }
          : x.before > x.principal
            ? { before: 'Tidak boleh lebih dari jumlah pinjaman.' }
            : {},
      save: (x) => {
        const { via, ...d } = x;
        d.before = d.before || 0;
        if (!e) d.start = today();
        if (via)
          db.tx.push({
            id: uid(),
            date: today(),
            type: x.kind == 'utang' ? 'in' : 'out',
            amount: x.principal,
            cat: x.kind == 'utang' ? 'utangpokok' : 'beripiutang',
            acc: via,
            title: (x.kind == 'utang' ? 'Pinjaman dari ' : 'Pinjaman ke ') + x.name,
            note: '',
            tags: '',
            fee: 0,
          });
        put('debts', d, 'Catatan disimpan');
      },
      del: e && del('debts', v.id, 'Catatan dihapus'),
    },
    { ...v },
  );
}
const goalform = (v = { acc: db.accounts[0]?.id, c: db.goals.length }) =>
  form(
    {
      title: v.id ? 'Ubah target' : 'Target baru',
      fields: () => [
        { k: 'name', l: 'Nama target' },
        { k: 'target', l: 'Jumlah yang dituju', t: 'money' },
        { k: 'before', l: 'Sudah terkumpul', t: 'money', opt: 1 },
        { k: 'due', l: 'Ingin tercapai pada', t: 'date' },
        { k: 'acc', l: 'Disimpan di', t: 'select', o: accO() },
      ],
      save: (x) => put('goals', { ...x, before: x.before || 0 }, 'Target disimpan'),
      del: v.id && del('goals', v.id, 'Target dihapus'),
    },
    { ...v },
  );
const billform = (v = { type: 'out', freq: 'bulan', day: 1, month: 1, acc: defAcc() }) =>
  form(
    {
      title: v.id ? 'Ubah jadwal' : 'Jadwal rutin baru',
      live: ['type', 'freq'],
      fix: (x, n) => {
        if (n == 'type') x.cat = '';
      },
      fields: (x) => [
        {
          k: 'type',
          l: 'Jenis',
          t: 'seg',
          o: [
            ['out', 'Tagihan'],
            ['in', 'Pemasukan'],
          ],
        },
        { k: 'name', l: 'Nama' },
        { k: 'amount', l: 'Nominal', t: 'money', hint: 'Bisa diubah saat mencatat, misalnya untuk listrik' },
        { k: 'cat', l: 'Kategori', t: 'cat', o: catO(x.type), need: 'Pilih satu kategori.' },
        { k: 'acc', l: 'Rekening', t: 'select', o: accO() },
        {
          k: 'freq',
          l: 'Berulang',
          t: 'seg',
          o: [
            ['bulan', 'Tiap bulan'],
            ['tahun', 'Tiap tahun'],
          ],
        },
        { k: 'day', l: 'Tanggal', t: 'number' },
        ...(x.freq == 'tahun'
          ? [
              {
                k: 'month',
                l: 'Bulan',
                t: 'select',
                o: [...Array(12)].map((_, i) => [i + 1, fd('2026-' + p2(i + 1), { month: 'long' })]),
              },
            ]
          : []),
      ],
      check: (x) => (x.day < 1 || x.day > 31 ? { day: 'Isi antara 1 dan 31.' } : {}),
      save: (x) => put('bills', { ...x, start: x.start || today() }, 'Jadwal disimpan'),
      del: v.id && del('bills', v.id, 'Jadwal dihapus'),
    },
    { ...v },
  );
function assetform(v = { kind: 'properti' }) {
  const e = v.id;
  form(
    {
      title: e ? 'Ubah aset' : 'Aset baru',
      live: ['kind', 'sub'],
      fix: (x, n) => {
        if (n == 'kind') x.sub = x.kind == 'barang' ? 'Kendaraan' : x.kind == 'investasi' ? 'Saham' : '';
      },
      fields: (x) => {
        const k = x.kind,
          B = { k: 'buy', l: 'Tanggal beli', t: 'date' },
          H = { k: 'cost', l: 'Harga beli', t: 'money' };
        return [
          ...(e
            ? []
            : [{ k: 'kind', l: 'Jenis aset', t: 'select', o: Object.entries(KIND).map(([a, b]) => [a, b[0]]) }]),
          ...(k == 'barang'
            ? [
                {
                  k: 'sub',
                  l: 'Golongan',
                  t: 'seg',
                  o: [
                    ['Kendaraan', 'Kendaraan'],
                    ['Elektronik', 'Elektronik'],
                  ],
                },
              ]
            : k == 'investasi'
              ? [
                  {
                    k: 'sub',
                    l: 'Golongan',
                    t: 'select',
                    o: ['Saham', 'Reksadana', 'Deposito', 'Obligasi', 'Kripto'].map((a) => [a, a]),
                  },
                ]
              : []),
          { k: 'name', l: 'Nama aset' },
          B,
          ...(k == 'properti'
            ? [
                H,
                { k: 'value', l: 'Perkiraan nilai sekarang', t: 'money' },
                { k: 'loc', l: 'Lokasi', opt: 1 },
                { k: 'land', l: 'Luas tanah (m²)', t: 'number', opt: 1 },
                { k: 'build', l: 'Luas bangunan (m²)', t: 'number', opt: 1 },
                { k: 'cert', l: 'Jenis dan nomor sertifikat', opt: 1 },
                { k: 'due', l: 'Batas bayar PBB', t: 'date', opt: 1 },
              ]
            : k == 'barang'
              ? [
                  H,
                  { k: 'rate', l: 'Penyusutan per tahun (%)', t: 'number', hint: 'Nilai turun otomatis tiap tahun' },
                  { k: 'serial', l: x.sub == 'Elektronik' ? 'Nomor seri' : 'Nomor polisi', opt: 1 },
                  { k: 'due', l: x.sub == 'Elektronik' ? 'Garansi sampai' : 'Pajak berikutnya', t: 'date', opt: 1 },
                ]
              : k == 'emas'
                ? [
                    { k: 'gram', l: 'Berat (gram)', t: 'number' },
                    { ...H, l: 'Total harga beli' },
                    { k: 'loc', l: 'Disimpan di', opt: 1 },
                  ]
                : [
                    {
                      k: 'units',
                      l: x.sub == 'Deposito' ? 'Jumlah bilyet' : x.sub == 'Saham' ? 'Jumlah lembar' : 'Jumlah unit',
                      t: 'number',
                      hint: x.sub == 'Saham' ? '1 lot berisi 100 lembar' : '',
                    },
                    {
                      k: 'avg',
                      l: x.sub == 'Deposito' ? 'Nominal per bilyet' : 'Harga beli rata-rata per unit',
                      t: 'money',
                    },
                    {
                      k: 'price',
                      l: x.sub == 'Deposito' ? 'Nilai sekarang per bilyet' : 'Harga sekarang per unit',
                      t: 'money',
                    },
                    { k: 'loc', l: 'Bank atau aplikasi', opt: 1 },
                    { k: 'due', l: 'Jatuh tempo', t: 'date', opt: 1 },
                  ]),
          ...(e
            ? []
            : [
                {
                  k: 'via',
                  l: 'Dibeli dari rekening',
                  t: 'select',
                  o: viaO(),
                  opt: 1,
                  hint: 'Pilih bila saldonya perlu berkurang sekarang',
                },
              ]),
          { k: 'files', l: 'Foto atau dokumen', t: 'files', opt: 1 },
        ];
      },
      check: (x) => (x.kind == 'barang' && x.rate >= 100 ? { rate: 'Isi kurang dari 100.' } : {}),
      save: (x) => {
        const { via, ...a } = x;
        if (via)
          db.tx.push({
            id: uid(),
            date: x.buy,
            type: 'out',
            amount: Math.round(cost(x)),
            cat: 'beliaset',
            acc: via,
            title: 'Beli ' + x.name,
            note: '',
            tags: '',
            fee: 0,
          });
        put('assets', a, 'Aset disimpan');
      },
      del: e && del('assets', v.id, 'Aset dihapus'),
    },
    { buy: today(), rate: 15, ...v },
  );
}
function detail(t, rows, btn, files) {
  F = null;
  dlg.innerHTML = `<div class="det"><div class="dh"><h2 id="dt">${t}</h2><button class="ib" data-a="close" aria-label="Tutup">${I('x')}</button></div>${rows
    .filter((r) => r[1])
    .map(
      ([a, b]) =>
        `<div class="row"><small>${a}</small><span class="r" style="white-space:normal"><b>${b}</b></span></div>`,
    )
    .join('')}${
    ids(files).length
      ? `<div class="files" style="margin:12px 0">${ids(files)
          .map((i) => `<div><span data-file="${h(i)}">Memuat</span></div>`)
          .join('')}</div>`
      : ''
  }<div class="foot">${btn}</div></div>`;
  if (!dlg.open) dlg.showModal();
  loadFiles();
}
const PAL = ['Merah muda', 'Hijau', 'Ungu', 'Pasir', 'Biru'].map((n, i) => [i, n]);

const A = {
  undo() {
    if (undo) {
      const ops = undo;
      undo = null;
      store.apply(db, ops);
      last = store.clone(db);
      store.commit(ops);
      render();
      toast('Dikembalikan');
    }
  },
  close() {
    dlg.close();
  },
  fdel() {
    F.o.del();
  },
  m(id) {
    ui.m = addM(ui.m, +id);
    render();
  },
  setm(id) {
    ui.m = id;
    render();
  },
  hide() {
    ui.hide = !ui.hide;
    localStorage.setItem('dompetku-hide', ui.hide ? '1' : '');
    render();
  },
  toacc(id) {
    Object.assign(ui, { acc: id, cat: '', type: '', q: '' });
    go('transaksi');
  },
  tocat(id) {
    Object.assign(ui, { cat: id, acc: '', type: '', q: '' });
    go('transaksi');
  },
  ftype(id) {
    ui.type = id;
    render();
  },
  rmfile(id) {
    read();
    F.vals.files = ids(F.vals.files)
      .filter((x) => x != id)
      .join(',');
    draw();
  },
  newtx() {
    if (!db.accounts.length) {
      accform();
      toast('Tambahkan rekening dulu');
      return;
    }
    txform();
  },
  fav(i) {
    const t = FV[i];
    read();
    Object.assign(F.vals, { amount: t.amount, cat: t.cat, acc: t.acc, title: t.title });
    F.err = {};
    draw();
  },
  tx(id) {
    const t = by('tx', id);
    detail(
      (t.type == 'in' ? '+' : t.type == 'out' ? '−' : '') + R(t.amount),
      [
        ['Nama', h(t.title)],
        ['Kategori', t.type == 'transfer' ? 'Transfer' : h(cat(t.cat).name)],
        [t.type == 'transfer' ? 'Dari' : 'Rekening', h(acc(t.acc).name)],
        ['Ke', t.to ? h(acc(t.to).name) : ''],
        ['Biaya admin', t.fee ? R(t.fee) : ''],
        ['Tanggal', fd(t.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })],
        ['Catatan', h(t.note)],
        ['Tag', h(t.tags)],
      ],
      `<button class="btn s" data-a="dup" data-id="${h(id)}">Catat ulang</button><button class="btn" data-a="etx" data-id="${h(id)}">Ubah</button>`,
      t.files,
    );
  },
  etx(id) {
    txform({ ...by('tx', id) });
  },
  dup(id) {
    const { id: _, ref, files, ...t } = by('tx', id);
    txform({ ...t, date: today() });
  },
  asset(id) {
    const a = by('assets', id),
      g = val(a) - cost(a);
    detail(
      h(a.name),
      [
        ['Nilai sekarang', R(val(a))],
        ['Harga beli', R(cost(a))],
        [g < 0 ? 'Penurunan' : 'Kenaikan', g ? R(Math.abs(g)) : ''],
        ['Jenis', h(a.sub || KIND[a.kind][0])],
        ['Tanggal beli', fd(a.buy)],
        ['Berat', a.gram ? a.gram.toLocaleString('id-ID') + ' gram' : ''],
        ['Jumlah', a.units ? a.units.toLocaleString('id-ID') : ''],
        ['Harga rata-rata', a.avg ? R(a.avg) : ''],
        ['Harga sekarang', a.price ? R(a.price) : ''],
        ['Penyusutan', a.kind == 'barang' ? a.rate + '% per tahun' : ''],
        ['Lokasi atau tempat', h(a.loc)],
        ['Luas tanah', a.land ? h(a.land) + ' m²' : ''],
        ['Luas bangunan', a.build ? h(a.build) + ' m²' : ''],
        ['Sertifikat', h(a.cert)],
        [a.sub == 'Elektronik' ? 'Nomor seri' : 'Nomor polisi', h(a.serial)],
        [
          a.kind == 'properti'
            ? 'Batas PBB'
            : a.sub == 'Kendaraan'
              ? 'Pajak berikutnya'
              : a.sub == 'Elektronik'
                ? 'Garansi sampai'
                : 'Jatuh tempo',
          a.due ? fd(a.due) : '',
        ],
      ],
      `<button class="btn" data-a="easset" data-id="${h(id)}">Ubah atau perbarui nilai</button>`,
      a.files,
    );
  },
  easset(id) {
    assetform({ ...by('assets', id) });
  },
  newasset() {
    assetform();
  },
  gold() {
    form(
      {
        title: 'Harga emas per gram',
        fields: () => [{ k: 'gold', l: 'Harga hari ini', t: 'money', big: 1 }],
        save: (x) => {
          db.gold = x.gold;
          save('Harga emas disimpan');
        },
      },
      { gold: db.gold },
    );
  },
  bud(id) {
    form(
      {
        title: 'Anggaran ' + h(cat(id).name),
        fields: () => [{ k: 'n', l: 'Batas per bulan', t: 'money', big: 1 }],
        save: (x) => {
          db.budgets[id] = x.n;
          save('Anggaran disimpan');
        },
        del() {
          delete db.budgets[id];
          dlg.close();
          save('Anggaran dihapus');
        },
      },
      { n: db.budgets[id] },
    );
  },
  newbud() {
    form({
      title: 'Anggaran baru',
      fields: () => [
        {
          k: 'c',
          l: 'Kategori',
          t: 'cat',
          o: catO('out').filter((c) => !db.budgets[c.id]),
          need: 'Pilih satu kategori.',
        },
        { k: 'n', l: 'Batas per bulan', t: 'money', big: 1 },
      ],
      save: (x) => {
        db.budgets[x.c] = x.n;
        save('Anggaran disimpan');
      },
    });
  },
  newdebt() {
    debtform();
  },
  edebt(id) {
    debtform({ ...by('debts', id) });
  },
  payd(id) {
    const d = by('debts', id),
      s = left(d),
      p = d.kind == 'piutang';
    payForm(
      (p ? 'Terima dari ' : 'Bayar ') + h(d.name),
      p ? 'Catat diterima' : 'Catat bayar',
      { amount: Math.min(d.monthly || s, s), max: s, acc: db.accounts[0]?.id, lab: p ? 'Masuk ke' : 'Dibayar dari' },
      () => ({
        type: p ? 'in' : 'out',
        cat: p ? 'kembali' : d.kind == 'cicilan' ? 'cicilan' : 'bayarutang',
        title: (p ? 'Dari ' : 'Bayar ') + d.name,
        ref: id,
      }),
      'Pembayaran dicatat',
      'Sisa ' + R(s),
    );
  },
  newgoal() {
    goalform();
  },
  egoal(id) {
    goalform({ ...by('goals', id) });
  },
  payg(id) {
    const g = by('goals', id);
    payForm(
      'Setor ' + h(g.name),
      'Simpan setoran',
      { acc: defAcc(), lab: 'Diambil dari' },
      () => ({ type: 'transfer', cat: '', to: g.acc, title: 'Setor ' + g.name.toLowerCase(), ref: id }),
      'Setoran dicatat',
      `Dipindahkan ke ${h(acc(g.acc).name)}`,
    );
  },
  newbill() {
    billform();
  },
  ebill(id) {
    billform({ ...by('bills', id) });
  },
  pay(id) {
    const b = by('bills', id),
      i = b.type == 'in';
    payForm(
      h(b.name),
      i ? 'Catat diterima' : 'Catat bayar',
      { amount: b.amount, acc: b.acc, lab: i ? 'Masuk ke' : 'Dibayar dari' },
      () => ({ type: b.type, cat: b.cat, title: b.name, ref: id }),
      i ? 'Pemasukan dicatat' : 'Tagihan dibayar',
      'Jatuh tempo ' + fd(nextDue(b)),
    );
  },
  newacc() {
    accform();
  },
  eacc(id) {
    accform({ ...by('accounts', id) });
  },
  newcat() {
    catform();
  },
  ecat(id) {
    catform({ ...by('cats', id) });
  },
  pin() {
    form({
      title: 'Ganti PIN',
      fields: () => [
        { k: 'old', l: 'PIN lama', t: 'password', max: 6 },
        { k: 'pw', l: 'PIN baru, 6 angka', t: 'password', max: 6 },
        { k: 'pw2', l: 'Ulangi PIN baru', t: 'password', max: 6 },
      ],
      check: (x) =>
        !/^\d{6}$/.test(x.pw) ? { pw: 'PIN harus 6 angka.' } : x.pw != x.pw2 ? { pw2: 'PIN baru tidak sama.' } : {},
      save: async (x) => {
        try {
          await store.changePin(x.old, x.pw);
          toast('PIN diganti');
        } catch (e) {
          return { old: h(e.message) };
        }
      },
    });
  },
  sync() {
    if (sync.status == 'pin') {
      pin = '';
      lockmsg = 'PIN sudah diganti di perangkat lain. Masukkan PIN baru.';
      drawLock();
      return;
    }
    store.sync(true);
  },
  csv() {
    const q = (s) =>
        '"' +
        String(s ?? '')
          .replace(/^([=+@-])/, "'$1")
          .replace(/"/g, '""') +
        '"',
      J = { in: 'masuk', out: 'keluar', transfer: 'transfer' },
      t =
        '\ufeff' +
        [
          'tanggal,jenis,nominal,kategori,rekening,tujuan,biaya_admin,nama,catatan,tag',
          ...sorted(db.tx).map((t) =>
            [
              t.date,
              J[t.type],
              t.amount,
              t.cat && cat(t.cat).name,
              acc(t.acc).name,
              t.to ? acc(t.to).name : '',
              t.fee || 0,
              t.title,
              t.note,
              t.tags,
            ]
              .map(q)
              .join(','),
          ),
        ].join('\n'),
      a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv' }));
    a.download = `dompetku-transaksi-${today()}.csv`;
    a.click();
    toast(db.tx.length + ' transaksi diunduh');
  },
  forget() {
    const n = sync.queue.length + sync.files.length;
    detail(
      'Keluar dari perangkat ini?',
      [
        ['Akibatnya', 'Salinan data di browser ini dihapus. Data di Spreadsheet tetap ada.'],
        ['Perhatian', n ? `${n} perubahan belum terkirim dan akan hilang. Sinkronkan dulu.` : ''],
      ],
      '<button class="btn s" data-a="close">Batal</button><button class="btn" data-a="doforget">Keluar</button>',
    );
  },
  async doforget() {
    dlg.close();
    await store.forget();
    showLock();
  },
  async lock() {
    await store.lock();
    showLock();
  },
  key(k) {
    if (busy) return;
    if (k == 'x') pin = pin.slice(0, -1);
    else if (pin.length < 6) pin += k;
    lockmsg = '';
    drawLock();
    if (pin.length == 6) tryPin();
  },
};

/* kunci PIN */
let pin = '',
  lockmsg = '',
  busy = false;
function drawLock() {
  const l = $('#lock'),
    f = l.contains(document.activeElement) ? document.activeElement.dataset.id : '';
  l.hidden = false;
  app.inert = $('#nav').inert = true;
  if (!store.apiUrl()) {
    l.innerHTML = `<h1>Dompetku</h1><form id="url" novalidate><label for="api">Tempel URL Web App dari Apps Script</label><input id="api" type="url" placeholder="https://script.google.com/macros/s/.../exec" autocomplete="off"><button class="btn">Hubungkan</button></form><p role="status">${lockmsg || 'Langkah membuatnya ada di README. Isi js/config.js agar tidak perlu menempel di tiap perangkat.'}</p><span class="cp">${COPYRIGHT}</span>`;
    return;
  }
  l.innerHTML = `<h1>Dompetku</h1><p role="status">${busy ? 'Memeriksa PIN...' : h(lockmsg) || 'Masukkan PIN 6 angka.'}</p><div class="dots" role="img" aria-label="${pin.length} angka terisi">${[...Array(6)].map((_, i) => `<i class="${i < pin.length ? 'y' : ''}"></i>`).join('')}</div><div class="keys" aria-busy="${busy}">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'x'].map((k) => (k === '' ? '<button tabindex="-1" aria-hidden="true"></button>' : `<button data-a="key" data-id="${k}" ${k == 'x' ? 'aria-label="Hapus satu angka"' : ''}>${k == 'x' ? I('back') : k}</button>`)).join('')}</div><span class="cp">${COPYRIGHT}</span>`;
  if (f) l.querySelector(`[data-id="${f}"]`)?.focus();
}
function showLock() {
  db = last = undo = null;
  pin = '';
  lockmsg = '';
  if (dlg.open) dlg.close();
  app.innerHTML = '';
  try {
    $('#toast').hidePopover();
  } catch {}
  drawLock();
}
async function tryPin() {
  busy = true;
  drawLock();
  try {
    await store.unlock(pin);
    db = sync.db;
    last = store.clone(db);
    $('#lock').hidden = true;
    app.inert = $('#nav').inert = false;
    shown = '';
    render();
  } catch (e) {
    lockmsg = e.code ? e.message : 'Penyimpanan browser tidak bisa dipakai. Jangan gunakan mode penyamaran.';
  } finally {
    busy = false;
    pin = '';
    if (!$('#lock').hidden) drawLock();
  }
}
$('#lock').addEventListener('submit', (e) => {
  e.preventDefault();
  const u = $('#api').value.trim();
  if (store.validUrl(u)) {
    localStorage.setItem('dompetku-url', u);
    lockmsg = '';
  } else lockmsg = 'URL belum benar. Alamatnya diawali https://script.google.com dan diakhiri /exec.';
  drawLock();
});
addEventListener('keydown', (e) => {
  if (!$('#lock').hidden && store.apiUrl()) {
    if (/^\d$/.test(e.key)) A.key(e.key);
    else if (e.key == 'Backspace') A.key('x');
  }
});
let left0 = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) left0 = Date.now();
  else if (db) {
    if (Date.now() - left0 > KUNCI_OTOMATIS_MENIT * 60000) A.lock();
    else store.sync(true);
  }
});
const accform = (v = { type: 'Bank', c: db.accounts.length % 5 }) =>
  form(
    {
      title: v.id ? 'Ubah rekening' : 'Rekening baru',
      fields: () => [
        { k: 'name', l: 'Nama rekening' },
        {
          k: 'type',
          l: 'Jenis',
          t: 'seg',
          o: [
            ['Bank', 'Bank'],
            ['E-wallet', 'E-wallet'],
            ['Tunai', 'Tunai'],
          ],
        },
        { k: 'opening', l: 'Saldo awal', t: 'money', opt: 1, hint: 'Saldo sebelum transaksi pertama dicatat' },
        { k: 'c', l: 'Warna kartu', t: 'select', o: PAL },
      ],
      save: (x) => put('accounts', { ...x, c: +x.c, opening: x.opening || 0 }, 'Rekening disimpan'),
      del:
        v.id &&
        (() => {
          if (
            db.tx.some((t) => t.acc == v.id || t.to == v.id) ||
            db.goals.some((g) => g.acc == v.id) ||
            db.bills.some((b) => b.acc == v.id)
          ) {
            toast('Rekening ini masih dipakai, jadi tidak bisa dihapus');
            return;
          }
          del('accounts', v.id, 'Rekening dihapus')();
        }),
    },
    { ...v },
  );
const catform = (v = { kind: 'out', icon: 'dots', c: 0, x: 0 }) =>
  form(
    {
      title: v.id ? 'Ubah kategori' : 'Kategori baru',
      fields: () => [
        ...(v.id
          ? []
          : [
              {
                k: 'kind',
                l: 'Untuk',
                t: 'seg',
                o: [
                  ['out', 'Pengeluaran'],
                  ['in', 'Pemasukan'],
                ],
              },
            ]),
        { k: 'name', l: 'Nama kategori' },
        {
          k: 'icon',
          l: 'Ikon',
          t: 'cat',
          o: [
            ['food', 'Makan'],
            ['cart', 'Belanja'],
            ['car', 'Kendaraan'],
            ['bolt', 'Listrik'],
            ['heart', 'Kesehatan'],
            ['play', 'Hiburan'],
            ['gift', 'Hadiah'],
            ['house', 'Rumah'],
            ['shirt', 'Pakaian'],
            ['book', 'Buku'],
            ['work', 'Kerja'],
            ['laptop', 'Laptop'],
            ['coin', 'Uang'],
            ['dots', 'Lainnya'],
          ].map(([id, name]) => ({ id, icon: id, name, c: 4 })),
        },
        { k: 'c', l: 'Warna', t: 'select', o: PAL },
      ],
      save: (x) => put('cats', { ...x, c: +x.c }, 'Kategori disimpan'),
      del:
        v.id &&
        (() => {
          if (db.tx.some((t) => t.cat == v.id) || db.bills.some((b) => b.cat == v.id) || db.budgets[v.id]) {
            toast('Kategori ini masih dipakai, jadi tidak bisa dihapus');
            return;
          }
          del('cats', v.id, 'Kategori dihapus')();
        }),
    },
    { ...v },
  );

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (b) A[b.dataset.a](b.dataset.id);
});
app.addEventListener('input', (e) => {
  if (e.target.id == 'q') {
    ui.q = e.target.value;
    $('#tl').innerHTML = tlist();
  }
});
app.addEventListener('change', (e) => {
  if (['acc', 'cat'].includes(e.target.id)) {
    ui[e.target.id] = e.target.value;
    $('#tl').innerHTML = tlist();
  }
});
/* data terbaru dari server masuk ke layar tanpa mengganggu yang sedang diketik */
store.onChange(() => {
  if (!db || !sync.db) return;
  if (sync.pulled) {
    sync.pulled = false;
    db = sync.db;
    last = store.clone(db);
    undo = null;
    if (document.activeElement?.id != 'q') render();
    else $('#tl').innerHTML = tlist();
  }
  const el = $('#sync');
  if (el) el.innerHTML = syncline();
});
drawLock();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
