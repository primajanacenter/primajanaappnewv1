// Spatial statistics and classification vs PySAL (esda, libpysal, mapclassify); boundary data and name matching.
const vlog = require('./vlog');
const test = vlog.wrap(require('node:test'), 'geo');
const assert = require('node:assert');
const { loadHtmlScripts } = require('./load');
const ref = require('./reference_geo.json');
const P = loadHtmlScripts(['StatsCore.html', 'Analyses.html', 'I18n.html', 'GeoIdn.html', 'Geo.html']).PJS;
const plain = x => JSON.parse(JSON.stringify(x));
const close = (a, b, tol, msg) => (vlog.record(a, b), assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${msg}: ${a} vs ${b}`));

test('built-in boundaries: 38 provinces, 514 kabupaten/kota with Kemendagri codes', () => {
  const prov = P.geo.get('idn_prov'), kab = P.geo.get('idn_kab');
  assert.strictEqual(prov.features.length, 38);
  assert.strictEqual(kab.features.length, 514);
  assert.strictEqual(new Set(kab.features.map(f => f.properties.kode)).size, 514);
  kab.features.forEach(f => assert.ok(f.geometry && P.geo.labelPoint(f), f.properties.nama));
});

test('region names and codes are matched like a person would', () => {
  const kab = P.geo.get('idn_kab'), prov = P.geo.get('idn_prov'), L = (e, v) => { const i = P.geo.match(e, v); return i >= 0 ? P.geo.label(e, i) : i; };
  assert.strictEqual(L(kab, 'Kota Bandung'), 'Kota Bandung');
  assert.strictEqual(L(kab, 'KAB. BANDUNG'), 'Kabupaten Bandung');
  assert.strictEqual(L(kab, 'Bandung'), 'Kabupaten Bandung');
  assert.strictEqual(L(kab, '32.73'), 'Kota Bandung');
  assert.strictEqual(L(kab, '3273'), 'Kota Bandung');
  assert.strictEqual(L(kab, 'Denpasar'), 'Kota Denpasar');
  assert.strictEqual(L(kab, 'kabupaten gianyar'), 'Kabupaten Gianyar');
  assert.strictEqual(L(prov, 'DKI Jakarta'), 'Daerah Khusus Ibukota Jakarta');
  assert.strictEqual(L(prov, 'DIY'), 'Daerah Istimewa Yogyakarta');
  assert.strictEqual(L(prov, 'Prov. NTB'), 'Nusa Tenggara Barat');
  assert.strictEqual(L(prov, 'Papua Selatan'), 'Papua Selatan');
  assert.strictEqual(L(prov, '51'), 'Bali');
  assert.strictEqual(P.geo.match(kab, 'Atlantis'), -1);
});

test('queen contiguity, Moran, LISA and Getis-Ord Gi* match PySAL', () => {
  const kab = P.geo.get('idn_kab'), nb = P.geo.queen(kab.features);
  assert.deepStrictEqual(plain(nb), ref.neighbors);
  const m = P.geo.moran(ref.x, nb, 0);
  for (const k of ['I', 'EI', 'VI_norm', 'VI_rand', 'z_norm', 'z_rand', 'p_norm', 'p_rand']) close(m[k], ref.moran[k], 1e-8, k);
  const l = P.geo.lisa(ref.x, nb, 0);
  l.forEach((r, i) => { close(r.I, ref.lisa_I[i], 1e-8, 'lisa ' + i); if (nb[i].length) assert.strictEqual(r.q, ref.lisa_q[i], 'q ' + i); });
  const g = P.geo.getisOrdStar(ref.x, nb);
  g.forEach((r, i) => close(r.z, ref.gstar_z[i], 1e-8, 'gi* ' + i));
});

test('Moran permutation inference is close to the analytic result', () => {
  const nb = P.geo.queen(P.geo.get('idn_kab').features), m = P.geo.moran(ref.x, nb, 199, 7);
  assert.ok(m.p_sim <= 0.01 && Math.abs(m.EI_sim - m.EI) < 0.02, JSON.stringify([m.p_sim, m.EI_sim]));
});

test('classification breaks match mapclassify', () => {
  P.geo.classify(ref.x, 'jenks', 5).forEach((b, i) => close(b, ref.jenks5[i], 1e-9, 'jenks ' + i));
  P.geo.classify(ref.x, 'quantile', 5).forEach((b, i) => close(b, ref.quantile5[i], 1e-9, 'quantile ' + i));
  assert.deepStrictEqual(plain(P.geo.classify([1, 2, 3, 4, 5], 'equal', 4)), [1, 2, 3, 4, 5]);
});

test('shapefile and TopoJSON readers', () => {
  // a tiny polygon shapefile written by hand: one clockwise square ring
  const ring = [[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]], n = ring.length, clen = 44 + 4 + n * 16;
  const buf = new ArrayBuffer(100 + 8 + clen), dv = new DataView(buf);
  dv.setInt32(0, 9994, false); dv.setInt32(24, (100 + 8 + clen) / 2, false); dv.setInt32(28, 1000, true); dv.setInt32(32, 5, true);
  dv.setInt32(100, 1, false); dv.setInt32(104, clen / 2, false);
  const o = 108; dv.setInt32(o, 5, true); dv.setInt32(o + 36, 1, true); dv.setInt32(o + 40, n, true); dv.setInt32(o + 44, 0, true);
  ring.forEach((p, i) => { dv.setFloat64(o + 48 + i * 16, p[0], true); dv.setFloat64(o + 56 + i * 16, p[1], true); });
  const g = P.geo.parseShp(buf)[0];
  assert.strictEqual(g.type, 'Polygon');
  assert.ok(P.geo.ringArea(g.coordinates[0]) > 0, 'converted to counter-clockwise outer ring');
  const topo = { type: 'Topology', transform: { scale: [1, 1], translate: [0, 0] }, arcs: [[[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]], objects: { a: { type: 'GeometryCollection', geometries: [{ type: 'Polygon', arcs: [[0]], properties: { nama: 'X' } }] } } };
  const f = P.geo.fromJSON(topo);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(f[0].geometry.coordinates[0])), [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]);
  assert.throws(() => P.geo.fromJSON({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [500000, 9000000] } }] }), e => e.key === 'err.geoProjected');
});
