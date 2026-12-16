/* pw-toggle.js: tombol ikon mata untuk melihat atau menyembunyikan kata sandi.
 * Berlaku otomatis untuk setiap <input type="password"> di halaman, termasuk yang muncul belakangan.
 * Dipakai aplikasi utama, Mentoring, dan modul lain cukup dengan memuat skrip ini. */
(function () {
  if (window.__pjPwToggle) return;
  window.__pjPwToggle = true;

  var EYE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_OFF = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.6A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.8M6.6 6.7C4 8.4 2.5 12 2.5 12S6 18.5 12 18.5c1.8 0 3.3-.5 4.6-1.2"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

  var css = document.createElement('style');
  css.textContent =
    '.pj-pw{position:relative;display:block;width:100%}' +
    '.pj-pw>input{width:100%;padding-right:48px!important;box-sizing:border-box}' +
    '.pj-pw-btn{position:absolute;top:50%;right:4px;transform:translateY(-50%);width:40px;height:40px;display:grid;place-items:center;' +
    'border:0;border-radius:8px;background:transparent;color:#64748b;cursor:pointer;padding:0;margin:0}' +
    '.pj-pw-btn:hover{color:#0f172a;background:rgba(15,23,42,.06)}' +
    '.pj-pw-btn:focus-visible{outline:2px solid #1d4ed8;outline-offset:1px}' +
    'input[type=password]::-ms-reveal,input[type=password]::-ms-clear{display:none}';
  document.head.appendChild(css);

  function enhance(input) {
    if (input.dataset.pjPw) return;
    input.dataset.pjPw = '1';
    var wrap = document.createElement('span');
    wrap.className = 'pj-pw';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pj-pw-btn';
    var set = function (shown) {
      input.type = shown ? 'text' : 'password';
      btn.innerHTML = shown ? EYE_OFF : EYE;
      btn.setAttribute('aria-label', shown ? 'Sembunyikan kata sandi' : 'Lihat kata sandi');
      btn.setAttribute('aria-pressed', String(shown));
      btn.title = btn.getAttribute('aria-label');
    };
    set(false);
    btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    btn.addEventListener('click', function () {
      var pos = input.selectionStart;
      set(input.type === 'password');
      input.focus();
      try { input.setSelectionRange(pos, pos); } catch (e) { /* abaikan */ }
    });
    wrap.appendChild(btn);
    // Sembunyikan lagi saat formulir dikirim agar browser menyimpan sebagai sandi
    if (input.form) input.form.addEventListener('submit', function () { set(false); }, true);
  }

  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.matches && root.matches('input[type=password]')) enhance(root);
    root.querySelectorAll('input[type=password]').forEach(enhance);
  }

  var start = function () {
    scan(document.body);
    new MutationObserver(function (list) {
      list.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) scan(n); }); });
    }).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
