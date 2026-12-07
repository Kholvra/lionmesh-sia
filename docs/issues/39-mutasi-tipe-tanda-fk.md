# 39: `mutasi_stok` tipe/tanda dan FK sumber jurnal

**Pemilik:** core inventory + ledger
**Apa yang dibangun:** Mencegah mutasi masuk dengan qty negatif dan sumber jurnal yang menunjuk baris tidak ada.
**Blocked by:** Tidak ada.
**Status:** ready-for-agent

- [ ] Tipe mutasi dan tanda qty tidak bisa bertentangan.
- [ ] `jurnal.sumber_id` tervalidasi sesuai tipe sumber.
- [ ] Bukti: mutasi MASUK qty negatif ditolak.
