# FND-004 — Bukti Verifikasi

Tanggal: 2026-11-23
Lingkungan: PostgreSQL 17.12, Node.js v24.22.2, pnpm 10.18.3, Next.js 16.4.6.
Database: proyek Supabase lokal terisolasi pada port `55432`; database bersama tidak disentuh.

## Perintah

```bash
pnpm exec supabase db reset --workdir <tmp-project> --no-seed
FND004_DISPOSABLE=1 \
  SUPABASE_DB_URL=postgresql://postgres:postgres@127.0.0.1:55432/postgres \
  node scripts/verify-fnd-004.mjs

FND_TEST_PASSWORD=<sandi-lokal-sementara> \
  SUPABASE_DB_URL=postgresql://postgres:postgres@127.0.0.1:55432/postgres \
  node scripts/db-seed.mjs

FND004_DISPOSABLE=1 \
  FND004_TEST_API_URL=http://127.0.0.1:55431 \
  FND004_TEST_APP_URL=http://127.0.0.1:3204 \
  FND004_TEST_ANON_KEY=<isolated-anon-key> \
  FND004_TEST_DB_URL=postgresql://postgres:postgres@127.0.0.1:55432/postgres \
  FND004_TEST_PASSWORD=<sandi-lokal-sementara> \
  node scripts/verify-fnd-004-session.mjs

pnpm verify
```

## Hasil Acceptance Criteria

`node scripts/verify-fnd-004.mjs` menjalankan 8 pemeriksaan lifecycle/numbering dan 8 pemeriksaan approval/concurrency pada database yang sama.

| AC | Hasil | Bukti teramati |
|---|---|---|
| `AC-01` | `PASS` | Dokumen pertama November 2026 bernomor `UJI/2026/11/0001` |
| `AC-02` | `PASS` | Dua pembuatan paralel menghasilkan `UJI/2026/11/0002` dan `UJI/2026/11/0003`; counter naik dua |
| `AC-03` | `PASS` | Tepat satu riwayat `BUAT`; aktor dari konteks sesi; waktu server terisi. Uji sesi memalsukan `actorId` dan nilai tersimpan tetap ID sesi |
| `AC-04` | `PASS` | `DRAFT → SELESAI` ditolak dengan `Status DRAFT tidak bisa diubah menjadi SELESAI.`; status dan versi tidak berubah |
| `AC-05` | `PASS` | Tiga transisi sah menambah tiga baris; riwayat lama identik |
| `AC-06` | `PASS` | Dua approval paralel: satu berhasil, satu mendapat `Dokumen ini sudah diproses oleh pengguna lain. Muat ulang untuk melihat status terbaru.`; riwayat hanya +1 |
| `AC-07` | `PASS` | Level 1 menyisakan status `DIPERIKSA`; percobaan `DISETUJUI` ditolak `Persetujuan level 2 belum lengkap.`; level 2 menyelesaikan approval |
| `AC-08` | `PASS` | Pemohon ditolak pada jenis uji dan jenis permintaan pembelian dengan pesan `Anda tidak bisa menyetujui dokumen yang Anda ajukan sendiri.` |
| `AC-09` | `PASS` | `authenticated` mendapat `permission denied for table dokumen`; hapus oleh service ditolak trigger `Dokumen tidak bisa dihapus. Gunakan pembatalan.`; baris tetap ada |
| `AC-10` | `PASS` | Pembatalan dengan alasan menghasilkan `DIBATALKAN` dan riwayat `BATAL`; tanpa alasan ditolak dengan `Isi alasan untuk membatalkan dokumen.` |
| `AC-11` | `PASS` | Revisi menaikkan siklus `0 → 1`; approval siklus baru nol; level 1 dan 2 harus diulang; riwayat lama utuh |
| `AC-12` | `PASS` | Penolakan tanpa alasan ditolak; dengan alasan menjadi `DITOLAK`; transisi berikutnya ditolak |
| `AC-13` | `PASS` | Dokumen bertanda posting menolak pembatalan dengan `Dokumen sudah diposting. Batalkan lewat jurnal pembalik.` |
| `AC-14` | `PASS` | Status `TERKONFIRMASI_PELANGGAN` ditolak dengan `Status TERKONFIRMASI_PELANGGAN tidak tersedia.` dan tidak tersimpan |
| `AC-15` | `PASS` | `UJI/2026/11/0004` lalu `UJI/2026/12/0001` |
| `AC-16` | `PASS` | Jenis tanpa approval: `PERIKSA` langsung `DISETUJUI`; tidak ada baris `SETUJUI` per level |

## Uji sesi

Fixture route sementara dihapus setelah pengujian. Hasil:

```text
PASS anonymous request denied
PASS session context returns the authenticated actor
PASS document creation through the session boundary succeeds
PASS forged request actor was ignored
```

`getDokumenExecutionContext()` mengambil aktor dari `getSesiUser()` dan membuat client service-role di server. Body permintaan berisi UUID palsu, tetapi `dokumen.pembuat_id` dan `riwayat_status.actor_id` sama dengan ID sesi.

## Seed

`node scripts/db-seed.mjs` menghasilkan `[db:seed] selesai — seed versi 0004 terpasang`.

Seed menambahkan:

| Tipe | Status awal | Approval |
|---|---|---|
| `PERMINTAAN_PEMBELIAN` | `DIAJUKAN` | Level 1 Manajemen, semua nominal |
| `PERIODE_GAJI` | `TERBUKA` | Level 1 Direksi, semua nominal |

`PEMBAYARAN_PEMASOK` tidak mendapat aturan approval, sesuai D-51(c). Kode tipe pada seed adalah placeholder yang dapat diselaraskan pemilik modul.

Dua siklus reset + seed menghasilkan hash data identik:

```text
hash1=d7dc97f97472ebd0b305422804d358a5
hash2=d7dc97f97472ebd0b305422804d358a5
match=yes
```

## Mutu proyek

```text
pnpm lint       lulus
pnpm typecheck  lulus
pnpm arch:check lulus — 56 modules, 100 dependencies
pnpm build      lulus — Next.js 16.4.6
```

`pnpm check:migrations` lulus dengan 7 berkas dan nomor unik. `git diff --check` tidak menghasilkan error.

## Batas

- Pemeriksaan periode sumber kini dibuktikan oleh `scripts/verify-fnd-004-periode.mjs` (run 2026-11-29, exit 0); guard ada di `core/dokumen/service.ts`.

## Tindak lanjut periode (2026-11-29)

Catatan utang `docs/tech-debt/fnd-004-periode-dokumen.md` terbukti masih relevan
pada kode yang ditinjau: `src/core/dokumen/` meneruskan aksi ke RPC tanpa
memeriksa `periode_akuntansi`. Sementara itu jalur ledger sudah menolak posting
pada periode `kunci` (`0008_ledger_coa_jurnal_periode.sql:305-318`), dan C-010
menyediakan kunci bulan (`0015_c010_tutup_buku.sql:352-383`). Karena modul
pendapatan membuat dokumen sebelum `postJournal()`, jalur pembuatan perlu guard
tersendiri sesuai `PRE-01` design contract item ini dan `ARCH-001` `PRE-04`.

Perubahan: guard minimal di `src/core/dokumen/service.ts` membaca status
`public.periode_akuntansi` sebelum `buatDokumen()` dan sebelum
`pindahStatusDokumen(..., diposting: true)`. Tidak ada migrasi/tabel/status
baru; penolakan jurnal tetap memakai kontrak ledger yang sudah ada.

Skrip: `scripts/verify-fnd-004-periode.mjs` (dijalankan sebagai `node scripts/verify-fnd-004-periode.mjs` dengan env standar; DB lokal via `scripts/lib/db-url.mjs`, `SUPABASE_DB_URL` opsional). Skrip ini menjalankan kode TypeScript `core/dokumen/service.ts` yang sebenarnya terhadap database lokal, dengan fixture tahun unik dan cleanup best-effort.

| ID | Assert yang dilakukan skrip |
|---|---|
| `PRE-01`, `ARCH-001 PRE-04` | pembuatan di periode buka diizinkan; pembuatan di periode kunci ditolak `Periode 08/<tahun> sudah dikunci; pembuatan dokumen ditolak.` tanpa dokumen/counter baru |
| `PRE-01` (posting) | transisi dengan `diposting: true` pada dokumen periode terkunci ditolak `Periode 07/<tahun> sudah dikunci; posting dokumen ditolak.` tanpa perubahan status/versi/riwayat |
| `AC-01` | nomor `TIPE/TAHUN/BULAN/0001` pada periode buka |
| `AC-03` | satu riwayat `BUAT` dengan aktor dan waktu server |
| `POST-03` | penolakan guard tidak menambah riwayat |
| `ARCH-001 PRE-02` | `post_journal()` ditolak pada periode kunci dan berhasil pada periode buka |

**PROVED by `node scripts/verify-fnd-004-periode.mjs` run 2026-11-29, exit 0** (`/tmp/ev-run2/verify-fnd-004-periode.log`): 10 `[PASS]`, 0 `[FAIL]`, 0 `[SKIP]` — `PRE-01`/`ARCH-001 PRE-04` (pembuatan buka/kunci), `AC-01` (nomor `TIPE/TAHUN/BULAN/0001`), `AC-03` (riwayat `BUAT`), `PRE-01` (posting terkunci ditolak tanpa perubahan status/versi/riwayat), `POST-03` ×2, `ARCH-001 PRE-02` ×2 (`post_journal` kunci ditolak, buka berhasil), `PRE-01` (periode buka lain tetap diterima). Tabel `AC-01`…`AC-16` di atas adalah hasil lama dan tidak diubah oleh bagian ini; mapping `04-design-contract.md` perlu disinkronkan oleh pemiliknya. Cleanup jurnal periode buka gagal karena trigger proteksi jurnal, tetapi fixture unik sehingga skrip repeatable.

Belum diputuskan: apakah guard juga harus menolak persetujuan dokumen generik
(non-jurnal) pada periode terkunci, dan apakah penegakan perlu diturunkan ke
level database melalui migrasi baru. Keduanya butuh keputusan tech lead.
- Retry otomatis aksi yang sudah berhasil belum punya idempotency key; pemanggil harus memuat ulang dan tidak mengulang otomatis.
- Verifikasi integrasi UI dan aksi modul nyata dilakukan di item pemilik masing-masing.
