# 17: Jurnal invoice bertanggal dokumen dan menghormati periode terkunci

**Pemilik:** Pengeluaran (`PG-008`)
**Gejala:** jurnal pengakuan utang diposting memakai waktu proses, bukan tanggal invoice, sehingga invoice bertanggal periode tertutup tetap masuk ke bulan berjalan.

**Apa yang dibangun:** Jurnal utang masuk ke periode sesuai tanggal invoice. Invoice yang tanggalnya berada di periode terkunci ditolak dengan pesan yang jelas.

**Blocked by:** — (bisa mulai sekarang)

**Status:** ready-for-agent

- [ ] Jurnal pengakuan utang bertanggal tanggal invoice, bukan waktu proses.
- [ ] Invoice bertanggal periode tertutup ditolak, dan pesannya menyebut periode yang terkunci.
- [ ] Invoice bertanggal periode terbuka muncul di laporan periode itu, bukan periode berjalan.
- [ ] Pembayaran dan pembalik mengikuti aturan tanggal yang sama.
- [ ] Bukti di PR: dua invoice, satu di bulan terkunci dan satu di bulan terbuka.
