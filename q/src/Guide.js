/*
 * Primajana Q: methodological guidance (Bahasa Indonesia & English).
 *   methods  – qualitative approaches with steps that point to features of the app (Navigator)
 *   decide   – a short decision tree to choose an approach
 *   library  – what each query and visualisation is, when to use it and how to read it
 *   coreq / srqr – reporting checklists (Tong et al., 2007; O'Brien et al., 2014), item labels paraphrased
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  function L(id, en) { return { id: id, en: en }; }

  // step.do: actions the Navigator can open: import, codes, code, memo, query:<id>, map, framework, cases, report, checklist, autocode, coders
  var methods = [
    { id: 'thematic', name: L('Analisis tematik (Braun & Clarke)', 'Thematic analysis (Braun & Clarke)'),
      ref: 'Braun V, Clarke V. Using thematic analysis in psychology. Qual Res Psychol. 2006;3(2):77–101. · Braun V, Clarke V. Thematic Analysis: A Practical Guide. SAGE; 2021.',
      when: L('Mencari pola makna (tema) lintas data wawancara, FGD, atau jawaban terbuka. Fleksibel: induktif (dari data) maupun deduktif (dari teori).', 'Finding patterns of meaning (themes) across interviews, focus groups or open-ended answers. Flexible: inductive (data-driven) or deductive (theory-driven).'),
      steps: [
        { t: L('Familiarisasi dengan data', 'Familiarising yourself with the data'), d: L('Baca ulang setiap transkrip. Tulis memo berisi kesan awal dan gagasan. Frekuensi kata dan awan kata membantu melihat istilah yang menonjol.', 'Read each transcript repeatedly. Write memos with first impressions and ideas. Word frequency and word clouds help spot salient terms.'), do: ['memo', 'query:wordfreq'] },
        { t: L('Membuat kode awal', 'Generating initial codes'), d: L('Tandai bagian teks yang bermakna dan beri kode secara sistematis di seluruh data. Pakai kode in vivo untuk istilah partisipan sendiri.', 'Mark meaningful passages and code them systematically across the data set. Use in vivo codes for participants\' own words.'), do: ['codes'] },
        { t: L('Mencari tema', 'Searching for themes'), d: L('Kelompokkan kode menjadi calon tema dengan menyeret kode ke bawah kode induk. Peta pikiran dan analisis klaster membantu melihat kode yang berdekatan.', 'Group codes into candidate themes by dragging codes under a parent code. Mind maps and cluster analysis show which codes belong together.'), do: ['map', 'query:cluster'] },
        { t: L('Meninjau tema', 'Reviewing themes'), d: L('Periksa apakah kutipan dalam setiap tema koheren dan apakah tema mencerminkan keseluruhan data. Kueri coding dan matriks coding menguji tema terhadap kasus dan atribut.', 'Check that the extracts in each theme are coherent and that themes reflect the whole data set. Coding and matrix queries test themes against cases and attributes.'), do: ['query:matrix', 'query:codingquery'] },
        { t: L('Mendefinisikan dan menamai tema', 'Defining and naming themes'), d: L('Tulis deskripsi setiap tema di properti kode: inti tema, batasnya, dan hubungannya dengan tema lain.', 'Write a description of each theme in the code properties: its essence, its boundaries and how it relates to other themes.'), do: ['codes'] },
        { t: L('Menulis laporan', 'Producing the report'), d: L('Susun narasi dengan kutipan yang paling mewakili. Laporan Word memuat tabel tema–subtema–kutipan dan codebook.', 'Write the narrative with the most telling extracts. The Word report contains a theme–subtheme–quote table and the codebook.'), do: ['report', 'checklist'] }
      ] },
    { id: 'content', name: L('Analisis isi kualitatif (Hsieh & Shannon)', 'Qualitative content analysis (Hsieh & Shannon)'),
      ref: 'Hsieh HF, Shannon SE. Three approaches to qualitative content analysis. Qual Health Res. 2005;15(9):1277–88. · Elo S, Kyngäs H. The qualitative content analysis process. J Adv Nurs. 2008;62(1):107–15.',
      when: L('Mengategorikan isi teks secara sistematis. Konvensional: kategori muncul dari data. Terarah: kategori dari teori atau penelitian sebelumnya. Sumatif: menghitung kata kunci lalu menafsirkan konteksnya.', 'Categorising text content systematically. Conventional: categories emerge from data. Directed: categories come from theory or earlier research. Summative: counting keywords, then interpreting their context.'),
      steps: [
        { t: L('Tentukan unit analisis', 'Decide the unit of analysis'), d: L('Misalnya kalimat, paragraf, atau satu jawaban survei. Catat keputusan ini di memo metode.', 'For example a sentence, a paragraph or one survey answer. Record this decision in a method memo.'), do: ['memo'] },
        { t: L('Siapkan kategori', 'Prepare the categories'), d: L('Konvensional: biarkan kategori muncul saat membaca. Terarah: buat codebook dari teori (mis. Health Belief Model) sebelum coding, lengkap dengan definisinya.', 'Conventional: let categories emerge while reading. Directed: build a codebook from theory (e.g. the Health Belief Model) before coding, with definitions.'), do: ['codes'] },
        { t: L('Coding dan uji keandalan', 'Code and test reliability'), d: L('Dua peneliti melakukan coding pada sebagian data secara terpisah, lalu bandingkan dengan kappa Cohen atau alfa Krippendorff. Perbaiki definisi kode bila kesepakatan rendah.', 'Two researchers code part of the data independently, then compare with Cohen\'s kappa or Krippendorff\'s alpha. Refine code definitions when agreement is low.'), do: ['coders', 'query:kappa', 'query:alpha'] },
        { t: L('Hitung dan bandingkan', 'Count and compare'), d: L('Ringkasan coding, matriks coding menurut atribut, dan tabulasi silang menunjukkan seberapa sering kategori muncul di setiap kelompok.', 'The coding summary, matrix coding by attribute and crosstabs show how often categories appear in each group.'), do: ['query:codesummary', 'query:crosstab'] },
        { t: L('Sumatif: kata kunci dalam konteks', 'Summative: keywords in context'), d: L('Pakai pencarian teks dan pohon kata untuk melihat bagaimana kata kunci dipakai, bukan hanya seberapa sering.', 'Use text search and word trees to see how keywords are used, not only how often.'), do: ['query:textsearch', 'query:wordtree'] },
        { t: L('Laporkan', 'Report'), d: L('Laporkan kategori, definisi, contoh kutipan, frekuensi, dan nilai keandalan.', 'Report categories, definitions, example quotes, frequencies and reliability values.'), do: ['report', 'checklist'] }
      ] },
    { id: 'grounded', name: L('Grounded theory (Strauss & Corbin; Charmaz)', 'Grounded theory (Strauss & Corbin; Charmaz)'),
      ref: 'Corbin J, Strauss A. Basics of Qualitative Research. 4th ed. SAGE; 2015. · Charmaz K. Constructing Grounded Theory. 2nd ed. SAGE; 2014.',
      when: L('Membangun teori atau model penjelas dari data tentang suatu proses sosial, misalnya bagaimana pasien memutuskan berhenti minum obat.', 'Building a theory or explanatory model from data about a social process, for example how patients decide to stop taking medication.'),
      steps: [
        { t: L('Coding terbuka / awal', 'Open / initial coding'), d: L('Coding baris demi baris, banyak memakai kode in vivo dan kata kerja (gerund) yang menggambarkan tindakan.', 'Code line by line, using many in vivo codes and gerunds that describe actions.'), do: ['codes'] },
        { t: L('Menulis memo', 'Memo writing'), d: L('Tulis memo analitis sepanjang proses: definisi kategori, perbandingan, dan pertanyaan yang muncul.', 'Write analytic memos throughout: category definitions, comparisons and emerging questions.'), do: ['memo'] },
        { t: L('Perbandingan konstan', 'Constant comparison'), d: L('Bandingkan kutipan antar kasus dengan matriks coding dan kueri coding menurut atribut.', 'Compare extracts across cases with matrix coding and coding queries by attribute.'), do: ['query:matrix'] },
        { t: L('Coding aksial / terfokus', 'Axial / focused coding'), d: L('Susun kategori dan subkategori, lalu buat relasi (sebab, kondisi, strategi, akibat) di peta konsep.', 'Organise categories and subcategories, then draw relationships (causes, conditions, strategies, consequences) in a concept map.'), do: ['map', 'codes'] },
        { t: L('Saturasi teoretis', 'Theoretical saturation'), d: L('Kurva saturasi menunjukkan berapa kode baru yang muncul pada setiap dokumen. Bila beberapa dokumen terakhir tidak memunculkan kode baru, kategori mungkin sudah jenuh.', 'The saturation curve shows how many new codes each document produced. When the last few documents add no new codes, categories may be saturated.'), do: ['query:saturation'] },
        { t: L('Coding selektif / teoretis', 'Selective / theoretical coding'), d: L('Tentukan kategori inti dan tulis model teori yang menghubungkan semua kategori.', 'Identify the core category and write the theoretical model that links all categories.'), do: ['map', 'report'] }
      ] },
    { id: 'framework', name: L('Analisis framework (Ritchie & Spencer)', 'Framework analysis (Ritchie & Spencer)'),
      ref: 'Gale NK, Heath G, Cameron E, Rashid S, Redwood S. Using the framework method for the analysis of qualitative data in multi-disciplinary health research. BMC Med Res Methodol. 2013;13:117.',
      when: L('Penelitian kebijakan dan layanan kesehatan dengan pertanyaan yang sudah jelas, banyak kasus, dan tim peneliti. Hasilnya matriks kasus × tema yang mudah dibandingkan.', 'Applied health and policy research with defined questions, many cases and a research team. The result is a case × theme matrix that is easy to compare.'),
      steps: [
        { t: L('Transkripsi dan familiarisasi', 'Transcription and familiarisation'), d: L('Impor transkrip, tetapkan setiap partisipan sebagai kasus dengan atributnya (umur, puskesmas, lama sakit).', 'Import transcripts and make each participant a case with attributes (age, clinic, illness duration).'), do: ['import', 'cases'] },
        { t: L('Kerangka analitis', 'Analytical framework'), d: L('Coding beberapa transkrip pertama secara terbuka, lalu sepakati kerangka kode bersama tim.', 'Openly code the first few transcripts, then agree an analytical framework of codes with the team.'), do: ['codes', 'coders'] },
        { t: L('Indeksasi', 'Indexing'), d: L('Terapkan kerangka pada seluruh transkrip.', 'Apply the framework to all transcripts.'), do: ['codes'] },
        { t: L('Charting ke matriks framework', 'Charting into the framework matrix'), d: L('Buat matriks framework (kasus × kode). Isi setiap sel dengan ringkasan; tombol isi otomatis menarik kutipan yang sudah dikode.', 'Create a framework matrix (cases × codes). Summarise each cell; auto-fill pulls the coded extracts.'), do: ['framework'] },
        { t: L('Interpretasi', 'Interpretation'), d: L('Bandingkan baris (kasus) dan kolom (tema) untuk menemukan pola, tipologi, dan penjelasan. Tabulasi silang menurut atribut membantu.', 'Compare rows (cases) and columns (themes) for patterns, typologies and explanations. Crosstabs by attribute help.'), do: ['query:crosstab', 'report'] }
      ] },
    { id: 'ipa', name: L('Fenomenologi / IPA (Smith)', 'Phenomenology / IPA (Smith)'),
      ref: 'Smith JA, Flowers P, Larkin M. Interpretative Phenomenological Analysis: Theory, Method and Research. 2nd ed. SAGE; 2022.',
      when: L('Memahami pengalaman hidup (lived experience) sekelompok kecil partisipan yang homogen secara mendalam, misalnya pengalaman hidup dengan diabetes.', 'Understanding the lived experience of a small, homogeneous group in depth, for example living with diabetes.'),
      steps: [
        { t: L('Membaca dan membaca ulang', 'Reading and re-reading'), d: L('Fokus pada satu kasus pada satu waktu.', 'Focus on one case at a time.'), do: ['import'] },
        { t: L('Catatan eksploratif', 'Exploratory notes'), d: L('Tambahkan anotasi deskriptif, linguistik, dan konseptual pada teks.', 'Add descriptive, linguistic and conceptual annotations to the text.'), do: ['codes'] },
        { t: L('Pernyataan pengalaman (tema emergen)', 'Experiential statements (emergent themes)'), d: L('Ubah catatan menjadi kode yang menangkap makna pengalaman.', 'Turn notes into codes that capture experiential meaning.'), do: ['codes'] },
        { t: L('Mencari keterkaitan', 'Searching for connections'), d: L('Kelompokkan tema per kasus (peta pikiran, klaster), lalu lanjut ke kasus berikutnya.', 'Cluster themes within each case (mind map, clusters), then move to the next case.'), do: ['map', 'query:cluster'] },
        { t: L('Pola lintas kasus', 'Patterns across cases'), d: L('Matriks coding kasus × tema menunjukkan tema kelompok (group experiential themes).', 'A case × theme matrix shows the group experiential themes.'), do: ['query:matrix', 'report'] }
      ] },
    { id: 'casestudy', name: L('Studi kasus (Yin)', 'Case study (Yin)'),
      ref: 'Yin RK. Case Study Research and Applications: Design and Methods. 6th ed. SAGE; 2018.',
      when: L('Memahami satu atau beberapa kasus terbatas (puskesmas, program, kebijakan) dalam konteks nyata dengan banyak sumber data: wawancara, dokumen, observasi, foto.', 'Understanding one or a few bounded cases (clinics, programmes, policies) in their real-world context with many data sources: interviews, documents, observation, photos.'),
      steps: [
        { t: L('Basis data studi kasus', 'Case study database'), d: L('Impor semua jenis sumber dan tetapkan kasus (mis. Puskesmas A, B) dengan atributnya.', 'Import all kinds of sources and define cases (e.g. Clinic A, B) with attributes.'), do: ['import', 'cases'] },
        { t: L('Proposisi dan pencocokan pola', 'Propositions and pattern matching'), d: L('Buat kode dari proposisi teoretis, lalu periksa apakah data cocok dengan pola yang diharapkan.', 'Create codes from theoretical propositions, then check whether the data match the expected pattern.'), do: ['codes', 'query:codingquery'] },
        { t: L('Analisis dalam kasus', 'Within-case analysis'), d: L('Ringkas setiap kasus di memo kasus dan peta konsep.', 'Summarise each case in a case memo and a concept map.'), do: ['memo', 'map'] },
        { t: L('Sintesis lintas kasus', 'Cross-case synthesis'), d: L('Matriks framework dan matriks coding membandingkan kasus.', 'Framework and matrix coding compare cases.'), do: ['framework', 'query:matrix'] },
        { t: L('Triangulasi dan laporan', 'Triangulation and report'), d: L('Tunjukkan bukti dari berbagai sumber untuk setiap temuan.', 'Show evidence from several sources for each finding.'), do: ['report'] }
      ] }
  ];

  var decide = {
    q: L('Apa yang paling ingin Anda capai dengan analisis ini?', 'What do you most want to achieve with this analysis?'),
    options: [
      { label: L('Menemukan pola atau tema dalam pengalaman dan pandangan partisipan', 'Find patterns or themes in participants\' experiences and views'), next: {
        q: L('Apakah Anda sudah punya pertanyaan yang tetap dan banyak kasus untuk dibandingkan (mis. evaluasi program)?', 'Do you have fixed questions and many cases to compare (e.g. programme evaluation)?'),
        options: [{ label: L('Ya, pertanyaan tetap dan perbandingan antar kasus penting', 'Yes, fixed questions and comparing cases matters'), pick: 'framework' }, { label: L('Tidak, tema boleh muncul dari data', 'No, themes may emerge from the data'), pick: 'thematic' }] } },
      { label: L('Membangun teori atau model tentang suatu proses', 'Build a theory or model of a process'), pick: 'grounded' },
      { label: L('Memahami makna pengalaman hidup beberapa orang secara mendalam', 'Understand the meaning of a few people\'s lived experience in depth'), pick: 'ipa' },
      { label: L('Mengategorikan atau menghitung isi teks, atau menguji kategori dari teori', 'Categorise or count text content, or test categories from theory'), pick: 'content' },
      { label: L('Memahami satu atau beberapa kasus (lembaga, program) dari banyak sumber', 'Understand one or a few cases (organisations, programmes) from many sources'), pick: 'casestudy' }
    ]
  };

  // feature library: id must match a query id in Queries.js where applicable
  var library = {
    wordfreq: { what: L('Menghitung kata yang paling sering muncul, tanpa kata umum (stop word). Bisa dikelompokkan menurut kata dasar atau sinonim.', 'Counts the most frequent words, excluding common stop words. Can be grouped by stem or synonym.'),
      when: L('Awal analisis untuk mengenali istilah penting, atau analisis isi sumatif.', 'Early in analysis to spot important terms, or for summative content analysis.'),
      read: L('Frekuensi tinggi menunjukkan topik yang sering dibicarakan, bukan otomatis yang paling penting. Selalu baca konteksnya (klik kata).', 'High frequency shows what is talked about often, not necessarily what matters most. Always read the context (click a word).') },
    textsearch: { what: L('Mencari kata, frasa, wildcard (obat*), kata mirip (obat~), dan kombinasi AND/OR/NOT/NEAR di semua sumber.', 'Finds words, phrases, wildcards (drug*), similar words (drug~) and AND/OR/NOT/NEAR combinations in all sources.'),
      when: L('Menemukan semua bagian tentang topik tertentu, atau autocoding cepat: hasil bisa disimpan sebagai kode.', 'Finding every passage on a topic, or quick autocoding: results can be saved as a code.'),
      read: L('Perluasan konteks (kalimat/paragraf) menentukan berapa banyak teks di sekitar kata yang ikut diambil.', 'Context spread (sentence/paragraph) decides how much surrounding text is included.') },
    wordtree: { what: L('Pohon kata menampilkan kata-kata yang mengikuti atau mendahului suatu kata/frasa.', 'A word tree shows the words that follow or precede a word or phrase.'),
      when: L('Melihat bagaimana partisipan memakai istilah tertentu (mis. "obat" → "habis", "mahal").', 'Seeing how participants use a term (e.g. "medicine" → "ran out", "expensive").'),
      read: L('Cabang yang tebal/besar adalah kelanjutan yang sering muncul.', 'Larger branches are frequent continuations.') },
    codingquery: { what: L('Menemukan teks yang dikode dengan kombinasi kode (DAN, ATAU, KECUALI, DEKAT), dibatasi menurut atribut kasus.', 'Finds text coded with combinations of codes (AND, OR, NOT, NEAR), restricted by case attributes.'),
      when: L('Menjawab pertanyaan seperti "Apa yang dikatakan perempuan > 50 tahun tentang hambatan biaya?"', 'Answering questions such as "What do women over 50 say about cost barriers?"'),
      read: L('Hasil berupa kutipan; jumlah referensi dan sumber ditampilkan. Simpan sebagai kode untuk analisis lanjutan.', 'Results are extracts with reference and source counts. Save them as a code for further analysis.') },
    matrix: { what: L('Tabel silang kode × kode, kasus, atau nilai atribut. Setiap sel berisi irisan coding.', 'A cross-table of codes × codes, cases or attribute values. Each cell holds the intersecting coding.'),
      when: L('Membandingkan tema antar kelompok (laki-laki vs perempuan, puskesmas A vs B) atau melihat keterkaitan dua tema.', 'Comparing themes between groups (men vs women, clinic A vs B) or how two themes relate.'),
      read: L('Angka menunjukkan banyaknya referensi/sumber/kasus. Klik sel untuk membaca kutipannya; angka saja tidak cukup untuk menarik kesimpulan kualitatif.', 'Numbers show references/sources/cases. Click a cell to read its extracts; numbers alone are not enough for qualitative conclusions.') },
    crosstab: { what: L('Menghitung berapa kasus pada setiap nilai atribut yang memiliki coding pada setiap kode, beserta persentasenya.', 'Counts how many cases with each attribute value were coded at each code, with percentages.'),
      when: L('Analisis framework, studi kasus, dan metode campuran.', 'Framework analysis, case studies and mixed methods.'),
      read: L('Persentase dihitung terhadap jumlah kasus di kolom. Perbedaan persentase adalah petunjuk untuk ditelusuri, bukan uji statistik.', 'Percentages are of the cases in the column. Differences are leads to explore, not statistical tests.') },
    compound: { what: L('Menggabungkan pencarian teks dengan coding: kata yang muncul di dalam/di luar kode tertentu.', 'Combines a text search with coding: words found inside or outside a code.'),
      when: L('Mis. "biaya" di dalam kode Hambatan, atau di luar kode itu (yang mungkin terlewat saat coding).', 'E.g. "cost" inside the Barriers code, or outside it (possibly missed while coding).'), read: L('Hasil berupa kutipan.', 'Results are extracts.') },
    group: { what: L('Mendaftar item yang terkait dengan setiap kode: sumber, kasus, kode lain yang tumpang tindih, memo, relasi.', 'Lists items related to each code: sources, cases, overlapping codes, memos, relationships.'),
      when: L('Menelusuri jejaring sebuah tema.', 'Tracing the network around a theme.'), read: L('Kode yang sering tumpang tindih mungkin berkaitan atau perlu digabung.', 'Codes that overlap often may be related or need merging.') },
    cooccur: { what: L('Matriks dan jaringan kode yang muncul bersama (tumpang tindih, paragraf yang sama, atau sumber yang sama).', 'A matrix and network of codes that occur together (overlapping, same paragraph or same source).'),
      when: L('Mencari hubungan antar tema dan calon tema induk.', 'Finding relationships between themes and candidate parent themes.'), read: L('Garis tebal = sering muncul bersama.', 'Thick lines = co-occur often.') },
    kappa: { what: L('Perbandingan coding dua peneliti per kode dan sumber: persentase kesepakatan dan kappa Cohen dihitung per karakter (seperti NVivo) atau per paragraf.', 'Compares two researchers\' coding per code and source: percentage agreement and Cohen\'s kappa per character (as in NVivo) or per paragraph.'),
      when: L('Menguji konsistensi codebook pada analisis isi atau tim peneliti.', 'Testing codebook consistency in content analysis or team research.'),
      read: L('κ < 0,40 rendah, 0,41–0,60 sedang, 0,61–0,80 substansial, > 0,80 hampir sempurna (Landis & Koch, 1977). Kesepakatan tinggi pada teks yang sebagian besar tidak dikode bisa menipu; lihat juga kappa.', 'κ < 0.40 low, 0.41–0.60 moderate, 0.61–0.80 substantial, > 0.80 almost perfect (Landis & Koch, 1977). High agreement on mostly uncoded text can mislead; look at kappa too.') },
    alpha: { what: L('Alfa Krippendorff (nominal) untuk dua peneliti atau lebih, per kode, pada unit karakter atau paragraf.', 'Krippendorff\'s alpha (nominal) for two or more researchers, per code, on character or paragraph units.'),
      when: L('Tim dengan lebih dari dua coder atau bila diminta jurnal.', 'Teams with more than two coders or when a journal asks for it.'),
      read: L('α ≥ 0,800 dapat diandalkan; 0,667–0,800 hanya untuk kesimpulan sementara (Krippendorff, 2004).', 'α ≥ 0.800 is reliable; 0.667–0.800 only for tentative conclusions (Krippendorff, 2004).') },
    cluster: { what: L('Mengelompokkan kode atau sumber yang mirip berdasarkan kemiripan kata (Pearson) atau coding (Jaccard/Sørensen) dengan pengelompokan hierarkis.', 'Groups similar codes or sources by word similarity (Pearson) or coding similarity (Jaccard/Sørensen) using hierarchical clustering.'),
      when: L('Fase mencari tema: kode yang berdekatan bisa menjadi satu tema.', 'Searching for themes: nearby codes may form one theme.'), read: L('Item yang bergabung di jarak kecil paling mirip.', 'Items that join at small distances are most similar.') },
    hierarchy: { what: L('Diagram tree map dan sunburst ukuran kode menurut jumlah referensi atau sumber.', 'Tree map and sunburst of code sizes by references or sources.'),
      when: L('Melihat struktur codebook dan tema yang dominan.', 'Seeing codebook structure and dominant themes.'), read: L('Luas kotak sebanding dengan banyaknya coding.', 'Box area is proportional to coding.') },
    comparison: { what: L('Diagram perbandingan dua kasus/sumber: kode yang sama-sama dimiliki dan yang khas masing-masing.', 'Comparison diagram of two cases/sources: shared codes and codes unique to each.'),
      when: L('Membandingkan dua partisipan atau dua lokasi.', 'Comparing two participants or two sites.'), read: L('Kode di tengah dimiliki keduanya.', 'Codes in the middle are shared.') },
    sentiment: { what: L('Menilai sentimen kalimat/paragraf dengan kamus kata bahasa Indonesia (termasuk bahasa sehari-hari) dan Inggris, memperhitungkan negasi ("tidak puas") dan penguat ("sangat").', 'Scores sentence/paragraph sentiment with Indonesian (including everyday spelling) and English word lists, handling negation ("not satisfied") and intensifiers ("very").'),
      when: L('Gambaran cepat sikap terhadap layanan, misalnya pada jawaban terbuka survei kepuasan.', 'A quick view of attitudes to services, e.g. open answers in satisfaction surveys.'),
      read: L('Penilaian otomatis bisa keliru pada sarkasme dan istilah klinis (mis. "tekanan darah tinggi"). Tinjau hasilnya sebelum dipakai.', 'Automatic scoring can miss sarcasm and clinical terms (e.g. "high blood pressure"). Review before use.') },
    saturation: { what: L('Kurva jumlah kode baru dan kumulatif menurut urutan dokumen.', 'A curve of new and cumulative codes by document order.'),
      when: L('Mendukung argumen kecukupan sampel (saturasi data/kode).', 'Supporting arguments about sample adequacy (data/code saturation).'),
      read: L('Kurva yang mendatar menunjukkan sedikit kode baru. Saturasi makna juga perlu dinilai, tidak hanya jumlah kode (Hennink dkk., 2017).', 'A flattening curve means few new codes. Meaning saturation should also be judged, not only code counts (Hennink et al., 2017).') },
    codesummary: { what: L('Tabel semua kode dengan jumlah sumber, referensi, kasus, dan cakupan.', 'A table of all codes with sources, references, cases and coverage.'), when: L('Ringkasan codebook untuk laporan.', 'A codebook summary for the report.'), read: L('Referensi = potongan teks yang dikode.', 'References = coded passages.') },
    sourcesummary: { what: L('Kepadatan coding per sumber: kode, referensi, persentase teks yang dikode.', 'Coding density per source: codes, references, percentage of text coded.'), when: L('Memeriksa dokumen yang belum selesai dikode.', 'Checking documents not fully coded yet.'), read: L('Cakupan rendah bisa berarti dokumen belum dikode.', 'Low coverage may mean a document is not coded yet.') },
    projectmap: { what: L('Peta proyek menampilkan kode, kasus, sumber, dan relasi sebagai jaringan.', 'A project map shows codes, cases, sources and relationships as a network.'), when: L('Menjelaskan model atau struktur temuan.', 'Explaining a model or the structure of findings.'), read: L('Garis berlabel adalah relasi yang Anda buat.', 'Labelled lines are relationships you created.') },
    framework: { what: L('Matriks kasus × kode berisi ringkasan peneliti, dengan kutipan otomatis sebagai bahan.', 'A cases × codes matrix of researcher summaries, with auto-filled extracts as material.'), when: L('Metode framework (Gale dkk., 2013).', 'The framework method (Gale et al., 2013).'), read: L('Bandingkan per baris dan per kolom.', 'Compare along rows and columns.') }
  };

  // COREQ: 32 items in 3 domains (Tong A, Sainsbury P, Craig J. Int J Qual Health Care. 2007;19(6):349–57)
  var coreq = [
    { d: L('Domain 1: Tim peneliti dan refleksivitas', 'Domain 1: Research team and reflexivity'), items: [
      ['1', L('Pewawancara/fasilitator', 'Interviewer/facilitator')], ['2', L('Kredensial peneliti', 'Credentials')], ['3', L('Pekerjaan', 'Occupation')], ['4', L('Jenis kelamin', 'Gender')],
      ['5', L('Pengalaman dan pelatihan', 'Experience and training')], ['6', L('Hubungan sebelum penelitian', 'Relationship established')], ['7', L('Pengetahuan partisipan tentang pewawancara', 'Participant knowledge of the interviewer')], ['8', L('Karakteristik pewawancara (bias, asumsi, minat)', 'Interviewer characteristics (bias, assumptions, interests)')]] },
    { d: L('Domain 2: Desain studi', 'Domain 2: Study design'), items: [
      ['9', L('Orientasi metodologis dan teori', 'Methodological orientation and theory')], ['10', L('Pengambilan sampel', 'Sampling')], ['11', L('Cara pendekatan partisipan', 'Method of approach')], ['12', L('Besar sampel', 'Sample size')],
      ['13', L('Penolakan/pengunduran diri', 'Non-participation')], ['14', L('Tempat pengumpulan data', 'Setting of data collection')], ['15', L('Kehadiran orang lain', 'Presence of non-participants')], ['16', L('Deskripsi sampel', 'Description of sample')],
      ['17', L('Panduan wawancara', 'Interview guide')], ['18', L('Wawancara ulang', 'Repeat interviews')], ['19', L('Rekaman audio/visual', 'Audio/visual recording')], ['20', L('Catatan lapangan', 'Field notes')],
      ['21', L('Durasi', 'Duration')], ['22', L('Saturasi data', 'Data saturation')], ['23', L('Transkrip dikembalikan ke partisipan', 'Transcripts returned')]] },
    { d: L('Domain 3: Analisis dan temuan', 'Domain 3: Analysis and findings'), items: [
      ['24', L('Jumlah pengode data', 'Number of data coders')], ['25', L('Deskripsi pohon kode', 'Description of the coding tree')], ['26', L('Asal-usul tema', 'Derivation of themes')], ['27', L('Perangkat lunak', 'Software')],
      ['28', L('Pengecekan oleh partisipan', 'Participant checking')], ['29', L('Kutipan disajikan', 'Quotations presented')], ['30', L('Konsistensi data dan temuan', 'Data and findings consistent')], ['31', L('Kejelasan tema utama', 'Clarity of major themes')], ['32', L('Kejelasan tema minor', 'Clarity of minor themes')]] }
  ];
  // SRQR: 21 items (O'Brien BC, Harris IB, Beckman TJ, Reed DA, Cook DA. Acad Med. 2014;89(9):1245–51)
  var srqr = [
    { d: L('Judul dan abstrak', 'Title and abstract'), items: [['S1', L('Judul', 'Title')], ['S2', L('Abstrak', 'Abstract')]] },
    { d: L('Pendahuluan', 'Introduction'), items: [['S3', L('Rumusan masalah', 'Problem formulation')], ['S4', L('Tujuan atau pertanyaan penelitian', 'Purpose or research question')]] },
    { d: L('Metode', 'Methods'), items: [['S5', L('Pendekatan kualitatif dan paradigma', 'Qualitative approach and research paradigm')], ['S6', L('Karakteristik dan refleksivitas peneliti', 'Researcher characteristics and reflexivity')], ['S7', L('Konteks', 'Context')],
      ['S8', L('Strategi pengambilan sampel', 'Sampling strategy')], ['S9', L('Isu etik', 'Ethical issues pertaining to human subjects')], ['S10', L('Metode pengumpulan data', 'Data collection methods')], ['S11', L('Instrumen dan teknologi pengumpulan data', 'Data collection instruments and technologies')],
      ['S12', L('Unit studi', 'Units of study')], ['S13', L('Pengolahan data', 'Data processing')], ['S14', L('Analisis data', 'Data analysis')], ['S15', L('Teknik meningkatkan kepercayaan (trustworthiness)', 'Techniques to enhance trustworthiness')]] },
    { d: L('Hasil/temuan', 'Results/findings'), items: [['S16', L('Sintesis dan interpretasi', 'Synthesis and interpretation')], ['S17', L('Kaitan dengan data empiris', 'Links to empirical data')]] },
    { d: L('Pembahasan', 'Discussion'), items: [['S18', L('Integrasi dengan penelitian sebelumnya, implikasi, keteralihan', 'Integration with prior work, implications, transferability')], ['S19', L('Keterbatasan', 'Limitations')]] },
    { d: L('Lain-lain', 'Other'), items: [['S20', L('Konflik kepentingan', 'Conflicts of interest')], ['S21', L('Pendanaan', 'Funding')]] }
  ];
  // suggestions filled from the project for some checklist items
  function suggest(p, list, item, lang) {
    var C = P.core, st = C.stats(p), en = lang === 'en', ver = (P.about && P.about.version) || '';
    var coders = p.coders.filter(function (u) { return p.codings.some(function (c) { return c.coder === u.id && c.kind === 'code'; }); }).length;
    var media = p.sources.filter(function (s) { return s.kind === 'media' && s.duration; }).map(function (s) { return s.duration; });
    var top = C.children(p.codes, '').length;
    var m = {
      coreq: {
        '12': en ? st.cases + ' cases in the project' : st.cases + ' kasus dalam proyek',
        '19': media.length ? (en ? media.length + ' audio/video recordings' : media.length + ' rekaman audio/video') : '',
        '21': media.length ? (en ? 'Mean duration ' : 'Rerata durasi ') + C.fmtTime(media.reduce(function (a, b) { return a + b; }, 0) / media.length) + ' (' + C.fmtTime(Math.min.apply(null, media)) + '–' + C.fmtTime(Math.max.apply(null, media)) + ')' : '',
        '24': coders ? (en ? coders + ' coder(s) recorded in the project' : coders + ' pengode tercatat dalam proyek') : '',
        '25': en ? p.codes.length + ' codes, ' + top + ' top-level (see codebook in the report)' : p.codes.length + ' kode, ' + top + ' kode induk (lihat codebook di laporan)',
        '27': 'Primajana Q ' + ver
      },
      srqr: {
        'S13': en ? st.sources + ' sources managed in Primajana Q ' + ver : st.sources + ' sumber dikelola di Primajana Q ' + ver,
        'S14': p.navigator && p.navigator.method ? (methods.filter(function (x) { return x.id === p.navigator.method; })[0] || { name: {} }).name[en ? 'en' : 'id'] : ''
      }
    };
    return (m[list] || {})[item] || '';
  }

  P.guide = { methods: methods, decide: decide, library: library, coreq: coreq, srqr: srqr, suggest: suggest,
    method: function (id) { return methods.filter(function (m) { return m.id === id; })[0] || null; } };
})(PJQ);
if (typeof module !== 'undefined' && module.exports) module.exports = PJQ;
