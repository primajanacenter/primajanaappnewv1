/** splash.js: layar pembuka (kunjungan pertama) dengan tombol Download Aplikasi (pasang PWA) dan Lanjut Akses. */
import { h, icon, modal } from './ui.js';

const KEY = 'pj.splash.v1';

function isStandalone() { return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true; }
function seen() { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } }
function markSeen() { try { localStorage.setItem(KEY, '1'); } catch { /* mode privat */ } }

export function maybeShowSplash(force = false) {
  if (!force && (seen() || isStandalone())) return;
  const el = h('div', { class: 'pj-splash', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Selamat datang di Primajana' },
    h('span', { class: 'dot', style: { width: '12px', height: '12px', background: '#f7931e', left: '16%', top: '14%' } }),
    h('span', { class: 'dot', style: { width: '9px', height: '9px', background: '#a9c6ff', right: '12%', top: '27%' } }),
    h('div', { class: 'pj-splash-mid' },
      h('div', { class: 'pj-splash-logo' }, h('img', { src: '/assets/pj/primajana-logo.png', alt: 'Primajana', width: 200, height: 204 })),
      h('h1', { text: 'Satu Wadah untuk Banyak Pencapaian' })),
    h('div', { class: 'pj-splash-btns' },
      h('button', { class: 'pa-btn pa-btn-white pa-btn-block', type: 'button', onclick: install }, icon('download', 20), 'Download Aplikasi'),
      h('button', { class: 'pa-btn pa-btn-line pa-btn-block', type: 'button', onclick: close }, 'Lanjut Akses', icon('right', 18))));
  document.body.appendChild(el);
  document.body.style.overflow = 'hidden';
  el.querySelector('.pa-btn-line').focus();
  el.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  function close() {
    markSeen();
    el.classList.add('out');
    document.body.style.overflow = '';
    setTimeout(() => el.remove(), 380);
  }
  async function install() {
    if (window.pjInstall) {
      const ev = window.pjInstall;
      window.pjInstall = null;
      ev.prompt();
      try { await ev.userChoice; } catch { /* abaikan */ }
      close();
      return;
    }
    close();
    installHelp();
  }
}

/** Panduan memasang aplikasi bila browser tidak menampilkan dialog pasang otomatis (iPhone, Firefox, dll.). */
export function installHelp() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const steps = ios
    ? ['Buka primajana.com di Safari.', 'Ketuk tombol Bagikan (kotak dengan panah ke atas).', 'Pilih "Tambahkan ke Layar Utama", lalu ketuk Tambah.']
    : ['Buka menu browser (ikon titik tiga di kanan atas).', 'Pilih "Instal aplikasi" atau "Tambahkan ke layar utama".', 'Ikon Primajana muncul di layar HP dan bisa dibuka seperti aplikasi biasa.'];
  modal('Pasang aplikasi Primajana', h('div', { class: 'stack' },
    h('p', { text: 'Primajana bisa dipasang langsung dari browser tanpa Play Store, ringan, dan selalu versi terbaru.' }),
    h('ol', { class: 'pa-steps' }, steps.map((t, i) => h('li', { class: i === steps.length - 1 ? 'last' : '' }, h('span', { class: 'pa-step-n', text: String(i + 1) }), h('div', null, h('b', { text: t })))))));
}
