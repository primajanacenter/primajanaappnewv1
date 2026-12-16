#!/usr/bin/env python3
"""Reference values for Primajana Q tests (run: npm run reference).
Cohen's kappa: scikit-learn on per-character vectors. Krippendorff's alpha: the `krippendorff` package on
per-character units. Hierarchical clustering: SciPy linkage. Pearson / Jaccard: NumPy / SciPy."""
import json, random
import numpy as np
from sklearn.metrics import cohen_kappa_score
import krippendorff
from scipy.cluster.hierarchy import linkage
from scipy.spatial.distance import squareform

rng = random.Random(20261202)
def ranges(n, k):
    out = []
    for _ in range(k):
        a = rng.randrange(0, n - 5); b = min(n, a + rng.randrange(3, max(4, n // 4)))
        out.append([a, b])
    return out
def vec(n, rs):
    v = np.zeros(n, dtype=int)
    for a, b in rs: v[a:b] = 1
    return v

kappa_cases, alpha_cases = [], []
for i in range(12):
    lens = [rng.randrange(60, 400) for _ in range(rng.randrange(1, 4))]
    A = [ranges(n, rng.randrange(1, 5)) for n in lens]
    B = [ranges(n, rng.randrange(1, 5)) if rng.random() < .5 else [[max(0, a + rng.randrange(-6, 6)), min(n, b + rng.randrange(-6, 6))] for a, b in A[j]] for j, n in enumerate(lens)]
    va = np.concatenate([vec(n, A[j]) for j, n in enumerate(lens)]); vb = np.concatenate([vec(n, B[j]) for j, n in enumerate(lens)])
    per = [float(cohen_kappa_score(vec(n, A[j]), vec(n, B[j]))) if (vec(n, A[j]).any() or vec(n, B[j]).any()) and not (vec(n, A[j]) == vec(n, B[j])).all() else 1.0 for j, n in enumerate(lens)]
    pooled = float(cohen_kappa_score(va, vb)) if not (va == vb).all() else 1.0
    kappa_cases.append({ 'lens': lens, 'A': A, 'B': B, 'perSource': per, 'pooled': pooled, 'agree': float((va == vb).mean()) })
for i in range(10):
    m = rng.randrange(2, 5); lens = [rng.randrange(80, 300) for _ in range(rng.randrange(1, 3))]
    coders = [[ranges(n, rng.randrange(1, 4)) for n in lens] for _ in range(m)]
    data = np.array([np.concatenate([vec(n, coders[c][j]) for j, n in enumerate(lens)]) for c in range(m)])
    a = float(krippendorff.alpha(reliability_data=data, level_of_measurement='nominal'))
    alpha_cases.append({ 'lens': lens, 'coders': coders, 'alpha': a })
link_cases = []
for i in range(6):
    n = rng.randrange(4, 9)
    X = np.array([[rng.random() for _ in range(5)] for _ in range(n)])
    D = np.array([[float(np.linalg.norm(X[a] - X[b])) for b in range(n)] for a in range(n)])
    row = {'D': D.round(6).tolist()}
    for meth in ['complete', 'average', 'single']:
        Z = linkage(squareform(np.array(row['D'])), method=meth)
        row[meth] = [[float(z[2]), int(z[3])] for z in Z]
    link_cases.append(row)
pear = []
for i in range(5):
    x = [rng.randrange(0, 10) for _ in range(12)]; y = [rng.randrange(0, 10) for _ in range(12)]
    pear.append({'x': x, 'y': y, 'r': float(np.corrcoef(x, y)[0, 1])})
json.dump({'kappa': kappa_cases, 'alpha': alpha_cases, 'linkage': link_cases, 'pearson': pear}, open(__file__.replace('make_reference.py', 'reference.json'), 'w'), indent=1)
print('wrote reference.json')
