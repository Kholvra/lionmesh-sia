# 15: Retur penjualan tidak bisa menghitung satu item dua kali

**Pemilik:** Pendapatan (`PD-007`)
**Gejala:** item faktur yang sama boleh muncul lebih dari sekali dalam satu payload retur, sehingga batas qty per baris lolos dan mutasi stok serta pembalik HPP terjadi dua kali.

**Apa yang dibangun:** Satu item faktur hanya bisa diretur sekali per dokumen retur, dan total qty retur tidak pernah melebihi yang dikirim. Perubahan status faktur akibat retur juga punya riwayat.

**Blocked by:** 03 (pola transaksi dan status sudah seragam)

**Status:** ready-for-agent

- [ ] Satu item faktur hanya boleh muncul sekali dalam satu retur, dijaga database dan divalidasi di server.
- [ ] Total qty retur per item tidak melebihi qty yang dikirim atau ditagih, termasuk bila payload diulang.
- [ ] Retur yang melebihi batas ditolak sebelum mutasi stok atau jurnal dibuat.
- [ ] Perubahan status faktur akibat retur tercatat di riwayat dokumen.
- [ ] Bukti di PR: payload dengan item ganda ditolak, dan tidak ada mutasi ganda.
