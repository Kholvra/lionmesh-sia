# 13: Lampiran dokumen punya satu tempat penyimpanan

**Pemilik:** core (`FND-002`, `D-31`) + Pengeluaran (`PG-009`) · **Prasyarat:** nomor migrasi dari tech lead
**Gejala:** tabel lampiran tidak pernah dibangun; bukti transfer disimpan sebagai satu kolom path khusus. Konsumen berikutnya akan menambah kolom path kedua.

**Apa yang dibangun:** Bukti transfer, surat jalan, dan dokumen pendukung disimpan lewat satu entitas lampiran yang terhubung ke dokumen asal, dengan hak akses mengikuti dokumen induknya.

**Blocked by:** 12 (izin simpanan dan akses sudah terkunci di database)

**Status:** ready-for-agent

- [ ] Lampiran terhubung ke dokumen asal dan punya jenis, nama berkas, penyimpanan, serta aktor pengunggah.
- [ ] Kolom path satu-off digantikan; data lama ikut termigrasi atau ditandai jelas.
- [ ] Hak baca lampiran mengikuti hak baca dokumen induknya, bukan hak terpisah.
- [ ] Berkas tidak bisa dihapus permanen; pembatalan tercatat.
- [ ] Bukti di PR: unggah, lihat, dan batalkan satu lampiran pada satu pembayaran pemasok.
