# PG-006: bukti database dan dua keputusan state machine

Status: **bukti DB terverifikasi oleh skrip** (2026-11-29; `node scripts/verify-pg-006.mjs`, exit 0).
Skrip dijalankan dua kali berturut-turut pada database lokal yang sama.

## Skrip pembuktian

`node scripts/verify-pg-006.mjs`

Prasyarat: Supabase lokal hasil reset+seed oleh orchestrator, `SUPABASE_DB_URL`
lokal, `pg` terpasang. Skrip membangun PO dari nol lewat RPC, menyisipkan satu
baris `konfigurasi_pajak` uji berlabel (`2094-01-01`, `9.00`, nama
`BARIS-UJI-PG006-...-BUKAN-TARIF-REGULASI`), dan meng-`rollback` semua tulisan
di `finally`. Tidak ada seed/migrasi yang diubah.

## AC yang dinyatakan terbukti oleh skrip ini

Semua butir di bawah **proved by `node scripts/verify-pg-006.mjs` run 2026-11-29,
exit 0**; baris PASS aktual tercantum di "Hasil eksekusi" di bawah.
RPC nyata: `terbitkan_po`, `catat_penerimaan`, `batalkan_penerimaan`,
`tutup_exception_selisih`, `catat_qc_penerimaan`. Tabel yang diperiksa:
`dokumen`, `po_item`, `penerimaan`, `penerimaan_item`,
`pengadaan_exception`, `mutasi_stok`, `saldo_stok`, `jurnal`,
`riwayat_status`.

- `AC-01` — penerimaan penuh menghasilkan nomor
  `PENERIMAAN_BARANG/{tahun}/{bulan}/{urut}`, status `DITERIMA`, satu riwayat
  `BUAT` dengan aktor Gudang; PO menjadi `DITERIMA`.
- `AC-02` — sebelum/sesudah pencatatan penerimaan, jumlah `mutasi_stok`, isi
  `saldo_stok`, dan jumlah jurnal identik.
- `AC-03` — penerimaan kedua pada PO `DITERIMA` ditolak.
- `AC-04` — qty `0`, negatif, dan kosong ditolak tanpa dokumen baru.
- `AC-05` — penerimaan penuh yang lebih kecil dari qty PO menulis exception
  `SELISIH_QTY` dengan `qty_po`/`qty_diterima`; qty PO tidak berubah.
- `AC-06` — dua pengiriman dengan versi basi ditolak dengan pesan konkurensi,
  dan hanya satu dokumen penerimaan yang terbentuk (**proksi(serial)**, bukan
  dua koneksi/browser bersamaan).
- `AC-08` — pembatalan setelah QC dicatat ditolak dengan pesan yang jelas.
- `AC-10` — penerimaan sebagian `4` dari `10` mengubah PO menjadi
  `DITERIMA_SEBAGIAN`, lalu penerimaan sisa `6` mengubah PO menjadi `DITERIMA`.
- `AC-11` — kelebihan kirim menghasilkan `diterima: false`, pesan yang menyebut
  sisa, exception `KELEBIHAN_QTY`, dan tidak ada dokumen baru.
- `AC-12` — pembatalan penerimaan **sebagian** sebelum QC: alasan wajib, qty
  diterima kembali ke 0, tanpa mutasi/jurnal; status `DIBATALKAN`, riwayat
  mencatat alasan dan aktor.
- `AC-14` — exception ditutup Purchasing dengan alasan; kolom `status`,
  `alasan`, `updated_by`, dan `updated_at` terverifikasi.

`AC-07` dan `AC-09` (alur UI/akses edit), `AC-13` (pilihan gudang di layar),
`AC-10` klausa **"tanpa exception"**, `AC-06` konkurensi dua koneksi asli, dan
screenshot 1280px **belum** dibuktikan.

## Dua hal yang masih butuh keputusan tech lead (tidak diubah skrip)

1. **Exception penerimaan sebagian.** `R-02` meminta penerimaan `SEBAGIAN`
   tanpa exception, tetapi `catat_penerimaan` (C-013) menulis `SELISIH_QTY`
   untuk setiap kekurangan. Skrip secara eksplisit mengonfirmasi perilaku
   aktual ini (`AC-10`): transisi status benar, klausa "tanpa exception"
   **tidak** terbukti. Perbaikan berarti mengubah RPC C-013 yang sudah merge
   atau menambah parameter jenis — butuh keputusan (P2 #3).
2. **PO tidak bisa dibuka lagi dari `DITERIMA`.** `D-46` tidak punya transisi
   mundur; `batalkan_penerimaan` menolak pembatalan penuh dengan pesan koreksi
   lewat QC. Mengembalikan PO ke `DITERIMA_SEBAGIAN` memerlukan state machine
   baru (P2 #3).

Nomor migrasi `0026` dan tepi transisi baru tetap `D-09`/`D-46`, menunggu
konfirmasi tech lead. Rantai hulu bergantung pada tarif PPN uji di
`verify-pg-005.mjs` / `verify-pg-006.mjs` (P2 #5).

## Hasil eksekusi (2026-11-29)

`node scripts/verify-pg-006.mjs` → exit 0 (dua kali berturut-turut). Ringkasan:
`11 pemeriksaan lulus (semua tulisan di-rollback).`

- `[PASS] AC-01` — `PENERIMAAN_BARANG/2094/03/0001`: `DITERIMA`, satu riwayat `BUAT`.
- `[PASS] AC-02` — mutasi/saldo/jurnal identik sebelum-sesudah penerimaan.
- `[PASS] AC-03` — PO `DITERIMA` menolak penerimaan kedua.
- `[PASS] AC-04` — qty `0`, negatif, kosong ditolak tanpa dokumen baru.
- `[PASS] AC-05` — exception `SELISIH_QTY`: PO 5.0000 vs diterima 4.0000.
- `[PASS] AC-14` — exception ditutup Purchasing dengan alasan.
- `[PASS] AC-10` — transisi `DITERIMA_SEBAGIAN → DITERIMA` sesuai; exception `SELISIH_QTY=1` masih sesuai implementasi C-013.
- `[PASS] AC-11` — kelebihan kirim ditolak; exception `KELEBIHAN_QTY` tercatat.
- `[PASS] AC-06` — versi basi ditolak: "Dokumen ini sudah diproses oleh pengguna lain."
- `[PASS] AC-12` — alasan wajib; penerimaan sebagian dibatalkan, qty diterima 0, stok/jurnal tidak berubah.
- `[PASS] AC-08` — pembatalan sesudah QC ditolak.
