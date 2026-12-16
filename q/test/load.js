// Loads the non-DOM modules of Primajana Q into one shared PJQ namespace for the tests (deflate via zlib).
const path = require('path');
const zlib = require('zlib');
const SRC = path.join(__dirname, '..', 'src');
let P = null;
module.exports = function load() {
  if (P) return P;
  require('../web/build-samples').build();
  ['Core', 'Text', 'Analysis', 'Zip', 'Import', 'Qdpx', 'Docx', 'Viz', 'Queries', 'Guide', 'About', 'Account', 'Samples', 'AI', 'Report', 'RExport']
    .forEach(n => require(path.join(SRC, n + '.js')));
  P = globalThis.PJQ;
  P.zip.inflateRaw = u => Promise.resolve(new Uint8Array(zlib.inflateRawSync(u)));
  P.zip.deflateRaw = u => Promise.resolve(new Uint8Array(zlib.deflateRawSync(u)));
  return P;
};
