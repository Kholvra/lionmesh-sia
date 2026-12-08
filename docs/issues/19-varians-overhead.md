# 19: Varians overhead dihitung dan dijurnal akhir periode

**Pemilik:** Produksi (`PR-006`) + core ledger · **Prasyarat:** keputusan tech lead tentang akun dan perlakuan selisih (D-12 hanya menetapkan "disesuaikan akhir periode")
**Gejala:** kapasitas normal disimpan tetapi tidak pernah dipakai, dan overhead aktual punya penulis tanpa pembaca. Tidak ada perhitungan maupun jurnal varians.

**Apa yang dibangun:** Overhead dibebankan memakai tarif predetermined dan kapasitas normal, lalu selisih terhadap aktual diakui di akhir periode.

**Blocked by:** — (mulai setelah akun dan perlakuan selisih diputuskan)

**Status:** blocked — perlu keputusan akun/perlakuan varians sebelum coding

- [ ] Kapasitas normal dipakai dalam perhitungan tarif yang dibebankan ke SPK.
- [ ] Overhead aktual per periode per akun dibandingkan dengan overhead yang dibebankan.
- [ ] Selisih akhir periode dijurnal ke akun yang diputuskan, tanpa mengubah HPP per SPK secara retroaktif.
- [ ] Bila aktual belum lengkap, periode ditandai belum bisa ditutup, bukan memakai nol diam-diam.
- [ ] Bukti di PR: satu periode dengan beban aktual berbeda dari tarif, plus jurnal selisihnya.
