# FND-004: integrasi periode sumber

## Verdict (2026-11-29): guard memang belum ada — BUKAN catatan basi

Verifikasi ulang terhadap kode di worktree `chore/evidence-backfill`:

- `src/core/dokumen/service.ts` sebelum perubahan hanya meneruskan input ke RPC
  (`buat_dokumen`, `pindah_status_dokumen`, dst.) tanpa membaca status periode.
  `src/core/dokumen/{queries,types,server,index}.ts` juga tidak memuat pemeriksaan
  periode; kolom `dokumen.periode` hanya dipakai untuk penomoran.
- `supabase/migrations/0007_dokumen_nomor_status_approval.sql:584-640` membuat
  nomor/counter tanpa memeriksa `public.periode_akuntansi`.
- `supabase/migrations/0008_ledger_coa_jurnal_periode.sql:305-318` sudah menolak
  `post_journal()` pada periode `kunci` dengan pesan
  `Periode <bulan> <tahun> sudah dikunci; posting ditolak.`.
- `supabase/migrations/0015_c010_tutup_buku.sql:352-383` menyediakan RPC kunci
  bulan yang dipakai C-010; `verify-c-010.mjs` dan `verify-fnd-006.mjs` sudah
  menguji penolakan posting pada periode terkunci.
- `supabase/migrations/0020_gj005_periksa_setujui_payroll.sql:67-86` menambahkan
  guard periode hanya untuk persetujuan payroll, bukan untuk dokumen generik.

Jadi utang lama benar untuk jalur core dokumen: modul pendapatan membuat dokumen
lebih dulu (`buatDokumen()`), baru memanggil `postJournal()`. Bila periode sudah
dikunci, baris dokumen dan module header sempat tertulis sebelum ledger menolak
jurnal. FND-004 design contract `PRE-01` (`04-design-contract.md:29`, verify
mapping `:86` masih `PARTIAL`) mewajibkan core dokumen menolak pembuatan bila
periode sumber terkunci (`ARCH-001` `PRE-04`).

## Perubahan minimal

Hanya `src/core/dokumen/service.ts` yang diubah: guard membaca status
`public.periode_akuntansi` (sumber kebenaran FND-006/C-010, bukan logika kunci
baru) sebelum:

1. `buatDokumen()` — periode dari `tanggal` input (tanpa tanggal: tanggal
   Asia/Jakarta, sama seperti default RPC);
2. `pindahStatusDokumen()` dengan `diposting: true` — periode diambil dari baris
   `dokumen.periode`.

Penolakan memakai `Result` gagal dengan pesan
`Periode MM/YYYY sudah dikunci; <pembuatan|posting> dokumen ditolak.`. Tidak ada
migrasi, tabel, status, atau state machine baru. Penolakan jurnal aktual tetap
ditangani `postJournal()` ledger.

## Bukti yang ditambahkan

`scripts/verify-fnd-004-periode.mjs` menjalankan kode TypeScript
`core/dokumen/service.ts` terhadap database lokal dengan fixture unik dan
mengassert, memakai RPC/tabel nyata (bukan source-string):

| ID | Yang diassert skrip |
|---|---|
| `PRE-01` / `ARCH-001 PRE-04` | pembuatan pada periode `buka` berhasil; pembuatan pada periode `kunci` ditolak pesan `Periode 08/<tahun> sudah dikunci; pembuatan dokumen ditolak.` dan tidak menulis dokumen/counter |
| `PRE-01` (posting) | `pindahStatusDokumen(..., diposting: true)` pada dokumen periode terkunci ditolak `Periode 07/<tahun> sudah dikunci; posting dokumen ditolak.`; status, versi, dan riwayat tidak berubah |
| `AC-01` | nomor dokumen `TIPE/TAHUN/BULAN/0001` pada periode buka |
| `AC-03` | tepat satu riwayat `BUAT` dengan aktor dan `created_at` |
| `POST-03` | penolakan guard tidak menambah riwayat |
| `ARCH-001 PRE-02` | `post_journal()` menolak periode terkunci dan tetap berhasil pada periode buka |

**PROVED by `node scripts/verify-fnd-004-periode.mjs` run 2026-11-29, exit 0** pada database lokal (`/tmp/ev-run2/verify-fnd-004-periode.log`): 10 `[PASS]`, 0 `[FAIL]`. Bukti yang tercatat: `PRE-01`/`ARCH-001 PRE-04` (pembuatan di periode buka berhasil; `Periode 08/<tahun> sudah dikunci; pembuatan dokumen ditolak.`), `AC-01` (nomor `TIPE/TAHUN/BULAN/0001`), `AC-03` (satu riwayat `BUAT` dengan aktor/waktu), `PRE-01` posting (`Periode 07/<tahun> sudah dikunci; posting dokumen ditolak.` tanpa perubahan status/versi/riwayat), `POST-03` ×2 (penolakan guard tidak menambah riwayat), `ARCH-001 PRE-02` ×2 (`post_journal` ditolak pada periode kunci dan berhasil pada periode buka), `PRE-01` (periode buka lain tetap menerima dokumen dan posting). Tidak ada `[SKIP]`. Cleanup best-effort: jurnal periode buka tidak dapat dihapus oleh trigger (`[BERSIHKAN] ... Jurnal yang sudah diposting tidak bisa diubah atau dihapus`), tetapi fixture memakai tahun/sumber unik sehingga repeatable.


## Sisa yang butuh putusan tech lead

- Guard ini berada di batas layanan `core/dokumen`; pemanggil yang memanggil RPC
  database langsung masih bisa melewatkannya. Penegakan level DB (trigger/
  constraint) mensyaratkan migrasi baru, di luar cakupan slice ini.
- Apakah persetujuan dokumen non-jurnal pada periode terkunci juga harus
  ditolak? Kontrak `PRE-01` hanya mengatur pembuatan; `postJournal()` ledger
  sudah menolak posting jurnal. Belum ada putusan untuk memperluas aturan ke
  semua transisi approval generik.
- Dokumen dibuat sebelum jurnal diposting. Guard creation mencegah dokumen baru
  di periode terkunci, tetapi transaksi modul yang sudah dimulai sebelum
  penguncian tetap perlu menangani kegagalan `postJournal()` (kompensasi milik
  item pemilik modul).
