# Siklus Produksi

> **Sumber:** [Makalah Siklus Produksi PT Lionmesh Prima Tbk](https://docs.google.com/document/d/1lNN7IMr2e5v0g58GlS39LpvesYT1Wc6AwOcXFK0zmXM/edit?usp=sharing)
> (diunduh 2026-12-12). Ringkasan makalah, bukan aturan baru.
>
> **Dokumen ini bukan:** backlog atau spesifikasi. Yang mengikat adalah
> `docs/product/backlog.md`, `docs/product/decisions.md`, dan
> `items/PR-*/02-acceptance-criteria.md`.

## 1. Tujuan siklus

Mengubah bahan baku (wire rod) menjadi barang jadi (wiremesh, pagar dan
aksesori, drawnwire, kolom praktis) melalui perintah produksi, pemakaian bahan,
proses produksi, pemeriksaan mutu, dan penerimaan barang jadi, dengan biaya dan
HPP yang tercatat.

## 2. Aktor dan tanggung jawab

| Aktor | Tanggung jawab menurut makalah |
|---|---|
| Produksi | Rencanakan kebutuhan, buat perintah produksi, ajukan permintaan bahan, pakai bahan, catat hasil produksi |
| Gudang | Cek stok, terima bahan, periksa jumlah, keluarkan bahan, simpan barang jadi |
| Purchasing | Verifikasi permintaan bahan, ajukan pembelian, buat PO, pesan ke Supplier |
| Manajemen | Periksa dan setujui/tolak pembelian bahan |
| Supplier | Terima PO, siapkan, dan kirim bahan |
| QC | Periksa mutu hasil produksi, pisahkan yang tidak standar |
| Accounting | Catat biaya bahan/TKL/overhead, perpindahan WIP ke barang jadi beserta HPP, susun laporan |

## 3. Subproses

| No | Subproses | Aktivitas utama | Output |
|---|---|---|---|
| 1 | Perintah produksi | Terima target, tentukan jumlah, buat dan kirim SPK | Perintah produksi |
| 2 | Pemakaian bahan | Cek stok, ajukan permintaan, verifikasi, PO, terima bahan, keluarkan, catat pemakaian | Bahan tersedia dan catatan pemakaian |
| 3 | Proses produksi | Siapkan mesin dan bahan, jalankan produksi, catat hasil dan WIP | Hasil produksi dan catatan WIP |
| 4 | Quality control | Periksa mutu, catat hasil, pisahkan yang gagal, teruskan yang lulus | Hasil QC dan produk lulus |
| 5 | Penerimaan barang jadi | Terima, hitung, periksa, catat, simpan barang jadi | Barang jadi tersimpan |

## 4. Alur bisnis

1. Produksi menerima target produksi dan membuat perintah produksi.
2. Gudang mengecek stok bahan. Cukup: bahan langsung dikeluarkan. Kurang:
   Produksi mengajukan permintaan bahan.
3. Purchasing memverifikasi, Manajemen menyetujui atau menolak. Yang ditolak
   dikembalikan untuk diperbaiki.
4. Purchasing membuat PO dan mengirimnya ke Supplier.
5. Supplier mengirim bahan; Gudang menerima, memeriksa fisik dan dokumen, lalu
   mengeluarkan bahan untuk produksi.
6. Produksi menjalankan proses, mencatat WIP, lalu menyerahkan hasil ke QC.
7. QC memeriksa. Produk lulus diterima Gudang sebagai barang jadi; produk gagal
   dipisahkan untuk penanganan lanjut (rework/reject).

## 5. Data dan dokumen

| Data / dokumen | Fungsi |
|---|---|
| Data kebutuhan produksi | Dasar menentukan jumlah dan jenis produk |
| Perintah produksi (SPK) | Dasar pelaksanaan produksi |
| Permintaan bahan | Dasar pengajuan kebutuhan ke Purchasing |
| Data persediaan bahan | Menentukan kebutuhan yang harus dipenuhi |
| Persetujuan pembelian | Bukti permintaan bahan disetujui Manajemen |
| Purchase order | Bukti pesanan bahan ke Supplier |
| Bukti penerimaan bahan | Catatan bahan diterima |
| Catatan pemakaian bahan | Bahan keluar ke produksi |
| Catatan WIP | Nilai barang dalam proses |
| Hasil QC | Produk lulus/gagal dan pemisahannya |
| Penerimaan barang jadi | Barang jadi masuk gudang |
| Biaya produksi | Total biaya bahan, TKL, dan overhead |
| Jurnal dan laporan produksi | Catatan akuntansi dan evaluasi |

Makalah juga memakai tabel `akun`, `jurnal`, dan `detail_jurnal`; di aplikasi
ketiganya milik core ledger, bukan modul Produksi.

## 6. Layar aplikasi

| Layar | Rute | Fungsi |
|---|---|---|
| BOM produk | `/produksi/bom-produk` | Struktur bahan berversi dan toleransi |
| Perintah produksi | `/produksi/perintah-produksi` | Buat dan jalankan SPK |
| Pembelian bahan | `/produksi/pembelian-bahan/daftar` | Kebutuhan dan permintaan bahan |
| Hasil produksi | `/produksi/hasil-produksi` | Catat hasil, QC, rework/reject |
| Kartu jam kerja & HPP | `/produksi/kartu-jam-kerja` | Jam kerja, biaya, HPP |
| Laporan & efisiensi | `/produksi/laporan` | Hasil, WIP, persediaan jadi, efisiensi |

## 7. Akun dan jurnal

Persediaan mengalir 120 → 121 → 122, lalu keluar sebagai HPP saat barang
dikirim.

| Tahap | Jurnal |
|---|---|
| Bahan dikeluarkan dari gudang | Dr 121 Barang dalam proses / Cr 120 Persediaan bahan baku |
| Tenaga kerja langsung | Dr 121 / Cr 601 Tenaga kerja langsung |
| Overhead pabrik | Dr 121 / Cr 602 Overhead pabrik |
| Barang jadi selesai | Dr 122 Persediaan barang jadi / Cr 121 |
| Kerugian produksi abnormal | Dr 703 Kerugian produksi abnormal / Cr 121 |
| HPP final | Dr 501 Harga pokok penjualan / Cr 121 (sisa WIP) |

Saat barang jadi dikirim ke pelanggan, siklus Pendapatan mencatat Dr 501 / Cr
122. Modul Produksi tidak menulis jurnal sendiri; semua lewat `postJournal()`.

## 8. Peran Gudang di siklus ini

Gudang mengecek ketersediaan bahan, menerima bahan, mengeluarkan bahan untuk
produksi, dan menerima barang jadi dari QC. Produksi mencatat pemakaian dan
biaya; Accounting memiliki HPP. Rincian ada di
[`../penggunaan-akun-gudang.md`](../penggunaan-akun-gudang.md).

## 9. Catatan selisih sumber dan aplikasi

| Hal | Makalah sumber | Aplikasi |
|---|---|---|
| Perintah produksi | Dokumen kertas | SPK digital dengan status dan riwayat |
| BOM | Disebut sebagai struktur bahan | BOM berversi dengan toleransi (PR-001) |
| QC hasil | Terima/tolak dan pemisahan | Didukung rework/reject |
| Biaya tenaga kerja | Bagian dari biaya produksi | Kartu jam kerja dan HPP (PR-006) |
| Laporan | Laporan produksi | Tab hasil, WIP, persediaan jadi, efisiensi |

Catatan ini bukan pekerjaan yang disetujui; perubahan perilaku tetap lewat
backlog.
