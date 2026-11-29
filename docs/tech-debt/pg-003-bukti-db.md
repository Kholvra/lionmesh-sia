# PG-003: bukti database menunggu Supabase lokal

Status: **bukti DB terverifikasi oleh skrip** (2026-11-29; `node scripts/verify-pg-003.mjs`, exit 0).
Skrip dijalankan dua kali berturut-turut pada database lokal yang sama.

## Skrip pembuktian

`node scripts/verify-pg-003.mjs`

Prasyarat: Supabase lokal yang sudah di-reset/seed oleh orchestrator,
`SUPABASE_DB_URL` lokal, dan `pg` terpasang. Skrip memakai transaksi tunggal
dan melakukan `rollback` di `finally`, termasuk akun Manajemen uji serta dua
aturan approval uji (level 1 tanpa batas atas, level 2 `≥1.000.000`, label uji
bukan aturan produksi). Tidak ada seed/migrasi yang diubah.

## AC yang dinyatakan terbukti oleh skrip ini

Semua butir di bawah kecuali yang berlabel `[SKIP] app bug` **proved by
`node scripts/verify-pg-003.mjs` run 2026-11-29, exit 0**; baris PASS aktual
tercantum di "Hasil eksekusi" di bawah.
Skrip memanggil RPC nyata `periksa_pr_dengan_nilai`, `setujui_dokumen`,
`tolak_dokumen`, `batalkan_pr`, `revisi_dokumen`, `terbitkan_po` dan memeriksa
`dokumen`, `aturan_approval`, serta `riwayat_status`:

- `AC-01` — review dengan estimasi nilai lalu approval satu jenjang sesuai seed;
  status `DIAJUKAN → MENUNGGU_PERSETUJUAN → DISETUJUI` dan riwayatnya.
- `AC-02` — dua jenjang: jenjang 1 oleh akun Manajemen uji pertama tidak
  mengubah status; jenjang 2 oleh akun kedua menghasilkan `DISETUJUI`; riwayat
  mencatat level 1 dan 2 dengan aktor berbeda.
- `AC-03` — penolakan tanpa alasan ditolak; status tetap `MENUNGGU_PERSETUJUAN`.
- `AC-04` — PR `DITOLAK` gagal disetujui dan gagal diterbitkan PO.
- `AC-05` — riwayat PERIKSA/SETUJUI/TOLAK memiliki `actor_id`, `created_at`,
  level, dan alasan.
- `AC-06` — pemohon menolak approval atas dokumennya sendiri (dicek langsung
  lewat RPC dengan actor pemohon).
- `AC-07` — peran Gudang ditolak saat mencoba review.
- `AC-08` — penghapusan aturan dalam savepoint uji membuat review ditolak
  dengan pesan "Aturan approval untuk nilai ini belum ada"; aturan dikembalikan
  lewat `rollback to savepoint`.
- `AC-09` — approval kedua dengan versi basi ditolak oleh guard status
  (`Status DISETUJUI tidak bisa diubah menjadi DISETUJUI.`) dan riwayat
  `SETUJUI` hanya satu baris (**proksi(serial)**, bukan dua koneksi konkuren asli).
- `[SKIP] app bug` `AC-11` — revisi dari `DISETUJUI` tidak bisa diverifikasi:
  `revisi_dokumen()` (`supabase/migrations/0007_dokumen_nomor_status_approval.sql:939`)
  memaksa tujuan `REVISI`, tetapi `public.transisi_dokumen_sah` hanya memuat
  `DIAJUKAN/DIPERIKSA/DRAFT → REVISI`; pemanggilan pada dokumen `DISETUJUI`
  melempar "Status DISETUJUI tidak bisa diubah menjadi REVISI." dari
  `catat_transisi_dokumen_internal` line 31. **Tidak** diklaim terbukti.
- `AC-12` — PR yang dibatalkan pemohon saat menunggu approval tidak bisa
  disetujui.

`AC-10` (pengulangan setelah `pnpm db:reset`) dan seluruh screenshot/uji UI
1280px **belum** dibuktikan. `AC-09` konkurensi dua sesi asli juga belum
terbukti; skrip hanya membuktikan penolakan approval kedua oleh guard status.

## Catatan tetap

- Nomor migrasi `0023` dan `D-09` tetap menjadi konfirmasi tech lead; skrip
  tidak mengubah nomor migrasi.
- Mesin approval generik dan penomoran milik `FND-004`; izin lintas peran
  menyeluruh milik `FND-003` — tidak diklaim terbukti di sini.
- Ambang/jumlah jenjang produksi adalah keputusan bisnis; dua jenjang di skrip
  adalah data uji berlabel, bukan keputusan final.

## Hasil eksekusi (2026-11-29)

`node scripts/verify-pg-003.mjs` → exit 0 (dua kali berturut-turut). Ringkasan:
`11 pemeriksaan lulus (semua tulisan di-rollback).`

- `[PASS] AC-01` — `PERMINTAAN_PEMBELIAN/2026/11/0001`: `DIAJUKAN → MENUNGGU_PERSETUJUAN → DISETUJUI`.
- `[PASS] AC-02` — jenjang 1 oleh `f0080000-0000-4000-8100-000000000009`, jenjang 2 oleh akun Manajemen uji unik.
- `[PASS] AC-03` — Isi alasan untuk menolak dokumen.
- `[PASS] AC-04` — `Status DITOLAK tidak bisa diubah menjadi DISETUJUI. | Permintaan yang ditolak tidak bisa dijadikan PO`
- `[PASS] AC-05` — `PERIKSA`, `SETUJUI(level 1)`, `TOLAK` lengkap dengan `actor_id` dan `created_at`.
- `[PASS] AC-06` — Anda tidak bisa menyetujui dokumen yang Anda ajukan sendiri.
- `[PASS] AC-07` — Peran Anda tidak berwenang melakukan tindakan ini.
- `[PASS] AC-08` — Aturan approval untuk nilai ini belum ada.
- `[PASS] AC-09` — `Status DISETUJUI tidak bisa diubah menjadi DISETUJUI.`; riwayat `SETUJUI` satu baris.
- `[SKIP] app bug AC-11` — transisi `DISETUJUI → REVISI` tidak didukung aplikasi (lihat alasan pada butir AC-11).
- `[PASS] AC-12` — `Status DIBATALKAN tidak bisa diubah menjadi DISETUJUI.`
