// Tests: translations complete, CSV import, and every analysis runs on the sample dataset (ID & EN).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadHtmlScripts } = require('./load');

const ctx = loadHtmlScripts(['StatsCore.html', 'StatsAdv.html', 'Analyses.html', 'Analyses2.html', 'I18n.html', 'I18n2.html', 'I18n3.html', 'I18n4.html', 'Account.html', 'About.html', 'Validation.html', 'GeoIdn.html', 'Geo.html', 'Analyses3.html', 'Guide.html', 'Samples.html', 'Charts.html', 'Import.html', 'RExport.html']);
const P = ctx.PJS;
const plain = x => JSON.parse(JSON.stringify(x)); // objects from the vm context have a different prototype
const SRC = path.join(__dirname, '..', 'src');

function usedKeys() {
  const keys = new Set();
  const src = ['App.html', 'Analyses.html', 'Analyses2.html', 'Analyses3.html', 'Geo.html', 'Charts.html', 'Index.html', 'Import.html'].map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
  for (const m of src.matchAll(/\bt\('([a-zA-Z0-9_.]+)'/g)) keys.add(m[1]);
  for (const m of src.matchAll(/data-i18n(?:-title)?="([^"]+)"/g)) keys.add(m[1]);
  for (const m of src.matchAll(/'((?:lbl|err|note|warn|opt|col|tbl|chart|cat|an|welcome|msg|btn|set|imp|var|rb|empty|about|help|type|filter|acct|ip|w|mag|str|auc|dir|lr|q|ed|tour|out|hint|kmo|rbtip|cattip|tip|pane|gd|nav|map|geo|menu|cite|share|stats|lic|val|about|login|plan|acc|limit|price|more|rx|order|split)\.[a-zA-Z0-9_.]*[a-zA-Z0-9])'/g)) keys.add(m[1]);
  P.analyses.forEach(a => {
    keys.add(a.title); keys.add('help.' + a.id);
    a.fields.forEach(f => { keys.add(f.label); if (f.hint) keys.add(f.hint); (f.options || []).forEach(o => { if (/^lbl\./.test(o[1])) keys.add(o[1]); }); });
  });
  P.categories.forEach(c => keys.add(c.label));
  ['continuous', 'factor', 'any'].forEach(f => keys.add('filter.' + f));
  ['continuous', 'nominal', 'ordinal'].forEach(f => keys.add('type.' + f));
  ['cohort', 'casecontrol', 'cross'].forEach(d => keys.add('note.design.' + d));
  ['reference', 'frontier', 'dominated', 'extended'].forEach(k => keys.add('lbl.cea.' + k));
  ['prob', 'cost', 'effect'].forEach(k => keys.add('lbl.tor.' + k));
  ['twoMeans', 'pairedMeans', 'twoProps', 'caseControl', 'oneProp', 'oneMean', 'correlation', 'survival', 'powerMeans', 'powerProps'].forEach(k => { keys.add('lbl.ss.' + k); keys.add('note.ss.' + k); });
  Object.keys(P.charts.defaults || {}).forEach(k => keys.add('ed.el.' + k));
  P.charts.palettes.forEach(k => keys.add('ed.pal.' + k));
  P.categories.forEach(c => keys.add('cattip.' + c.id));
  ['what', 'when', 'vars', 'assume', 'example', 'question', 'read'].forEach(k => keys.add('gd.' + k));
  ['data', 'vars', 'choose', 'settings', 'read', 'export'].forEach(k => { keys.add('nav.s.' + k); keys.add('nav.' + k + '.t'); if (k !== 'export') keys.add('nav.hint.' + k); });
  ['continuous', 'nominal', 'ordinal'].forEach(k => keys.add('nav.vars.' + k));
  Object.keys(P.samples).forEach(k => keys.add('nav.sample.' + k));
  ['apa', 'vancouver', 'harvard', 'ieee', 'bibtex', 'ris', 'methods'].forEach(k => { keys.add('cite.s.' + k); keys.add('cite.hint.' + k); });
  ['whatsapp', 'telegram', 'facebook', 'x', 'linkedin', 'email'].forEach(k => keys.add('share.ch.' + k));
  ['cartoLight', 'osm', 'cartoVoyager', 'esri', 'topo', 'cartoDark', 'none'].forEach(k => keys.add('map.bm.' + k));
  ['copy', 'may', 'maynot', 'results', 'warranty', 'third'].forEach(k => { keys.add('lic.' + k + '.t'); keys.add('lic.' + k + '.d'); });
  ['hh', 'lh', 'll', 'hl', 'ns'].forEach(k => keys.add('lbl.lisa.' + k));
  ['hot99', 'hot95', 'hot90', 'ns', 'cold90', 'cold95', 'cold99'].forEach(k => keys.add('lbl.hot.' + k));
  ['quantile', 'jenks', 'equal', 'manual'].forEach(k => keys.add('ip.map.method.' + k));
  ['queen', 'queenOnly', 'knn'].forEach(k => keys.add('note.weights.' + k));
  P.geo.list().forEach(e => keys.add('geo.' + e.id));
  // tour steps reference a base key; the texts live in <key>.t and <key>.d
  [...keys].filter(k => /^tour\.[mr]\.[a-zA-Z]+$/.test(k)).forEach(k => { keys.delete(k); keys.add(k + '.t'); keys.add(k + '.d'); });
  return [...keys].filter(k => !k.endsWith('.'));
}

test('every translation key exists in Indonesian and English', () => {
  const { id, en } = P.i18n.dict;
  const missing = usedKeys().filter(k => !(k in id) || !(k in en));
  assert.deepStrictEqual(missing, [], 'missing keys: ' + missing.join(', '));
  const onlyId = Object.keys(id).filter(k => !(k in en)), onlyEn = Object.keys(en).filter(k => !(k in id));
  assert.deepStrictEqual(onlyId.concat(onlyEn), [], 'keys not in both languages');
});

test('every analysis has a complete guide in both languages, tooltips for every field, and a navigator path', () => {
  const pair = x => Array.isArray(x) && x.length === 2 && x.every(v => typeof v === 'string' && v.trim().length > 10);
  const reached = new Set();
  Object.values(P.guide.tree).forEach(n => n.opts.forEach(o => { if (o.an) reached.add(o.an); if (o.go) assert.ok(P.guide.tree[o.go], 'missing node ' + o.go); assert.ok([o.l, o.s].every(x => Array.isArray(x) && x.length === 2 && x.every(v => typeof v === 'string' && v.trim().length > 1)), 'navigator option text'); }));
  for (const a of P.analyses) {
    const g = P.guide.tests[a.id];
    assert.ok(g, 'no guide for ' + a.id);
    ['d', 'w', 'e', 'q', 'r'].forEach(k => assert.ok(pair(g[k]), a.id + '.' + k));
    ['a', 'v'].forEach(k => assert.ok(Array.isArray(g[k]) && g[k].length && g[k].every(pair), a.id + '.' + k));
    assert.ok(reached.has(a.id), 'navigator never suggests ' + a.id);
    for (const f of a.fields) {
      for (const lang of ['id', 'en']) {
        P.i18n.setLang(lang);
        const tip = P.guide.tip(a.id, f);
        assert.ok(tip && tip.length > 10, `tooltip missing for ${a.id}.${f.key}`);
      }
      const specific = P.guide.tips[a.id + '.' + f.key] || P.guide.tips[f.key];
      assert.ok(specific, `no specific tooltip for ${a.id}.${f.key}`);
    }
  }
  P.i18n.setLang('id');
  const all = JSON.stringify(P.guide) + JSON.stringify(P.i18n.dict);
  assert.ok(!/[→←⇒▾…—]/.test(all), 'arrows, ellipses or em dashes in user-facing text');
});

test('navigator example settings run on the embedded sample data', () => {
  P.i18n.setLang('id'); P.fmt.dec = ',';
  for (const [id, ex] of Object.entries(P.guide.examples)) {
    const key = P.guide.sampleFor(id), s = P.samples[key];
    assert.ok(s, 'no sample for ' + id);
    const ds = P.importer.fromMatrix(P.importer.parseCSV(s.csv).rows, true);
    ds.vars.forEach(v => { if (s.types[v.name]) v.type = s.types[v.name]; });
    const def = P.analysisById(id), o = {};
    def.fields.forEach(f => { o[f.key] = f.def !== undefined ? f.def : (f.type === 'vars' ? [] : f.type === 'check' ? false : ''); });
    Object.assign(o, JSON.parse(JSON.stringify(ex)));
    // every variable named in the example exists and matches the field's type filter
    def.fields.forEach(f => {
      const vals = f.type === 'var' ? [o[f.key]].filter(Boolean) : f.type === 'vars' ? o[f.key] : [];
      vals.forEach(n => {
        const v = ds.vars.find(x => x.name === n); assert.ok(v, `${id}: ${n} not in sample ${key}`);
        if (f.filter === 'continuous') assert.strictEqual(v.type, 'continuous', `${id}: ${n} should be numeric`);
        if (f.filter === 'factor') assert.notStrictEqual(v.type, 'continuous', `${id}: ${n} should be categorical`);
      });
    });
    const res = def.run(ds, o, P.i18n.t);
    assert.ok(res.tables.length && res.interp.length, id);
  }
});

test('about: version, citation formats and share links', () => {
  const pkg = require('../package.json');
  assert.strictEqual(P.about.version, pkg.version);
  P.i18n.setLang('id');
  const c = P.about.citations(new Date(2026, 11, 1));
  assert.strictEqual(c.apa, 'Harjana, N. P. A. (2026). Primajana Stats (Versi ' + pkg.version + ') [Perangkat lunak komputer]. Universitas Udayana. https://doi.org/10.5281/zenodo.24717471');
  assert.ok(/doi       = \{10\.5281\/zenodo\.24717471\}/.test(c.bibtex) && /DO  - 10\.5281\/zenodo\.24717471/.test(c.ris), 'DOI in BibTeX and RIS');
  assert.strictEqual(P.about.author.fullName, 'Ngakan Putu Anom Harjana');
  assert.strictEqual(P.about.operator.name, 'PT Primajana Bagia Mesari');
  assert.ok(/^Harjana NPA\. Primajana Stats \[Internet\]/.test(c.vancouver) && /diakses 2026 Dec 1/.test(c.vancouver));
  assert.ok(/@software\{harjana2026primajana,/.test(c.bibtex) && /version   = \{4\./.test(c.bibtex));
  assert.ok(c.ris.startsWith('TY  - COMP') && c.ris.endsWith('ER  - '));
  P.i18n.setLang('en');
  assert.ok(/\[Computer software\]\. Udayana University\./.test(P.about.citations().apa));
  P.i18n.setLang('id');
  const s = P.about.shareLinks('Halo');
  assert.ok(s.whatsapp.startsWith('https://wa.me/?text=Halo') && s.email.startsWith('mailto:'));
  assert.ok(P.validation.rows.length >= 25 && P.validation.worst < 1e-3, 'validation report');
});

test('CSV parser: quotes, semicolons, decimal commas, BOM', () => {
  const text = '﻿nama;umur;berat\n"Siti; A";34;55,5\nBudi;41;"70,25"\n';
  const p = P.importer.parseCSV(text);
  assert.strictEqual(p.delimiter, ';');
  assert.deepStrictEqual(plain(p.rows[1]), ['Siti; A', '34', '55,5']);
  const ds = P.importer.fromMatrix(p.rows, true);
  assert.deepStrictEqual(plain(ds.vars.map(v => v.name)), ['nama', 'umur', 'berat']);
  assert.strictEqual(ds.vars[2].type, 'continuous');
  assert.strictEqual(ds.rows[0][2], '55.5');
  assert.strictEqual(ds.rows[1][2], '70.25');
  const q = P.importer.parseCSV('a,b\n"x ""quoted""",2\r\n"multi\nline",3');
  assert.deepStrictEqual(plain(q.rows[1]), ['x "quoted"', '2']);
  assert.deepStrictEqual(plain(q.rows[2]), ['multi\nline', '3']);
});

function sampleDataset(file) {
  const text = fs.readFileSync(path.join(__dirname, '..', 'contoh-data', file || 'contoh_hipertensi_dm.csv'), 'utf8');
  const ds = P.importer.fromMatrix(P.importer.parseCSV(text).rows, true);
  ds.vars.forEach(v => { if (v.name === 'id') v.type = 'nominal'; });
  return ds;
}

const SCENARIOS = {
  descriptives: { vars: ['usia', 'imt', 'gula_darah'], group: 'kelompok', quartiles: true, shape: true, normality: true, hist: true, box: true },
  frequencies: { vars: ['pendidikan', 'diabetes'], bar: true },
  ttestInd: { vars: ['sistolik_akhir', 'usia'], group: 'kelompok', student: true, welch: true, mannWhitney: true, effectSize: true, desc: true, assumptions: true, box: true },
  ttestPaired: { var1: 'sistolik_awal', var2: 'sistolik_akhir', student: true, wilcoxon: true, effectSize: true, desc: true, normality: true },
  ttestOne: { vars: ['imt'], mu: '25', wilcoxon: true, effectSize: true },
  anova: { dep: 'gula_darah', group: 'pendidikan', fisher: true, welch: true, kruskal: true, posthoc: 'holm', desc: true, assumptions: true, box: true },
  chisq: { rows: 'merokok', cols: 'diabetes', yates: true, fisher: true, expected: true, rowPct: true, colPct: true, bar: true },
  epi2x2: { mode: 'vars', exposure: 'merokok', exposureLevel: 'Ya', outcome: 'diabetes', outcomeLevel: 'Ya', design: 'cohort', conf: '95' },
  epi2x2_counts: { _type: 'epi2x2', mode: 'counts', a: '0', b: '30', c: '12', d: '40', design: 'casecontrol', conf: '95' },
  diagnostic: { mode: 'vars', test: 'hasil_tes_cepat', testPos: 'Positif', ref: 'diabetes', refPos: 'Ya', prev: '10', conf: '95' },
  diagnostic_counts: { _type: 'diagnostic', mode: 'counts', tp: '90', fp: '15', fn: '10', tn: '185', prev: '', conf: '95' },
  roc: { vars: ['gula_darah', 'imt'], outcome: 'diabetes', outcomeLevel: 'Ya', direction: 'higher', coords: true, plot: true },
  correlation: { vars: ['usia', 'imt', 'gula_darah'], pearson: true, spearman: true, ci: true, scatter: true },
  linreg: { dep: 'sistolik_awal', covs: ['usia', 'imt'], facs: ['merokok', 'pendidikan'], stdBeta: true, vif: true, residPlot: true },
  logreg: { dep: 'diabetes', event: 'Ya', covs: ['usia', 'imt'], facs: ['jenis_kelamin'], hl: true, classTable: true },
  km: { time: 'waktu_bulan', event: 'meninggal', eventLevel: '1', group: 'diabetes', table: true, logrank: true, plot: true, ciPlot: true },
  // phase 2 — contoh_lanjutan.csv (L), population (U), DALY, costing, daily cases
  anovaFact: { _ds: 'L', dep: 'kepatuhan', factors: ['kelompok', 'jenis_kelamin'], covs: ['umur'], interactions: true, emm: true, levene: true, plot: true },
  anovaFact_noCov: { _type: 'anovaFact', _ds: 'L', dep: 'td_bulan6', factors: ['wilayah'], covs: [], interactions: true, emm: true, levene: true, plot: true },
  rmAnova: { _ds: 'L', vars: ['td_bulan0', 'td_bulan3', 'td_bulan6'], posthoc: 'holm', friedman: true, plot: true },
  poisson: { _ds: 'L', dep: 'kunjungan', covs: ['umur'], facs: ['merokok', 'kelompok'], offset: 'lama_ikut_tahun', forest: true },
  negbin: { _ds: 'L', dep: 'kunjungan', covs: ['umur'], facs: ['merokok', 'kelompok'], offset: 'lama_ikut_tahun', forest: true },
  ordinal: { _ds: 'L', dep: 'kepuasan', covs: ['umur'], facs: ['kelompok'], forest: true },
  multinom: { _ds: 'L', dep: 'fasilitas', refLevel: 'Puskesmas', covs: ['umur'], facs: ['jenis_kelamin'] },
  cox: { _ds: 'L', time: 'waktu_bulan', event: 'meninggal', eventLevel: '1', covs: ['umur'], facs: ['merokok', 'kelompok'], forest: true },
  lifeTable: { _ds: 'L', time: 'waktu_bulan', event: 'meninggal', eventLevel: '1', group: 'kelompok', width: '', plot: true },
  sampleSize: { _ds: null, type: 'twoMeans', diff: '5', sd: '10', ratio: '1', alpha: '5', power: '80', dropout: '10', plot: true },
  ss_paired: { _type: 'sampleSize', _ds: null, type: 'pairedMeans', diff: '3', sd: '8', alpha: '5', power: '90', dropout: '10', plot: true },
  ss_props: { _type: 'sampleSize', _ds: null, type: 'twoProps', p1: '30', p2: '15', ratio: '1', alpha: '5', power: '80', dropout: '10', plot: true },
  ss_cc: { _type: 'sampleSize', _ds: null, type: 'caseControl', p0: '20', or: '2', ratio: '2', alpha: '5', power: '80', dropout: '0', plot: true },
  ss_prop: { _type: 'sampleSize', _ds: null, type: 'oneProp', p: '50', d: '5', N: '2000', deff: '1.5', alpha: '5', dropout: '10', plot: true },
  ss_mean: { _type: 'sampleSize', _ds: null, type: 'oneMean', sd: '12', dMean: '2', N: '', deff: '1', alpha: '5', dropout: '10', plot: true },
  ss_corr: { _type: 'sampleSize', _ds: null, type: 'correlation', r: '0.3', alpha: '5', power: '80', dropout: '10', plot: true },
  ss_surv: { _type: 'sampleSize', _ds: null, type: 'survival', hr: '0.7', pEvent: '40', ratio: '1', alpha: '5', power: '80', dropout: '10', plot: true },
  ss_pm: { _type: 'sampleSize', _ds: null, type: 'powerMeans', diff: '5', sd: '10', n1: '40', n2: '40', alpha: '5', plot: true },
  ss_pp: { _type: 'sampleSize', _ds: null, type: 'powerProps', p1: '30', p2: '15', n1: '200', n2: '200', alpha: '5', plot: true },
  factor: { _ds: 'L', vars: ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8'], nFactors: '', rotate: true, suppress: true, sortLoad: true, scree: true },
  kmeans: { _ds: 'L', vars: ['umur', 'imt', 'td_bulan0', 'kepatuhan'], k: '3', standardize: true, plot: true },
  discrim: { _ds: 'L', group: 'fasilitas', vars: ['umur', 'imt', 'kepatuhan'], priors: 'equal' },
  mediation: { _ds: 'L', x: 'dukungan_keluarga', m: 'kepatuhan', y: 'td_bulan6', covs: ['umur'], nBoot: '500', plot: true },
  mh: { _ds: 'L', exposure: 'merokok', exposureLevel: 'Ya', outcome: 'stroke', outcomeLevel: 'Ya', stratum: 'wilayah', forest: true },
  incRate: { _ds: 'L', mode: 'vars', event: 'meninggal', eventLevel: '1', ptime: 'lama_ikut_tahun', group: 'merokok', per: '1000', conf: '95', plot: true },
  incRate_counts: { _type: 'incRate', _ds: null, mode: 'counts', counts: 'Terpapar; 30; 1200\nTidak terpapar; 20; 1500', per: '1000', conf: '95', plot: true },
  standardize: { _ds: 'U', cases: 'kematian', pop: 'penduduk', stdPop: 'penduduk_standar', stdRate: '', group: 'wilayah', per: '100000', conf: '95', plot: true },
  standardize_smr: { _type: 'standardize', _ds: 'U', cases: 'kasus_kanker', pop: 'penduduk', stdPop: '', stdRate: 'angka_standar_per100rb', stdRatePer: '100000', group: 'wilayah', per: '100000', conf: '95', plot: true },
  seir: { _ds: null, model: 'SEIR', N: '100000', I0: '10', R0: '2.5', infDays: '7', latDays: '5', days: '180', vacc: '20', intDay: '40', intReduce: '30', every: '15' },
  seir_sir: { _type: 'seir', _ds: null, model: 'SIR', N: '50000', I0: '5', R0: '1.8', infDays: '5', days: '200', vacc: '0', intDay: '', intReduce: '0', every: '20' },
  r0: { _ds: 'K', time: 'hari', cases: 'kasus_baru', from: '1', to: '28', infDays: '7', latDays: '3', plot: true },
  lifeExp: { _ds: 'U', age: 'umur_awal', pop: 'penduduk', deaths: 'kematian', group: 'wilayah', plot: true },
  daly: { _ds: 'D', label: 'penyakit', deaths: 'kematian', lifeExp: 'sisa_harapan_hidup', cases: 'kasus', dw: 'bobot_disabilitas', duration: 'lama_sakit_tahun', discount: '3', population: '1500000', plot: true },
  predModel: { _ds: 'L', dep: 'stroke', event: 'Ya', covs: ['umur', 'imt'], facs: ['merokok'], nBoot: '50', plot: true },
  cea: { _ds: null, mode: 'counts', summary: 'Standar; 1500000; 0,62; 150000; 0,04\nIntervensi A; 2400000; 0,70; 220000; 0,05\nIntervensi B; 3100000; 0,71; 260000; 0,05', wtp: '50000000', effLabel: 'QALY', currency: 'Rp', nSim: '300' },
  cea_pt: { _type: 'cea', _ds: 'L', mode: 'vars', group: 'kelompok', cost: 'biaya_rp', effect: 'qaly', wtp: '150000000', effLabel: 'QALY', currency: 'Rp', nSim: '300' },
  dtree: { _ds: null, tree: 'Strategi; Cabang; Probabilitas; Biaya; Efek\nSkrining; Positif benar - diobati; 0,08; 4500000; 0,85\nSkrining; Negatif; 0,90; 150000; 0,95\nSkrining; Positif palsu; 0,02; 900000; 0,93\nTanpa skrining; Sakit terlambat; 0,10; 9000000; 0,60\nTanpa skrining; Sehat; 0,90; 0; 0,95', wtp: '50000000', effLabel: 'QALY', currency: 'Rp', range: '20', plot: true },
  markov: { _ds: null, model: null, cycles: '20', cycleLen: '1', dc: '3', de: '3', halfCycle: true, wtp: '50000000', currency: 'Rp', plot: true },
  costing: { _ds: 'B', item: 'item', category: 'kategori', qty: 'jumlah', price: 'harga_satuan', activity: 'aktivitas', group: 'unit', outputs: '5000', currency: 'Rp', plot: true },
  costCompare: { _ds: 'L', cost: 'biaya_rp', group: 'kelompok', currency: 'Rp', nBoot: '500', plot: true },
  mapChoro: { _ds: 'M', geo: 'idn_prov', region: 'provinsi', measure: 'rate', value: 'stunting', denom: 'balita', per: '100', method: 'quantile', classes: '5', scheme: 'YlOrRd', labelMode: 'top', rtable: true },
  mapChoro_kab: { _type: 'mapChoro', _ds: 'N', geo: 'idn_kab', region: 'kabupaten_kota', measure: 'mean', value: 'puskesmas', method: 'jenks', classes: '4', scheme: 'Blues', reverse: true, labelMode: 'none', rtable: false },
  mapChoro_manual: { _type: 'mapChoro', _ds: 'M', geo: 'idn_prov', region: 'provinsi', measure: 'count', method: 'manual', breaks: '1;2', scheme: 'Greens', labelMode: 'all', rtable: true },
  mapBubble: { _ds: 'M', geo: 'idn_prov', region: 'provinsi', measure: 'sum', value: 'kasus_dbd', labelMode: 'top', rtable: true },
  mapPoint: { _ds: 'T', lat: 'lintang', lon: 'bujur', color: 'penyakit', size: 'umur', label: '', outline: 'idn_kab', rtable: true },
  mapHeat: { _ds: 'T', lat: 'lintang', lon: 'bujur', weight: 'umur', radius: '5', scheme: 'YlOrRd', outline: 'idn_prov' },
  mapCluster: { _ds: 'T', lat: 'lintang', lon: 'bujur', outline: '', rtable: true },
  mapDot: { _ds: 'M', geo: 'idn_prov', region: 'provinsi', value: 'kasus_dbd', group: '', perDot: '' },
  moran: { _ds: 'N', geo: 'idn_kab', region: 'kabupaten_kota', measure: 'rate', value: 'kasus_dbd', denom: 'penduduk', per: '100000', weights: 'queen', perms: '199', scatter: true, lisaMap: true },
  moran_knn: { _type: 'moran', _ds: 'M', geo: 'idn_prov', region: 'provinsi', measure: 'mean', value: 'cakupan_imunisasi', weights: 'knn', k: '4', perms: '99', scatter: true, lisaMap: true },
  hotspot: { _ds: 'N', geo: 'idn_kab', region: 'kode', measure: 'rate', value: 'kasus_dbd', denom: 'penduduk', per: '100000', weights: 'queenOnly', fdr: true },
  bia: { _ds: null, population: '1000000', eligible: '2', growth: '1', years: '5', uptake: '10; 25; 40; 50; 60', costCurrent: '1500000', costNew: '2500000', discount: '3', currency: 'Rp', plot: true }
};
const DS_FILES = { L: 'contoh_lanjutan.csv', U: 'contoh_penduduk_umur.csv', D: 'contoh_daly.csv', B: 'contoh_biaya.csv', K: 'contoh_kasus_harian.csv', M: 'contoh_peta_provinsi.csv', N: 'contoh_peta_kabupaten.csv', T: 'contoh_peta_titik.csv' };

for (const lang of ['id', 'en']) {
  test('all analyses run on the sample dataset (' + lang + ')', () => {
    P.i18n.setLang(lang);
    P.fmt.dec = lang === 'id' ? ',' : '.';
    const t = P.i18n.t, cache = {};
    const dsFor = k => k === null ? null : (cache[k || 'H'] = cache[k || 'H'] || sampleDataset(DS_FILES[k]));
    const covered = new Set();
    for (const [name, opts] of Object.entries(SCENARIOS)) {
      const type = opts._type || name, def = P.analysisById(type);
      assert.ok(def, 'unknown analysis ' + type);
      covered.add(type);
      const o = Object.assign({}, opts);
      def.fields.forEach(f => { if (o[f.key] === null || o[f.key] === undefined) { if (f.def !== undefined) o[f.key] = f.def; } });
      let res;
      try { res = def.run(dsFor(opts._ds), o, t); } catch (e) { throw new Error(name + ': ' + (e.key || '') + ' ' + (e.stack || e)); }
      assert.ok(res.tables.length > 0, name + ': no tables');
      res.tables.forEach(tb => tb.rows.forEach(r => tb.cols.forEach(c => {
        const v = r[c.key];
        if (v !== undefined && v !== null) {
          const s = P.fmt.cell(v, r['_fmt_' + c.key] || c.fmt);
          assert.ok(!/undefined|NaN/.test(s), `${name}: bad cell ${c.key}=${s}`);
        }
      })));
      res.charts.forEach(ch => { const svg = P.charts.render(ch); assert.ok(svg.startsWith('<svg'), name + ': chart ' + ch.type); assert.ok(!/NaN/.test(svg), name + ': NaN in chart ' + ch.type); });
      assert.ok(Array.isArray(res.interp) && res.interp.length > 0, name + ': no interpretation');
      res.interp.forEach(it => {
        assert.ok(['text', 'apa', 'note', 'conclusion'].includes(it.kind), name + ': bad kind ' + it.kind);
        assert.ok(!/\{[a-zA-Z0-9]+\}/.test(it.text), name + ': unfilled placeholder: ' + it.text);
        assert.ok(!/\b(ip|w|mag|str|auc|dir|lr|q)\.[a-zA-Z]/.test(it.text), name + ': raw key: ' + it.text);
        assert.ok(!/undefined|NaN/.test(it.text), name + ': bad value: ' + it.text);
      });
      JSON.stringify(res);
      assert.ok(!/^(an|tbl|col|lbl|note)\./.test(res.title));
    }
    P.analyses.forEach(a => assert.ok(covered.has(a.id), 'no scenario for ' + a.id));
  });
}

test('analyses report friendly errors', () => {
  P.i18n.setLang('id');
  const ds = sampleDataset();
  assert.throws(() => P.analysisById('ttestInd').run(ds, { vars: ['usia'], group: 'pendidikan', student: true }, P.i18n.t), e => e instanceof P.UserError && e.key === 'err.need2groups');
  assert.throws(() => P.analysisById('epi2x2').run(ds, { mode: 'counts', a: '-1', b: '1', c: '1', d: '1', conf: '95' }, P.i18n.t), e => e.key === 'err.badCounts');
});

test('formatting follows decimal separator', () => {
  P.fmt.dec = ','; assert.strictEqual(P.fmt.num(0.0456), '0,046'); assert.strictEqual(P.fmt.p(0.0002), '< 0,001');
  P.fmt.dec = '.'; assert.strictEqual(P.fmt.num(-1.5, 2), '−1.50'); assert.strictEqual(P.fmt.pct(0.256), '25.6%');
});

// Strip strings and comments from R code, then check that brackets balance (a cheap syntax check without R)
function rBalanced(code) {
  let out = '', i = 0, q = null;
  while (i < code.length) {
    const ch = code[i];
    if (q) { if (ch === '\\') { i += 2; continue; } if (ch === q) q = null; i++; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { q = ch; i++; continue; }
    if (ch === '#') { while (i < code.length && code[i] !== '\n') i++; continue; }
    out += ch; i++;
  }
  const pairs = { ')': '(', ']': '[', '}': '{' }, st = [];
  for (const ch of out) {
    if ('([{'.includes(ch)) st.push(ch);
    else if (pairs[ch]) { if (st.pop() !== pairs[ch]) return false; }
  }
  return st.length === 0 && !q;
}

for (const lang of ['id', 'en']) {
  test('migrate to RStudio: every analysis gives a balanced R script with checks (' + lang + ')', () => {
    P.i18n.setLang(lang); P.fmt.dec = lang === 'id' ? ',' : '.';
    const t = P.i18n.t, cache = {};
    const dsFor = k => k === null ? null : (cache[k || 'H'] = cache[k || 'H'] || sampleDataset(DS_FILES[k]));
    let totalChecks = 0;
    const noCheck = [];
    for (const [name, opts] of Object.entries(SCENARIOS)) {
      const type = opts._type || name, def = P.analysisById(type), o = Object.assign({}, opts);
      def.fields.forEach(f => { if (o[f.key] === null || o[f.key] === undefined) { if (f.def !== undefined) o[f.key] = f.def; } });
      const ds = dsFor(opts._ds), res = def.run(ds, o, t);
      const pkg = P.rexport.build({ t, ds, analyses: [{ inst: { type, options: o, result: res, custom: {} }, n: 1 }] });
      const script = pkg.files.find(f => /\.R$/.test(f.name)).text;
      assert.ok(!/undefined|NaN|\[object Object\]/.test(script), name + ': bad text in script');
      assert.ok(rBalanced(script), name + ': unbalanced brackets in R script');
      assert.ok(!/[^\x00-\x7f]/.test(script), name + ': R script must be pure ASCII (parses in every locale)');
      assert.ok(/tryCatch\(withAutoprint\(\{/.test(script) && /\}, echo = FALSE\), error = \.catat_gagal\)/.test(script), name + ': analysis not wrapped in error handler');
      assert.ok(!/install\.packages\(baru\)/.test(script), name + ': package install without repository');
      assert.ok(/## (Analisis|Analysis) 1\./.test(script), name + ': no section');
      assert.ok(!/(tidak dapat dibuat|could not be generated)/.test(script), name + ': template failed: ' + (script.match(/(tidak dapat dibuat|could not be generated)[^\n]*/) || [''])[0]);
      assert.ok(/(Langkah|Step) 1\.1\./.test(script), name + ': no steps');
      assert.ok(pkg.guide.blocks.length > 10, name + ': short guide');
      if (pkg.nChecks === 0) noCheck.push(name);
      totalChecks += pkg.nChecks;
      if (ds && script.includes('read.csv(')) {
        const csv = pkg.files.find(f => /^data_.*\.csv$/.test(f.name));
        assert.ok(csv && csv.text.split('\n').length >= ds.rows.length + 1, name + ': data csv');
      }
    }
    assert.ok(totalChecks > 150, 'too few automatic checks: ' + totalChecks);
    assert.ok(noCheck.length <= 8, 'sections without checks: ' + noCheck.join(', '));
  });
}

test('free tier: 30-row limit for own data, samples always free, premium unlimited', () => {
  const A = P.account;
  const saved = P.api;
  P.api = { auth: { available: true } };
  A.config = { serverUrl: 'https://example.invalid/exec' };
  try {
    assert.ok(A.enabled());
    const own = { name: 'x', vars: [{ name: 'a', type: 'continuous' }], rows: Array.from({ length: 120 }, (_, i) => [String(i)]) };
    assert.ok(A.limitApplies(own));
    const v = A.limitedView(own);
    assert.strictEqual(v.rows.length, 30); assert.strictEqual(own.rows.length, 120); assert.deepStrictEqual(plain(v.limited), { shown: 30, total: 120 });
    const small = { vars: own.vars, rows: own.rows.slice(0, 30) };
    assert.ok(!A.limitApplies(small), '30 rows are free');
    const s = P.samples.H, p = P.importer.fromMatrix(P.importer.parseCSV(s.csv).rows, true);
    const sample = { name: 'renamed', vars: p.vars, rows: p.rows };
    assert.ok(sample.rows.length > 30 && A.isSample(sample) && !A.limitApplies(sample), 'sample data are free');
    const edited = { vars: p.vars, rows: p.rows.map(r => r.slice()) }; edited.rows[5][1] = '999';
    assert.ok(!A.isSample(edited) && A.limitApplies(edited), 'an edited sample counts as own data');
    localStorage_set(A, { plan: 'premium', premiumUntil: new Date(Date.now() + 864e5).toISOString() });
    assert.ok(A.isPremium() && !A.limitApplies(own));
    localStorage_set(A, { plan: 'premium', premiumUntil: new Date(Date.now() - 864e5).toISOString() });
    assert.ok(!A.isPremium() && A.limitApplies(own), 'expired premium');
  } finally { P.api = saved; A.config = {}; A.logout(); }
});
function localStorage_set(A, u) { A.setSessionForTest(Object.assign({ token: 't', email: 'a@b.c' }, u)); }
