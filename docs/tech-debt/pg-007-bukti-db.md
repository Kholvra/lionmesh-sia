# PG-007: bukti database menunggu Supabase lokal

Status: **bukti DB terverifikasi oleh skrip** (2026-11-29; `node scripts/verify-pg-007.mjs`, exit 0).
Skrip dijalankan dua kali berturut-turut pada database lokal yang sama.

## Skrip pembuktian

`node scripts/verify-pg-007.mjs`

Prasyarat: Supabase lokal hasil reset+seed oleh orchestrator, `SUPABASE_DB_URL`
lokal, `pg` terpasang. Skrip membangun PO → penerimaan → QC dari nol lewat
RPC, memakai satu baris `konfigurasi_pajak` uji berlabel (`2095-01-01`, `8.00`,
nama `BARIS-UJI-PG007-...-BUKAN-TARIF-REGULASI`, bukan tarif regulasi), dan
meng-`rollback` semua tulisan di `finally`. Akun 113/603 tidak diubah.

## AC yang dinyatakan terbukti oleh skrip ini

Semua butir di bawah kecuali yang berlabel `[SKIP] app bug` **proved by
`node scripts/verify-pg-007.mjs` run 2026-11-29, exit 0**; baris PASS aktual
tercantum di "Hasil eksekusi" di bawah.
RPC nyata: `catat_qc_penerimaan`, `catat_lokasi_pemisahan`,
`ajukan_retur_pemasok`, `putuskan_retur_pemasok`, `batalkan_retur_pemasok`.
Tabel yang diperiksa: `dokumen`, `penerimaan_item`, `saldo_stok`, `mutasi_stok`,
`jurnal`, `detail_jurnal`, `retur_pemasok`, `riwayat_status`.

- `AC-01` — QC lulus penuh menambah saldo tepat sebesar qty lulus; status
  penerimaan `QC_LULUS` dan riwayat QC mencatat aktor/waktu.
- `AC-02` — tepat satu jurnal baru dengan Dr `persediaan_bahan` dan Cr `gr_IR`
  senilai `qty_lulus × harga PO`; total debit = kredit.
- `AC-03` — akun `gr_ir` yang dinonaktifkan dalam savepoint uji membuat QC
  gagal, saldo tidak berubah; savepoint di-rollback.
- `AC-04` — QC gagal untuk seluruh qty tidak menambah saldo dan tidak membuat
  jurnal.
- `AC-05` — qty lulus melebihi qty diterima ditolak dengan pesan yang menyebut
  baris (dicek pada penerimaan yang belum final).
- `AC-07` — QC kedua pada penerimaan yang sudah final ditolak.
- `AC-08` — retur melebihi qty gagal yang tersedia ditolak.
- `[SKIP] app bug` `AC-09` — persetujuan retur tidak bisa diverifikasi:
  `putuskan_retur_pemasok()` (`supabase/migrations/0027_pg007_qc_retur_pemasok.sql:254`)
  memanggil `pindah_status_dokumen` dengan aksi `SETUJUI` tanpa `level`,
  sehingga `ck_riwayat_status_setujui_level` menolak baris riwayat; observasi:
  "new row for relation \"riwayat_status\" violates check constraint
  \"ck_riwayat_status_setujui_level\"" saat retur `DIAJUKAN` disetujui Accounting.
  **Tidak** diklaim terbukti.
- `AC-10` — QC kedua dengan versi basi ditolak oleh guard status
  (`QC_LULUS`), status tidak berubah (proksi(serial), bukan dua koneksi konkuren asli).
- `AC-11` — periode yang dikunci dalam savepoint uji menolak QC lulus; saldo
  dan jumlah jurnal tidak berubah; savepoint di-rollback.
- `AC-13` — dua baris dengan harga PO berbeda menyumbang nilai masuk sesuai
  harga masing-masing (`4×75 + 2×125 = 550` pada fixture uji).
- `AC-14` — retur tanpa referensi `penerimaan_item_id` ditolak.
- `AC-15` — Purchasing ditolak saat memutuskan retur; Accounting menolak dengan
  alasan, status `DITOLAK`, riwayat mencatat alasan/aktor.
- `AC-16` — retur `DIAJUKAN` dibatalkan dengan alasan (terbukti). Bagian
  "setelah `DISETUJUI` pembatalan ditolak" `[SKIP] app bug`: penyetujuan retur
  gagal pada `ck_riwayat_status_setujui_level` seperti Butir `AC-09` di atas,
  sehingga status `DISETUJUI` tidak dapat dibentuk untuk diuji.
- `AC-18` — lokasi pemisahan ("karantina") tersimpan pada baris QC gagal tanpa
  perubahan jurnal.

`AC-06` (konkurensi dua sesi QC), `AC-12` (alur UI tanpa skrip), dan `AC-17`
(laporan stok tersedia) **belum** dibuktikan. `AC-05` hanya membuktikan jalur
"qty lulus melebihi qty diterima", bukan kombinasi lulus+gagal yang tidak
berjumlah qty diterima (tidak ada representasi `qty_gagal` terpisah di RPC).

## Catatan tetap

- Nomor migrasi `0027` dan tepi transisi retur tetap `D-09`/`D-46`, menunggu
  konfirmasi tech lead.
- Rantai hulu memerlukan tarif PPN uji (P2 #5); COA 113/603 milik keputusan
  PG-008 (P2 #4), tidak diubah di sini.
- Screenshot 1280px belum diambil.

## Hasil eksekusi (2026-11-29)

`node scripts/verify-pg-007.mjs` → exit 0 (dua kali berturut-turut). Ringkasan:
`15 pemeriksaan lulus (semua tulisan di-rollback).`

- `[PASS] AC-01` — saldo `0 → 10.0000`; status `QC_LULUS`, riwayat QC tercatat.
- `[PASS] AC-02` — Dr `120` 1000.00 = Cr `202` 1000.00.
- `[PASS] AC-13` — dua harga 75/125 → total nilai 550.00.
- `[PASS] AC-04` — `QC_GAGAL` tanpa mutasi dan jurnal baru.
- `[PASS] AC-18` — lokasi "karantina" tersimpan; jurnal tidak berubah.
- `[PASS] AC-05` — qty lulus melebihi qty diterima ditolak.
- `[PASS] AC-07` — QC final kedua ditolak (status `QC_LULUS`).
- `[PASS] AC-10` — versi basi ditolak lebih dulu oleh guard status QC; status tetap `QC_LULUS`.
- `[PASS] AC-11` — periode Maret 2095 dikunci; posting ditolak, saldo/jurnal tidak berubah.
- `[PASS] AC-03` — akun `202` dinonaktifkan; QC gagal, saldo tidak berubah; savepoint di-rollback.
- `[PASS] AC-14` — retur tanpa referensi baris penerimaan ditolak.
- `[PASS] AC-08` — retur melebihi qty gagal tersedia ditolak.
- `[SKIP] app bug AC-09` — persetujuan retur melanggar `ck_riwayat_status_setujui_level` (lihat butir AC-09).
- `[PASS] AC-15` — Purchasing ditolak; Accounting menolak dengan alasan, riwayat `TOLAK` tercatat.
- `[SKIP] app bug AC-16 (sesudah DISETUJUI)` — status `DISETUJUI` tidak dapat dibentuk karena bug yang sama (lihat butir AC-16).
