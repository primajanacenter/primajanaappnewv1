/*
 * Primajana Q: minimal Word (.docx) writer, no dependencies.
 *   PJQ.docx.build(report) -> Uint8Array (a .docx file)
 * report = { title, subtitle, creator, lang, footer,
 *   blocks: [ { type: 'heading', text, level: 1|2|3 }   { type: 'bullets', items: [text] }   { type: 'quote', text }
 *             { type: 'para', text, style: 'Normal'|'Note'|'Apa'|'Conclusion'|'Caption', bold, italic }
 *             { type: 'table', caption, cols: [label], aligns: ['left'|'right'], rows: [[text]], boldRows: [index], notes: [text] }
 *             { type: 'image', caption, png: Uint8Array, width: px, height: px } ] }
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';

  // ---------------- ZIP (store, no compression) ----------------
  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function utf8(s) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s);
    var out = [], i, c; s = unescape(encodeURIComponent(s)); for (i = 0; i < s.length; i++) { c = s.charCodeAt(i); out.push(c); } return new Uint8Array(out);
  }
  function zip(files) { // files: [{ name, data: Uint8Array }]
    var parts = [], central = [], offset = 0;
    function u16(v) { return [v & 255, (v >>> 8) & 255]; }
    function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    files.forEach(function (f) {
      var name = utf8(f.name), crc = crc32(f.data), size = f.data.length;
      var local = [].concat([0x50, 0x4b, 0x03, 0x04], u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(size), u32(size), u16(name.length), u16(0));
      parts.push(new Uint8Array(local), name, f.data);
      central.push(new Uint8Array([].concat([0x50, 0x4b, 0x01, 0x02], u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(size), u32(size),
        u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset))), name);
      offset += local.length + name.length + size;
    });
    var cdSize = central.reduce(function (a, b) { return a + b.length; }, 0);
    var endRec = new Uint8Array([].concat([0x50, 0x4b, 0x05, 0x06], u16(0), u16(0), u16(files.length), u16(files.length), u32(cdSize), u32(offset), u16(0)));
    var all = parts.concat(central, [endRec]), len = all.reduce(function (a, b) { return a + b.length; }, 0), out = new Uint8Array(len), pos = 0;
    all.forEach(function (b) { out.set(b, pos); pos += b.length; });
    return out;
  }

  // ---------------- WordprocessingML ----------------
  function x(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function run(text, rpr) {
    var lines = String(text).split('\n'), out = '';
    lines.forEach(function (ln, i) { out += '<w:r>' + (rpr ? '<w:rPr>' + rpr + '</w:rPr>' : '') + (i ? '<w:br/>' : '') + '<w:t xml:space="preserve">' + x(ln) + '</w:t></w:r>'; });
    return out;
  }
  function para(text, opts) {
    opts = opts || {};
    var ppr = (opts.style ? '<w:pStyle w:val="' + opts.style + '"/>' : '') + (opts.keepNext ? '<w:keepNext/>' : '') + (opts.align ? '<w:jc w:val="' + opts.align + '"/>' : '');
    var rpr = (opts.bold ? '<w:b/>' : '') + (opts.italic ? '<w:i/>' : '') + (opts.size ? '<w:sz w:val="' + opts.size + '"/>' : '');
    return '<w:p>' + (ppr ? '<w:pPr>' + ppr + '</w:pPr>' : '') + (opts.runs || run(text, rpr)) + '</w:p>';
  }
  function table(b) {
    var nc = b.cols.length, sz = nc > 8 ? 15 : nc > 6 ? 16 : 18;
    var border = function (side, w) { return '<w:' + side + ' w:val="single" w:sz="' + w + '" w:space="0" w:color="000000"/>'; };
    var cell = function (text, i, hdr, bold, last) {
      var jc = (b.aligns && b.aligns[i] === 'right' && !hdr) ? 'right' : (hdr && b.aligns && b.aligns[i] === 'right' ? 'right' : 'left');
      var tcb = hdr ? '<w:tcBorders>' + border('top', 12) + border('bottom', 6) + '</w:tcBorders>' : (last ? '<w:tcBorders>' + border('bottom', 12) + '</w:tcBorders>' : '');
      return '<w:tc><w:tcPr>' + tcb + '<w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:pStyle w:val="TableText"/><w:jc w:val="' + jc + '"/></w:pPr>' +
        run(text, (hdr || bold ? '<w:b/>' : '') + '<w:sz w:val="' + sz + '"/>') + '</w:p></w:tc>';
    };
    var xml = '';
    if (b.caption) xml += para(b.caption, { style: 'Caption', keepNext: true });
    xml += '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblLayout w:type="autofit"/><w:tblCellMar><w:top w:w="20" w:type="dxa"/><w:left w:w="70" w:type="dxa"/><w:bottom w:w="20" w:type="dxa"/><w:right w:w="70" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>';
    for (var i = 0; i < nc; i++) xml += '<w:gridCol/>';
    xml += '</w:tblGrid>';
    xml += '<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' + b.cols.map(function (c, j) { return cell(c, j, true); }).join('') + '</w:tr>';
    b.rows.forEach(function (r, ri) {
      var bold = (b.boldRows || []).indexOf(ri) >= 0, last = ri === b.rows.length - 1;
      xml += '<w:tr><w:trPr><w:cantSplit/></w:trPr>' + r.map(function (c, j) { return cell(c, j, false, bold, last); }).join('') + '</w:tr>';
    });
    xml += '</w:tbl>';
    (b.notes || []).forEach(function (n) { if (n) xml += para(n, { style: 'Note' }); });
    xml += para('', { style: 'Spacer' });
    return xml;
  }
  function image(b, idx) {
    var maxW = 15.5 * 360000, emuPerPx = 9525, cx = Math.round(b.width * emuPerPx), cy = Math.round(b.height * emuPerPx);
    if (cx > maxW) { cy = Math.round(cy * maxW / cx); cx = maxW; }
    var id = idx + 1, xml = '';
    if (b.caption) xml += para(b.caption, { style: 'Caption', keepNext: true });
    xml += '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="' + id + '" name="Chart ' + id + '"/>' +
      '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic>' +
      '<pic:nvPicPr><pic:cNvPr id="' + id + '" name="chart' + id + '.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdImg' + id + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
      '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
    return xml;
  }

  var STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault>' +
    '<w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr><w:jc w:val="both"/></w:pPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:jc w:val="left"/><w:spacing w:after="60"/></w:pPr><w:rPr><w:b/><w:color w:val="4B32A0"/><w:sz w:val="36"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:pPr><w:jc w:val="left"/><w:spacing w:after="240"/></w:pPr><w:rPr><w:color w:val="6B6480"/><w:sz w:val="20"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:jc w:val="left"/><w:spacing w:before="360" w:after="120"/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="4B32A0"/></w:pBdr><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="4B32A0"/><w:sz w:val="28"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:jc w:val="left"/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:jc w:val="left"/><w:spacing w:before="160" w:after="60"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:b/><w:color w:val="4B32A0"/><w:sz w:val="22"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Caption"><w:name w:val="caption"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:jc w:val="left"/><w:spacing w:before="120" w:after="60"/></w:pPr><w:rPr><w:b/><w:sz w:val="20"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="TableText"><w:name w:val="Table Text"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Note"><w:name w:val="Table Note"/><w:basedOn w:val="Normal"/><w:pPr><w:jc w:val="left"/><w:spacing w:before="40" w:after="40"/></w:pPr><w:rPr><w:i/><w:color w:val="555555"/><w:sz w:val="18"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Spacer"><w:name w:val="Spacer"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="80"/></w:pPr><w:rPr><w:sz w:val="12"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Apa"><w:name w:val="APA Report"/><w:basedOn w:val="Normal"/><w:pPr><w:jc w:val="left"/><w:spacing w:after="40"/><w:ind w:left="200" w:right="200"/><w:shd w:val="clear" w:color="auto" w:fill="F1EDFA"/></w:pPr><w:rPr><w:sz w:val="20"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Conclusion"><w:name w:val="Conclusion"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="80" w:after="120"/><w:pBdr><w:left w:val="single" w:sz="18" w:space="6" w:color="4B32A0"/></w:pBdr><w:ind w:left="200"/></w:pPr><w:rPr><w:b/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:pPr><w:jc w:val="left"/><w:spacing w:before="40" w:after="120" w:line="240" w:lineRule="auto"/><w:ind w:left="120"/><w:shd w:val="clear" w:color="auto" w:fill="F1F4F7"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/><w:sz w:val="17"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Warn"><w:name w:val="Warning"/><w:basedOn w:val="Normal"/><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="FFF4E0"/></w:pPr><w:rPr><w:color w:val="8A4B00"/><w:sz w:val="20"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Bullet"><w:name w:val="List Bullet"/><w:basedOn w:val="Normal"/><w:pPr><w:jc w:val="left"/><w:spacing w:after="40"/><w:ind w:left="360" w:hanging="240"/></w:pPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:jc w:val="left"/><w:spacing w:before="40" w:after="80"/><w:ind w:left="567" w:right="284"/><w:pBdr><w:left w:val="single" w:sz="12" w:space="6" w:color="B9AEDB"/></w:pBdr></w:pPr><w:rPr><w:i/><w:color w:val="3A3350"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Footer"><w:name w:val="footer"/><w:basedOn w:val="Normal"/><w:pPr><w:jc w:val="center"/></w:pPr><w:rPr><w:color w:val="888888"/><w:sz w:val="16"/></w:rPr></w:style>' +
    '</w:styles>';

  function build(report) {
    var body = '', images = [];
    body += para(report.title || 'Primajana Q', { style: 'Title' });
    if (report.subtitle) body += para(report.subtitle, { style: 'Subtitle' });
    (report.blocks || []).forEach(function (b) {
      if (b.type === 'heading') body += para(b.text, { style: 'Heading' + (b.level || 1) });
      else if (b.type === 'para') body += para(b.text, { style: b.style && b.style !== 'Normal' ? b.style : null, bold: b.bold, italic: b.italic });
      else if (b.type === 'table') body += table(b);
      else if (b.type === 'image' && b.png && b.png.length) { body += image(b, images.length); images.push(b.png); }
      else if (b.type === 'bullets') (b.items || []).forEach(function (it) { body += para('• ' + it, { style: 'Bullet' }); });
      else if (b.type === 'quote') body += para(b.text, { style: 'Quote' });
      else if (b.type === 'pagebreak') body += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    });
    var sect = '<w:sectPr><w:footerReference w:type="default" r:id="rIdFooter"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1304" w:bottom="1440" w:left="1588" w:header="709" w:footer="567" w:gutter="0"/></w:sectPr>';
    var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
      'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
      'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>' + body + sect + '</w:body></w:document>';
    var footer = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:pStyle w:val="Footer"/></w:pPr>' +
      run((report.footer || 'Primajana Q') + ', ') + '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>';
    var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '<Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' +
      images.map(function (img, i) { return '<Relationship Id="rIdImg' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/chart' + (i + 1) + '.png"/>'; }).join('') +
      '</Relationships>';
    var now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    var core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" ' +
      'xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + x(report.title) + '</dc:title><dc:creator>' + x(report.creator || 'Primajana Q') + '</dc:creator>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified></cp:coreProperties>';
    var types = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>';
    var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>';
    var files = [
      { name: '[Content_Types].xml', data: utf8(types) }, { name: '_rels/.rels', data: utf8(rootRels) }, { name: 'docProps/core.xml', data: utf8(core) },
      { name: 'word/document.xml', data: utf8(doc) }, { name: 'word/styles.xml', data: utf8(STYLES.replace('id-ID', report.lang === 'en' ? 'en-GB' : 'id-ID')) },
      { name: 'word/footer1.xml', data: utf8(footer) }, { name: 'word/_rels/document.xml.rels', data: utf8(rels) }];
    images.forEach(function (img, i) { files.push({ name: 'word/media/chart' + (i + 1) + '.png', data: img }); });
    return zip(files);
  }

  P.docx = { build: build, zip: zip, crc32: crc32, utf8: utf8 };
})(PJQ);
if (typeof module !== 'undefined' && module.exports) module.exports = PJQ;
