---
item_id: PD-006
status: verified
date: 2026-11-27
branch: pendapatan
---

# PD-006 Evidence — Penerimaan Pembayaran Pelanggan

## Scope Delivered

1. **Migration Proposal (`supabase/migrations/0040_penerimaan_pembayaran.sql`)**
   - Registers document type `BKM` (Bukti Kas Masuk) and journal source `PENERIMAAN`.
   - Creates `pembayaran` and `pembayaran_alokasi` tables with RLS policies.
2. **Core Calculation & Validation (`src/modules/pendapatan/pembayaran/`)**
   - `calc.ts`: pure FIFO allocation (`alokasiFifoPembayaran`) sorting open invoices oldest-first (`tanggal_faktur`, `created_at`, `faktur_nomor`) and computing post-allocation status (`LUNAS` / `SEBAGIAN_LUNAS` / `DITERBITKAN`).
   - `schema.ts`: validates `pelangganId`, `nominal > 0` (max 2 decimals), `tanggal`, and `metode` (`Transfer` | `Giro`).
   - `actions.ts`: `createPembayaranAction` (Finance, `DICATAT`), `verifikasiPembayaranAction` (Accounting, segregation-of-duties check against creator, FIFO allocation, `postJournal` Dr `kas_bank` / Cr `piutang_usaha`, invoice status update, `pesanan` -> `SELESAI` when all active invoices are `LUNAS`), `batalkanPembayaranAction` (supporting `DICATAT` cancel and `TERVERIFIKASI` reversal with `reverseJournal` & allocation release).
3. **UI Screens & Routes (`src/app/(app)/pendapatan/pembayaran/**`)**
   - `/pendapatan/pembayaran`: 12-col list view with status filter and search.
   - `/pendapatan/pembayaran/baru`: 7/5 entry form with live FIFO allocation preview against open customer invoices.
   - `/pendapatan/pembayaran/[nomor]`: 8/4 detail/verification screen with summary strip, FIFO allocation table, segregation-of-duties verification dialog, cancel form, and status audit timeline.

## Acceptance Criteria Check — pembagian bukti

### (a) Pemeriksaan logika dan sumber — `scripts/verify-pd-006.mjs`

Skrip yang sudah ada memuat fungsi `calc.ts` dan memeriksa teks migrasi/skema/actions:

- `AC-01` – `AC-03`: pendaftaran `BKM`, sumber `PENERIMAAN`, dan keberadaan rute halaman (pemeriksaan berkas).
- `AC-04` – `AC-05`: konstanta metode `Transfer`/`Giro` dan pesan validasi nominal pada `schema.ts`.
- `AC-06` – `AC-10`: urutan FIFO, status sesudah alokasi (`LUNAS`/`SEBAGIAN_LUNAS`), dan sisa lebih (uji fungsi murni).
- `AC-11` – `AC-16`: keberadaan string `postJournal`, `reverseJournal`, `kas_bank`, `piutang_usaha`, `SELESAI`, dan pesan pemisahan tugas pada `actions.ts`.

Ini **bukan** bukti bahwa transaksi berhasil tersimpan/terposting di basis data.

### (b) Pemeriksaan basis data lokal — `scripts/verify-pd-006-db.mjs` (BARU)

Skrip DB memakai `pg` + `SUPABASE_DB_URL` (via `lib/db-url.mjs`, dijaga `validasiLokal`), fixture unik `randomUUID`, dan `rollback` di `finally`. Ia **menjalankan RPC/core ledger yang sebenarnya** (`buat_dokumen`, `pindah_status_dokumen`, `post_journal`, `reverse_journal`) serta membaca tabel `pembayaran`, `pembayaran_alokasi`, `faktur`, `detail_jurnal`, dan `riwayat_status`.

> **Status bukti: PROVED** — `node scripts/verify-pd-006-db.mjs` dijalankan 2026-11-29, exit 0: 18 pemeriksaan database lulus (`/tmp/ev-run2/verify-pd-006-db.log`). Tidak ada AC yang di-skip.

| AC | Yang ditegaskan skrip DB |
|---|---|
| `AC-01`, `AC-02` | Sisa faktur dan status `SEBAGIAN_LUNAS`/`LUNAS` setelah alokasi tersimpan di `faktur` dan konsisten dengan hasil `alokasiFifoPembayaran`. |
| `AC-03` | Satu penerimaan 500.000 dialokasikan ke dua faktur pelanggan yang sama, tertua lebih dulu (`pembayaran_alokasi`). |
| `AC-05` | Tidak ada baris alokasi yang merujuk faktur pelanggan lain; sisa faktur pelanggan lain tidak berubah. |
| `AC-06` | `post_journal('PENERIMAAN', …)` menghasilkan satu jurnal dengan Dr `kas_bank` / Cr `piutang_usaha`, debit = kredit, serta `sumber_tipe`/`sumber_nomor`/`sumber_pemicu` tersimpan. |
| `AC-07` | `sum(sisa_piutang)` pelanggan turun tepat sebesar alokasi. |
| `AC-08` | `riwayat_status` dokumen BKM memuat `BUAT` → `VERIFIKASI` dengan `actor_id` dan `created_at`. |
| `AC-09` | `post_journal` menolak periode terkunci dan tidak menambah jurnal (penolakan pada level DB/core ledger). |
| `AC-10` | Penerimaan `DICATAT` tidak menambah alokasi/jurnal dan tidak mengubah sisa piutang. |
| `AC-11` | Sumber jurnal `PENERIMAAN` menolak aktor `Finance` lewat `peran_berhak` pada DB (bukan pemeriksaan "pencatat ≠ verifikator"). |
| `AC-12` | `reverse_journal` membalik arah baris, jurnal asal tetap ada; alasan batal wajib; riwayat `BATAL` tercatat; alokasi dilepas dan status faktur dihitung ulang. |
| `AC-13` | Pembatalan penerimaan `DICATAT` tidak menambah jurnal dan tidak mengubah piutang. |
| `AC-14` | Query invariant pada `faktur` menunjukkan tidak ada faktur aktif bersisa sebelum `pesanan` diubah ke `SELESAI`; keadaan akhir dapat dibaca dari DB. |
| `AC-15` | Constraint `ck_pembayaran_metode` menolak `metode = 'Tunai'`. |
| `AC-16` | Kolom `numeric(18, 2)` menyimpan dua desimal (pembulatan 100.005,555 → 100.005,56). |

### Hasil eksekusi 2026-11-29 (exit 0)

`node scripts/verify-pd-006-db.mjs` — 18 `[PASS]`, 0 `[FAIL]`, 0 `[SKIP]`. Baris yang tercatat: `SETUP` (fixture faktur A/B/X dan Y); `AC-15` (`ck_pembayaran_metode` menolak `Tunai`); `AC-10` (sisa piutang sama; 0 jurnal; 0 alokasi); `AC-13` (status `DIBATALKAN`; 0 jurnal baru; piutang tidak berubah); `AC-03` (A LUNAS, B SEBAGIAN_LUNAS sisa 277000.00); `AC-01` (alokasi tersimpan 333000.00, 167000.00); `AC-05` (0 alokasi ke faktur Y; sisa Y tetap 111.000); `AC-07` (sisa piutang X = 277.000 dari 777.000); `AC-06` (debit = kredit = 500000); `AC-08` (BUAT → VERIFIKASI); `AC-12` ×3 (pembalikan ↔ asal; alasan wajib + riwayat BATAL; alokasi dilepas, A = 333000.00, B = 444000.00); `AC-02` (sisa X = 0; kedua faktur LUNAS); `AC-14` (pesanan SELESAI); `AC-09` (posting September 2025 ditolak); `AC-11` (aktor Finance ditolak); `AC-16` (nilai tersimpan 100005.56).

### (c) AC yang belum terbukti / menunggu putusan

- `AC-04`: batas "nominal melebihi tagihan terbuka" hanya ada di `createPembayaranAction`; DB tidak memiliki constraint lintas tabel untuk itu. Perlu uji UI/aksi.
- `AC-09` pada level aksi: `isPeriodeTerkunci()` di `actions.ts` belum dijalankan skrip; yang terbukti adalah penolakan oleh `post_journal`.
- `AC-11` (pencatat tidak dapat memverifikasi penerimaannya sendiri): pemeriksaan `profile.id !== pembayaran.created_by` berada di server action; DB hanya membuktikan pembatasan peran Accounting pada sumber jurnal.
- `AC-14` (orkestrasi aksi): skrip membuktikan keadaan/invariant DB, bukan bahwa `verifikasiPembayaranAction` sendiri melakukan transisi `pesanan`.
- `AC-15` (pilihan form) dan `AC-16` (penolakan 3 desimal di Zod): masing-masing dibuktikan lewat konstanta/schema oleh skrip logika; DB hanya membuktikan constraint/pembulatan penyimpanan.
- **Butuh putusan tech lead (catatan P1):** "terima-atau-tulis-utang" untuk kelebihan/penyesuaian pembayaran belum diputuskan; skrip tidak mengambil keputusan tersebut.

## Automated Verification Results

Perintah yang tercatat pada branch `pendapatan` (tanpa output tertangkap di dokumen ini):

- `pnpm.cmd check:migrations`
- `pnpm.cmd arch:check`
- `pnpm.cmd lint`
- `pnpm.cmd typecheck`
- `pnpm.cmd test`
- `node scripts/verify-pd-006.mjs` — pemeriksaan logika/sumber di atas.

Bukti database:

- `node scripts/verify-pd-006-db.mjs` — **PROVED by `node scripts/...` run 2026-11-29, exit 0**; 18 PASS. Lihat ringkasan hasil eksekusi di atas.
