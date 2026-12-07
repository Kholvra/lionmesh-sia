# 18: Satu versi BOM bisa dipakai banyak perintah produksi

**Pemilik:** Produksi (`PR-002`) · **Prasyarat:** nomor migrasi dari tech lead
**Gejala:** kunci unik pada versi BOM dan produk membuat satu versi hanya boleh dipakai satu SPK selamanya; SPK kedua gagal karena duplikat.

**Apa yang dibangun:** Versi BOM adalah master yang dipakai berulang. Banyak SPK boleh memakai versi yang sama, dan versi itu tetap tidak berubah setelah dipakai.

**Blocked by:** — (bisa mulai sekarang)

**Status:** ready-for-agent

- [ ] Satu versi BOM bisa dipakai lebih dari satu SPK.
- [ ] SPK kedua untuk produk dan versi yang sama berhasil dibuat.
- [ ] Versi BOM tetap tidak bisa diubah setelah dipakai SPK.
- [ ] Perubahan komponen BOM dilakukan lewat versi baru, bukan menyunting versi lama.
- [ ] Bukti di PR: dua SPK berurutan pada versi BOM yang sama.
