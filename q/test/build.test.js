// The website build: one self-contained index.html with every module.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { build } = require('../web/build-web');

test('index.html is built from all sources', () => {
  const html = build(), src = path.join(__dirname, '..', 'src');
  assert.ok(!/<!-- include:/.test(html), 'all includes resolved');
  fs.readdirSync(src).filter(f => /\.js$/.test(f)).forEach(f => {
    const first = fs.readFileSync(path.join(src, f), 'utf8').split('\n').find(l => l.trim() && !/^\s*(\/\*|\*)/.test(l));
    assert.ok(html.includes(first), f + ' included');
  });
  assert.ok(html.includes('<script src="config.js"></script>'));
  assert.ok(html.includes('PJQ.app.boot()'));
  assert.ok(html.includes(require('../package.json').version));
});

test('versions agree', () => {
  const v = require('../package.json').version, about = fs.readFileSync(path.join(__dirname, '..', 'src', 'About.js'), 'utf8');
  assert.ok(about.includes("version: '" + v + "'"));
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'CITATION.cff'), 'utf8').includes('version: "' + v + '"'));
});

test('bilingual UI: every L() call has two non-empty strings', () => {
  const dir = path.join(__dirname, '..', 'src');
  ['App.js', 'Viewer.js', 'Results.js', 'Tools.js', 'UI.js'].forEach(f => {
    const s = fs.readFileSync(path.join(dir, f), 'utf8'), re = /\bL\((['"])((?:\\.|(?!\1).)*)\1\s*,\s*(['"])((?:\\.|(?!\3).)*)\3\)/g;
    let m, n = 0; while ((m = re.exec(s))) { n++; assert.ok(m[2].trim() && m[4].trim(), f + ': ' + m[0].slice(0, 60)); }
    assert.ok(n > 20, f + ' has translations');
  });
});
