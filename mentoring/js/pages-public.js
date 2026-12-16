/* Halaman publik & umum: sambutan, masuk, daftar klien, daftar mentor, cari mentor, profil mentor, akun, notifikasi. */
(function () {
  'use strict';
  const A = window.App;
  const { esc, rp, avatar, stars, TYPE, ic, $, $$ } = A;
  const ILLUS = 'https://res.cloudinary.com/djexglfns/image/upload/v1778035410/ChatGPT_Image_May_6_2026_10_42_29_AM_aqqf4y.png';
  A.ILLUS = ILLUS;

  const ratingText = m => (m.ratingCount ? `${m.ratingAvg.toFixed(1)} (${m.ratingCount})` : 'Mentor baru');

  /* ---------- Baris mentor (dipakai di banyak halaman) ---------- */
  A.mentorRow = function (m) {
    const svc = (m.services || []).map(s => TYPE[s] ? TYPE[s].label : '').join(' dan ');
    return `<a class="mentor-row" href="#/mentor/${esc(m.id)}">
      ${avatar(m.photoUrl, m.name, '', m.online)}
      <div class="grow">
        <div class="row between"><div class="name ellipsis">${esc(m.name)} ${m.verified ? `<span class="verified" title="Terverifikasi Primajana">${ic('verified', 'sm')}</span>` : ''}</div>
          ${m.online ? '<span class="tag green">Online</span>' : ''}</div>
        <div class="small muted ellipsis">${esc(m.headline || '')}</div>
        <div class="meta"><span><span class="stars">${ic('star', 'sm')}</span>${ratingText(m)}</span><span>${m.sessionsDone} sesi</span>${m.yearsExp ? `<span>${m.yearsExp} tahun pengalaman</span>` : ''}<span>${esc(svc)}</span></div>
      </div></a>`;
  };

  /* ---------- Sambutan (tamu) ---------- */
  A.route('#/welcome', {}, async ({ view }) => {
    A.setTitle('Primajana Mentor');
    const pub = await A.loadPublic();
    view.innerHTML = `
      <section class="band">
        <img class="illus" src="${ILLUS}" alt="" onerror="this.remove()">
        <div class="txt">
          <h1>Konsultasi langsung dengan mentor Primajana</h1>
          <p>Untuk lomba, beasiswa, pendanaan, dan karier. Lewat chat atau video call, selama ${pub.sessionMinutes} menit.</p>
          <div class="row wrap" style="margin-top:18px">
            <a class="btn white" href="#/register">Daftar sebagai klien</a>
            <a class="btn glass" href="#/login">Masuk</a>
          </div>
        </div>
      </section>
      <div class="grid2">
        <div class="tile"><div class="ico">${ic('chat')}</div><div class="t">Chat</div><div class="small muted">${rp(pub.prices.chat)} per sesi</div></div>
        <div class="tile"><div class="ico">${ic('video')}</div><div class="t">Video call</div><div class="small muted">${rp(pub.prices.video)} per sesi</div></div>
      </div>
      <div class="sec"><h2>Bidang mentoring</h2></div>
      <div class="grid3">${pub.categories.map(c => `<a class="cat" href="#/mentors?cat=${esc(c.id)}">${A.catIcon(c.id)}${esc(c.name)}</a>`).join('')}</div>
      <div class="sec"><h2>Cara kerjanya</h2></div>
      <div class="panel"><ol class="steps">
        <li><b>Beli paket sesi.</b> Bayar lewat Mayar, lalu kirim nomor invoice di aplikasi.</li>
        <li><b>Pilih layanan dan waktu.</b> Chat atau video call, sekarang atau sesuai jadwal.</li>
        <li><b>Sistem menghubungi mentor.</b> Jika mentor tidak merespons dalam ${pub.offerTimeoutSec} detik, permintaan dialihkan ke mentor lain yang tersedia.</li>
        <li><b>Konsultasi ${pub.sessionMinutes} menit</b>, lalu beri penilaian untuk mentor.</li></ol></div>
      <div class="panel dark" style="margin-top:16px">
        <h2>Ingin menjadi mentor?</h2>
        <p class="muted">Bagikan pengalaman Anda. Mentor menerima ${pub.mentorSharePct}% dari setiap sesi.</p>
        <a class="btn white" href="#/register-mentor">Daftar jadi mentor</a>
      </div>
      <p class="center small" style="margin-top:22px"><a href="${esc(A.CFG.MAIN_SITE)}">Kembali ke primajana.com</a></p>`;
  });

  /* ---------- Masuk & daftar: memakai akun terpadu Primajana ---------- */
  const goLogin = () => { A.store.set('after_login', A.store.get('after_login', '') || ''); location.href = A.CFG.LOGIN_URL || '/#/masuk'; };
  A.route('#/login', { guestOnly: true }, async ({ view }) => {
    A.setTitle('Masuk', { back: '#/welcome', noBell: true });
    view.innerHTML = `<div class="empty"><div class="ico">${ic('user')}</div><h2>Masuk dengan akun Primajana</h2>
      <p>Satu akun untuk Mentoring, Siap CPNS, TKA, Stats, Q, dan layanan Primajana lainnya.</p>
      <a class="btn block" href="${esc(A.CFG.LOGIN_URL || '/#/masuk')}">Masuk / Daftar</a></div>`;
    setTimeout(goLogin, 400);
  });
  A.route('#/register', { guestOnly: true }, async () => goLogin());


  /* ---------- Form profil mentor (daftar & edit) ---------- */
  A.mentorFormFields = function (m, isRegister) {
    m = m || {};
    const cats = A.S.pub.categories;
    const has = (arr, v) => (arr || []).indexOf(v) >= 0;
    return `
      <div class="row" style="gap:14px;margin-top:4px">
        <div id="photoPrev">${avatar(m.photoUrl, m.name || '?', 'lg')}</div>
        <div><label class="btn soft sm" style="cursor:pointer">${ic('camera', 'sm')} ${m.photoUrl ? 'Ganti foto' : 'Unggah foto'}<input type="file" accept="image/*" id="photoIn" hidden></label>
        <div class="hint">Foto wajah yang jelas membantu klien mengenali Anda.</div></div>
      </div>
      <input type="hidden" name="photoUrl" value="${esc(m.photoUrl || '')}">
      <label class="f">Nama lengkap dan gelar</label><input name="name" required value="${esc(m.name || '')}">
      ${isRegister ? `<label class="f">Email</label><input name="email" type="email" required>
        <label class="f">Kata sandi</label><input name="password" type="password" minlength="8" required autocomplete="new-password">` : ''}
      <label class="f">Nomor WhatsApp</label><input name="phone" type="tel" value="${esc(m.phone || '')}" ${isRegister ? 'required' : ''}>
      <label class="f">Judul profil</label><input name="headline" maxlength="120" required value="${esc(m.headline || '')}" placeholder="Contoh: Awardee LPDP, mentor beasiswa S2 luar negeri">
      <label class="f">Bidang mentoring</label><div class="checks">${cats.map(c => `<label><input type="checkbox" name="categories" value="${esc(c.id)}" ${has(m.categories, c.id) ? 'checked' : ''}>${esc(c.name)}</label>`).join('')}</div>
      <label class="f">Layanan yang dibuka</label><div class="checks">
        <label><input type="checkbox" name="services" value="chat" ${!m.services || has(m.services, 'chat') ? 'checked' : ''}>Chat</label>
        <label><input type="checkbox" name="services" value="video" ${!m.services || has(m.services, 'video') ? 'checked' : ''}>Video call</label></div>
      <label class="f">Tentang saya</label><textarea name="bio" maxlength="2000" required placeholder="Latar belakang, gaya mentoring, dan hal yang bisa Anda bantu.">${esc(m.bio || '')}</textarea>
      <div class="grid2"><div><label class="f">Pengalaman (tahun)</label><input name="yearsExp" type="number" min="0" max="60" value="${esc(m.yearsExp || '')}"></div>
        <div><label class="f">Kota</label><input name="city" value="${esc(m.city || '')}"></div></div>
      <label class="f">Pendidikan</label><textarea name="education" placeholder="S2 University of Melbourne (2020)&#10;S1 Universitas Udayana (2017)">${esc(m.education || '')}</textarea>
      <label class="f">Pengalaman kerja atau organisasi</label><textarea name="experience">${esc(m.experience || '')}</textarea>
      <label class="f">Prestasi dan penghargaan</label><textarea name="achievements">${esc(m.achievements || '')}</textarea>
      <label class="f">Keahlian</label><input name="skills" value="${esc(m.skills || '')}" placeholder="Esai beasiswa, wawancara, public speaking"><div class="hint">Pisahkan dengan koma.</div>
      <div class="grid2"><div><label class="f">Bahasa</label><input name="languages" value="${esc(m.languages || 'Indonesia')}"></div>
        <div><label class="f">LinkedIn (opsional)</label><input name="linkedin" type="url" value="${esc(m.linkedin || '')}" placeholder="https://linkedin.com/in/..."></div></div>
      <label class="f">CV atau dokumen pendukung</label>
      <input type="file" id="docIn" accept="application/pdf,image/*,.doc,.docx"><input type="hidden" name="docUrl" value="${esc(m.docUrl || '')}">
      <div class="hint">Hanya dilihat admin untuk verifikasi.${m.docUrl ? ` <a href="${esc(m.docUrl)}" target="_blank" rel="noopener">Lihat dokumen saat ini</a>` : ''}</div>
      <h3 style="margin-top:24px">Rekening untuk pencairan honor</h3>
      <div class="grid2"><div><label class="f">Nama bank</label><input name="bankName" value="${esc(m.bankName || '')}" placeholder="BCA, BRI, Mandiri"></div>
        <div><label class="f">Nomor rekening</label><input name="bankAccount" inputmode="numeric" value="${esc(m.bankAccount || '')}"></div></div>
      <label class="f">Nama pemilik rekening</label><input name="bankHolder" value="${esc(m.bankHolder || '')}">
      <label class="f">NPWP (opsional)</label><input name="npwp" value="${esc(m.npwp || '')}">`;
  };
  A.bindMentorForm = function (root) {
    const photoIn = $('#photoIn', root), docIn = $('#docIn', root);
    photoIn.onchange = async () => {
      const f = photoIn.files[0]; if (!f) return;
      $('#photoPrev', root).innerHTML = '<div class="avatar lg"><span class="spinner" style="margin:0"></span></div>';
      try { const r = await A.upload(f, { maxPx: 600 }); root.querySelector('[name=photoUrl]').value = r.imgUrl; $('#photoPrev', root).innerHTML = avatar(r.imgUrl, '', 'lg'); }
      catch (e) { A.errToast(e); $('#photoPrev', root).innerHTML = avatar('', '?', 'lg'); }
    };
    docIn.onchange = async () => {
      const f = docIn.files[0]; if (!f) return;
      const t = A.toast('Mengunggah dokumen');
      try { const r = await A.upload(f); root.querySelector('[name=docUrl]').value = r.url; A.toast('Dokumen terunggah', 'ok'); }
      catch (e) { A.errToast(e); docIn.value = ''; } finally { t.remove(); }
    };
  };
  A.collectMentorForm = function (form) {
    const d = A.formData(form);
    d.categories = [].concat(d.categories || []);
    d.services = [].concat(d.services || []);
    if (!d.categories.length) throw new Error('Pilih minimal satu bidang mentoring.');
    if (!d.services.length) throw new Error('Pilih minimal satu layanan.');
    return d;
  };

  /* ---------- Daftar jadi mentor ---------- */
  A.route('#/register-mentor', {}, async ({ view }) => {
    if (!A.S.user) { A.store.set('after_login', '#/register-mentor'); location.href = '/#/masuk?next=' + encodeURIComponent('/mentoring/#/register-mentor'); return; }
    if (A.S.user.role === 'mentor') { location.replace('#/m/home'); return; }
    A.setTitle('Daftar jadi mentor', { back: '#/welcome', noBell: true });
    const pub = await A.loadPublic();
    const share = t => rp(pub.prices[t] * pub.mentorSharePct / 100);
    view.innerHTML = `
      <div class="note info" style="margin-bottom:12px">${ic('info')}<div>Mentor menerima ${pub.mentorSharePct}% dari harga sesi: ${share('chat')} untuk chat dan ${share('video')} untuk video call.</div></div>
      <form class="panel" id="f">${A.mentorFormFields({}, true)}
        <label class="row small" style="margin-top:18px"><input type="checkbox" required> Data di atas benar dan saya menyetujui ketentuan mentor Primajana.</label>
        <button class="btn block" style="margin-top:18px">Kirim pendaftaran</button></form>`;
    A.bindMentorForm(view);
    $('#f').onsubmit = e => {
      e.preventDefault();
      A.busy($('#f button.block'), async () => {
        const res = await A.api('registerMentor', A.collectMentorForm(e.target));
        A.afterLogin({ token: A.S.token, user: res.user });
        A.toast(res.pending ? 'Pendaftaran terkirim. Admin akan memverifikasi profil Anda.' : 'Akun mentor aktif', 'ok');
      });
    };
  });

  /* ---------- Cari mentor ---------- */
  A.route('#/mentors', {}, async ({ view, q, isCurrent }) => {
    A.setTitle('Cari mentor');
    const pub = await A.loadPublic();
    const st = { category: q.cat || '', type: q.type || '', q: '', onlineOnly: false };
    view.innerHTML = `
      <input id="srch" type="search" placeholder="Cari nama atau keahlian" aria-label="Cari mentor">
      <div class="filters" id="cats" style="margin-top:10px"><button data-c="" class="${!st.category ? 'on' : ''}">Semua bidang</button>${pub.categories.map(c => `<button data-c="${esc(c.id)}" class="${st.category === c.id ? 'on' : ''}">${esc(c.name)}</button>`).join('')}</div>
      <div class="row between" style="margin:10px 2px">
        <label class="row small"><input type="checkbox" id="onl"> Hanya yang online</label>
        <select id="typ" style="width:auto;padding:6px 12px"><option value="">Semua layanan</option><option value="chat">Chat</option><option value="video">Video call</option></select></div>
      <div id="list"><div class="spinner"></div></div>`;
    $('#typ').value = st.type;
    let all = [];
    const draw = () => {
      let arr = all;
      if (st.q) { const s = st.q.toLowerCase(); arr = arr.filter(m => (m.name + ' ' + m.headline + ' ' + (m.skills || '')).toLowerCase().includes(s)); }
      if (st.onlineOnly) arr = arr.filter(m => m.online);
      $('#list').innerHTML = arr.length ? `<div class="rows">${arr.map(A.mentorRow).join('')}</div>`
        : `<div class="empty"><div class="ico">${ic('search')}</div>Tidak ada mentor yang cocok dengan filter ini.</div>`;
    };
    const load = async () => { all = await A.api('listMentors', { category: st.category, type: st.type }); if (isCurrent()) draw(); };
    $('#cats').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.category = b.dataset.c; $$('#cats button').forEach(x => x.classList.toggle('on', x === b)); load(); };
    $('#srch').oninput = e => { st.q = e.target.value; draw(); };
    $('#onl').onchange = e => { st.onlineOnly = e.target.checked; draw(); };
    $('#typ').onchange = e => { st.type = e.target.value; load(); };
    await load();
  });

  /* ---------- Profil mentor ---------- */
  const DAYS = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  A.DAYS = DAYS;
  A.route('#/mentor/:id', {}, async ({ view, params }) => {
    A.setTitle('Profil mentor', { back: '#/mentors' });
    const [pub, m] = await Promise.all([A.loadPublic(), A.api('getMentor', { id: params.id })]);
    const section = (t, body) => body ? `<div class="panel"><h3>${t}</h3><div class="pre">${esc(body)}</div></div>` : '';
    const sched = Object.keys(m.availability || {}).filter(d => (m.availability[d] || []).length)
      .map(d => `<div class="kv"><span>${DAYS[d]}</span><span>${m.availability[d].map(w => w.join('–')).join(', ')}</span></div>`).join('');
    const isClient = A.S.user && A.S.user.role === 'client';
    const canBook = !A.S.user || isClient;
    const bookBtn = type => (m.services || []).indexOf(type) < 0 ? '' :
      `<a class="btn block ${type === 'video' ? 'outline' : ''}" style="justify-content:space-between" href="#/book?type=${type}&mentor=${esc(m.id)}&mode=${m.online ? 'instant' : 'scheduled'}"><span class="row" style="gap:8px">${ic(TYPE[type].icon, 'sm')}${TYPE[type].label}</span><span>${rp(pub.prices[type])}</span></a>`;
    view.innerHTML = `
      <div class="panel">
        <div class="row top" style="gap:16px">
          ${avatar(m.photoUrl, m.name, 'lg', m.online)}
          <div class="grow">
            <h2 style="margin:2px 0">${esc(m.name)} ${m.verified ? `<span class="verified" title="Terverifikasi Primajana">${ic('verified', 'sm')}</span>` : ''}</h2>
            <div class="muted small">${esc(m.headline || '')}</div>
            <div style="margin-top:8px">${m.online ? '<span class="tag green">Online sekarang</span>' : '<span class="tag grey">Offline, bisa dijadwalkan</span>'}</div>
          </div>
        </div>
        <div class="grid3" style="margin-top:18px;text-align:center">
          <div><div style="font-weight:600;font-size:1.15rem;color:var(--navy)">${m.ratingCount ? m.ratingAvg.toFixed(1) : '–'}</div><div class="small muted">${m.ratingCount} ulasan</div></div>
          <div><div style="font-weight:600;font-size:1.15rem;color:var(--navy)">${m.sessionsDone}</div><div class="small muted">sesi selesai</div></div>
          <div><div style="font-weight:600;font-size:1.15rem;color:var(--navy)">${m.yearsExp || '–'}</div><div class="small muted">tahun pengalaman</div></div>
        </div>
        <div class="tags" style="margin-top:14px">${(m.categories || []).map(c => `<span class="tag">${esc(A.catName(c))}</span>`).join('')}</div>
        ${canBook ? `<div class="stack" style="margin-top:16px">${bookBtn('chat')}${bookBtn('video')}</div>
          <div class="hint">${m.online ? 'Mentor sedang online dan bisa langsung menerima konsultasi.' : 'Mentor sedang offline. Pilih jadwal sesuai ketersediaannya.'}</div>` : ''}
      </div>
      ${section('Tentang', m.bio)}
      ${section('Pendidikan', m.education)}
      ${section('Pengalaman', m.experience)}
      ${section('Prestasi', m.achievements)}
      <div class="panel"><h3>Informasi lain</h3>
        ${m.skills ? `<div class="tags" style="margin-bottom:10px">${m.skills.split(',').filter(Boolean).map(s => `<span class="tag grey">${esc(s.trim())}</span>`).join('')}</div>` : ''}
        <div class="kv"><span>Bahasa</span><span>${esc(m.languages || '–')}</span></div>
        <div class="kv"><span>Kota</span><span>${esc(m.city || '–')}</span></div>
        ${m.acceptanceRate != null ? `<div class="kv"><span>Tingkat respons</span><span>${m.acceptanceRate}%</span></div>` : ''}
        ${m.linkedin ? `<div class="kv"><span>LinkedIn</span><a href="${esc(m.linkedin)}" target="_blank" rel="noopener">Lihat profil ${ic('external', 'sm')}</a></div>` : ''}</div>
      ${sched ? `<div class="panel"><h3>Jadwal mingguan (WITA)</h3>${sched}</div>` : ''}
      <div class="sec"><h3>Ulasan klien</h3></div>
      ${m.reviews.length ? `<div class="rows">${m.reviews.map(r => `<div class="r" style="display:block"><div class="row between"><b>${esc(r.by)}</b>${stars(r.rating)}</div>
        ${r.review ? `<div class="pre" style="margin-top:4px">${esc(r.review)}</div>` : ''}<div class="small muted">${A.TYPE[r.type] ? A.TYPE[r.type].label : ''}, ${A.ago(r.at)}</div></div>`).join('')}</div>`
        : '<div class="panel small muted">Belum ada ulasan.</div>'}`;
  });

  /* ---------- Akun ---------- */
  A.route('#/account', { roles: ['client', 'mentor', 'admin'] }, async ({ view }) => {
    A.setTitle('Akun');
    const u = A.S.user;
    const pub = A.S.pub || {};
    const ps = A.pushState();
    const roleName = { client: 'Klien', mentor: 'Mentor', admin: 'Admin' }[u.role];
    const link = (href, icon, text, ext) => `<a class="r" href="${href}" ${ext ? 'target="_blank" rel="noopener"' : ''}>${ic(icon)}<div class="grow t">${text}</div><span class="chev">${ic('chev', 'sm')}</span></a>`;
    view.innerHTML = `
      <div class="panel row">
        <label style="cursor:pointer;position:relative" title="Ganti foto">${avatar(u.photoUrl, u.name, 'lg')}<input type="file" accept="image/*" id="ph" hidden></label>
        <div class="grow"><h2 style="margin:0">${esc(u.name)}</h2><div class="muted small">${esc(u.email)}</div>
          <span class="tag" style="margin-top:6px">${roleName}</span></div>
      </div>
      ${u.role === 'mentor' ? `<div class="rows" style="margin-top:12px">${link('#/m/profile', 'idcard', 'Profil mentor dan rekening')}${link('#/mentor/' + esc(u.id), 'eye', 'Lihat profil publik')}</div>` : ''}
      <div class="panel" style="margin-top:12px">
        <h3>Notifikasi</h3>
        <p class="small muted">${u.role === 'mentor' ? 'Wajib aktif agar Anda tahu ada permintaan konsultasi saat aplikasi tertutup.' : 'Kabar saat mentor ditemukan dan sebelum sesi dimulai.'}</p>
        ${ps === 'granted' ? `<span class="tag green">${ic('check', 'sm')} Aktif</span>` : ps === 'unsupported' ? `<span class="small muted">${A.isIOS() && !A.isStandalone() ? 'Pasang aplikasi ke Layar Utama untuk mengaktifkan notifikasi.' : 'Belum tersedia di perangkat atau browser ini.'}</span>` : `<button class="btn soft" id="push">${ic('bell', 'sm')} Aktifkan notifikasi</button>`}
      </div>
      <div class="panel ${A.canInstall() ? '' : 'hidden'}" id="instCard"><h3>Pasang aplikasi</h3><p class="small muted">Buka lebih cepat dari layar utama HP.</p><button class="btn soft" id="inst">${ic('phone', 'sm')} Pasang Primajana Mentor</button></div>
      <form class="panel" id="prof"><h3>Data akun</h3>
        <label class="f">Nama</label><input name="name" value="${esc(u.name)}" required>
        <label class="f">Nomor WhatsApp</label><input name="phone" value="${esc(u.phone || '')}">
        <button class="btn soft" style="margin-top:14px">Simpan perubahan</button></form>
      <form class="panel" id="pw"><h3>Ubah kata sandi</h3>
        <label class="f">Kata sandi lama</label><input name="oldPassword" type="password" required autocomplete="current-password">
        <label class="f">Kata sandi baru</label><input name="newPassword" type="password" minlength="8" required autocomplete="new-password">
        <button class="btn soft" style="margin-top:14px">Ubah kata sandi</button></form>
      <div class="rows" style="margin-top:12px">
        ${pub.supportWhatsapp ? link(A.waLink(pub.supportWhatsapp, 'Halo admin Primajana Mentor'), 'help', 'Hubungi bantuan', true) : ''}
        ${link(esc(A.CFG.MAIN_SITE), 'globe', 'Kembali ke primajana.com')}
      </div>
      <button class="btn outline block" id="out" style="margin-top:16px">${ic('logout', 'sm')} Keluar</button>`;
    const pushBtn = $('#push'); if (pushBtn) pushBtn.onclick = () => A.busy(pushBtn, async () => { if (await A.enablePush(false)) A.router(); });
    $('#inst').onclick = () => A.install();
    document.addEventListener('pm:installable', () => { const c = $('#instCard'); if (c) c.classList.remove('hidden'); }, { once: true });
    $('#ph').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      await A.busy(null, async () => { const r = await A.upload(f, { maxPx: 600 }); const nu = await A.api('updateAccount', { photoUrl: r.imgUrl }); A.setSession(A.S.token, nu); A.router(); });
    };
    $('#prof').onsubmit = e => { e.preventDefault(); A.busy($('#prof button'), async () => { const nu = await A.api('updateAccount', A.formData(e.target)); A.setSession(A.S.token, nu); A.toast('Perubahan disimpan', 'ok'); }); };
    $('#pw').onsubmit = e => { e.preventDefault(); A.busy($('#pw button'), async () => { await A.api('updateAccount', A.formData(e.target)); e.target.reset(); A.toast('Kata sandi diubah', 'ok'); }); };
    $('#out').onclick = async () => { if (await A.confirmModal('Keluar dari akun?', 'Anda perlu masuk lagi untuk memakai aplikasi.', 'Keluar')) A.logout(); };
  });

  /* ---------- Notifikasi ---------- */
  A.route('#/notifs', { roles: ['client', 'mentor', 'admin'] }, async ({ view }) => {
    A.setTitle('Notifikasi', { back: A.homeFor(A.S.user) });
    const list = await A.api('getNotifications');
    view.innerHTML = list.length ? `<div class="rows">${list.map(n => `<a class="r ${n.read ? '' : 'unread'}" href="${esc(n.link || '#/')}">
        <div class="grow"><div class="t">${esc(n.title)}</div><div class="small">${esc(n.body)}</div><div class="small muted">${A.ago(n.createdAt)}</div></div></a>`).join('')}</div>`
      : `<div class="empty"><div class="ico">${ic('bell')}</div>Belum ada notifikasi.</div>`;
    if (list.some(n => !n.read)) A.api('markNotifsRead').then(() => { if (A.S.sync) A.S.sync.unread = 0; const b = $('#topbar .count'); if (b) b.remove(); }).catch(() => {});
  });
})();
