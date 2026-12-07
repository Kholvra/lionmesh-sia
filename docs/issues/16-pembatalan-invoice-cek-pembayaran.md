# 16: Invoice tidak bisa dibatalkan bila pembayarannya sudah teralokasi

**Pemilik:** Pengeluaran (`PG-008`)
**Gejala:** pembatalan invoice tidak memeriksa pembayaran yang sudah dialokasikan, sehingga invoice bisa batal saat transfer sudah menunjuk ke sana dan transfer berikutnya mentok.

**Apa yang dibangun:** Invoice hanya bisa dibatalkan bila tidak ada pembayaran aktif yang mengalokasikan dana ke sana.

**Blocked by:** — (bisa mulai sekarang)

**Status:** ready-for-agent

- [ ] Pembatalan invoice ditolak bila ada pembayaran berstatus diajukan atau terposting yang dialokasikan ke invoice itu.
- [ ] Pesan penolakan menyebut pembayaran mana yang menghalangi.
- [ ] Setelah pembayaran dibatalkan atau dialokasikan ulang, invoice bisa dibatalkan.
- [ ] Pembatalan tetap menulis riwayat status dan jurnal pembalik bila invoice sudah tercatat.
- [ ] Bukti di PR: alokasikan pembayaran, coba batalkan, lalu batalkan pembayaran dan ulangi.
