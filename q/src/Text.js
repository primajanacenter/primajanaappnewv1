/*
 * Primajana Q: text engine. Tokenising, stop words (Bahasa Indonesia & English), stemming,
 * word frequency, text search (phrases, wildcards, AND/OR/NOT, NEAR, fuzzy), keyword-in-context,
 * word trees and lexicon-based sentiment for Indonesian (including everyday spelling) and English.
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';

  // ------------------------------------------------------------------ tokens
  var WORD = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;
  function tokens(text, from, to) {
    var out = [], s = text, base = from || 0, m;
    if (from !== undefined || to !== undefined) s = text.slice(base, to === undefined ? text.length : to);
    WORD.lastIndex = 0;
    while ((m = WORD.exec(s))) out.push({ w: m[0].toLowerCase(), s: base + m.index, e: base + m.index + m[0].length });
    return out;
  }

  // ------------------------------------------------------------------ stop words
  var STOP_ID = ('ada adalah adanya adapun agak agar akan akankah akhir akhirnya aku akulah amat anda andalah antar antara antaranya apa apaan apabila apakah apalagi apatah ' +
    'atau ataukah ataupun awal bagai bagaikan bagaimana bagaimanakah bagaimanapun bagi bagian bahkan bahwa bahwasanya baik bakal balik banyak bapak baru bawah beberapa begini ' +
    'beginian beginikah beginilah begitu begitukah begitulah begitupun belakang belum belumlah benar berapa berapakah berapalah berapapun bermacam bersama betul biasa biasanya ' +
    'bila bilakah bisa bisakah boleh bolehkah buat bukan bukankah bukanlah bukannya cara caranya cukup cukupkah cukuplah dahulu dalam dan dapat dari daripada datang dekat demi ' +
    'demikian demikianlah dengan depan di dia diakah dialah diantara diri dirinya dong dulu enggak engga gak ga nggak ngga gimana harus haruslah hal hampir hanya hanyalah hari ' +
    'hingga ia ialah ibu ini inikah inilah itu itukah itulah iya ya yah jadi jangan jauh jika jikalau juga justru kala kalau kalaulah kalaupun kalian kami kamilah kamu kamulah ' +
    'kan kapan kapankah kapanpun karena karenanya kasus kata katanya ke kecil kecuali keluar kembali kemudian kenapa kepada kepadanya ketika khususnya kini kinilah kira kita ' +
    'kitalah kok kurang lagi lagian lah lain lainnya lalu lama lamanya lanjut lebih lewat lho loh mah maka makanya makin malah malahan mampu mana manakala manalagi masa masih ' +
    'masing mau maupun melainkan memang mengapa menjadi menurut mereka merekalah meski meskipun mesti misal misalnya mungkin namun nah nanti nantinya nya oleh olehnya pada ' +
    'padahal padanya paling pak para pasti per pernah pula pun punya saat saja sajalah saling sama sambil sampai sana sangat sangatlah saya sayalah se sebab sebabnya sebagai ' +
    'sebagaimana sebagian sebaliknya sebelum sebelumnya sebenarnya seberapa sebetulnya sebuah secara sedang sedangkan sedikit segala segera sehingga sejak sekadar sekali ' +
    'sekalian sekarang sekitar selain selalu selama semakin sementara semua semuanya sendiri sendirinya seolah seorang sepanjang seperti sepertinya sering seringnya serta ' +
    'sesuatu sesudah setelah setiap siapa siapakah siapapun sih sini situ sudah sudahlah supaya tadi tadinya tahu tak tanpa tapi tentang tentu tentunya terhadap terlalu ' +
    'termasuk tersebut tetapi tiap tidak tidakkah tidaklah toh tuh untuk waduh wah walau walaupun yaitu yakni yang aja udah udh dgn yg utk tdk sdh blm jg krn dr pd dlm sm ' +
    'gitu gini emang kayak kaya banget kalo trus terus deh dah eh oh hmm hm em eee mm iya-iya oke ok baiklah begitupula kadang kadang-kadang').split(/\s+/);
  var STOP_EN = ('a about above after again against all am an and any are as at be because been before being below between both but by can could did do does doing ' +
    'down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor ' +
    'not now of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this ' +
    'those through to too under until up very was we were what when where which while who whom why will with would you your yours yourself yourselves also yeah yes okay ok ' +
    'um uh like really get got go going know think well mean kind sort thing things lot').split(/\s+/);
  var STOP = {}; STOP_ID.concat(STOP_EN).forEach(function (w) { if (w) STOP[w] = 1; });
  function isStop(w, extra) { return !!STOP[w] || !!(extra && extra[w]) || /^\d+$/.test(w) || w.length < 2; }

  // ------------------------------------------------------------------ stemming
  // Indonesian: rule-based affix removal after Nazief & Adriani / Asian et al. (without a root dictionary,
  // so a minimum root length guards against over-stemming). English: light suffix stripping.
  // roots that look like prefixed words, and roots whose initial k is dropped after meng-/peng-
  var ROOTS = {}; ('periksa perlu percaya pergi persen perut perawat perempuan perintah pernah peran pesan pesta ' +
    'beri berat bersih besar benar beli belajar berita bentuk berhenti teman terima terus tekanan tempat tenaga tengah dokter ' +
    'senang sehat sedih sakit sabar selalu semangat dengar kerja keluarga keluh kenal kecil kepala desa diet diri ' +
    'mengerti menang penyakit keluh konsumsi kontrol kunjung').split(' ').forEach(function (r) { ROOTS[r] = 1; });
  var K_ROOTS = {}; ('keluh kirim kontrol konsumsi kunjung kurang kasih kena kenal kumpul kelola kembang ketahui kuat kejar ' +
    'koordinasi komunikasi konsultasi kendali kecewa').split(' ').forEach(function (r) { K_ROOTS[r] = 1; });
  var EXC = { perawatan: 'rawat', pengetahuan: 'tahu', mengetahui: 'tahu', diketahui: 'tahu', sepengetahuan: 'tahu', pengertian: 'erti', mengonsumsi: 'konsumsi', dikonsumsi: 'konsumsi' };
  function stripSuffix(w) { var s1 = w.replace(/(kan|an)$/, ''); if (s1.length >= 4 && s1 !== w) return s1; var s2 = w.replace(/i$/, ''); return s2.length >= 4 && !/(ai|oi|ui)$/.test(w) ? s2 : w; }
  function stemId(w) {
    var o = w;
    if (w.length < 5 || ROOTS[w]) return w;
    w = w.replace(/(lah|kah|tah|pun)$/, '');
    if (w.length > 5) w = w.replace(/(ku|mu|nya)$/, '');
    if (ROOTS[w]) return w;
    if (EXC[w]) return EXC[w];
    if (ROOTS[stripSuffix(w)]) return stripSuffix(w);
    var pre = w;
    // prefixes
    var m;
    if ((m = w.match(/^(meny|peny)([aiueo].*)$/))) w = 's' + m[2];
    else if ((m = w.match(/^(mem|pem)([aiueo].*)$/))) w = 'p' + m[2];
    else if ((m = w.match(/^(men|pen)([aiueo].*)$/))) w = 't' + m[2];
    else if ((m = w.match(/^(meng|peng)([aiueo].*)$/))) w = (K_ROOTS['k' + m[2]] || K_ROOTS[stripSuffix('k' + m[2])] || K_ROOTS[stripSuffix(stripSuffix('k' + m[2]))]) ? 'k' + m[2] : m[2];
    else if ((m = w.match(/^(meng|peng|mem|pem|men|pen|me|pe)(.+)$/))) w = m[2];
    else if ((m = w.match(/^(ber|ter|per)(.+)$/))) w = m[2];
    else if ((m = w.match(/^(be|te)(r?.+)$/)) && w.length > 6) w = m[2];
    else if ((m = w.match(/^(di|ke|se)(.+)$/))) w = m[2];
    if (w.length < 4) w = pre;
    if (ROOTS[w]) return w;
    if (ROOTS[stripSuffix(w)]) return stripSuffix(w);
    var pre2 = w;
    // a second prefix (e.g. di-per-, mem-ber-)
    if ((m = w.match(/^(ber|per|ter)(.{4,})$/))) w = m[2];
    if (w.length < 4) w = pre2;
    // suffixes
    var s1 = w.replace(/(kan|an)$/, '');
    if (s1.length >= 4 && s1 !== w) w = s1; else { var s2 = w.replace(/i$/, ''); if (s2.length >= 4 && !/(ai|oi|ui)$/.test(w)) w = s2; }
    return w.length >= 3 ? w : o;
  }
  function stemEn(w) {
    if (w.length < 5 || /[^a-z]/.test(w)) return w;
    return w.replace(/(ational|tional)$/, 'tion').replace(/(iveness|fulness|ousness)$/, function (x) { return x.slice(0, x.length - 4); })
      .replace(/(ies)$/, 'y').replace(/(sses)$/, 'ss').replace(/([^s])s$/, '$1').replace(/(ingly|edly)$/, '').replace(/(ing|ed)$/, function (x, a, i, str) { return str.length - x.length >= 4 ? '' : x; })
      .replace(/(ment|ness|able|ible|ful|less|ly)$/, function (x, a, i, str) { return str.length - x.length >= 4 ? '' : x; });
  }
  var EN_HINT = /^(the|and|with|this|that|have|from|they|were|which|would|there|their|been|about)$/;
  function detectLang(text) {
    var t = tokens(String(text).slice(0, 20000)), en = 0, id = 0;
    t.forEach(function (x) { if (EN_HINT.test(x.w)) en++; if (/^(yang|dan|di|itu|ini|tidak|dengan|untuk|saya|ada)$/.test(x.w)) id++; });
    return en > id ? 'en' : 'id';
  }
  function stem(w, lang) { return lang === 'en' ? stemEn(w) : stemId(w); }

  // ------------------------------------------------------------------ word frequency
  // opts: { minLength, top, group: 'exact'|'stem'|'synonym', synonyms: [[w1,w2,...]], extraStop: {w:1}, ranges: {src:[[s,e]]}, lang }
  function wordFrequency(sources, opts) {
    opts = opts || {};
    var minLen = opts.minLength || 3, group = opts.group || 'exact', counts = {}, words = {}, total = 0, srcCount = {};
    var syn = {};
    (opts.synonyms || []).forEach(function (g, gi) { g.forEach(function (w) { syn[String(w).toLowerCase().trim()] = 'syn' + gi + ':' + g[0]; }); });
    sources.forEach(function (src) {
      var lang = opts.lang || src.lang || detectLang(src.text), seen = {};
      var rs = opts.ranges ? (opts.ranges[src.id] || []) : [[0, src.text.length]];
      rs.forEach(function (r) {
        tokens(src.text, r[0], r[1]).forEach(function (t) {
          if (t.w.length < minLen || isStop(t.w, opts.extraStop)) return;
          total++;
          var key = t.w;
          if (group === 'stem' || group === 'synonym') key = stem(t.w, lang);
          if (group === 'synonym' && syn[t.w]) key = syn[t.w];
          counts[key] = (counts[key] || 0) + 1;
          var wm = words[key] = words[key] || {}; wm[t.w] = (wm[t.w] || 0) + 1;
          if (!seen[key]) { seen[key] = 1; srcCount[key] = (srcCount[key] || 0) + 1; }
        });
      });
    });
    var list = Object.keys(counts).map(function (k) {
      var forms = Object.keys(words[k]).sort(function (a, b) { return words[k][b] - words[k][a] || a.localeCompare(b); });
      return { word: k.indexOf('syn') === 0 ? k.replace(/^syn\d+:/, '') : forms[0], key: k, count: counts[k], pct: total ? counts[k] / total * 100 : 0, forms: forms, sources: srcCount[k] };
    }).sort(function (a, b) { return b.count - a.count || a.word.localeCompare(b.word); });
    return { total: total, items: opts.top ? list.slice(0, opts.top) : list };
  }

  // ------------------------------------------------------------------ text search
  // Query grammar (case-insensitive):  term  "a phrase"  wild*  w?rd  term~ (fuzzy)  A AND B  A OR B  NOT A  (A OR B) AND C  A NEAR/5 B
  function lex(q) {
    var out = [], re = /\s*("([^"]*)"|\(|\)|NEAR\/\d+|AND|OR|NOT|[^\s()"]+)/g, m;
    while ((m = re.exec(q))) {
      var tok = m[1];
      if (tok === '(' || tok === ')') out.push({ t: tok });
      else if (/^NEAR\/\d+$/.test(tok)) out.push({ t: 'NEAR', n: Number(tok.split('/')[1]) });
      else if (tok === 'AND' || tok === 'OR' || tok === 'NOT') out.push({ t: tok });
      else if (m[2] !== undefined) out.push({ t: 'PHRASE', v: m[2].toLowerCase() });
      else out.push({ t: 'TERM', v: tok.toLowerCase() });
    }
    return out;
  }
  function parseQuery(q) {
    var toks = lex(q), i = 0;
    function peek() { return toks[i]; }
    function primary() {
      var t = toks[i++];
      if (!t) throw new Error('QUERY_EMPTY');
      if (t.t === '(') { var e = orExpr(); if (!toks[i] || toks[i].t !== ')') throw new Error('QUERY_PAREN'); i++; return e; }
      if (t.t === 'NOT') return { op: 'NOT', a: primary() };
      if (t.t === 'TERM' || t.t === 'PHRASE') return { op: t.t, v: t.v };
      throw new Error('QUERY_SYNTAX');
    }
    function nearExpr() { var a = primary(); while (peek() && peek().t === 'NEAR') { var n = toks[i++].n; a = { op: 'NEAR', n: n, a: a, b: primary() }; } return a; }
    function andExpr() {
      var a = nearExpr();
      while (peek() && (peek().t === 'AND' || peek().t === 'TERM' || peek().t === 'PHRASE' || peek().t === '(' || peek().t === 'NOT')) {
        if (peek().t === 'AND') i++;
        var b = nearExpr(); a = b.op === 'NOT' ? { op: 'ANDNOT', a: a, b: b.a } : { op: 'AND', a: a, b: b };
      }
      return a;
    }
    function orExpr() { var a = andExpr(); while (peek() && peek().t === 'OR') { i++; a = { op: 'OR', a: a, b: andExpr() }; } return a; }
    var tree = orExpr();
    if (i < toks.length) throw new Error('QUERY_SYNTAX');
    return tree;
  }
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev = [], cur, i, j; for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) { cur = [i]; var best = i; for (j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (cur[j] < best) best = cur[j]; } if (best > max) return max + 1; prev = cur; }
    return prev[b.length];
  }
  function termMatcher(v, opts) {
    var fuzzy = /~$/.test(v); if (fuzzy) v = v.slice(0, -1);
    if (/[*?]/.test(v)) { var re = new RegExp('^' + v.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'u'); return function (w) { return re.test(w); }; }
    if (fuzzy) { var max = v.length > 6 ? 2 : 1; return function (w) { return lev(w, v, max) <= max; }; }
    if (opts.stem) { var sv = stem(v, opts.lang); return function (w) { return w === v || stem(w, opts.lang) === sv; }; }
    if (opts.synonyms) {
      var group = null; opts.synonyms.forEach(function (g) { if (g.map(function (x) { return x.toLowerCase(); }).indexOf(v) >= 0) group = g.map(function (x) { return x.toLowerCase(); }); });
      if (group) return function (w) { return group.indexOf(w) >= 0; };
    }
    return function (w) { return w === v; };
  }
  // returns hits [{s, e, ti}] (ti = token index) for one source
  function evalNode(node, toks, text, opts) {
    switch (node.op) {
      case 'TERM': { var f = termMatcher(node.v, opts), out = []; toks.forEach(function (t, i) { if (f(t.w)) out.push({ s: t.s, e: t.e, ti: i, tj: i }); }); return out; }
      case 'PHRASE': {
        var words = tokens(node.v).map(function (t) { return t.w; }), fs = words.map(function (w) { return termMatcher(w, opts); }), res = [];
        if (!words.length) return res;
        for (var i = 0; i + words.length <= toks.length; i++) { var ok = true; for (var k = 0; k < words.length && ok; k++) ok = fs[k](toks[i + k].w); if (ok) res.push({ s: toks[i].s, e: toks[i + words.length - 1].e, ti: i, tj: i + words.length - 1 }); }
        return res;
      }
      case 'OR': return evalNode(node.a, toks, text, opts).concat(evalNode(node.b, toks, text, opts)).sort(function (a, b) { return a.s - b.s; });
      case 'AND': { var A = evalNode(node.a, toks, text, opts), B = evalNode(node.b, toks, text, opts); return A.length && B.length ? A.concat(B).sort(function (a, b) { return a.s - b.s; }) : []; }
      case 'ANDNOT': { var A2 = evalNode(node.a, toks, text, opts), B2 = evalNode(node.b, toks, text, opts); return B2.length ? [] : A2; }
      case 'NOT': return [];
      case 'NEAR': {
        var X = evalNode(node.a, toks, text, opts), Y = evalNode(node.b, toks, text, opts), hits = [];
        X.forEach(function (x) { Y.forEach(function (y) { var gap = y.ti > x.tj ? y.ti - x.tj - 1 : x.ti - y.tj - 1; if (gap >= 0 && gap <= node.n) hits.push({ s: Math.min(x.s, y.s), e: Math.max(x.e, y.e), ti: Math.min(x.ti, y.ti), tj: Math.max(x.tj, y.tj) }); }); });
        return hits;
      }
    }
    return [];
  }
  // spread: { type: 'none'|'words'|'sentence'|'paragraph'|'source', n }
  function spreadRange(text, h, toks, spread) {
    if (!spread || spread.type === 'none') return [h.s, h.e];
    if (spread.type === 'source') return [0, text.length];
    if (spread.type === 'words') { var n = spread.n || 5, a = toks[Math.max(0, h.ti - n)], b = toks[Math.min(toks.length - 1, h.tj + n)]; return [a.s, b.e]; }
    var s = h.s, e = h.e;
    if (spread.type === 'paragraph') { while (s > 0 && text[s - 1] !== '\n') s--; while (e < text.length && text[e] !== '\n') e++; return [s, e]; }
    while (s > 0 && !/[.!?\n]/.test(text[s - 1])) s--; while (s < h.s && /\s/.test(text[s])) s++;
    while (e < text.length && !/[.!?\n]/.test(text[e])) e++; if (e < text.length && text[e] !== '\n') e++;
    return [s, e];
  }
  // search sources; opts: { stem, synonyms, spread, ranges (scope {src:[[s,e]]}) } -> { hits: {src: [[s,e]]}, matches: {src: [[s,e]]}, count }
  function search(sources, query, opts) {
    opts = opts || {};
    var tree = parseQuery(query), hits = {}, matches = {}, count = 0;
    sources.forEach(function (src) {
      var toks = tokens(src.text), lang = opts.lang || detectLang(src.text);
      var res = evalNode(tree, toks, src.text, { stem: opts.stem, synonyms: opts.synonyms, lang: lang });
      if (opts.ranges) { var sc = opts.ranges[src.id] || []; res = res.filter(function (h) { return sc.some(function (r) { return h.s >= r[0] && h.e <= r[1]; }); }); }
      if (!res.length) return;
      var seen = {}, m = [], sp = [];
      res.forEach(function (h) { var k = h.s + ':' + h.e; if (seen[k]) return; seen[k] = 1; m.push([h.s, h.e]); sp.push(spreadRange(src.text, h, toks, opts.spread)); });
      count += m.length; matches[src.id] = m;
      hits[src.id] = P.core ? P.core.union(sp) : sp;
    });
    return { hits: hits, matches: matches, count: count };
  }

  // keyword in context lines for matches
  function kwic(src, matches, width) {
    width = width || 60;
    return (matches || []).map(function (m) {
      return { s: m[0], e: m[1], left: src.text.slice(Math.max(0, m[0] - width), m[0]).replace(/\s+/g, ' '), hit: src.text.slice(m[0], m[1]), right: src.text.slice(m[1], m[1] + width).replace(/\s+/g, ' ') };
    });
  }
  // word tree: branches of words following (dir 1) or preceding (dir -1) a term, depth levels
  function wordTree(sources, term, dir, depth) {
    depth = depth || 4; dir = dir || 1;
    var termToks = tokens(term).map(function (t) { return t.w; }), root = { word: term, count: 0, children: {} };
    if (!termToks.length) return { word: term, count: 0, children: [] };
    sources.forEach(function (src) {
      var toks = tokens(src.text);
      for (var i = 0; i + termToks.length <= toks.length; i++) {
        var ok = true; for (var k = 0; k < termToks.length && ok; k++) ok = toks[i + k].w === termToks[k];
        if (!ok) continue;
        root.count++;
        var node = root, j = dir > 0 ? i + termToks.length : i - 1;
        for (var d = 0; d < depth && j >= 0 && j < toks.length; d++, j += dir) {
          var w = toks[j].w; node.children[w] = node.children[w] || { word: w, count: 0, children: {} }; node = node.children[w]; node.count++;
        }
      }
    });
    function fin(n) { return { word: n.word, count: n.count, children: Object.keys(n.children).map(function (k) { return fin(n.children[k]); }).sort(function (a, b) { return b.count - a.count; }).slice(0, 12) }; }
    return fin(root);
  }

  // ------------------------------------------------------------------ sentiment
  // Original lexicon written for Primajana Q. Scores: +2 very positive, +1 positive, -1 negative, -2 very negative.
  var LEX_ID = {};
  function addLex(score, words) { words.split(/\s+/).forEach(function (w) { if (w) LEX_ID[w] = score; }); }
  addLex(2, 'sangat-baik luar-biasa hebat mantap memuaskan sempurna bahagia senang-sekali gembira terbaik istimewa menakjubkan sangat-puas bersyukur syukur alhamdulillah ' +
    'cinta sayang sembuh pulih terharu bangga nyaman-sekali lega excellent amazing wonderful');
  addLex(1, 'baik bagus puas senang suka nyaman ramah sopan sabar cepat mudah murah membantu terbantu dibantu bantu peduli perhatian jelas paham mengerti sehat segar kuat ' +
    'semangat termotivasi motivasi percaya yakin aman tenang damai berhasil sukses lancar tepat benar setuju dukung didukung dukungan mendukung harapan berharap optimis ' +
    'positif bermanfaat manfaat berguna efektif ampuh mujarab membaik terkontrol terkendali stabil normal teratur rutin disiplin patuh lengkap tersedia gratis terjangkau ' +
    'responsif tanggap informatif profesional kompeten terampil bersih rapi tertib adil hangat akrab dekat terima-kasih makasih alhamdulilah mantab oke-banget asyik asik ' +
    'enak lumayan cocok sesuai mendengarkan menghargai dihargai diperhatikan menolong tertolong ringan hemat praktis berkualitas siap mampu bisa-diandalkan andal');
  addLex(-1, 'buruk jelek kurang-baik kecewa sedih susah sulit repot lama lambat mahal ribet rumit bingung khawatir cemas takut ragu malas bosan capek lelah letih pusing ' +
    'sakit nyeri pegal mual lemas kambuh naik-turun tinggi bengkak keluhan mengeluh komplain masalah kendala hambatan terhambat kesulitan sibuk lupa terlupa telat terlambat ' +
    'antre antri ngantri jauh kotor sempit panas berisik sumpek kasar judes cuek ketus galak acuh tidak-ramah ketat kurang-jelas salah keliru gagal hilang kehabisan habis ' +
    'kosong mogok rusak macet error biaya-tinggi beban terbebani berat ragu-ragu stres tertekan kesal jengkel sebal marah malu minder sendirian kesepian jenuh terpaksa ' +
    'efek-samping komplikasi parah memburuk drop menolak tolak dilarang larangan pantangan susahnya mahalnya ribetnya bosannya negatif gelisah waswas was-was menyesal');
  addLex(-2, 'sangat-buruk parah-sekali mengerikan menakutkan hancur putus-asa depresi frustasi frustrasi benci muak kecewa-berat sangat-kecewa sangat-sakit menderita ' +
    'tersiksa sengsara trauma terlantar ditelantarkan diabaikan dibentak dimarahi dihina meninggal kematian sekarat koma stroke darurat gawat celaka bahaya berbahaya ' +
    'kapok marah-besar penipuan menipu korupsi pungli horrible terrible awful');
  var LEX_EN = {};
  function addEn(score, words) { words.split(/\s+/).forEach(function (w) { if (w) LEX_EN[w] = score; }); }
  addEn(2, 'excellent amazing wonderful outstanding fantastic perfect delighted thrilled grateful love loved best brilliant superb relieved recovered');
  addEn(1, 'good great nice happy glad pleased satisfied helpful helped supportive support kind friendly caring easy quick fast clear understand understood safe calm ' +
    'comfortable confident hope hopeful better improved improving effective useful benefit beneficial affordable free available polite patient respectful trust trusted ' +
    'thanks thank motivated motivating encouraging encouraged stable controlled fine okay ok agree positive enjoy enjoyed manage managed able');
  addEn(-1, 'bad poor disappointed sad hard difficult slow expensive costly confusing confused worried worry anxious afraid scared tired exhausted pain painful sick ill ' +
    'problem problems issue issues barrier barriers complaint complain late delay delayed wait waiting far dirty rude unfriendly ignored wrong failed fail lost forgot ' +
    'stress stressed stressful angry annoyed upset lonely boring burden heavy side-effect side-effects worse unclear negative refuse refused unable difficulty struggle struggled');
  addEn(-2, 'terrible awful horrible hate hated hopeless depressed devastated miserable suffering suffer traumatic abandoned humiliated died death dying dangerous disaster worst');
  var NEG = { tidak: 1, tak: 1, bukan: 1, belum: 1, jangan: 1, kurang: 1, gak: 1, ga: 1, nggak: 1, ngga: 1, enggak: 1, engga: 1, tdk: 1, blm: 1, tanpa: 1, not: 1, no: 1, never: 1, "don't": 1, "didn't": 1, "isn't": 1, "wasn't": 1, "can't": 1, cannot: 1, without: 1, hardly: 1 };
  var INT = { sangat: 1, amat: 1, sekali: 1, banget: 1, bgt: 1, paling: 1, terlalu: 1, begitu: 1, very: 1, really: 1, so: 1, extremely: 1, too: 1, most: 1 };
  var HEALTH_NEUTRAL = { sakit: 1, tinggi: 1, naik: 1 }; // descriptive in clinical talk; scored only when not followed by a noun of place
  function scoreOf(w) {
    if (LEX_ID[w] !== undefined) return LEX_ID[w];
    if (LEX_EN[w] !== undefined) return LEX_EN[w];
    var s = stemId(w); if (s !== w && LEX_ID[s] !== undefined) return LEX_ID[s];
    var e = stemEn(w); if (e !== w && LEX_EN[e] !== undefined) return LEX_EN[e];
    return 0;
  }
  // score a span of text: sum of word scores with negation (flips sign within the next 3 words) and intensifiers (x1.5)
  function sentimentScore(text, from, to, custom) {
    var t = tokens(text, from, to), sum = 0, hits = [];
    for (var i = 0; i < t.length; i++) {
      var w = t[i].w, two = i + 1 < t.length ? w + '-' + t[i + 1].w : '', sc = 0, used = 1;
      if (custom && custom[w] !== undefined) sc = custom[w];
      else if (two && (LEX_ID[two] !== undefined || LEX_EN[two] !== undefined)) { sc = LEX_ID[two] !== undefined ? LEX_ID[two] : LEX_EN[two]; used = 2; }
      else sc = scoreOf(w);
      if (sc && HEALTH_NEUTRAL[w] && t[i + 1] && /^(rumah|puskesmas|kepala|gigi|perut)$/.test(t[i + 1].w)) sc = 0;
      if (!sc) continue;
      var neg = false, inten = 1;
      for (var k = Math.max(0, i - 3); k < i; k++) { if (/[,.;:!?]/.test(text.slice(t[k].e, t[i].s))) continue; if (NEG[t[k].w]) neg = !neg; if (INT[t[k].w]) inten = 1.5; }
      if (t[i + used] && INT[t[i + used].w]) inten = 1.5;
      var v = sc * inten * (neg ? -0.8 : 1);
      sum += v; hits.push({ s: t[i].s, e: t[i + used - 1].e, v: v });
      i += used - 1;
    }
    return { score: sum, hits: hits };
  }
  function sentimentClass(score) { return score <= -2 ? -2 : score < 0 ? -1 : score >= 2 ? 2 : score > 0 ? 1 : 0; }
  // units: 'sentence' | 'paragraph'; returns [{s, e, score, cls}]
  function sentiment(src, unit, custom) {
    var units = unit === 'paragraph' ? (P.core ? P.core.paragraphs(src.text) : [[0, src.text.length]]) : (P.core ? P.core.sentences(src.text) : [[0, src.text.length]]);
    return units.map(function (u) { var r = sentimentScore(src.text, u[0], u[1], custom); return { s: u[0], e: u[1], score: r.score, cls: sentimentClass(r.score) }; });
  }

  P.text = {
    tokens: tokens, isStop: isStop, STOP_ID: STOP_ID, STOP_EN: STOP_EN, stemId: stemId, stemEn: stemEn, stem: stem, detectLang: detectLang,
    wordFrequency: wordFrequency, parseQuery: parseQuery, search: search, kwic: kwic, wordTree: wordTree, lev: lev,
    sentimentScore: sentimentScore, sentimentClass: sentimentClass, sentiment: sentiment, LEX_ID: LEX_ID, LEX_EN: LEX_EN
  };
})(PJQ);
if (typeof module !== 'undefined' && module.exports) module.exports = PJQ;
