#!/usr/bin/env python3
"""Isi alamat server Apps Script di semua modul sekaligus.

Pakai setelah Deploy > Web app di Apps Script:
    python3 scripts/atur-server.py https://script.google.com/macros/s/AKfy.../exec

Berkas yang diubah: assets/pj/pj.js, siapcpns/assets/js/core/config.js,
mentoring/js/config.js, stats/config.js, q/config.js.
"""
import os
import re
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
FILES = ['assets/pj/pj.js', 'siapcpns/assets/js/core/config.js', 'mentoring/js/config.js', 'stats/config.js', 'q/config.js']
PATTERN = re.compile(r'https://script\.google\.com/macros/s/[^/\'"]+/exec')


def main():
    if len(sys.argv) != 2 or not PATTERN.fullmatch(sys.argv[1].strip()):
        sys.exit('Contoh: python3 scripts/atur-server.py https://script.google.com/macros/s/AKfy.../exec')
    url = sys.argv[1].strip()
    for rel in FILES:
        path = os.path.join(ROOT, rel)
        with open(path, encoding='utf-8') as f:
            text = f.read()
        new, n = PATTERN.subn(url, text)
        with open(path, 'w', encoding='utf-8') as f:
            f.write(new)
        print(('diubah  ' if n else 'tetap   ') + rel)
    print('Selesai. Commit dan push perubahan ini.')


if __name__ == '__main__':
    main()
