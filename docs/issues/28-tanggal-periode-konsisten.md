# 28: Tanggal dan periode konsisten di semua jurnal

**Pemilik:** core ledger + modul
**Apa yang dibangun:** Menutup celah tanggal: jurnal memakai tanggal dokumen, dan periode terkunci menolak semua jalur.
**Blocked by:** Tidak ada.
**Status:** ready-for-agent

- [ ] Jurnal invoice bertanggal tanggal invoice, bukan waktu proses.
- [ ] Invoice bertanggal periode terkunci ditolak dengan pesan periode.
- [ ] Impor dan rekonsiliasi bank menghormati periode terkunci.
- [ ] Tanggal realisasi di masa depan ditolak.
- [ ] Bukti: invoice dan mutasi bank di bulan terkunci sama-sama ditolak.
