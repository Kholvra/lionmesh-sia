# INT-002 — Bukti Verifikasi

Status: **siap dijalankan oleh penguji** (skrip). Saya tidak menjalankan skrip terhadap basis data bersama — sesuai batas lane, eksekusi dilakukan oleh koordinator setelah `INT-001` merges. Tabel nilai harapan di bawah ditulis **sebelum** rantai dijalankan (PT-02) dan dipakai skrip sebagai konstanta `HARAPAN`.

Skrip: `scripts/verify-int-002.mjs`. Semua tulisan berada dalam satu transaksi yang di-rollback; `db:reset` + `db:seed` adalah satu-satunya perubahan persisten. Tidak ada migrasi atau seed baru.

## Prosedur jalankan

```bash
cd /home/kolvra/code/lionmesh-sia
pnpm db:reset                 # mengakhiri skema di "siap"
pnpm db:seed:local            # atau pnpm db:seed dengan FND_TEST_PASSWORD
node scripts/verify-int-002.mjs
```

Ulangi (AC-07) dengan `pnpm db:reset && pnpm db:seed:local` lagi, lalu jalankan skrip ulang. Skrip juga menjalankan dua putaran di dalam transaksi dan membandingkan snapshot; `db:reset` tidak diperlukan untuk mengulang skrip karena rollback menghapus semua tulisan uji.

Keluaran mesin: satu baris `RINGKASAN_INT002 {…}` dan satu baris `RESIDU_INT002 {…}` per run. Skrip keluar dengan kode 1 bila ada pemeriksaan gagal atau residu.

Bila seed belum terpasang, skrip berhenti lebih awal dengan pesan yang memuat `pnpm db:seed` (AC-09). Guard lokal menolak `SUPABASE_DB_URL` yang bukan `localhost`/`127.0.0.1`/`::1`.

## Nilai yang diharapkan (dihitung tangan, sebelum run)

Skenario ilustratif `D-51` (g), bukan fakta perusahaan: 500 lembar kawat dipesan, stok awal 200, SPK 300 dengan 295 lulus dan 5 reject (toleransi scrap/reject 2%), satu karyawan lembur. Harga/upah uji dipilih eksplisit agar angka bulat.

| Besaran | Nilai | Catatan |
|---|---:|---|
| SO | 500 × Rp 20.000 = DPP Rp 10.000.000 + PPN 11% Rp 1.100.000 = **Rp 11.100.000** | batas kredit Rp 50.000.000 → lolos |
| Stok awal barang jadi | 200 × Rp 10.000 = **Rp 2.000.000** | jurnal saldo awal Dr persediaan_barang_jadi / Cr gr_ir |
| Kebutuhan bahan | `ceil(300 × 1 × 1,02)` = **306** × Rp 9.500 = **Rp 2.907.000** | PR → PO → penerimaan → QC: Dr persediaan_bahan / Cr gr_ir |
| Pemakaian bahan | 306 × Rp 9.500 = **Rp 2.907.000** | Dr WIP / Cr persediaan_bahan |
| TKL | 10 jam × Rp 4.290 = **Rp 42.900** | Dr WIP / Cr tenaga_kerja_langsung |
| Overhead | 1 DLH × Rp 100 = **Rp 100** | Dr WIP / Cr overhead_pabrik |
| Hasil diterima | 295 × Rp 10.000 = **Rp 2.950.000** | Dr persediaan_barang_jadi / Cr WIP; WIP jadi 0 |
| Surat jalan | 295 × Rp 10.000 = **Rp 2.950.000** | Dr hpp / Cr persediaan_barang_jadi |
| Faktur | 295 × Rp 20.000 = DPP Rp 5.900.000 + PPN Rp 649.000 = **Rp 6.549.000** | Dr piutang / Cr penjualan + ppn_keluaran |
| Payroll | Rp 1.000.000 + Rp 200.000 − Rp 100.000 = **Rp 1.100.000** | akrual Dr beban_gaji / Cr utang_gaji; bayar Dr utang / Cr kas |
| Sisa stok akhir | 200 lembar × Rp 10.000 = **Rp 2.000.000** | 295 diproduksi, 295 dikirim; bahan habis |

### Status akhir dokumen (AC-02)

| Dokumen | Status akhir |
|---|---|
| Pesanan penjualan | `TERKIRIM_SEBAGIAN` (500 dipesan, 295 dikirim) |
| Surat jalan | `DIKIRIM` |
| Faktur | `DITERBITKAN` |
| Permintaan pembelian | `DITERBITKAN` |
| PO | `DITERIMA` |
| Penerimaan | `QC_LULUS` |
| Perintah produksi | `SELESAI` |
| Periode gaji | `DIBAYAR` |

Riwayat status yang diharapkan per dokumen (urutan `aksi`): SO `BUAT, VERIFIKASI, CEK_STOK, CEK_STOK, KIRIM`; SJ `BUAT, KIRIM`; FP `BUAT, TERBITKAN`; PR `BUAT, PERIKSA, SETUJUI, PILIH_PEMASOK, TERBITKAN`; PO `BUAT, TERIMA`; penerimaan `BUAT, QC`; SPK `BUAT, CEK_BAHAN, CEK_BAHAN, AJUKAN_PEMBELIAN, TERIMA_BAHAN, MULAI, CATAT_HASIL, QC, SELESAI`; payroll `BUAT, REKAP, VALIDASI, HITUNG, PERIKSA, SETUJUI, BAYAR`. Total 34 baris riwayat, masing-masing dengan aktor dan waktu.

### Angka laporan C-009 (AC-05/AC-06), dalam sen

| Akun/peran | Neto (Dr − Cr) |
|---|---:|
| persediaan_barang_jadi | +200.000.000 |
| persediaan_bahan | 0 |
| barang_dalam_proses | 0 |
| piutang_usaha | +654.900.000 |
| hpp | +295.000.000 |
| beban_gaji_admin | +110.000.000 |
| gr_ir | −490.700.000 |
| penjualan | −590.000.000 |
| ppn_keluaran | −64.900.000 |
| tenaga_kerja_langsung | −42.900.000 |
| overhead_pabrik | −10.000 |
| kas_bank | −110.000.000 |

- Neraca saldo: debit = kredit = **1.259.900.000 sen** (Rp 12.599.000), selisih 0.
- Laba rugi: pendapatan **590.000.000 sen**, beban **400.700.000 sen**, laba bersih **189.300.000 sen**.
- Neraca: aset **744.900.000 sen**, kewajiban **490.700.000 sen**, selisih **64.900.000 sen** — sesuai `ppn_keluaran` yang memang tidak diklasifikasi `kelompokAkun()` C-009; skrip memeriksa angka ini, bukan menyembunyikannya.
- Persediaan di neraca (120/121/122) = **200.000.000 sen** = `sum(saldo_stok.nilai)` **Rp 2.000.000** (AC-06).

Snapshot delta per putaran (AC-07): 8 dokumen, 34 riwayat, 10 jurnal, 21 baris jurnal, 5 mutasi stok, 2 saldo stok, 1 pesanan, 1 pengiriman, 1 faktur, 1 PR, 1 PO, 1 penerimaan, 1 SPK, 1 pengeluaran bahan, 1 hasil, 1 periode gaji; debit/kredit masing-masing Rp 12.599.000; nilai stok +Rp 2.000.000. Angka ini dibandingkan untuk dua putaran, bukan nilai ID acak.

## Pemetaan AC → bukti

| AC | Cara skrip membuktikan | Keluaran yang diharapkan |
|---|---|---|
| `AC-01` | Seed guard + rantai berurutan lewat `buat_dokumen`, `pindah_status_dokumen`, `ajukan_pr`/`terbitkan_po`/`catat_penerimaan`/`catat_qc_penerimaan`, RPC K-10, `catat_mutasi_stok`, `post_journal`, GJ RPC; pemindaian sumber menolak tulisan langsung ke tabel posting. | `[PASS] AC-01` dan `[PASS] AC-01/INV-01`; 0 tulisan langsung. |
| `AC-02` | `cekStatusDanRiwayat()` membandingkan delapan status akhir dengan tabel di atas. | `[PASS] AC-02` berisi `so=TERKIRIM_SEBAGIAN, … payroll=DIBAYAR`. |
| `AC-03` | `transisi()` menghitung riwayat sebelum/sesudah tiap langkah (tepat +1, atau +2 untuk `CEK_BAHAN`), lalu memeriksa `actor_id` dan `created_at`; AC-03 memeriksa 34 aksi sesuai urutan. | `[PASS] AC-03 … 34 riwayat terverifikasi pada 8 dokumen`. |
| `AC-04` | `langkah()` membandingkan himpunan jurnal sebelum/sesudah setiap langkah, menjumlahkan debit/kredit per jurnal baru. | `[PASS] AC-04 … 10 jurnal balance` (per run). |
| `AC-05` | `src/core/ledger/report.ts` dipanggil atas baris `detail_jurnal ⋈ jurnal ⋈ akun`; dibandingkan dengan SQL net-per-akun dan tabel sen di atas. | `[PASS] AC-05 … neraca saldo 1259900000/1259900000 sen, laba 189300000 sen`. |
| `AC-06` | `hitungNeraca()` → baris aset dengan peran persediaan dibandingkan `sum(saldo_stok.nilai)`. | `[PASS] AC-06 … 200000000 sen = saldo_stok 2000000.00`. |
| `AC-07` | Dua putaran dalam savepoint; `selisihSnapshot()` dibandingkan dengan `deepEqual`. | `[PASS] AC-07 …` diikuti JSON snapshot identik. |
| `AC-08` | Tiga skenario di savepoint terpisah: (a) `batas_kredit=0` → `MENUNGGU_PERSETUJUAN_KREDIT`, transisi lanjut ditolak; (b) PR `DITOLAK`, `terbitkan_po` ditolak, 0 PO; (c) QC `qty_lulus=0` → `QC_GAGAL`, 0 mutasi dan `jurnal_id=null`. | `[PASS] AC-08 …` dengan tiga pesan penolakan. |
| `AC-09` | `cekSeed()` memeriksa versi `_seed_meta`, aktor, COA, gudang, satuan, karyawan, tarif pajak; negative test menghapus penanda seed dalam savepoint lalu memulihkannya. | `[PASS] AC-09 … negatif: Data uji belum tersedia … Jalankan pnpm db:reset lalu pnpm db:seed …`. |
| `AC-10` | Setiap jalur gagal membandingkan `snapshotLedger()` dan `snapshotStok()` sebelum/sesudah; savepoint menjamin tidak ada residu dari uji negatif. | `[PASS] AC-10 … ledger 10/21 balance; stok 2 baris`. |

Guard akhir: `RESIDU_INT002` harus menunjukkan jumlah dan total yang sama dengan snapshot awal (yaitu 0 jurnal pada database yang terkomit). Baris `RINGKASAN_INT002` memuat `AC: 10` dan `jurnal: 10` (di dalam transaksi, sebelum rollback) serta `snapshot` dengan delta dua putaran yang identik.

## Batas yang tidak diklaim

- Tidak menjalankan layar Next.js; `C-009` dibaca lewat fungsi core yang sama dengan kueri laporan, bukan lewat komponen UI.
- Tidak menguji periode terkunci (`C-010`), rekonsiliasi stok (`INT-003`), atau jurnal gabungan (`INT-001`).
- Hasil run belum dicatat di sini karena basis data bersama tidak boleh disentuh dari lane ini; jalankan prosedur di atas dan tempel keluaran `RINGKASAN_INT002`/`RESIDU_INT002` bila diperlukan sebagai bukti eksekusi.
