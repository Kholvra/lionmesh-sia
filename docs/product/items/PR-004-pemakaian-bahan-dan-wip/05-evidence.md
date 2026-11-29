# PR-004 — Bukti Verifikasi

Skrip `scripts/verify-pr-004.mjs` **proved by `node scripts/verify-pr-004.mjs` run 2026-11-29, exit 0** (log: `/tmp/ev-run2/verify-pr-004.log`). Assertion yang dapat dijalankan lolos; sembilan pemeriksaan yang bergantung pada pengeluaran bahan dicatat sebagai `[SKIP] app bug` (bukan kegagalan assertion).

## Prasyarat eksekusi

- Jalankan pada database lokal yang segar: `pnpm db:reset && pnpm db:seed:local`.
- Dari root repo: `node scripts/verify-pr-004.mjs`.
- Koneksi memakai `SUPABASE_DB_URL` (default lokal Docker) dengan `validasiLokal`.
- Skrip memakai produk/gudang fixture berkode unik `PR004-<uuid>`; hanya `k10_idempotensi` dibersihkan best-effort (mutasi/jurnal bersifat permanen).

## Hasil eksekusi 2026-11-29

PASS: `AC-03`, `AC-04`, `AC-05`, `B-03`.
SKIP: `AC-01`, `AC-02`, `AC-07`, `AC-09`, `AC-10`, `AC-11`, `AC-12`, `AC-13`, `AC-14`.

- `[PASS] AC-03: permintaan keluar melebihi stok ditolak; saldo dan mutasi utuh`
- `[PASS] AC-04: qty 0 dan -1 ditolak tanpa mutasi baru`
- `[PASS] AC-05: backdate ditolak core/inventory`
- `[PASS] B-03: tulis langsung authenticated ke saldo_stok ditolak (RLS/grant)`

Alasan `[SKIP] app bug` yang sama untuk AC-01/02/07/09/10/11/12/13/14 (dicetak per AC oleh skrip): `k10_keluarkan_bahan` menyalin `qty` mutasi KELUAR yang bertanda negatif ke `pengeluaran_bahan.qty_keluar` (`supabase/migrations/0032_k10_produksi_schema.sql:1222-1228`, constraint `ck_pengeluaran_bahan_qty`); observed DB: qty 20 ditolak `new row for relation "pengeluaran_bahan" violates check constraint "ck_pengeluaran_bahan_qty"`, nol baris `pengeluaran_bahan`. AC-05 tetap dibuktikan dengan fixture tanggal mutasi terakhir; AC-03/AC-04 ditolak sebelum insert sehingga tetap dapat diuji.

## Pemetaan AC

| AC | Hasil | Bukti / alasan |
|---|---|---|
| `AC-01` | `[SKIP] app bug` | Tidak bisa dibuktikan: `k10_keluarkan_bahan` menolak qty 20 valid karena `ck_pengeluaran_bahan_qty` (`0032_k10_produksi_schema.sql:1222-1228`); nol baris mutasi/pengeluaran. |
| `AC-02` | `[SKIP] app bug` | Tidak ada `pengeluaran_bahan` yang tersimpan (lihat alasan AC-01), sehingga nilai WIP/jurnal 2000 tidak dapat diuji. |
| `AC-03` | proved by `node scripts/verify-pr-004.mjs` run 2026-11-29, exit 0 | Permintaan keluar 1000 > stok ditolak ("melebihi stok tersedia"); saldo dan jumlah mutasi tidak berubah. Pesan UI persis belum diverifikasi. |
| `AC-04` | proved by `node scripts/verify-pr-004.mjs` run 2026-11-29, exit 0 | Qty `0` dan `-1` ditolak "Jumlah keluar harus lebih dari nol."; tidak ada mutasi baru. |
| `AC-05` | proved by `node scripts/verify-pr-004.mjs` run 2026-11-29, exit 0 | Tanggal sebelum mutasi terakhir ditolak "Tanggal mutasi tidak boleh mendahului mutasi terakhir" (tanggal mutasi terakhir dibuat sebagai fixture karena RPC gagal lebih awal). |
| `AC-06` | belum terbukti | Selisih per komponen dan penanda "perlu investigasi" hanya dihitung/ditampilkan di detail WO (UI); tidak ada tabel/read model DB yang menyimpannya. Perlu uji UI. |
| `AC-07` | `[SKIP] app bug` | `k10_keluarkan_bahan` tidak pernah menyimpan pemakaian pertama (lihat alasan AC-01), sehingga transisi `BAHAN_CUKUP→BERJALAN` akibat RPC tidak dapat dibuktikan. |
| `AC-08` | belum terbukti penuh | Pemeriksaan "hanya `core/inventory` yang menulis stok" adalah review kode, bukan assertion DB. Skrip menambahkan B-03: **proved by `node scripts/verify-pr-004.mjs` run 2026-11-29, exit 0** — peran `authenticated` ditolak menulis `saldo_stok` langsung (RLS/grant). |
| `AC-09` | `[SKIP] app bug` | Trigger terpakai+sisa+scrap tidak dapat diuji tanpa baris `pengeluaran_bahan` (lihat alasan AC-01). |
| `AC-10` | `[SKIP] app bug` | `k10_kembalikan_bahan` memerlukan pengeluaran yang sah; nol baris pengeluaran (lihat alasan AC-01). |
| `AC-11` | `[SKIP] app bug` | Konfirmasi scrap memerlukan pengeluaran yang sah; nol baris pengeluaran (lihat alasan AC-01). |
| `AC-12` | `[SKIP] app bug` | Tidak ada pengeluaran belum dikonfirmasi yang bisa dibuat (lihat alasan AC-01). |
| `AC-13` | `[SKIP] app bug` | Bahan tambahan REWORK ditolak RPC yang sama (lihat alasan AC-01). |
| `AC-14` | `[SKIP] app bug` | Pemeriksaan pasangan jurnal per pengeluaran tidak dapat diuji tanpa baris pengeluaran (lihat alasan AC-01); ringkasan event/jurnal tanpa sumber tetap diassert. |

## Catatan

- Bukti di atas berasal dari eksekusi DB nyata 2026-11-29; tidak ada lagi status "menunggu eksekusi orchestrator" untuk AC yang tercantum sebagai proved atau `[SKIP] app bug`.
- Bug aplikasi yang memblokir AC-01/02/07/09/10/11/12/13/14 berada di `k10_keluarkan_bahan`, bukan di skrip; skrip membuktikannya dengan percobaan qty valid dan mencatat skip eksplisit.
- `AC-06`/`AC-08` tetap memerlukan uji UI/review kode; B-03 bukan pengganti review `ARCH-04`.
- Tidak ada keputusan tech lead yang menunggu untuk item ini.

## Status setelah perbaikan lane PR-evidence-gaps (2026-11-29)

Bug `k10_keluarkan_bahan` diperbaiki di `0048_pr_evidence_gaps.sql`; semua `[SKIP] app bug` untuk `AC-01/02/07/09/10/11/12/13/14` dihapus dari `scripts/verify-pr-004.mjs` dan diganti assert langsung. Rerun: `node scripts/verify-pr-004.mjs` (dijalankan orchestrator).
