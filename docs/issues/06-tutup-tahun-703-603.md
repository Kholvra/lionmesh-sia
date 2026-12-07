# 06: Tutup tahun menutup 703 dan 603

**Pemilik:** core ledger + `C-010` · **Prasyarat:** nomor migrasi dari tech lead
**Gejala:** daftar akun nominal yang ditutup ditulis tetap, sehingga kerugian produksi abnormal (703, D-71) dan selisih pembulatan (603, D-77) tidak pernah ditutup ke laba ditahan.

**Apa yang dibangun:** Laba ditahan berisi penutupan seluruh akun nominal, termasuk dua akun yang lahir dari keputusan terbaru.

**Blocked by:** 04 (tutup buku harus bisa berjalan dulu)

**Status:** ready-for-agent

- [ ] Daftar akun nominal yang ditutup dibaca dari konfigurasi peran, bukan daftar hardcode di fungsi.
- [ ] Akun 603 tersedia dari migrasi, sehingga lingkungan tanpa seed demo dapat menjurnal selisih pembulatan.
- [ ] Jurnal penutup memuat laba/rugi dari 703 dan 603, dan laba ditahan sama dengan penjumlahan manual seluruh akun nominal.
- [ ] Setelah tutup tahun, saldo 703 dan 603 nol dan tidak ada akun nominal bersaldo tersisa.
- [ ] Bukti di PR: satu tahun buku uji dengan transaksi di 601, 602, 603, 701, dan 703.
