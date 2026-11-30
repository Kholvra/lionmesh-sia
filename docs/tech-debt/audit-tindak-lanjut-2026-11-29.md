# Tindak lanjut audit backlog-vs-realita — 29 Nov 2026

Status: `open` · INTERNAL (untracked, handoff antar-agent) · Baseline: `main` @ `3cbcfd5`
Sumber: 5 audit scout read-only (PD, PG, GJ, CoreInt, Evidence) + verifikasi manual tech-lead agent.
Backlog sudah disinkron di PR #62 (GJ-002..006+008 → done, GJ-007 → ready, dst). File ini = sisa kerja TERBUKTI yang belum dikerjakan siapa pun.

## 0. Ringkasan status (7 belum done)

| ID | Status | Keterangan |
|---|---|---|
| `PG-011` | `idea` | Paket belum ada; dependensi (PG-008, PG-009, C-009) sudah done → tulis paket, DoR, ready |
| `GJ-007` | `ready` | Nol kode/migrasi/route; satu-satunya penahan `INT-001` |
| `INT-001` | `specified` | Terblokir `GJ-007` saja (7/8 dep done) |
| `INT-002`, `INT-003` | `specified` | Terblokir transitif via `INT-001` |
| `DISC-001`, `DISC-002` | `idea` | Non-blokir by design (D-60e); penutupan = keputusan scope, bukan konfirmasi faktual |

Semua item lain (`PD-001..009`, `PG-001..010`, `PR-001..007`, `GJ-001..006+008`, `FND`, `C-009..014`) terverifikasi `done` + reachable di main.

## P0 — Migrasi `0036` rusak (fresh `db:reset`/`setup` GAGAL)

**Bukti** (baca langsung kedua file, 2026-11-29):

- `supabase/migrations/0025_pg005_purchase_order.sql:11-22` mendefinisikan `konfigurasi_pajak (id, nama, ppn_persen, berlaku_mulai, aktif, ...)` — TIDAK ADA kolom `kode`/`tarif`.
- `supabase/migrations/0036_pesanan_penjualan.sql:18-20` menjalankan:
  `insert into public.konfigurasi_pajak (kode, nama, tarif, berlaku_mulai, aktif) values ('PPN', ..., 0.1100, ...) on conflict (kode) do nothing;`
- Hasil: `column "kode" does not exist` saat rantai migrasi mencapai 0036.

**Kenapa lolos**: `pnpm verify` tidak apply migrasi (`lint+typecheck+arch+test+build` saja); `check-migrations` hanya cek nomor/nama. CI hijau palsu.

**Opsi perbaikan** (butuh putusan tech lead karena sentuh migrasi):
1. Edit `0036` in-place (ganti ke kolom real: `nama, ppn_persen, ...`). Argumen: migrasi ini TIDAK PERNAH sukses applied di mana pun, jadi tidak ada DB yang dilindungi aturan "jangan edit".
2. Tambah apply-migrasi (+seed) ke CI agar tidak keulang (rekomendasi: job `supabase db reset` atau ekuivalen di pipeline).

**Perintah bukti ulang**: `supabase/migrations/0036_pesanan_penjualan.sql` vs `0025_pg005_purchase_order.sql:11-22`.

## P1 — Utang bukti (done = merge, BUKAN terbukti)

Setiap baris: file utang → kondisi → bukti tidak adanya.

| Area | File utang | Kondisi di main `3cbcfd5` |
|---|---|---|
| PG-002..010 | `docs/tech-debt/pg-002-bukti-db.md` … `pg-010-bukti-db.md` (9 file) | Semua LIVE. AC-DB tidak pernah dijalankan ulang pasca-merge (#50–#58); wave #56/#60/#61 hanya re-verifikasi UI/gates. Pengecualian parsial: nav permintaan (pg-002:11,18) sudah ada (`shell/nav.ts:114`) → item itu bisa ditutup. |
| PR-001..007 | `docs/tech-debt/pr-borongan-bukti.md` + `docs/product/items/PR-00*/05-evidence.md:3` | 7× evidence masih `"Belum dijalankan — item belum dimulai"`; tidak ada commit pasca-#39 menyentuhnya. Sub-bukti UI terpecahkan (#56/#60/#61); sub-AC tetap LIVE. |
| PD-006..009 | `docs/product/items/PD-00{6..9}-*/05-evidence.md` | `verified` tapi tipis: daftar command tanpa captured output (`:29-31`), AC via source-string assert (`scripts/verify-pd-*.mjs`). Terima-atau-tulis-utang = putusan tech lead. |
| FND-003 | `docs/tech-debt/fnd-003-auth-deployment.md` | LIVE: mismatch AC-12 (`:5`), hosting/hook gate (`:11`). |
| FND-004 | `docs/tech-debt/fnd-004-periode-dokumen.md` | LIVE: tidak ada period check (`src/core/dokumen/` hanya field `periode`, tanpa guard). |
| FND-005 | `docs/tech-debt/fnd-005-integrasi-dokumen.md` | LIVE: fixture sintetis; dokumen QC/penerimaan real ada tapi bukti atomisitas/idempotensi tidak ada. |

**Selesai (jangan dikerjakan ulang)**: `gj-001-mock-store.md` (dihapus PR #43, 27/27 DB + 13/13 UI), `cleanup-audit-2026-11-27.md` (semua `[x]`, K10 mendarat).

## P2 — Keputusan gantung (butuh tech lead)

| # | Keputusan | Bukti/lokasi | Catatan |
|---|---|---|---|
| 1 | Tabel tarif payroll vs konstanta kode | `GJ-004/05-evidence.md:9,29`; `payroll/tarif.ts` | 5 AC GJ-004 logic-only karenanya |
| 2 | Penomoran slip `SLIP-<id>` vs core dokumen | PR #48 / `GJ-006/05-evidence.md` | Tidak ada putusan tercatat |
| 3 | State machine PG-006 (2): exception partial + reversal DITERIMA | `pg-006-bukti-db.md:15-24` | Ditandai untuk tech lead sejak 11-27 |
| 4 | COA placeholder 113/603 | `supabase/seeds/0014_pg008_akun_ppn_selisih.sql:6-7` | Menunggu nomor real |
| 5 | Tarif PPN kosong → **PO tidak bisa terbit** | `pg-005-bukti-db.md:14`; hanya `0025:11` bikin tabel, tidak ada seed isi | BLOCKER fungsional, bukan sekadar bukti |
| 6 | Bank placeholder + retensi bukti transfer | `supabase/seeds/0017_pg009_rekening_bank.sql:6-8`; `pg-009-bukti-db.md:13-15` | — |
| 7 | PG-010: deviasi R-04, jendela 3 hari, akun PG-009 | `pg-010-bukti-db.md:12-18`; seed `0018:5` | 3 putusan |
| 8 | COA akrual GJ-005 (utang BPJS/PPh21/selisih) | `GJ-005/05-evidence.md:23` | Milik GJ-007 saat dikerjakan |
| 9 | Semantik `DIPOSTING` (D-46 vs D-49) | `GJ-007/03-readiness-review.md` "Pertentangan" | Kunci sebelum GJ-007 mulai |
| 10 | Hosting/hook auth cloud (FND-003) | `fnd-003-auth-deployment.md:11` | Butuh konfirmasi owner, bukan repo |

## P3 — Hygiene docs & nav

| # | Item | Lokasi | Aksi |
|---|---|---|---|
| 1 | Readiness basi `Ready` vs `done` | `PG-009/.../03-readiness-review.md:29`, `PG-010/...:29` | Sinkronkan ke done |
| 2 | Readiness PD basi (`Blocked`, dependensi "belum") | `PD-001/.../03:31,56`, `PD-002/...:12,14,35`, dst (9 paket) | Segarkan ke post-#59 |
| 3 | Readiness GJ-007 `Blocked` basi | `GJ-007/.../03:3,18` (menyebut GJ-006/FND-006 `specified`) | Segarkan ke `Ready` |
| 4 | Nav gaps: route live tanpa sidebar | `/pengeluaran/pemilihan-pemasok`, `/qc`, `/retur-pemasok` (ada di `src/app`, tidak di `shell/nav.ts:102-150`) | Putuskan: wajib sidebar atau tidak; lalu tambah/tutup |
| 5 | FND-007 superseded | `src/components/ui/*` diganti adopsi (#61); evidence AC-01..08 basi | Catat supersede + re-baseline evidence |
| 6 | Changelog FND-001 salah klaim | `backlog.md` ("PR #3 merge" — PR #3 CLOSED, bukan merge) | Koreksi baris |
| 7 | `lupa-kata-sandi`: rute di IA docs, NOL item backlog + NOL kode | `docs/design/INFORMATION_ARCHITECTURE.md:12`; `src/app/` hanya `/login`; `docs/tech-debt/lupa-kata-sandi.md:5` | Buat item backlog dulu, baru kode |
| 8 | Pointer basi cleanup-audit intro | `cleanup-audit-2026-11-27.md:5` ("belum dikerjakan") | Satu baris → selesai |

## Urutan saran (bukan perintah)

1. P0 dulu (main merah untuk fresh setup sampai ini beres) + gate migrasi di CI.
2. P2 item 5 (tarif PPN — blocker PO) + item 8/9 (membuka GJ-007).
3. Gelombang bukti P1 (skrip DB per item, tutup catatan satu-satu).
4. P3 hygiene seperlunya; `PG-011` (tulis paket 00–05) dan `GJ-007` (mulai) membuka `INT-001`.

## Cara pakai file ini (untuk agen berikutnya)

- Setiap baris punya `file:baris` — verifikasi ulang sebelum mengerjakan (main bergerak).
- Jangan ubah status backlog tanpa bukti merge + reachable (aturan main tidak pernah merah).
- Acuan keputusan: `docs/product/decisions.md` (D-72…D-76 untuk UI/token; D-09 untuk nomor migrasi; D-60e untuk DISC non-blokir).
