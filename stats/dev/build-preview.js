#!/usr/bin/env node
// Builds dev/preview.html: src/Index.html with every include() inlined and a mock backend,
// so the interface can be opened in a normal browser without Apps Script.
const fs = require('fs');
const path = require('path');
const SRC = path.join(__dirname, '..', 'src');
require('../web/build-samples').build();
let html = fs.readFileSync(path.join(SRC, 'Index.html'), 'utf8');
if (/<\?(?!!=\s*include)/.test(html)) throw new Error('Unsupported template tag in Index.html');
html = html.replace(/<\?!=\s*include\('([A-Za-z0-9_]+)'\);?\s*\?>/g, (m, name) => fs.readFileSync(path.join(SRC, name + '.html'), 'utf8'));

const mock = fs.readFileSync(path.join(__dirname, 'mock-backend.js'), 'utf8');
html = html.replace('<script>document.getElementById', '<script>\n' + mock + '\n</script>\n<script>document.getElementById');
fs.writeFileSync(path.join(__dirname, 'preview.html'), html);
console.log('Wrote dev/preview.html — open it in your browser.');
