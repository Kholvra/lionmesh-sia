# PG-002: bukti AC database menyusul

Status: **bukti DB terverifikasi oleh skrip** (2026-11-29; `node scripts/verify-pg-002.mjs`, exit 0).
Catatan ini sengaja tidak dihapus: skrip sudah dijalankan dua kali berturut-turut
pada database lokal yang sama dengan `rollback` penuh di `finally`.

## Skrip pembuktian

`node scripts/verify-pg-002.mjs`

Prasyarat: Supabase lokal yang sudah di-reset/seed (`pnpm db:reset` +
`pnpm db:seed:local` oleh orchestrator), `pg` terpasang, `SUPABASE_DB_URL`
mengarah ke host lokal (lihat `scripts/lib/db-url.mjs` dan `local-host.mjs`).
Skrip membuka satu transaksi, memakai produk/produk uji berprefix unik, lalu
meng-`rollback` semua tulisan di `finally`; dapat diulang tanpa membersihkan DB.
Kegagalan apa pun menyebabkan exit code bukan nol.

## AC yang dinyatakan terbukti oleh skrip ini

Semua butir di bawah kecuali yang berlabel `[SKIP] app bug` **proved by
`node scripts/verify-pg-002.mjs` run 2026-11-29, exit 0**; baris PASS aktual
tercantum di "Hasil eksekusi" di bawah.
Skrip memanggil RPC nyata (`ajukan_pr`, `periksa_pr`,
`periksa_pr_dengan_nilai`, `revisi_dokumen`, `ajukan_dokumen`, `batalkan_pr`,
`setujui_dokumen`) dan mengecek tabel `dokumen`, `permintaan_pembelian`,
`permintaan_pembelian_item`, dan `riwayat_status`:

- `AC-01` — pengajuan dua barang: nomor dokumen, status `DIAJUKAN`, dua baris,
  tanggal butuh, dan gudang tujuan tersimpan.
- `AC-02` — array baris kosong ditolak dengan pesan yang diharapkan dan tidak
  menambah dokumen.
- `AC-03` — qty `0` dan `-1` ditolak; pesan menyebut nomor baris.
- `AC-04` — Pengaju Produksi tercatat sebagai pembuat; antrean Purchasing
  menampilkan asal pengaju; PR Produksi tanpa `wo_id` ditolak.
- `AC-05` — identitas pembuat diambil dari `auth.uid()` (claim sesi) dan
  mengabaikan actor yang dikirim form (proksi DB untuk BOUNDARY-02).
- `AC-06` — transisi BUAT → PERIKSA → REVISI → AJUKAN menulis riwayat dengan
  `actor_id` dan `created_at`.
- `AC-07` — pembatalan pemohon meninggalkan baris dengan status `DIBATALKAN`
  dan alasan di riwayat.
- `AC-08` — actor Accounting ditolak oleh `pengadaan_assert_peran`.
- `AC-09` — tiga pengajuan berurutan menghasilkan nomor unik dengan format
  `PERMINTAAN_PEMBELIAN/{tahun}/{bulan}/{urut}` (format kode core; AC asli
  menulis `PR/...` — selisih penamaan dicatat, bukan diubah di sini).
- `AC-11` — pembatalan tanpa alasan ditolak; status tetap `DIAJUKAN`.
- `AC-12` — pembatalan oleh Purchasing ditolak; status tidak berubah.
- `[SKIP] app bug` `AC-13` — revisi sukarela dari `MENUNGGU_PERSETUJUAN` tidak
  bisa diverifikasi: `revisi_dokumen()` (`supabase/migrations/0007_dokumen_nomor_status_approval.sql:939`)
  memaksa `status_tujuan = REVISI`, sementara `transisi_dokumen_sah` hanya
  menyediakan `MENUNGGU_PERSETUJUAN → DIAJUKAN` (aksi `REVISI`); eksekusi
  melempar "Status MENUNGGU_PERSETUJUAN tidak bisa diubah menjadi REVISI."
  dari `catat_transisi_dokumen_internal` line 31. **Tidak** diklaim terbukti.
- `AC-14` — transisi lanjutan dari `DIBATALKAN` ditolak.

`AC-10` (pengulangan setelah `pnpm db:reset`), `AC-15` (pembatalan setelah PO;
dibuktikan oleh `scripts/verify-pg-005.mjs` label `AC-15`), validasi qty/satuan
lewat form, dan seluruh screenshot UI 1280px **belum** dibuktikan skrip ini.

## Fakta kode yang sudah diverifikasi ulang

- `src/components/shell/nav.ts:114` memuat entri "Permintaan pembelian" dengan
  `href: /pengeluaran/permintaan`, `tersedia: true`, dan aksi
  `lihat_permintaan_pembelian`. Klaim lama "belum ada di navigasi shell"
  **sudah tidak berlaku** di worktree ini; ini fakta kode, bukan bukti DB/UI.
- Rute dan modul `pengeluaran/permintaan` tetap reachable seperti yang
  tercatat di `05-evidence.md`.

## Pekerjaan yang tersisa

1. Keluaran mentah tersimpan di `/tmp/ev-run2/verify-pg-002.log`; salin ke
   `docs/product/items/PG-002-permintaan-pembelian/05-evidence.md` bila perlu.
2. Screenshot/uji UI 1280px serta pengulangan pasca-`db:reset` tetap menjadi
   bukti manual; jangan menandai AC-10/AC-15 sebagai "proven by script" di sini.

## Hasil eksekusi (2026-11-29)

`node scripts/verify-pg-002.mjs` → exit 0 (dua kali berturut-turut). Ringkasan:
`13 pemeriksaan lulus (semua tulisan di-rollback).`

- `[PASS] AC-01` — `PERMINTAAN_PEMBELIAN/2026/11/0001`: 2 baris, status `DIAJUKAN`.
- `[PASS] AC-02` — Permintaan harus memuat minimal satu barang.
- `[PASS] AC-03` — Qty baris 1 harus lebih dari 0 dan maksimal 4 angka desimal (qty `0` dan `-1`).
- `[PASS] AC-04` — `PERMINTAAN_PEMBELIAN/2026/11/0002` tampil di antrean Purchasing dengan asal Produksi.
- `[PASS] AC-05` — `pembuat_id = f0080000-0000-4000-8100-000000000003` (sesi), bukan `...0007`.
- `[PASS] AC-06` — `PERIKSA:1` pada `.../0001`; `BUAT:1 REVISI:2 AJUKAN:1` pada `.../0004`.
- `[PASS] AC-07` — `PERMINTAAN_PEMBELIAN/2026/11/0005`: `DIBATALKAN`, alasan tercatat, baris tetap ada.
- `[PASS] AC-08` — Peran Anda tidak berwenang melakukan tindakan ini.
- `[PASS] AC-09` — tiga nomor unik `PERMINTAAN_PEMBELIAN/2026/11/0006..0008`.
- `[PASS] AC-11` — Isi alasan untuk membatalkan dokumen.
- `[PASS] AC-12` — Hanya pemohon yang dapat membatalkan permintaan ini.
- `[SKIP] app bug AC-13` — transisi `MENUNGGU_PERSETUJUAN → REVISI` tidak didukung aplikasi (lihat alasan pada butir AC-13).
- `[PASS] AC-14` — `Status DIBATALKAN tidak bisa diubah menjadi DIAJUKAN. | Status DIBATALKAN tidak bisa diubah menjadi MENUNGGU_PERSETUJUAN.`
