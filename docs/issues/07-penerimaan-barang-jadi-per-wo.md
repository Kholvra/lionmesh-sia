# 07: Penerimaan barang jadi dihitung per-WO, bukan per-attempt

**Pemilik:** Produksi (`PR-005`) · **Prasyarat:** nomor migrasi dari tech lead
**Gejala:** batas penerimaan memakai unit lulus satu attempt, sementara penerimaan dijumlah per WO. Pada SPK multi-attempt, unit baik dari attempt berikutnya tidak pernah masuk stok dan sisa WIP dibuang ke HPP.

**Apa yang dibangun:** Seluruh unit baik dari semua attempt masuk ke stok, dan tidak ada unit baik yang tertinggal di WIP.

**Blocked by:** — (bisa mulai sekarang)

**Status:** ready-for-agent

- [ ] Batas penerimaan memakai total unit lulus dari seluruh attempt pada WO itu.
- [ ] SPK dengan dua attempt yang keduanya lulus menambah stok sejumlah total unit lulus.
- [ ] Sisa WIP nol setelah seluruh penerimaan, bila tidak ada reject di atas toleransi.
- [ ] HPP tidak menyerap unit yang seharusnya menjadi persediaan barang jadi.
- [ ] Bukti di PR: satu SPK dua attempt dengan qty yang bisa dihitung manual, plus mutasi stok dan saldonya.
