# PG-012 — Requirement

## Tampilan

- Route daftar: `/pengeluaran/jurnal`
- Route detail: `/pengeluaran/jurnal/[id]`
- Menu: **Pengeluaran → Jurnal pengeluaran**

## Daftar jurnal

- Hanya menampilkan `sumber_tipe`:
  - `PENERIMAAN_BARANG`
  - `INVOICE_PEMASOK`
  - `PEMBAYARAN_PEMASOK`
  - `PEMBALIKAN` yang jurnal asalnya berasal dari tiga sumber di atas
- Filter: sumber (semua/salah satu) dan pencarian nomor sumber/pemicu.
- Kolom: Tanggal, Sumber, Nomor transaksi asal, Pemicu, Total Debit, Total Kredit.
- Nomor transaksi asal menuju detail jurnal.

## Detail jurnal

- Ringkasan: jenis transaksi, nomor asal, total debit, total kredit.
- Tabel baris: akun (nomor + nama), peran akun, debit, kredit.
- Tautan ke dokumen sumber:
  - penerimaan: `/pengeluaran/penerimaan?penerimaan=<id>`
  - invoice: `/pengeluaran/invoice-pemasok?invoice=<id>`
  - pembayaran: `/pengeluaran/pembayaran?bayar=<id>`
  - pembalik: jurnal asal di `/pengeluaran/jurnal/<id>`
- Total debit harus sama dengan total kredit karena berasal dari `postJournal()`.

## Izin

Boleh membaca jika memiliki salah satu:

- `lihat_laporan_pembelian`
- `lihat_laporan_kas`
- `lihat_invoice_pemasok`
- `lihat_laporan_keuangan`

Izin dicek di server sebelum query. Tidak ada aksi tulis.
