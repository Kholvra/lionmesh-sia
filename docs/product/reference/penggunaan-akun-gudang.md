# Panduan Penggunaan Akun Gudang

> **Dokumen ini apa:** panduan operasional peran **Gudang** lintas siklus
> Pendapatan, Pengeluaran, dan Produksi, termasuk akun persediaan yang
> terpengaruh.
>
> **Dokumen ini bukan:** backlog, spesifikasi, atau keputusan bisnis baru.
> Sumber yang mengikat tetap `docs/product/backlog.md`,
> `docs/product/decisions.md`, dan `items/*/02-acceptance-criteria.md`.
>
> **Status:** referensi. Tidak ada aturan baru di sini; semua perilaku mengikuti
> kode dan matriks izin yang berlaku.
>
> **Penjelasan per siklus:** [`siklus/`](./siklus/README.md) memuat ringkasan
> siklus Pendapatan, Pengeluaran, Produksi, dan Penggajian beserta aktor,
> dokumen, layar, dan jurnalnya.

## 1. Dua arti "akun gudang"

| Istilah | Arti |
|---|---|
| **Akun pengguna Gudang** | Login dengan peran `Gudang`, mis. `gudang@lionmesh.test` |
| **Akun persediaan** | Akun COA 120/121/122 yang nilainya bergerak karena stok |

Tidak ada akun COA bernama "Gudang". **Gudang adalah dimensi operasional**
(`gudang_id`), bukan akun. Jurnal tetap memakai akun persediaan berdasarkan tipe
produk.

## 2. Akun pengguna Gudang

Satu akun dipakai di tiga siklus. Peran ini **tidak** menyetujui pembelian,
memilih pemasok, menerbitkan PO, mencatat invoice, membayar, atau memposting
jurnal.

### 2.1 Siklus Pendapatan

| Halaman | Yang dilakukan Gudang |
|---|---|
| Ketersediaan barang | Cek stok per produk/gudang sebelum pengiriman |
| Pengiriman | Buat pengiriman, keluarkan barang dari gudang |
| Pesanan | Baca pesanan yang perlu dikirim |
| Pelanggan | Baca master pelanggan |

Yang **bukan** tugas Gudang: menerbitkan faktur, mencatat piutang, menerima
pembayaran, atau membuat jurnal penjualan/HPP.

### 2.2 Siklus Pengeluaran

| Halaman | Yang dilakukan Gudang |
|---|---|
| Permintaan pembelian | Ajukan kebutuhan barang (hanya melihat pengajuan sendiri) |
| Penerimaan barang | Catat barang datang, qty diterima, gudang tujuan |
| QC bahan | Lihat hasil QC; catat lokasi pemisahan barang gagal |
| Retur pemasok | Catat pengeluaran fisik barang retur |

Yang **bukan** tugas Gudang: memeriksa/menyetujui permintaan, memilih pemasok,
menerbitkan PO, mencatat/mengesahkan invoice, memverifikasi/membayar, atau
merekonsiliasi bank.

### 2.3 Siklus Produksi

| Halaman | Yang dilakukan Gudang |
|---|---|
| Perintah produksi | Baca SPK |
| Pembelian bahan | Ajukan kebutuhan bahan; terima bahan |
| Hasil produksi | Terima barang jadi dari produksi |
| BOM produk | Baca BOM |
| Laporan & efisiensi | Lihat tab persediaan (bukan WIP/biaya) |

Gudang mencatat **pengeluaran bahan** dari gudang. Produksi mencatat pemakaian
bahan dan biaya produksi; Accounting memiliki biaya/HPP.

### 2.4 Pengaturan

| Halaman | Yang dilakukan Gudang |
|---|---|
| Gudang | Tambah/nonaktifkan master gudang |

### 2.5 Aksi stok lain

Matriks izin memuat **transfer antar gudang**, **opname stok**, dan
**penyesuaian stok** untuk peran Gudang, tetapi layar khusus untuk ketiganya
belum tersedia di aplikasi. Saat ini perubahan stok berasal dari alur yang sudah
ada: penerimaan, QC lulus, pengiriman, pemakaian bahan, dan hasil produksi.
Semua tetap melalui core inventory, bukan penulisan tabel langsung.

## 3. Akun persediaan di COA

| Kode | Nama | Peran | Isi |
|---|---|---|---|
| 120 | Persediaan bahan baku | `persediaan_bahan` | Bahan yang sudah QC lulus |
| 121 | Barang dalam proses | `barang_dalam_proses` | Bahan yang sedang diproduksi |
| 122 | Persediaan barang jadi | `persediaan_barang_jadi` | Produk selesai |

Akun ini bergerak otomatis lewat jurnal. Gudang tidak memposting jurnal manual.

## 4. Jurnal per siklus

### 4.1 Pendapatan

Saat pengiriman:

```text
Dr 501 Harga Pokok Penjualan
    Cr 122 Persediaan barang jadi
```

Saat faktur penjualan:

```text
Dr 110 Piutang usaha
    Cr 401 Penjualan
    Cr 205 PPN keluaran (bila ada)
```

### 4.2 Pengeluaran

Saat QC lulus:

```text
Dr 120 Persediaan bahan baku
    Cr 202 Utang belum difakturkan
```

Saat invoice pemasok disahkan:

```text
Dr 202 Utang belum difakturkan
Dr 113 PPN masukan
Dr/Cr 603 Selisih harga/pembulatan
    Cr 201 Utang usaha
```

Saat pembayaran:

```text
Dr 201 Utang usaha
    Cr 102 Bank
```

### 4.3 Produksi

| Tahap | Jurnal |
|---|---|
| Bahan dikeluarkan dari gudang | Dr 121 Barang dalam proses / Cr 120 Persediaan bahan |
| Tenaga kerja langsung | Dr 121 / Cr 601 Tenaga kerja langsung |
| Overhead pabrik | Dr 121 / Cr 602 Overhead pabrik |
| Barang jadi selesai | Dr 122 Persediaan barang jadi / Cr 121 |
| Kerugian produksi abnormal | Dr 703 / Cr 121 |
| HPP final | Dr 501 HPP / Cr 121 (sisa WIP) |

## 5. Master gudang sebagai dimensi

- Tabel `gudang`: kode, nama, aktif.
- Setiap dokumen stok menyimpan `gudang_id`.
- `saldo_stok` dan `mutasi_stok` dipisah per **produk + gudang**.
- Laporan per gudang adalah laporan kuantitas/nilai persediaan, bukan akun COA
  baru.
- Menambah akun COA per gudang berarti mengubah model akuntansi dan laporan;
  itu keputusan tech lead, bukan fitur yang sudah ada.

## 6. Alur ringkas Gudang

```text
PENDAPATAN
  cek ketersediaan -> buat pengiriman -> barang keluar
        |
        v (Accounting menerbitkan faktur)

PENGELUARAN
  ajukan permintaan -> terima barang -> QC -> pisahkan/retur
        |
        v (Purchasing/Accounting memproses PO, invoice, bayar)

PRODUKSI
  ajukan bahan -> keluarkan bahan -> produksi -> terima barang jadi
        |
        v
  stok 120 -> 121 -> 122
```

## 7. Batasan peran Gudang

Tidak boleh:

- menyetujui atau menolak permintaan pembelian,
- memilih pemasok atau menetapkan harga pembanding,
- menerbitkan/membatalkan PO,
- mencatat atau mengesahkan invoice,
- memverifikasi/membayar pemasok,
- mengimpor/mencocokkan rekonsiliasi bank,
- memposting jurnal manual.

## 8. Akun uji lokal

```text
Email    : gudang@lionmesh.test
Password : lionmesh-dev-2026
```

Hanya untuk database lokal hasil seed. Jangan dipakai di deployment.

## 9. Masalah umum

| Gejala | Penyebab | Tindakan |
|---|---|---|
| Stok tidak tersedia saat pengiriman | Barang belum QC lulus / gudang salah | Cek QC dan gudang tujuan |
| Tidak bisa menerima barang | PO belum Diterbitkan / sudah Diterima | Cek status PO |
| Qty penerimaan ditolak | Total melebihi qty PO | Sesuaikan qty atau catat selisih |
| Barang gagal QC tidak bisa diretur | Belum ada qty gagal / sudah diretur | Cek hasil QC dan retur |
| Tidak bisa menerima barang jadi | SPK belum selesai / gudang salah | Cek status SPK |
| Menu tidak muncul | Peran/izin tidak cocok | Cek matriks izin dan login |
