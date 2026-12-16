#!/usr/bin/env node
// Builds the stand-alone website q/index.html (one self-contained file) from src/ + web/backend-web.js.
// The page reads its settings from config.js next to it (Google Client ID, server URL, free-plan limits).
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const version = require(path.join(ROOT, 'package.json')).version;

function build() {
  require('./build-samples').build();
  let html = fs.readFileSync(path.join(SRC, 'Index.html'), 'utf8');
  html = html.replace(/<!-- include:([A-Za-z0-9_.]+) -->/g, (m, name) => {
    const code = fs.readFileSync(path.join(SRC, name), 'utf8');
    if (/\.css$/.test(name)) return code;
    if (/<\/script/i.test(code)) throw new Error(name + ' contains </script>');
    return '<script>\n' + code + '\n</script>';
  });
  const favicon = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="31" fill="#5b3fb5"/><circle cx="29" cy="29" r="15" fill="none" stroke="#fff" stroke-width="5"/><path d="M39.5 39.5L49 49" stroke="#fff" stroke-width="5.5" stroke-linecap="round"/></svg>');
  const head = [
    '<meta name="description" content="Primajana Q — aplikasi analisis data kualitatif untuk penelitian kesehatan: coding, kueri, matriks, reliabilitas antar-coder, visualisasi, laporan COREQ, REFI-QDA. Bahasa Indonesia & English.">',
    '<meta property="og:title" content="Primajana Q">',
    '<meta property="og:description" content="Analisis data kualitatif untuk penelitian kesehatan · Qualitative data analysis for health research">',
    '<meta name="theme-color" content="#231a3c">',
    '<link rel="icon" href="' + favicon + '">',
    '<meta name="generator" content="Primajana Q ' + version + '">'
  ].join('\n  ');
  html = html.replace('<!-- head -->', head);
  const backend = fs.readFileSync(path.join(__dirname, 'backend-web.js'), 'utf8');
  html = html.replace('<!-- backend -->', '<script src="config.js"></script>\n<script>\nwindow.PRIMAJANA_CONFIG = window.PRIMAJANA_CONFIG || {};\nwindow.PRIMAJANA_CONFIG.version = ' + JSON.stringify(version) + ';\n' + backend + '\n</script>');
  html = '<!-- Built by web/build-web.js from src/ — edit the sources, then run: npm run build -->\n' + html;
  return html;
}
module.exports = { build };
if (require.main === module) {
  const html = build();
  fs.writeFileSync(path.join(ROOT, 'index.html'), html);
  console.log('Wrote index.html (' + Math.round(html.length / 1024) + ' KB)');
}
