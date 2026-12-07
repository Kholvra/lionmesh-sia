# 29: Bentuk payroll: transfer 1:N, riwayat hitung, status tidak pasti

**Pemilik:** Penggajian
**Apa yang dibangun:** Membuat payroll bisa menampung cicilan, koreksi, dan transfer yang hasilnya belum pasti, tanpa menghapus riwayat.
**Blocked by:** Tidak ada.
**Status:** ready-for-agent

- [ ] Satu karyawan bisa punya lebih dari satu pembayaran per periode.
- [ ] Hitung ulang menyimpan versi komponen sebelumnya.
- [ ] Transfer dengan hasil tidak pasti punya status `perlu_pemeriksaan` dan tidak dikirim ulang otomatis.
- [ ] Total periode disimpan dan cocok dengan slip.
- [ ] Buka kembali periode mengikuti D-60(c); jenis dokumen payroll tersedia dari migrasi.
