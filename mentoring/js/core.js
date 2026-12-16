/* Primajana Mentor — inti aplikasi: state, API, utilitas UI, router, sinkronisasi, push, instalasi PWA. */
(function () {
  'use strict';
  const CFG = window.PM_CONFIG;

  /* ---------------- State & penyimpanan ---------------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem('pm_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('pm_' + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem('pm_' + k); } catch (e) {} },
  };
  /** Sesi terpadu super app (localStorage "pj.session"), dipakai bersama primajana.com/app. */
  function sharedToken() {
    try { const s = JSON.parse(localStorage.getItem('pj.session') || 'null'); return s && s.token && (!s.expiresAt || Date.parse(s.expiresAt) > Date.now()) ? s.token : null; } catch (e) { return null; }
  }
  const S = {
    token: sharedToken() || store.get('token', null),
    user: store.get('user', null),
    pub: store.get('pub', null),       // konfigurasi publik (harga, kategori, dsb.)
    sync: null,                         // hasil sinkronisasi terakhir
    clockSkew: 0,                       // selisih jam server - jam perangkat (ms)
  };

  /* ---------------- API ---------------- */
  async function api(action, data, opt) {
    opt = opt || {};
    if (!CFG.API_URL || CFG.API_URL.indexOf('GANTI_') >= 0) throw new Error('API_URL belum diisi di js/config.js');
    let lastErr;
    // Aksi yang mengubah data tidak diulang otomatis agar tidak tercatat dua kali.
    const tries = opt.retries != null ? opt.retries + 1 : (/^(send|create|submit|respond|request|register|putSignal|rate|cancel|end|admin(Verify|Process|Refund|Adjust|Create))/.test(action) ? 1 : 3);
    for (let attempt = 0; attempt < tries; attempt++) {
      try {
        const ctrl = new AbortController();
        const to = setTimeout(() => ctrl.abort(), opt.timeout || 30000);
        const res = await fetch(CFG.API_URL, { method: 'POST', body: JSON.stringify({ action: 'mentor.' + action, token: S.token, data: data || {} }), signal: ctrl.signal, redirect: 'follow' });
        clearTimeout(to);
        const j = await res.json();
        if (!j.ok) {
          const err = typeof j.error === 'object' ? j.error : { message: j.error, code: j.code };
          const e = new Error(err.message || 'Terjadi kesalahan'); e.code = err.code || 'ERROR';
          if ((e.code === 'AUTH' || e.code === 'UNAUTHENTICATED') && S.token) { clearSession(); location.hash = '#/login'; }
          throw e;
        }
        return j.data;
      } catch (e) {
        lastErr = e;
        if (e.code) throw e; // kesalahan dari server: jangan diulang
        await sleep(800 * (attempt + 1));
      }
    }
    const e = new Error('Koneksi bermasalah. Periksa internet Anda lalu coba lagi.'); e.code = 'NETWORK'; e.cause = lastErr;
    throw e;
  }

  function setSession(token, user) { S.token = token; S.user = user; store.set('token', token); store.set('user', user); }
  function clearSession() { S.token = null; S.user = null; S.sync = null; store.del('token'); store.del('user'); try { localStorage.removeItem('pj.session'); } catch (e) {} }

  async function loadPublic(force) {
    if (S.pub && !force && S._pubFresh) return S.pub;
    try { S.pub = await api('getPublicConfig', {}, { retries: 1 }); S._pubFresh = true; store.set('pub', S.pub); }
    catch (e) { if (!S.pub) throw e; }
    return S.pub;
  }


  /* ---------------- Ikon (SVG garis, 24×24) ---------------- */
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4.5 4.5"/>',
    list: '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    wallet: '<path d="M19 7V5a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V6"/><circle cx="16.5" cy="14" r="1.2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14c2 .8 3.5 3 3.5 6"/>',
    bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    chat: '<path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 21l1.9-5.7A8.5 8.5 0 1 1 21 11.5z"/>',
    video: '<rect x="2" y="6" width="14" height="12" rx="2.5"/><path d="m16 10.5 6-3.5v10l-6-3.5"/>',
    videoOff: '<path d="M16 16v1.5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2M10 6h4a2 2 0 0 1 2 2v3.5l6-3.5v10M3 3l18 18"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="currentColor" stroke="none"/>',
    verified: '<path d="m12 2 2.4 1.8 3-.2.9 2.8 2.5 1.7-1 2.9 1 2.9-2.5 1.7-.9 2.8-3-.2L12 22l-2.4-1.8-3 .2-.9-2.8-2.5-1.7 1-2.9-1-2.9 2.5-1.7.9-2.8 3 .2z" fill="currentColor" stroke="none"/><path d="m8.5 12.3 2.4 2.4 4.6-4.9" stroke="#fff"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    send: '<path d="M5 12 3 4l18 8-18 8z M5 12h7"/>',
    clip: '<path d="m20.5 11.5-8.3 8.3a5 5 0 0 1-7-7l8.3-8.3a3.3 3.3 0 0 1 4.7 4.7l-8.3 8.3a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    micOff: '<path d="M15 9.5V6a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 5 2.2M5 11a7 7 0 0 0 11.6 5.3M19 11a7 7 0 0 1-.6 2.8M12 18v3M3 3l18 18"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5a3 3 0 0 0 3.6 3.9M16 6h3.5a3 3 0 0 1-3.6 3.9M12 13v4M8 21h8M9.5 17h5"/>',
    graduation: '<path d="m2 9 10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6"/>',
    coins: '<circle cx="9" cy="9" r="6"/><path d="M15.4 9.6a6 6 0 1 1-5.8 5.8"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>',
    book: '<path d="M4 19V5a2 2 0 0 1 2-2h14v14H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h14M8 7h8"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    idcard: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2"/><path d="M6 16a3 3 0 0 1 6 0M14.5 10h4M14.5 14h3"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    pin: '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    lang: '<path d="M4 5h9M8.5 3v2M6 5c1 4 4 7 7 8M11 5c-1 4-4 7-7 8M13 21l4-9 4 9M14.5 18h5"/>',
    alert: '<path d="M12 3.5 22 20H2zM12 10v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16 10"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3"/>',
    inbox: '<path d="m3 13 3-8h12l3 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 13h5l1 3h6l1-3h5"/>',
    logout: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10"/>',
    phone: '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    camera: '<path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5"/>',
    tool: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    hourglass: '<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/>',
    sad: '<circle cx="12" cy="12" r="9"/><path d="M8.5 16a4.5 4.5 0 0 1 7 0M9 10h.01M15 10h.01"/>',
    party: '<path d="m4 20 4.5-12 7.5 7.5zM14 4l1 2M19 9l2-1M17 3v2M20 5h2M12 8c2-2 2-4 1-5"/>',
  };
  function ic(name, cls) {
    return `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.target}</svg>`;
  }
  const CAT_ICONS = ['trophy', 'graduation', 'coins', 'briefcase', 'book', 'bulb', 'target', 'globe', 'users', 'chart', 'tool', 'idcard'];

  /* ---------------- Utilitas ---------------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rp = n => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
  const now = () => Date.now() + S.clockSkew;
  function fmtDT(iso, opt) {
    if (!iso) return '-';
    const d = new Date(iso);
    return d.toLocaleString('id-ID', Object.assign({ day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }, opt || {}));
  }
  function fmtD(iso) { return iso ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'; }
  function ago(iso) {
    const s = Math.round((now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return 'baru saja';
    if (s < 3600) return Math.floor(s / 60) + ' mnt lalu';
    if (s < 86400) return Math.floor(s / 3600) + ' jam lalu';
    return fmtD(iso);
  }
  function initials(n) { return String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join(''); }
  function avatar(url, name, cls, online) {
    const inner = url ? `<img class="avatar ${cls || ''}" src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML='<div class=&quot;avatar ${cls || ''}&quot;>${esc(initials(name))}</div>'">`
      : `<div class="avatar ${cls || ''}">${esc(initials(name))}</div>`;
    return online === undefined ? inner : `<span class="av">${inner}<span class="dot ${online ? 'on' : ''}" title="${online ? 'Online' : 'Offline'}"></span></span>`;
  }
  function stars(n) { n = Math.round(Number(n) || 0); let h = ''; for (let i = 1; i <= 5; i++) h += ic('star', 'sm' + (i > n ? ' off' : '')); return `<span class="stars" aria-label="${n} dari 5 bintang">${h}</span>`; }
  const TYPE = { chat: { icon: 'chat', label: 'Chat' }, video: { icon: 'video', label: 'Video call' } };
  const STATUS = {
    SEARCHING: ['Mencari mentor', 'amber'], OFFERED: ['Menunggu mentor', 'amber'], ACCEPTED: ['Terjadwal', ''], ACTIVE: ['Berlangsung', 'green'],
    COMPLETED: ['Selesai', 'grey'], FAILED: ['Tidak dapat mentor', 'red'], CANCELLED: ['Dibatalkan', 'red'],
    PENDING: ['Menunggu verifikasi', 'amber'], APPROVED: ['Terverifikasi', 'green'], REJECTED: ['Ditolak', 'red'],
    REQUESTED: ['Perlu diproses', 'amber'], PAID: ['Sudah ditransfer', 'green'],
    active: ['Aktif', 'green'], pending: ['Menunggu verifikasi', 'amber'], suspended: ['Ditangguhkan', 'red'],
  };
  const chipStatus = s => { const x = STATUS[s] || [s, 'grey']; return `<span class="tag ${x[1]}">${esc(x[0])}</span>`; };
  const catName = id => { const c = (S.pub && S.pub.categories || []).find(c => c.id === id); return c ? c.name : id; };
  const catIcon = (id, cls) => { const c = (S.pub && (S.pub.allCategories || S.pub.categories) || []).find(c => c.id === id); return ic(c && P[c.icon] ? c.icon : 'target', cls); };
  function qs() { const q = {}; const i = location.hash.indexOf('?'); if (i >= 0) new URLSearchParams(location.hash.slice(i + 1)).forEach((v, k) => { q[k] = v; }); return q; }
  function formData(form) { const o = {}; new FormData(form).forEach((v, k) => { if (o[k] !== undefined) { o[k] = [].concat(o[k], v); } else o[k] = v; }); return o; }
  function waLink(num, text) { return 'https://wa.me/' + String(num).replace(/\D/g, '') + (text ? '?text=' + encodeURIComponent(text) : ''); }

  /* ---------------- Toast & modal ---------------- */
  function toast(msg, type, title) {
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.innerHTML = (title ? '<b>' + esc(title) + '</b>' : '') + esc(msg);
    $('#toasts').appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 300); }, type === 'err' ? 5000 : 3500);
    return el;
  }
  function errToast(e) { toast(e && e.message || String(e), 'err'); }

  function modal(html, onBind, opt) {
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(ov);
    const close = () => { ov.remove(); if (opt && opt.onClose) opt.onClose(); };
    if (!(opt && opt.sticky)) ov.addEventListener('click', e => { if (e.target === ov) close(); });
    $$('[data-close]', ov).forEach(b => b.addEventListener('click', close));
    if (onBind) onBind(ov.firstElementChild, close);
    return close;
  }

  /** Form dalam modal. fields: [{name,label,type,value,options,placeholder,hint,required}] → Promise<values|null> */
  function formModal(title, fields, submitText, intro) {
    return new Promise(resolve => {
      let done = false;
      const f = fields.map(x => {
        const req = x.required ? 'required' : '';
        let input;
        if (x.type === 'textarea') input = `<textarea name="${x.name}" placeholder="${esc(x.placeholder || '')}" ${req}>${esc(x.value || '')}</textarea>`;
        else if (x.type === 'select') input = `<select name="${x.name}">${x.options.map(o => `<option value="${esc(o[0])}" ${String(o[0]) === String(x.value) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
        else if (x.type === 'checkbox') return `<label class="row" style="margin-top:14px"><input type="checkbox" name="${x.name}" value="true" ${x.value ? 'checked' : ''}> ${esc(x.label)}</label>`;
        else input = `<input name="${x.name}" type="${x.type || 'text'}" value="${esc(x.value == null ? '' : x.value)}" placeholder="${esc(x.placeholder || '')}" ${req} ${x.step ? 'step="' + x.step + '"' : ''}>`;
        return `<label class="f">${esc(x.label)}</label>${input}${x.hint ? '<div class="hint">' + esc(x.hint) + '</div>' : ''}`;
      }).join('');
      modal(`<form><h2>${esc(title)}</h2>${intro ? '<p class="muted">' + intro + '</p>' : ''}${f}
        <div class="row" style="margin-top:18px"><button type="button" class="btn outline grow" data-close>Batal</button><button class="btn grow">${esc(submitText || 'Simpan')}</button></div></form>`,
      (sheet, close) => {
        sheet.querySelector('form').addEventListener('submit', e => {
          e.preventDefault();
          const v = formData(e.target);
          fields.filter(x => x.type === 'checkbox').forEach(x => { v[x.name] = !!v[x.name]; });
          done = true; close(); resolve(v);
        });
      }, { onClose: () => { if (!done) resolve(null); } });
    });
  }
  function confirmModal(title, text, okText, danger) {
    return new Promise(resolve => {
      let done = false;
      modal(`<h2>${esc(title)}</h2><p class="muted">${text}</p><div class="row" style="margin-top:16px"><button class="btn outline grow" data-close>Batal</button><button class="btn grow ${danger ? 'red' : ''}" id="cfOk">${esc(okText || 'Ya')}</button></div>`,
        (sheet, close) => { $('#cfOk', sheet).onclick = () => { done = true; close(); resolve(true); }; },
        { onClose: () => { if (!done) resolve(false); } });
    });
  }

  /** Jalankan aksi tombol dengan status loading + penanganan error. */
  async function busy(btn, fn) {
    if (btn && btn.disabled) return;
    const old = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>'; }
    try { return await fn(); } catch (e) { errToast(e); } finally { if (btn && btn.isConnected) { btn.disabled = false; btn.innerHTML = old; } }
  }

  /* ---------------- Unggah file ---------------- */
  function readB64(blob) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); }); }
  async function compressImage(file, max) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 400 * 1024) return file;
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
    const scale = Math.min(1, (max || 1280) / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  }
  async function upload(file, extra) {
    if (!file) return null;
    file = await compressImage(file, extra && extra.maxPx);
    if (file.size > 5 * 1024 * 1024) throw new Error('Ukuran file maksimal 5 MB.');
    return api('uploadFile', Object.assign({ name: file.name, mime: file.type || 'application/octet-stream', b64: await readB64(file) }, extra || {}), { timeout: 90000, retries: 0 });
  }

  /* ---------------- Router & tata letak ---------------- */
  const routes = [];
  function route(pattern, opt, render) {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/?]+)'; }) + '$');
    routes.push({ pattern, re, keys, opt: opt || {}, render });
  }
  const NAV = {
    client: [['#/home', 'home', 'Beranda'], ['#/mentors', 'search', 'Mentor'], ['#/orders', 'list', 'Pesanan'], ['#/wallet', 'receipt', 'Transaksi'], ['#/account', 'user', 'Akun']],
    mentor: [['#/m/home', 'home', 'Beranda'], ['#/m/orders', 'list', 'Sesi'], ['#/m/schedule', 'calendar', 'Jadwal'], ['#/m/wallet', 'wallet', 'Saldo'], ['#/account', 'user', 'Akun']],
    guest: [['#/welcome', 'home', 'Beranda'], ['#/mentors', 'search', 'Mentor'], ['#/login', 'user', 'Masuk']],
  };
  const ADMIN_TABS = [['#/a/overview', 'Ringkasan'], ['#/a/payments', 'Pembayaran', 'pendingPayments'], ['#/a/withdrawals', 'Penarikan', 'pendingWithdrawals'],
    ['#/a/mentors', 'Mentor & Performa', 'pendingMentors'], ['#/a/orders', 'Pesanan'], ['#/a/finance', 'Keuangan'], ['#/a/users', 'Klien'], ['#/a/settings', 'Pengaturan'], ['#/account', 'Akun']];
  function homeFor(u) { return !u ? '#/welcome' : u.role === 'admin' ? '#/a/overview' : u.role === 'mentor' ? '#/m/home' : '#/home'; }

  let currentCleanup = null;
  let renderSeq = 0;
  async function router() {
    const hash = location.hash || '#/';
    const path = hash.split('?')[0];
    if (path === '#/' || path === '#') { location.replace(homeFor(S.user)); return; }
    const r = routes.find(x => x.re.test(path));
    if (!r) { location.replace(homeFor(S.user)); return; }
    const roles = r.opt.roles;
    if (roles && !S.user) { store.set('after_login', hash); location.replace('#/login'); return; }
    if (roles && roles.indexOf(S.user.role) < 0) { location.replace(homeFor(S.user)); return; }
    if (r.opt.guestOnly && S.user) { location.replace(homeFor(S.user)); return; }

    if (currentCleanup) { try { currentCleanup(); } catch (e) {} currentCleanup = null; }
    const m = path.match(r.re);
    const params = {}; r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
    layout(r, path);
    const view = $('#view');
    view.className = r.opt.noNav || r.opt.full ? 'no-nav' : '';
    if (r.opt.full) view.style.padding = '0'; else view.style.padding = '';
    view.innerHTML = '<div class="spinner"></div>';
    window.scrollTo(0, 0);
    const seq = ++renderSeq;
    const ctx = { params, q: qs(), view, isCurrent: () => seq === renderSeq, onLeave: fn => { currentCleanup = fn; } };
    try { await r.render(ctx); }
    catch (e) {
      if (seq !== renderSeq) return;
      view.innerHTML = `<div class="empty"><div class="ico">${ic('alert')}</div><p>${esc(e.message)}</p><button class="btn soft" onclick="App.router()">Coba lagi</button></div>`;
    }
  }

  function setTitle(title, opt) {
    opt = opt || {};
    const unread = S.sync && S.sync.unread || 0;
    const back = opt.back ? `<button class="iconbtn" aria-label="Kembali" onclick="App.back('${opt.back}')">${ic('back')}</button>` : '';
    const logo = !opt.back ? `<img class="logo" src="icons/icon-192.png" alt="">` : '';
    const right = S.user ? `<a class="iconbtn" href="#/notifs" aria-label="Notifikasi">${ic('bell')}${unread ? `<span class="count">${unread > 9 ? '9+' : unread}</span>` : ''}</a>` : '';
    $('#topbar').innerHTML = `${back}${logo}<div class="title">${esc(title)}</div>${opt.right || ''}${opt.noBell ? '' : right}`;
    document.title = title === 'Primajana Mentor' ? title : title + ' | Primajana Mentor';
  }
  function back(fallback) { if (history.length > 1) history.back(); else location.hash = fallback; }

  function layout(r, path) {
    const app = $('#app');
    const role = S.user ? S.user.role : 'guest';
    const isAdmin = role === 'admin';
    app.classList.toggle('wide', isAdmin);
    const bn = $('#bottomnav'), at = $('#admintabs');
    if (isAdmin) {
      bn.classList.add('hidden');
      at.classList.toggle('hidden', !!r.opt.full);
      const c = S.sync || {};
      at.innerHTML = ADMIN_TABS.map(t => `<a href="${t[0]}" class="${path === t[0] ? 'active' : ''}">${t[1]}${t[2] && c[t[2]] ? `<span class="n">${c[t[2]]}</span>` : ''}</a>`).join('');
    } else {
      at.classList.add('hidden');
      const items = NAV[role] || NAV.guest;
      bn.classList.toggle('hidden', !!(r.opt.noNav || r.opt.full));
      bn.innerHTML = items.map(t => `<a href="${t[0]}" class="${path === t[0] || path.indexOf(t[0] + '/') === 0 ? 'active' : ''}">${ic(t[1])}${t[2]}</a>`).join('');
    }
  }

  /* ---------------- Sinkronisasi (polling) ---------------- */
  let syncTimer = null, syncing = false;
  const listeners = [];
  function onSync(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; }
  async function doSync() {
    if (!S.token || syncing) return;
    syncing = true;
    try {
      const since = store.get('notif_since', Date.now());
      const r = await api('sync', { since }, { retries: 0, timeout: 20000 });
      S.clockSkew = new Date(r.serverTime).getTime() - Date.now();
      const prevUnread = S.sync ? S.sync.unread : r.unread;
      S.sync = r;
      if (r.newNotifs && r.newNotifs.length) {
        store.set('notif_since', new Date(r.newNotifs[r.newNotifs.length - 1].createdAt).getTime());
        if (prevUnread !== undefined) r.newNotifs.forEach(n => { if (!/Permintaan konsultasi/.test(n.title)) toast(n.body, '', n.title); });
      } else if (!store.get('notif_since', null)) store.set('notif_since', Date.now());
      const bell = $('#topbar a[href="#/notifs"]');
      if (bell) bell.innerHTML = ic('bell') + (r.unread ? `<span class="count">${r.unread > 9 ? '9+' : r.unread}</span>` : '');
      if (S.user && S.user.role === 'admin') {
        $$('#admintabs a').forEach(a => {
          const t = ADMIN_TABS.find(x => x[0] === a.getAttribute('href'));
          if (t && t[2]) a.innerHTML = t[1] + (r[t[2]] ? `<span class="n">${r[t[2]]}</span>` : '');
        });
      }
      listeners.slice().forEach(fn => { try { fn(r); } catch (e) { console.error(e); } });
    } catch (e) {
      if (e.code === 'AUTH') return;
    } finally { syncing = false; }
  }
  function syncInterval() {
    if (!S.user) return 0;
    if (S.user.role === 'mentor' && S.sync && S.sync.online) return 3000;
    if (S.user.role === 'admin') return 15000;
    return S.sync && S.sync.openOrders && S.sync.openOrders.some(o => o.status === 'SEARCHING' || o.status === 'OFFERED') ? 2500 : 6000;
  }
  function startSync() {
    clearTimeout(syncTimer);
    const loop = async () => {
      if (document.visibilityState === 'visible') await doSync();
      const iv = syncInterval();
      if (iv) syncTimer = setTimeout(loop, document.visibilityState === 'visible' ? iv : Math.max(iv, 15000));
    };
    loop();
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.token) startSync(); });

  /* ---------------- Suara & getar (penawaran masuk) ---------------- */
  let audioCtx = null;
  function unlockAudio() { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {} }
  function beep() {
    try {
      unlockAudio();
      const t = audioCtx.currentTime;
      [0, .18, .36].forEach((d, i) => {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = 'sine'; o.frequency.value = i === 2 ? 1175 : 880;
        g.gain.setValueAtTime(.0001, t + d); g.gain.exponentialRampToValueAtTime(.35, t + d + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d + .16);
        o.connect(g).connect(audioCtx.destination); o.start(t + d); o.stop(t + d + .17);
      });
    } catch (e) {}
    if (navigator.vibrate) navigator.vibrate([250, 120, 250]);
  }
  document.addEventListener('pointerdown', unlockAudio, { once: true });

  /* ---------------- Push notification (FCM) ---------------- */
  let swReg = null;
  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  function pushSupported() { return !!(CFG.FIREBASE && CFG.FIREBASE.apiKey && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window); }
  function pushState() { return !pushSupported() ? 'unsupported' : Notification.permission; }
  async function enablePush(silent) {
    if (!pushSupported()) { if (!silent) toast(isIOS() && !isStandalone() ? 'Di iPhone, pasang aplikasi ke Layar Utama dulu, lalu aktifkan notifikasi dari sana.' : 'Perangkat/browser ini belum mendukung notifikasi push.', 'err'); return false; }
    try {
      const perm = silent ? Notification.permission : await Notification.requestPermission();
      if (perm !== 'granted') { if (!silent) toast('Izin notifikasi ditolak. Aktifkan dari pengaturan browser.', 'err'); return false; }
      if (!window.firebase || !firebase.messaging) {
        await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
        await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');
      }
      if (!firebase.apps.length) firebase.initializeApp(CFG.FIREBASE);
      const messaging = firebase.messaging();
      swReg = swReg || await navigator.serviceWorker.ready;
      const token = await messaging.getToken({ vapidKey: CFG.FIREBASE_VAPID_KEY, serviceWorkerRegistration: swReg });
      if (token && token !== store.get('push_token_' + S.user.id)) {
        await api('savePushToken', { token, userAgent: navigator.userAgent.slice(0, 200) });
        store.set('push_token_' + S.user.id, token);
      }
      messaging.onMessage(p => { const n = p.notification || p.data || {}; if (!/Permintaan konsultasi/.test(n.title || '')) toast(n.body || '', '', n.title); doSync(); });
      if (!silent) toast('Notifikasi aktif', 'ok');
      return true;
    } catch (e) { if (!silent) errToast(new Error('Gagal mengaktifkan notifikasi: ' + e.message)); return false; }
  }

  /* ---------------- Instalasi PWA ---------------- */
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; document.dispatchEvent(new Event('pm:installable')); });
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  function canInstall() { return !isStandalone() && (!!installEvt || isIOS()); }
  async function install() {
    if (installEvt) { installEvt.prompt(); const r = await installEvt.userChoice; installEvt = null; if (r.outcome === 'accepted') toast('Aplikasi terpasang', 'ok'); return; }
    modal(`<h2>Pasang di iPhone/iPad</h2><ol class="steps"><li>Buka halaman ini di Safari.</li><li>Ketuk tombol Bagikan (kotak dengan panah ke atas).</li><li>Pilih Tambah ke Layar Utama, lalu ketuk Tambah.</li></ol><button class="btn block" data-close>Mengerti</button>`);
  }

  /* ---------------- Mulai ---------------- */
  async function start() {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(r => { swReg = r; }).catch(() => {});
    window.addEventListener('hashchange', router);
    try { await loadPublic(); } catch (e) { /* tetap tampilkan, halaman akan memuat ulang */ }
    if (S.token) {
      try {
        const me = await api('me', {}, { retries: 1 });
        S.user = me.user; store.set('user', me.user);
        if (me.credits) S.credits = me.credits;
      } catch (e) { if (e.code === 'AUTH') clearSession(); }
    }
    if (S.user) { startSync(); if (pushState() === 'granted') enablePush(true); }
    router();
    loadPublic(true).catch(() => {});
  }

  function afterLogin(res) {
    setSession(res.token, res.user);
    store.set('notif_since', Date.now());
    startSync();
    if (pushState() === 'granted') enablePush(true);
    const next = store.get('after_login', null); store.del('after_login');
    location.hash = next && next !== '#/login' ? next : homeFor(res.user);
  }
  async function logout() {
    try { if (S.user && S.user.role === 'mentor') await api('setOnline', { online: false }, { retries: 0 }); } catch (e) {}
    clearSession(); clearTimeout(syncTimer);
    location.hash = '#/welcome';
  }

  window.App = {
    CFG, S, store, api, loadPublic, setSession, clearSession, afterLogin, logout,
    ic, CAT_ICONS, $, $$, sleep, esc, rp, now, fmtDT, fmtD, ago, initials, avatar, stars, TYPE, STATUS, chipStatus, catName, catIcon, qs, formData, waLink,
    toast, errToast, modal, formModal, confirmModal, busy, upload, route, router, setTitle, back, homeFor,
    doSync, startSync, onSync, beep, unlockAudio, enablePush, pushState, pushSupported, canInstall, install, isIOS, isStandalone, start,
  };
})();
