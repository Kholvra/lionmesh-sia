# 09: Satu sumber transaksi hanya boleh punya satu jurnal

**Pemilik:** core ledger (`FND-006`)
**Gejala:** tidak ada kunci unik pada pasangan jenis sumber dan id sumber jurnal, sehingga percobaan ulang aksi dapat memposting jurnal kedua untuk transaksi yang sama.

**Apa yang dibangun:** Database menolak jurnal ganda untuk satu sumber, sementara jurnal pembalik tetap bisa ada.

**Blocked by:** — (bisa mulai sekarang)

**Status:** ready-for-agent

- [ ] Database menolak jurnal kedua untuk jenis sumber dan id sumber yang sama.
- [ ] Percobaan ulang aksi yang sudah menjurnal tidak menghasilkan jurnal ganda, dan pesan yang muncul menjelaskan bahwa jurnal sudah ada.
- [ ] Jurnal pembalik tetap boleh merujuk sumber yang sama, dengan jenis sumber pembalik.
- [ ] Posting tetap berhasil untuk sumber yang berbeda.
- [ ] Bukti di PR: dua panggilan posting berturut-turut untuk sumber yang sama, plus satu pembalik.
