# Penjelasan per Siklus

> **Dokumen ini apa:** ringkasan empat siklus bisnis PT Lionmesh Prima Tbk
> berdasarkan makalah analisis tiap kelompok, lalu dipetakan ke layar dan akun
> yang benar-benar ada di aplikasi.
>
> **Dokumen ini bukan:** backlog, spesifikasi, atau keputusan bisnis. Yang
> mengikat tetap `docs/product/backlog.md`, `docs/product/decisions.md`, dan
> `items/*/02-acceptance-criteria.md`. Bila berbeda, backlog menang.
>
> **Sumber:** empat dokumen Google (lihat tautan di tiap berkas), diunduh
> 2026-12-12. Makalah sumber adalah analisis akademik, bukan spesifikasi final;
> karena itu setiap berkas memisahkan **"menurut dokumen sumber"** dari
> **"yang berlaku di aplikasi"**.

## Daftar berkas

| Siklus | Berkas | Cakupan |
|---|---|---|
| Pendapatan | [`pendapatan.md`](./pendapatan.md) | Pelanggan, pesanan, pengiriman, faktur, piutang, pembayaran, retur |
| Pengeluaran | [`pengeluaran.md`](./pengeluaran.md) | Permintaan, pemasok, PO, penerimaan, QC, invoice, pembayaran |
| Produksi | [`produksi.md`](./produksi.md) | BOM, perintah produksi, bahan, WIP, hasil produksi, HPP |
| MSDM & Penggajian | [`penggajian.md`](./penggajian.md) | Karyawan, presensi, lembur, payroll, pembayaran, jurnal |

Panduan pemakaian akun oleh peran Gudang lintas siklus ada di
[`../penggunaan-akun-gudang.md`](../penggunaan-akun-gudang.md). Panduan langkah
akun QC ada di [`../panduan-akun-qc.md`](../panduan-akun-qc.md).

## Bagaimana empat siklus saling terhubung

```text
PENGELUARAN
  permintaan -> PO -> penerimaan -> QC lulus
        |                                   |
        |                                   v
        |                         stok bahan (120)
        v
PRODUKSI
  permintaan bahan -> pemakaian (120 -> 121) -> hasil (121 -> 122)
        |
        v
PENDAPATAN
  pesanan -> pengiriman (122 -> 501 HPP) -> faktur (110/401/205)
        -> pembayaran (102/110)
        |
        v
PENGGAJIAN
  presensi -> payroll -> akrual (601/701/211/212/210) -> bayar (210/102)
```

- **Pengeluaran** mengisi persediaan bahan baku.
- **Produksi** mengubah bahan menjadi barang jadi dan menyerap tenaga kerja.
- **Pendapatan** mengeluarkan barang jadi dan menagih pelanggan.
- **Penggajian** membebankan tenaga kerja ke produksi (601) dan administrasi
  (701), lalu membayar kewajiban.

## Aktor yang muncul di lebih dari satu siklus

| Aktor | Pendapatan | Pengeluaran | Produksi | Penggajian |
|---|---|---|---|---|
| Gudang | Cek stok, pengiriman | Permintaan, penerimaan, QC, retur | Cek stok, keluarkan bahan, terima barang jadi | - |
| Purchasing | - | Verifikasi permintaan, PO | Verifikasi permintaan bahan, PO | - |
| Manajemen | Pantau laporan | Setujui permintaan | Setujui pembelian bahan | - |
| QC | - | Periksa bahan | Periksa hasil produksi | - |
| Accounting | Piutang, jurnal, laporan | Invoice, utang, jurnal, laporan | Biaya produksi, HPP | Jurnal payroll, laporan |
| Finance | - | Bayar pemasok | - | Verifikasi dana, bayar gaji |
| HR | - | - | - | Data karyawan, rekap, draf payroll |
| Direksi | - | - | - | Setujui pencairan gaji |

## Cara membaca tiap berkas

1. **Aktor** dan **subproses** berasal dari makalah sumber.
2. **Layar aplikasi** adalah rute yang ada di `src/app/(app)/`.
3. **Akun & jurnal** adalah COA yang berlaku (`supabase/seeds/0011_fnd_006_coa.sql`
   dan migrasi terkait), bukan usulan.
4. **Catatan selisih** menandai hal yang ada di makalah tetapi belum ada di
   aplikasi, atau sebaliknya. Bagian ini bukan pekerjaan yang sudah disetujui.
