// Advanced procedures (StatsAdv.html) vs statsmodels / lifelines / scikit-learn / pingouin / factor_analyzer / scipy.
// Reference values: test/make_reference_adv.py
const vlog = require('./vlog');
const test = vlog.wrap(require('node:test'), 'stats-adv');
const assert = require('node:assert');
const { loadHtmlScripts } = require('./load');
const R = require('./reference_adv.json');
const ctx = loadHtmlScripts(['StatsCore.html', 'StatsAdv.html']);
const S = ctx.PJS.stats, A = ctx.PJS.adv;

function close(a, e, tol, msg) { tol = tol || 1e-6; vlog.record(a, e); assert.ok(Math.abs(a - e) <= tol * Math.max(1, Math.abs(e)), `${msg || ''} expected ${e}, got ${a}`); }

test('Poisson regression with offset', () => {
  const P = R.pois, X = P.y.map((_, i) => [1, P.x1[i], P.g[i]]);
  const m = A.glmPoisson(X, P.y, P.expo.map(Math.log), ['c', 'x1', 'g']);
  m.coefs.forEach((c, j) => { close(c.b, P.b[j], 1e-7, 'b'); close(c.se, P.se[j], 1e-6, 'se'); });
  close(m.deviance, P.dev, 1e-7, 'deviance'); close(m.ll, P.ll, 1e-8, 'll'); close(m.pearson, P.pearson, 1e-6, 'pearson');
});

test('negative binomial (NB2)', () => {
  const P = R.pois, X = P.y.map((_, i) => [1, P.x1[i], P.g[i]]);
  const m = A.glmNegBin(X, R.nb.y, null, ['c', 'x1', 'g']);
  close(m.alpha, R.nb.alpha, 1e-4, 'alpha'); close(m.ll, R.nb.ll, 1e-7, 'll');
  m.coefs.forEach((c, j) => { close(c.b, R.nb.b[j], 1e-4, 'b'); close(c.se, R.nb.se[j], 1e-3, 'se'); });
});

test('ordinal logistic regression', () => {
  const O = R.ord, X = O.y.map((_, i) => [O.a[i], O.b[i]]);
  const m = A.ordinalLogit(X, O.y, 4, ['a', 'b']);
  m.coefs.forEach((c, j) => { close(c.b, O.beta[j], 1e-4, 'beta'); close(c.se, O.se[j], 1e-3, 'se'); });
  m.thresholds.forEach((t, j) => close(t.b, O.cuts[j], 1e-4, 'cut'));
  close(m.ll, O.ll, 1e-6, 'll');
});

test('multinomial logistic regression', () => {
  const O = R.ord, X = R.mn.y.map((_, i) => [1, O.a[i], O.b[i]]);
  const m = A.multinomLogit(X, R.mn.y, 3, ['c', 'a', 'b']);
  m.equations.forEach((eq, c) => eq.forEach((r, j) => { close(r.b, R.mn.b[c][j], 1e-6); close(r.se, R.mn.se[c][j], 1e-5); }));
  close(m.ll, R.mn.ll, 1e-8); close(m.nullLL, R.mn.llnull, 1e-8);
});

test('factorial ANCOVA, type III sums of squares', () => {
  const D = R.anova3;
  const lv = a => [...new Set(a)].sort();
  const res = A.factorialAnova(D.y, [{ name: 'fa', values: D.fa, levels: lv(D.fa) }, { name: 'fb', values: D.fb, levels: lv(D.fb) }], [{ name: 'cv', values: D.cv }]);
  // statsmodels order: Intercept, fa, fb, fa:fb, cv, Residual
  close(res.intercept.ss, D.ss[0], 1e-7, 'intercept');
  const byName = {}; res.rows.forEach(r => { byName[r.name] = r; });
  close(byName.fa.ss, D.ss[1], 1e-7, 'fa'); close(byName.fb.ss, D.ss[2], 1e-7, 'fb'); close(byName['fa × fb'].ss, D.ss[3], 1e-7, 'fa×fb'); close(byName.cv.ss, D.ss[4], 1e-7, 'cv');
  close(res.error.ss, D.ss[5], 1e-7, 'error'); close(byName.fa.f, D.F[1], 1e-7, 'F fa');
});

test('repeated-measures ANOVA, sphericity and Friedman', () => {
  const r = A.rmAnova(R.rm.wide);
  close(r.F, R.rm.F, 1e-8, 'F'); close(r.p, R.rm.p, 1e-6, 'p');
  close(r.mauchly.W, R.rm.W, 1e-8, 'W'); close(r.mauchly.chi2, R.rm.chi2, 1e-8, 'chi2'); close(r.mauchly.p, R.rm.sph_p, 1e-3, 'sph p'); // pingouin adds a higher-order term; SPSS uses the plain chi-square approximation
  close(r.gg.eps, R.rm.gg, 1e-8, 'GG'); close(r.hf.eps, R.rm.hf, 1e-6, 'HF');
  const f = A.friedman(R.rm.wide); close(f.chi2, R.rm.fr[0], 1e-9); close(f.p, R.rm.fr[1], 1e-8);
});

test('Cox regression (Efron ties)', () => {
  const C = R.cox, X = C.time.map((_, i) => [C.age[i], C.trt[i]]);
  const m = A.coxPH(C.time, C.ev.map(Boolean), X, ['age', 'trt']);
  m.coefs.forEach((c, j) => { close(c.b, C.b[j], 1e-6, 'b'); close(c.se, C.se[j], 1e-5, 'se'); });
  close(m.ll, C.ll, 1e-7, 'll'); close(m.concordance, C.c, 1e-9, 'C');
});

test('actuarial life table', () => {
  const lt = A.lifeTable(R.cox.time, R.cox.ev.map(Boolean), R.lt.width);
  R.lt.rows.forEach((r, i) => { const x = lt.rows[i]; assert.strictEqual(x.entering, r[0]); assert.strictEqual(x.withdrawn, r[1]); assert.strictEqual(x.events, r[2]); close(x.q, r[3], 1e-12); close(x.cumSurv, r[4], 1e-12); });
});

test('sample size & power', () => {
  const tt = A.power.twoMeans({ diff: 0.5, sd: 1, alpha: 0.05, power: 0.8 });
  assert.strictEqual(tt.n1, Math.ceil(R.pw.tt));
  assert.strictEqual(A.power.twoMeans({ diff: 0.4, sd: 1, alpha: 0.05, power: 0.9, ratio: 2 }).n1, Math.ceil(R.pw.tt_ratio));
  assert.strictEqual(A.power.pairedMeans({ diff: 0.3, sd: 1, alpha: 0.05, power: 0.8 }).n, Math.ceil(R.pw.pt));
  close(A.powerT(40, 40, 0.5, 0.05), R.pw.power_at, 1e-6, 'power');
  assert.strictEqual(A.power.twoProps({ p1: 0.3, p2: 0.15, alpha: 0.05, power: 0.8 }).n1, Math.ceil(R.pw.props));
  assert.strictEqual(A.power.oneProp({ p: 0.3, d: 0.05, alpha: 0.05 }).n0, Math.ceil(R.pw.oneprop));
  assert.strictEqual(A.power.correlation({ r: 0.3, alpha: 0.05, power: 0.8 }).n, Math.ceil(R.pw.corr));
  assert.strictEqual(A.power.survival({ hr: 0.7, alpha: 0.05, power: 0.8, pEvent: 1 }).events, Math.ceil(R.pw.surv_events));
});

test('PCA, KMO, Bartlett, varimax', () => {
  const items = R.pca.items, cols = items[0].map((_, j) => items.map(r => r[j]));
  const r = A.pca(cols, { nFactors: 2, rotate: true });
  r.eigen.forEach((v, i) => close(v, R.pca.eig[i], 1e-9, 'eigen'));
  r.communalities.forEach((v, i) => close(v, R.pca.comm[i], 1e-9, 'communality'));
  close(r.kmo, R.pca.kmo, 1e-9, 'KMO'); r.msa.forEach((v, i) => close(v, R.pca.msa[i], 1e-9, 'MSA'));
  close(r.bartlett.chi2, R.pca.bart[0], 1e-8, 'Bartlett');
  const rot = r.rotated.flat().map(Math.abs).sort((a, b) => a - b);
  rot.forEach((v, i) => close(v, R.pca.rot_abs_sorted[i], 1e-4, 'varimax'));
});

test('k-means', () => {
  const k = A.kmeans(R.km.data, 3, 42, 10);
  assert.deepStrictEqual(Array.from(k.sizes), R.km.sizes); close(k.wss, R.km.wss, 1e-8);
});

test('discriminant analysis', () => {
  const r = A.lda(R.lda.X, R.lda.g, 3, true);
  assert.deepStrictEqual(Array.from(r.predicted), R.lda.pred);
  r.pctVar.forEach((v, i) => close(v, R.lda.ratio[i], 1e-8, 'variance ratio'));
});

test('mediation (Sobel)', () => {
  const M = R.med, r = A.mediation(M.x, M.m, M.y, [], 500, 1);
  close(r.a, M.a, 1e-10); close(r.b, M.b, 1e-10); close(r.cp, M.cp, 1e-10); close(r.c, M.c, 1e-10); close(r.sobelZ, M.sobel, 1e-9);
  assert.ok(r.bootLow < r.indirect && r.indirect < r.bootHigh);
});

test('Mantel-Haenszel, Breslow-Day', () => {
  const r = A.mantelHaenszel(R.mh.tables);
  close(r.orMH, R.mh.or_, 1e-10); close(r.orLow, R.mh.ci[0], 1e-9); close(r.orHigh, R.mh.ci[1], 1e-9); close(r.seLogOR, R.mh.logse, 1e-10);
  close(r.rrMH, R.mh.rr, 1e-10); close(r.chi2, R.mh.chi, 1e-9); close(r.breslowDay, R.mh.bd, 1e-6); close(r.tarone, R.mh.tarone, 1e-6);
});

test('rates and standardisation', () => {
  const ci = A.poissonCI(15); close(ci[0], R.rate.ci[0], 1e-9); close(ci[1], R.rate.ci[1], 1e-9);
  close(A.rateCompare(30, 1200, 20, 1500).pExact, R.rate.irr_p, 1e-9);
  const d = A.directStandard(R.std.cases, R.std.pop, R.std.std);
  close(d.asr, R.std.asr, 1e-10); close(d.low, R.std.lo, 1e-8); close(d.high, R.std.hi, 1e-8);
  const i = A.indirectStandard(R.std.cases, R.std.pop, R.std.stdrate);
  close(i.smr, R.std.smr, 1e-10); close(i.low, R.std.smr_lo, 1e-9); close(i.high, R.std.smr_hi, 1e-9);
});

test('SEIR model', () => {
  const r = A.seir({ model: 'SEIR', N: 100000, I0: 10, R0: 2.5, infDays: 5, latDays: 3, days: 200, dt: 0.05 });
  [20, 60, 90, 120, 199].forEach(d => { close(r.series[d].I, R.seir.I[d], 2e-4, 'I day ' + d); close(r.series[d].R, R.seir.R[d], 2e-4, 'R day ' + d); });
  assert.strictEqual(r.peak.day, R.seir.peakDay);
});

test('life table, DALY, Markov, budget impact', () => {
  const lt = A.abridgedLifeTable(R.life.ages, R.life.pop, R.life.deaths);
  // the reference uses a = n/2 for every closed interval; ours applies Coale-Demeny only for 0-1 and 1-4 groups (absent here)
  lt.rows.forEach((r, i) => close(r.e, R.life.e[i], 1e-9, 'e' + i));
  const d = A.daly([{ label: 'x', deaths: 120, lifeExp: 30, cases: 2000, dw: 0.2, duration: 2 }], 0.03);
  close(d.total.yll, R.daly.yll, 1e-10); close(d.total.yld, R.daly.yld, 1e-10);
  const st = (P, c) => ({ P, cost: c, util: [0.95, 0.6, 0] });
  const mk = A.markov({ states: ['H', 'S', 'D'], start: [1, 0, 0], cycles: 20, cycleLen: 1, dc: 0.03, de: 0.03, halfCycle: true,
    strategies: [Object.assign({ name: 'A' }, st([[0.85, 0.10, 0.05], [0, 0.80, 0.20], [0, 0, 1]], [100, 2000, 0])), Object.assign({ name: 'B' }, st([[0.90, 0.06, 0.04], [0, 0.85, 0.15], [0, 0, 1]], [600, 2000, 0]))] });
  close(mk[0].cost, R.markov.a[0], 1e-10); close(mk[0].effect, R.markov.a[1], 1e-10); close(mk[1].cost, R.markov.b[0], 1e-10); close(mk[1].effect, R.markov.b[1], 1e-10);
  const b = A.budgetImpact({ population: 1e6, eligible: 0.02, growth: 0.01, years: 3, uptake: [0.1, 0.3, 0.5], costCurrent: 500, costNew: 800 });
  b.rows.forEach((r, i) => close(r.impact, R.bia.impact[i], 1e-10));
});

test('CEA frontier with strong and extended dominance', () => {
  const s = A.ceaFrontier([{ name: 'A', cost: 0, effect: 0 }, { name: 'B', cost: 100, effect: 1 }, { name: 'C', cost: 250, effect: 2 }, { name: 'D', cost: 300, effect: 1.5 }, { name: 'E', cost: 320, effect: 3 }]);
  const st = Object.fromEntries(s.map(x => [x.name, x.status]));
  assert.strictEqual(st.D, 'dominated'); assert.strictEqual(st.C, 'extended'); assert.strictEqual(st.A, 'reference'); assert.strictEqual(st.E, 'frontier');
  close(s.find(x => x.name === 'E').icer, 110, 1e-12); close(s.find(x => x.name === 'B').icer, 100, 1e-12);
});
