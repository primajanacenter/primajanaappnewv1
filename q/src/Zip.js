/*
 * Primajana Q: ZIP reader and writer (no dependencies).
 *   PJQ.zip.write([{ name, data: Uint8Array|string }]) -> Uint8Array   (stored, or deflated when `deflate` is given)
 *   PJQ.zip.read(Uint8Array) -> Promise<{ name: Uint8Array }>          (stored and deflated entries)
 * Deflate uses the browser's CompressionStream/DecompressionStream ('deflate-raw'); tests inject zlib.
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function utf8(s) { return new TextEncoder().encode(String(s)); }
  function text(u8) { return new TextDecoder('utf-8').decode(u8); }

  function streamThrough(u8, stream) {
    var blob = new Blob([u8]);
    return new Response(blob.stream().pipeThrough(stream)).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  var Z = {
    inflateRaw: function (u8) {
      if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('ZIP_DEFLATE_UNSUPPORTED'));
      return streamThrough(u8, new DecompressionStream('deflate-raw'));
    },
    deflateRaw: function (u8) {
      if (typeof CompressionStream === 'undefined') return Promise.resolve(null);
      return streamThrough(u8, new CompressionStream('deflate-raw'));
    }
  };

  function u16(v) { return [v & 255, (v >>> 8) & 255]; }
  function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
  function dosTime(d) { return { t: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), d: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() }; }
  // files: [{ name, data, comp?: Uint8Array (raw deflate of data) }]
  function write(files) {
    var parts = [], central = [], offset = 0, dt = dosTime(new Date());
    files.forEach(function (f) {
      var data = typeof f.data === 'string' ? utf8(f.data) : f.data, name = utf8(f.name), crc = crc32(data), size = data.length;
      var body = f.comp && f.comp.length < size ? f.comp : data, method = body === data ? 0 : 8;
      var local = [].concat([0x50, 0x4b, 0x03, 0x04], u16(20), u16(0x0800), u16(method), u16(dt.t), u16(dt.d), u32(crc), u32(body.length), u32(size), u16(name.length), u16(0));
      parts.push(new Uint8Array(local), name, body);
      central.push(new Uint8Array([].concat([0x50, 0x4b, 0x01, 0x02], u16(20), u16(20), u16(0x0800), u16(method), u16(dt.t), u16(dt.d), u32(crc), u32(body.length), u32(size),
        u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset))), name);
      offset += local.length + name.length + body.length;
    });
    var cdSize = central.reduce(function (a, b) { return a + b.length; }, 0);
    var endRec = new Uint8Array([].concat([0x50, 0x4b, 0x05, 0x06], u16(0), u16(0), u16(files.length), u16(files.length), u32(cdSize), u32(offset), u16(0)));
    var all = parts.concat(central, [endRec]), len = all.reduce(function (a, b) { return a + b.length; }, 0), out = new Uint8Array(len), pos = 0;
    all.forEach(function (b) { out.set(b, pos); pos += b.length; });
    return out;
  }
  // deflate every entry that compresses (async), then write
  function writeDeflated(files) {
    return Promise.all(files.map(function (f) {
      var data = typeof f.data === 'string' ? utf8(f.data) : f.data;
      if (data.length < 256 || /\.(png|jpe?g|gif|mp3|mp4|m4a|ogg|webm|zip|docx|pdf)$/i.test(f.name)) return { name: f.name, data: data };
      return Z.deflateRaw(data).then(function (c) { return { name: f.name, data: data, comp: c }; }, function () { return { name: f.name, data: data }; });
    })).then(write);
  }
  function read(u8) {
    if (!(u8 instanceof Uint8Array)) u8 = new Uint8Array(u8);
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), eocd = -1;
    for (var i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) return Promise.reject(new Error('ZIP_INVALID'));
    var count = dv.getUint16(eocd + 10, true), cd = dv.getUint32(eocd + 16, true), entries = [], p = cd;
    for (var k = 0; k < count; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      var method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), loc = dv.getUint32(p + 42, true);
      var name = text(u8.subarray(p + 46, p + 46 + nlen));
      entries.push({ name: name, method: method, csize: csize, loc: loc });
      p += 46 + nlen + xlen + clen;
    }
    var out = {};
    return entries.reduce(function (chain, e) {
      return chain.then(function () {
        if (/\/$/.test(e.name)) return;
        var l = e.loc, start = l + 30 + dv.getUint16(l + 26, true) + dv.getUint16(l + 28, true), raw = u8.subarray(start, start + e.csize);
        if (e.method === 0) { out[e.name] = raw.slice(); return; }
        if (e.method === 8) return Z.inflateRaw(raw).then(function (d) { out[e.name] = d; });
        throw new Error('ZIP_METHOD_' + e.method);
      });
    }, Promise.resolve()).then(function () { return out; });
  }
  Z.crc32 = crc32; Z.utf8 = utf8; Z.text = text; Z.write = write; Z.writeDeflated = writeDeflated; Z.read = read;
  P.zip = Z;
})(PJQ);
if (typeof module !== 'undefined' && module.exports) module.exports = PJQ;
