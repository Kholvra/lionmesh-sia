# 02: Tunjangan tetap payroll memakai kunci yang benar

**Pemilik:** Penggajian (`GJ-004`)
**Gejala:** tunjangan tetap selalu nol, sehingga dasar lembur, BPJS, PPh 21, dan gaji bersih semuanya kurang saji.

**Apa yang dibangun:** Karyawan dengan jabatan yang punya komponen tunjangan tetap menerima nilai yang benar, dan angka itu mengalir konsisten ke dasar lembur, BPJS, PPh 21, draft, dan slip.

**Blocked by:** — (bisa mulai sekarang)

**Status:** done

- [x] Karyawan dengan jabatan yang punya komponen tunjangan menerima nilai lebih besar dari nol pada draft payroll.
- [x] Karyawan dengan jabatan tanpa komponen menerima nol, dan alasan nolnya terlihat — bukan kegagalan pencarian yang senyap.
- [x] Dasar lembur, BPJS, dan PPh 21 memakai gaji pokok + tunjangan tetap yang benar.
- [x] Slip menampilkan angka yang sama dengan draft untuk komponen yang sama.
- [x] Bukti di PR: satu periode contoh dengan minimal dua jabatan berbeda.

## Bukti

Tanggal: 2026-12-08 · Branch: `issue-02-tunjangan-tetap-payroll`

| AC | Hasil | Bukti |
|---|---|---|
| Karyawan dengan jabatan berkomponen menerima nilai > 0 | Lulus | `OPERATOR` menerima tunjangan tetap 500.000 pada kalkulasi payroll. |
| Karyawan tanpa komponen menerima nol dengan alasan terlihat | Lulus | `TANPA_TUNJANGAN` menerima 0 dengan dasar "tidak ada komponen tunjangan untuk jabatan ...". |
| Dasar lembur, BPJS, dan PPh 21 memakai gaji pokok + tunjangan | Lulus | Bruto karyawan OPERATOR lebih tinggi 500.000; dasar dihitung dari gaji + tunjangan. |
| Slip menampilkan angka yang sama dengan draft | Lulus | Komponen `TUNJANGAN_TETAP` memakai nilai yang sama di baris draft dan ringkasan. |
| Bukti dua jabatan berbeda | Lulus | `node scripts/verify-issue-02.mjs` -> 5 PASS, termasuk satu karyawan seed yang terhubung ke jabatan OPERATOR. |
| Jabatan kosong tidak diam menjadi nol | Lulus | Draft ditolak dengan pesan "tidak ditemukan pada master jabatan". |

Catatan: tarif contoh hanya mendefinisikan 5 jabatan; jabatan supervisor/manager yang tidak punya komponen tetap 0 dengan alasan terlihat. Draft seed historis memakai kebijakan 5% dan tidak dihitung ulang.

Perubahan: tarif contoh memakai kode jabatan (`OPERATOR`, `OPERATOR_SENIOR`, `STAF_ADMINISTRASI`, `STAF_PENJUALAN`, `STAF_GUDANG`); `dataHitung` membawa `jabatanKode` dari master `jabatan`; `hitungPayroll` mencari komponen dengan kode itu, bukan slug atau UUID.

```text
node scripts/verify-issue-02.mjs -> 5 PASS
pnpm verify                      -> VERIFY_OK
```
