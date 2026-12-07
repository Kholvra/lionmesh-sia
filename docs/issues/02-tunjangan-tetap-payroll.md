# 02: Tunjangan tetap payroll memakai kunci yang benar

**Pemilik:** Penggajian (`GJ-004`)
**Gejala:** tunjangan tetap selalu nol, sehingga dasar lembur, BPJS, PPh 21, dan gaji bersih semuanya kurang saji.

**Apa yang dibangun:** Karyawan dengan jabatan yang punya komponen tunjangan tetap menerima nilai yang benar, dan angka itu mengalir konsisten ke dasar lembur, BPJS, PPh 21, draft, dan slip.

**Blocked by:** — (bisa mulai sekarang)

**Status:** ready-for-agent

- [ ] Karyawan dengan jabatan yang punya komponen tunjangan menerima nilai lebih besar dari nol pada draft payroll.
- [ ] Karyawan dengan jabatan tanpa komponen menerima nol, dan alasan nolnya terlihat — bukan kegagalan pencarian yang senyap.
- [ ] Dasar lembur, BPJS, dan PPh 21 memakai gaji pokok + tunjangan tetap yang benar.
- [ ] Slip menampilkan angka yang sama dengan draft untuk komponen yang sama.
- [ ] Bukti di PR: satu periode contoh dengan minimal dua jabatan berbeda.
