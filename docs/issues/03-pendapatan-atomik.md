# 03: Alur Pendapatan atomik per aksi

**Pemilik:** Pendapatan (`PD-004`, `PD-005`, `PD-006`)
**Gejala:** stok bisa keluar tanpa jurnal HPP; kas bisa turun tanpa sisa piutang turun, karena stok, jurnal, dan status ditulis di beberapa round-trip terpisah.

**Apa yang dibangun:** Kirim barang, terbitkan faktur, dan terima pembayaran masing-masing menjadi satu transaksi database. Gagal di tengah berarti tidak ada efek separuh.

**Blocked by:** 01 (faktur harus bisa terbit untuk membuktikan alurnya)

**Status:** ready-for-agent

- [ ] Pengiriman: mutasi stok, saldo stok, jurnal HPP, dan status dokumen berhasil atau gagal bersama.
- [ ] Faktur: jurnal piutang/penjualan/PPN, sisa piutang, dan status dokumen berhasil atau gagal bersama.
- [ ] Pembayaran: jurnal kas, alokasi ke faktur, dan sisa piutang berhasil atau gagal bersama.
- [ ] Kegagalan yang dipaksa setelah mutasi stok tidak meninggalkan mutasi, jurnal, atau status apa pun.
- [ ] Tidak ada lagi aksi yang menulis stok/jurnal/status lewat beberapa panggilan terpisah dari aplikasi.
- [ ] Bukti di PR: uji jalur gagal untuk ketiga aksi, bukan hanya jalur sukses.
