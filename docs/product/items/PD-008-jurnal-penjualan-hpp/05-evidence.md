---
item_id: PD-008
status: verified
date: 2026-11-27
branch: pendapatan
---

# PD-008 Evidence — Jurnal Penjualan dan HPP

## Scope Delivered

1. **Migration (`supabase/migrations/0042_jurnal_penjualan_hpp.sql`)**
   - Registers `PENGIRIMAN` in `jenis_sumber_jurnal` and adds `jurnal_hpp_id` to `pengiriman`.
2. **HPP Journal Posting on Delivery (`src/modules/pendapatan/pengiriman/actions.ts`)**
   - Enforces `harga_rata > 0` before stock mutation (`AC-10`).
   - Calls `postJournal()` on `DIKIRIM` (`Dr hpp`, `Cr persediaan_barang_jadi`) with outbound inventory cost and stores `jurnal_hpp_id` (`AC-01`).
3. **Read-only Journal Viewer (`src/modules/pendapatan/jurnal/**`, `src/app/(app)/pendapatan/jurnal/**`)**
   - `/pendapatan/jurnal`: lists sales-cycle journals (`PENGIRIMAN`, `FAKTUR`, `PENERIMAAN`, `RETUR`, `PEMBALIKAN`) with source filter and search.
   - `/pendapatan/jurnal/[id]`: shows debit/credit lines, account roles, trigger, reversal link, and source document link.
   - No manual journal creation path (`AC-11`).

## Acceptance Criteria Check — pembagian bukti

### (a) Pemeriksaan logika dan sumber — `scripts/verify-pd-008.mjs`

Skrip yang sudah ada memeriksa teks migrasi `0042`, `pengiriman/actions.ts`, `faktur/actions.ts`, `pembayaran/actions.ts`, dan `retur/actions.ts`:

- `AC-01`, `AC-10`: keberadaan `postJournal`, `hpp`, `persediaan_barang_jadi`, dan pesan "Harga rata belum tersedia …".
- `AC-02` – `AC-04`, `AC-08`: pemanggilan `postJournal`/`reverseJournal` pada faktur, pembayaran, dan retur.
- `AC-05` – `AC-07`, `AC-11`: skrip lama memindai `.from("jurnal")`/`.from("jurnal_baris")` (nama relasi lama) serta keberadaan rute penampil jurnal; penutupan tulis ke `detail_jurnal` dibuktikan oleh skrip DB `AC-11`.

Ini adalah bukti sumber, bukan bukti baris jurnal yang tersimpan.

### (b) Pemeriksaan basis data lokal — `scripts/verify-pd-008-db.mjs` (BARU)

Skrip DB memakai `pg` + `SUPABASE_DB_URL` (via `lib/db-url.mjs`, dijaga `validasiLokal`), fixture unik `randomUUID`, dan `rollback` di `finally`. Ia memanggil RPC ledger nyata (`post_journal`, `reverse_journal`) dan membaca `jurnal`, `detail_jurnal`, `akun`, `faktur`, `retur_penjualan`, `pengiriman`, `periode_akuntansi`, serta hak akses peran.

> **Status bukti: PROVED** — `node scripts/verify-pd-008-db.mjs` dijalankan 2026-11-29, exit 0: 11 pemeriksaan database lulus (`/tmp/ev-run2/verify-pd-008-db.log`). Tidak ada AC yang di-skip.

| AC | Yang ditegaskan skrip DB |
|---|---|
| `AC-01` | Kolom `pengiriman.jurnal_hpp_id` ada; `post_journal('PENGIRIMAN', …)` menghasilkan Dr `hpp` / Cr `persediaan_barang_jadi` 1.000.000 yang balance dan id-nya tersimpan di `pengiriman`. |
| `AC-02` | Jurnal faktur: Dr `piutang_usaha` 1.110.000, Cr `penjualan` 1.000.000, Cr `ppn_keluaran` 110.000; balance. |
| `AC-03` | Jurnal penerimaan: Dr `kas_bank` / Cr `piutang_usaha` 500.000; balance. |
| `AC-04` | Jurnal retur: kredit memo 111.000 dan pembalik HPP 60.000; keduanya balance dengan peran akun yang benar. |
| `AC-05` | `post_journal` dengan debit 100 / kredit 90 ditolak "Jurnal tidak seimbang" dan tidak menambah jurnal. |
| `AC-06` | `sumber_tipe`, `sumber_id`, `sumber_nomor`, dan `sumber_pemicu` jurnal faktur tersimpan; jurnal asli belum dibalik (`jurnal_asal_id` null). |
| `AC-07` | Posting ke periode 2025-10 yang dikunci ditolak tanpa jurnal baru. |
| `AC-08` | `reverse_journal` membalik arah seluruh baris jurnal asal, jurnal asal tetap ada, dan neto akun sumber menjadi 0. |
| `AC-09` | Penjualan neto (DPP faktur − DPP `retur_penjualan` dari DB) sama dengan `sum(kredit − debit)` akun `penjualan` untuk periode yang sama. |
| `AC-11` | `authenticated` tidak memiliki `INSERT` pada `jurnal`/`detail_jurnal` dan tidak memiliki `EXECUTE` pada `post_journal`; hanya `service_role` yang memilikinya; insert manual ditolak. |


### Hasil eksekusi 2026-11-29 (exit 0)

`node scripts/verify-pd-008-db.mjs` — 11 `[PASS]`, 0 `[FAIL]`, 0 `[SKIP]`. PASS: `SETUP`; `AC-01` (Dr hpp / Cr persediaan 1.000.000; `jurnal_hpp_id` tersimpan); `AC-02` (debit = kredit = 1110000); `AC-03` (Dr kas_bank / Cr piutang = 500000); `AC-04` (kredit memo 111000; pembalik HPP 60000); `AC-05` (`Jurnal tidak seimbang: debit 100, kredit 90.`); `AC-06` (`FAKTUR/FP-... - TERBITKAN_FAKTUR`); `AC-09` (laporan 900000 = buku besar 900000); `AC-08` (PEMBALIKAN ↔ asal; neto sumber 0); `AC-07` (periode Oktober 2025 ditolak); `AC-11` (INSERT ditolak; RPC hanya `service_role`).

### (c) AC yang belum terbukti / menunggu putusan

- `AC-10`: penolakan pengiriman tanpa `harga_rata` terjadi di `kirimPengirimanAction`; DB tidak mengenal konsep "aksi pengiriman ditolak". Skrip (a) membuktikan pesan tersebut ada di kode; perlu uji UI/aksi untuk pembuktian penuh.
- `AC-11` (jalur UI/API manual): skrip DB membuktikan penutupan hak tulis pada level DB, sedangkan skrip (a) membuktikan tidak ada pemanggilan langsung di modul pendapatan. Tidak ada pemeriksaan UI interaktif.
- `AC-09` membandingkan angka buku besar dengan DPP faktur/retur yang diambil dari tabel, **bukan** dengan keluaran UI `PD-009`. Kueri laporan telah diperbaiki memakai `detail_jurnal` (putusan Main; tanpa view/migrasi), tetapi tampilan UI masih perlu diuji.
- Perhatian terkait (putusan P2 lain): nomor COA placeholder 113/603 untuk PPN selisih masih menunggu nomor final; skrip ini memakai peran akun, bukan nomor placeholder tersebut.

## Automated Verification Results

Perintah yang tercatat pada branch `pendapatan` (tanpa output tertangkap di dokumen ini):

- `pnpm.cmd check:migrations`
- `pnpm.cmd arch:check`
- `pnpm.cmd lint`
- `pnpm.cmd typecheck`
- `pnpm.cmd test`
- `node scripts/verify-pd-008.mjs` — pemeriksaan logika/sumber di atas.

Bukti database:

- `node scripts/verify-pd-008-db.mjs` — **PROVED by `node scripts/...` run 2026-11-29, exit 0**; 11 PASS. Lihat ringkasan hasil eksekusi di atas.
