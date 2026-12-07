# 32: Satu mekanisme otorisasi dan policy RLS lengkap

**Pemilik:** core auth + semua modul
**Apa yang dibangun:** Menghapus dua mekanisme otorisasi yang berbeda antar siklus dan melengkapi policy tabel yang masih kosong.
**Blocked by:** Tidak ada.
**Status:** ready-for-agent

- [ ] Tidak ada tabel RLS tanpa policy.
- [ ] Tabel inti Pendapatan punya policy baca/tulis sesuai matriks izin.
- [ ] `service_role` tidak punya izin tulis pada tabel yang seharusnya hanya lewat fungsi.
- [ ] Tidak ada grant SELECT ke `anon` pada tabel transaksi.
- [ ] Bukti: query policy dan uji per peran.
