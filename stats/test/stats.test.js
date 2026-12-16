// Unit tests: compare the JavaScript statistics engine with scipy / statsmodels / lifelines.
// Reference values are produced by test/make_reference.py (see README).
const vlog = require('./vlog');
const test = vlog.wrap(require('node:test'), 'stats');
const assert = require('node:assert');
const { loadHtmlScripts } = require('./load');
const R = require('./reference.json');

const ctx = loadHtmlScripts(['StatsCore.html']);
const S = ctx.PJS.stats;

function close(actual, expected, tol, msg) {
  tol = tol || 1e-6;
  vlog.record(actual, expected);
  const ok = Math.abs(actual - expected) <= tol * Math.max(1, Math.abs(expected));
  assert.ok(ok, `${msg || ''} expected ${expected}, got ${actual}`);
}

test('distributions', () => {
  close(S.qt(0.975, 7), R.dist.qt[0], 1e-8, 'qt 7');
  close(S.qt(0.975, 120), R.dist.qt[1], 1e-8, 'qt 120');
  close(S.pchisqUpper(15.3, 4), R.dist.pchi, 1e-9, 'chisq');
  close(S.pfUpper(3.7, 3, 40), R.dist.pf, 1e-9, 'F');
  close(S.pnormUpper(5.5), R.dist.pn, 1e-6, 'normal tail');
  close(S.qnorm(0.001), R.dist.qn, 1e-9, 'qnorm');
});

test('descriptives & Shapiro-Wilk', () => {
  const d = S.describe(R.x);
  close(d.skewness, R.skewness, 1e-9, 'skewness');
  close(d.kurtosis, R.kurtosis, 1e-9, 'kurtosis');
  for (const [data, ref] of [[R.x, R.sw_x], [R.small, R.sw_small], [[1, 2.5, 7], R.sw_3], [R.skew, R.sw_skew]]) {
    const sw = S.shapiroWilk(data);
    close(sw.w, ref[0], 1e-4, 'SW W');
    close(sw.p, ref[1], 1e-3, 'SW p');
  }
});

test('t-tests, Levene, Mann-Whitney, Wilcoxon', () => {
  const t = S.tTestInd(R.x, R.y);
  close(t.student.t, R.t_student[0], 1e-9); close(t.student.p, R.t_student[1], 1e-8);
  close(t.welch.t, R.t_welch[0], 1e-9); close(t.welch.p, R.t_welch[1], 1e-8); close(t.welch.df, R.t_welch[2], 1e-9);
  close(t.levene.f, R.levene[0], 1e-9); close(t.levene.p, R.levene[1], 1e-8);
  const mw = S.mannWhitney(R.x, R.y);
  close(mw.u, R.mwu_asym[0], 1e-9, 'U'); close(mw.p, R.mwu_asym[1], 1e-6, 'U p');
  const mwe = S.mannWhitney(R.mwa, R.mwb);
  close(mwe.u, R.mwu_exact[0], 1e-9); close(mwe.p, R.mwu_exact[1], 1e-9, 'exact U p');
  const p = S.tTestPaired(R.pre, R.post);
  close(p.t, R.t_paired[0], 1e-9); close(p.p, R.t_paired[1], 1e-8);
  const w = S.wilcoxonSigned(R.pre, R.post); // has ties -> normal approximation
  close(Math.min(w.v, w.n * (w.n + 1) / 2 - w.v), R.wilcox_approx[0], 1e-9, 'V');
  close(w.p, R.wilcox_approx[1], 1e-9, 'wilcoxon approx p');
  const we = S.wilcoxonSigned(R.wa, R.wb); // no ties -> exact
  assert.strictEqual(we.method, 'exact');
  close(Math.min(we.v, we.n * (we.n + 1) / 2 - we.v), R.wilcox_exact[0], 1e-9, 'V exact');
  close(we.p, R.wilcox_exact[1], 1e-9, 'wilcoxon exact p');
});

test('ANOVA, Welch ANOVA, Kruskal-Wallis', () => {
  const a = S.oneWayAnova(R.g);
  close(a.f, R.anova[0], 1e-9); close(a.p, R.anova[1], 1e-8);
  const w = S.welchAnova(R.g);
  close(w.f, R.welch_anova[0], 1e-8); close(w.p, R.welch_anova[1], 1e-7); close(w.df2, R.welch_anova[2], 1e-8);
  const k = S.kruskalWallis(R.g);
  close(k.h, R.kw[0], 1e-9); close(k.p, R.kw[1], 1e-8);
});

test('chi-square, Fisher, 2x2 epidemiology, Wilson', () => {
  const c = S.chiSquare([[12, 5, 9], [7, 15, 11]], false);
  close(c.chi2, R.chi[0], 1e-9); close(c.p, R.chi[1], 1e-8);
  const y = S.chiSquare([[20, 80], [10, 90]], true);
  close(y.chi2, R.chi_yates[0], 1e-9); close(y.p, R.chi_yates[1], 1e-8);
  close(S.fisherExact(3, 7, 9, 2).p, R.fisher, 1e-9, 'fisher');
  const e = S.epi2x2(20, 80, 10, 90);
  close(e.or, R.or[0], 1e-9); close(e.orLow, R.or[1], 1e-6); close(e.orHigh, R.or[2], 1e-6);
  close(e.rr, R.rr[0], 1e-9); close(e.rrLow, R.rr[1], 1e-6); close(e.rrHigh, R.rr[2], 1e-6);
  const w = S.wilson(45, 60);
  close(w[0], R.wilson[0], 1e-6); close(w[1], R.wilson[1], 1e-6);
});

test('ROC AUC & DeLong SE', () => {
  const r = S.roc(R.roc_s, R.roc_l.map(Boolean));
  close(r.auc, R.auc, 1e-12, 'AUC'); close(r.se, R.auc_se, 1e-9, 'SE');
  assert.ok(r.best && r.best.youden > 0);
});

test('correlation', () => {
  const x = R.x.slice(0, 35);
  const p = S.pearson(x, R.y); close(p.r, R.pearson[0], 1e-9); close(p.p, R.pearson[1], 1e-8);
  const s = S.spearman(x, R.y); close(s.rho, R.spearman[0], 1e-9); close(s.p, R.spearman[1], 1e-8);
});

test('linear regression', () => {
  const L = R.lr, X = L.y.map((_, i) => [1, L.x1[i], L.x2[i]]);
  const m = S.linearRegression(X, L.y, ['(Intercept)', 'x1', 'x2']);
  m.coefs.forEach((c, j) => { close(c.b, L.b[j], 1e-8); close(c.se, L.se[j], 1e-8); close(c.p, L.p[j], 1e-6); });
  close(m.r2, L.r2, 1e-10); close(m.f, L.f, 1e-8); close(m.p, L.fp, 1e-6);
});

test('logistic regression', () => {
  const L = R.logit, X = L.y.map((_, i) => [1, L.x1[i], L.x2[i]]);
  const m = S.logisticRegression(X, L.y, ['(Intercept)', 'x1', 'x2']);
  assert.ok(m.converged);
  m.coefs.forEach((c, j) => { close(c.b, L.b[j], 1e-6); close(c.se, L.se[j], 1e-5); close(c.p, L.p[j], 1e-5); });
  close(m.logLik, L.ll, 1e-8); close(m.lrChi2, L.lr, 1e-6); close(m.p, L.lrp, 1e-5);
});

test('Kaplan-Meier & log-rank', () => {
  const K = R.km, km = S.kaplanMeier(K.t, K.e.map(Boolean));
  assert.strictEqual(km.rows.length, K.times.length);
  km.rows.forEach((row, i) => {
    close(row.time, K.times[i], 1e-12); close(row.surv, K.surv[i], 1e-9, 'S(t)');
    close(row.ciLow, K.lo[i], 1e-6, 'lo'); close(row.ciHigh, K.hi[i], 1e-6, 'hi');
  });
  close(km.median, K.median, 1e-12, 'median');
  const lr = S.logRank(K.t, K.e.map(Boolean), K.g);
  close(lr.chi2, R.logrank[0], 1e-8); close(lr.p, R.logrank[1], 1e-7);
  const lr3 = S.logRank(K.t, K.e.map(Boolean), R.logrank3.g);
  close(lr3.chi2, R.logrank3.chi, 1e-8); close(lr3.p, R.logrank3.p, 1e-7);
});
