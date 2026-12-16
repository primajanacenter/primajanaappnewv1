/* net-indicator.js: penanda proses untuk seluruh modul Primajana.
 * 1. Garis progres tipis di atas layar setiap kali aplikasi menghubungi server (atau saat modul memanggil pjNet.start()).
 * 2. Kapsul "mohon tunggu" bila proses lebih dari 5 detik, dengan pesan yang berganti bila makin lama.
 * 3. Pita status saat perangkat offline.
 * Dipakai cukup dengan memuat skrip ini; permintaan ke Apps Script dilacak otomatis lewat fetch. */
(function () {
  if (window.pjNet) return;

  var css = document.createElement('style');
  css.textContent = [
    '#pj-bar{position:fixed;top:0;left:0;right:0;height:3px;z-index:2147483000;pointer-events:none;opacity:0;transition:opacity .3s ease}',
    '#pj-bar.on{opacity:1}',
    '#pj-bar i{position:absolute;inset:0 auto 0 0;width:0;background:linear-gradient(90deg,#1d4ed8,#3b82f6 55%,#d99a1e);box-shadow:0 0 10px rgba(59,130,246,.55),0 0 4px rgba(217,154,30,.5);transition:width .35s cubic-bezier(.2,.8,.2,1);border-radius:0 3px 3px 0}',
    '#pj-bar i::after{content:"";position:absolute;right:0;top:0;bottom:0;width:90px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.75));animation:pjShine 1.1s ease-in-out infinite}',
    '@keyframes pjShine{0%{opacity:.2}50%{opacity:1}100%{opacity:.2}}',
    '#pj-wait{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom,0px));transform:translate(-50%,16px);z-index:2147483000;display:flex;align-items:center;gap:10px;',
    'max-width:calc(100vw - 32px);padding:10px 16px 10px 12px;border-radius:999px;background:rgba(15,30,56,.94);color:#fff;font:600 13px/1.35 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;',
    'box-shadow:0 10px 30px rgba(15,23,42,.28);opacity:0;pointer-events:none;transition:opacity .25s ease,transform .25s ease;backdrop-filter:blur(6px)}',
    '#pj-wait.on{opacity:1;transform:translate(-50%,0)}',
    '#pj-wait .pj-ring{width:18px;height:18px;flex:0 0 auto;border-radius:50%;border:2.5px solid rgba(255,255,255,.25);border-top-color:#fbbf24;animation:pjSpin .8s linear infinite}',
    '@keyframes pjSpin{to{transform:rotate(360deg)}}',
    '#pj-offline{position:fixed;left:0;right:0;top:0;z-index:2147482999;background:#7c2d12;color:#fff;text-align:center;font:600 13px/1.4 Inter,system-ui,sans-serif;padding:7px 12px;transform:translateY(-100%);transition:transform .25s ease}',
    '#pj-offline.on{transform:none}',
    '@media (min-width:861px){#pj-wait{bottom:28px}}',
    '@media (prefers-reduced-motion:reduce){#pj-bar i,#pj-wait{transition:none}#pj-bar i::after,#pj-wait .pj-ring{animation-duration:2.4s}}'
  ].join('');
  document.head.appendChild(css);

  var bar, fillEl, wait, waitText, offline;
  function mount() {
    if (bar) return;
    bar = document.createElement('div'); bar.id = 'pj-bar'; bar.setAttribute('aria-hidden', 'true');
    fillEl = document.createElement('i'); bar.appendChild(fillEl);
    wait = document.createElement('div'); wait.id = 'pj-wait'; wait.setAttribute('role', 'status'); wait.setAttribute('aria-live', 'polite');
    var ring = document.createElement('span'); ring.className = 'pj-ring';
    waitText = document.createElement('span');
    wait.appendChild(ring); wait.appendChild(waitText);
    offline = document.createElement('div'); offline.id = 'pj-offline'; offline.setAttribute('role', 'status');
    offline.textContent = 'Anda sedang offline. Data akan dimuat lagi setelah koneksi kembali.';
    document.body.appendChild(bar); document.body.appendChild(wait); document.body.appendChild(offline);
    if (!navigator.onLine) offline.classList.add('on');
  }

  var active = 0, progress = 0, trickle = 0, hideT = 0, slowT = [], started = 0;
  var MSG = [
    [5000, 'Sedang memproses, mohon tunggu'],
    [12000, 'Server sedang menyiapkan data, sebentar lagi'],
    [25000, 'Masih diproses. Jangan tutup halaman ini']
  ];
  function set(p) { progress = p; if (fillEl) fillEl.style.width = (p * 100).toFixed(1) + '%'; }
  function start(label) {
    mount();
    active++;
    if (active > 1) return;
    clearTimeout(hideT);
    started = Date.now();
    bar.classList.add('on');
    set(0.08);
    clearInterval(trickle);
    trickle = setInterval(function () {
      // Makin lama makin pelan, tidak pernah penuh sebelum selesai
      var step = progress < 0.4 ? 0.06 : progress < 0.7 ? 0.025 : progress < 0.9 ? 0.008 : 0.002;
      set(Math.min(0.96, progress + step * (0.6 + Math.random() * 0.8)));
    }, 280);
    slowT.forEach(clearTimeout);
    slowT = MSG.map(function (m) {
      return setTimeout(function () { if (!active) return; waitText.textContent = label || m[1]; wait.classList.add('on'); }, m[0]);
    });
  }
  function done() {
    if (!active) return;
    active--;
    if (active > 0) return;
    clearInterval(trickle);
    slowT.forEach(clearTimeout);
    wait.classList.remove('on');
    set(1);
    hideT = setTimeout(function () { bar.classList.remove('on'); setTimeout(function () { if (!active) set(0); }, 300); }, 220);
  }
  async function track(promise, label) {
    start(label);
    try { return await promise; } finally { done(); }
  }

  // Permintaan latar belakang (sinkronisasi berkala, log) tidak memunculkan penanda
  var QUIET = /^(mentor\.)?(sync|getMessages|getOrder|getConsultChat|adminAnalytics|logClientError|logEvent|track\w*|ping|heartbeat)$/i;
  function isQuiet(init) {
    var b = init && typeof init.body === 'string' ? init.body : '';
    if (!b) return false;
    if (b.indexOf('"_q":1') >= 0) return true;
    var m = b.match(/"action"\s*:\s*"([^"]+)"/);
    return !!(m && QUIET.test(m[1]));
  }

  // Lacak otomatis permintaan ke server Apps Script (dan server uji lokal)
  var origFetch = window.fetch;
  if (origFetch) {
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      if (!/\/macros\/s\/|script\.googleusercontent\.com|\/__api/.test(url) || isQuiet(init)) return origFetch.apply(this, arguments);
      start();
      return origFetch.apply(this, arguments).finally(done);
    };
  }

  window.addEventListener('online', function () { mount(); offline.classList.remove('on'); });
  window.addEventListener('offline', function () { mount(); offline.classList.add('on'); });

  window.pjNet = { start: start, done: done, track: track, get busy() { return active > 0; } };
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
