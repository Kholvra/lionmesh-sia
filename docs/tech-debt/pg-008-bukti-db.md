# PG-008: bukti database menunggu Supabase lokal

Status: **bukti DB terverifikasi oleh skrip** (2026-11-29; `node scripts/verify-pg-008.mjs`, exit 0).
Skrip dijalankan pada database lokal yang sama, termasuk ulang setelah hotfix `0047` (D-77).

## Skrip pembuktian

`node scripts/verify-pg-008.mjs`

Prasyarat: Supabase lokal hasil reset+seed oleh orchestrator, `SUPABASE_DB_URL`
lokal, `pg` terpasang. Skrip membangun PO → penerimaan → QC → invoice lewat
RPC, membuat satu akun Accounting uji untuk uji pemisahan tugas, dan
meng-`rollback` semua tulisan di `finally`. Tarif pada skrip adalah dua baris
`konfigurasi_pajak` uji berlabel (`2096-01-01` = 6.50, `2096-07-01` = 11.75;
nama `BARIS-UJI-PG008-...-BUKAN-TARIF-REGULASI`), **bukan** tarif regulasi.

## AC yang dinyatakan terbukti oleh skrip ini

Semua butir di bawah **proved by `node scripts/verify-pg-008.mjs` run 2026-11-29,
exit 0** (termasuk `AC-14` setelah hotfix `0047`); baris PASS aktual tercantum
di "Hasil eksekusi" di bawah.
RPC nyata: `catat_invoice_pemasok`, `sahkan_invoice_pemasok`,
`cocokkan_ulang_invoice`, `batalkan_invoice_pemasok`,
`invoice_dalam_toleransi`. Tabel yang diperiksa: `invoice_pemasok`,
`invoice_pemasok_item`, `dokumen`, `jurnal`, `detail_jurnal`, `saldo_stok`,
`riwayat_status`.

Seed `0020_pg008_akun_ppn_selisih.sql` menambahkan nomor **113** sebagai
placeholder (tech lead belum konfirmasi; **603** sudah final via `D-77`).

- `AC-01` — invoice `COCOK` disahkan oleh akun Accounting lain; utang bertambah
  sebesar DPP + PPN uji (contoh 500 + 33 = 533).
- `AC-02` — jurnal pengakuan utang memiliki baris `gr_ir`, `ppn_masukan`,
  `utang_usaha`; debit = kredit.
- `AC-03` — qty invoice melebihi qty lulus QC ditolak.
- `AC-04` — termin kosong ditolak.
- `AC-05` dan `AC-07` — qty kurang dari qty lulus menghasilkan status
  `SELISIH`, pengesahan ditolak, utang/jurnal tidak berubah.
- `AC-06` — `invoice_dalam_toleransi` memisahkan selisih di dalam dan di luar
  toleransi; invoice dengan selisih harga masih berstatus `COCOK`.
- `AC-14` — baris jurnal selisih harga memakai peran `selisih_pembulatan`
  (D-77 / migrasi `0047`): debit `25.00`, debit = kredit. Sebelum hotfix `0047`
  peran ini belum terpasang dan pemeriksaan ditandai `[SKIP]`; sekarang terbukti.
- `AC-08` dan `AC-21` — penerimaan yang sudah punya invoice aktif menolak
  invoice kedua.
- `AC-09` — saldo stok tidak berubah setelah invoice dicatat dan disahkan.
- `AC-10` — PPN dihitung dari tarif berversi sesuai tanggal invoice (dua
  tanggal uji, dua tarif uji berbeda).
- `AC-11` — periode yang dikunci dalam savepoint uji menolak pengesahan;
  utang dan jurnal tidak berubah; savepoint di-rollback.
- `AC-12` — riwayat transisi mencatat `actor_id` dan `created_at` (`SAHKAN`, `COCOK_ULANG`).
- `AC-15` — PPN yang tidak sama dengan hitungan menjadi `SELISIH`; pesan
  menyebut PPN hitung.
- `AC-16` — pencatat invoice tidak dapat mengesahkan invoice yang sama.
- `AC-17` — koreksi invoice `SELISIH` → `COCOK` dan riwayat `COCOK_ULANG`.
- `AC-18` — pembatalan tanpa alasan ditolak; dengan alasan `DIBATALKAN` tanpa
  jurnal/utang baru.
- `AC-19` — `jatuh_tempo = tanggal invoice + termin` (uji 30 hari).
- `AC-20` — invoice pada penerimaan yang belum QC final ditolak.

`AC-13` (alur UI tanpa skrip) dan screenshot 1280px **belum** dibuktikan.
`AC-05` tidak memakai RPC khusus "kurang tagih": skrip mencatat invoice dengan
qty lebih kecil lewat `catat_invoice_pemasok` dan memeriksa status `SELISIH`
yang dihitung `invoice_hitung_cocok`.

## Keputusan tech lead yang tetap terbuka

- **COA placeholder 113/603** (P2 #4): skrip memakai akun yang ada di seed uji
  tanpa memvalidasi nomor sebagai keputusan final. Jika nomor diganti, cukup
  ubah `nomor` pada seed sebelum DB produksi dibuat — bukan lewat skrip ini.
- Nomor migrasi `0028` dan tepi transisi baru (`D-09`) masih menunggu konfirmasi.
- Rantai hulu bergantung pada tarif PPN uji (P2 #5).

## Hasil eksekusi (2026-11-29)

`node scripts/verify-pg-008.mjs` → exit 0 (termasuk run ulang setelah hotfix
`0047` pada DB lokal). Ringkasan: `17 pemeriksaan lulus (semua tulisan di-rollback).`

- `[PASS] AC-01` — utang +533 = DPP 500 + PPN uji 33.
- `[PASS] AC-02` — Dr `202`/`113` = Cr `201` = 533.
- `[PASS] AC-19` — `jatuh_tempo` = 15 Mar 2096 + 30 hari = 14 Apr 2096.
- `[PASS] AC-03` — qty invoice melebihi qty lulus QC ditolak.
- `[PASS] AC-04` — Termin invoice wajib diisi.
- `[PASS] AC-05 dan AC-07` — `SELISIH` tanpa utang/jurnal; pengesahan ditolak.
- `[PASS] AC-06 dan AC-14` — toleransi dalam=benar, luar=salah; invoice tetap `COCOK`; jurnal seimbang dengan selisih `25.00` pada peran `selisih_pembulatan`.
- `[PASS] AC-15` — PPN 99.00 tidak sama dengan PPN hitung 33.00 → `SELISIH`.
- `[PASS] AC-17` — `SELISIH → COCOK`; riwayat `COCOK_ULANG` oleh akuntan uji.
- `[PASS] AC-08 dan AC-21` — penerimaan dengan invoice aktif menolak invoice kedua.
- `[PASS] AC-09` — saldo stok tidak berubah.
- `[PASS] AC-10` — tarif uji 6.50% (Mar) vs 11.75% (Aug), PPN hitung 59.
- `[PASS] AC-16` — pencatat invoice tidak bisa mengesahkan invoice sendiri.
- `[PASS] AC-18` — alasan wajib; dengan alasan `DIBATALKAN` tanpa jurnal.
- `[PASS] AC-20` — invoice sebelum QC final ditolak.
- `[PASS] AC-11` — periode terkunci menolak pengesahan; utang/jurnal tidak berubah.
- `[PASS] AC-12` — riwayat `SAHKAN` mencatat aktor dan `created_at`.
