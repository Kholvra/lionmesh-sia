# 08: Toleransi reject dan biaya per unit dihitung per-WO

**Pemilik:** Produksi (`PR-006`) · **Prasyarat:** nomor migrasi dari tech lead (koordinasi dengan 07)
**Gejala:** toleransi reject dan biaya per unit memakai satu attempt, padahal D-51(e) menetapkan persen dari jumlah diproses per perintah produksi. Jurnal kerugian abnormal pada SPK multi-attempt salah nilai.

**Apa yang dibangun:** Kerugian produksi abnormal pada SPK berapa pun attempt-nya sama dengan perhitungan manual per perintah produksi.

**Blocked by:** — (bisa mulai sekarang)

**Status:** done

- [x] Toleransi reject dihitung dari total unit diproses per WO.
- [x] Biaya per unit memakai biaya WO dibagi unit diproses WO.
- [x] Reject sampai dengan toleransi diserap ke unit baik; di atas toleransi dijurnal Dr 703 / Cr WIP.
- [x] Jurnal kerugian abnormal pada SPK dua attempt sama dengan hitungan manual per-WO.
- [x] Bukti di PR: SPK dua attempt, hasil jurnal dibandingkan dengan perhitungan manual.

## Bukti

Tanggal: 2026-12-08 · Branch: `issue-08-toleransi-reject-per-wo` · Migrasi: `0057_pr008_toleransi_reject_per_wo.sql`

| AC | Hasil | Bukti |
|---|---|---|
| Toleransi reject dihitung dari total unit diproses per WO | Lulus | Skenario dua attempt: 100 + 10 diproses, reject 10 + 10; toleransi 10% × 110 = 11. |
| Biaya per unit memakai biaya WO dibagi unit diproses WO | Lulus | Biaya 11.000 / 110 = 100 per unit. |
| Reject sampai toleransi diserap; di atas toleransi dijurnal Dr 703 / Cr WIP | Lulus | Excess 20 − 11 = 9 unit × 100 = 900; jurnal kerugian dua attempt berjumlah 900. |
| Jurnal kerugian abnormal dua attempt = hitungan manual per-WO | Lulus | `verify-pr-005.mjs` AC-08b: 900, bukan nilai per-attempt. |
| Bukti satu SPK dua attempt | Lulus | Seluruh rangkaian `verify-pr-005.mjs` lulus, termasuk AC-06 single-attempt 2.000 dan AC-12 nol lulus. |

```text
pnpm check:migrations          -> ok, 57 berkas
pnpm db:reset && pnpm db:seed -> selesai
node scripts/verify-pr-005.mjs -> lulus
pnpm verify                   -> VERIFY_OK
```
