# INT-001 — Bukti Verifikasi

Skrip pembuktian: `scripts/verify-int-001.mjs` (`node --check` bersih). Skrip ini
hanya ditulis pada lane INT-001 dan **belum dijalankan terhadap basis data bersama**:
sesuai pembagian kerja, orkestrator yang menjalankan `db:reset`/`db:seed`, menggabungkan
perbaikan lane PR-gaps lebih dulu, lalu menjalankan semua gerbang sekali. Tabel di bawah
adalah prosedur dan keluaran yang diharapkan saat orkestrator menjalankannya.

## Prasyarat dan cara jalan

```bash
# dari root repo, dengan dependensi terpasang
export FND_TEST_PASSWORD='<password akun uji lokal>'
pnpm db:reset
pnpm db:seed            # atau pnpm db:seed:local

# satu kali verifikasi
node scripts/verify-int-001.mjs

# AC-09: jalankan dua kali dari keadaan seed yang sama, lalu bandingkan ringkasan
node scripts/verify-int-001.mjs > /tmp/int001-run1.log
node scripts/verify-int-001.mjs > /tmp/int001-run2.log
grep RINGKASAN_INT001 /tmp/int001-run{1,2}.log
```

`SUPABASE_DB_URL` boleh diisi, tetapi `scripts/lib/local-host.mjs` menolak host non-lokal.
Semua tulisan skrip berada dalam satu transaksi dan di-rollback di `finally`, sehingga
skrip repeatable tanpa `db:reset` di antaranya. Rantai juga dijalankan dua kali di dalam
transaksi (savepoint `int001_run_pertama`) agar AC-09 dapat membandingkan jumlah dan total
tanpa bergantung pada UUID acak. Baris akhir mesin:

```
RINGKASAN_INT001 {"debit":<total>,"jurnal":<jumlah>,"kredit":<total>,"detail":<jumlah>}
RINGKASAN_INT001 ...   # baris kedua harus identik
15 pemeriksaan lulus (semua tulisan di-rollback).
RESIDU_INT001 {"jurnal":<jumlah>,"detail":<jumlah>}   # sama dengan keadaan sebelum run

## Rantai uji yang dijalankan skrip

| Urut | Siklus | Fixture dan jurnal via RPC |
|---|---|---|
| 1 | `PD-008` | stok → surat jalan → faktur; `post_journal` untuk HPP (Dr hpp / Cr persediaan_barang_jadi) dan penjualan (Dr piutang / Cr penjualan + PPN) |
| 2 | `PG-009` | PR → penawaran → PO → penerimaan → QC → invoice `COCOK` → `sahkan_invoice_pemasok`; pembayaran sebagian dua invoice → verifikasi → transfer |
| 3 | `PR-007` (transitif `PR-006`) | BOM → SPK → cek bahan → `k10_keluarkan_bahan` → hasil → QC → terima barang jadi → kartu jam → TKL/overhead → `k10_hitung_hpp_final` |
| 4 | `GJ-007` | dokumen + draft payroll → `simpan_draft_payroll` → `periksa_payroll` → `gj007_akrual_payroll` → `kirim_batch_gaji` → `post_journal` pembayaran |

Semua posting memakai RPC (`post_journal`, `reverse_journal`, `gj007_akrual_payroll`,
`k10_jurnal`, atau RPC modul yang memanggilnya). Tidak ada `INSERT/UPDATE/DELETE` langsung
ke `jurnal`/`detail_jurnal` oleh skrip, kecuali percobaan immutability AC-10 yang memang
harus ditolak trigger.

## Bukti per AC

| AC | Pemeriksaan dalam `verify-int-001.mjs` | Keluaran `[PASS]` yang diharapkan |
|---|---|---|
| `AC-01` | `sum(debit) = sum(kredit)` pada seluruh `detail_jurnal` + pemetaan PT-02 oleh rantai | `AC-01: Total debit seluruh jurnal sama dengan total kredit` |
| `AC-02` | group per `jurnal_id`, hitung baris dengan selisih bukan nol | `AC-02: Setiap header jurnal balance tanpa toleransi` |
| `AC-03` | `left join akun`, hitung baris dengan akun null/nonaktif | `AC-03: Setiap baris memakai akun COA yang ada dan aktif` |
| `AC-04` | tiap jurnal punya tipe/id/nomor/pemicu, tipe terdaftar, dan id sumber ditemukan (peta sumber per tipe) | `AC-04: Sumber jurnal lengkap dan menunjuk dokumen yang ada` |
| `AC-05` | `hitungNeracaSaldo()` dari `src/core/ledger/report.ts` NETTED per `akun_id` (`sum(debit−kredit)` dipecah menurut tanda), dibandingkan dengan query SQL yang menghitung net per akun yang sama — bukan `sum(debit)` gross | `AC-05: Neraca saldo core C-009 seimbang dan cocok dengan ledger` |
| `AC-06` | `hitungLabaRugi()` core; setiap baris pendapatan/beban dikelompokkan ke sumber `PD-008`, `PG-009`, `PR-007`, `GJ-007`, lalu totalnya disamakan | `AC-06: Laba rugi core C-009 tertelusur ke jurnal per siklus` |
| `AC-07` | grep runtime `src/modules/**/*.{ts,tsx}` (di luar `*.test.*`) untuk `insert into/update/delete from jurnal/detail_jurnal` dan `.from("jurnal").insert/update/delete` | `AC-07: Tidak ada tulisan langsung ke tabel jurnal di src/modules` |
| `AC-08` | `tutup_periode(2098, 6, Accounting)`, lalu `k10_jurnal` tanggal 2098-06-15; hitung jurnal sebelum/sesudah | `AC-08: Posting ke periode terkunci ditolak tanpa baris tersimpan` |
| `AC-09` | dua run rantai dalam satu transaksi; bandingkan delta jumlah jurnal, jumlah baris, total debit, total kredit; luar skrip: bandingkan dua baris `RINGKASAN_INT001` | `AC-09: Dua run rantai menghasilkan jumlah dan total yang sama` |
| `AC-10` | update detail, delete detail, update header ditolak; `reverse_journal` menghasilkan baris kebalikan dan total global tetap | `AC-10: Jurnal tidak bisa diubah/dihapus; koreksi lewat jurnal pembalik` |
| `AC-11` | alokasi `[525, 75]` ke invoice tertua lalu kedua; jurnal Dr `utang_usaha` / Cr `kas_bank` 600 | `AC-11: Pembayaran pemasok Dr utang_usaha / Cr kas, alokasi tertua dulu` |
| `AC-12` | jurnal akrual Dr `beban_gaji_admin` / Cr `utang_gaji` 900.000; jurnal bayar Dr `utang_gaji` / Cr `kas_bank`; saldo `utang_gaji` kedua jurnal = 0 | `AC-12: Akrual dan pembayaran gaji; utang_gaji nol setelah dibayar` |
| `AC-13` | nomor COA diambil dari DB, dicari sebagai literal berkutip di kode runtime `src/modules` (komentar dan `*.test.*` dikecualikan) | `AC-13: Tidak ada nomor akun literal di kode modul` |
| `AC-14` | delapan jurnal untuk kejadian PT-02 (1), (2), (3 HPP), (3 faktur), (4), (5), (6), (7): jenis sumber, pemicu, dan peran akun cocok | `AC-14: Kejadian PT-02 (1)–(7) memakai jenis dan peran yang benar` |

Catatan pembacaan C-009: skrip tidak membuka layar Next.js. Ia memanggil fungsi core
`hitungNeracaSaldo`/`hitungLabaRugi` pada baris yang berasal dari `detail_jurnal ⋈ jurnal ⋈ akun`
(sama dengan sumber `listBarisJurnal()` pada `src/core/ledger/report-queries.ts`), sesuai
`D-25`: pengujian lintas siklus membaca lewat core, bukan tabel modul.
Konvensi `sumber_id` K10: jenis sumber `PERINTAH_PRODUKSI` tidak memakai satu tabel sumber.
Pembebanan TKL menaruh `kartu_jam_kerja.id`, overhead menaruh `tarif_overhead.id`, dan
jurnal penyesuaian HPP final menaruh `perintah_produksi.dokumen_id` (WO). Setiap jurnal
juga memiliki baris `biaya_produksi_event` yang menautkannya ke WO yang sama. Karena itu
AC-04 mencari keberadaan `sumber_id` pada keempat tabel itu (`OR`), bukan hanya pada kartu
jam kerja; mengira semua `PERINTAH_PRODUKSI` berasal dari satu tabel akan menghasilkan
negatif palsu.

Model grant: `tutup_periode`, `k10_jurnal`, `post_journal`, dan `reverse_journal` hanya
dapat dieksekusi `service_role`, sehingga dipanggil lewat `tanpaSesi()` (koneksi superuser,
klaim JWT dikosongkan, actor tetap dilewatkan eksplisit). RPC GJ-007 diberi grant untuk
`authenticated` dan bergantung pada `auth.uid()`, sehingga dipanggil lewat `denganSesi()`.
AC-08 juga membuktikan actor non-Accounting ditolak saat menutup periode.

## Ketergantungan pada lane PR-gaps

Perbaikan berikut belum ada pada base `31aa61f`; skrip INT-001 **tidak melewati/melompati**
pemeriksaan apa pun dan mengasumsikan perbaikan sudah tergabung saat orkestrator menjalankan:

1. `supabase/migrations/0048_*` — `k10_keluarkan_bahan` saat ini menolak qty karena
   menyalin `qty` mutasi KELUAR yang negatif ke `pengeluaran_bahan.qty_keluar`. Rantai
   `PR-007`/`PR-006` memanggil RPC ini dan mengharapkan keberhasilan; sebelum perbaikan,
   skrip gagal lebih awal (bukan `[SKIP]` seperti skrip PR lama).
2. Perbaikan `pindah_status_dokumen` agar aksi `SETUJUI` menulis level approval — dipakai
   oleh alur persetujuan PR dan oleh `gj007_akrual_payroll` (bersama `periksa_payroll`).
3. Perbaikan `PR-006` AC-12 (tidak menjumlahkan `v_sisa` dua kali pada HPP). Skrip sengaja
   hanya memastikan HPP bernilai positif serta jurnal seimbang/tertusur, sehingga tetap
   benar sebelum dan sesudah perbaikan angka HPP final.
4. Tidak ada ketergantungan pada perbaikan AC-07/AC-13: grep sudah bersih terhadap kode
   modul saat ini dan tetap dijalankan normal setelah merge.

## Keadaan akhir

Transaksi dibuka eksplisit dan di-rollback di `finally` pada jalur sukses maupun gagal; `SIGINT`/`SIGTERM` juga memicu rollback. Setelah koneksi ditutup, skrip membuka koneksi baca-saja untuk mencetak `RESIDU_INT001` dan menggagalkan bila jumlah jurnal/baris tidak sama dengan keadaan sebelum run. Pada seed bersih, angkanya `0/0`.

Karena transaksi di-rollback, basis data kembali ke keadaan setelah seed: tidak ada jurnal
uji, periode 2098 tidak terkunci, dan seluruh profil/fixture uji hilang. Kegagalan apa pun
menyebabkan `process.exitCode = 1` dengan pesan `[INT-001] GAGAL: …` yang menyebut AC yang
bermasalah.
