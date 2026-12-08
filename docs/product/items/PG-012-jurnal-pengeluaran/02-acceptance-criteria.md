# PG-012 — Acceptance criteria

| ID | Kriteria | Cara bukti |
|---|---|---|
| AC-01 | Daftar hanya memuat sumber `PENERIMAAN_BARANG`, `INVOICE_PEMASOK`, `PEMBAYARAN_PEMASOK`, dan `PEMBALIKAN` dari siklus ini | Query + fixture DB |
| AC-02 | Filter sumber dan pencarian nomor/pemicu mempersempit daftar tanpa error | UI + query |
| AC-03 | Detail menampilkan akun, peran, debit, dan kredit per baris | UI |
| AC-04 | Total debit sama dengan total kredit untuk setiap jurnal | Uji data |
| AC-05 | Nomor transaksi asal menuju dokumen sumber yang benar | UI |
| AC-06 | Pembalik dari siklus lain tidak muncul di daftar/detail Pengeluaran | Fixture lintas siklus |
| AC-07 | Peran tanpa izin mendapat halaman tanpa akses; query tidak dijalankan | Uji peran |
| AC-08 | Halaman tidak membuat, mengubah, atau menghapus jurnal/saldo | Pemeriksaan kode + DB |
| AC-09 | Daftar kosong dan pencarian tanpa hasil menampilkan empty state, bukan halaman kosong | UI |
| AC-10 | ID detail yang tidak valid atau bukan jurnal Pengeluaran menghasilkan not found | URL |

## Catatan

- Tidak ada nomor dokumen baru, jadi core `dokumen` tidak dipanggil.
- Semua angka berasal dari `jurnal`/`detail_jurnal`; halaman tidak menghitung ulang jurnal.
