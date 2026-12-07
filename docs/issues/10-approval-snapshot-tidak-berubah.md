# 10: Approval tidak bisa disetujui di atas isi dokumen yang sudah berubah

**Pemilik:** core dokumen (`FND-004`)
**Gejala:** nominal dan isi dokumen bisa berubah di tengah alur persetujuan, dan persetujuan berikutnya tidak memvalidasi ulang bahwa yang disetujui masih sama.

**Apa yang dibangun:** Persetujuan selalu mengikat isi dokumen yang benar-benar dilihat penyetuju. Revisi mengulang approval dari awal.

**Blocked by:** 04 (mekanisme posting dan status sudah stabil)

**Status:** ready-for-agent

- [ ] Isi dan nominal dokumen yang menunggu approval tidak bisa berubah tanpa membatalkan approval yang sudah ada.
- [ ] Persetujuan memvalidasi snapshot yang disetujui; bila berubah, approval ditolak dengan pesan yang jelas.
- [ ] Riwayat status mencatat pembatalan approval karena revisi, beserta aktor dan alasannya.
- [ ] Dokumen yang direvisi kembali ke awal alur persetujuan, bukan melanjutkan level terakhir.
- [ ] Bukti di PR: ubah nominal setelah level pertama menyetujui, lalu coba setujui level kedua.
