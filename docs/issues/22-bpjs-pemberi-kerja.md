# 22: BPJS pemberi kerja ikut dihitung dan dijurnal

**Pemilik:** Penggajian (`GJ-004`, `GJ-007`) · **Prasyarat:** nomor akun beban pemberi kerja dari tech lead
**Gejala:** tarif BPJS yang tersimpan hanya bagian karyawan, sehingga biaya tenaga kerja pemberi kerja (JKK, JKM, JHT, JP, Kesehatan) tidak pernah muncul.

**Apa yang dibangun:** Bagian pemberi kerja dihitung terpisah dari potongan karyawan, masuk ke beban perusahaan, dan terlihat di laporan biaya tenaga kerja.

**Blocked by:** 05 (liabilitas potongan sudah benar), 21 (tarif sudah berupa data berversi)

**Status:** done

- [x] Setiap program BPJS menyimpan bagian karyawan dan bagian pemberi kerja, beserta batas upah.
- [x] Beban pemberi kerja masuk ke jurnal dan laporan biaya tenaga kerja.
- [x] Bagian karyawan tetap menjadi liabilitas seperti tiket 05.
- [x] Perubahan tarif berlaku menurut tanggal, bukan menimpa periode lama.
- [x] Bukti di PR: satu slip dengan komponen karyawan dan pemberi kerja terpisah, plus jurnalnya.

## Bukti

Tanggal: 2026-12-08 · Branch: `issue-22-bpjs-pemberi-kerja` · Migrasi: `0059_gj007_bpjs_pemberi_kerja.sql`

| AC | Hasil | Bukti |
|---|---|---|
| Setiap program BPJS menyimpan bagian pekerja dan pemberi kerja | Lulus | `tarif_payroll` BPJS memuat JHT/JP/Kesehatan pekerja dan pemberi kerja, JKK, JKM, serta batas upah. |
| Beban pemberi kerja masuk jurnal dan laporan biaya tenaga kerja | Lulus | Akun 604 `beban_bpjs_pemberi_kerja` dan 213 `utang_bpjs_pemberi_kerja`; jurnal Dr 604 / Cr 213. |
| Bagian pekerja tetap menjadi liabilitas | Lulus | `utang_bpjs` hanya berisi potongan pekerja; komponen pemberi kerja terpisah. |
| Perubahan tarif berlaku menurut tanggal | Lulus | Tarif dibaca dari `tarif_payroll`; versi dipilih per akhir periode. |
| Bukti slip dan jurnal | Lulus | Lima komponen pemberi kerja per karyawan; jurnal seimbang dan nominalnya sama dengan akun 604/213. |

Dataset seed 2026-06–2026-11 kini menyimpan 900 komponen pemberi kerja dan membukukan `utang_bpjs` pekerja (10.549.807) terpisah dari `utang_bpjs_pemberi_kerja` (29.697.489) pada periode November; laporan dapat mencocokkan keduanya.

```text
node scripts/verify-issue-22.mjs -> 3 PASS
pnpm check:migrations           -> ok, 59 berkas
pnpm verify                     -> VERIFY_OK
```

## Regresi: neto dikurangi BPJS pemberi kerja (2026-12-10)

Jenis komponen `pemberi_kerja` dari `0059` jatuh ke cabang "selain tambah = kurang" pada tiga rumus neto lama: view `gaji_bersih`, `ringkasan_payroll.total_neto`/`total_selisih` (`0019`), dan `gj006_neto` (`0021`) yang menentukan nominal transfer. Akibatnya neto per karyawan, kartu "Neto dibayarkan", dan transfer baru lebih kecil sebesar kontribusi pemberi kerja, sementara jurnal akrual (dihitung di aplikasi) sudah benar sehingga pemeriksaan Accounting menandai "Total neto perlu diperiksa".

Perbaikan: migrasi `0062_gj004_neto_tanpa_pemberi_kerja.sql` — neto = tambah − kurang; komponen pemberi kerja bernilai nol.

| Uji (Periode 2026-11, dataset lokal) | Sebelum | Sesudah |
|---|---|---|
| `ringkasan_payroll.total_neto` (HR, Direksi) | 228.619.059 | 258.316.548 = 274.353.424 − 16.036.876 |
| `gaji_bersih` Agus Setiawan (Finance) | 5.733.881 | 6.514.988 = `transfer_gaji.nominal` |
| `gj006_neto` Agus Setiawan | 5.733.881 | 6.514.988 |
| Jumlah `gaji_bersih` 30 karyawan vs total transfer | tidak sama | 258.316.548 = 258.316.548 |
| Pemeriksaan Accounting "Total neto (bruto − potongan)" | Perlu diperiksa | Sesuai |
| `ringkasan_payroll.total_selisih` | — | 0,00 |

Data yang mungkin sudah salah: transfer yang dikirim setelah `0059` dengan komponen pemberi kerja. Cek dengan `select * from transfer_gaji t where t.nominal <> public.gj006_neto(t.periode_gaji_id, t.karyawan_id);` setelah migrasi ini (dataset lokal: 0 baris). Koreksi transfer yang telanjur terkirim perlu keputusan Finance, tidak diubah oleh migrasi.
