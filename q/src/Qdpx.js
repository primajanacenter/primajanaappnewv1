/*
 * Primajana Q: REFI-QDA Project exchange (.qdpx, standard 1.5) — export and import.
 * Exchanges projects with NVivo, ATLAS.ti, MAXQDA, QDA Miner, Quirkos, Transana and others.
 *   PJQ.qdpx.exportProject(project, getBlob(key) -> Promise<Uint8Array|null>) -> Promise<Uint8Array>
 *   PJQ.qdpx.importProject(Uint8Array) -> Promise<{ project, blobs: { key: { data, mime } }, warnings }>
 * Text positions in REFI-QDA count Unicode characters (code points); they are converted from/to UTF-16 indices.
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  var NS = 'urn:QDA-XML:project:1.0';

  // ------------------------------------------------------------------ tiny XML parser
  function parseXML(xml) {
    var root = { tag: '#root', attrs: {}, children: [], text: '' }, stack = [root], re = /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<\/([\w:.-]+)\s*>|<([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g, m;
    while ((m = re.exec(xml))) {
      var top = stack[stack.length - 1];
      if (m[1] !== undefined) top.text += m[1];
      else if (m[2]) { stack.pop(); }
      else if (m[3]) {
        var el = { tag: m[3].replace(/^\w+:/, ''), attrs: {}, children: [], text: '' };
        m[4].replace(/([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g, function (a, k, v, d, s) { el.attrs[k.replace(/^\w+:(?=\w)/, function (x) { return x === 'xml:' ? x : ''; })] = unesc(d !== undefined ? d : s); return ''; });
        top.children.push(el);
        if (!m[5]) stack.push(el);
      } else if (m[6] !== undefined) top.text += unesc(m[6]);
    }
    return root.children[0] || null;
  }
  function unesc(s) { return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, function (m, d) { return String.fromCodePoint(+d); }).replace(/&#x([0-9a-f]+);/gi, function (m, h) { return String.fromCodePoint(parseInt(h, 16)); }).replace(/&amp;/g, '&'); }
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function kids(el, tag) { return el ? el.children.filter(function (c) { return c.tag === tag; }) : []; }
  function kid(el, tag) { return kids(el, tag)[0] || null; }
  function txt(el) { return el ? el.text : ''; }

  // ------------------------------------------------------------------ helpers
  // deterministic UUID-like GUID from an internal id (stable across exports)
  function guid(id) {
    var h1 = 0x811c9dc5, h2 = 0x01000193, h3 = 0x9e3779b9, h4 = 0x85ebca6b, s = String(id);
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 ^ c, 2246822519) >>> 0; h3 = Math.imul(h3 ^ c, 3266489917) >>> 0; h4 = Math.imul(h4 ^ c, 668265263) >>> 0; }
    var hex = [h1, h2, h3, h4].map(function (x) { return ('00000000' + x.toString(16)).slice(-8); }).join('');
    return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-4' + hex.slice(13, 16) + '-' + ((parseInt(hex[16], 16) & 3) | 8).toString(16) + hex.slice(17, 20) + '-' + hex.slice(20, 32);
  }
  // UTF-16 index <-> code point index
  function cpIndex(str, i) { var n = 0; for (var k = 0; k < i && k < str.length; k++) { var c = str.charCodeAt(k); if (c >= 0xD800 && c <= 0xDBFF) k++; n++; } return n; }
  function u16Index(str, cp) { var n = 0, k = 0; while (k < str.length && n < cp) { var c = str.charCodeAt(k); k += (c >= 0xD800 && c <= 0xDBFF) ? 2 : 1; n++; } return k; }
  function iso(t) { return new Date(t || Date.now()).toISOString().replace(/\.\d+Z$/, 'Z'); }
  function color(c) { return /^#[0-9a-f]{6}$/i.test(c || '') ? c.toUpperCase() : '#6D4FC2'; }
  var MIME_EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'application/pdf': 'pdf', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/webm': 'webm', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'video/ogg': 'ogv' };

  // ------------------------------------------------------------------ export
  function exportProject(p, getBlob, meta) {
    meta = meta || {};
    var C = P.core, files = [], userGuid = {}, x = '';
    p.coders.forEach(function (u) { userGuid[u.id] = guid('user:' + u.id); });
    var defUser = userGuid[p.currentCoder] || guid('user:x');
    function by(c) { return ' creatingUser="' + (userGuid[c] || defUser) + '"'; }
    x += '<?xml version="1.0" encoding="utf-8"?>\n';
    x += '<Project xmlns="' + NS + '" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" name="' + esc(p.name) + '" origin="' + esc(meta.origin || 'Primajana Q') + '" creatingUserGUID="' + defUser + '" creationDateTime="' + iso(p.createdAt) + '" modifiedDateTime="' + iso(p.updatedAt) + '">\n';
    x += '<Users>' + p.coders.map(function (u) { return '<User guid="' + userGuid[u.id] + '" name="' + esc(u.name) + '"/>'; }).join('') + '</Users>\n';
    // codebook
    function codeXml(parent) {
      return C.children(p.codes, parent).map(function (c) {
        return '<Code guid="' + guid(c.id) + '" name="' + esc(c.name) + '" isCodable="true" color="' + color(c.color) + '">' + (c.desc ? '<Description>' + esc(c.desc) + '</Description>' : '') + codeXml(c.id) + '</Code>';
      }).join('');
    }
    x += '<CodeBook><Codes>' + codeXml('') + '</Codes></CodeBook>\n';
    // variables
    var attrs = C.allAttrs(p);
    if (attrs.length) x += '<Variables>' + attrs.map(function (a) { return '<Variable guid="' + guid(a.id) + '" name="' + esc(a.name) + '" typeOfVariable="' + (a.type === 'number' ? 'Float' : a.type === 'date' ? 'Date' : a.type === 'bool' ? 'Boolean' : 'Text') + '"/>'; }).join('') + '</Variables>\n';
    // selections per source, built first so cases can refer to them
    var selXml = {}, caseSel = {}, caseSrc = {};
    p.sources.forEach(function (s) { selXml[s.id] = ''; });
    function codingXml(c) { return '<Coding guid="' + guid('cd:' + c.id) + '"' + by(c.coder) + ' creationDateTime="' + iso(c.at) + '"><CodeRef targetGUID="' + guid(c.code) + '"/></Coding>'; }
    var noteXml = '';
    // text codings grouped by identical span
    p.sources.forEach(function (s) {
      var spans = {}, regions = [], times = [];
      p.codings.forEach(function (c) {
        if (c.src !== s.id || c.ai) return;
        if (c.kind === 'case') {
          (caseSrc[c.code] = caseSrc[c.code] || {})[s.id] = 1;
          if (c.s !== undefined && !(c.s === 0 && c.e >= s.text.length)) { var key = c.s + ':' + c.e; (spans[key] = spans[key] || { s: c.s, e: c.e, codings: [], cases: [] }).cases.push(c.code); }
          return;
        }
        if (c.r) regions.push(c); else if (c.t0 !== undefined) times.push(c);
        else { var k = c.s + ':' + c.e; (spans[k] = spans[k] || { s: c.s, e: c.e, codings: [], cases: [] }).codings.push(c); }
      });
      p.annotations.forEach(function (a) { if (a.src !== s.id) return; var k = a.s + ':' + a.e; var sp = spans[k] = spans[k] || { s: a.s, e: a.e, codings: [], cases: [] }; (sp.notes = sp.notes || []).push(a); });
      var out = '';
      Object.keys(spans).forEach(function (k) {
        var sp = spans[k], g = guid('sel:' + s.id + ':' + k);
        out += '<PlainTextSelection guid="' + g + '" name="' + esc(s.text.slice(sp.s, Math.min(sp.e, sp.s + 60))) + '" startPosition="' + cpIndex(s.text, sp.s) + '" endPosition="' + cpIndex(s.text, sp.e) + '"' + by(p.currentCoder) + ' creationDateTime="' + iso(p.createdAt) + '">' +
          sp.codings.map(codingXml).join('') + (sp.notes || []).map(function (a) { var ng = guid('note:' + a.id); noteXml += '<Note guid="' + ng + '" name="' + esc((s.name + ' ' + k).slice(0, 80)) + '"' + by(a.coder) + ' creationDateTime="' + iso(a.at) + '"><PlainTextContent>' + esc(a.text) + '</PlainTextContent></Note>'; return '<NoteRef targetGUID="' + ng + '"/>'; }).join('') + '</PlainTextSelection>';
        sp.cases.forEach(function (cid) { (caseSel[cid] = caseSel[cid] || []).push(g); });
      });
      selXml[s.id] = { text: out, regions: regions, times: times };
    });
    // sources
    var srcXml = '', chain = Promise.resolve();
    p.sources.forEach(function (s) {
      chain = chain.then(function () {
        var g = guid(s.id), sel = selXml[s.id], txtPath = g + '.txt', desc = s.desc ? '<Description>' + esc(s.desc) + '</Description>' : '';
        var memoRefs = p.memos.filter(function (m) { return m.linked && m.linked.type === 'source' && m.linked.id === s.id; }).map(function (m) { return '<NoteRef targetGUID="' + guid(m.id) + '"/>'; }).join('');
        var blobP = s.blob && getBlob ? Promise.resolve(getBlob(s.blob)).catch(function () { return null; }) : Promise.resolve(null);
        return blobP.then(function (blob) {
          var bext = MIME_EXT[s.mime] || (s.mime || '').split('/')[1] || 'bin', bpath = g + '.' + bext, hasBlob = blob && blob.length;
          if (hasBlob) files.push({ name: 'Sources/' + bpath, data: blob });
          if (s.kind === 'image' && hasBlob) {
            var W = s.width || 1000, H = s.height || 1000;
            srcXml += '<PictureSource guid="' + g + '" name="' + esc(s.name) + '" path="internal://' + bpath + '"' + by(p.currentCoder) + '>' + desc +
              sel.regions.map(function (c) { return '<PictureSelection guid="' + guid('ps:' + c.id) + '" firstX="' + Math.round(c.r.x * W) + '" firstY="' + Math.round(c.r.y * H) + '" secondX="' + Math.round((c.r.x + c.r.w) * W) + '" secondY="' + Math.round((c.r.y + c.r.h) * H) + '"' + by(c.coder) + '>' + codingXml(c) + '</PictureSelection>'; }).join('') + memoRefs + '</PictureSource>';
            if (s.text) files.push({ name: 'Sources/' + txtPath, data: s.text });
          } else if (s.kind === 'media' && hasBlob) {
            var tag = /^video/.test(s.mime) ? 'Video' : 'Audio';
            files.push({ name: 'Sources/' + txtPath, data: s.text || '' });
            var sync = (s.segments || []).map(function (sg, i) { return '<SyncPoint guid="' + guid('sp:' + s.id + ':' + i) + '" timeStamp="' + Math.round(sg.t0 * 1000) + '" position="' + cpIndex(s.text, sg.s) + '"/>'; }).join('');
            srcXml += '<' + tag + 'Source guid="' + g + '" name="' + esc(s.name) + '" path="internal://' + bpath + '"' + by(p.currentCoder) + '>' + desc +
              '<Transcript guid="' + guid('tr:' + s.id) + '" name="' + esc(s.name) + '" plainTextPath="internal://' + txtPath + '"' + by(p.currentCoder) + '>' + sync + sel.text + '</Transcript>' +
              sel.times.map(function (c) { return '<' + tag + 'Selection guid="' + guid('ts:' + c.id) + '" begin="' + Math.round(c.t0 * 1000) + '" end="' + Math.round(c.t1 * 1000) + '"' + by(c.coder) + '>' + codingXml(c) + '</' + tag + 'Selection>'; }).join('') + memoRefs + '</' + tag + 'Source>';
          } else if (s.kind === 'pdf' && hasBlob) {
            files.push({ name: 'Sources/' + txtPath, data: s.text || '' });
            var ps = s.pageSizes || [];
            srcXml += '<PDFSource guid="' + g + '" name="' + esc(s.name) + '" path="internal://' + bpath + '"' + by(p.currentCoder) + '>' + desc +
              sel.regions.filter(function (c) { return ps[c.r.page]; }).map(function (c) { var W = ps[c.r.page][0], H = ps[c.r.page][1]; return '<PDFSelection guid="' + guid('pd:' + c.id) + '" page="' + (c.r.page + 1) + '" firstX="' + Math.round(c.r.x * W) + '" firstY="' + Math.round((1 - c.r.y) * H) + '" secondX="' + Math.round((c.r.x + c.r.w) * W) + '" secondY="' + Math.round((1 - c.r.y - c.r.h) * H) + '"' + by(c.coder) + '>' + codingXml(c) + '</PDFSelection>'; }).join('') +
              '<Representation guid="' + guid('rp:' + s.id) + '" name="' + esc(s.name) + '" plainTextPath="internal://' + txtPath + '"' + by(p.currentCoder) + '>' + sel.text + '</Representation>' + memoRefs + '</PDFSource>';
          } else {
            files.push({ name: 'Sources/' + txtPath, data: s.text || '' });
            srcXml += '<TextSource guid="' + g + '" name="' + esc(s.name) + '" plainTextPath="internal://' + txtPath + '"' + by(p.currentCoder) + ' creationDateTime="' + iso(s.createdAt) + '">' + desc + sel.text + memoRefs + '</TextSource>';
          }
        });
      });
    });
    return chain.then(function () {
      if (p.cases.length) {
        x += '<Cases>' + p.cases.map(function (k) {
          var vv = Object.keys(k.attrs || {}).filter(function (a) { return C.attrById(p, a) && k.attrs[a] !== '' && k.attrs[a] !== undefined; }).map(function (a) {
            var at = C.attrById(p, a), v = k.attrs[a], el = at.type === 'number' ? 'FloatValue' : at.type === 'date' ? 'DateValue' : at.type === 'bool' ? 'BooleanValue' : 'TextValue';
            return '<VariableValue><VariableRef targetGUID="' + guid(a) + '"/><' + el + '>' + esc(String(v).replace(',', '.')) + '</' + el + '></VariableValue>';
          }).join('');
          var whole = Object.keys(caseSrc[k.id] || {}), partialSrc = {};
          p.codings.forEach(function (c) { if (c.kind === 'case' && c.code === k.id && c.s !== undefined) { var s = C.byId(p.sources, c.src); if (s && !(c.s === 0 && c.e >= s.text.length)) partialSrc[c.src] = 1; } });
          return '<Case guid="' + guid(k.id) + '" name="' + esc(k.name) + '">' + (k.desc ? '<Description>' + esc(k.desc) + '</Description>' : '') + vv +
            whole.filter(function (sid) { return !partialSrc[sid]; }).map(function (sid) { return '<SourceRef targetGUID="' + guid(sid) + '"/>'; }).join('') +
            (caseSel[k.id] || []).map(function (g) { return '<SelectionRef targetGUID="' + g + '"/>'; }).join('') + '</Case>';
        }).join('') + '</Cases>\n';
      }
      x += '<Sources>' + srcXml + '</Sources>\n';
      var notes = p.memos.map(function (m) { return '<Note guid="' + guid(m.id) + '" name="' + esc(m.name) + '"' + by(p.currentCoder) + ' creationDateTime="' + iso(m.createdAt) + '" modifiedDateTime="' + iso(m.updatedAt) + '"><PlainTextContent>' + esc(m.text) + '</PlainTextContent></Note>'; }).join('') + noteXml;
      if (notes) x += '<Notes>' + notes + '</Notes>\n';
      var linkable = function (ref) { return ref && /^(source|code|case|memo)$/.test(ref.type); };
      var links = p.relations.filter(function (r) { return linkable(r.from) && linkable(r.to); }).map(function (r) {
        return '<Link guid="' + guid(r.id) + '" name="' + esc(r.label) + '" direction="' + (r.dir === '<->' ? 'Bidirectional' : r.dir === '-' ? 'Associative' : 'OneWay') + '" originGUID="' + guid(r.from.id) + '" targetGUID="' + guid(r.to.id) + '"/>';
      });
      if (links.length) x += '<Links>' + links.join('') + '</Links>\n';
      if (p.sets.length) x += '<Sets>' + p.sets.map(function (st) {
        return '<Set guid="' + guid(st.id) + '" name="' + esc(st.name) + '">' + st.items.map(function (it) { return it.type === 'source' ? '<MemberSource targetGUID="' + guid(it.id) + '"/>' : it.type === 'code' ? '<MemberCode targetGUID="' + guid(it.id) + '"/>' : it.type === 'memo' ? '<MemberNote targetGUID="' + guid(it.id) + '"/>' : ''; }).join('') + '</Set>';
      }).join('') + '</Sets>\n';
      if (p.description) x += '<Description>' + esc(p.description) + '</Description>\n';
      x += '</Project>\n';
      files.unshift({ name: 'project.qde', data: x });
      return P.zip.writeDeflated ? P.zip.writeDeflated(files) : P.zip.write(files);
    });
  }

  // ------------------------------------------------------------------ import
  function importProject(u8) {
    var C = P.core;
    return P.zip.read(u8).then(function (files) {
      var qdeName = Object.keys(files).filter(function (n) { return /\.qde$/i.test(n); })[0];
      if (!qdeName) throw new Error('QDPX_INVALID');
      var root = parseXML(P.zip.text(files[qdeName])); if (!root || root.tag !== 'Project') throw new Error('QDPX_INVALID');
      var p = C.newProject(root.attrs.name || 'Proyek QDPX'), map = {}, warnings = [], blobs = {};
      p.coders = [];
      kids(kid(root, 'Users'), 'User').forEach(function (u) { var c = C.addCoder(p, u.attrs.name || 'Pengguna'); map[u.attrs.guid] = c.id; });
      if (!p.coders.length) C.addCoder(p, 'Peneliti 1');
      p.currentCoder = map[root.attrs.creatingUserGUID] || p.coders[0].id;
      function user(el) { return map[el.attrs.creatingUser] || p.currentCoder; }
      function walk(el, parent) { kids(el, 'Code').forEach(function (c) { var nc = C.addCode(p, c.attrs.name || 'Kode', parent, { color: c.attrs.color, desc: txt(kid(c, 'Description')) }); map[c.attrs.guid] = nc.id; walk(c, nc.id); }); }
      walk(kid(kid(root, 'CodeBook'), 'Codes'), '');
      var vars = kids(kid(root, 'Variables'), 'Variable');
      var cls = vars.length ? C.addClassification(p, 'Atribut', vars.map(function (v) { return { name: v.attrs.name, type: /Integer|Float/.test(v.attrs.typeOfVariable) ? 'number' : /Date/.test(v.attrs.typeOfVariable) ? 'date' : /Boolean/.test(v.attrs.typeOfVariable) ? 'bool' : 'text' }; })) : null;
      vars.forEach(function (v, i) { map[v.attrs.guid] = cls.attrs[i].id; });
      function fileOf(path) { if (!path) return null; var n = String(path).replace(/^internal:\/\//, 'Sources/').replace(/^relative:\/\//, 'Sources/'); return files[n] || files[n.replace(/^Sources\//, 'sources/')] || null; }
      var selMap = {}, notesWanted = [];
      function readSelections(el, src) {
        kids(el, 'PlainTextSelection').forEach(function (sel) {
          var s = u16Index(src.text, +sel.attrs.startPosition || 0), e = u16Index(src.text, +sel.attrs.endPosition || 0);
          selMap[sel.attrs.guid] = { src: src.id, s: s, e: e };
          kids(sel, 'Coding').forEach(function (cd) { var cr = kid(cd, 'CodeRef'); if (cr && map[cr.attrs.targetGUID]) C.code(p, { code: map[cr.attrs.targetGUID], src: src.id, s: s, e: e, coder: user(cd) }); });
          kids(sel, 'NoteRef').forEach(function (nr) { notesWanted.push({ guid: nr.attrs.targetGUID, src: src.id, s: s, e: e }); });
        });
      }
      function addBlob(src, path, mime) {
        var data = fileOf(path); if (!data) { warnings.push('missing:' + path); return; }
        var key = 'b_' + src.id; blobs[key] = { data: data, mime: mime }; src.blob = key; src.mime = mime;
      }
      function mimeOf(path, fallback) { var e = (String(path).match(/\.([a-z0-9]+)$/i) || [])[1] || ''; e = e.toLowerCase(); for (var k in MIME_EXT) if (MIME_EXT[k] === e) return k; return fallback; }
      kid(root, 'Sources') && kid(root, 'Sources').children.forEach(function (el) {
        var name = el.attrs.name || 'Sumber', desc = txt(kid(el, 'Description')), src;
        if (el.tag === 'TextSource') {
          var t = el.attrs.plainTextPath ? fileOf(el.attrs.plainTextPath) : null, text = t ? P.zip.text(t) : txt(kid(el, 'PlainTextContent'));
          src = C.addSource(p, { name: name, kind: 'text', text: text.replace(/\r\n?/g, '\n'), desc: desc });
          if (text.indexOf('\r') >= 0) warnings.push('crlf:' + name);
          readSelections(el, src);
        } else if (el.tag === 'PDFSource') {
          var rep = kid(el, 'Representation'), rt = rep && fileOf(rep.attrs.plainTextPath);
          src = C.addSource(p, { name: name, kind: 'pdf', text: rt ? P.zip.text(rt) : '', desc: desc });
          addBlob(src, el.attrs.path, 'application/pdf');
          if (rep) readSelections(rep, src);
          if (kids(el, 'PDFSelection').length) warnings.push('pdfregions:' + name);
        } else if (el.tag === 'PictureSource') {
          src = C.addSource(p, { name: name, kind: 'image', text: '', desc: desc });
          addBlob(src, el.attrs.path, mimeOf(el.attrs.path, 'image/png'));
          src.pendingRegions = kids(el, 'PictureSelection').map(function (ps) { var cd = kid(ps, 'Coding'), cr = cd && kid(cd, 'CodeRef'); return { x1: +ps.attrs.firstX, y1: +ps.attrs.firstY, x2: +ps.attrs.secondX, y2: +ps.attrs.secondY, code: cr && map[cr.attrs.targetGUID], coder: cd ? user(cd) : '' }; }).filter(function (r) { return r.code; });
        } else if (el.tag === 'AudioSource' || el.tag === 'VideoSource') {
          var tr = kid(el, 'Transcript'), tt = tr && fileOf(tr.attrs.plainTextPath), ttext = tt ? P.zip.text(tt).replace(/\r\n?/g, '\n') : '';
          src = C.addSource(p, { name: name, kind: 'media', text: ttext, desc: desc });
          addBlob(src, el.attrs.path, mimeOf(el.attrs.path, el.tag === 'VideoSource' ? 'video/mp4' : 'audio/mpeg'));
          if (tr) {
            var sp = kids(tr, 'SyncPoint').map(function (x) { return { t: (+x.attrs.timeStamp || 0) / 1000, pos: u16Index(ttext, +x.attrs.position || 0) }; }).sort(function (a, b) { return a.pos - b.pos; });
            src.segments = sp.map(function (x, i) { var e = i + 1 < sp.length ? sp[i + 1].pos : ttext.length; return { s: x.pos, e: Math.max(x.pos, e - (ttext[e - 1] === '\n' ? 1 : 0)), t0: x.t, t1: i + 1 < sp.length ? sp[i + 1].t : x.t, speaker: '' }; }).filter(function (g) { return g.e > g.s; });
            readSelections(tr, src);
          }
          kids(el, el.tag === 'AudioSource' ? 'AudioSelection' : 'VideoSelection').forEach(function (ts) {
            kids(ts, 'Coding').forEach(function (cd) { var cr = kid(cd, 'CodeRef'); if (cr && map[cr.attrs.targetGUID]) C.code(p, { code: map[cr.attrs.targetGUID], src: src.id, t0: (+ts.attrs.begin || 0) / 1000, t1: (+ts.attrs.end || 0) / 1000, coder: user(cd) }); });
          });
        } else return;
        map[el.attrs.guid] = src.id;
        kids(el, 'NoteRef').forEach(function (nr) { notesWanted.push({ guid: nr.attrs.targetGUID, link: { type: 'source', id: src.id } }); });
      });
      kids(kid(root, 'Cases'), 'Case').forEach(function (k) {
        var attrs = {};
        kids(k, 'VariableValue').forEach(function (vv) { var r = kid(vv, 'VariableRef'), val = vv.children.filter(function (c) { return /Value$/.test(c.tag); })[0]; if (r && map[r.attrs.targetGUID] && val) attrs[map[r.attrs.targetGUID]] = val.text; });
        var nk = C.addCase(p, k.attrs.name || 'Kasus', cls ? cls.id : '', attrs); nk.desc = txt(kid(k, 'Description')); map[k.attrs.guid] = nk.id;
        kids(k, 'SourceRef').forEach(function (sr) { if (map[sr.attrs.targetGUID]) C.assignCase(p, map[sr.attrs.targetGUID], nk.id); });
        kids(k, 'SelectionRef').forEach(function (sr) { var sel = selMap[sr.attrs.targetGUID]; if (sel && sel.e > sel.s) C.code(p, { kind: 'case', code: nk.id, src: sel.src, s: sel.s, e: sel.e, coder: '' }); });
      });
      var notes = {}; kids(kid(root, 'Notes'), 'Note').forEach(function (n) {
        var t = kid(n, 'PlainTextContent') ? txt(kid(n, 'PlainTextContent')) : (n.attrs.plainTextPath && fileOf(n.attrs.plainTextPath) ? P.zip.text(fileOf(n.attrs.plainTextPath)) : '');
        notes[n.attrs.guid] = { name: n.attrs.name || 'Memo', text: t };
      });
      var used = {};
      notesWanted.forEach(function (w) {
        var n = notes[w.guid]; if (!n) return; used[w.guid] = 1;
        if (w.link) { var m = C.addMemo(p, n.name, n.text, w.link); map[w.guid] = m.id; }
        else C.addAnnotation(p, w.src, w.s, w.e, n.text);
      });
      Object.keys(notes).forEach(function (g) { if (!used[g]) { var m = C.addMemo(p, notes[g].name, notes[g].text); map[g] = m.id; } });
      function refOf(g) {
        var id = map[g]; if (!id) return null;
        return { type: C.byId(p.sources, id) ? 'source' : C.byId(p.codes, id) ? 'code' : C.byId(p.cases, id) ? 'case' : C.byId(p.memos, id) ? 'memo' : '', id: id };
      }
      kids(kid(root, 'Links'), 'Link').forEach(function (l) {
        var a = refOf(l.attrs.originGUID), b = refOf(l.attrs.targetGUID); if (!a || !b || !a.type || !b.type) return;
        C.addRelation(p, a, b, l.attrs.name || '', l.attrs.direction === 'Bidirectional' ? '<->' : l.attrs.direction === 'Associative' ? '-' : '->');
      });
      kids(kid(root, 'Sets'), 'Set').forEach(function (st) {
        var items = st.children.map(function (m) { return refOf(m.attrs.targetGUID); }).filter(function (r) { return r && r.type; });
        C.addSet(p, st.attrs.name || 'Set', items);
      });
      p.description = txt(kid(root, 'Description'));
      C.normalize(p);
      C.log(p, 'qdpx.import', root.attrs.origin || '');
      return { project: p, blobs: blobs, warnings: warnings, origin: root.attrs.origin || '' };
    });
  }

  P.qdpx = { exportProject: exportProject, importProject: importProject, parseXML: parseXML, guid: guid, cpIndex: cpIndex, u16Index: u16Index, esc: esc };
})(PJQ);
if (typeof module !== 'undefined' && module.exports) module.exports = PJQ;
