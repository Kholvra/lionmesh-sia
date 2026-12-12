# Siklus Pendapatan

> **Sumber:** [Analisis Siklus Pendapatan Bisnis PT Lionmesh Prima Tbk](https://docs.google.com/document/d/1JHDXlv5WWPBxvxpPeG1xTsKFHeNCJas7VzZF9oA7rXY/edit?usp=sharing)
> (diunduh 2026-12-12). Ringkasan makalah, bukan aturan baru.
>
> **Dokumen ini bukan:** backlog atau spesifikasi. Yang mengikat adalah
> `docs/product/backlog.md`, `docs/product/decisions.md`, dan
> `items/PD-*/02-acceptance-criteria.md`.

## 1. Tujuan siklus

Mengelola penjualan produk (wiremesh, pagar dan aksesori, drawnwire, kolom
praktis) kepada pelanggan B2B — kontraktor, konsultan bangunan, pemilik proyek,
distributor — mulai dari pesanan sampai pembayaran diterima.

Sasaran yang disebut makalah:

1. Mencatat pesanan pelanggan.
2. Memastikan pemenuhan pesanan bersama gudang dan pengiriman.
3. Mencatat transaksi penjualan.
4. Mengelola piutang pelanggan.
5. Mengelola penerimaan pembayaran.
6. Menyediakan informasi penjualan, piutang, dan kas.

## 2. Aktor dan tanggung jawab

| Aktor | Tanggung jawab menurut makalah |
|---|---|
| Pelanggan | Mengajukan pesanan, memberi informasi pesanan, menerima barang, membayar |
| Penjualan | Menerima dan memeriksa pesanan, mencatat transaksi, mengoordinasikan pemenuhan |
| Gudang | Memeriksa ketersediaan, menyiapkan barang, mencatat pengeluaran persediaan |
| Pengiriman | Menyiapkan dan melaksanakan pengiriman, mendokumentasikan surat jalan |
| Accounting | Memantau piutang, mencocokkan pembayaran, mencatat penjualan dan kas, menyusun laporan |
| Manajemen | Memantau kinerja penjualan dan memakai laporan untuk keputusan |

Makalah menegaskan pembagian ini adalah rancangan analisis; kewenangan nyata
mengikuti matriks izin aplikasi.

## 3. Subproses

| No | Subproses | Aktivitas utama | Hasil |
|---|---|---|---|
| 1 | Penerimaan pesanan | Menerima dan memeriksa pesanan | Data pesanan |
| 2 | Verifikasi pesanan | Periksa kelengkapan, ketersediaan, ketentuan transaksi | Pesanan terverifikasi |
| 3 | Pemenuhan pesanan | Koordinasi persediaan atau produksi | Barang siap |
| 4 | Penyiapan dan pengiriman | Siapkan barang, buat dokumen kirim | Barang terkirim |
| 5 | Penagihan | Susun faktur dari transaksi dan barang terkirim | Faktur penjualan |
| 6 | Pengelolaan piutang | Catat tagihan, pantau status bayar | Data piutang |
| 7 | Penerimaan pembayaran | Periksa pembayaran, hubungkan ke tagihan | Bukti terima |
| 8 | Pencatatan dan pelaporan | Catat transaksi, susun laporan | Jurnal dan laporan |

## 4. Alur bisnis

1. Pelanggan mengajukan pesanan, sering dengan Customer PO berisi produk,
   jumlah, dan kebutuhan pengiriman.
2. Penjualan memeriksa kelengkapan: identitas pelanggan, jenis produk, jumlah,
   harga, dan ketentuan pembayaran. Yang kurang dikonfirmasi ulang.
3. Gudang memeriksa ketersediaan. Bila kurang, kebutuhan dikoordinasikan dengan
   produksi atau dijadwalkan.
4. Gudang menyiapkan barang dan mencatat pengeluaran persediaan; pengiriman
   membuat surat jalan.
5. Faktur disusun dari barang yang dikirim. Transaksi kredit dicatat sebagai
   piutang; makalah menyebut termin rata-rata 30 hari, tetapi menegaskan harus
   mengikuti ketentuan tiap transaksi.
6. Accounting mencatat penjualan dan penerimaan kas, lalu menyusun laporan
   penjualan, piutang, dan kas.

## 5. Data dan dokumen

| Data / dokumen | Fungsi |
|---|---|
| Data pelanggan | Identitas, alamat, informasi transaksi |
| Customer PO | Bukti permintaan dari pelanggan |
| Sales order | Pesanan yang sudah diproses Penjualan |
| Data persediaan | Jumlah dan ketersediaan produk |
| Surat jalan | Bukti barang dikirim |
| Faktur penjualan | Nilai tagihan |
| Data piutang | Nilai tagihan, jatuh tempo, status bayar |
| Bukti pembayaran | Dasar pencatatan penerimaan kas |
| Jurnal penjualan dan kas | Catatan transaksi |
| Laporan penjualan dan piutang | Informasi untuk manajemen |

## 6. Layar aplikasi

| Layar | Rute | Fungsi |
|---|---|---|
| Pelanggan | `/pendapatan/pelanggan` | Master pelanggan dan batas kredit |
| Pesanan | `/pendapatan/pesanan` | Catat dan verifikasi pesanan |
| Ketersediaan barang | `/pendapatan/ketersediaan` | Cek stok sebelum pengiriman |
| Pengiriman | `/pendapatan/pengiriman` | Surat jalan dan pengeluaran barang |
| Faktur penjualan | `/pendapatan/faktur` | Terbitkan faktur dan piutang |
| Piutang | `/pendapatan/piutang` | Pantau tagihan dan jatuh tempo |
| Pembayaran | `/pendapatan/pembayaran` | Catat dan verifikasi penerimaan |
| Retur penjualan | `/pendapatan/retur` | Retur, kredit memo, pembalik HPP |
| Jurnal penjualan | `/pendapatan/jurnal` | Baca jurnal yang diposting buku besar |
| Laporan pendapatan | `/pendapatan/laporan` | Penjualan, piutang, penerimaan kas |

Izin baca dan tulis per layar mengikuti `MATRIKS_IZIN` di
`src/lib/auth/permissions.ts`, bukan tabel di atas.

## 7. Akun dan jurnal

Akun yang dipakai siklus ini berasal dari COA `FND-006`; nomor tidak boleh
dikarang di modul.

| Peristiwa | Jurnal |
|---|---|
| Pengiriman `DIKIRIM` | Dr 501 Harga pokok penjualan / Cr 122 Persediaan barang jadi |
| Faktur `DITERBITKAN` | Dr 110 Piutang usaha / Cr 401 Penjualan / Cr 205 PPN keluaran |
| Penerimaan `TERVERIFIKASI` | Dr 102 Bank / Cr 110 Piutang usaha |
| Retur `SELESAI` | Dr 401 Penjualan + Dr 205 PPN keluaran / Cr 110 Piutang usaha; plus pembalik HPP Dr 122 / Cr 501 |

Semua jurnal lewat `postJournal()`; modul tidak menulis tabel jurnal.

## 8. Peran Gudang di siklus ini

Gudang memeriksa ketersediaan (`lihat_ketersediaan_barang`), membuat pengiriman
(`buat_pengiriman`), dan membaca pesanan yang perlu dikirim. Gudang **tidak**
menerbitkan faktur, mencatat piutang, menerima pembayaran, atau memposting
jurnal penjualan/HPP. Rincian ada di
[`../penggunaan-akun-gudang.md`](../penggunaan-akun-gudang.md).

## 9. Catatan selisih sumber dan aplikasi

| Hal | Makalah sumber | Aplikasi |
|---|---|---|
| Customer PO | Disebut sebagai dokumen terpisah | Tidak ada layar terpisah; data pesanan menampung referensi pesanan pelanggan |
| Termin kredit | Rata-rata 30 hari, harus per transaksi | Jatuh tempo mengikuti data transaksi/pelanggan, bukan konstanta 30 |
| Piutang | Dipantau Accounting | Layar piutang dan laporan tersedia |
| Retur | Tidak dirinci di makalah | Ada layar retur penjualan dengan pembalik HPP |
| Pajak penjualan | Tidak dirinci | PPN keluaran memakai akun 205 dan konfigurasi pajak |

Catatan ini bukan pekerjaan yang disetujui; perubahan perilaku tetap lewat
backlog.
