# 05: Akrual payroll mengakui utang BPJS dan PPh 21

**Pemilik:** Penggajian (`GJ-007`) + core ledger · **Prasyarat:** nomor akun peran `utang_bpjs` dan `utang_pph21` ditetapkan tech lead (D-41)
**Gejala:** beban gaji dibukukan sebesar nilai bersih, sehingga potongan karyawan tidak pernah menjadi liabilitas dan beban gaji kurang saji.

**Apa yang dibangun:** Akrual payroll mendebit beban bruto dan mengkredit gaji bersih serta dua liabilitas potongan. Saldo utang BPJS dan PPh 21 bisa dilihat di laporan. Setoran ke negara tetap di luar cakupan (D-60b).

**Blocked by:** 02 (dasar tunjangan harus benar sebelum angkanya bermakna)

**Status:** done

- [x] Akrual: debit beban bruto = kredit utang gaji neto + utang BPJS + utang PPh 21.
- [x] Peran akun utang BPJS dan utang PPh 21 tersedia di konfigurasi COA; modul memanggil peran, bukan nomor akun.
- [x] Saldo utang BPJS dan PPh 21 tampil di laporan dan sama dengan total potongan slip periode itu.
- [x] Tidak ada jurnal setoran ke negara; cakupan D-60b tetap dihormati.
- [x] Bukti di PR: satu periode dengan BPJS dan PPh 21, jurnal tiga baris kredit.

## Bukti

Tanggal: 2026-12-08 · Branch: `issue-05-liabilitas-bpjs-pph21`

| AC | Hasil | Bukti |
|---|---|---|
| Debit beban bruto = kredit gaji neto + utang BPJS + utang PPh 21 | Lulus | Satu baris gaji: bruto 5.500.000, potongan alpha 50.000, BPJS 200.000, PPh 100.000; debit beban 5.450.000 = kredit gaji 5.150.000 + BPJS 200.000 + PPh 100.000. |
| Peran akun utang BPJS dan PPh 21 tersedia di COA | Lulus | Migrasi `0055` dan seed COA `0011` memuat akun 211 `utang_bpjs` dan 212 `utang_pph21`; dataset tidak lagi membuat akun duplikat. |
| Saldo utang tampil di laporan | Lulus (jalur modul) | `PERAN_KEWAJIBAN` memuat kedua peran; label laporan tidak lagi menyebut "tampilan/tidak dijurnal"; laporan membandingkan gaji, BPJS, dan PPh dengan buku besar. Dataset historis memuat BPJS pemberi kerja (tiket 22), sehingga periode seed dapat tampil belum cocok. |
| Tidak ada jurnal setoran ke negara | Lulus | Akrual hanya mengkredit liabilitas; pembayaran gaji tetap Dr utang gaji / Cr kas. |
| Bukti satu periode dengan BPJS dan PPh | Lulus | `node scripts/verify-issue-05.mjs` -> 3 PASS. |

```text
node scripts/verify-issue-05.mjs -> 3 PASS
pnpm check:migrations            -> ok, 55 berkas
pnpm verify                      -> VERIFY_OK
```

Catatan: saat tiket ini selesai, dataset historis masih membukukan BPJS pekerja + pemberi kerja ke `utang_bpjs`, sehingga periode seed tampil belum cocok. Tiket `22` sudah memisahkan komponen dan akun pemberi kerja; dataset seed kini membukukan `utang_bpjs` pekerja dan `utang_bpjs_pemberi_kerja` secara terpisah.
