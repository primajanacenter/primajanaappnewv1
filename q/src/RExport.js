/*
 * Primajana Q: "Migrate to RStudio" package.
 *   PJQ.rexport.build(project, lang, getBlob) -> Promise<Uint8Array> (zip)
 * Contents: data/ (documents as UTF-8 text, coded segments, codes, cases and attributes, case segments, the project as .qdpx),
 *   analisis_kualitatif.R (ASCII only; word frequency, code summary, code x attribute crosstab, co-occurrence, Cohen's kappa
 *   and Krippendorff's alpha, each followed by cek() that compares R's numbers with Primajana Q's),
 *   primajana-q.Rproj and PANDUAN-R.docx (step-by-step guide).
 * Positions in the CSV files are Unicode code points (0-based start, exclusive end), which is what R's substr() counts.
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  function csv(rows) { return rows.map(function (r) { return r.map(function (v) { v = v === undefined || v === null ? '' : String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\n') + '\n'; }
  function slug(s, i) { var x = String(s).normalize('NFKD').replace(/[^\x20-\x7e]/g, '').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50); return (x || 'dokumen') + '_' + (i + 1); }
  function rstr(s) { return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[^\x20-\x7e]/g, function (c) { var h = c.charCodeAt(0).toString(16); return '\\u' + ('0000' + h).slice(-4); }) + '"'; }
  function rnum(v) { return isNaN(v) || v === null || v === undefined ? 'NA' : String(Math.round(v * 1e6) / 1e6); }

  function build(p, lang, getBlob) {
    var C = P.core, Q = P.qdpx, A = P.analysis, T = P.text, en = lang === 'en', files = [];
    var docs = p.sources.filter(function (s) { return s.text.length; });
    var fileOf = {};
    docs.forEach(function (s, i) { var f = slug(s.name, i) + '.txt'; fileOf[s.id] = f; files.push({ name: 'data/dokumen/' + f, data: s.text }); });
    files.push({ name: 'data/dokumen.csv', data: csv([['id_sumber', 'nama', 'jenis', 'berkas', 'panjang_karakter']].concat(docs.map(function (s) { return [s.id, s.name, s.kind, fileOf[s.id], Q.cpIndex(s.text, s.text.length)]; }))) });
    var segs = [['kode', 'id_kode', 'id_sumber', 'sumber', 'peneliti', 'awal', 'akhir', 'teks']];
    p.codings.forEach(function (c) {
      if (c.kind !== 'code' || c.ai || c.s === undefined) return;
      var s = C.byId(p.sources, c.src), k = C.byId(p.codes, c.code); if (!s || !k) return;
      segs.push([C.codePath(p, k.id), k.id, s.id, s.name, (C.byId(p.coders, c.coder) || { name: '' }).name, Q.cpIndex(s.text, c.s), Q.cpIndex(s.text, c.e), s.text.slice(c.s, c.e)]);
    });
    files.push({ name: 'data/segmen_terkode.csv', data: csv(segs) });
    files.push({ name: 'data/kode.csv', data: csv([['id_kode', 'kode', 'induk', 'deskripsi']].concat(p.codes.map(function (c) { return [c.id, C.codePath(p, c.id), c.parent ? C.codePath(p, c.parent) : '', c.desc || '']; }))) });
    var attrs = C.allAttrs(p);
    files.push({ name: 'data/kasus.csv', data: csv([['id_kasus', 'kasus'].concat(attrs.map(function (a) { return a.name; }))].concat(p.cases.map(function (k) { return [k.id, k.name].concat(attrs.map(function (a) { return k.attrs[a.id] === undefined ? '' : k.attrs[a.id]; })); }))) });
    var ks = [['id_kasus', 'kasus', 'id_sumber', 'awal', 'akhir']];
    p.codings.forEach(function (c) { if (c.kind !== 'case' || c.s === undefined) return; var s = C.byId(p.sources, c.src), k = C.byId(p.cases, c.code); if (s && k) ks.push([k.id, k.name, s.id, Q.cpIndex(s.text, c.s), Q.cpIndex(s.text, c.e)]); });
    files.push({ name: 'data/kasus_segmen.csv', data: csv(ks) });

    // numbers from Primajana Q to compare with
    var wf = T.wordFrequency(docs, { group: 'exact', minLength: 3, top: 20 });
    var coders = p.coders.filter(function (u) { return p.codings.some(function (c) { return c.coder === u.id && c.kind === 'code' && !c.ai; }); });
    var kap = coders.length >= 2 ? A.compare(p, coders[0].id, coders[1].id, p.codes.map(function (c) { return c.id; }), { deep: false }).summary : [];
    var alpha = coders.length >= 2 ? A.alphaTable(p, p.codes.map(function (c) { return c.id; }), coders.map(function (u) { return u.id; }), { deep: false }).filter(function (r) { return r.units; }) : [];
    var attr0 = attrs.filter(function (a) { var v = C.attrValues(p, a.id); return v.length >= 2 && v.length <= 8; })[0];
    var tops = C.children(p.codes, '').map(function (c) { return c.id; });
    var xt = attr0 && tops.length ? A.crosstab(p, tops, attr0.id, { measure: 'cases', deep: true }) : null;
    var stopAscii = T.STOP_ID.concat(T.STOP_EN).filter(function (w) { return /^[\x20-\x7e]+$/.test(w) && w; });

    var R = [];
    function w(s) { R.push(s === undefined ? '' : s); }
    w('# ============================================================================');
    w('# Primajana Q -> RStudio: ' + (en ? 'qualitative analysis script' : 'skrip analisis kualitatif'));
    w('# ' + (en ? 'Project: ' : 'Proyek: ') + String(p.name).replace(/[^\x20-\x7e]/g, '?'));
    w('# ' + (en ? 'Made by Primajana Q ' : 'Dibuat oleh Primajana Q ') + ((P.about && P.about.version) || '') + ' on/pada ' + new Date().toISOString().slice(0, 10));
    w('# ' + (en ? 'Run line by line with Ctrl+Enter, or everything with Ctrl+Shift+Enter.' : 'Jalankan baris demi baris dengan Ctrl+Enter, atau semuanya dengan Ctrl+Shift+Enter.'));
    w('# ' + (en ? 'Every step ends with cek(), which compares R with Primajana Q.' : 'Setiap langkah diakhiri cek() yang membandingkan hasil R dengan Primajana Q.'));
    w('# ============================================================================');
    w('');
    w('# ---- 0. ' + (en ? 'Packages and working folder' : 'Paket dan folder kerja'));
    w('options(repos = c(CRAN = "https://cloud.r-project.org"))');
    w('perlu <- c("readr", "dplyr", "tidyr", "stringi", "ggplot2")');
    w('baru <- perlu[!(perlu %in% rownames(installed.packages()))]');
    w('if (length(baru)) install.packages(baru)');
    w('invisible(lapply(perlu, library, character.only = TRUE))');
    w('if (requireNamespace("rstudioapi", quietly = TRUE) && rstudioapi::isAvailable()) {');
    w('  p <- tryCatch(dirname(rstudioapi::getSourceEditorContext()$path), error = function(e) "")');
    w('  if (nzchar(p)) setwd(p)');
    w('}');
    w('gagal <- character(0)');
    w('cek <- function(nama, r, app, tol = 1e-3) {');
    w('  ok <- length(r) == length(app) && all(abs(as.numeric(r) - as.numeric(app)) <= tol | (is.na(r) & is.na(app)))');
    w('  if (isTRUE(ok)) message("[OK] ", nama) else { message("[BEDA/DIFF] ", nama); print(data.frame(R = r, PrimajanaQ = app)); gagal <<- c(gagal, nama) }');
    w('  invisible(ok)');
    w('}');
    w('');
    w('# ---- 1. ' + (en ? 'Read the data' : 'Membaca data'));
    w('dok   <- readr::read_csv("data/dokumen.csv", show_col_types = FALSE)');
    w('seg   <- readr::read_csv("data/segmen_terkode.csv", show_col_types = FALSE)');
    w('kode  <- readr::read_csv("data/kode.csv", show_col_types = FALSE)');
    w('kasus <- readr::read_csv("data/kasus.csv", show_col_types = FALSE)');
    w('kseg  <- readr::read_csv("data/kasus_segmen.csv", show_col_types = FALSE)');
    w('dok$teks <- vapply(file.path("data/dokumen", dok$berkas), function(f) paste(readLines(f, encoding = "UTF-8", warn = FALSE), collapse = "\\n"), "")');
    w('cat(nrow(dok), "' + (en ? 'documents,' : 'dokumen,') + '", nrow(seg), "' + (en ? 'coded segments' : 'segmen terkode') + '\\n")');
    w('');
    w('# ---- 2. ' + (en ? 'Word frequency (exact words, at least 3 letters, without stop words)' : 'Frekuensi kata (kata persis, minimal 3 huruf, tanpa kata umum)'));
    w('stop <- c(' + stopAscii.map(rstr).join(', ') + ')');
    w('kata <- unlist(stringi::stri_extract_all_regex(tolower(dok$teks), "[\\\\p{L}\\\\p{N}]+(?:[\'\\u2019-][\\\\p{L}\\\\p{N}]+)*"))');
    w('kata <- kata[!is.na(kata) & nchar(kata) >= 3 & !(kata %in% stop) & !grepl("^[0-9]+$", kata)]');
    w('frek <- sort(table(kata), decreasing = TRUE)');
    w('print(head(frek, 20))');
    w('barplot(rev(head(frek, 15)), horiz = TRUE, las = 1, col = "#5b3fb5", main = "' + (en ? 'Most frequent words' : 'Kata terbanyak') + '")');
    w('app_kata <- c(' + wf.items.map(function (x) { return rstr(x.word); }).join(', ') + ')');
    w('app_n    <- c(' + wf.items.map(function (x) { return x.count; }).join(', ') + ')');
    w('cek("' + (en ? 'Word frequency (top 20 counts)' : 'Frekuensi kata (20 teratas)') + '", as.numeric(frek[app_kata]), app_n)');
    w('');
    w('# ---- 3. ' + (en ? 'Code summary: references and sources per code (all researchers merged)' : 'Ringkasan kode: referensi dan sumber per kode (semua peneliti digabung)'));
    w('gabung <- function(a, b) { o <- order(a); a <- a[o]; b <- b[o]; ra <- c(); rb <- c(); for (i in seq_along(a)) { if (length(ra) && a[i] <= rb[length(rb)]) rb[length(rb)] <- max(rb[length(rb)], b[i]) else { ra <- c(ra, a[i]); rb <- c(rb, b[i]) } }; data.frame(awal = ra, akhir = rb) }');
    w('ringkas <- seg %>% group_by(kode, id_sumber) %>% group_modify(~ gabung(.x$awal, .x$akhir)) %>% ungroup() %>%');
    w('  group_by(kode) %>% summarise(referensi = n(), sumber = n_distinct(id_sumber), .groups = "drop") %>% arrange(desc(referensi))');
    w('print(ringkas, n = 50)');
    var cs = p.codes.map(function (c) { return { path: C.codePath(p, c.id), st: C.codeStats(p, c.id) }; }).filter(function (x) { return x.st.refs; });
    var regionRefs = p.codings.some(function (c) { return c.kind === 'code' && !c.ai && c.s === undefined; });
    if (cs.length) {
      w('app_kode <- c(' + cs.map(function (x) { return rstr(x.path); }).join(', ') + ')');
      w('app_ref  <- c(' + cs.map(function (x) { return x.st.refs; }).join(', ') + ')');
      w('cek("' + (en ? 'References per code' : 'Referensi per kode') + '", ringkas$referensi[match(app_kode, ringkas$kode)], app_ref)' + (regionRefs ? '  # ' + (en ? 'picture/PDF regions and media timeline codings are not in the CSV' : 'coding region gambar/PDF dan garis waktu media tidak ada di CSV') : ''));
    }
    w('');
    if (xt) {
      w('# ---- 4. ' + (en ? 'Crosstab: cases coded at each top-level code by ' : 'Tabulasi silang: kasus yang dikode pada tiap kode induk menurut ') + String(attr0.name).replace(/[^\x20-\x7e]/g, '?'));
      w('atribut <- ' + rstr(attr0.name));
      w('induk <- c(' + xt.rows.map(rstr).join(', ') + ')');
      w('tumpang <- function(a1, b1, a2, b2) a1 < b2 & a2 < b1');
      w('punya <- function(id_k, kd) { ks <- kseg[kseg$id_kasus == id_k, ]; ss <- seg[seg$kode == kd | startsWith(seg$kode, paste0(kd, " \\\\ ")), ];');
      w('  any(vapply(seq_len(nrow(ks)), function(i) any(ss$id_sumber == ks$id_sumber[i] & tumpang(ss$awal, ss$akhir, ks$awal[i], ks$akhir[i])), TRUE)) }');
      w('nilai <- sort(unique(as.character(kasus[[atribut]][!is.na(kasus[[atribut]]) & kasus[[atribut]] != ""])))');
      w('xt <- sapply(nilai, function(v) sapply(induk, function(kd) sum(vapply(kasus$id_kasus[as.character(kasus[[atribut]]) %in% v], punya, TRUE, kd = kd))))');
      w('xt <- matrix(xt, nrow = length(induk), dimnames = list(induk, nilai)); print(xt)');
      w('app_xt <- c(' + xt.cells.map(function (r) { return r.join(', '); }).join(', ') + ')');
      w('cek("' + (en ? 'Crosstab (cases)' : 'Tabulasi silang (kasus)') + '", as.vector(t(xt[, ' + 'c(' + xt.cols.map(rstr).join(', ') + ')])), app_xt)');
      w('');
    }
    if (kap.length) {
      w('# ---- 5. ' + (en ? "Cohen's kappa per code (characters, pooled over sources), " : 'Kappa Cohen per kode (karakter, digabung antar sumber), ') + String(coders[0].name + ' vs ' + coders[1].name).replace(/[^\x20-\x7e]/g, '?'));
      w('A <- ' + rstr(coders[0].name) + '; B <- ' + rstr(coders[1].name));
      w('kappa_kode <- function(kd) {');
      w('  s <- seg[seg$kode == kd & seg$peneliti %in% c(A, B), ]; a <- b <- c2 <- d <- 0');
      w('  for (sid in unique(s$id_sumber)) { n <- dok$panjang_karakter[dok$id_sumber == sid]; va <- vb <- logical(n)');
      w('    for (i in which(s$id_sumber == sid)) { if (s$akhir[i] > s$awal[i]) { idx <- (s$awal[i] + 1):s$akhir[i]; if (s$peneliti[i] == A) va[idx] <- TRUE else vb[idx] <- TRUE } }');
      w('    a <- a + sum(va & vb); b <- b + sum(va & !vb); c2 <- c2 + sum(!va & vb); d <- d + sum(!va & !vb) }');
      w('  n <- a + b + c2 + d; po <- (a + d) / n; pe <- ((a + b) * (a + c2) + (c2 + d) * (b + d)) / n^2');
      w('  if (pe >= 1) 1 else (po - pe) / (1 - pe) }');
      w('app_kk <- c(' + kap.map(function (k) { return rstr(k.codeName); }).join(', ') + ')');
      w('app_kappa <- c(' + kap.map(function (k) { return rnum(k.kappaPooled); }).join(', ') + ')');
      w('r_kappa <- vapply(app_kk, kappa_kode, 0); print(round(r_kappa, 3))');
      w('cek("' + (en ? "Cohen's kappa per code" : 'Kappa Cohen per kode') + '", r_kappa, app_kappa)');
      w('');
    }
    if (alpha.length) {
      w('# ---- 6. ' + (en ? "Krippendorff's alpha (nominal) per code on character units" : 'Alfa Krippendorff (nominal) per kode pada unit karakter'));
      w('peneliti <- c(' + coders.map(function (u) { return rstr(u.name); }).join(', ') + ')');
      w('alfa_kode <- function(kd) {');
      w('  s <- seg[seg$kode == kd & seg$peneliti %in% peneliti, ]; o <- matrix(0, 2, 2)');
      w('  for (sid in unique(s$id_sumber)) { n <- dok$panjang_karakter[dok$id_sumber == sid]; m <- matrix(0L, n, length(peneliti))');
      w('    for (i in which(s$id_sumber == sid)) if (s$akhir[i] > s$awal[i]) m[(s$awal[i] + 1):s$akhir[i], match(s$peneliti[i], peneliti)] <- 1L');
      w('    k1 <- rowSums(m); mu <- ncol(m); o[2, 2] <- o[2, 2] + sum(k1 * (k1 - 1)) / (mu - 1); o[1, 1] <- o[1, 1] + sum((mu - k1) * (mu - k1 - 1)) / (mu - 1)');
      w('    o[1, 2] <- o[1, 2] + sum(k1 * (mu - k1)) / (mu - 1); o[2, 1] <- o[1, 2] }');
      w('  nc <- rowSums(o); n <- sum(nc); 1 - (n - 1) * (o[1, 2] + o[2, 1]) / (2 * nc[1] * nc[2]) }');
      w('app_ak <- c(' + alpha.map(function (k) { return rstr(k.codeName); }).join(', ') + ')');
      w('app_alpha <- c(' + alpha.map(function (k) { return rnum(k.alpha); }).join(', ') + ')');
      w('r_alpha <- vapply(app_ak, alfa_kode, 0); print(round(r_alpha, 3))');
      w('cek("' + (en ? "Krippendorff's alpha per code" : 'Alfa Krippendorff per kode') + '", r_alpha, app_alpha)');
      w('');
    }
    w('# ---- 7. ' + (en ? 'Code co-occurrence (overlapping segments) between top-level codes' : 'Ko-okurensi kode (segmen tumpang tindih) antar kode induk'));
    w('induk2 <- unique(sub(" \\\\\\\\ .*$", "", kode$kode))');
    w('ko <- outer(induk2, induk2, Vectorize(function(x, y) { sx <- seg[sub(" \\\\\\\\ .*$", "", seg$kode) == x, ]; sy <- seg[sub(" \\\\\\\\ .*$", "", seg$kode) == y, ];');
    w('  sum(vapply(seq_len(nrow(sx)), function(i) any(sy$id_sumber == sx$id_sumber[i] & sy$awal < sx$akhir[i] & sx$awal[i] < sy$akhir), TRUE)) }))');
    w('dimnames(ko) <- list(induk2, induk2); print(ko)');
    w('');
    w('# ---- ' + (en ? 'Summary' : 'Ringkasan'));
    w('if (length(gagal)) { message("' + (en ? 'Steps that differ: ' : 'Langkah yang berbeda: ') + '", paste(gagal, collapse = "; ")) } else message("' + (en ? 'All checks match Primajana Q.' : 'Semua pengecekan cocok dengan Primajana Q.') + '")');
    w('sessionInfo()');
    files.push({ name: 'analisis_kualitatif.R', data: R.join('\n') + '\n' });
    files.push({ name: 'primajana-q.Rproj', data: 'Version: 1.0\n\nRestoreWorkspace: No\nSaveWorkspace: No\nAlwaysSaveHistory: Default\n\nEnableCodeIndexing: Yes\nEncoding: UTF-8\n' });
    // guide
    var steps = en ? [
      ['Install R and RStudio', 'Download R from https://cloud.r-project.org and RStudio Desktop from https://posit.co/download/rstudio-desktop/.'],
      ['Open the project', 'Extract this zip, then double-click primajana-q.Rproj. RStudio opens with the folder as working directory.'],
      ['Open the script', 'Open analisis_kualitatif.R in the Files pane. Run it step by step with Ctrl+Enter. Packages are installed automatically the first time (internet needed).'],
      ['Read the checks', 'After each step the Console shows [OK] when R reproduces Primajana Q, or [BEDA/DIFF] with both numbers. Small differences can come from emoji or other characters outside the basic plane.'],
      ['Go further', 'data/proyek.qdpx can be opened in NVivo, ATLAS.ti or MAXQDA. The CSV files can be analysed with quanteda, tidytext or RQDA-style workflows.']
    ] : [
      ['Pasang R dan RStudio', 'Unduh R dari https://cloud.r-project.org dan RStudio Desktop dari https://posit.co/download/rstudio-desktop/.'],
      ['Buka proyek', 'Ekstrak zip ini, lalu klik dua kali primajana-q.Rproj. RStudio terbuka dengan folder ini sebagai folder kerja.'],
      ['Buka skrip', 'Buka analisis_kualitatif.R di panel Files. Jalankan langkah demi langkah dengan Ctrl+Enter. Paket dipasang otomatis saat pertama kali (perlu internet).'],
      ['Baca pengecekan', 'Setelah setiap langkah, Console menampilkan [OK] bila R menghasilkan angka yang sama dengan Primajana Q, atau [BEDA/DIFF] beserta kedua angkanya. Perbedaan kecil bisa berasal dari emoji atau karakter khusus.'],
      ['Lanjutan', 'data/proyek.qdpx dapat dibuka di NVivo, ATLAS.ti, atau MAXQDA. Berkas CSV dapat dianalisis lebih lanjut dengan quanteda atau tidytext.']
    ];
    var guide = P.docx.build({ title: en ? 'Primajana Q → RStudio guide' : 'Panduan Primajana Q → RStudio', subtitle: String(p.name), lang: lang, footer: 'Primajana Q',
      blocks: [{ type: 'heading', text: en ? 'Steps' : 'Langkah', level: 1 }].concat([].concat.apply([], steps.map(function (s, i) { return [{ type: 'heading', text: (i + 1) + '. ' + s[0], level: 2 }, { type: 'para', text: s[1] }]; })))
        .concat([{ type: 'heading', text: en ? 'Files' : 'Berkas', level: 1 }, { type: 'table', cols: [en ? 'File' : 'Berkas', en ? 'Contents' : 'Isi'], rows: [
          ['data/dokumen/*.txt', en ? 'Text of each source (UTF-8)' : 'Teks setiap sumber (UTF-8)'], ['data/segmen_terkode.csv', en ? 'Coded segments: code, source, researcher, start, end (code points), text' : 'Segmen terkode: kode, sumber, peneliti, awal, akhir (karakter Unicode), teks'],
          ['data/kode.csv', 'Codebook'], ['data/kasus.csv', en ? 'Cases and attributes' : 'Kasus dan atribut'], ['data/kasus_segmen.csv', en ? 'Text belonging to each case' : 'Bagian teks milik setiap kasus'], ['data/proyek.qdpx', 'REFI-QDA (NVivo, ATLAS.ti, MAXQDA)']] }]) });
    files.push({ name: en ? 'GUIDE-R.docx' : 'PANDUAN-R.docx', data: guide });
    return Q.exportProject(p, getBlob).then(function (q) {
      files.push({ name: 'data/proyek.qdpx', data: q });
      return P.zip.writeDeflated(files);
    });
  }
  P.rexport = { build: build };
})(PJQ);
if (typeof module !== 'undefined' && module.exports) module.exports = PJQ;
