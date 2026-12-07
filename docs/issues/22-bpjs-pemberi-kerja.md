# 22: BPJS pemberi kerja ikut dihitung dan dijurnal

**Pemilik:** Penggajian (`GJ-004`, `GJ-007`) · **Prasyarat:** nomor akun beban pemberi kerja dari tech lead
**Gejala:** tarif BPJS yang tersimpan hanya bagian karyawan, sehingga biaya tenaga kerja pemberi kerja (JKK, JKM, JHT, JP, Kesehatan) tidak pernah muncul.

**Apa yang dibangun:** Bagian pemberi kerja dihitung terpisah dari potongan karyawan, masuk ke beban perusahaan, dan terlihat di laporan biaya tenaga kerja.

**Blocked by:** 05 (liabilitas potongan sudah benar), 21 (tarif sudah berupa data berversi)

**Status:** ready-for-agent

- [ ] Setiap program BPJS menyimpan bagian karyawan dan bagian pemberi kerja, beserta batas upah.
- [ ] Beban pemberi kerja masuk ke jurnal dan laporan biaya tenaga kerja.
- [ ] Bagian karyawan tetap menjadi liabilitas seperti tiket 05.
- [ ] Perubahan tarif berlaku menurut tanggal, bukan menimpa periode lama.
- [ ] Bukti di PR: satu slip dengan komponen karyawan dan pemberi kerja terpisah, plus jurnalnya.
