// The website file index.html must be rebuilt (npm run build:web) whenever src/ or web/ change.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { build } = require('../web/build-web.js');

test('index.html is up to date with src/ and web/', () => {
  const current = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(current === build(), 'index.html is stale — run: npm run build:web');
});
