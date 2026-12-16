/*
 * Primajana Q: accounts, plans and the free-plan limits (website).
 *
 * Identity: Google sign-in only. The Google access token is sent once to the Primajana Q server (Google Apps Script),
 * which checks it with Google and returns a signed 30-day session. Projects, documents and media stay in the user's
 * own browser or Google Drive; the server keeps only the account, its activity history and the subscription.
 * Free plan: sample projects are unlimited; the user's own data is limited to FREE.projects projects, FREE.sources
 * sources and FREE.words words per project, and FREE.media seconds of audio/video. Premium removes the limits.
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  var root = typeof window !== 'undefined' ? window : {};
  var cfg = root.PRIMAJANA_CONFIG || {}, fl = cfg.freeLimits || {};
  var FREE = { projects: +fl.projects || 1, sources: +fl.sources || 3, words: +fl.words || 10000, media: +fl.mediaMinutes ? fl.mediaMinutes * 60 : 600 };
  var KEY = 'pjq.session';
  var DEFAULT_PLANS = [
    { code: 'q1', months: 1, price: 39000, was: 0, link: '', best: false },
    { code: 'q3', months: 3, price: 99000, was: 117000, link: '', best: false },
    { code: 'q6', months: 6, price: 189000, was: 234000, link: '', best: true },
    { code: 'q12', months: 12, price: 319000, was: 468000, link: '', best: false }
  ];
  function serverUrl() { return cfg.serverUrl || ''; }
  function load() { try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && s.token ? s : null; } catch (e) { return null; } }
  function save(s) { try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }
  var session = typeof localStorage !== 'undefined' ? load() : null, plansCache = null, listeners = [];
  function changed() { listeners.forEach(function (fn) { try { fn(session); } catch (e) { /* ignore */ } }); }
  function post(body) {
    var url = serverUrl(); if (!url) return Promise.reject(new Error('NO_SERVER'));
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || j.ok === false) { var err = new Error((j && j.error) || 'SERVER'); if (j && /^(SESSION|AUTH)/.test(j.error)) { session = null; save(null); changed(); } throw err; }
        return j;
      });
  }
  function applyUser(u, token) {
    session = { token: token || (session && session.token), email: u.email, name: u.name || '', picture: u.picture || '', plan: u.plan || 'free', premiumUntil: u.premiumUntil || '', created: u.created || '', checkedAt: Date.now() };
    save(session); changed(); return session;
  }
  var A = {
    FREE: FREE, config: cfg, defaultPlans: DEFAULT_PLANS,
    enabled: function () { return !!serverUrl() && !!(P.backend && P.backend.auth && P.backend.auth.available); },
    loginAvailable: function () { return !!(P.backend && P.backend.auth && P.backend.auth.available); },
    session: function () { return session; }, signedIn: function () { return !!session; }, email: function () { return session ? session.email : ''; },
    isPremium: function () { return !!(session && session.plan === 'premium' && session.premiumUntil && new Date(session.premiumUntil).getTime() > Date.now()); },
    daysLeft: function () { return A.isPremium() ? Math.max(0, Math.ceil((new Date(session.premiumUntil).getTime() - Date.now()) / 864e5)) : 0; },
    onChange: function (fn) { listeners.push(fn); },
    // limit check before adding data to a project. add = { sources, words, media }. Returns null or { key, limit }.
    check: function (project, add, ownProjects) {
      if (!A.enabled() || A.isPremium()) return null;
      add = add || {};
      var st = P.core.stats(project), own = project.sources.filter(function (s) { return !(s.meta && s.meta.sample); });
      var words = own.reduce(function (a, s) { return a + (s.words || 0); }, 0), media = own.reduce(function (a, s) { return a + (s.kind === 'media' ? s.duration || 0 : 0); }, 0);
      if (ownProjects !== undefined && ownProjects > FREE.projects) return { key: 'projects', limit: FREE.projects };
      if (own.length + (add.sources || 0) > FREE.sources) return { key: 'sources', limit: FREE.sources };
      if (words + (add.words || 0) > FREE.words) return { key: 'words', limit: FREE.words };
      if (media + (add.media || 0) > FREE.media) return { key: 'media', limit: FREE.media };
      return st ? null : null;
    },
    login: function (accessToken) { return post({ a: 'login', accessToken: accessToken, lang: P.lang ? P.lang() : 'id', v: P.about ? P.about.version : '' }).then(function (j) { return applyUser(j.user, j.session); }); },
    refresh: function () { if (!session) return Promise.resolve(null); return post({ a: 'me', session: session.token }).then(function (j) { return applyUser(j.user); }); },
    logout: function () { session = null; save(null); changed(); },
    history: function () { if (!session) return Promise.resolve({ items: [], payments: [] }); return post({ a: 'history', session: session.token }); },
    log: function (type, detail) { if (!session || !serverUrl()) return; post({ a: 'log', session: session.token, type: String(type).slice(0, 30), detail: String(detail || '').slice(0, 200) }).catch(function () { /* ignore */ }); },
    plans: function () {
      if (plansCache) return Promise.resolve(plansCache);
      if (!serverUrl()) return Promise.resolve(DEFAULT_PLANS);
      return post({ a: 'plans' }).then(function (j) { plansCache = (j.plans && j.plans.length) ? j.plans : DEFAULT_PLANS; return plansCache; }).catch(function () { return DEFAULT_PLANS; });
    },
    payUrl: function (plan) {
      if (!plan || !plan.link) return '';
      var u = plan.link, e = A.email();
      if (e && !/[?&]email=/.test(u)) u += (u.indexOf('?') < 0 ? '?' : '&') + 'email=' + encodeURIComponent(e);
      return u;
    },
    setSessionForTest: function (x) { session = x; }
  };
  P.account = A;
})(PJQ);
if (typeof module !== 'undefined' && module.exports) module.exports = PJQ;
