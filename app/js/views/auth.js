/** auth.js: halaman Masuk / Daftar / Verifikasi / Lupa sandi. */
import { api, session, PJ_CONFIG } from '/assets/pj/pj.js';
import { h, fill, toast, field, busyButton, blockingOverlay } from '../ui.js';
import { refreshSession } from '../state.js';

function finish(res, next, close) {
  session.set(res.session, res.user, res.expiresAt);
  try { localStorage.removeItem('pj.ref'); } catch { /* abaikan */ }
  const closeOverlay = close || blockingOverlay('Menyiapkan akun Anda', 'Memuat langganan dan data terbaru');
  refreshSession().catch(() => {}).finally(() => {
    closeOverlay();
    toast(res.isNew ? 'Selamat datang di Primajana!' : 'Berhasil masuk.', 'ok');
    const dest = next || '#/';
    if (/^#/.test(dest)) location.hash = dest; else location.href = dest;
  });
}

function ref() { try { return localStorage.getItem('pj.ref') || ''; } catch { return ''; } }

export async function render(name, params, query) {
  const next = query.next || '';
  if (session.get()) { setTimeout(() => { if (/^#/.test(next || '#/')) location.hash = next || '#/'; else location.href = next; }, 0); return h('div'); }
  const body = h('div', { class: 'auth-body' });
  const tabs = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Pilih cara masuk' });
  const show = mode => {
    [...tabs.children].forEach(b => b.setAttribute('aria-selected', String(b.dataset.m === mode || (mode === 'lupa' && b.dataset.m === 'masuk'))));
    fill(body, mode === 'daftar' ? registerForm(next) : mode === 'lupa' ? forgotForm(next, show) : loginForm(next, show));
  };
  [['masuk', 'Masuk'], ['daftar', 'Daftar']].forEach(([m, label]) => tabs.appendChild(h('button', { type: 'button', role: 'tab', dataset: { m }, text: label, onclick: () => show(m) })));
  const gbox = h('div', { class: 'gbtn' });
  const card = h('div', { class: 'auth-card' },
    h('div', { class: 'auth-head' },
      h('img', { class: 'auth-logo', src: '/assets/pj/primajana-logo.png', alt: '', width: 48, height: 48 }),
      h('h1', { text: 'Masuk ke Primajana' }),
      h('p', { text: 'Satu akun untuk Pusat Tes, Layanan Jasa, Mentoring, Press, Stats, dan Q.' })),
    gbox,
    h('div', { class: 'divider', text: 'atau dengan email' }),
    tabs, body,
    h('p', { class: 'auth-foot' }, 'Dengan masuk, Anda menyetujui ', h('a', { href: '#/syarat', text: 'syarat layanan' }), ' dan ', h('a', { href: '#/privasi', text: 'kebijakan privasi' }), '.'));
  show(query.mode === 'daftar' ? 'daftar' : 'masuk');
  mountGoogle(gbox, next);
  return h('div', { class: 'auth-wrap' }, card);
}

function mountGoogle(box, next) {
  let tries = 0, lastW = 0, timer = 0;
  const draw = () => {
    if (!box.isConnected) { window.removeEventListener('resize', onResize); return; }
    // Lebar tombol mengikuti lebar kartu (batas Google: 200 sampai 400 px) agar tidak terpotong di HP
    const w = Math.max(200, Math.min(400, Math.floor(box.clientWidth || 320)));
    if (w === lastW) return;
    lastW = w;
    box.replaceChildren();
    window.google.accounts.id.renderButton(box, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', logo_alignment: 'center', width: w, locale: 'id' });
  };
  const onResize = () => { clearTimeout(timer); timer = setTimeout(draw, 150); };
  const go = () => {
    if (!window.google?.accounts?.id) { if (tries++ < 40) return setTimeout(go, 150); box.classList.add('gbtn-fail'); box.textContent = 'Tombol Google gagal dimuat. Muat ulang halaman atau masuk dengan email.'; return; }
    window.google.accounts.id.initialize({
      client_id: PJ_CONFIG.GOOGLE_CLIENT_ID, auto_select: true, cancel_on_tap_outside: true,
      callback: async resp => {
        const close = blockingOverlay('Memverifikasi akun Google', 'Menghubungkan ke server Primajana');
        try { finish(await api('authGoogle', { idToken: resp.credential, ref: ref() }, { token: null }), next, close); }
        catch (e) { close(); toast(e.message, 'error'); }
      }
    });
    requestAnimationFrame(draw);
    window.addEventListener('resize', onResize);
  };
  go();
}

function loginForm(next, show) {
  const email = h('input', { class: 'input', type: 'email', autocomplete: 'email', required: true });
  const pw = h('input', { class: 'input', type: 'password', autocomplete: 'current-password', required: true });
  const btn = h('button', { class: 'btn btn-primary btn-block', text: 'Masuk' });
  const f = h('form', { class: 'stack' }, field('Email', email),
    h('div', { class: 'field' }, h('div', { class: 'label-row' }, h('label', { text: 'Kata sandi' }), h('button', { type: 'button', class: 'link-btn', text: 'Lupa kata sandi?', onclick: () => show('lupa') })), pw),
    btn);
  f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, async () => {
    try { finish(await api('authPassword', { email: email.value, password: pw.value }, { token: null }), next); }
    catch (err) { if (err.code === 'UNVERIFIED') { f.replaceWith(verifyForm(email.value, next)); return; } throw err; }
  })(); });
  return f;
}

function registerForm(next) {
  const name = h('input', { class: 'input', autocomplete: 'name', required: true });
  const email = h('input', { class: 'input', type: 'email', autocomplete: 'email', required: true });
  const pw = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', minlength: '8', required: true });
  const btn = h('button', { class: 'btn btn-primary btn-block', text: 'Kirim kode verifikasi' });
  const f = h('form', { class: 'stack' }, field('Nama lengkap', name), field('Email', email, 'Gunakan email yang sama dengan email pembayaran di Mayar.'), field('Kata sandi', pw, 'Minimal 8 karakter.'), btn);
  f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, async () => {
    await api('authRegister', { name: name.value, email: email.value, password: pw.value }, { token: null });
    toast('Kode verifikasi dikirim ke ' + email.value, 'ok');
    f.replaceWith(verifyForm(email.value, next));
  })(); });
  return f;
}

function verifyForm(email, next) {
  const code = h('input', { class: 'input', inputmode: 'numeric', maxlength: '6', autocomplete: 'one-time-code', required: true });
  const btn = h('button', { class: 'btn btn-primary btn-block', text: 'Verifikasi & masuk' });
  const f = h('form', { class: 'stack' }, h('p', { class: 'small', text: 'Masukkan kode 6 digit yang kami kirim ke ' + email + '. Periksa juga folder spam.' }), field('Kode', code), btn);
  f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, async () => finish(await api('authVerify', { email, code: code.value }, { token: null }), next))(); });
  return f;
}

function forgotForm(next, show) {
  const email = h('input', { class: 'input', type: 'email', autocomplete: 'email', required: true });
  const btn = h('button', { class: 'btn btn-primary btn-block', text: 'Kirim kode' });
  const f = h('form', { class: 'stack' }, h('p', { class: 'small muted', text: 'Masukkan email akun Anda. Kami kirim kode untuk membuat kata sandi baru.' }), field('Email', email), btn,
    h('button', { type: 'button', class: 'link-btn center', text: 'Kembali ke halaman masuk', onclick: () => show('masuk') }));
  f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, async () => {
    await api('authForgot', { email: email.value }, { token: null });
    const code = h('input', { class: 'input', inputmode: 'numeric', maxlength: '6', required: true });
    const pw = h('input', { class: 'input', type: 'password', minlength: '8', autocomplete: 'new-password', required: true });
    const b2 = h('button', { class: 'btn btn-primary btn-block', text: 'Simpan sandi baru' });
    const f2 = h('form', { class: 'stack' }, h('p', { class: 'small', text: 'Bila email terdaftar, kode sudah dikirim ke ' + email.value + '.' }), field('Kode', code), field('Kata sandi baru', pw), b2);
    f2.addEventListener('submit', ev => { ev.preventDefault(); busyButton(b2, async () => finish(await api('authReset', { email: email.value, code: code.value, password: pw.value }, { token: null }), next))(); });
    f.replaceWith(f2);
  })(); });
  return f;
}
