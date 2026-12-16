/*
 * Primajana Q: optional AI assistance with the user's own API key (no Primajana server involved).
 *   Providers: Anthropic (Claude), OpenAI, Google Gemini, or any OpenAI-compatible endpoint.
 *   Tasks: summarise a source, suggest codes, autocode with the codebook (suggestions to review), ask questions of the data.
 * The key is kept on this device only (localStorage or, if the user prefers, sessionStorage). Text is sent directly
 * from the browser to the chosen provider, so ethics approval, consent and de-identification are the user's responsibility.
 * Local alternatives that send nothing anywhere: theme autocoding, sentiment, pattern-based autocoding (Analysis.js).
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  var KEY = 'pjq.ai';
  var PROVIDERS = {
    anthropic: { name: 'Anthropic (Claude)', model: 'claude-sonnet-5-5', url: 'https://api.anthropic.com/v1/messages' },
    openai: { name: 'OpenAI', model: 'gpt-4.1-mini', url: 'https://api.openai.com/v1/chat/completions' },
    gemini: { name: 'Google Gemini', model: 'gemini-2.5-flash', url: 'https://generativelanguage.googleapis.com/v1beta/models/' },
    compatible: { name: 'OpenAI-compatible (mis. OpenRouter, server lokal)', model: '', url: '' }
  };
  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || 'null'); } catch (e) { /* ignore */ }
    return s || { provider: 'anthropic', model: '', key: '', url: '', remember: true, agreed: false };
  }
  function save(cfg) {
    try {
      localStorage.removeItem(KEY); sessionStorage.removeItem(KEY);
      (cfg.remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(cfg));
    } catch (e) { /* ignore */ }
  }
  function configured() { var c = load(); return !!(c.key && c.agreed && (c.provider !== 'compatible' || c.url)); }

  // one chat completion; returns text
  function chat(system, user, opts) {
    opts = opts || {};
    var c = load(), prov = PROVIDERS[c.provider] || PROVIDERS.anthropic, model = c.model || prov.model, maxTokens = opts.maxTokens || 2000;
    if (!c.key) return Promise.reject(new Error('AI_NO_KEY'));
    var f = opts.fetch || fetch, req;
    if (c.provider === 'anthropic') {
      req = f(prov.url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': c.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: model, max_tokens: maxTokens, system: system, messages: [{ role: 'user', content: user }] }) })
        .then(json).then(function (j) { return (j.content || []).map(function (b) { return b.text || ''; }).join(''); });
    } else if (c.provider === 'gemini') {
      req = f(prov.url + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(c.key), { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { maxOutputTokens: maxTokens } }) })
        .then(json).then(function (j) { return ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(function (x) { return x.text || ''; }).join(''); });
    } else {
      var url = c.provider === 'compatible' ? String(c.url).replace(/\/+$/, '') + (/\/chat\/completions$/.test(c.url) ? '' : '/chat/completions') : prov.url;
      req = f(url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + c.key },
        body: JSON.stringify({ model: model, max_tokens: maxTokens, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }) })
        .then(json).then(function (j) { return ((((j.choices || [])[0] || {}).message) || {}).content || ''; });
    }
    return req;
  }
  function json(r) {
    return r.text().then(function (t) {
      var j = {}; try { j = t ? JSON.parse(t) : {}; } catch (e) { j = { raw: t }; }
      if (!r.ok) { var m = (j.error && (j.error.message || j.error)) || j.message || ('HTTP ' + r.status); var e = new Error(typeof m === 'string' ? m : JSON.stringify(m)); e.status = r.status; throw e; }
      return j;
    });
  }
  // pull the first JSON value out of a model answer (tolerates ```json fences and prose)
  function parseJSON(text) {
    var t = String(text || '').replace(/```(?:json)?/g, '');
    var s = t.search(/[[{]/); if (s < 0) throw new Error('AI_BAD_JSON');
    for (var e = t.length; e > s; e--) { var ch = t[e - 1]; if (ch !== ']' && ch !== '}') continue; try { return JSON.parse(t.slice(s, e)); } catch (x) { /* keep shrinking */ } }
    throw new Error('AI_BAD_JSON');
  }
  function lang() { return P.lang ? P.lang() : 'id'; }
  function clip(text, max) { text = String(text); return text.length > max ? text.slice(0, max) + '\n[...]' : text; }

  // ---------------------------------------------------------------- tasks
  function summarize(src) {
    var en = lang() === 'en';
    var sys = en ? 'You are an assistant for qualitative health research. Summarise the document faithfully in plain English. Do not invent facts. Use 1 short paragraph followed by 3-6 bullet points of key ideas, each with a short supporting quote in quotation marks.'
      : 'Anda asisten penelitian kualitatif kesehatan. Ringkas dokumen dengan setia dalam bahasa Indonesia yang jelas. Jangan mengarang fakta. Tulis 1 paragraf singkat lalu 3–6 butir gagasan utama, masing-masing dengan kutipan pendek pendukung dalam tanda petik.';
    return chat(sys, (en ? 'Document: ' : 'Dokumen: ') + src.name + '\n\n' + clip(src.text, 60000), { maxTokens: 1200 });
  }
  function suggestCodes(p, srcs, opts) {
    opts = opts || {}; var en = lang() === 'en';
    var existing = p.codes.map(function (c) { return P.core.codePath(p, c.id); }).slice(0, 200).join('\n');
    var sample = srcs.map(function (s) { return '### ' + s.name + '\n' + clip(s.text, Math.floor(50000 / Math.max(1, srcs.length))); }).join('\n\n');
    var sys = en ? 'You help build an inductive codebook for qualitative analysis. Propose codes grounded in the text. Reply ONLY with JSON: [{"name": "...", "parent": "" or name of a parent theme in this list, "description": "...", "example": "verbatim quote"}]. 8-20 codes, grouped under 3-6 parent themes (parents are also items with parent "").'
      : 'Anda membantu menyusun codebook induktif untuk analisis kualitatif. Usulkan kode yang berakar pada teks. Jawab HANYA dengan JSON: [{"name": "...", "parent": "" atau nama tema induk dalam daftar ini, "description": "...", "example": "kutipan persis"}]. 8–20 kode, dikelompokkan di bawah 3–6 tema induk (tema induk juga item dengan parent "").';
    var user = (opts.question ? (en ? 'Research question: ' : 'Pertanyaan penelitian: ') + opts.question + '\n' : '') + (existing ? (en ? 'Existing codes (do not repeat):\n' : 'Kode yang sudah ada (jangan diulang):\n') + existing + '\n\n' : '') + sample;
    return chat(sys, user, { maxTokens: 3000 }).then(parseJSON).then(function (list) {
      return (Array.isArray(list) ? list : list.codes || []).filter(function (x) { return x && x.name; }).map(function (x) { return { name: String(x.name).slice(0, 150), parent: String(x.parent || ''), desc: String(x.description || ''), example: String(x.example || '') }; });
    });
  }
  // find a quote in text, tolerant to whitespace/quote-style differences; returns [s, e] or null
  function locate(text, quote) {
    quote = String(quote || '').trim().replace(/^["“”']+|["“”']+$/g, '').replace(/…|\.\.\.$/, '').trim(); if (quote.length < 4) return null;
    var i = text.indexOf(quote); if (i >= 0) return [i, i + quote.length];
    function norm(s) { var map = [], out = ''; for (var k = 0; k < s.length; k++) { var c = s[k]; if (/\s/.test(c)) { if (out && out[out.length - 1] !== ' ') { out += ' '; map.push(k); } continue; } c = c.replace(/[“”"]/, '"').replace(/[‘’']/, "'").toLowerCase(); out += c; map.push(k); } return { s: out, map: map }; }
    var T = norm(text), Q = norm(quote).s.trim(), j = T.s.indexOf(Q);
    if (j < 0 && Q.length > 40) { Q = Q.slice(0, 40); j = T.s.indexOf(Q); if (j >= 0) { var st = T.map[j], en = text.indexOf('\n', st); return [st, en < 0 ? Math.min(text.length, st + quote.length) : Math.min(en, st + quote.length + 20)]; } }
    if (j < 0) return null;
    return [T.map[j], T.map[j + Q.length - 1] + 1];
  }
  // returns [{code, s, e, quote, reason}] for one source; codes = [{id, path, desc}]
  function autocode(p, src, codeIds) {
    var en = lang() === 'en', list = codeIds.map(function (id) { var c = P.core.byId(p.codes, id); return { id: id, path: P.core.codePath(p, id), desc: c.desc || '' }; });
    var sys = en ? 'You apply an existing codebook to a qualitative document. For each passage that clearly fits a code, return its exact verbatim quote (copied character by character, 1-3 sentences). Reply ONLY with JSON: [{"code": "code path exactly as listed", "quote": "...", "reason": "short"}]. Do not code passages that fit no code.'
      : 'Anda menerapkan codebook yang sudah ada pada dokumen kualitatif. Untuk setiap bagian yang jelas cocok dengan suatu kode, kembalikan kutipan persisnya (disalin huruf demi huruf, 1–3 kalimat). Jawab HANYA dengan JSON: [{"code": "jalur kode persis seperti daftar", "quote": "...", "reason": "singkat"}]. Jangan beri kode pada bagian yang tidak cocok.';
    var user = (en ? 'Codebook:\n' : 'Codebook:\n') + list.map(function (c) { return '- ' + c.path + (c.desc ? ': ' + c.desc : ''); }).join('\n') + '\n\n' + (en ? 'Document: ' : 'Dokumen: ') + src.name + '\n' + clip(src.text, 60000);
    return chat(sys, user, { maxTokens: 4000 }).then(parseJSON).then(function (arr) {
      var out = [];
      (Array.isArray(arr) ? arr : []).forEach(function (x) {
        var c = list.filter(function (k) { return k.path.toLowerCase() === String(x.code || '').toLowerCase(); })[0] || list.filter(function (k) { return k.path.toLowerCase().split(' \\ ').pop() === String(x.code || '').toLowerCase().split('\\').pop().trim(); })[0];
        var r = c && locate(src.text, x.quote);
        if (c && r) out.push({ code: c.id, s: r[0], e: r[1], quote: src.text.slice(r[0], r[1]), reason: String(x.reason || '') });
      });
      return out;
    });
  }
  // BM25 retrieval of paragraphs, then an answer with numbered citations
  function retrieve(p, question, k) {
    var T = P.text, docs = [];
    p.sources.forEach(function (s) { P.core.paragraphs(s.text).forEach(function (r) { docs.push({ src: s, s: r[0], e: r[1] }); }); });
    var qt = T.tokens(question).filter(function (t) { return !T.isStop(t.w) && t.w.length > 2; }).map(function (t) { return T.stem(t.w); });
    if (!qt.length) return docs.slice(0, k);
    var N = docs.length, df = {}, avg = 0;
    docs.forEach(function (d) { d.toks = T.tokens(d.src.text, d.s, d.e).map(function (t) { return T.stem(t.w); }); avg += d.toks.length; var seen = {}; d.toks.forEach(function (w) { if (!seen[w]) { seen[w] = 1; df[w] = (df[w] || 0) + 1; } }); });
    avg /= Math.max(1, N);
    docs.forEach(function (d) {
      var tf = {}; d.toks.forEach(function (w) { tf[w] = (tf[w] || 0) + 1; });
      d.score = qt.reduce(function (a, w) { if (!tf[w]) return a; var idf = Math.log(1 + (N - df[w] + 0.5) / (df[w] + 0.5)); return a + idf * tf[w] * 2.2 / (tf[w] + 1.2 * (0.25 + 0.75 * d.toks.length / avg)); }, 0);
    });
    return docs.filter(function (d) { return d.score > 0; }).sort(function (a, b) { return b.score - a.score; }).slice(0, k || 12);
  }
  function ask(p, question) {
    var en = lang() === 'en', hits = retrieve(p, question, 14);
    var ctx = hits.map(function (h, i) { return '[' + (i + 1) + '] (' + h.src.name + ') ' + h.src.text.slice(h.s, h.e); }).join('\n');
    var sys = en ? 'Answer the research question using ONLY the numbered passages from qualitative data. Cite passages like [2]. If the passages do not answer it, say so. Write in clear English, 1-3 paragraphs.'
      : 'Jawab pertanyaan penelitian HANYA berdasarkan kutipan bernomor dari data kualitatif. Sebutkan rujukan seperti [2]. Bila kutipan tidak menjawab, katakan demikian. Tulis dalam bahasa Indonesia yang jelas, 1–3 paragraf.';
    return chat(sys, (en ? 'Question: ' : 'Pertanyaan: ') + question + '\n\n' + ctx, { maxTokens: 1500 }).then(function (answer) { return { answer: answer, passages: hits }; });
  }

  P.ai = { PROVIDERS: PROVIDERS, load: load, save: save, configured: configured, chat: chat, parseJSON: parseJSON, summarize: summarize, suggestCodes: suggestCodes, autocode: autocode, locate: locate, retrieve: retrieve, ask: ask };
})(PJQ);
if (typeof module !== 'undefined' && module.exports) module.exports = PJQ;
