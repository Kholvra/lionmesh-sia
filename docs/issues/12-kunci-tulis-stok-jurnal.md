# 12: Tulis stok dan jurnal dikunci di database

**Pemilik:** core (`FND-005`, `FND-006`) + tech lead
**Gejala:** peran backend masih punya izin tulis penuh pada saldo stok, mutasi stok, dan dokumen, sehingga invariant stok dan jurnal hanya dijaga konvensi kode, bukan database.

**Apa yang dibangun:** Satu-satunya jalur tulis stok dan jurnal adalah fungsi resmi. Percobaan tulis langsung ditolak database.

**Blocked by:** 03 (alur Pendapatan harus lewat fungsi resmi lebih dulu)

**Status:** ready-for-agent

- [ ] Peran backend tidak bisa menulis saldo/mutasi stok dan jurnal di luar fungsi resmi.
- [ ] Seluruh alur normal yang ada tetap berjalan setelah izin dikunci.
- [ ] Percobaan tulis langsung ditolak dengan error yang jelas, bukan diam-diam berhasil.
- [ ] Tidak ada modul yang kehilangan kemampuan karena pemindahan jalur ini.
- [ ] Bukti di PR: uji tulis langsung gagal, alur resmi lulus, untuk stok dan jurnal.
