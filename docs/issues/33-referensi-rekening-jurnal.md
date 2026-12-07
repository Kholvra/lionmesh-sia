# 33: Baris jurnal kas membawa referensi rekening bank

**Pemilik:** core ledger + Pengeluaran
**Apa yang dibangun:** Rekonsiliasi per rekening hanya mungkin bila baris jurnal kas tahu rekening mana yang dipakai.
**Blocked by:** Tidak ada.
**Status:** ready-for-agent

- [ ] Setiap baris kas/bank menyimpan `rekening_bank_id`.
- [ ] Rekonsiliasi mencocokkan per rekening, bukan hanya nominal dan tanggal.
- [ ] Dua rekening dengan nominal dan tanggal sama tidak tertukar.
- [ ] Bukti: dua mutasi identik di dua rekening cocok ke rekening masing-masing.
