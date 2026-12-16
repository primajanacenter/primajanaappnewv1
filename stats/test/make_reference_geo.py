# Reference values for spatial statistics (PySAL esda/libpysal) and classification (mapclassify).
# Run: python3 test/make_reference_geo.py  (writes test/reference_geo.json)
import json, math, sys
import numpy as np
import libpysal, esda
from shapely.geometry import shape
fc = json.load(open(sys.argv[1] if len(sys.argv) > 1 else '/tmp/geo/kab_js.geojson'))
geoms = [shape(f['geometry']) for f in fc['features']]
W = libpysal.weights.Queen.from_iterable(geoms)
n = len(geoms)
lat = np.array([g.representative_point().y for g in geoms]); lon = np.array([g.representative_point().x for g in geoms])
x = np.round(50 + 3 * lat + 0.2 * lon + 10 * np.sin(np.arange(n) * 1.7), 6)
nb = [sorted(W.neighbors[i]) for i in range(n)]
Wr = libpysal.weights.W({i: nb[i] for i in range(n)}, silence_warnings=True); Wr.transform = 'r'
m = esda.Moran(x, Wr, permutations=0)
lm = esda.Moran_Local(x, Wr, permutations=0)
Wb = libpysal.weights.W({i: nb[i] for i in range(n)}, silence_warnings=True); Wb.transform = 'B'
g = esda.G_Local(x, Wb, transform='B', star=True, permutations=0)
# classification
import mapclassify
jk = mapclassify.FisherJenks(x, k=5)
ref = {'x': x.tolist(), 'neighbors': nb, 'moran': {'I': m.I, 'EI': m.EI, 'VI_norm': m.VI_norm, 'VI_rand': m.VI_rand, 'z_norm': m.z_norm, 'z_rand': m.z_rand, 'p_norm': m.p_norm, 'p_rand': m.p_rand},
       'lisa_I': lm.Is.tolist(), 'lisa_q': lm.q.tolist(), 'gstar_z': g.Zs.tolist(), 'jenks5': [float(x.min())] + jk.bins.tolist(),
       'quantile5': np.quantile(x, [0, .2, .4, .6, .8, 1]).tolist()}
json.dump(ref, open('test/reference_geo.json', 'w'))
print(n, 'islands', sum(1 for l in nb if not l), 'I', m.I)
