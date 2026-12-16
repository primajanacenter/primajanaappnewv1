/*
 * Primajana Q: application metadata, citation formats, sharing links and the anonymous usage counter client.
 * Settings that change per installation (DOI, counter URL, public URL) come from window.PRIMAJANA_CONFIG.
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  var cfg = (typeof window !== 'undefined' && window.PRIMAJANA_CONFIG) || {};
  var about = {
    name: 'Primajana Q',
    version: '1.0.1',
    released: '2026-12-02',
    year: 2026,
    author: { family: 'Harjana', given: 'N. P. A.', initials: 'NPA', full: 'N. P. A. Harjana', fullName: 'Ngakan Putu Anom Harjana',
      role: { id: 'Dosen dan peneliti, Universitas Udayana', en: 'Lecturer and researcher, Udayana University' } },
    operator: { name: 'PT Primajana Bagia Mesari', role: { id: 'Penyediaan hosting dan pengelolaan aplikasi', en: 'Hosting and application management' } },
    zenodo: cfg.zenodo || '',
    affiliation: { id: 'Universitas Udayana', en: 'Udayana University' },
    city: 'Denpasar',
    url: cfg.publicUrl || 'https://primajana.com/q/',
    doi: cfg.doi || '',
    statsUrl: cfg.serverUrl || cfg.statsUrl || '',
    license: 'Primajana Q Freeware License 1.0'
  };
  function lang() { return P.i18n && P.i18n.lang === 'en' ? 'en' : 'id'; }
  function link() { return about.doi ? 'https://doi.org/' + about.doi : about.url; }
  var MONTHS = { id: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };
  var SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // citation strings; `today` lets tests fix the access date
  function citations(today) {
    var L = lang(), d = today || new Date(), v = about.version, a = about.author, aff = about.affiliation[L], url = link();
    var accessed = d.getDate() + ' ' + MONTHS[L][d.getMonth()] + ' ' + d.getFullYear();
    var swType = L === 'en' ? 'Computer software' : 'Perangkat lunak komputer', ver = L === 'en' ? 'Version' : 'Versi';
    var key = a.family.toLowerCase() + about.year + 'primajanaq';
    return {
      apa: a.family + ', ' + a.given + ' (' + about.year + '). ' + about.name + ' (' + ver + ' ' + v + ') [' + swType + ']. ' + aff + '. ' + url,
      vancouver: a.family + ' ' + a.initials + '. ' + about.name + ' [Internet]. ' + (L === 'en' ? 'Version ' : 'Versi ') + v + '. ' + about.city + ': ' + aff + '; ' + about.year +
        ' [' + (L === 'en' ? 'cited ' : 'diakses ') + d.getFullYear() + ' ' + SHORT[d.getMonth()] + ' ' + d.getDate() + ']. ' + (L === 'en' ? 'Available from: ' : 'Tersedia dari: ') + url,
      harvard: a.family + ', ' + a.given.replace(/ /g, '') + ' (' + about.year + ') ' + about.name + ' (' + ver + ' ' + v + ') [' + (L === 'en' ? 'Computer program' : 'Program komputer') + ']. ' + aff + '. ' +
        (L === 'en' ? 'Available at: ' : 'Tersedia di: ') + url + ' (' + (L === 'en' ? 'Accessed: ' : 'Diakses: ') + accessed + ').',
      ieee: a.full + ', "' + about.name + '," ' + (L === 'en' ? 'version ' : 'versi ') + v + ', ' + aff + ', ' + about.year + '. [Online]. ' + (L === 'en' ? 'Available: ' : 'Tersedia: ') + url,
      bibtex: '@software{' + key + ',\n  author    = {' + a.family + ', ' + a.given + '},\n  title     = {' + about.name + '},\n  version   = {' + v + '},\n  year      = {' + about.year + '},\n  publisher = {' + about.affiliation.en + '},\n  url       = {' + about.url + '}' +
        (about.doi ? ',\n  doi       = {' + about.doi + '}' : '') + '\n}',
      ris: ['TY  - COMP', 'AU  - ' + a.family + ', ' + a.given, 'TI  - ' + about.name, 'PY  - ' + about.year, 'ET  - ' + v, 'PB  - ' + about.affiliation.en, 'CY  - ' + about.city, 'UR  - ' + about.url]
        .concat(about.doi ? ['DO  - ' + about.doi] : []).concat(['ER  - ']).join('\r\n'),
      methods: L === 'en'
        ? 'Qualitative data were managed, coded and analysed with ' + about.name + ' version ' + v + ' (' + a.family + ', ' + about.year + '), a web application for qualitative and mixed-methods analysis.'
        : 'Data kualitatif dikelola, dikode, dan dianalisis menggunakan ' + about.name + ' versi ' + v + ' (' + a.family + ', ' + about.year + '), aplikasi web untuk analisis kualitatif dan metode campuran.'
    };
  }
  function shareLinks(text) {
    var u = encodeURIComponent(about.url), tx = encodeURIComponent(text), both = encodeURIComponent(text + ' ' + about.url);
    return {
      whatsapp: 'https://wa.me/?text=' + both,
      telegram: 'https://t.me/share/url?url=' + u + '&text=' + tx,
      facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + u,
      x: 'https://twitter.com/intent/tweet?text=' + tx + '&url=' + u,
      linkedin: 'https://www.linkedin.com/sharing/share-offsite/?url=' + u,
      email: 'mailto:?subject=' + encodeURIComponent(about.name) + '&body=' + both
    };
  }

  // ------------------------------------------------------------------
  // Anonymous usage counter (visits, shares, citations). No personal data: a random browser id, language and version only.
  // ------------------------------------------------------------------
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } return null; }
  function visitorId() {
    var id = store('pjq.vid');
    if (!id) { id = ''; for (var i = 0; i < 16; i++) id += 'abcdefghijklmnopqrstuvwxyz0123456789'.charAt(Math.floor(Math.random() * 36)); store('pjq.vid', id); }
    return id;
  }
  function hit(type, channel) {
    if (!about.statsUrl || typeof fetch === 'undefined') return;
    var q = 'a=hit&type=' + encodeURIComponent(type) + '&ch=' + encodeURIComponent(channel || '') + '&lang=' + lang() + '&v=' + encodeURIComponent(about.version) +
      '&vid=' + visitorId() + '&src=' + (typeof google !== 'undefined' && google.script && google.script.run ? 'gas' : 'web');
    try { fetch(about.statsUrl + (about.statsUrl.indexOf('?') < 0 ? '?' : '&') + q, { mode: 'no-cors', keepalive: true }).catch(function () {}); } catch (e) { /* offline */ }
  }
  function visit() {
    var day = new Date().toISOString().slice(0, 10);
    if (store('pjq.visitDay') === day) return;
    store('pjq.visitDay', day); hit('visit', '');
  }
  function jsonp(url) {
    return new Promise(function (resolve, reject) {
      var cb = 'pjqStats' + Date.now(), s = document.createElement('script'), done = false;
      window[cb] = function (d) { done = true; resolve(d); cleanup(); };
      function cleanup() { try { delete window[cb]; } catch (e) { window[cb] = undefined; } s.remove(); }
      s.onerror = function () { if (!done) { cleanup(); reject(new Error('stats')); } };
      s.src = url + (url.indexOf('?') < 0 ? '?' : '&') + 'a=stats&callback=' + cb;
      document.head.appendChild(s);
      setTimeout(function () { if (!done) { cleanup(); reject(new Error('timeout')); } }, 10000);
    });
  }
  function counts() {
    if (!about.statsUrl) return Promise.reject(new Error('no stats url'));
    return fetch(about.statsUrl + (about.statsUrl.indexOf('?') < 0 ? '?' : '&') + 'a=stats').then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
      .catch(function () { return jsonp(about.statsUrl); });
  }

  about.citations = citations;
  about.shareLinks = shareLinks;
  about.hit = hit; about.visit = visit; about.counts = counts;
  P.about = about;
})(PJQ);
if (typeof module !== 'undefined' && module.exports) module.exports = PJQ;
