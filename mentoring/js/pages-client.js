/* Halaman klien: beranda, pemesanan, menunggu mentor, pesanan, transaksi & kredit, beli paket. */
(function () {
  'use strict';
  const A = window.App;
  const { esc, rp, avatar, TYPE, ic, $, $$ } = A;
  const C = ['client'];

  function openOrderNote(o) {
    if (o.status === 'SEARCHING' || o.status === 'OFFERED')
      return `<a class="note warn" href="#/waiting/${o.id}">${ic('hourglass')}<div class="grow"><b>Mencari mentor</b><div class="small">${TYPE[o.type].label}. Ketuk untuk melihat status.</div></div></a>`;
    if (o.status === 'ACTIVE')
      return `<a class="note ok" href="#/session/${o.id}">${ic(TYPE[o.type].icon)}<div class="grow"><b>Sesi sedang berlangsung</b><div class="small">Bersama ${esc(o.mentor && o.mentor.name)}. Ketuk untuk masuk.</div></div></a>`;
    if (o.status === 'ACCEPTED')
      return `<a class="note info" href="#/orders">${ic('calendar')}<div class="grow"><b>Sesi terjadwal ${A.fmtDT(o.startAt)}</b><div class="small">Bersama ${esc(o.mentor && o.mentor.name)}</div></div></a>`;
    return '';
  }

  /* ---------- Beranda ---------- */
  A.route('#/home', { roles: C }, async ({ view, onLeave, isCurrent }) => {
    A.setTitle('Primajana Mentor');
    const [pub, online] = await Promise.all([A.loadPublic(), A.api('listMentors', { onlineOnly: true })]);
    const u = A.S.user;
    const cr = (A.S.sync && A.S.sync.credits) || A.S.credits || { chat: 0, video: 0 };
    view.innerHTML = `
      <section class="band">
        <div class="row between"><h2 style="margin:0">Halo, ${esc(u.name.split(' ')[0])}</h2><a href="#/buy" class="btn white sm">Beli sesi</a></div>
        <div class="credit" id="credits">${credits(cr)}</div>
      </section>
      <div id="openOrders" class="stack"></div>
      <div class="sec"><h2>Konsultasi sekarang</h2></div>
      <div class="grid2">
        <a class="tile" href="#/book?type=chat&mode=instant"><div class="ico">${ic('chat')}</div><div class="t">Chat</div><div class="small muted">${rp(pub.prices.chat)}, ${pub.sessionMinutes} menit</div></a>
        <a class="tile" href="#/book?type=video&mode=instant"><div class="ico">${ic('video')}</div><div class="t">Video call</div><div class="small muted">${rp(pub.prices.video)}, ${pub.sessionMinutes} menit</div></a>
      </div>
      <div class="rows" style="margin-top:10px"><a class="r" href="#/book?mode=scheduled">${ic('calendar')}<div class="grow"><div class="t">Jadwalkan sesi</div><div class="small muted">Pilih tanggal dan jam yang cocok</div></div><span class="chev">${ic('chev', 'sm')}</span></a></div>
      <div class="sec"><h2>Mentor online</h2><a href="#/mentors" class="small">Lihat semua</a></div>
      ${online.length ? `<div class="hscroll">${online.slice(0, 12).map(m => `<a class="mini" href="#/mentor/${esc(m.id)}">${avatar(m.photoUrl, m.name, '', true)}
        <div class="ellipsis" style="font-weight:500;font-size:13.5px">${esc(m.name)}</div><div class="small muted">${m.ratingCount ? 'Rating ' + m.ratingAvg.toFixed(1) : 'Mentor baru'}</div></a>`).join('')}</div>`
        : '<div class="panel small muted">Belum ada mentor yang online. Anda tetap bisa <a href="#/book?mode=scheduled">menjadwalkan sesi</a>.</div>'}
      <div class="sec"><h2>Bidang mentoring</h2></div>
      <div class="grid3">${pub.categories.map(c => `<a class="cat" href="#/mentors?cat=${esc(c.id)}">${A.catIcon(c.id)}${esc(c.name)}</a>`).join('')}</div>`;
    const paint = s => {
      if (!isCurrent()) return;
      if (s.credits) $('#credits').innerHTML = credits(s.credits);
      $('#openOrders').innerHTML = (s.openOrders || []).map(openOrderNote).join('');
    };
    if (A.S.sync) paint(A.S.sync);
    onLeave(A.onSync(paint));
    A.doSync();
  });
  function credits(cr) {
    return `<div><b>${cr.chat}</b><span>kredit chat</span></div><div><b>${cr.video}</b><span>kredit video call</span></div>`;
  }

  /* ---------- Pemesanan ---------- */
  A.route('#/book', { roles: C, noNav: true }, async ({ view, q }) => {
    A.setTitle('Pesan konsultasi', { back: '#/home' });
    const pub = await A.loadPublic();
    const s = await A.api('sync', { since: Date.now() });
    const cr = s.credits;
    const st = { type: q.type || 'chat', mode: q.mode || 'instant', category: q.cat || '', mentor: q.mentor || '' };
    const tomorrow = new Date(A.now() + 864e5).toLocaleDateString('en-CA');
    const times = []; for (let h = 6; h <= 22; h++) for (const mm of ['00', '30']) times.push(String(h).padStart(2, '0') + ':' + mm);
    view.innerHTML = `
      <form id="f">
        <div class="panel"><h3>Layanan</h3>
          <div class="choice">${['chat', 'video'].map(t => `<label><input type="radio" name="type" value="${t}" ${st.type === t ? 'checked' : ''}>${ic(TYPE[t].icon)}<span><span class="t">${TYPE[t].label}</span>
            <span class="small muted">${rp(pub.prices[t])}<br>Sisa ${cr[t]} kredit</span></span></label>`).join('')}</div>
          <div id="noCredit"></div></div>
        <div class="panel"><h3>Waktu</h3>
          <div class="choice"><label><input type="radio" name="mode" value="instant" ${st.mode === 'instant' ? 'checked' : ''}>${ic('bolt')}<span><span class="t">Sekarang</span><span class="small muted">Mentor yang online</span></span></label>
            <label><input type="radio" name="mode" value="scheduled" ${st.mode === 'scheduled' ? 'checked' : ''}>${ic('calendar')}<span><span class="t">Jadwalkan</span><span class="small muted">Tanggal dan jam</span></span></label></div>
          <div id="when" class="${st.mode === 'scheduled' ? '' : 'hidden'}">
            <div class="grid2" style="margin-top:4px">
              <div><label class="f" for="dt">Tanggal</label><input type="date" id="dt" min="${new Date(A.now()).toLocaleDateString('en-CA')}" value="${tomorrow}"></div>
              <div><label class="f" for="tm">Jam (WITA)</label><select id="tm">${times.map(t => `<option ${t === '10:00' ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
            </div>
            <div class="hint">Jam mengikuti WITA (UTC+8). Durasi sesi ${pub.sessionMinutes} menit.</div>
          </div></div>
        <div class="panel"><h3>Kebutuhan Anda</h3>
          <label class="f" for="cat" style="margin-top:4px">Bidang</label>
          <select name="category" id="cat"><option value="">Semua bidang</option>${pub.categories.map(c => `<option value="${esc(c.id)}" ${st.category === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
          <label class="f" for="topic">Ceritakan singkat apa yang ingin dibahas</label>
          <textarea id="topic" name="topic" required minlength="10" maxlength="1000" placeholder="Contoh: Saya ingin masukan untuk esai motivasi beasiswa LPDP. Tenggatnya dua minggu lagi."></textarea></div>
        <div class="panel"><div class="row between"><h3 style="margin:0">Mentor</h3><span class="small muted" id="cnt"></span></div>
          <p class="small muted" style="margin:4px 0 10px">Pilih otomatis agar sistem menghubungi mentor dengan rating terbaik. Jika mentor tidak merespons dalam ${pub.offerTimeoutSec} detik, permintaan dialihkan ke mentor berikutnya, hingga ${pub.maxAttempts || 3} mentor.</p>
          <div id="mlist"><div class="spinner"></div></div></div>
        <button class="btn block" id="go" style="margin-top:16px">Cari mentor</button>
        <p class="center small muted" style="margin-top:8px">Menggunakan 1 kredit. Kredit kembali otomatis jika mentor tidak ditemukan.</p>
      </form>`;
    const f = $('#f');
    const scheduledIso = () => {
      const d = $('#dt').value, t = $('#tm').value;
      return d && t ? new Date(d + 'T' + t + ':00+08:00').toISOString() : '';
    };
    let seq = 0;
    const refresh = async () => {
      st.type = f.elements.type.value; st.mode = f.elements.mode.value; st.category = f.elements.category.value;
      $('#when').classList.toggle('hidden', st.mode !== 'scheduled');
      $('#go').textContent = st.mode === 'scheduled' ? 'Kirim permintaan jadwal' : 'Cari mentor';
      $('#noCredit').innerHTML = cr[st.type] < 1 ? `<div class="note warn" style="margin-top:10px">${ic('alert')}<div>Kredit ${TYPE[st.type].label.toLowerCase()} Anda habis.</div><a class="act" href="#/buy?type=${st.type}">Beli kredit</a></div>` : '';
      const my = ++seq;
      $('#mlist').innerHTML = '<div class="spinner"></div>';
      try {
        const list = await A.api('availableMentors', { type: st.type, mode: st.mode, category: st.category, scheduledAt: st.mode === 'scheduled' ? scheduledIso() : '' });
        if (my !== seq) return;
        $('#cnt').textContent = list.length + ' tersedia';
        if (st.mentor && !list.some(m => m.id === st.mentor)) st.mentor = '';
        const opt = (val, inner) => `<label class="r" style="cursor:pointer"><input type="radio" name="mentorId" value="${esc(val)}" ${st.mentor === val ? 'checked' : ''}>${inner}</label>`;
        $('#mlist').innerHTML = (list.length ? `<div class="rows">` + opt('', `<span class="ico" style="width:36px;height:36px;border-radius:50%;background:var(--mist);color:var(--blue);display:grid;place-items:center">${ic('bolt', 'sm')}</span><div class="grow"><div class="t">Otomatis</div><div class="small muted">Rating terbaik yang tersedia</div></div>`) +
          list.map(m => opt(m.id, `${avatar(m.photoUrl, m.name, 'sm', st.mode === 'instant' ? true : undefined)}<div class="grow"><div class="t ellipsis">${esc(m.name)}</div>
            <div class="small muted ellipsis">${m.ratingCount ? 'Rating ' + m.ratingAvg.toFixed(1) + ', ' : ''}${m.sessionsDone} sesi. ${esc(m.headline || '')}</div></div>
            <a href="#/mentor/${esc(m.id)}" class="small" onclick="event.stopPropagation()">Profil</a>`)).join('') + '</div>'
          : `<div class="note warn">${ic('info')}<div>${st.mode === 'instant' ? 'Belum ada mentor online untuk pilihan ini. Coba jadwalkan sesi atau pilih bidang lain.' : 'Tidak ada mentor yang tersedia di jam ini. Coba jam atau tanggal lain.'}</div></div>`);
        $('#go').disabled = !list.length || cr[st.type] < 1;
      } catch (e) { if (my === seq) $('#mlist').innerHTML = `<div class="note err">${ic('alert')}<div>${esc(e.message)}</div></div>`; }
    };
    f.addEventListener('change', e => { if (e.target.name === 'mentorId') { st.mentor = e.target.value; return; } if (e.target.name !== 'topic') refresh(); });
    f.onsubmit = e => {
      e.preventDefault();
      const d = A.formData(f);
      A.busy($('#go'), async () => {
        try {
          const o = await A.api('createOrder', { type: d.type, mode: d.mode, category: d.category, topic: d.topic, mentorId: d.mentorId || '', scheduledAt: d.mode === 'scheduled' ? scheduledIso() : '' });
          A.doSync();
          if (o.status === 'FAILED') { A.toast(o.failReason, 'err'); location.hash = '#/orders'; }
          else location.hash = '#/waiting/' + o.id;
        } catch (err) { if (err.code === 'NO_CREDIT') location.hash = '#/buy?type=' + d.type; throw err; }
      });
    };
    refresh();
  });

  /* ---------- Menunggu mentor ---------- */
  A.route('#/waiting/:id', { roles: C, noNav: true }, async ({ view, params, onLeave, isCurrent }) => {
    A.setTitle('Mencari mentor', { back: '#/home' });
    let o = await A.api('getOrder', { orderId: params.id });
    let tick = null, poll = null, skew = 0;
    const left = () => Math.max(0, Math.ceil((new Date(o.offerAt).getTime() + o.offerTimeoutSec * 1000 - (Date.now() + skew)) / 1000));
    const stop = () => { clearInterval(tick); clearTimeout(poll); };
    const draw = () => {
      if (!isCurrent()) return;
      if (o.status === 'ACTIVE') { location.replace('#/session/' + o.id); return; }
      if (o.status === 'ACCEPTED') {
        stop();
        view.innerHTML = `<div class="empty"><div class="ico">${ic('checkCircle')}</div><h2>Jadwal dikonfirmasi</h2>
          <div class="rows" style="text-align:left;margin:16px 0"><div class="r">${avatar(o.mentor.photoUrl, o.mentor.name)}<div><div class="t">${esc(o.mentor.name)}</div><div class="small muted">${esc(o.mentor.headline || '')}</div></div></div></div>
          <p>Sesi ${TYPE[o.type].label.toLowerCase()} pada ${A.fmtDT(o.startAt)}. Pengingat dikirim 10 menit sebelum mulai.</p>
          <a class="btn" href="#/orders">Lihat pesanan</a></div>`;
        return;
      }
      if (o.status === 'FAILED' || o.status === 'CANCELLED') {
        stop();
        view.innerHTML = `<div class="empty"><div class="ico">${ic('info')}</div><h2>${o.status === 'FAILED' ? 'Mentor belum ditemukan' : 'Pesanan dibatalkan'}</h2>
          <p>${esc(o.failReason || 'Kredit sudah dikembalikan ke akun Anda.')}</p>
          <div class="row" style="justify-content:center"><a class="btn" href="#/book?type=${o.type}&mode=scheduled">Jadwalkan sesi</a><a class="btn outline" href="#/book?type=${o.type}&mode=instant">Coba lagi</a></div></div>`;
        return;
      }
      const l = left();
      view.innerHTML = `<div class="center">
        <div class="search-anim"><div class="core">${ic(TYPE[o.type].icon, 'lg')}</div></div>
        <h2>Menghubungi mentor</h2>
        <p class="muted" style="margin-bottom:4px">Mentor ke-${Math.max(1, o.attempts)} dari ${o.maxAttempts}${o.status === 'OFFERED' ? `, sisa waktu respons <b id="left">${l}</b> detik` : ''}</p>
        ${o.status === 'OFFERED' ? `<div class="progress"><div id="bar" style="width:${l / o.offerTimeoutSec * 100}%"></div></div>` : ''}
        <p class="small muted" style="margin-top:12px">Jika mentor tidak merespons, sistem langsung menghubungi mentor lain yang tersedia.${o.mode === 'scheduled' ? '<br>Jadwal yang diminta: ' + A.fmtDT(o.scheduledAt) : ''}</p>
        <div class="panel" style="text-align:left;margin:18px 0"><div class="small muted">Kebutuhan Anda</div><div class="pre">${esc(o.topic)}</div></div>
        <button class="btn outline" id="cancel">Batalkan pencarian</button></div>`;
      $('#cancel').onclick = async () => {
        if (!(await A.confirmModal('Batalkan pencarian?', 'Kredit akan dikembalikan ke akun Anda.', 'Batalkan pencarian', true))) return;
        A.busy($('#cancel'), async () => { o = await A.api('cancelOrder', { orderId: o.id }); A.doSync(); draw(); });
      };
    };
    const refresh = async () => {
      try { o = await A.api('getOrder', { orderId: params.id }, { retries: 0 }); skew = new Date(o.serverTime).getTime() - Date.now(); draw(); } catch (e) {}
      if (isCurrent() && ['SEARCHING', 'OFFERED'].indexOf(o.status) >= 0) poll = setTimeout(refresh, 2500);
    };
    skew = new Date(o.serverTime).getTime() - Date.now();
    draw();
    tick = setInterval(() => {
      const el = $('#left'), bar = $('#bar'); if (!el) return;
      const l = left(); el.textContent = l; if (bar) bar.style.width = (l / o.offerTimeoutSec * 100) + '%';
    }, 500);
    poll = setTimeout(refresh, 2500);
    onLeave(stop);
  });

  /* ---------- Daftar pesanan (klien & mentor) ---------- */
  A.renderOrders = async function ({ view }, role) {
    A.setTitle(role === 'mentor' ? 'Sesi saya' : 'Pesanan saya');
    const list = await A.api('myOrders');
    const groups = {
      now: list.filter(o => ['SEARCHING', 'OFFERED', 'ACCEPTED', 'ACTIVE'].indexOf(o.status) >= 0),
      done: list.filter(o => o.status === 'COMPLETED'),
      other: list.filter(o => o.status === 'FAILED' || o.status === 'CANCELLED'),
    };
    let tab = 'now';
    view.innerHTML = `<div class="seg"><button data-t="now" class="on">Berjalan (${groups.now.length})</button><button data-t="done">Selesai (${groups.done.length})</button><button data-t="other">Batal</button></div><div id="ol"></div>`;
    const card = o => {
      const other = role === 'mentor' ? o.client : o.mentor;
      const actions = [];
      if (o.status === 'ACTIVE') actions.push(`<a class="btn sm green" href="#/session/${o.id}">Masuk ke sesi</a>`);
      if (o.status === 'SEARCHING' || o.status === 'OFFERED') actions.push(`<a class="btn sm soft" href="#/waiting/${o.id}">Lihat status</a>`);
      if (o.status === 'ACCEPTED') actions.push(`<button class="btn sm outline" data-cancel="${o.id}">Batalkan jadwal</button>`);
      if (o.status === 'COMPLETED' && role === 'client' && !o.rating) actions.push(`<a class="btn sm" href="#/session/${o.id}">Beri penilaian</a>`);
      if (o.status === 'COMPLETED') actions.push(`<a class="btn sm soft" href="#/session/${o.id}">Riwayat chat</a>`);
      return `<div class="panel">
        <div class="row between"><span class="small muted row" style="gap:6px">${ic(TYPE[o.type].icon, 'sm')}${TYPE[o.type].label}, ${o.mode === 'scheduled' ? 'terjadwal' : 'langsung'}${o.category ? ', ' + esc(o.category) : ''}</span>${A.chipStatus(o.status)}</div>
        ${other ? `<div class="row" style="margin-top:12px">${avatar(other.photoUrl, other.name, 'sm')}<div class="grow"><div style="font-weight:500">${esc(other.name)}</div><div class="small muted">${A.fmtDT(o.startAt || o.createdAt)}</div></div>
          ${role === 'mentor' && o.status === 'COMPLETED' ? `<b style="color:var(--green)">+${rp(o.mentorShare)}</b>` : ''}</div>` : `<div class="small muted" style="margin-top:8px">${A.fmtDT(o.scheduledAt || o.createdAt)}</div>`}
        <div class="small pre" style="margin-top:10px;color:var(--ink-2)">${esc(o.topic.length > 140 ? o.topic.slice(0, 140) + '...' : o.topic)}</div>
        ${o.rating ? `<div class="small" style="margin-top:6px">${A.stars(o.rating)} ${esc(o.review || '')}</div>` : ''}
        ${o.failReason && o.status !== 'COMPLETED' ? `<div class="small" style="margin-top:6px;color:var(--red)">${esc(o.failReason)}</div>` : ''}
        ${actions.length ? `<div class="row wrap" style="margin-top:12px;justify-content:flex-end">${actions.join('')}</div>` : ''}</div>`;
    };
    const draw = () => {
      const arr = groups[tab];
      $('#ol').innerHTML = arr.length ? arr.map(card).join('') : `<div class="empty"><div class="ico">${ic('inbox')}</div>${tab === 'now' ? 'Tidak ada sesi yang sedang berjalan.' : 'Belum ada riwayat.'}${role === 'client' && tab === 'now' ? '<br><a class="btn" style="margin-top:14px" href="#/book">Pesan konsultasi</a>' : ''}</div>`;
    };
    view.onclick = async e => {
      const t = e.target.closest('[data-t]');
      if (t) { tab = t.dataset.t; $$('.seg button', view).forEach(b => b.classList.toggle('on', b === t)); draw(); return; }
      const c = e.target.closest('[data-cancel]');
      if (c) {
        const msg = role === 'mentor' ? 'Sistem akan mencarikan mentor pengganti untuk klien.' : 'Kredit akan dikembalikan ke akun Anda.';
        if (!(await A.confirmModal('Batalkan jadwal ini?', msg, 'Batalkan jadwal', true))) return;
        A.busy(c, async () => { await A.api('cancelOrder', { orderId: c.dataset.cancel }); A.toast('Jadwal dibatalkan', 'ok'); A.router(); });
      }
    };
    draw();
  };
  A.route('#/orders', { roles: C }, ctx => A.renderOrders(ctx, 'client'));

  /* ---------- Transaksi & kredit ---------- */
  const REASON = { PURCHASE: 'Pembelian', ORDER: 'Dipakai untuk sesi', REFUND: 'Dikembalikan', ADMIN_REFUND: 'Dikembalikan admin', ADMIN_ADJUST: 'Penyesuaian admin', REVERSAL: 'Dibatalkan karena pembayaran ditolak' };
  A.route('#/wallet', { roles: C }, async ({ view }) => {
    A.setTitle('Transaksi');
    const w = await A.api('myWallet');
    let tab = 'pay';
    const box = t => `<div class="panel" style="margin:0"><div class="row between"><span class="small muted">Kredit ${TYPE[t].label.toLowerCase()}</span>${ic(TYPE[t].icon, 'sm')}</div>
      <div style="font-size:1.8rem;font-weight:600;color:var(--navy);margin:2px 0 8px">${w.credits[t]}</div><a class="btn sm buy" href="#/buy?type=${t}">Beli</a></div>`;
    view.innerHTML = `<div class="grid2">${box('chat')}${box('video')}</div>
      <div class="seg" style="margin-top:18px"><button data-t="pay" class="on">Pembayaran</button><button data-t="led">Riwayat kredit</button></div><div id="tl"></div>`;
    const draw = () => {
      if (tab === 'pay') {
        $('#tl').innerHTML = w.payments.length ? `<div class="rows">${w.payments.map(p => `<div class="r"><div class="grow">
          <div class="t">${p.qty} sesi ${TYPE[p.type].label.toLowerCase()}</div><div class="small muted">${A.fmtDT(p.createdAt)}<br>Invoice ${esc(p.mayarRef)}</div>${p.note ? `<div class="small" style="color:var(--red)">${esc(p.note)}</div>` : ''}</div>
          <div style="text-align:right"><div style="font-weight:600">${rp(p.amount)}</div>${A.chipStatus(p.status)}</div></div>`).join('')}</div>`
          : `<div class="empty"><div class="ico">${ic('receipt')}</div>Belum ada pembayaran.<br><a class="btn buy" href="#/buy" style="margin-top:14px">Beli paket sesi</a></div>`;
      } else {
        $('#tl').innerHTML = w.ledger.length ? `<div class="rows">${w.ledger.map(r => `<div class="r"><div class="grow"><div class="t">${esc(REASON[r.reason] || r.reason)}</div>
          <div class="small muted">${A.fmtDT(r.createdAt)}, ${TYPE[r.type].label.toLowerCase()}</div></div>
          <b style="color:${r.delta > 0 ? 'var(--green)' : 'var(--red)'}">${r.delta > 0 ? '+' : ''}${r.delta}</b></div>`).join('')}</div>` : '<div class="empty">Belum ada riwayat kredit.</div>';
      }
    };
    view.querySelector('.seg').onclick = e => { const t = e.target.closest('[data-t]'); if (!t) return; tab = t.dataset.t; $$('.seg button', view).forEach(b => b.classList.toggle('on', b === t)); draw(); };
    draw();
  });

  /* ---------- Beli paket (Mayar) ---------- */
  A.route('#/buy', { roles: C, noNav: true }, async ({ view, q }) => {
    A.setTitle('Beli paket sesi', { back: '#/wallet' });
    const pub = await A.loadPublic(true);
    const st = { type: q.type === 'video' ? 'video' : 'chat', qty: 1 };
    view.innerHTML = `
      <ol class="steps">
        <li><div class="panel"><h3>Pilih paket</h3>
          <div class="choice">${['chat', 'video'].map(t => `<label><input type="radio" name="type" value="${t}" ${st.type === t ? 'checked' : ''}>${ic(TYPE[t].icon)}<span><span class="t">${TYPE[t].label}</span><span class="small muted">${rp(pub.prices[t])} per sesi</span></span></label>`).join('')}</div>
          <div class="row between" style="margin-top:16px"><span>Jumlah sesi</span>
            <div class="row" style="gap:6px"><button class="iconbtn" id="minus" aria-label="Kurangi" style="background:var(--mist);color:var(--blue)">${ic('minus', 'sm')}</button><b id="qty" style="min-width:26px;text-align:center">1</b><button class="iconbtn" id="plus" aria-label="Tambah" style="background:var(--mist);color:var(--blue)">${ic('plus', 'sm')}</button></div></div>
          <div class="row between" style="margin-top:14px;padding-top:14px;border-top:1px solid var(--line)"><span>Total</span><b id="total" style="font-size:1.15rem;color:var(--navy)"></b></div></div></li>
        <li><div class="panel"><h3>Bayar di Mayar</h3>
          <p class="small muted">Tagihan dibuat otomatis atas nama akun Anda (QRIS, transfer bank, e-wallet). Setelah pembayaran terkonfirmasi, kredit langsung bertambah tanpa perlu konfirmasi manual.</p>
          <button class="btn buy block" id="pay">Bayar sekarang</button></div></li>
      </ol>`;
    const paint = () => { $('#qty').textContent = st.qty; $('#total').textContent = rp(pub.prices[st.type] * st.qty); };
    view.querySelectorAll('[name=type]').forEach(r => { r.onchange = () => { st.type = r.value; paint(); }; });
    $('#minus').onclick = () => { st.qty = Math.max(1, st.qty - 1); paint(); };
    $('#plus').onclick = () => { st.qty = Math.min(20, st.qty + 1); paint(); };
    $('#pay').onclick = () => A.busy($('#pay'), async () => {
      const r = await A.api('buyCredits', { type: st.type, qty: st.qty });
      location.href = r.paymentUrl || r.redirect;
    });
    paint();
  });
})();
