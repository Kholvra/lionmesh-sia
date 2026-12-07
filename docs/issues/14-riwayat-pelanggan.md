# 14: Perubahan status dan batas kredit pelanggan meninggalkan jejak

**Pemilik:** core pelanggan (`PD-001`, `D-63`)
**Gejala:** status aktif dan batas kredit pelanggan bisa diubah tanpa riwayat, padahal master lain sudah punya tabel riwayat append-only.

**Apa yang dibangun:** Setiap perubahan status dan batas kredit pelanggan tercatat append-only, sehingga pertanyaan "siapa mengubah ini dan kapan" bisa dijawab.

**Blocked by:** — (bisa mulai sekarang)

**Status:** ready-for-agent

- [ ] Perubahan status aktif dan batas kredit pelanggan tercatat dengan nilai lama, nilai baru, aktor, waktu, dan alasan.
- [ ] Riwayat tidak bisa diubah atau dihapus.
- [ ] Pelanggan nonaktif tidak bisa dipilih untuk dokumen baru, tetapi dokumen lama tetap berjalan.
- [ ] Perubahan lewat jalur aplikasi maupun langsung ke database sama-sama meninggalkan jejak.
- [ ] Bukti di PR: ubah batas kredit dua kali, riwayat menunjukkan dua baris berurutan.
