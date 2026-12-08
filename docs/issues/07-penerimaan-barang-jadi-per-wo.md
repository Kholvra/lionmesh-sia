# 07: Penerimaan barang jadi dihitung per-WO, bukan per-attempt

**Pemilik:** Produksi (`PR-005`) · **Prasyarat:** nomor migrasi dari tech lead
**Gejala:** batas penerimaan memakai unit lulus satu attempt, sementara penerimaan dijumlah per WO. Pada SPK multi-attempt, unit baik dari attempt berikutnya tidak pernah masuk stok dan sisa WIP dibuang ke HPP.

**Apa yang dibangun:** Seluruh unit baik dari semua attempt masuk ke stok, dan tidak ada unit baik yang tertinggal di WIP.

**Blocked by:** — (bisa mulai sekarang)

**Status:** done

- [x] Batas penerimaan memakai total unit lulus dari seluruh attempt pada WO itu.
- [x] SPK dengan dua attempt yang keduanya lulus menambah stok sejumlah total unit lulus.
- [x] Sisa WIP nol setelah seluruh penerimaan, bila tidak ada reject di atas toleransi.
- [x] HPP tidak menyerap unit yang seharusnya menjadi persediaan barang jadi.
- [x] Bukti di PR: satu SPK dua attempt dengan qty yang bisa dihitung manual, plus mutasi stok dan saldonya.

## Bukti

Tanggal: 2026-12-08 · Branch: `issue-07-penerimaan-barang-jadi-per-wo` · Migrasi: `0056_pr007_terima_barang_jadi_per_wo.sql`

| AC | Hasil | Bukti |
|---|---|---|
| Batas penerimaan memakai total unit lulus seluruh attempt | Lulus | Fungsi menjumlahkan `qty_lulus` semua `CATAT_QC` untuk WO, bukan hanya attempt yang kuncinya dipakai. |
| SPK dua attempt yang keduanya lulus menambah stok sejumlah total lulus | Lulus | Skenario AC-11 `verify-pr-005.mjs`: attempt 1 lulus 60, attempt 2 lulus 40; penerimaan 100 menambah stok 100. |
| Sisa WIP nol setelah seluruh penerimaan | Lulus | Nilai per unit dihitung per WO (sisa biaya setelah kerugian ÷ total lulus); sisa WIP 0,00. |
| HPP tidak menyerap unit yang seharusnya menjadi persediaan | Lulus | Seluruh 100 unit masuk persediaan barang jadi; WO berstatus SELESAI. |
| Bukti satu SPK dua attempt | Lulus | `node scripts/verify-pr-005.mjs` -> AC-11 lulus (seluruh rangkaian PR-005 juga lulus). |

```text
pnpm check:migrations          -> ok, 56 berkas
pnpm db:reset && pnpm db:seed -> selesai
node scripts/verify-pr-005.mjs -> lulus
pnpm verify                   -> VERIFY_OK
```
