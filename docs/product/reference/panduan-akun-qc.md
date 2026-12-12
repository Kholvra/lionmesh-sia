# Panduan Alur Akun QC

> **Dokumen ini apa:** panduan langkah demi langkah untuk akun peran **QC**,
> mulai dari pesanan pelanggan, pemeriksaan bahan, pemeriksaan hasil produksi,
> sampai barang dikirim dan diretur pelanggan.
>
> **Dokumen ini bukan:** backlog atau aturan baru. Perilaku mengikuti kode dan
> `MATRIKS_IZIN` yang berlaku.

## Akun uji

```text
Email    : qc@lionmesh.test
Password : lionmesh-dev-2026
```

Hanya untuk database lokal hasil `pnpm db:seed:local`.

## Gambaran besar

QC menyentuh tiga titik:

```text
PENDAPATAN        PENGELUARAN                 PRODUKSI                 PENDAPATAN
pesanan      ->   terima bahan -> QC bahan -> pakai bahan -> hasil -> QC hasil
                                                                          |
                                                              gudang terima barang jadi
                                                                          |
                                                          kirim -> faktur -> pembayaran
                                                                          |
                                                          retur pelanggan -> QC retur
```

QC **tidak** menerima barang, memakai bahan, menerima barang jadi, mengirim,
menerbitkan faktur, atau memposting jurnal. QC hanya memutuskan mutu.

---

## 1. Masuk sebagai QC — QC

Menu: **Login**

1. Buka aplikasi dan masuk dengan `qc@lionmesh.test`.
2. Menu yang muncul hanya yang diizinkan: **Pendapatan → Pesanan**, **Pendapatan
   → Retur penjualan**, **Pengeluaran → QC bahan**, **Pengeluaran → Retur
   pemasok**, serta **Produksi → Perintah produksi** dan **Hasil produksi**.
3. Bila menu tidak muncul, periksa peran akun; jangan memakai akun lain.

---

## 2. Lihat pesanan — QC

Menu: **Pendapatan → Pesanan**

QC **hanya membaca** di layar ini. Izin yang dimiliki hanya
`lihat_pesanan_penjualan`; semua aksi pesanan milik peran lain.

Yang bisa dilihat:

1. Daftar pesanan: nomor, tanggal, pelanggan, termin, total, dan status.
2. Pencarian dan filter status.
3. Detail pesanan:
   - pelanggan, tanggal, total, dan termin;
   - rincian barang: produk, qty, harga, diskon, DPP, PPN, total;
   - catatan menunggu persetujuan kredit, revisi, pembatalan, atau override;
   - panel alokasi stok (hanya baca);
   - riwayat status.

Yang tidak bisa dilakukan QC:

- Membuat atau mengubah pesanan (`buat_pesanan` milik Penjualan).
- Memverifikasi pesanan (`verifikasi_pesanan` milik Penjualan).
- Override batas kredit (Manajemen) atau membatalkan pesanan
  (Penjualan/Manajemen).
- Mengalokasikan stok (`cek_alokasi_stok` milik Gudang).
- Membuka **Ketersediaan stok**: tautannya tampil di daftar, tetapi akun QC
  tidak punya `lihat_ketersediaan_barang`, jadi halaman menolak akses.

Gunanya bagi QC: mengetahui produk, qty, dan ketentuan yang akan diterima atau
diproduksi, sehingga standar pemeriksaan bisa disiapkan. Pesanan bukan bagian
dari alur kerja QC; aksi QC yang sebenarnya ada di langkah 3, 4, dan 6.

---

## 3. QC bahan — QC

Menu: **Pengeluaran → QC bahan**

1. Panel kiri **Penerimaan** menampilkan dokumen penerimaan. Dokumen yang belum
   diperiksa berstatus **Menunggu QC**.
2. Klik baris penerimaan yang akan diperiksa.
3. Panel kanan menampilkan nomor penerimaan, PO, tanggal, dan gudang tujuan.
4. Isi **Qty lulus** untuk setiap barang. Nilai awal sama dengan qty diterima.
   - Qty lulus tidak boleh negatif dan tidak boleh melebihi qty diterima.
   - Maksimal 4 angka desimal.
   - Aplikasi hanya meminta **Qty lulus**; **qty gagal dihitung otomatis**
     sebagai `qty diterima - qty lulus`. Jadi tidak ada kolom qty gagal
     terpisah. Aturan yang berlaku tetap: qty lulus + qty gagal = qty diterima.
5. Klik **Catat hasil QC**.

Hasilnya:

| Kondisi | Status penerimaan | Stok | Jurnal |
|---|---|---|---|
| Ada qty lulus | **QC lulus** | Qty lulus masuk gudang pada harga PO | Dr 120 Persediaan bahan baku / Cr 202 Utang belum difakturkan |
| Semua qty gagal | **QC gagal** | Tidak ada stok masuk | Tidak ada jurnal |

Catatan:

- QC wajib mengisi hasil untuk **semua baris** penerimaan.
- Qty gagal tidak masuk stok. Gudang mencatat **Lokasi pemisahan** (misalnya
  `Karantina`) lewat halaman yang sama; kolom itu bukan aksi QC.
- Faktur pemasok baru bisa dicatat setelah QC final. Qty yang ditagih harus sama
  dengan qty lulus, sehingga barang gagal tidak ikut ditagih.

---

## 4. QC hasil produksi — QC

Menu: **Produksi → Hasil produksi**

1. Cari SPK berstatus **Menunggu QC**.
2. Klik baris SPK untuk membuka detail.
3. Pada kartu **Keputusan QC**, isi:
   - **Lulus**
   - **Rework**
   - **Reject**
   - **Catatan** (opsional)
4. Pastikan `Lulus + Rework + Reject = jumlah yang diproses`.
5. Klik **Simpan keputusan QC**.

Hasilnya:

| Kondisi | Status SPK | Efek |
|---|---|---|
| Rework > 0 | **REWORK** | Produksi memproses ulang |
| Lulus = 0 | **REJECTED** | Tidak ada barang jadi |
| Selain itu | **QC_PASSED** | Menunggu Gudang menerima barang jadi |

Jurnal yang timbul:

- Reject di atas toleransi BOM: Dr 703 Kerugian produksi abnormal /
  Cr 121 Barang dalam proses.
- Saat Gudang menerima barang jadi: Dr 122 Persediaan barang jadi /
  Cr 121 Barang dalam proses.

Aturan penting:

- **Pencatat hasil produksi tidak boleh menjadi pemeriksa QC** untuk hasil yang
  sama. Bila satu akun sudah mencatat hasil, akun itu tidak bisa memutuskan QC
  untuk hasil tersebut.
- Satu catatan hasil hanya boleh punya satu keputusan QC.

---

## 5. Setelah QC produksi — bukan aksi QC

Langkah ini dilakukan peran lain; QC tidak mengklik apa pun di sini.

Menu: **Produksi → Hasil produksi** (Gudang)

1. Gudang membuka SPK berstatus **Lulus QC**.
2. Gudang mengisi **Jumlah diterima** dan klik **Terima barang jadi**.
3. Barang jadi masuk stok; jurnal Dr 122 / Cr 121.
4. Bila seluruh qty lulus sudah diterima, SPK menjadi **Selesai**.

Menu: **Pendapatan → Pengiriman**, **Faktur penjualan**, **Pembayaran**

1. Gudang/Pengiriman membuat pengiriman: Dr 501 HPP / Cr 122.
2. Accounting menerbitkan faktur: Dr 110 Piutang usaha / Cr 401 Penjualan /
   Cr 205 PPN keluaran.
3. Accounting/Finance mencatat pembayaran: Dr 102 Bank / Cr 110 Piutang usaha.

Di titik ini batch barang selesai dijual. Bila pelanggan mengembalikan barang,
alurnya masuk ke langkah 6.

---

## 6. QC retur penjualan — QC

Menu: **Pendapatan → Retur penjualan**

1. Buka daftar retur, filter status **Disetujui**.
2. Klik nomor retur untuk membuka detail.
3. Pada kartu **Input Hasil Pemeriksaan QC**, isi **Qty lulus** per barang.
   Nilai awal sama dengan qty retur yang disetujui.
4. Isi **Catatan QC** bila qty lulus 0 atau ada selisih.
5. Klik **Simpan Hasil QC**.

Hasilnya:

| Kondisi | Status retur | Stok | Jurnal |
|---|---|---|---|
| Semua qty lulus 0 | **Ditolak** | Tidak ada stok masuk | Tidak ada |
| Ada qty lulus | **Selesai** | Qty lulus masuk kembali pada harga rata | Kredit memo + pembalik HPP |

Rincian jurnal saat ada qty lulus:

```text
Dr 401 Penjualan          (DPP retur)
Dr 205 PPN keluaran       (PPN retur, bila ada)
    Cr 110 Piutang usaha  (total kredit memo)

Dr 122 Persediaan barang jadi
    Cr 501 Harga pokok penjualan
```

Catatan:

- QC hanya bisa memeriksa retur yang sudah **Disetujui** oleh Accounting.
- Kredit memo mengurangi sisa piutang faktur asal; bila sisa menjadi nol,
  faktur menjadi **Lunas**.
- Bila periode akuntansi retur sudah ditutup, sistem menolak dengan pesan
  periode terkunci.

---

## 7. Retur pemasok — QC hanya melihat

Menu: **Pengeluaran → Retur pemasok**

1. QC dapat membuka daftar dan detail retur pemasok.
2. QC **tidak** mengajukan dan **tidak** memutuskan retur pemasok.
   - Pengajuan: Purchasing.
   - Keputusan: Accounting.
3. Bagian QC pada barang gagal sudah selesai di langkah 3, yaitu mencatat qty
   gagal dan lokasi pemisahan.

---

## 8. Ringkasan akun yang bergerak karena aksi QC

| Aksi QC | Stok | Jurnal |
|---|---|---|
| QC bahan, ada qty lulus | Masuk 120 sebesar qty lulus x harga PO | Dr 120 / Cr 202 |
| QC bahan, semua gagal | Tidak ada | Tidak ada |
| QC hasil produksi, reject di atas toleransi | Tidak menambah stok | Dr 703 / Cr 121 |
| QC retur penjualan, ada qty lulus | Masuk 122 sebesar harga rata | Dr 401 + Dr 205 / Cr 110; Dr 122 / Cr 501 |
| QC retur penjualan, semua gagal | Tidak ada | Tidak ada |

Akun 202 adalah utang barang yang sudah diterima tetapi belum difakturkan. Akun
ini dibersihkan saat invoice pemasok disahkan, lalu utang pindah ke 201.

---

## 9. Yang tidak bisa dilakukan akun QC

- Menyetujui atau menolak permintaan pembelian.
- Memilih pemasok atau menerbitkan PO.
- Mencatat atau mengesahkan invoice pemasok.
- Memverifikasi atau membayar pemasok.
- Mencatat penerimaan barang.
- Mencatat pemakaian bahan atau menerima barang jadi.
- Membuat pengiriman, faktur, atau pembayaran pelanggan.
- Menyetujui retur penjualan atau retur pemasok.
- Memposting jurnal manual.

Bila tombol atau menu tidak muncul, itu memang pembatasan izin, bukan bug.

---

## 10. Kendala umum

| Pesan / gejala | Penyebab | Tindakan |
|---|---|---|
| Qty lulus tidak boleh melebihi qty diterima | Angka melebihi qty penerimaan | Perbaiki angka |
| QC harus mencatat hasil untuk semua baris penerimaan | Ada baris yang kosong | Isi semua baris |
| Lulus, rework, dan reject harus sama dengan jumlah yang diproses | Pembagian qty tidak pas | Sesuaikan ketiga angka |
| Pencatat hasil tidak boleh menjadi pemeriksa QC | Orang yang sama mencatat dan memeriksa | Minta akun QC lain memeriksa |
| Retur harus disetujui sebelum QC | Retur masih Diajukan | Tunggu persetujuan Accounting |
| Periode ... sudah ditutup | Periode akuntansi terkunci | Proses di periode terbuka |
| Menu QC bahan tidak muncul | Akun bukan peran QC | Masuk dengan `qc@lionmesh.test` |
