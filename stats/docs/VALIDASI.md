# Laporan validasi Primajana Stats 4.3.0

Setiap prosedur statistik dibandingkan secara otomatis dengan perangkat lunak rujukan yang diakui (SciPy, statsmodels, lifelines, scikit-learn, pingouin, factor_analyzer, PySAL) menggunakan data uji yang sama. Tabel menunjukkan jumlah nilai yang dibandingkan dan selisih relatif terbesar, |nilai Primajana − nilai rujukan| / max(1, |nilai rujukan|).

| Prosedur | Rujukan | Nilai dibandingkan | Selisih relatif terbesar |
|---|---|---:|---:|
| Distribusi peluang (normal, t, χ², F, beta, gamma) | SciPy | 6 | 2.9 × 10^−13 |
| Statistik deskriptif dan uji Shapiro-Wilk | SciPy | 10 | 1.4 × 10^−14 |
| Uji t, Levene, Mann-Whitney, Wilcoxon | SciPy | 17 | 6.5 × 10^−15 |
| ANOVA, Welch ANOVA, Kruskal-Wallis | SciPy, statsmodels | 7 | 2.1 × 10^−15 |
| Chi-square, Fisher, tabel 2×2, IK Wilson | SciPy, statsmodels | 13 | 5.2 × 10^−16 |
| Kurva ROC, AUC, SE DeLong | scikit-learn, DeLong (1988) | 2 | 1.1 × 10^−16 |
| Korelasi Pearson dan Spearman | SciPy | 4 | 9.7 × 10^−16 |
| Regresi linear berganda | statsmodels | 12 | 5.7 × 10^−15 |
| Regresi logistik biner | statsmodels | 12 | 9.9 × 10^−10 |
| Kaplan-Meier dan uji log-rank | lifelines | 109 | 3.2 × 10^−15 |
| Regresi Poisson dengan offset | statsmodels | 9 | 9.2 × 10^−12 |
| Regresi binomial negatif (NB2) | statsmodels | 8 | 1.3 × 10^−5 |
| Regresi logistik ordinal | statsmodels OrderedModel | 8 | 1.7 × 10^−8 |
| Regresi logistik multinomial | statsmodels MNLogit | 14 | 1.7 × 10^−10 |
| ANOVA faktorial dan ANCOVA (JK tipe III) | statsmodels anova_lm | 7 | 1.0 × 10^−14 |
| ANOVA berulang, Mauchly, Friedman | pingouin, SciPy | 9 | 1.6 × 10^−4 |
| Regresi Cox (Efron) | lifelines | 6 | 6.1 × 10^−7 |
| Tabel kehidupan aktuarial | perhitungan rujukan / reference calculation | 16 | 0 |
| Besar sampel dan power | statsmodels | 1 | 1.6 × 10^−13 |
| Analisis faktor/PCA, KMO, Bartlett, varimax | factor_analyzer, NumPy | 32 | 4.4 × 10^−6 |
| Klaster K-means | scikit-learn | 1 | 2.3 × 10^−16 |
| Analisis diskriminan | scikit-learn | 2 | 1.1 × 10^−16 |
| Analisis mediasi (Sobel) | statsmodels | 5 | 3.9 × 10^−16 |
| Mantel-Haenszel dan Breslow-Day | statsmodels StratifiedTable | 8 | 8.8 × 10^−16 |
| Angka insidensi, standardisasi, SMR | SciPy, perhitungan rujukan | 9 | 3.7 × 10^−13 |
| Model SEIR | SciPy solve_ivp | 10 | 2.8 × 10^−9 |
| Harapan hidup, DALY, Markov, dampak anggaran | perhitungan rujukan / reference calculation | 16 | 1.9 × 10^−16 |
| Efektivitas biaya (frontier, dominasi) | perhitungan rujukan / reference calculation | 2 | 0 |
| Bobot queen, Moran's I, LISA, Getis-Ord Gi* | PySAL esda, libpysal | 1036 | 1.5 × 10^−14 |
| Klasifikasi peta (kuantil, Jenks) | mapclassify | 12 | 0 |

Total 1403 nilai dibandingkan; selisih relatif terbesar 1.6 × 10^−4. Selisih yang lebih besar dari 10^−6 terjadi pada Mauchly p (pingouin memakai koreksi aproksimasi orde lebih tinggi, Primajana memakai χ² standar seperti SPSS), rotasi varimax (batas konvergensi iteratif), dan binomial negatif (estimasi α secara iteratif).

Cara mengulang: `pip install -r` paket di test/make_reference*.py, jalankan skrip tersebut, lalu `npm run validate`.

## English

Every statistical procedure is compared automatically with established reference software using the same test data. The table lists the number of compared values and the largest relative difference.

| Procedure | Reference | Values compared | Largest relative difference |
|---|---|---:|---:|
| Probability distributions (normal, t, χ², F, beta, gamma) | SciPy | 6 | 2.9 × 10^−13 |
| Descriptives and Shapiro-Wilk test | SciPy | 10 | 1.4 × 10^−14 |
| t-tests, Levene, Mann-Whitney, Wilcoxon | SciPy | 17 | 6.5 × 10^−15 |
| ANOVA, Welch ANOVA, Kruskal-Wallis | SciPy, statsmodels | 7 | 2.1 × 10^−15 |
| Chi-square, Fisher, 2×2 tables, Wilson CI | SciPy, statsmodels | 13 | 5.2 × 10^−16 |
| ROC curve, AUC, DeLong SE | scikit-learn, DeLong (1988) | 2 | 1.1 × 10^−16 |
| Pearson and Spearman correlation | SciPy | 4 | 9.7 × 10^−16 |
| Multiple linear regression | statsmodels | 12 | 5.7 × 10^−15 |
| Binary logistic regression | statsmodels | 12 | 9.9 × 10^−10 |
| Kaplan-Meier and log-rank test | lifelines | 109 | 3.2 × 10^−15 |
| Poisson regression with offset | statsmodels | 9 | 9.2 × 10^−12 |
| Negative binomial regression (NB2) | statsmodels | 8 | 1.3 × 10^−5 |
| Ordinal logistic regression | statsmodels OrderedModel | 8 | 1.7 × 10^−8 |
| Multinomial logistic regression | statsmodels MNLogit | 14 | 1.7 × 10^−10 |
| Factorial ANOVA and ANCOVA (type III SS) | statsmodels anova_lm | 7 | 1.0 × 10^−14 |
| Repeated-measures ANOVA, Mauchly, Friedman | pingouin, SciPy | 9 | 1.6 × 10^−4 |
| Cox regression (Efron) | lifelines | 6 | 6.1 × 10^−7 |
| Actuarial life table | perhitungan rujukan / reference calculation | 16 | 0 |
| Sample size and power | statsmodels | 1 | 1.6 × 10^−13 |
| Factor analysis/PCA, KMO, Bartlett, varimax | factor_analyzer, NumPy | 32 | 4.4 × 10^−6 |
| K-means clustering | scikit-learn | 1 | 2.3 × 10^−16 |
| Discriminant analysis | scikit-learn | 2 | 1.1 × 10^−16 |
| Mediation analysis (Sobel) | statsmodels | 5 | 3.9 × 10^−16 |
| Mantel-Haenszel and Breslow-Day | statsmodels StratifiedTable | 8 | 8.8 × 10^−16 |
| Incidence rates, standardisation, SMR | SciPy, perhitungan rujukan | 9 | 3.7 × 10^−13 |
| SEIR model | SciPy solve_ivp | 10 | 2.8 × 10^−9 |
| Life expectancy, DALY, Markov, budget impact | perhitungan rujukan / reference calculation | 16 | 1.9 × 10^−16 |
| Cost-effectiveness (frontier, dominance) | perhitungan rujukan / reference calculation | 2 | 0 |
| Queen weights, Moran's I, LISA, Getis-Ord Gi* | PySAL esda, libpysal | 1036 | 1.5 × 10^−14 |
| Map classification (quantile, Jenks) | mapclassify | 12 | 0 |

In total 1403 values were compared; the largest relative difference is 1.6 × 10^−4.
