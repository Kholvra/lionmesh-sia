# 30: Bentuk biaya produksi: presisi, overhead, SPK batal

**Pemilik:** Produksi
**Apa yang dibangun:** Merapikan biaya produksi supaya tidak bisa dobel, tidak membebani SPK batal, dan menyimpan rate pecahan.
**Blocked by:** Perlu keputusan perlakuan varians overhead (bertabrakan dengan tiket 19).
**Status:** blocked

- [ ] Tarif dan jam tidak dipaksa integer; qty dan rate presisi penuh.
- [ ] Overhead tidak bisa dibebankan dua kali ke SPK yang sama.
- [ ] TKL dan overhead tidak bisa masuk SPK batal.
- [ ] Gate halaman dan RLS konsisten untuk layar hasil produksi.
- [ ] `tarif_overhead` menyimpan periode, dasar alokasi, dan pool anggaran.
- [ ] Penerimaan barang jadi menyimpan link ke attempt/QC yang menghasilkan.
