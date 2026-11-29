---
item_id: PD-009
status: verified
date: 2026-11-27
branch: pendapatan
---

# PD-009 Evidence — Laporan Penjualan, Piutang, dan Kas

## Scope Delivered

1. **Report Calculations & Queries (`src/modules/pendapatan/laporan/`)**
   - `calc.ts`: 5 aging buckets (`BELUM_JATUH_TEMPO`, `1_30`, `31_60`, `61_90`, `OVER_90`), `validasiPeriodeBulan`, `validasiTanggalLaporan`, `getRentangBulan`.
   - `queries.ts`: live queries (`AC-08`, `AC-12` — no materialized report tables):
     - `getLaporanPenjualan`: reconciles `detail_jurnal` on `penjualan` account role (`AC-04`), computes net sales per customer and per product (`AC-01`, `AC-10`), and displays cancelled invoices with 0 value (`AC-05`).
     - `getLaporanPiutang`: classifies open invoices into aging buckets at report date (`AC-02`).
     - `getLaporanKas`: reads debit `detail_jurnal` on `kas_bank` account role (`AC-03`).
2. **UI Screens & Routes (`src/app/(app)/pendapatan/laporan/**`)**
   - `/pendapatan/laporan` -> redirects to `/pendapatan/laporan/penjualan`.
   - `/pendapatan/laporan/penjualan` (`lihat_laporan_penjualan`).
   - `/pendapatan/laporan/piutang` (`lihat_piutang`).
   - `/pendapatan/laporan/kas` (`lihat_laporan_kas`).

## Acceptance Criteria Check — pembagian bukti

### (a) Pemeriksaan logika dan sumber — `scripts/verify-pd-009.mjs`

Skrip yang sudah ada memuat `laporan/calc.ts` dan memeriksa teks `queries.ts` serta komponen layar:

- `AC-01`, `AC-03` – `AC-05`, `AC-08`, `AC-10`, `AC-12`: keberadaan rute dan string kueri `akun.peran = "penjualan"/"kas_bank"` serta perlakuan `DIBATALKAN`.
- `AC-02`: lima bucket umur diuji dengan fungsi `hitungUmurDanBucket`.
- `AC-06` – `AC-07`, `AC-09`, `AC-11`: string pesan empty state/izin dan hasil `validasiPeriodeBulan`/`validasiTanggalLaporan`.

Ini bukan bukti angka laporan yang dihitung dari data di basis data.

### (b) Pemeriksaan basis data lokal — `scripts/verify-pd-009-db.mjs` (BARU)

Skrip DB memakai `pg` + `SUPABASE_DB_URL` (via `lib/db-url.mjs`, dijaga `validasiLokal`), fixture unik `randomUUID`, dan `rollback` di `finally`. Angka laporan dihitung langsung dari `jurnal`/`detail_jurnal`/`akun` dan `faktur`/`retur_penjualan` dengan fungsi `laporan/calc.ts` yang dimuat langsung; tidak diperlukan `pnpm dev`.

> **Status bukti: PROVED** — `node scripts/verify-pd-009-db.mjs` dijalankan 2026-11-29, exit 0: 10 pemeriksaan database lulus (`/tmp/ev-run2/verify-pd-009-db.log`). Tidak ada AC yang di-skip.

| AC | Yang ditegaskan skrip DB |
|---|---|
| `AC-01` | Total penjualan neto Oktober (DPP faktur − DPP retur) sama dengan `sum(kredit − debit)` akun `penjualan` di buku besar. |
| `AC-02` | Faktur dengan umur jatuh tempo 0/10/45/90/120 hari masuk bucket `BELUM_JATUH_TEMPO`, `1_30`, `31_60`, `61_90`, `OVER_90`; sisa dibaca dari `faktur`. |
| `AC-03` | Total penerimaan sama dengan `sum(debit)` `kas_bank` untuk bulan yang sama. |
| `AC-04` | Angka penjualan laporan sama dengan kredit dikurangi debit akun `penjualan`. |
| `AC-05` | Faktur batal tetap ada sebagai baris dengan DPP 0 menurut aturan `queries.ts`; jumlah DPP Oktober yang dapat dilaporkan tetap 1.000.000. |
| `AC-07` (sebagian) | Matriks izin (`cekIzin` dari `permissions.ts`): Gudang ditolak untuk ketiga laporan; Penjualan hanya boleh laporan penjualan; Accounting boleh semuanya. Ini bukan bukti pesan tolak di UI. |
| `AC-08` | Tidak ada tabel laporan materialized; `public.detail_jurnal` beserta kolom `jurnal_id`/`debit`/`kredit` dan FK ke `jurnal` tersedia. |
| `AC-10` | Jumlah rincian per pelanggan dan per produk sama dengan total periode. |
| `AC-12` | Jurnal kas baru langsung mengubah angka yang dibaca kembali (500.000 → 750.000) tanpa tabel laporan. |

**Resolusi celah `jurnal_baris`:** sesuai putusan Main, kueri diubah memakai `public.detail_jurnal` (FK `jurnal_id` → `jurnal`, kolom `debit`/`kredit`); tidak dibuat view atau migrasi baru. `verify-pd-009-db.mjs` kini menegaskan keberadaan `detail_jurnal`, kolom-kolom tersebut, dan FK-nya pada `AC-08`, selain memastikan tidak ada tabel laporan materialized. Angka pada tabel (b) berasal dari tabel yang sama dengan kueri aplikasi; keluaran UI masih memerlukan uji terpisah.


### Hasil eksekusi 2026-11-29 (exit 0)

`node scripts/verify-pd-009-db.mjs` — 10 `[PASS]`, 0 `[FAIL]`, 0 `[SKIP]`. PASS: `SETUP`; `AC-08` (4 tabel laporan tidak ada; `detail_jurnal` + FK tersedia); `AC-01` (DPP 1000000 − retur 100000 = 900000); `AC-04` (2 baris penjualan; neto 900000); `AC-03` (debit kas_bank Oktober = 500000); `AC-02` (bucket umur sesuai lima faktur umur + faktur Oktober); `AC-05` (faktur batal: DPP 500.000 → 0 pada laporan); `AC-10` (per pelanggan/per produk 1000000.00); `AC-12` (kas 500000 → 750000 tanpa tabel laporan); `AC-07` (matriks izin sesuai; bukan bukti pesan tolak UI).

### (c) AC yang belum terbukti / menunggu putusan

- `AC-06`: pesan "Tidak ada transaksi pada periode ini." hanya dibuktikan sebagai string pada komponen; perlu uji UI dengan periode kosong.
- `AC-07` (penuh): pesan "Anda tidak berwenang melihat laporan ini." dan respons sebenarnya untuk sesi Gudang/Penjualan belum diuji; skrip hanya memeriksa matriks izin.
- `AC-09`: validasi periode masa depan adalah fungsi murni `calc.ts`; perlu uji UI untuk membuktikan pesan tampil.
- `AC-11`: validasi tanggal laporan melebihi hari ini sama; perlu uji UI.
- Keluaran UI laporan penjualan/piutang/kas secara keseluruhan belum terbukti oleh skrip DB; perlu uji UI dengan sesi dan data segar.

## Automated Verification Results

Perintah yang tercatat pada branch `pendapatan` (tanpa output tertangkap di dokumen ini):

- `pnpm.cmd check:migrations`
- `pnpm.cmd arch:check`
- `pnpm.cmd lint`
- `pnpm.cmd typecheck`
- `pnpm.cmd test`
- `node scripts/verify-pd-009.mjs` — pemeriksaan logika/sumber di atas.

Bukti database:

- `node scripts/verify-pd-009-db.mjs` — **PROVED by `node scripts/...` run 2026-11-29, exit 0**; 10 PASS. Lihat ringkasan hasil eksekusi di atas.
