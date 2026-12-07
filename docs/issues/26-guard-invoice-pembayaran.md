# 26: Guard database untuk invoice dan pembayaran

**Pemilik:** Pengeluaran + Pendapatan
**Apa yang dibangun:** Menegakkan satu invoice per penerimaan dan batas pembayaran di database, bukan hanya di service.
**Blocked by:** Tidak ada.
**Status:** ready-for-agent

- [ ] UNIQUE invoice per penerimaan, dengan pengecualian untuk dokumen batal.
- [ ] Total alokasi tidak boleh melebihi nilai invoice atau piutang; pelanggaran ditolak database.
- [ ] Pembayaran tidak boleh melebihi sisa.
- [ ] Status `GAGAL_TRANSFER` punya transisi keluar yang jelas.
- [ ] Bukti: insert alokasi berlebih ditolak, bukan disamarkan menjadi nol.
