# 21: Tarif lembur, BPJS, dan PPh 21 disimpan sebagai data berversi

**Pemilik:** Penggajian (`GJ-002`, `GJ-004`) · **Prasyarat:** nomor migrasi dari tech lead; nilai awal wajib dikutip dari regulasi
**Gejala:** tarif lembur, BPJS, dan TER hanya konstanta di kode, padahal D-19 mengunci semuanya sebagai tabel berversi. Perubahan regulasi berarti mengubah kode dan men-deploy ulang.

**Apa yang dibangun:** Semua parameter payroll adalah data berversi dengan tanggal berlaku dan sumber. Perhitungan membaca data itu, dan periode lama tidak berubah saat tarif baru ditambahkan.

**Blocked by:** — (bisa mulai sekarang)

**Status:** done

- [x] Tarif lembur, BPJS, dan TER tersimpan dengan tanggal berlaku, versi, dan sumber regulasi.
- [x] Perhitungan payroll membaca tabel, bukan konstanta di kode.
- [x] Menambah versi tarif baru tidak mengubah hasil periode yang sudah dihitung.
- [x] Tidak ada angka tarif yang ditulis dari ingatan; nilai awal mencantumkan sumbernya.
- [x] Bukti di PR: dua versi tarif dipakai dua periode berbeda.

## Bukti

Tanggal: 2026-12-08 · Branch: `issue-21-tarif-payroll-berversi` · Migrasi: `0058_gj002_tarif_payroll_berversi.sql`

| AC | Hasil | Bukti |
|---|---|---|
| Tarif lembur, BPJS, dan TER tersimpan dengan tanggal berlaku, versi, sumber | Lulus | Tabel `tarif_payroll` berisi 5 versi: TER-2024-01, BPJS-2025-03, BPJS-2026-03, LEMBUR-HK-2021, PERUSAHAAN-CONTOH-2026. |
| Perhitungan membaca tabel, bukan konstanta | Lulus | `getTabelTarif` memuat `tarif_payroll`; `hitungPayroll` menerima tabel itu; layar tarif membaca tabel yang sama. |
| Versi baru tidak mengubah periode lama | Lulus | Februari 2026 memakai BPJS-2025-03; Maret 2026 memakai BPJS-2026-03; draft menyimpan `versi_tarif`. |
| Tidak ada angka tarif dari ingatan | Lulus | Setiap baris menyimpan `sumber`; nilai awal berasal dari konstanta yang sudah mencantumkan regulasi. |
| Bukti dua versi untuk dua periode | Lulus | BPJS JP Februari 105.474, Maret 110.000 karena batas upah berbeda. |

```text
node scripts/verify-issue-21.mjs -> 3 PASS
pnpm check:migrations           -> ok, 58 berkas
pnpm verify                     -> VERIFY_OK
```
