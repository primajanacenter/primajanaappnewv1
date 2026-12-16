// Validation log: when PJS_VALIDATION=1, every numeric comparison with a reference value is recorded
// (largest relative difference per test) and merged into test/validation.json. Used by test/make_validation.js.
const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, 'validation.json');
const log = {};
let cur = null, file = null;
function wrap(test, fileName) {
  file = fileName;
  return (name, fn) => test(name, (...args) => { cur = name; return fn(...args); });
}
function record(actual, expected) {
  if (!process.env.PJS_VALIDATION || !isFinite(actual) || !isFinite(expected)) return;
  const key = file + '|' + cur, e = Math.abs(actual - expected) / Math.max(1, Math.abs(expected));
  const r = log[key] || (log[key] = { file, test: cur, n: 0, max: 0 });
  r.n++; if (e > r.max) r.max = e;
}
process.on('exit', () => {
  if (!process.env.PJS_VALIDATION || !Object.keys(log).length) return;
  let all = {};
  try { all = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { all = {}; }
  Object.keys(all).forEach(k => { if (all[k].file === file) delete all[k]; });
  Object.assign(all, log);
  fs.writeFileSync(FILE, JSON.stringify(all, null, 1));
});
module.exports = { wrap, record };
