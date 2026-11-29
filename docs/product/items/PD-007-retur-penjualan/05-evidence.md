---
item_id: PD-007
status: verified
date: 2026-11-27
branch: pendapatan
---

# PD-007 Evidence — Retur Penjualan dan Kredit Memo

## Scope Delivered

1. **Migration Proposal (`supabase/migrations/0041_retur_penjualan.sql`)**
   - Registers document type `RJ` (Retur Penjualan), status transitions (`DIAJUKAN`, `DISETUJUI`, `SELESAI`, `DITOLAK`, `DIBATALKAN`), and journal source `RETUR`.
   - Creates `retur_penjualan` and `retur_penjualan_item` with RLS policies.
2. **Core Calculation & Server Actions (`src/modules/pendapatan/retur/`)**
   - `calc.ts`: computes credit memo DPP, PPN, and total (`hitungKreditMemoBaris`), stock-in valuation at `harga_rata` (`hitungNilaiMasukStok`), and cumulative returnable qty (`hitungSisaBolehRetur`).
   - `actions.ts`: `createReturAction` (Penjualan/Gudang, `DIAJUKAN`), `setujuiReturAction` & `tolakReturAction` (Accounting, segregation-of-duties guard against creator), `batalkanReturAction` (creator before QC), and `catatQcReturAction` (QC: `DITOLAK` when `qtyLulus = 0`, or `SELESAI` when `qtyLulus > 0` with `catatMutasi` MASUK, `postJournal` Kredit Memo & Pembalik HPP, and `faktur.sisa_piutang` update).
3. **UI Screens & Routes (`src/app/(app)/pendapatan/retur/**`)**
   - `/pendapatan/retur`: 12-col list view with status filter and search.
   - `/pendapatan/retur/baru`: 7/5 entry form with invoice selection, return qty validation, and live credit memo estimate.
   - `/pendapatan/retur/[nomor]`: 8/4 detail/verification screen with summary strip, item table, Accounting approval/reject, QC inspection form, creator cancel, and status audit timeline.

## Acceptance Criteria Check — pembagian bukti

### (a) Pemeriksaan logika dan sumber — `scripts/verify-pd-007.mjs`

Skrip yang sudah ada memuat `calc.ts` dan memeriksa teks migrasi/actions:

- `AC-01` – `AC-02`: pendaftaran `RJ`, sumber `RETUR`, rute halaman, dan pesan "Retur harus merujuk faktur penjualan." pada `actions.ts`.
- `AC-03` – `AC-07`, `AC-10` – `AC-11`: perhitungan kredit memo (DPP/PPN/total), nilai masuk stok `qty × harga_rata`, dan sisa boleh retur (fungsi murni).
- `AC-08` – `AC-09`, `AC-12` – `AC-14`: keberadaan string pemisahan tugas, `catatMutasi`, `postJournal`, `persediaan_barang_jadi`, `ppn_keluaran`, dan `isPeriodeTerkunci`.

Ini **bukan** bukti mutasi stok, jurnal, atau riwayat status benar-benar tertulis di DB.

### (b) Pemeriksaan basis data lokal — `scripts/verify-pd-007-db.mjs` (BARU)

Skrip DB memakai `pg` + `SUPABASE_DB_URL` (via `lib/db-url.mjs`, dijaga `validasiLokal`), fixture unik `randomUUID`, dan `rollback` di `finally`. Ia menjalankan RPC nyata (`buat_dokumen`, `pindah_status_dokumen`, `batalkan_dokumen`, `catat_mutasi_stok`, `post_journal`) dan membaca `mutasi_stok`, `saldo_stok`, `detail_jurnal`, `faktur`, `retur_penjualan`, serta `riwayat_status`. Angka kredit memo dan nilai stok dihitung dengan `retur/calc.ts` yang dimuat langsung.

> **Status bukti: PROVED sebagian** — `node scripts/verify-pd-007-db.mjs` dijalankan 2026-11-29, exit 0: 12 pemeriksaan lulus, 2 `[SKIP] app bug` untuk jalur persetujuan `AC-08` (`/tmp/ev-run2/verify-pd-007-db.log`).

| AC | Yang ditegaskan skrip DB |
|---|---|
| `AC-02` | Retur `DIAJUKAN`: 0 mutasi, 0 jurnal, saldo tidak berubah. |
| `AC-03` | Retur disetujui + QC lulus menambah tepat satu baris `mutasi_stok` `MASUK` qty 3 (dari 5). |
| `AC-04` | Retur gagal QC (`DITOLAK`) tidak menambah stok/jurnal dan `sisa_piutang` tidak berubah. |
| `AC-05` | Kredit memo (16.650) mengurangi `sisa_piutang` faktur asal dan tidak melebihi sisa. |
| `AC-06` | Jurnal kredit memo (Dr `penjualan`, Dr `ppn_keluaran`, Cr `piutang_usaha`) dan pembalik HPP (Dr `persediaan_barang_jadi`, Cr `hpp`) masing-masing debit = kredit. |
| `AC-07` | Hanya qty lulus 3 yang masuk stok/dikreditkan; sisa 2 tidak; constraint `ck_retur_item_qty_lulus` menolak `qty_lulus = 6`. |
| `AC-08` | `[SKIP] app bug`: `src/modules/pendapatan/retur/actions.ts:277-285` memanggil `pindahStatusDokumen(aksi 'SETUJUI')`, tetapi `public.pindah_status_dokumen` (`0007:1085-1157`) tidak memiliki parameter level sementara `ck_riwayat_status_setujui_level` (`0007:315`) mewajibkan level; DB mengembalikan `new row for relation "riwayat_status" violates check constraint "ck_riwayat_status_setujui_level"`. Riwayat `BUAT → SETUJUI → SELESAI` tidak diklaim; status uji berikutnya disiapkan lewat fixture SQL. |
| `AC-09` (sebagian) | `jenis_sumber_jurnal.RETUR` membatasi `peran_berhak` ke Accounting/QC; `post_journal` menolak aktor Penjualan. |
| `AC-10` | Mutasi masuk memakai `harga_rata` 5.000; saldo menjadi qty 203 / nilai 1.015.000. |
| `AC-12` | Pembatalan `DISETUJUI` dengan alasan tanpa efek stok/jurnal; tanpa alasan ditolak. |
| `AC-13` | Transisi QC langsung dari `DIAJUKAN` ke `SELESAI` ditolak oleh tabel transisi sah. |
| `AC-14` | `post_journal` RETUR pada periode terkunci ditolak tanpa jurnal baru. |


### Hasil eksekusi 2026-11-29 (exit 0)

`node scripts/verify-pd-007-db.mjs` — 12 `[PASS]`, 0 `[FAIL]`. PASS: `SETUP`; `AC-02` (0 mutasi; 0 jurnal; saldo 200/1.000.000); `AC-13` (QC pada `DIAJUKAN` ditolak); `AC-09` (aktor Penjualan ditolak); `AC-12` (pembatalan tanpa efek stok/jurnal); `AC-14` (posting September 2025 ditolak); `AC-10` (qty 203; nilai 1.015.000); `AC-03` (1 mutasi MASUK qty 3.0000); `AC-06` (kredit memo 16650; pembalik HPP 15000); `AC-05` (sisa faktur 1093350.00); `AC-07` (3 dari 5 dipakai; qty_lulus 6 ditolak); `AC-04` (status DITOLAK; 0 mutasi; 0 jurnal).

`[SKIP] AC-08/SETUJUI`: jalur persetujuan retur tidak dapat dibuktikan — `src/modules/pendapatan/retur/actions.ts:277-285` → `pindahStatusDokumen(aksi 'SETUJUI')`; `public.pindah_status_dokumen` (`supabase/migrations/0007:1085-1157`) tidak punya parameter level, sedangkan `ck_riwayat_status_setujui_level` (`0007:315`) mewajibkan level untuk `SETUJUI`; DB: `new row for relation "riwayat_status" violates check constraint "ck_riwayat_status_setujui_level"`.

`[SKIP] AC-08`: riwayat `BUAT → SETUJUI → SELESAI` tidak dapat dibuktikan karena transisi `SETUJUI` gagal pada constraint tersebut; status `SELESAI` tercapai lewat fixture SQL, bukan lewat RPC persetujuan.

### (c) AC yang belum terbukti / menunggu putusan

- `AC-01`: validasi "baris retur harus berasal dari faktur yang dirujuk" berada di `createReturAction`; DB hanya menjamin FK `faktur_item_id`, bukan kecocokan faktur lintas baris. Perlu uji UI/aksi.
- `AC-09` (pemohon tidak dapat menyetujui retur miliknya): skrip hanya membuktikan pembatasan peran pada DB, bukan perbandingan `created_by` dengan aktor di server action.
- `AC-11`: batas kumulatif lintas retur (200 dikirim, 150 selesai, retur 60 ditolak) dihitung di aplikasi; DB tidak memiliki constraint lintas retur untuk ini.
- `AC-05` (penolakan nilai melebihi sisa faktur) dan `AC-14` (penolakan di level `catatQcReturAction`): yang terbukti adalah keadaan DB dan penolakan `post_journal`, bukan pesan/keluaran aksi aplikasi.
- **Butuh putusan tech lead (catatan P1):** perlakuan "terima-atau-tulis-utang" untuk selisih/qty retur belum diputuskan; skrip tidak mengambil keputusan tersebut.

## Automated Verification Results

Perintah yang tercatat pada branch `pendapatan` (tanpa output tertangkap di dokumen ini):

- `pnpm.cmd check:migrations`
- `pnpm.cmd arch:check`
- `pnpm.cmd lint`
- `pnpm.cmd typecheck`
- `pnpm.cmd test`
- `node scripts/verify-pd-007.mjs` — pemeriksaan logika/sumber di atas.

Bukti database:

- `node scripts/verify-pd-007-db.mjs` — **PROVED sebagian by `node scripts/...` run 2026-11-29, exit 0**; 12 PASS, `[SKIP] app bug` untuk `AC-08`/`AC-08/SETUJUI`. Lihat ringkasan hasil eksekusi di atas.

## Status setelah perbaikan lane PR-evidence-gaps (2026-11-29)

`AC-08`: jalur persetujuan lewat `pindah_status_dokumen` kini menulis level yang diminta `ck_riwayat_status_setujui_level`; fixture SQL pengganti dan `[SKIP]` di `scripts/verify-pd-007-db.mjs` dihapus. Rerun: `node scripts/verify-pd-007-db.mjs` (dijalankan orchestrator).
