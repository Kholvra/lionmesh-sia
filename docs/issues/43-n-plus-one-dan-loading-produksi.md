# 43: Hilangkan N+1 query dan loading macet di modul Produksi

**Pemilik:** Produksi (`PR-001`–`PR-007`) + core produksi
**Gejala:** Halaman daftar `perintah_produksi` dan laporan Produksi terjebak selamanya pada indikator "Memuat..." di deployment Vercel karena fungsi server timeout (~45 detik pada dataset 6 bulan dengan 106 SPK dan 120 `bom_versi`), sementara pemanggil di klien tidak menangani promise yang ditolak.

**Apa yang dibangun:** Seluruh daftar dan laporan Produksi memuat data dengan query batch berjumlah konstan tanpa loop query per baris, dan setiap pemuatan di sisi klien menampilkan state error dengan opsi coba ulang bila permintaan gagal atau timeout.

**Blocked by:** Tidak ada (bisa mulai sekarang; tidak terhalang oleh tiket `18` yang mengubah keunikan `bom_versi`).

**Status:** ready-for-agent

- [ ] Daftar `bom_versi`, `perintah_produksi`, `hasil_produksi`, `kartu_jam_kerja`, dan laporan efisiensi produksi dimuat menggunakan query batch/setara tanpa query berurutan per baris SPK atau per versi BOM.
- [ ] Pada dataset operasional 6 bulan penuh (100+ SPK dan 120+ `bom_versi`), waktu eksekusi setiap loader Produksi tidak memicu timeout serverless di lingkungan hosted.
- [ ] Setiap pemuatan asinkron pada layar klien di modul Produksi menangani error/rejection dan menampilkan state error alih-alih stuck di spinner loading.
- [ ] Hasil perhitungan efisiensi, saldo WIP, dan pembatasan akses per peran tetap identik dengan perilaku sebelumnya.
- [ ] Bukti di PR: perbandingan jumlah query atau waktu eksekusi pada dataset 6 bulan dan verifikasi state error saat request gagal.
