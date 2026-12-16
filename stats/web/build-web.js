#!/usr/bin/env node
// Builds the stand-alone website: stats/index.html (one self-contained file) from src/ + web/backend-web.js.
// The page reads its settings from config.js next to it (Google Client ID).
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const version = require(path.join(ROOT, 'package.json')).version;

function build() {
  require('./build-samples').build();
let html = fs.readFileSync(path.join(SRC, 'Index.html'), 'utf8');
if (/<\?(?!!=\s*include)/.test(html)) throw new Error('Unsupported template tag in Index.html');
html = html.replace(/<\?!=\s*include\('([A-Za-z0-9_]+)'\);?\s*\?>/g, (m, name) => fs.readFileSync(path.join(SRC, name + '.html'), 'utf8'));


const favicon = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="31" fill="#0b7a75"/><path d="M9 33H19L23 25L28 41L34 16L39 36L42 30H55" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>');
const head = [
  '<meta name="description" content="Primajana Stats — aplikasi statistik gratis untuk penelitian kesehatan: uji t, ANOVA, chi-square, OR/RR, uji diagnostik, ROC, regresi, Kaplan-Meier. Bahasa Indonesia & English.">',
  '<meta property="og:title" content="Primajana Stats">',
  '<meta property="og:description" content="Analisis statistik untuk penelitian kesehatan · Statistical analysis for health research">',
  '<meta name="theme-color" content="#0b7a75">',
  '<link rel="icon" href="' + favicon + '">',
  '<meta name="generator" content="Primajana Stats ' + version + '">'
].join('\n  ');
html = html.replace('<base target="_top">', head);

const backend = fs.readFileSync(path.join(__dirname, 'backend-web.js'), 'utf8');
const inject = '<script src="config.js"></script>\n<script>\nwindow.PRIMAJANA_CONFIG = window.PRIMAJANA_CONFIG || {};\nwindow.PRIMAJANA_CONFIG.version = window.PRIMAJANA_CONFIG.version || ' + JSON.stringify(version) + ';\n' + backend + '\n</script>\n';
html = html.replace('<script>document.getElementById', inject + '<script>document.getElementById');
html = '<!-- Built by web/build-web.js from src/ — edit the sources, then run: npm run build:web -->\n' + html;
return html;
}
module.exports = { build };
if (require.main === module) {
  const html = build();
  fs.writeFileSync(path.join(ROOT, 'index.html'), html);
  console.log('Wrote index.html (' + Math.round(html.length / 1024) + ' KB)');
}
