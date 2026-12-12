# Siklus Pengeluaran

> **Sumber:** [Laporan Pengerjaan Proyek Siklus Pengeluaran](https://docs.google.com/document/d/1wviRBovsB7uhrESAAbVA0m4wBBWxbiwyouQ86eTaCZ8/edit?usp=sharing)
> (diunduh 2026-12-12). Ringkasan makalah, bukan aturan baru.
>
> **Dokumen ini bukan:** backlog atau spesifikasi. Yang mengikat adalah
> `docs/product/backlog.md`, `docs/product/decisions.md`, dan
> `items/PG-*/02-acceptance-criteria.md`.

## 1. Tujuan siklus

Mengelola pengadaan bahan baku dan kebutuhan operasional: permintaan,
persetujuan, pemilihan pemasok, purchase order, penerimaan, pemeriksaan mutu,
pencatatan invoice dan utang, sampai pembayaran kepada pemasok.

Makalah menyebut lima aturan pengendalian internal yang penting:

1. Pemisahan fungsi antara pemohon, penyetuju, penerima, dan pembayar.
2. Otorisasi berjenjang untuk permintaan pembelian.
3. Pencocokan tiga dokumen (*three-way matching*): PO, bukti penerimaan, invoice.
4. Pemeriksaan mutu sebelum barang masuk persediaan.
5. Dokumen dan catatan yang dapat ditelusuri.

## 2. Aktor dan tanggung jawab

| Aktor | Tanggung jawab menurut makalah |
|---|---|
| Gudang | Mengajukan permintaan, cek stok, menerima bahan, memeriksa jumlah, mengeluarkan bahan, menyimpan barang jadi |
| Purchasing | Verifikasi permintaan, pilih pemasok, terbitkan PO, memesan ke Supplier |
| Manajemen | Menyetujui atau menolak permintaan yang sudah diverifikasi, dengan alasan penolakan |
| Supplier | Menerima PO, menyiapkan, dan mengirim bahan |
| QC | Memeriksa mutu bahan, menentukan diterima atau ditolak |
| Finance | Mengeksekusi pembayaran, mencatat bukti, memperbarui status utang |
| Accounting | Mencatat invoice dan utang, jurnal pembelian dan kas, menyusun laporan |

Makalah menegaskan: **pihak yang mengajukan pembelian tidak boleh sama dengan
pihak yang membayar**. Di aplikasi aturan ini ditegakkan lewat matriks izin:
permintaan oleh Gudang/Produksi, persetujuan oleh Manajemen, pembayaran oleh
Finance.

## 3. Subproses

| No | Subproses | Aktivitas utama | Hasil |
|---|---|---|---|
| 1 | Permintaan pembelian | Identifikasi kebutuhan dan ajukan permintaan | Purchase request |
| 2 | Persetujuan permintaan | Periksa kelayakan dan nilai, setujui/tolak | Permintaan disetujui |
| 3 | Pemilihan pemasok | Tentukan pemasok dari data, harga, ketentuan | Pemasok terpilih |
| 4 | Penerbitan PO | Susun dan kirim PO | Purchase order |
| 5 | Penerimaan barang | Terima dan cocokkan dengan PO | Bukti penerimaan |
| 6 | Pemeriksaan QC | Periksa mutu, tetapkan diterima/ditolak | Form QC |
| 7 | Pencatatan invoice dan utang | Cocokkan dokumen, catat kewajiban | Invoice dan data utang |
| 8 | Pembayaran | Verifikasi tagihan, bayar, perbarui utang | Bukti pembayaran |
| 9 | Pencatatan dan pelaporan | Catat transaksi, susun laporan | Jurnal dan laporan |

## 4. Alur bisnis

1. Gudang mengidentifikasi kebutuhan (mis. wire rod kurang untuk rencana
   produksi) dan mengajukan purchase request berisi jenis barang, jumlah, dan
   waktu kebutuhan.
2. Purchasing memeriksa kelengkapan dan kebutuhan; Manajemen menyetujui atau
   menolak. Yang ditolak dikembalikan untuk diperbaiki.
3. Purchasing memilih pemasok dan menerbitkan PO berisi pemasok, barang,
   jumlah, harga, serta ketentuan pembayaran dan pengiriman.
4. Gudang menerima barang, memeriksa kesesuaian jenis dan jumlah dengan PO, dan
   mencatat bukti penerimaan. Selisih dikonfirmasi ke Purchasing.
5. QC memeriksa mutu. Barang lulus dicatat sebagai persediaan; barang ditolak
   ditandai dan ditindaklanjuti, misalnya diretur ke pemasok.
6. Purchasing dan Accounting mencocokkan invoice dengan PO dan bukti penerimaan.
   Bila sesuai, tagihan dicatat sebagai utang usaha beserta jatuh tempo.
   Makalah menyebut termin pembayaran tidak tersedia di sumbernya.
7. Accounting memeriksa invoice dan menjadwalkan pembayaran; Finance
   mengeksekusi. Pembayaran sebagian menyisakan utang. Bukti dicatat dan status
   utang diperbarui.
8. Accounting mencatat jurnal pembelian dan pengeluaran kas, lalu menyusun
   laporan pembelian, persediaan bahan baku, utang usaha, dan pengeluaran kas.

## 5. Data dan dokumen

| Data / dokumen | Fungsi |
|---|---|
| Purchase request | Permintaan pembelian dari pemohon |
| Data pemasok | Identitas, harga, dan ketentuan pengadaan |
| Purchase order | Dasar penerimaan dan pencocokan invoice |
| Bukti penerimaan barang | Catatan barang datang dan qty diterima |
| Form pemeriksaan QC | Hasil terima/tolak beserta alasan |
| Invoice pemasok | Tagihan atas barang yang dikirim |
| Data utang | Nilai tagihan, jatuh tempo, status bayar |
| Bukti pembayaran | Dasar pencatatan kas keluar |
| Jurnal pembelian dan kas | Catatan transaksi |
| Laporan pembelian dan utang | Informasi untuk manajemen |

## 6. Layar aplikasi

| Layar | Rute | Fungsi |
|---|---|---|
| Pemasok | `/pengeluaran/pemasok` | Master pemasok |
| Permintaan pembelian | `/pengeluaran/permintaan` | Ajukan, verifikasi, setujui/tolak |
| Pemilihan pemasok | `/pengeluaran/pemilihan-pemasok` | Bandingkan dan pilih pemasok |
| Purchase Order (PO) | `/pengeluaran/purchase-order` | Terbitkan dan pantau PO |
| Penerimaan barang | `/pengeluaran/penerimaan` | Catat barang datang per PO |
| QC bahan | `/pengeluaran/qc` | Periksa mutu bahan |
| Faktur pemasok | `/pengeluaran/invoice-pemasok` | Catat dan sahkan invoice |
| Pembayaran pemasok | `/pengeluaran/pembayaran` | Verifikasi dan bayar utang |
| Retur pemasok | `/pengeluaran/retur-pemasok` | Kembalikan barang gagal |
| Rekonsiliasi bank | `/pengeluaran/rekonsiliasi-bank` | Cocokkan mutasi bank |
| Laporan pengeluaran | `/pengeluaran/laporan` | Daftar pembelian, pembayaran, sisa utang |
| Jurnal pengeluaran | `/pengeluaran/jurnal` | Baca jurnal yang diposting buku besar |

Pembagian tugas di aplikasi: Gudang mengajukan dan menerima, Purchasing
memverifikasi dan menerbitkan PO, Manajemen menyetujui permintaan, QC memeriksa
bahan, Accounting mencatat invoice dan jurnal, Finance membayar.

## 7. Akun dan jurnal

| Peristiwa | Jurnal |
|---|---|
| QC lulus (barang masuk persediaan) | Dr 120 Persediaan bahan baku / Cr 202 Utang belum difakturkan |
| Invoice pemasok disahkan | Dr 202 Utang belum difakturkan + Dr 113 PPN masukan ± Dr/Cr 603 Selisih pembulatan / Cr 201 Utang usaha |
| Pembayaran pemasok | Dr 201 Utang usaha / Cr 102 Bank |

Akun 202 adalah **utang barang yang sudah diterima tetapi belum difakturkan**
(*goods received / invoice received*). Akun ini dibersihkan saat invoice
disahkan; utang yang benar-benar harus dibayar ada di 201.

## 8. Peran Gudang di siklus ini

Gudang mengajukan permintaan pembelian (hanya melihat pengajuannya sendiri),
mencatat penerimaan barang, melihat hasil QC, dan mencatat pengeluaran fisik
barang retur. Gudang **tidak** memverifikasi/menyetujui permintaan, memilih
pemasok, menerbitkan PO, mencatat invoice, membayar, atau merekonsiliasi bank.
Rincian ada di [`../penggunaan-akun-gudang.md`](../penggunaan-akun-gudang.md).

## 9. Catatan selisih sumber dan aplikasi

| Hal | Makalah sumber | Aplikasi |
|---|---|---|
| Three-way matching | Disebut sebagai aturan internal | Dicocokkan saat penerimaan dan pengesahan invoice; selisih harga masuk 603 |
| Termin pembayaran | Tidak tersedia di sumber | Jatuh tempo mengikuti data invoice/PO, bukan konstanta |
| Pembayaran sebagian | Diizinkan, sisa tetap utang | Didukung lewat pembayaran pemasok |
| Rekonsiliasi bank | Tidak dibahas | Ada layar rekonsiliasi dengan impor CSV |
| Retur pemasok | Disebut sebagai tindak lanjut barang ditolak | Ada layar retur pemasok; keputusan retur belum menghasilkan mutasi stok atau jurnal |

Catatan ini bukan pekerjaan yang disetujui; perubahan perilaku tetap lewat
backlog.
