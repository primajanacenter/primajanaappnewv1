# Validasi Primajana Q

Perhitungan kuantitatif di Primajana Q diuji otomatis setiap kali kode berubah (`npm test`, GitHub Actions). Nilai rujukan dibuat dengan `npm run reference` (`test/make_reference.py`) dan disimpan di `test/reference.json`.

| Prosedur | Rujukan | Kasus uji | Toleransi | Hasil |
|---|---|---|---|---|
| Kappa Cohen per sumber (unit karakter, seperti NVivo) | scikit-learn `cohen_kappa_score` | 12 skenario acak, 1–3 sumber, 2 peneliti | 1e-9 | sama |
| Kappa Cohen gabungan antar sumber dan persentase kesepakatan | scikit-learn, NumPy | 12 skenario | 1e-9 | sama |
| Alfa Krippendorff (nominal), 2–4 peneliti | paket Python `krippendorff` (unit per karakter) | 10 skenario | 1e-9 | sama |
| Pengelompokan hierarkis (complete, average/UPGMA, single) | SciPy `linkage` | 6 matriks jarak × 3 metode | 1e-6 | sama |
| Korelasi Pearson (kemiripan kata) | NumPy `corrcoef` | 5 pasang vektor | 1e-12 | sama |

Primajana Q menggabungkan karakter yang berurutan dengan status coding yang sama menjadi satu unit berbobot. Hasilnya identik dengan perhitungan per karakter, tetapi jauh lebih cepat untuk transkrip panjang.

## Pengecekan silang dengan R

Paket **Migrasi ke RStudio** berisi `analisis_kualitatif.R`. Skrip itu menghitung ulang angka-angka berikut di R lalu membandingkannya dengan Primajana Q memakai fungsi `cek()`. Proyek contoh "Pengalaman pasien hipertensi" diuji di R 4.5.3:

| Langkah | Hasil |
|---|---|
| Frekuensi kata (20 teratas, tanpa kata umum) | [OK] |
| Referensi per kode (segmen digabung) | [OK] |
| Tabulasi silang kasus × kode induk menurut atribut | [OK] |
| Kappa Cohen per kode | [OK] |
| Alfa Krippendorff per kode | [OK] |

## Yang tidak divalidasi secara numerik

- **Sentimen, tema otomatis, dan saran pola** adalah alat bantu heuristik. Kamus sentimen bahasa Indonesia dan aturan stemming ditulis khusus untuk Primajana Q dan diuji pada contoh-contoh di `test/text.test.js` (negasi, penguat, bentuk kata turunan). Hasilnya ditandai sebagai saran dan wajib ditinjau peneliti.
- **Saran AI** bergantung pada model yang dipilih pengguna dan selalu masuk sebagai saran untuk ditinjau.
- **Interoperabilitas REFI-QDA**: ekspor lalu impor ulang `.qdpx` diuji agar kode, coding (termasuk posisi teks dengan emoji), kasus, atribut, memo, anotasi, dan set tetap sama (`test/io.test.js`).
