# 2026-11-30 — Audit jalur masuk Pendapatan, Pengeluaran, Produksi

Metode: seluruh `page.tsx` di tiga siklus didaftar, lalu dicari semua `href`, `redirect()`, `router.push()`, `action`, `back`, dan item `nav.ts` yang menuju route tersebut dari seluruh `src`. `revalidatePath`, import, dan test diabaikan. Status: **✅** entry normal; **⚠️** entry hanya kondisional; **❌** orphan.

## Ringkasan

| Siklus | Jumlah route | Orphan | Catatan |
|---|---:|---|---|
| Pendapatan | 25 | 1 | `/pendapatan` hanya prefix accordion; tidak ada tautan ke URL itu |
| Pengeluaran | 13 | 0 | Semua route punya item sidebar aktif |
| Produksi | 14 | 0 | Dua entry kondisional: `/tambah` dan riwayat hasil; HPP lewat tab KJK |

Temuan lintas siklus:

- Baris siklus di sidebar adalah tombol accordion, bukan tautan (`D-69`). Href `/pendapatan`, `/pengeluaran`, `/produksi` hanya untuk active-state.
- Dashboard hanya menautkan Pengeluaran (`/pengeluaran/permintaan`), Produksi (`/produksi`), dan Penggajian. Pendapatan sengaja tidak ditautkan (`TAUTAN_SIKLUS` tidak memuat Pendapatan).
- Semua child Pendapatan di nav tidak punya `aksi`, jadi terlihat untuk semua peran; sebagian isinya menolak peran lain. Ini bukan orphan, tetapi mismatch visibilitas.
- Detail dokumen Pengeluaran memakai query string (`?invoice=`, `?po=`, dan seterusnya), bukan segmen dinamis.

## Pendapatan

| Route | Status | Pintu masuk utama |
|---|---|---|
| `/pendapatan` | ❌ | Hanya redirect ke `/pendapatan/pelanggan`; tidak ada tautan UI |
| `/pendapatan/faktur` | ✅ | Sidebar; link dari pembayaran, piutang, form faktur |
| `/pendapatan/faktur/[nomor]` | ✅ | Klik baris di tabel faktur/piutang/laporan/jurnal/retur/pembayaran |
| `/pendapatan/faktur/baru` | ⚠️ | Tombol “+ Buat Faktur” hanya Accounting (`terbitkan_faktur`) |
| `/pendapatan/jurnal` | ✅ | Sidebar; tab dan kembali dari detail |
| `/pendapatan/jurnal/[id]` | ✅ | Klik nomor jurnal di daftar/kas; link jurnal pembalik |
| `/pendapatan/ketersediaan` | ✅ | Tombol “Ketersediaan Stok” di daftar pesanan; tidak ada item sidebar |
| `/pendapatan/laporan` | ✅ | Sidebar; redirect ke `/pendapatan/laporan/penjualan` |
| `/pendapatan/laporan/kas` | ⚠️ | Tab hanya untuk `lihat_laporan_kas` (Accounting, Manajemen, Finance) |
| `/pendapatan/laporan/penjualan` | ✅ | Redirect dari `/pendapatan/laporan`; tab selalu tampil |
| `/pendapatan/laporan/piutang` | ⚠️ | Tab hanya untuk `lihat_piutang` (Accounting, Manajemen) |
| `/pendapatan/pelanggan` | ✅ | Sidebar; link dari pesanan; mode baru/edit hanya Penjualan |
| `/pendapatan/pembayaran` | ✅ | Sidebar; isi hanya Finance/Accounting/Manajemen |
| `/pendapatan/pembayaran/[nomor]` | ✅ | Klik baris pembayaran; link dari jurnal; redirect setelah catat |
| `/pendapatan/pembayaran/baru` | ⚠️ | Tombol hanya Finance (`catat_pembayaran_piutang`) |
| `/pendapatan/pengiriman` | ✅ | Sidebar; link dari form/aksi pengiriman |
| `/pendapatan/pengiriman/[nomor]` | ✅ | Klik baris; link dari faktur/jurnal; redirect setelah buat |
| `/pendapatan/pengiriman/baru` | ⚠️ | Tombol hanya Gudang/Pengiriman (`buat_pengiriman`) |
| `/pendapatan/pesanan` | ✅ | Sidebar; banyak link lintas layar |
| `/pendapatan/pesanan/[id]` | ✅ | Klik baris; edit hanya pembuat DRAFT/REVISI |
| `/pendapatan/pesanan/baru` | ⚠️ | Tombol hanya Penjualan (`buat_pesanan`) |
| `/pendapatan/piutang` | ✅ | Sidebar; link dari daftar faktur |
| `/pendapatan/retur` | ✅ | Sidebar; link dari form/aksi retur |
| `/pendapatan/retur/[nomor]` | ✅ | Klik nomor retur; link dari laporan/jurnal; redirect setelah ajukan |
| `/pendapatan/retur/baru` | ⚠️ | Tombol hanya Penjualan/Gudang/Pengiriman |

## Pengeluaran

| Route | Status | Pintu masuk utama |
|---|---|---|
| `/pengeluaran/invoice-pemasok` | ✅ | Sidebar; klik invoice; penerimaan siap ditagih; laporan sisa utang |
| `/pengeluaran/laporan/pembayaran` | ✅ | Sidebar (`lihat_laporan_kas`) |
| `/pengeluaran/laporan/pembelian` | ✅ | Sidebar (`lihat_laporan_pembelian`) |
| `/pengeluaran/laporan/sisa-utang` | ✅ | Sidebar (`lihat_invoice_pemasok`) |
| `/pengeluaran/pemasok` | ✅ | Sidebar; klik pemasok; tambah/ubah hanya Purchasing |
| `/pengeluaran/pembayaran` | ✅ | Sidebar (tanpa aksi); data hanya Finance/Accounting/Manajemen |
| `/pengeluaran/pemilihan-pemasok` | ✅ | Sidebar; klik permintaan berstatus DISETUJUI/PEMASOK_DITETAPKAN |
| `/pengeluaran/penerimaan` | ✅ | Sidebar; klik penerimaan/PO siap diterima; laporan pembelian |
| `/pengeluaran/permintaan` | ✅ | Sidebar; kartu dashboard; tombol tambah untuk Gudang/Produksi |
| `/pengeluaran/purchase-order` | ✅ | Sidebar; klik PO/permintaan siap; laporan pembelian |
| `/pengeluaran/qc` | ✅ | Sidebar; klik penerimaan di daftar QC |
| `/pengeluaran/rekonsiliasi-bank` | ✅ | Sidebar saja, Accounting |
| `/pengeluaran/retur-pemasok` | ✅ | Sidebar; klik retur/penerimaan dengan QC |

## Produksi

| Route | Status | Pintu masuk utama |
|---|---|---|
| `/produksi` | ✅ | Kartu dashboard; redirect ke `/produksi/bom-produk` |
| `/produksi/bom-produk` | ✅ | Sidebar (`lihat_bom`); redirect hub |
| `/produksi/bom-produk/versi-baru` | ✅ | Tombol “Buat BOM” di header; tombol baris untuk Produksi |
| `/produksi/hasil-produksi` | ✅ | Sidebar (tanpa aksi) |
| `/produksi/hasil-produksi/[nomorSpk]` | ✅ | Klik baris daftar hasil |
| `/produksi/hasil-produksi/[nomorSpk]/riwayat` | ⚠️ | Hanya redirect setelah simpan hasil |
| `/produksi/kartu-jam-kerja` | ✅ | Sidebar (`lihat_kartu_jam_kerja`) |
| `/produksi/laporan` | ✅ | Sidebar (`lihat_laporan_produksi`); Gudang hanya tab persediaan |
| `/produksi/pembelian-bahan` | ✅ | Tombol “Lihat status bahan” dari detail SPK |
| `/produksi/pembelian-bahan/daftar` | ✅ | Sidebar (tanpa aksi); redirect setelah pengajuan |
| `/produksi/perintah-produksi` | ✅ | Sidebar (`lihat_perintah_produksi`) |
| `/produksi/perintah-produksi/[nomorSpk]` | ✅ | Klik baris SPK dari daftar/laporan/pembelian bahan |
| `/produksi/perintah-produksi/tambah` | ⚠️ | Tombol hanya Produksi (`buat_perintah_produksi`) |
| `/produksi/biaya-hpp/[nomorSpk]` | ⚠️ | Tab “Kalkulasi HPP” di KJK; harus ada baris HPP |

## Kesimpulan

- **Pendapatan**: satu-satunya orphan adalah `/pendapatan`, tetapi route itu hanya redirect. Semua layar nyata punya entry.
- **Pengeluaran**: tidak ada orphan.
- **Produksi**: tidak ada orphan; entry kondisional memang mengikuti status/peran.

## Template link dinamis

DB lokal sekarang sudah berisi data: 3 faktur, 3 pengiriman, 3 pesanan, 24 jurnal, 3 pemasok, 3 permintaan pembelian, 3 PO, 3 penerimaan, 1 invoice pemasok, 3 SPK, 3 hasil produksi, dan 3 versi BOM. Pembayaran penjualan, retur penjualan, pembayaran pemasok, dan retur pemasok masih 0 baris.

**Penting:** nomor dokumen mengandung `/`. Di URL path, `/` harus di-encode menjadi `%2F`; URL mentah seperti `/pendapatan/faktur/FP/2025/05/0001` akan 404. Link di komponen aplikasi saat ini belum melakukan encoding — ini temuan terpisah.

Contoh nyata Pendapatan:

```text
http://localhost:3000/pendapatan/faktur/FP%2F2025%2F05%2F0001
http://localhost:3000/pendapatan/faktur/FP%2F2025%2F05%2F0002
http://localhost:3000/pendapatan/faktur/FP%2F2025%2F05%2F0003
http://localhost:3000/pendapatan/pengiriman/SJ%2F2025%2F05%2F0001
http://localhost:3000/pendapatan/pengiriman/SJ%2F2025%2F05%2F0002
http://localhost:3000/pendapatan/pengiriman/SJ%2F2025%2F05%2F0003
http://localhost:3000/pendapatan/pesanan/60183427-1598-4b19-8041-49eb4ebb2956
http://localhost:3000/pendapatan/pesanan/f935e436-3ff9-47a7-ac87-82ddf6f7df7a
http://localhost:3000/pendapatan/pesanan/0ff99cc6-2dfd-4ae6-bf9e-6ebe5d3e9a66
http://localhost:3000/pendapatan/jurnal/468e1359-7fe5-4d59-b379-6112f0afd19e
http://localhost:3000/pendapatan/jurnal/aba01058-0378-4237-82a8-8316b824bf57
http://localhost:3000/pendapatan/jurnal/79ce3cd0-90a7-44a3-81c2-c78c9d94d8cd
```

Contoh nyata Pengeluaran:

```text
http://localhost:3000/pengeluaran/pemasok?pemasok=90cc4f5b-d50a-487e-903e-a730fb896dcd
http://localhost:3000/pengeluaran/pemasok?pemasok=fb452d85-b7c0-4a16-a4ed-c1718f4f3172
http://localhost:3000/pengeluaran/pemasok?pemasok=77da7fa9-f019-4de0-a010-f56bca1ec6c5
http://localhost:3000/pengeluaran/permintaan?permintaan=e9e16b29-3ada-4fbf-907a-4ce053b55bd5
http://localhost:3000/pengeluaran/pemilihan-pemasok?permintaan=e9e16b29-3ada-4fbf-907a-4ce053b55bd5
http://localhost:3000/pengeluaran/purchase-order?po=e46e5981-05dc-4863-af83-e1ac7be5c7bb
http://localhost:3000/pengeluaran/penerimaan?penerimaan=52afa9c3-e3b2-4396-bff5-1a6fefcba850
http://localhost:3000/pengeluaran/qc?penerimaan=52afa9c3-e3b2-4396-bff5-1a6fefcba850
http://localhost:3000/pengeluaran/invoice-pemasok?invoice=74937e9f-8ae1-4bde-bb05-850dd1c3528c
http://localhost:3000/pengeluaran/rekonsiliasi-bank?periode=2025-05&rekening=f0090000-0000-4000-8000-000000000001
```

Contoh nyata Produksi:

```text
http://localhost:3000/produksi/perintah-produksi/WO%2F2025%2F05%2F0001
http://localhost:3000/produksi/perintah-produksi/WO%2F2025%2F05%2F0002
http://localhost:3000/produksi/perintah-produksi/WO%2F2025%2F05%2F0003
http://localhost:3000/produksi/hasil-produksi/WO%2F2025%2F05%2F0001
http://localhost:3000/produksi/hasil-produksi/WO%2F2025%2F05%2F0001/riwayat
http://localhost:3000/produksi/biaya-hpp/WO%2F2025%2F05%2F0001
http://localhost:3000/produksi/pembelian-bahan?spk=WO%2F2025%2F05%2F0001
http://localhost:3000/produksi/bom-produk/versi-baru?kode=DEMO2025-A-FG
http://localhost:3000/produksi/bom-produk/versi-baru?mode=new
```

Template untuk dokumen yang belum ada datanya: lihat pola di bawah.

Pendapatan:

```text
http://localhost:3000/pendapatan/faktur/<nomor>
http://localhost:3000/pendapatan/pembayaran/<nomor>
http://localhost:3000/pendapatan/pengiriman/<nomor>
http://localhost:3000/pendapatan/pesanan/<id>
http://localhost:3000/pendapatan/retur/<nomor>
http://localhost:3000/pendapatan/jurnal/<id>
```

Pengeluaran:

```text
http://localhost:3000/pengeluaran/pemasok?pemasok=<id>
http://localhost:3000/pengeluaran/permintaan?permintaan=<id>
http://localhost:3000/pengeluaran/pemilihan-pemasok?permintaan=<id>
http://localhost:3000/pengeluaran/purchase-order?po=<id>
http://localhost:3000/pengeluaran/purchase-order?permintaan=<id>
http://localhost:3000/pengeluaran/penerimaan?penerimaan=<id>
http://localhost:3000/pengeluaran/penerimaan?po=<id>
http://localhost:3000/pengeluaran/invoice-pemasok?invoice=<id>
http://localhost:3000/pengeluaran/invoice-pemasok?penerimaan=<id>
http://localhost:3000/pengeluaran/qc?penerimaan=<id>
http://localhost:3000/pengeluaran/pembayaran?bayar=<id>
http://localhost:3000/pengeluaran/retur-pemasok?retur=<id>
http://localhost:3000/pengeluaran/retur-pemasok?penerimaan=<id>
http://localhost:3000/pengeluaran/rekonsiliasi-bank?periode=<id>&rekening=<id>
```

Produksi:

```text
http://localhost:3000/produksi/perintah-produksi/<nomorSpk>
http://localhost:3000/produksi/hasil-produksi/<nomorSpk>
http://localhost:3000/produksi/hasil-produksi/<nomorSpk>/riwayat
http://localhost:3000/produksi/biaya-hpp/<nomorSpk>
http://localhost:3000/produksi/pembelian-bahan?spk=<nomorSpk>
http://localhost:3000/produksi/bom-produk/versi-baru?mode=new
http://localhost:3000/produksi/bom-produk/versi-baru?kode=<kode>
```
