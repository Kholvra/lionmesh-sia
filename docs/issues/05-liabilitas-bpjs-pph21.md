# 05: Akrual payroll mengakui utang BPJS dan PPh 21

**Pemilik:** Penggajian (`GJ-007`) + core ledger · **Prasyarat:** nomor akun peran `utang_bpjs` dan `utang_pph21` ditetapkan tech lead (D-41)
**Gejala:** beban gaji dibukukan sebesar nilai bersih, sehingga potongan karyawan tidak pernah menjadi liabilitas dan beban gaji kurang saji.

**Apa yang dibangun:** Akrual payroll mendebit beban bruto dan mengkredit gaji bersih serta dua liabilitas potongan. Saldo utang BPJS dan PPh 21 bisa dilihat di laporan. Setoran ke negara tetap di luar cakupan (D-60b).

**Blocked by:** 02 (dasar tunjangan harus benar sebelum angkanya bermakna)

**Status:** ready-for-agent

- [ ] Akrual: debit beban bruto = kredit utang gaji neto + utang BPJS + utang PPh 21.
- [ ] Peran akun utang BPJS dan utang PPh 21 tersedia di konfigurasi COA; modul memanggil peran, bukan nomor akun.
- [ ] Saldo utang BPJS dan PPh 21 tampil di laporan dan sama dengan total potongan slip periode itu.
- [ ] Tidak ada jurnal setoran ke negara; cakupan D-60b tetap dihormati.
- [ ] Bukti di PR: satu periode dengan BPJS dan PPh 21, jurnal tiga baris kredit.
