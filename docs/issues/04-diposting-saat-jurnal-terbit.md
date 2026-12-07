# 04: Tandai dokumen diposting saat jurnalnya terbit

**Pemilik:** core dokumen (`FND-004`) + semua penulis jurnal · **Prasyarat:** nomor migrasi dari tech lead
**Gejala:** tidak ada pemanggil yang pernah menandai dokumen terposting, sehingga setiap dokumen yang menjurnal terbaca "setengah posting" dan tutup buku menolak bulannya sendiri.

**Apa yang dibangun:** Setiap dokumen yang menerbitkan jurnal mencatat bahwa ia sudah diposting, dan tutup buku bisa menutup bulan yang berisi penerimaan QC, invoice pemasok, dan pembayaran.

**Blocked by:** 03 (agar hanya ada satu mekanisme, bukan dua)

**Status:** ready-for-agent

- [ ] Setiap dokumen yang menerbitkan jurnal menyimpan penanda sudah diposting beserta waktunya, dalam transaksi yang sama dengan jurnalnya.
- [ ] Daftar dokumen setengah posting kosong untuk bulan yang seluruh dokumennya sudah terjurnal.
- [ ] Tutup periode berhasil pada bulan berisi penerimaan QC, invoice pemasok, dan pembayaran pelanggan.
- [ ] Uji negatif: dokumen yang jurnalnya dihapus paksa tetap terdeteksi sebagai setengah posting.
- [ ] Dokumen yang sudah diposting tidak bisa kembali ke belum diposting tanpa jurnal pembalik.
- [ ] Bukti di PR: tutup periode satu bulan nyata, plus uji negatifnya.
