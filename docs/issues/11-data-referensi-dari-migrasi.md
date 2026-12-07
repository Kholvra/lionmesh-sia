# 11: Data referensi wajib tersedia dari migrasi, bukan hanya seed demo

**Pemilik:** core (`FND-002`, `FND-006`) · **Prasyarat:** nomor migrasi dari tech lead
**Gejala:** sebagian akun, jenis dokumen, dan aturan approval hanya ada di seed demo. Lingkungan yang hanya menjalankan migrasi tidak bisa menerbitkan dokumen atau menjurnal.

**Apa yang dibangun:** Lingkungan baru hasil migrasi saja sudah cukup untuk membuat satu dokumen, menerbitkan satu jurnal, dan menutup satu periode. Seed demo tetap berfungsi dan tidak menduplikasi.

**Blocked by:** 06 (603 dan daftar akun nominal diselesaikan di sana)

**Status:** ready-for-agent

- [ ] Akun wajib, jenis dokumen, katalog status, transisi, dan aturan approval minimum tersedia dari migrasi.
- [ ] Database baru hasil reset tanpa seed dapat menerbitkan satu dokumen dan satu jurnal yang balance.
- [ ] Seed demo tetap idempoten dan tidak membuat baris referensi ganda.
- [ ] Tidak ada angka tarif atau nomor akun baru yang ditulis tanpa sumber keputusan.
- [ ] Bukti di PR: reset tanpa seed, lalu satu alur dokumen + jurnal.
