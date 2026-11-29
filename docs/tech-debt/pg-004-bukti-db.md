# PG-004: bukti database menunggu Supabase lokal

Status: **bukti DB terverifikasi oleh skrip** (2026-11-29; `node scripts/verify-pg-004.mjs`, exit 0).
Skrip dijalankan dua kali berturut-turut pada database lokal yang sama.

## Skrip pembuktian

`node scripts/verify-pg-004.mjs`

Prasyarat: Supabase lokal hasil reset+seed oleh orchestrator, `SUPABASE_DB_URL`
lokal, `pg` terpasang. Skrip membuat produk/pemasok uji ber-ID unik, membangun
PR yang sudah disetujui lewat RPC, dan meng-`rollback` semua tulisan di
`finally`. Dua pemasok uji dan satu pemasok nonaktif uji dibuat di dalam
transaksi; seed produksi tidak disentuh.

## AC yang dinyatakan terbukti oleh skrip ini

Semua butir di bawah **proved by `node scripts/verify-pg-004.mjs` run 2026-11-29,
exit 0**; baris PASS aktual tercantum di "Hasil eksekusi" di bawah.
RPC yang dipakai: `ajukan_pr`, `periksa_pr`, `setujui_dokumen`,
`simpan_penawaran_harga`, `tetapkan_pemasok_pr_dengan_alasan`. Tabel yang
diperiksa: `dokumen`, `permintaan_pembelian`, `permintaan_pembelian_item`,
`penawaran_harga`, `pemasok`.

- `AC-01` — penetapan satu pemasok pada PR `DISETUJUI` mengubah status menjadi
  `PEMASOK_DITETAPKAN`, menyimpan `pemasok_id`, dan tidak bisa diganti dari
  layar yang sama (penetapan kedua ditolak).
- `AC-02` — dua kandidat dengan harga berbeda untuk barang yang sama tersimpan
  sebagai dua baris `penawaran_harga` dan termurah dapat diidentifikasi.
- `AC-03` — PR berstatus `DIAJUKAN` gagal dipilih pemasoknya; status tidak
  berubah.
- `AC-04` — harga `0` dan negatif ditolak.
- `AC-05` — penetapan dengan pemasok yang tidak ada/nonaktif ditolak dengan pesan
  "Pemasok nonaktif tidak bisa dipilih". Ini adalah jalur gagal DB terdekat;
  pesan "Pilih minimal satu pemasok kandidat" berada di lapisan UI.
- `AC-06` — dua tanggal harga untuk barang+pemasok yang sama menghasilkan dua
  baris riwayat harga dengan tanggal masing-masing.
- `AC-07` — pemasok bukan termurah tanpa alasan ditolak; dengan alasan diterima
  dan alasan tersimpan; pemasok termurah tanpa alasan diterima.
- `AC-08` — pemasok yang dinonaktifkan dalam transaksi uji ditolak pada input
  harga dan pada penetapan.
- `AC-09` — penetapan ulang setelah `PEMASOK_DITETAPKAN` ditolak; pemasok tidak
  berubah.
- `AC-11` — nilai harga (contoh 100) tersimpan apa adanya sebagai numeric,
  tanpa penambahan PPN di tabel pembanding.

`AC-10` (pengulangan setelah `pnpm db:reset`), penampilan perbandingan
berdampingan di layar, dan screenshot 1280px **belum** dibuktikan skrip ini.
`AC-05` hanya terbukti pada jalur penolakan DB, bukan pesan form UI.

## Catatan tetap

- Nomor migrasi `0024` dan alokasi nomor (`D-09`) tetap menunggu konfirmasi
  tech lead; skrip tidak mengubah migrasi.
- Keputusan "termurah tidak wajib, alasan wajib bila bukan termurah, satu
  pemasok per PR" tetap `[USULAN-AGEN] Q-03/Q-04/Q-09` seperti di requirement.

## Hasil eksekusi (2026-11-29)

`node scripts/verify-pg-004.mjs` → exit 0 (dua kali berturut-turut). Ringkasan:
`10 pemeriksaan lulus (semua tulisan di-rollback).`

- `[PASS] AC-02` — dua harga (100.00, 150.00) untuk barang sama tersimpan berdampingan.
- `[PASS] AC-01` — status `PEMASOK_DITETAPKAN` dengan pemasok terpilih.
- `[PASS] AC-09` — penetapan ulang ditolak: `Pemasok hanya bisa dipilih untuk permintaan yang sudah disetujui`; pemasok tidak berubah.
- `[PASS] AC-03` — PR berstatus `DIAJUKAN` gagal dipilih pemasoknya.
- `[PASS] AC-04` — `Harga harus lebih dari 0` untuk harga `0` dan negatif.
- `[PASS] AC-05` — `Pemasok nonaktif tidak bisa dipilih`.
- `[PASS] AC-06` — `2092-06-01=100.00, 2092-07-01=105.00`.
- `[PASS] AC-07` — alasan wajib untuk bukan harga terendah; tersimpan setelah diisi.
- `[PASS] AC-08` — `Pemasok nonaktif tidak bisa dipilih` saat input harga dan penetapan.
- `[PASS] AC-11` — harga tersimpan `100.00` net tanpa PPN.
