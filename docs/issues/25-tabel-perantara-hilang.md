# 25: Tabel perantara yang hilang: utang, rekonsiliasi, QC, pajak, diskon

**Pemilik:** core + lintas siklus
**Apa yang dibangun:** Mengembalikan entitas yang selama ini dilipat ke dokumen sumber, supaya kewajiban, piutang, rekonsiliasi, dan catatan QC punya tempat sendiri.
**Blocked by:** Perlu keputusan bentuk `utang`/`piutang`: tabel tersendiri atau tetap turunan dengan aturan yang ditulis.
**Status:** blocked

- [ ] `utang` punya baris per invoice: nilai, terbayar, jatuh tempo, status.
- [ ] Header rekonsiliasi menyimpan periode, saldo awal/akhir, total debit/kredit, dan status selesai.
- [ ] Catatan dan alasan QC tersimpan per baris penerimaan.
- [ ] `faktur_pajak` dan `aturan_diskon` punya tempat; nomor faktur pajak tidak lagi satu kolom teks.
- [ ] Laporan umur utang/piutang membaca tabel, bukan hanya turunan dokumen.
