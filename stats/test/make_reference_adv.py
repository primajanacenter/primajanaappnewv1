# Generates test/reference_adv.json — reference values for the advanced procedures (StatsAdv.html).
# pip install numpy scipy pandas statsmodels lifelines scikit-learn pingouin factor_analyzer
import json, os
import numpy as np, pandas as pd
from scipy import stats
from scipy.integrate import solve_ivp
import statsmodels.api as sm
import statsmodels.formula.api as smf
from statsmodels.miscmodels.ordinal_model import OrderedModel
from statsmodels.stats.contingency_tables import StratifiedTable
from statsmodels.stats.power import TTestIndPower, TTestPower
from lifelines import CoxPHFitter
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis
from sklearn.cluster import KMeans
import pingouin as pg
from factor_analyzer.factor_analyzer import calculate_kmo, calculate_bartlett_sphericity
from factor_analyzer.rotator import Rotator

rng = np.random.default_rng(7)
R = {}

# ---- Poisson & negative binomial ----
n = 300
x1 = rng.normal(0, 1, n).round(3); g = rng.integers(0, 2, n); expo = rng.uniform(0.5, 2, n).round(3)
mu = np.exp(0.3 + 0.5 * x1 + 0.4 * g) * expo
yp = rng.poisson(mu)
ynb = rng.negative_binomial(2, 2 / (2 + mu))
X = sm.add_constant(np.column_stack([x1, g]))
mp = sm.GLM(yp, X, family=sm.families.Poisson(), offset=np.log(expo)).fit()
R['pois'] = dict(x1=x1.tolist(), g=g.tolist(), expo=expo.tolist(), y=yp.tolist(), b=mp.params.tolist(), se=mp.bse.tolist(), dev=mp.deviance, ll=mp.llf, pearson=mp.pearson_chi2)
mnb = sm.NegativeBinomial(ynb, X, loglike_method='nb2').fit(disp=0, maxiter=500)
R['nb'] = dict(y=ynb.tolist(), b=mnb.params[:3].tolist(), se=mnb.bse[:3].tolist(), alpha=float(mnb.params[3]), ll=mnb.llf)

# ---- ordinal & multinomial ----
n = 400
a = rng.normal(0, 1, n).round(3); b = rng.integers(0, 2, n)
lat = 0.8 * a + 0.6 * b + rng.logistic(0, 1, n)
yo = np.digitize(lat, [-1, 0.5, 1.8])
om = OrderedModel(yo, np.column_stack([a, b]), distr='logit').fit(method='bfgs', disp=0, maxiter=5000, gtol=1e-10)
th = om.params[2:]; cuts = [th[0]]
for v in th[1:]: cuts.append(cuts[-1] + np.exp(v))
R['ord'] = dict(a=a.tolist(), b=b.tolist(), y=yo.tolist(), beta=om.params[:2].tolist(), se=om.bse[:2].tolist(), cuts=cuts, ll=om.llf)
logits = np.column_stack([np.zeros(n), 0.5 + 1.0 * a, -0.3 + 0.8 * b - 0.5 * a])
pr = np.exp(logits); pr /= pr.sum(1, keepdims=True)
ym = np.array([rng.choice(3, p=p) for p in pr])
mm = sm.MNLogit(ym, sm.add_constant(np.column_stack([a, b]))).fit(disp=0, method='newton', maxiter=100)
R['mn'] = dict(y=ym.tolist(), b=mm.params.T.tolist(), se=mm.bse.T.tolist(), ll=mm.llf, llnull=mm.llnull)

# ---- factorial ANOVA / ANCOVA (Type III) ----
n = 150
fa = rng.choice(['A1', 'A2', 'A3'], n); fb = rng.choice(['B1', 'B2'], n); cv = rng.normal(50, 10, n).round(2)
yv = (10 + (fa == 'A2') * 2 + (fa == 'A3') * 4 + (fb == 'B2') * 1.5 + ((fa == 'A3') & (fb == 'B2')) * 2 + 0.1 * cv + rng.normal(0, 2, n)).round(3)
df = pd.DataFrame(dict(y=yv, fa=fa, fb=fb, cv=cv))
md = smf.ols('y ~ C(fa, Sum) * C(fb, Sum) + cv', data=df).fit()
tab = sm.stats.anova_lm(md, typ=3)
R['anova3'] = dict(fa=fa.tolist(), fb=fb.tolist(), cv=cv.tolist(), y=yv.tolist(), ss=tab['sum_sq'].tolist(), df=tab['df'].tolist(), F=tab['F'].fillna(0).tolist(), names=list(tab.index))

# ---- repeated measures ANOVA & Friedman ----
n = 30
base = rng.normal(100, 15, n)
wide = np.column_stack([base + rng.normal(0, 5, n), base + 3 + rng.normal(0, 7, n), base + 5 + rng.normal(0, 9, n), base + 4 + rng.normal(0, 6, n)]).round(2)
long = pd.DataFrame([(i, t, wide[i, t]) for i in range(n) for t in range(4)], columns=['id', 'time', 'v'])
aov = pg.rm_anova(dv='v', within='time', subject='id', data=long, correction=True, detailed=True)
sph = pg.sphericity(long, dv='v', within='time', subject='id')
eps_gg = pg.epsilon(long, dv='v', within='time', subject='id', correction='gg')
eps_hf = pg.epsilon(long, dv='v', within='time', subject='id', correction='hf')
fr = stats.friedmanchisquare(*[wide[:, j] for j in range(4)])
R['rm'] = dict(wide=wide.tolist(), F=float(aov['F'][0]), p=float(aov['p_unc'][0]) if 'p_unc' in aov else float(aov['p-unc'][0]), W=float(sph.W), chi2=float(sph.chi2), sph_p=float(sph.pval),
              gg=float(eps_gg), hf=float(eps_hf), fr=[fr.statistic, fr.pvalue])

# ---- Cox (Efron) ----
n = 200
age = rng.normal(55, 10, n).round(0); trt = rng.integers(0, 2, n)
haz = 0.02 * np.exp(0.04 * (age - 55) - 0.6 * trt)
t = np.ceil(rng.exponential(1 / haz)); c = rng.uniform(5, 80, n).round(0)
time = np.minimum(t, c); ev = (t <= c).astype(int)
cph = CoxPHFitter().fit(pd.DataFrame(dict(T=time, E=ev, age=age, trt=trt)), 'T', 'E')
R['cox'] = dict(time=time.tolist(), ev=ev.tolist(), age=age.tolist(), trt=trt.tolist(), b=cph.params_.tolist(), se=cph.standard_errors_.tolist(), ll=cph.log_likelihood_, c=cph.concordance_index_)

# ---- actuarial life table (manual formulas) ----
w = 10; rows = []; atrisk = n; S = 1.0; k = int(np.ceil(time.max() / w))
for i in range(k):
    lo, hi = i * w, (i + 1) * w
    inint = (time >= lo) & ((time < hi) | ((i == k - 1) & (time <= hi)))
    d = int((inint & (ev == 1)).sum()); wd = int((inint & (ev == 0)).sum()); ex = atrisk - wd / 2
    q = d / ex if ex > 0 else 0; S *= (1 - q); rows.append([atrisk, wd, d, q, S]); atrisk -= d + wd
    if atrisk <= 0: break
R['lt'] = dict(width=w, rows=rows)

# ---- power ----
R['pw'] = dict(
    tt=TTestIndPower().solve_power(effect_size=0.5, alpha=0.05, power=0.8, ratio=1),
    tt_ratio=TTestIndPower().solve_power(effect_size=0.4, alpha=0.05, power=0.9, ratio=2),
    pt=TTestPower().solve_power(effect_size=0.3, alpha=0.05, power=0.8),
    power_at=TTestIndPower().power(effect_size=0.5, nobs1=40, alpha=0.05, ratio=1))
p1, p2, za, zb = 0.3, 0.15, stats.norm.ppf(0.975), stats.norm.ppf(0.8); pb = (p1 + p2) / 2
R['pw']['props'] = (za * np.sqrt(2 * pb * (1 - pb)) + zb * np.sqrt(p1 * (1 - p1) + p2 * (1 - p2))) ** 2 / (p1 - p2) ** 2
R['pw']['oneprop'] = stats.norm.ppf(0.975) ** 2 * 0.3 * 0.7 / 0.05 ** 2
C = 0.5 * np.log((1 + 0.3) / (1 - 0.3)); R['pw']['corr'] = ((za + zb) / C) ** 2 + 3
R['pw']['surv_events'] = (za + zb) ** 2 / (0.25 * np.log(0.7) ** 2)

# ---- PCA / KMO / Bartlett / varimax ----
n = 250; f1 = rng.normal(0, 1, n); f2 = rng.normal(0, 1, n)
items = np.column_stack([f1 + rng.normal(0, .6, n), f1 + rng.normal(0, .7, n), f1 + rng.normal(0, .8, n), f2 + rng.normal(0, .6, n), f2 + rng.normal(0, .7, n), 0.5 * f1 + 0.5 * f2 + rng.normal(0, .9, n)]).round(3)
Rm = np.corrcoef(items.T); ev_, evec = np.linalg.eigh(Rm); o = np.argsort(ev_)[::-1]; ev_ = ev_[o]; evec = evec[:, o]
L = evec[:, :2] * np.sqrt(ev_[:2])
rot = Rotator(method='varimax', normalize=True, tol=1e-12, max_iter=10000).fit_transform(L)  # fully converged
kmo_all, kmo_model = calculate_kmo(pd.DataFrame(items)); chi, pv = calculate_bartlett_sphericity(pd.DataFrame(items))
R['pca'] = dict(items=items.tolist(), eig=ev_.tolist(), comm=(L ** 2).sum(1).tolist(), rot_abs_sorted=sorted(np.abs(rot).ravel().tolist()), kmo=kmo_model, msa=kmo_all.tolist(), bart=[chi, pv])

# ---- k-means (well separated) ----
cl = np.vstack([rng.normal([0, 0], 0.5, (60, 2)), rng.normal([5, 5], 0.5, (40, 2)), rng.normal([0, 6], 0.5, (25, 2))]).round(3)
km = KMeans(3, n_init=10, random_state=0).fit(cl)
R['km'] = dict(data=cl.tolist(), sizes=sorted(np.bincount(km.labels_).tolist(), reverse=True), wss=km.inertia_)

# ---- LDA ----
G = 3; nn = 50
Xl = np.vstack([rng.normal([0, 0, 0], 1, (nn, 3)), rng.normal([1.5, 0.5, 0], 1, (nn, 3)), rng.normal([0, 2, 1], 1, (nn, 3))]).round(3); gl = np.repeat([0, 1, 2], nn)
ld = LinearDiscriminantAnalysis(priors=[1 / 3] * 3, solver='svd').fit(Xl, gl)
R['lda'] = dict(X=Xl.tolist(), g=gl.tolist(), pred=ld.predict(Xl).tolist(), ratio=ld.explained_variance_ratio_.tolist())

# ---- mediation (Sobel) ----
n = 200; xm = rng.normal(0, 1, n).round(3); mmv = (0.5 * xm + rng.normal(0, 1, n)).round(3); ymv = (0.4 * mmv + 0.2 * xm + rng.normal(0, 1, n)).round(3)
fa_ = sm.OLS(mmv, sm.add_constant(xm)).fit(); fb_ = sm.OLS(ymv, sm.add_constant(np.column_stack([xm, mmv]))).fit(); fc_ = sm.OLS(ymv, sm.add_constant(xm)).fit()
aa, sa, bb, sb = fa_.params[1], fa_.bse[1], fb_.params[2], fb_.bse[2]
R['med'] = dict(x=xm.tolist(), m=mmv.tolist(), y=ymv.tolist(), a=aa, b=bb, cp=fb_.params[1], c=fc_.params[1], sobel=aa * bb / np.sqrt(bb ** 2 * sa ** 2 + aa ** 2 * sb ** 2))

# ---- Mantel-Haenszel ----
tabs = [np.array([[12, 30], [8, 50]]), np.array([[20, 25], [15, 40]]), np.array([[5, 10], [6, 30]])]
st = StratifiedTable(tabs)
R['mh'] = dict(tables=[t.ravel().tolist() for t in tabs], or_=st.oddsratio_pooled, ci=list(st.oddsratio_pooled_confint()), rr=st.riskratio_pooled, logse=st.logodds_pooled_se,
               chi=st.test_null_odds(correction=False).statistic, bd=st.test_equal_odds(adjust=False).statistic, tarone=st.test_equal_odds(adjust=True).statistic)

# ---- rates, exact Poisson CI ----
R['rate'] = dict(ci=[stats.chi2.ppf(0.025, 2 * 15) / 2, stats.chi2.ppf(0.975, 2 * 16) / 2], irr_p=stats.binomtest(30, 50, 1200 / (1200 + 1500)).pvalue)

# ---- direct standardisation (Fay-Feuer) & SMR ----
cases = np.array([5, 12, 30, 45]); pop = np.array([20000, 18000, 15000, 9000]); std = np.array([30000, 28000, 25000, 17000])
w_ = std / std.sum(); y_ = (w_ * cases / pop).sum(); v_ = (w_ ** 2 * cases / pop ** 2).sum(); wm = (w_ / pop).max()
lo = v_ / (2 * y_) * stats.chi2.ppf(0.025, 2 * y_ ** 2 / v_); hi = (v_ + wm ** 2) / (2 * (y_ + wm)) * stats.chi2.ppf(0.975, 2 * (y_ + wm) ** 2 / (v_ + wm ** 2))
stdrate = np.array([0.0003, 0.0007, 0.0018, 0.0045]); E = (stdrate * pop).sum(); O = cases.sum()
R['std'] = dict(cases=cases.tolist(), pop=pop.tolist(), std=std.tolist(), asr=y_ * 1e5, lo=lo * 1e5, hi=hi * 1e5, stdrate=stdrate.tolist(), smr=O / E, smr_lo=stats.chi2.ppf(0.025, 2 * O) / 2 / E, smr_hi=stats.chi2.ppf(0.975, 2 * O + 2) / 2 / E)

# ---- SEIR (scipy) ----
N, I0, R0, Dinf, Dlat = 100000, 10, 2.5, 5.0, 3.0
gam, sig, beta = 1 / Dinf, 1 / Dlat, R0 / Dinf
def f(t, s): S_, E_, I_, R_ = s; inf = beta * S_ * I_ / N; return [-inf, inf - sig * E_, sig * E_ - gam * I_, gam * I_]
sol = solve_ivp(f, [0, 200], [N - I0, 0, I0, 0], t_eval=np.arange(0, 201), rtol=1e-10, atol=1e-8)
R['seir'] = dict(I=sol.y[2].tolist(), R=sol.y[3].tolist(), peakDay=int(np.argmax(sol.y[2])))

# ---- life table (Chiang, a = n/2 except last) ----
ages = [0, 5, 15, 30, 45, 60, 75]; P_ = [9000, 17000, 25000, 22000, 16000, 9000, 4000]; D_ = [30, 8, 20, 35, 80, 200, 400]
l = 100000.0; Ls = []; ls = []
for i, a0 in enumerate(ages):
    M = D_[i] / P_[i]
    if i == len(ages) - 1: q = 1; L = l / M
    else:
        nn_ = ages[i + 1] - a0; aa_ = nn_ / 2; q = nn_ * M / (1 + (nn_ - aa_) * M); L = nn_ * (l - l * q) + aa_ * l * q
    ls.append(l); Ls.append(L); l -= l * q
T = np.cumsum(Ls[::-1])[::-1]; R['life'] = dict(ages=ages, pop=P_, deaths=D_, e=(T / np.array(ls)).tolist())

# ---- DALY ----
r = 0.03; yll = 120 * (1 - np.exp(-r * 30)) / r; yld = 2000 * 0.2 * (1 - np.exp(-r * 2)) / r
R['daly'] = dict(yll=yll, yld=yld)

# ---- Markov (2 strategies, 3 states, half-cycle, 3% discount) ----
def markov(P, cost, util, cycles=20, dr=0.03):
    d = np.array([1., 0, 0]); C = E = 0
    for t in range(1, cycles + 1):
        nd = d @ P; occ = (d + nd) / 2; f = (1 + dr) ** -(t - 0.5); C += occ @ cost * f; E += occ @ util * f; d = nd
    return C, E
Pa = np.array([[0.85, 0.10, 0.05], [0, 0.80, 0.20], [0, 0, 1]]); Pb = np.array([[0.90, 0.06, 0.04], [0, 0.85, 0.15], [0, 0, 1]])
ca, ea = markov(Pa, np.array([100, 2000, 0]), np.array([0.95, 0.6, 0])); cb, eb = markov(Pb, np.array([600, 2000, 0]), np.array([0.95, 0.6, 0]))
R['markov'] = dict(a=[ca, ea], b=[cb, eb])

# ---- budget impact ----
rowsb = [];
for yv_ in range(1, 4):
    pop_ = 1e6 * 1.01 ** (yv_ - 1); pts = pop_ * 0.02; up = [0.1, 0.3, 0.5][yv_ - 1]
    rowsb.append(pts * (1 - up) * 500 + pts * up * 800 - pts * 500)
R['bia'] = dict(impact=rowsb)

json.dump(R, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'reference_adv.json'), 'w'), default=float)
print('ok')
