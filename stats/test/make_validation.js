#!/usr/bin/env node
// Builds the validation report from test/validation.json (written by: npm run validate):
//   docs/VALIDASI.md (Indonesian + English) and src/Validation.html (shown in the app).
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const log = JSON.parse(fs.readFileSync(path.join(__dirname, 'validation.json'), 'utf8'));
const version = require(path.join(ROOT, 'package.json')).version;
const MAP = {
  'distributions': ['Distribusi peluang (normal, t, χ², F, beta, gamma)', 'Probability distributions (normal, t, χ², F, beta, gamma)', 'SciPy'],
  'descriptives & Shapiro-Wilk': ['Statistik deskriptif dan uji Shapiro-Wilk', 'Descriptives and Shapiro-Wilk test', 'SciPy'],
  't-tests, Levene, Mann-Whitney, Wilcoxon': ['Uji t, Levene, Mann-Whitney, Wilcoxon', 't-tests, Levene, Mann-Whitney, Wilcoxon', 'SciPy'],
  'ANOVA, Welch ANOVA, Kruskal-Wallis': ['ANOVA, Welch ANOVA, Kruskal-Wallis', 'ANOVA, Welch ANOVA, Kruskal-Wallis', 'SciPy, statsmodels'],
  'chi-square, Fisher, 2x2 epidemiology, Wilson': ['Chi-square, Fisher, tabel 2×2, IK Wilson', 'Chi-square, Fisher, 2×2 tables, Wilson CI', 'SciPy, statsmodels'],
  'ROC AUC & DeLong SE': ['Kurva ROC, AUC, SE DeLong', 'ROC curve, AUC, DeLong SE', 'scikit-learn, DeLong (1988)'],
  'correlation': ['Korelasi Pearson dan Spearman', 'Pearson and Spearman correlation', 'SciPy'],
  'linear regression': ['Regresi linear berganda', 'Multiple linear regression', 'statsmodels'],
  'logistic regression': ['Regresi logistik biner', 'Binary logistic regression', 'statsmodels'],
  'Kaplan-Meier & log-rank': ['Kaplan-Meier dan uji log-rank', 'Kaplan-Meier and log-rank test', 'lifelines'],
  'Poisson regression with offset': ['Regresi Poisson dengan offset', 'Poisson regression with offset', 'statsmodels'],
  'negative binomial (NB2)': ['Regresi binomial negatif (NB2)', 'Negative binomial regression (NB2)', 'statsmodels'],
  'ordinal logistic regression': ['Regresi logistik ordinal', 'Ordinal logistic regression', 'statsmodels OrderedModel'],
  'multinomial logistic regression': ['Regresi logistik multinomial', 'Multinomial logistic regression', 'statsmodels MNLogit'],
  'factorial ANCOVA, type III sums of squares': ['ANOVA faktorial dan ANCOVA (JK tipe III)', 'Factorial ANOVA and ANCOVA (type III SS)', 'statsmodels anova_lm'],
  'repeated-measures ANOVA, sphericity and Friedman': ['ANOVA berulang, Mauchly, Friedman', 'Repeated-measures ANOVA, Mauchly, Friedman', 'pingouin, SciPy'],
  'Cox regression (Efron ties)': ['Regresi Cox (Efron)', 'Cox regression (Efron)', 'lifelines'],
  'actuarial life table': ['Tabel kehidupan aktuarial', 'Actuarial life table', 'perhitungan rujukan / reference calculation'],
  'sample size & power': ['Besar sampel dan power', 'Sample size and power', 'statsmodels'],
  'PCA, KMO, Bartlett, varimax': ['Analisis faktor/PCA, KMO, Bartlett, varimax', 'Factor analysis/PCA, KMO, Bartlett, varimax', 'factor_analyzer, NumPy'],
  'k-means': ['Klaster K-means', 'K-means clustering', 'scikit-learn'],
  'discriminant analysis': ['Analisis diskriminan', 'Discriminant analysis', 'scikit-learn'],
  'mediation (Sobel)': ['Analisis mediasi (Sobel)', 'Mediation analysis (Sobel)', 'statsmodels'],
  'Mantel-Haenszel, Breslow-Day': ['Mantel-Haenszel dan Breslow-Day', 'Mantel-Haenszel and Breslow-Day', 'statsmodels StratifiedTable'],
  'rates and standardisation': ['Angka insidensi, standardisasi, SMR', 'Incidence rates, standardisation, SMR', 'SciPy, perhitungan rujukan'],
  'SEIR model': ['Model SEIR', 'SEIR model', 'SciPy solve_ivp'],
  'life table, DALY, Markov, budget impact': ['Harapan hidup, DALY, Markov, dampak anggaran', 'Life expectancy, DALY, Markov, budget impact', 'perhitungan rujukan / reference calculation'],
  'CEA frontier with strong and extended dominance': ['Efektivitas biaya (frontier, dominasi)', 'Cost-effectiveness (frontier, dominance)', 'perhitungan rujukan / reference calculation'],
  'queen contiguity, Moran, LISA and Getis-Ord Gi* match PySAL': ["Bobot queen, Moran's I, LISA, Getis-Ord Gi*", "Queen weights, Moran's I, LISA, Getis-Ord Gi*", 'PySAL esda, libpysal'],
  'classification breaks match mapclassify': ['Klasifikasi peta (kuantil, Jenks)', 'Map classification (quantile, Jenks)', 'mapclassify']
};
const ORDER = { stats: 0, 'stats-adv': 1, geo: 2 };
const rows = Object.values(log).sort((a, b) => ORDER[a.file] - ORDER[b.file]).map(r => { const m = MAP[r.test]; if (!m) throw new Error('No label for test: ' + r.test); return { id: m[0], en: m[1], ref: m[2], n: r.n, max: r.max }; });
const total = rows.reduce((a, r) => a + r.n, 0), worst = Math.max(...rows.map(r => r.max));
const sci = x => x === 0 ? '0' : x.toExponential(1).replace('e', ' × 10^').replace('^-', '^−');
let md = '# Laporan validasi Primajana Stats ' + version + '\n\n';
md += 'Setiap prosedur statistik dibandingkan secara otomatis dengan perangkat lunak rujukan yang diakui (SciPy, statsmodels, lifelines, scikit-learn, pingouin, factor_analyzer, PySAL) menggunakan data uji yang sama. ';
md += 'Tabel menunjukkan jumlah nilai yang dibandingkan dan selisih relatif terbesar, |nilai Primajana − nilai rujukan| / max(1, |nilai rujukan|).\n\n';
md += '| Prosedur | Rujukan | Nilai dibandingkan | Selisih relatif terbesar |\n|---|---|---:|---:|\n';
rows.forEach(r => { md += '| ' + r.id + ' | ' + r.ref + ' | ' + r.n + ' | ' + sci(r.max) + ' |\n'; });
md += '\nTotal ' + total + ' nilai dibandingkan; selisih relatif terbesar ' + sci(worst) + '. Selisih yang lebih besar dari 10^−6 terjadi pada Mauchly p (pingouin memakai koreksi aproksimasi orde lebih tinggi, Primajana memakai χ² standar seperti SPSS), rotasi varimax (batas konvergensi iteratif), dan binomial negatif (estimasi α secara iteratif).\n\n';
md += 'Cara mengulang: `pip install -r` paket di test/make_reference*.py, jalankan skrip tersebut, lalu `npm run validate`.\n\n## English\n\n';
md += 'Every statistical procedure is compared automatically with established reference software using the same test data. The table lists the number of compared values and the largest relative difference.\n\n';
md += '| Procedure | Reference | Values compared | Largest relative difference |\n|---|---|---:|---:|\n';
rows.forEach(r => { md += '| ' + r.en + ' | ' + r.ref + ' | ' + r.n + ' | ' + sci(r.max) + ' |\n'; });
md += '\nIn total ' + total + ' values were compared; the largest relative difference is ' + sci(worst) + '.\n';
fs.writeFileSync(path.join(ROOT, 'docs', 'VALIDASI.md'), md);
const js = '<script>\n/* Generated by test/make_validation.js from the reference tests. Do not edit. */\nvar PJS = (typeof PJS !== \'undefined\') ? PJS : {};\nPJS.validation = ' +
  JSON.stringify({ version, total, worst, rows }) + ';\nif (typeof module !== \'undefined\' && module.exports) module.exports = PJS;\n</script>\n';
fs.writeFileSync(path.join(ROOT, 'src', 'Validation.html'), js);
console.log('Wrote docs/VALIDASI.md and src/Validation.html (' + rows.length + ' procedures, ' + total + ' values)');
