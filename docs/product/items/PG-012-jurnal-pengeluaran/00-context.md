# PG-012 — Jurnal pengeluaran

- Cycle: Pengeluaran
- Track: PG-F pelaporan
- Depends on: `PG-008`, `PG-009`, `FND-006`
- Status: `in progress`
- Branch: `pg-012-jurnal-pengeluaran`

## Masalah

Siklus Pengeluaran sudah punya tiga laporan operasional (`PG-011`), tetapi belum punya tampilan jurnal khusus siklus. Satu-satunya jalan adalah halaman global **Daftar jurnal**, yang mencampur empat siklus.

## Tujuan

Satu halaman baca-saja untuk jurnal otomatis siklus Pengeluaran:

- `PENERIMAAN_BARANG` — jurnal QC lulus (Dr 120 / Cr 202)
- `INVOICE_PEMASOK` — pengakuan utang
- `PEMBAYARAN_PEMASOK` — pembayaran kas
- `PEMBALIKAN` — hanya pembalik dari jurnal di atas

Setiap baris dapat ditelusuri ke dokumen sumber dan menampilkan debit/kredit per akun.

## Non-goals

- Tidak membuat jurnal baru dan tidak mengubah saldo.
- Tidak menggantikan halaman global `Daftar jurnal`.
- Tidak menambah tabel atau migrasi.
- Tidak mengubah laporan `PG-011`.
