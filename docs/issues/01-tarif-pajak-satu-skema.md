# 01: Tarif pajak dokumen berasal dari satu skema

**Pemilik:** Pendapatan (`PD-005`, `PD-002`) · **Prasyarat:** nomor migrasi dari tech lead
**Gejala:** penerbitan faktur selalu ditolak karena tarif tidak terbaca; PPN pesanan diam-diam memakai 11%.

**Apa yang dibangun:** Penerbitan faktur berhasil, dan PPN pada pesanan maupun faktur dibaca dari sumber tarif yang sama, berversi menurut tanggal dokumen. Tidak ada lagi tarif cadangan yang dipakai tanpa terlihat.

**Blocked by:** — (bisa mulai sekarang)

**Status:** ready-for-agent

- [ ] Penerbitan faktur pada database lokal hasil reset + seed berhasil, dan PPN header = DPP × tarif yang berlaku pada tanggal faktur.
- [ ] Pesanan dan faktur membaca tarif lewat satu jalur; tidak ada tarif cadangan yang dipakai diam-diam.
- [ ] Perubahan tarif membuat dokumen bertanggal lama tetap memakai tarif lama, dan dokumen baru memakai tarif baru.
- [ ] Bila tarif untuk tanggal itu tidak ada, aksi ditolak dengan pesan Indonesia yang menyebut tanggal dan jenis pajak.
- [ ] Baris faktur menyimpan DPP, PPN, dan total sehingga header bisa dicocokkan dengan penjumlahan baris.
- [ ] Bukti di PR: langkah yang dijalankan dan keluarannya, pada dua tanggal dengan tarif berbeda.
