/* Halaman mentor: beranda dengan status online, permintaan masuk 30 detik, jadwal, sesi, saldo, profil. */
(function () {
  'use strict';
  const A = window.App;
  const { esc, rp, avatar, TYPE, ic, $ } = A;
  const M = ['mentor'];

  /* ---------- Permintaan masuk (tampil di halaman mana pun) ---------- */
  let shown = null;
  function closeOffer(msg) {
    if (!shown) return;
    clearInterval(shown.timer); clearInterval(shown.beepTimer);
    const c = shown.close; shown = null; c();
    if (msg) A.toast(msg);
  }
  function showOffer(o) {
    if (shown && shown.id === o.id) return;
    closeOffer();
    const total = o.offerTimeoutSec || 30;
    const deadline = Date.now() + (o.secondsLeft || total) * 1000;
    const C = 2 * Math.PI * 28;
    const close = A.modal(`<div class="offer">
      <div class="head">
        <div><div class="small muted">${o.mode === 'scheduled' ? 'Permintaan jadwal' : 'Konsultasi sekarang'}</div>
          <h2 style="margin:2px 0 0" class="row">${ic(TYPE[o.type].icon)}${TYPE[o.type].label}</h2>
          ${o.category ? `<div class="small muted">${esc(o.category)}</div>` : ''}</div>
        <div class="count-ring" aria-label="Sisa waktu"><svg width="64" height="64"><circle cx="32" cy="32" r="28" stroke="#e6ecfb" stroke-width="5" fill="none"/>
          <circle id="arc" cx="32" cy="32" r="28" stroke="#0f4fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg><div class="n" id="sec">${o.secondsLeft}</div></div>
      </div>
      <div class="client">${avatar(o.client && o.client.photoUrl, o.client && o.client.name)}<div><div style="font-weight:600">${esc(o.client ? o.client.name : 'Klien')}</div>
        <div class="small muted">${o.mode === 'scheduled' ? 'Jadwal ' + A.fmtDT(o.scheduledAt) : 'Sesi dimulai begitu Anda menerima'}</div></div></div>
      <div class="topic"><div class="small muted">Yang ingin dibahas</div><div class="pre">${esc(o.topic)}</div></div>
      <div class="fee"><span>Honor Anda</span><b>${rp(o.mentorShare)}</b></div>
      <div class="row"><button class="btn outline grow" id="rej">Tolak</button><button class="btn green grow" id="acc" style="flex:2">Terima</button></div></div>`,
    (sheet) => {
      const respond = (accept, btn) => A.busy(btn, async () => {
        const id = o.id;
        try {
          await A.api('respondOffer', { orderId: id, accept });
          if (shown) { clearInterval(shown.timer); clearInterval(shown.beepTimer); const c = shown.close; shown = null; c(); }
          if (accept) {
            A.toast(o.mode === 'scheduled' ? 'Jadwal diterima' : 'Sesi dimulai', 'ok');
            location.hash = o.mode === 'scheduled' ? '#/m/orders' : '#/session/' + id;
          } else A.toast('Permintaan ditolak');
          A.doSync();
        } catch (e) { if (e.code === 'EXPIRED') closeOffer(); throw e; }
      });
      $('#acc', sheet).onclick = e => respond(true, e.currentTarget);
      $('#rej', sheet).onclick = e => respond(false, e.currentTarget);
    }, { sticky: true });
    shown = { id: o.id, close };
    const upd = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      const s = document.getElementById('sec'), a = document.getElementById('arc');
      if (s) s.textContent = left;
      if (a) { a.setAttribute('stroke-dashoffset', String(C * (1 - left / total))); a.setAttribute('stroke', left <= 10 ? '#ff7a00' : '#0f4fff'); }
      if (left <= 0) closeOffer('Waktu habis. Permintaan dialihkan ke mentor lain.');
    };
    shown.timer = setInterval(upd, 250);
    A.beep();
    shown.beepTimer = setInterval(A.beep, 2500);
    if (document.visibilityState !== 'visible' && 'Notification' in window && Notification.permission === 'granted') {
      try { new Notification('Permintaan konsultasi baru', { body: o.topic.slice(0, 100), tag: o.id, requireInteraction: true }); } catch (e) {}
    }
  }
  A.onSync(r => {
    if (!A.S.user || A.S.user.role !== 'mentor') return;
    const offers = r.offers || [];
    if (offers.length) showOffer(offers[0]);
    else if (shown) closeOffer('Permintaan sudah dialihkan.');
  });

  /* ---------- Beranda mentor ---------- */
  A.route('#/m/home', { roles: M }, async ({ view, onLeave, isCurrent }) => {
    A.setTitle('Primajana Mentor');
    const [prof, wallet] = await Promise.all([A.api('getMyMentorProfile'), A.api('mentorWallet')]);
    const sync = await A.api('sync', { since: Date.now() });
    A.S.sync = Object.assign(A.S.sync || {}, { online: sync.online, offers: sync.offers, openOrders: sync.openOrders });
    const pending = A.S.user.status !== 'active';
    view.innerHTML = `
      <section class="band" id="statusCard"></section>
      ${pending ? `<div class="note warn" style="margin-bottom:12px">${ic('hourglass')}<div>Profil Anda sedang diperiksa admin. Sambil menunggu, lengkapi profil dan jadwal.</div></div>` : ''}
      ${A.pushState() !== 'granted' ? `<div class="note err" style="margin-bottom:12px">${ic('bell')}<div>Aktifkan notifikasi agar permintaan tetap masuk saat aplikasi tertutup.</div><button class="btn sm red" id="pushBtn" style="margin-left:auto">Aktifkan</button></div>` : ''}
      <div class="stats">
        <a class="stat" href="#/m/wallet"><div class="v">${rp(wallet.balance)}</div><div class="l">Saldo</div></a>
        <div class="stat"><div class="v">${rp(wallet.monthEarned)}</div><div class="l">Pendapatan bulan ini</div></div>
        <div class="stat"><div class="v">${prof.ratingCount ? prof.ratingAvg.toFixed(1) : '–'}</div><div class="l">Rating dari ${prof.ratingCount} ulasan</div></div>
        <div class="stat"><div class="v">${prof.acceptanceRate == null ? '–' : prof.acceptanceRate + '%'}</div><div class="l">Permintaan diterima</div></div>
      </div>
      <div class="sec"><h2>Sesi berlangsung dan mendatang</h2><a class="small" href="#/m/orders">Semua</a></div>
      <div id="upc"></div>
      <div class="panel tint" style="margin-top:18px"><h3>Agar lebih sering dipilih</h3><ul class="small" style="margin:0;padding-left:18px;color:var(--ink-2)">
        <li>Terima permintaan dalam ${A.S.pub.offerTimeoutSec} detik. Dua kali terlewat berturut-turut membuat status Anda otomatis offline.</li>
        <li>Sistem mendahulukan mentor dengan rating dan tingkat penerimaan tertinggi.</li>
        <li>Jadwal mingguan yang lengkap membuat Anda muncul di pencarian sesi terjadwal.</li></ul></div>`;
    const paintStatus = () => {
      const on = !!(A.S.sync && A.S.sync.online);
      $('#statusCard').innerHTML = `<div class="row">
        <div class="grow"><p style="margin:0">Status Anda</p><h2 style="margin:2px 0 4px">${on ? 'Online, siap menerima' : 'Offline'}</h2>
        <p class="small" style="margin:0">${on ? 'Biarkan aplikasi terbuka atau notifikasi aktif.' : 'Aktifkan untuk menerima konsultasi langsung.'}</p></div>
        <label class="switch" aria-label="Status online"><input type="checkbox" id="onl" ${on ? 'checked' : ''} ${pending ? 'disabled' : ''}><span></span></label></div>`;
      $('#onl').onchange = async e => {
        A.unlockAudio();
        const want = e.target.checked;
        try { const r = await A.api('setOnline', { online: want }); A.S.sync.online = r.online; paintStatus(); A.startSync(); if (want && A.pushState() === 'default') A.enablePush(false); }
        catch (err) { A.errToast(err); e.target.checked = !want; }
      };
    };
    const paintUpc = s => {
      const arr = (s && s.openOrders) || [];
      $('#upc').innerHTML = arr.length ? `<div class="rows">${arr.map(o => `<a class="r" href="${o.status === 'ACTIVE' ? '#/session/' + o.id : '#/m/orders'}">${avatar(o.client.photoUrl, o.client.name, 'sm')}
        <div class="grow"><div class="t">${esc(o.client.name)}</div><div class="small muted">${TYPE[o.type].label}, ${A.fmtDT(o.startAt)}</div></div>${A.chipStatus(o.status)}</a>`).join('')}</div>`
        : '<div class="panel small muted">Belum ada sesi. Pastikan status Anda online dan jadwal sudah terisi.</div>';
    };
    paintStatus(); paintUpc(A.S.sync);
    const pb = $('#pushBtn'); if (pb) pb.onclick = () => A.busy(pb, async () => { if (await A.enablePush(false)) A.router(); });
    onLeave(A.onSync(s => { if (!isCurrent()) return; const was = $('#onl') && $('#onl').checked; if (was !== !!s.online) paintStatus(); paintUpc(s); }));
  });

  A.route('#/m/orders', { roles: M }, ctx => A.renderOrders(ctx, 'mentor'));

  /* ---------- Jadwal mingguan ---------- */
  A.route('#/m/schedule', { roles: M }, async ({ view }) => {
    A.setTitle('Jadwal ketersediaan');
    const prof = await A.api('getMyMentorProfile');
    const av = {}; for (let d = 1; d <= 7; d++) av[d] = (prof.availability[d] || []).map(w => w.slice());
    const draw = () => {
      view.innerHTML = `<p class="small muted" style="margin:0 2px 12px">Jam Anda bisa menerima sesi terjadwal, dalam WITA. Konsultasi langsung hanya mengikuti status online.</p>
        <div class="rows">${[1, 2, 3, 4, 5, 6, 7].map(d => `<div class="sched-day"><div class="d">${A.DAYS[d]}</div><div class="grow">
          ${av[d].map((w, i) => `<div class="w"><input type="time" step="1800" aria-label="Mulai" data-d="${d}" data-i="${i}" data-k="0" value="${w[0]}"><span class="muted">sampai</span><input type="time" step="1800" aria-label="Selesai" data-d="${d}" data-i="${i}" data-k="1" value="${w[1]}">
            <button class="iconbtn" style="color:var(--red)" data-del="${d}:${i}" aria-label="Hapus jam">${ic('x', 'sm')}</button></div>`).join('') || '<div class="small muted" style="padding-top:8px">Libur</div>'}
          <button class="btn text sm" data-add="${d}">${ic('plus', 'sm')} Tambah jam</button></div></div>`).join('')}</div>
        <div class="row" style="margin-top:14px"><button class="btn outline grow" id="copy">Samakan Selasa sampai Jumat dengan Senin</button></div>
        <button class="btn block" id="save" style="margin-top:10px">Simpan jadwal</button>`;
    };
    view.oninput = e => { const t = e.target; if (t.dataset.d) av[t.dataset.d][t.dataset.i][t.dataset.k] = t.value; };
    view.onclick = e => {
      const add = e.target.closest('[data-add]'), del = e.target.closest('[data-del]');
      if (add) { const d = add.dataset.add; const last = av[d][av[d].length - 1]; av[d].push(last ? [last[1], last[1] < '21:00' ? String(+last[1].slice(0, 2) + 2).padStart(2, '0') + ':00' : '23:00'] : ['09:00', '12:00']); draw(); }
      if (del) { const [d, i] = del.dataset.del.split(':'); av[d].splice(+i, 1); draw(); }
      const btn = e.target.closest('button');
      if (btn && btn.id === 'copy') { for (let d = 2; d <= 5; d++) av[d] = av[1].map(w => w.slice()); draw(); A.toast('Jadwal Senin disalin ke Selasa sampai Jumat'); }
      if (btn && btn.id === 'save') {
        for (let d = 1; d <= 7; d++) if (av[d].some(w => !w[0] || !w[1] || w[1] <= w[0])) { A.toast('Periksa jadwal ' + A.DAYS[d] + ': jam selesai harus setelah jam mulai.', 'err'); return; }
        A.busy(btn, async () => { await A.api('setAvailability', { availability: av }); A.toast('Jadwal disimpan', 'ok'); });
      }
    };
    draw();
  });

  /* ---------- Saldo & penarikan ---------- */
  const KIND = { EARNING: 'Honor sesi', WITHDRAW: 'Penarikan', ADJUST: 'Penyesuaian' };
  A.route('#/m/wallet', { roles: M }, async ({ view }) => {
    A.setTitle('Saldo dan honor');
    const w = await A.api('mentorWallet');
    view.innerHTML = `
      <section class="band">
        <p style="margin:0">Saldo yang bisa ditarik</p>
        <div style="font-size:2rem;font-weight:600;line-height:1.2">${rp(w.balance)}</div>
        <div class="credit"><div><b style="font-size:1.05rem">${rp(w.monthEarned)}</b><span>bulan ini</span></div><div><b style="font-size:1.05rem">${rp(w.totalEarned)}</b><span>total honor</span></div></div>
        <button class="btn white" id="wd" style="margin-top:16px" ${w.balance < w.minWithdraw ? 'disabled' : ''}>Tarik saldo</button>
        <p class="small" style="margin:8px 0 0">Minimum ${rp(w.minWithdraw)}. Dipotong PPh ${w.pphRatePct}%, ditransfer oleh admin.</p>
      </section>
      <div class="sec"><h3>Riwayat penarikan</h3></div>
      ${w.withdrawals.length ? `<div class="rows">${w.withdrawals.map(x => `<div class="r"><div class="grow"><div class="t">${rp(x.amount)}</div>
        <div class="small muted">${A.fmtDT(x.createdAt)}<br>Diterima ${rp(x.net)} setelah PPh ${rp(x.pph)}</div>${x.transferRef ? `<div class="small">Referensi ${esc(x.transferRef)}</div>` : ''}${x.note ? `<div class="small muted">${esc(x.note)}</div>` : ''}</div>${A.chipStatus(x.status)}</div>`).join('')}</div>` : '<div class="panel small muted">Belum ada penarikan.</div>'}
      <div class="sec"><h3>Mutasi saldo</h3></div>
      ${w.ledger.length ? `<div class="rows">${w.ledger.map(r => `<div class="r"><div class="grow"><div class="t">${esc(KIND[r.kind] || r.kind)}</div><div class="small muted">${A.fmtDT(r.createdAt)}</div></div>
        <b style="color:${r.amount >= 0 ? 'var(--green)' : 'var(--red)'}">${r.amount >= 0 ? '+' : '−'}${rp(Math.abs(r.amount))}</b></div>`).join('')}</div>` : '<div class="panel small muted">Belum ada mutasi.</div>'}`;
    $('#wd').onclick = async () => {
      const v = await A.formModal('Tarik saldo', [{ name: 'amount', label: 'Jumlah (Rp)', type: 'number', value: w.balance, required: true,
        hint: `Saldo ${rp(w.balance)}. Jika menarik semua, Anda menerima ${rp(Math.round(w.balance * (1 - w.pphRatePct / 100)))} setelah PPh ${w.pphRatePct}%.` }],
        'Ajukan penarikan', 'Dana ditransfer ke rekening yang tercatat di profil Anda.');
      if (!v) return;
      A.busy(null, async () => { const r = await A.api('requestWithdraw', { amount: Number(v.amount) }); A.toast('Penarikan ' + rp(r.amount) + ' diajukan', 'ok'); A.router(); });
    };
  });

  /* ---------- Edit profil mentor ---------- */
  A.route('#/m/profile', { roles: M, noNav: true }, async ({ view }) => {
    A.setTitle('Profil mentor', { back: '#/account' });
    const p = await A.api('getMyMentorProfile');
    view.innerHTML = `<form class="panel" id="f">${A.mentorFormFields(p, false)}<button class="btn block" style="margin-top:20px">Simpan profil</button></form>
      <a class="btn outline block" style="margin-top:12px" href="#/mentor/${esc(p.id)}">Lihat profil publik</a>`;
    A.bindMentorForm(view);
    $('#f').onsubmit = e => {
      e.preventDefault();
      A.busy($('#f button.block'), async () => {
        const r = await A.api('updateMentorProfile', A.collectMentorForm(e.target));
        A.setSession(A.S.token, Object.assign({}, A.S.user, { name: r.name, photoUrl: r.photoUrl, phone: r.phone }));
        A.toast('Profil disimpan', 'ok');
      });
    };
  });
})();
