# Generates test/reference.json from scipy / statsmodels / lifelines / scikit-learn.
# pip install numpy scipy statsmodels lifelines scikit-learn
import json, numpy as np
from scipy import stats
import statsmodels.api as sm
from lifelines import KaplanMeierFitter
from lifelines.statistics import multivariate_logrank_test
rng = np.random.default_rng(42)
R = {}
x = np.round(rng.normal(120, 15, 40), 1); y = np.round(rng.normal(128, 18, 35), 1)
R['x'] = x.tolist(); R['y'] = y.tolist()
small = [4.2, 5.1, 3.9, 6.0, 5.5, 4.8, 5.0]
R['small'] = small
R['sw_x'] = list(stats.shapiro(x)); R['sw_small'] = list(stats.shapiro(small)); R['sw_3'] = list(stats.shapiro([1, 2.5, 7]))
skew = np.exp(rng.normal(0, 0.8, 300)).round(3); R['skew'] = skew.tolist(); R['sw_skew'] = list(stats.shapiro(skew))
R['skewness'] = stats.skew(x, bias=False); R['kurtosis'] = stats.kurtosis(x, bias=False)
s = stats.ttest_ind(x, y); w = stats.ttest_ind(x, y, equal_var=False)
R['t_student'] = [s.statistic, s.pvalue]; R['t_welch'] = [w.statistic, w.pvalue, w.df]
R['levene'] = list(stats.levene(x, y, center='mean'))
R['mwu_asym'] = [stats.mannwhitneyu(x, y, method='asymptotic', use_continuity=True).statistic, stats.mannwhitneyu(x, y, method='asymptotic').pvalue]
a = [1.1, 2.3, 3.5, 4.0, 5.9, 6.2]; b = [2.0, 3.1, 7.7, 8.4, 9.0]
R['mwu_exact'] = [stats.mannwhitneyu(a, b, method='exact').statistic, stats.mannwhitneyu(a, b, method='exact').pvalue]
R['mwa'] = a; R['mwb'] = b
pre = np.round(rng.normal(140, 12, 25), 1); post = np.round(pre - rng.normal(6, 8, 25), 1)
R['pre'] = pre.tolist(); R['post'] = post.tolist()
pt = stats.ttest_rel(pre, post); R['t_paired'] = [pt.statistic, pt.pvalue]
wx = stats.wilcoxon(pre, post, method='approx', correction=True); R['wilcox_approx'] = [wx.statistic, wx.pvalue]
wa_ = [8.1, 7.4, 9.0, 6.6, 7.9, 8.8, 7.0, 9.6]; wb_ = [7.0, 7.9, 7.3, 6.2, 6.0, 8.1, 6.4, 7.2]
R['wa'] = wa_; R['wb'] = wb_; wx2 = stats.wilcoxon(wa_, wb_, method='exact'); R['wilcox_exact'] = [wx2.statistic, wx2.pvalue]
g1 = np.round(rng.normal(10, 2, 12), 2); g2 = np.round(rng.normal(12, 2.5, 15), 2); g3 = np.round(rng.normal(11, 3, 10), 2)
R['g'] = [g1.tolist(), g2.tolist(), g3.tolist()]
R['anova'] = list(stats.f_oneway(g1, g2, g3)); R['kw'] = list(stats.kruskal(g1, g2, g3))
from statsmodels.stats.oneway import anova_oneway
wa = anova_oneway([g1, g2, g3], use_var='unequal'); R['welch_anova'] = [wa.statistic, wa.pvalue, wa.df[1]]
tab = np.array([[12, 5, 9], [7, 15, 11]]); c = stats.chi2_contingency(tab, correction=False)
R['chi'] = [c.statistic, c.pvalue]
t2 = np.array([[20, 80], [10, 90]])
R['chi_yates'] = [stats.chi2_contingency(t2, correction=True).statistic, stats.chi2_contingency(t2, correction=True).pvalue]
R['fisher'] = stats.fisher_exact([[3, 7], [9, 2]]).pvalue
from statsmodels.stats.contingency_tables import Table2x2
T = Table2x2(t2); R['or'] = [T.oddsratio, *T.oddsratio_confint()]; R['rr'] = [T.riskratio, *T.riskratio_confint()]
from statsmodels.stats.proportion import proportion_confint
R['wilson'] = list(proportion_confint(45, 60, method='wilson'))
# ROC
from sklearn.metrics import roc_auc_score
sc = np.round(rng.normal(0, 1, 80), 2); lab = (rng.random(80) < 1 / (1 + np.exp(-1.5 * sc))).astype(int)
R['roc_s'] = sc.tolist(); R['roc_l'] = lab.tolist(); R['auc'] = roc_auc_score(lab, sc)
# DeLong reference (manual implementation)
pos = sc[lab == 1]; neg = sc[lab == 0]
def psi(a_, b_): return (a_ > b_) + 0.5 * (a_ == b_)
v10 = np.array([psi(p, neg).mean() for p in pos]); v01 = np.array([psi(pos, q).mean() for q in neg])
R['auc_se'] = float(np.sqrt(v10.var(ddof=1) / len(pos) + v01.var(ddof=1) / len(neg)))
# correlation
R['pearson'] = list(stats.pearsonr(x[:35], y)); R['spearman'] = list(stats.spearmanr(x[:35], y))
# linear regression
n = 60; x1 = rng.normal(50, 10, n).round(1); x2 = rng.integers(0, 2, n); yy = (3 + 0.4 * x1 + 5 * x2 + rng.normal(0, 4, n)).round(2)
X = sm.add_constant(np.column_stack([x1, x2])); m = sm.OLS(yy, X).fit()
R['lr'] = dict(x1=x1.tolist(), x2=x2.tolist(), y=yy.tolist(), b=m.params.tolist(), se=m.bse.tolist(), p=m.pvalues.tolist(), r2=m.rsquared, f=m.fvalue, fp=m.f_pvalue)
# logistic
n = 200; a1 = rng.normal(45, 12, n).round(0); a2 = rng.integers(0, 2, n)
eta = -6 + 0.1 * a1 + 0.8 * a2; yl = (rng.random(n) < 1 / (1 + np.exp(-eta))).astype(int)
Xl = sm.add_constant(np.column_stack([a1, a2])); ml = sm.Logit(yl, Xl).fit(disp=0)
R['logit'] = dict(x1=a1.tolist(), x2=a2.tolist(), y=yl.tolist(), b=ml.params.tolist(), se=ml.bse.tolist(), p=ml.pvalues.tolist(), ll=ml.llf, llnull=ml.llnull, lr=ml.llr, lrp=ml.llr_pvalue)
# survival
n = 50; tt = rng.exponential(20, n).round(0) + 1; ev = (rng.random(n) < 0.7).astype(int); gr = np.array(['A', 'B'] * 25)
tt[gr == 'B'] = (tt[gr == 'B'] * 1.8).round(0)
kmf = KaplanMeierFitter().fit(tt, ev)
sf = kmf.survival_function_.iloc[:, 0]; ci = kmf.confidence_interval_
evt = sorted(set(tt[ev == 1]))
R['km'] = dict(t=tt.tolist(), e=ev.tolist(), g=gr.tolist(), times=evt, surv=[float(sf.loc[v]) for v in evt],
    lo=[float(ci.iloc[:, 0].loc[v]) for v in evt], hi=[float(ci.iloc[:, 1].loc[v]) for v in evt], median=float(kmf.median_survival_time_))
lrk = multivariate_logrank_test(tt, gr, ev); R['logrank'] = [lrk.test_statistic, lrk.p_value]
gr3 = np.array(['A', 'B', 'C', 'C', 'B'] * 10); lr3 = multivariate_logrank_test(tt, gr3, ev); R['logrank3'] = dict(g=gr3.tolist(), chi=lr3.test_statistic, p=lr3.p_value)
# distributions
R['dist'] = dict(qt=[stats.t.ppf(0.975, 7), stats.t.ppf(0.975, 120)], pchi=stats.chi2.sf(15.3, 4), pf=stats.f.sf(3.7, 3, 40), pn=stats.norm.sf(5.5), qn=stats.norm.ppf(0.001))
import os
json.dump(R, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'reference.json'), 'w'), default=float)
print('ok')
