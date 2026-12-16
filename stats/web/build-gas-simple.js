#!/usr/bin/env node
// Builds apps-script-sederhana/: the Apps Script version as only 3 files to copy-paste
//   appsscript.json, Kode.gs (Code.js + Db.js) and Index.html (all HTML files inlined).
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'apps-script-sederhana');

function build() {
  require('./build-samples').build();
  let html = fs.readFileSync(path.join(SRC, 'Index.html'), 'utf8');
  if (/<\?(?!!=\s*include)/.test(html)) throw new Error('Unsupported template tag in Index.html');
  html = html.replace(/<\?!=\s*include\('([A-Za-z0-9_]+)'\);?\s*\?>/g, (m, name) => fs.readFileSync(path.join(SRC, name + '.html'), 'utf8'));
  html = '<!-- Primajana Stats — versi Apps Script satu berkas. Dibuat otomatis oleh web/build-gas-simple.js dari folder src/. -->\n' + html;
  let code = fs.readFileSync(path.join(SRC, 'Code.js'), 'utf8');
  // Index.html is already complete, so it is served as plain HTML (not as a template)
  code = code.replace(/function doGet\(\) \{[\s\S]*?\n\}/, [
    'function doGet() {',
    "  return HtmlService.createHtmlOutputFromFile('Index')",
    '    .setTitle(APP_NAME)',
    "    .addMetaTag('viewport', 'width=device-width, initial-scale=1')",
    '    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);',
    '}'].join('\n'));
  code = code.replace(/\/\*\* Inline another project file[\s\S]*?\n\}\n/, '');
  const gs = '/**\n * Primajana Stats — Kode.gs (versi sederhana: Code.js + Db.js digabung).\n * Dibuat otomatis oleh web/build-gas-simple.js dari folder src/.\n */\n\n' +
    code + '\n\n' + fs.readFileSync(path.join(SRC, 'Db.js'), 'utf8');
  return { html, gs, manifest: fs.readFileSync(path.join(SRC, 'appsscript.json'), 'utf8') };
}
module.exports = { build };
if (require.main === module) {
  const b = build();
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'Index.html'), b.html);
  fs.writeFileSync(path.join(OUT, 'Kode.gs'), b.gs);
  fs.writeFileSync(path.join(OUT, 'appsscript.json'), b.manifest);
  console.log('Wrote apps-script-sederhana/ (Index.html ' + Math.round(b.html.length / 1024) + ' KB, Kode.gs ' + Math.round(b.gs.length / 1024) + ' KB)');
}
