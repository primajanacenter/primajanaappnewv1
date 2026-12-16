// Loads a <script> block from an Apps Script .html file into Node.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadHtmlScripts(files, ctx) {
  ctx = ctx || {};
  ctx.module = { exports: {} };
  ctx.console = console;
  vm.createContext(ctx);
  for (const f of files) {
    const html = fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
    const m = html.match(/<script>([\s\S]*?)<\/script>/);
    if (!m) throw new Error('no <script> in ' + f);
    vm.runInContext(m[1], ctx, { filename: f });
  }
  return ctx;
}
module.exports = { loadHtmlScripts };
