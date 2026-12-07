# 21: Tarif lembur, BPJS, dan PPh 21 disimpan sebagai data berversi

**Pemilik:** Penggajian (`GJ-002`, `GJ-004`) · **Prasyarat:** nomor migrasi dari tech lead; nilai awal wajib dikutip dari regulasi
**Gejala:** tarif lembur, BPJS, dan TER hanya konstanta di kode, padahal D-19 mengunci semuanya sebagai tabel berversi. Perubahan regulasi berarti mengubah kode dan men-deploy ulang.

**Apa yang dibangun:** Semua parameter payroll adalah data berversi dengan tanggal berlaku dan sumber. Perhitungan membaca data itu, dan periode lama tidak berubah saat tarif baru ditambahkan.

**Blocked by:** — (bisa mulai sekarang)

**Status:** ready-for-agent

- [ ] Tarif lembur, BPJS, dan TER tersimpan dengan tanggal berlaku, versi, dan sumber regulasi.
- [ ] Perhitungan payroll membaca tabel, bukan konstanta di kode.
- [ ] Menambah versi tarif baru tidak mengubah hasil periode yang sudah dihitung.
- [ ] Tidak ada angka tarif yang ditulis dari ingatan; nilai awal mencantumkan sumbernya.
- [ ] Bukti di PR: dua versi tarif dipakai dua periode berbeda.
