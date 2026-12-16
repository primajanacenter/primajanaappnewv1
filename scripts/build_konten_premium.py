#!/usr/bin/env python3
"""
build_konten_premium.py — mengemas konten berbayar menjadi satu file ZIP untuk diimpor ke server.

Konten berbayar (soal & materi premium) TIDAK BOLEH ada di repo GitHub publik. File sumbernya disimpan
di folder private/sumber/ (folder ini diabaikan oleh .gitignore). Skrip ini membaca folder itu lalu
menghasilkan private/konten-premium.zip berisi:

    manifest.json              daftar kelas (course) & pelajaran (lesson)
    konten/<course_id>/<file>  file HTML tiap pelajaran

Cara pakai (dari folder akar repo):
    python3 scripts/build_konten_premium.py

Setelah itu unggah private/konten-premium.zip ke Google Drive, salin ID file-nya, lalu di Apps Script
jalankan fungsi importKontenAwal() (lihat docs/SETUP.md, langkah 6).
"""
import json
import os
import re
import sys
import zipfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SRC = os.path.join(ROOT, 'private', 'sumber')
OUT = os.path.join(ROOT, 'private', 'konten-premium.zip')

SPECIAL = {
    'pendidikan-pancasila': 'Pendidikan Pancasila', 'bahasa-indonesia-tingkat-lanjut': 'Bahasa Indonesia Tingkat Lanjut',
    'bahasa-inggris-tingkat-lanjut': 'Bahasa Inggris Tingkat Lanjut', 'matematika-tingkat-lanjut': 'Matematika Tingkat Lanjut',
    'stj': 'Situational Judgement Test (SJT)', 'nkri': 'NKRI', 'uud': 'UUD 1945', 'tiu': 'TIU', 'twk': 'TWK', 'tkp': 'TKP',
    'bhineka': 'Bhinneka Tunggal Ika', 'tatanegara': 'Tata Negara', 'index': 'Ringkasan & Audio Reader',
}


def human(slug):
    if slug in SPECIAL:
        return SPECIAL[slug]
    words = [SPECIAL.get(w, w.capitalize()) for w in slug.split('-')]
    return ' '.join(words).replace('Derat', 'Deret')


def read(path):
    with open(path, encoding='utf-8', errors='ignore') as f:
        return f.read()


def tka(courses, lessons):
    d = os.path.join(SRC, 'tka')
    if not os.path.isdir(d):
        return
    files = sorted(os.listdir(d))
    mapels = sorted({m.group(1) for m in (re.match(r'^tryout-(.+)-paket-\d', f) for f in files) if m})
    for i, m in enumerate(mapels):
        cid = 'tka-' + m
        courses.append({
            'course_id': cid, 'module': 'tka', 'title': 'TKA SMA ' + human(m),
            'description': '6 paket tryout TKA ' + human(m) + ' lengkap dengan pembahasan. Paket 1 gratis.',
            'scope': 'tka.' + m, 'alt_scopes': 'tka.all,all.access', 'base_path': '/tka/sma/', 'order': 100 + i,
            'sections': 'Tryout',
        })
        for f in files:
            mm = re.match(r'^tryout-' + re.escape(m) + r'-paket-(\d)(-[A-Za-z0-9]+)?\.html$', f)
            if not mm:
                continue
            n = int(mm.group(1))
            lessons.append({
                'lesson_id': cid + '-p' + str(n), 'course_id': cid, 'section': 'Tryout', 'title': 'Paket ' + str(n),
                'kind': 'html', 'file': 'tka/' + f, 'access': 'free' if n == 1 else 'premium', 'order': n,
            })
    if 'pilih-mapel-premium.html' in files:
        courses.append({
            'course_id': 'tka-minat', 'module': 'tka', 'title': 'TKA Tes Minat Pilih Mapel',
            'description': 'Tes minat lengkap untuk memilih mata pelajaran TKA yang paling sesuai.',
            'scope': 'tka.minat', 'alt_scopes': 'tka.all,all.access', 'base_path': '/tka/sma/', 'order': 99, 'sections': 'Tes',
        })
        lessons.append({'lesson_id': 'tka-minat-1', 'course_id': 'tka-minat', 'section': 'Tes', 'title': 'Tes Minat Premium',
                        'kind': 'html', 'file': 'tka/pilih-mapel-premium.html', 'access': 'premium', 'order': 1})


def topic_course(courses, lessons, folder, cid, module, title, desc, scope, alt, base, sections, free_files, order, access_rule=None):
    d = os.path.join(SRC, folder)
    if not os.path.isdir(d):
        return
    files = sorted(f for f in os.listdir(d) if f.endswith('.html'))
    courses.append({'course_id': cid, 'module': module, 'title': title, 'description': desc, 'scope': scope,
                    'alt_scopes': alt, 'base_path': base, 'order': order, 'sections': ','.join(s for s, _ in sections)})
    n = 0
    for sec, prefixes in sections:
        group = [f for f in files if any(f.startswith(p) for p in prefixes)]
        # materi dulu, lalu soal1..3
        topics = sorted({re.sub(r'-soal\d\.html$|\.html$', '', f) for f in group})
        for t in topics:
            for f in [t + '.html'] + [t + '-soal%d.html' % k for k in (1, 2, 3)]:
                if f not in files:
                    continue
                n += 1
                is_soal = '-soal' in f
                name = human(re.sub(r'^(twk|tiu|tkp|verbal|kuantitatif|pemecahan-masalah)-', '', t)) if not t.startswith('skd-') else 'Tryout ' + t[-1]
                label = ('Latihan ' + f[-6] + ': ' if is_soal else ('' if t.startswith('skd-') else 'Materi: ')) + name
                access = 'free' if f in free_files else (access_rule(f) if access_rule else 'premium')
                lessons.append({'lesson_id': cid + '-' + f[:-5], 'course_id': cid, 'section': sec, 'title': label,
                                'kind': 'html', 'file': folder + '/' + f, 'access': access, 'order': n})


def skd_access(f):
    """Akses per bagian kelas SKD, sesuai produk Mayar lama (materi / latihan / tryout 1 / tryout 1–3)."""
    m = re.match(r'skd-paket-tryout(\d)\.html$', f)
    if m:
        n = int(m.group(1))
        return 'scope:skd.tryout1,skd.tryout3' if n == 1 else 'scope:skd.tryout3' if n <= 3 else 'premium'
    if '-soal' in f:
        return 'scope:skd.latihan'
    return 'scope:skd.materi'


def main():
    if not os.path.isdir(SRC):
        sys.exit('Folder private/sumber/ tidak ditemukan.')
    courses, lessons = [], []
    tka(courses, lessons)
    topic_course(courses, lessons, 'lpdp', 'lpdp-tbs', 'lpdp', 'Tes Bakat Skolastik (TBS) LPDP',
                 '12 materi inti (Verbal, Kuantitatif, Pemecahan Masalah, SJT) dengan 3 set latihan per materi.',
                 'lpdp.tbs', 'all.access', '/lpdp/',
                 [('Verbal', ['verbal-']), ('Kuantitatif', ['kuantitatif-']), ('Pemecahan Masalah', ['pemecahan-masalah-']), ('SJT', ['stj'])],
                 {'verbal-sinonim-antonim.html', 'verbal-sinonim-antonim-soal1.html'}, 200)
    topic_course(courses, lessons, 'cpns-dosen', 'skd-materi-inti', 'cpns', 'SKD CPNS Materi Inti dan Latihan',
                 'Materi interaktif TWK, TIU, TKP (prinsip 80/20), 3 set latihan per materi, dan 4 paket simulasi CAT.',
                 'skd.lengkap', 'cpns.premium,all.access', '/cpns-dosen/',
                 [('TWK', ['twk-']), ('TIU', ['tiu-']), ('TKP', ['tkp-']), ('Simulasi CAT', ['skd-paket-tryout'])],
                 {'twk-pancasila.html', 'twk-pancasila-soal1.html', 'tiu-pengantar.html'}, 50, skd_access)

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as z:
        for l in lessons:
            z.writestr('konten/' + l['course_id'] + '/' + os.path.basename(l['file']), read(os.path.join(SRC, l['file'])))
            l['file'] = 'konten/' + l['course_id'] + '/' + os.path.basename(l['file'])
        z.writestr('manifest.json', json.dumps({'version': 1, 'courses': courses, 'lessons': lessons}, ensure_ascii=False, indent=1))
    print('Kelas: %d · Pelajaran: %d (gratis %d, berbayar %d) → %s' % (
        len(courses), len(lessons), sum(1 for l in lessons if l['access'] == 'free'),
        sum(1 for l in lessons if l['access'] != 'free'), os.path.relpath(OUT, ROOT)))


if __name__ == '__main__':
    main()
