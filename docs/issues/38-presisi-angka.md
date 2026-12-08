# 38: Presisi angka sesuai D-56

**Pemilik:** core + Produksi
**Apa yang dibangun:** Menyamakan presisi qty, harga, dan tarif dengan keputusan D-56.
**Blocked by:** Tidak ada.
**Status:** ready-for-agent

- [ ] `alokasi_stok.qty` memakai numeric(18,4).
- [ ] `tarif_overhead` bisa menyimpan rate pecahan.
- [ ] Pemeriksaan tipe kolom dijalankan di CI.
- [ ] Bukti: nilai 0,0001 tersimpan tanpa dibulatkan.
