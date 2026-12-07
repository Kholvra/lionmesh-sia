# 34: Dokumen: FK wajib, status per tipe, riwayat approval tidak bisa disisipi

**Pemilik:** core dokumen
**Apa yang dibangun:** Menutup tiga celah mesin dokumen: dokumen tanpa FK, status yang tidak dibatasi per tipe, dan riwayat approval yang bisa ditulis backend.
**Blocked by:** Tidak ada.
**Status:** ready-for-agent

- [ ] `dokumen_id` wajib pada lima dokumen yang sekarang nullable.
- [ ] Status pesanan divalidasi per tipe dokumen.
- [ ] Riwayat approval hanya bisa ditulis fungsi resmi.
- [ ] Bukti: insert riwayat SETUJUI palsu ditolak.
