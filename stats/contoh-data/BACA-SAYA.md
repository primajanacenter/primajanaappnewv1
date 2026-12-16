# Dataset contoh (sintetis)

Semua data di folder ini buatan (bukan data pasien sungguhan), untuk mencoba setiap analisis.

| Berkas | Coba untuk |
|---|---|
| `contoh_hipertensi_dm.csv` | Deskriptif, uji t, ANOVA, chi-square, tabel 2×2, uji diagnostik, ROC, korelasi, regresi linear/logistik, Kaplan-Meier |
| `contoh_lanjutan.csv` | ANOVA faktorial/ANCOVA (`kepatuhan` × `kelompok`, `jenis_kelamin`, kovariat `umur`) · ANOVA berulang (`td_bulan0`, `td_bulan3`, `td_bulan6`) · Poisson / binomial negatif (`kunjungan`, offset `lama_ikut_tahun`) · Logistik ordinal (`kepuasan`) · Multinomial (`fasilitas`) · Cox & tabel kehidupan (`waktu_bulan`, `meninggal` = 1) · Analisis faktor (`q1`–`q8`) · K-means · Diskriminan (`fasilitas`) · Mediasi (`dukungan_keluarga` → `kepatuhan` → `td_bulan6`) · Mantel-Haenszel (`merokok` × `stroke`, strata `wilayah`) · Insidensi per orang-waktu · Model prediksi (`stroke`) · CEA per pasien & perbandingan biaya (`biaya_rp`, `qaly`, `kelompok`) |
| `contoh_penduduk_umur.csv` | Standardisasi langsung (`kematian`, `penduduk`, `penduduk_standar`) dan SMR (`kasus_kanker`, `angka_standar_per100rb`, per 100.000) · Tabel kehidupan & harapan hidup (`umur_awal`, `penduduk`, `kematian`, kelompok `wilayah`) |
| `contoh_daly.csv` | Beban penyakit (DALY) |
| `contoh_biaya.csv` | Penghitungan biaya (costing): `item`, `kategori`, `aktivitas`, `unit`, `jumlah`, `harga_satuan` |
| `contoh_kasus_harian.csv` | Estimasi R0 dari laju pertumbuhan (`hari` 1–28, `kasus_baru`) |

Kalkulator yang tidak butuh dataset (buka dari menu **Analisis** tanpa membuka data): besar sampel & power, model SIR/SEIR, CEA dari ringkasan, pohon keputusan, model Markov, dampak anggaran, dan insidensi dari angka ringkas. Kolom teksnya sudah berisi contoh; tombol **Pakai contoh** mengembalikannya.

## Data contoh peta

| Berkas | Coba untuk |
|---|---|
| `contoh_peta_provinsi.csv` | Peta tematik (choropleth), simbol proporsional, dot density: `provinsi`, `penduduk`, `kasus_dbd`, `balita`, `stunting`, `cakupan_imunisasi` (nama "DKI Jakarta" dan "DI Yogyakarta" dikenali otomatis) |
| `contoh_peta_kabupaten.csv` | Moran's I, LISA, hotspot Getis-Ord pada 514 kabupaten/kota: `kode` (kode Kemendagri, mis. 51.71), `kabupaten_kota` (campuran "Kabupaten X", "Kab. X", "Kota X"), `penduduk`, `kasus_dbd`, `balita`, `stunting`, `puskesmas` |
| `contoh_peta_titik.csv` | Peta titik, kepadatan, dan klaster: 420 lokasi kasus di Bali dengan `lintang`, `bujur`, `penyakit`, `umur`, `rawat_inap` |

Semua data peta di atas sintetis (bukan data resmi).
