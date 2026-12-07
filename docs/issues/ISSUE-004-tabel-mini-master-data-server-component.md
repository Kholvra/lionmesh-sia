# ISSUE-004 — Tabel mini master data gagal dirender dari server component

**Status:** `open` · **Dicatat:** 2026-12-07 · **Pemilik keputusan:** tech lead
**Blocked by:** tidak ada (bisa mulai sekarang)

## Ringkasan

Tiga layar master data jatuh ke error state **"Master gagal dimuat"** begitu daftar kecilnya berisi minimal satu baris: Daftar kurs (`/pengaturan/mata-uang`), konversi satuan (`/pengaturan/satuan`), dan konversi produk (`/pengaturan/produk`). Selama daftar kosong, ketiganya tampil normal — jadi bug ini tidak terlihat sampai seseorang mengisi data.

## Akar masalah

`mini-table` dirender oleh `master-detail-panel.tsx`, yang **tidak** memakai `"use client"` sehingga berjalan sebagai server component. Markup tabelnya memakai komponen klien gabungan: `Table.Body`, `Table.Head`, `Table.Header`, `Table.Row`, `Table.Cell`, dan `TableCard.Root`.

Di server component, properti gabungan itu bukan komponen melainkan `undefined` (yang terbaca hanyalah referensi modulnya). React lalu melempar:

```text
Error: Element type is invalid: expected a string (for built-in components)
or a class/function (for composite components) but got: undefined.
```

Fungsi mini table **return lebih awal** untuk daftar kosong dan untuk state error, jadi baris kode yang bermasalah hanya dieksekusi ketika ada data. Tabel utama daftar master aman karena berkas tabelnya sudah `"use client"`.

## Bukti

Diagnostik sementara (sudah dihapus) mencetak nama komponen yang `undefined` di server log:

```text
⨯ Error: [diagnostik] undefined: TableCard.Root, Table.Header, Table.Head,
  Table.Body, Table.Row, Table.Cell
```

Reproduksi paling kecil, tanpa mengubah kode:

```text
1. Buka /pengaturan/mata-uang dengan tabel kurs kosong  -> halaman normal
2. insert into kurs (mata_uang_id, tanggal, nilai) ...   -> "Master gagal dimuat"
3. delete from kurs where ...                            -> halaman normal lagi
```

Pemindaian seluruh `src/**/*.tsx` menemukan **hanya satu** berkas server component yang merender komponen klien gabungan: `master-detail-panel.tsx`. Modul lain aman.

## Kenapa produksi terlihat normal

Seed demo tidak pernah mengisi `kurs` maupun `konversi_satuan` (tidak ada rujukannya di `scripts/db-seed-demo*`). Di deployment Vercel daftar itu kosong, jadi cabang "belum ada data" yang dirender dan error tidak pernah tersentuh. Baris kurs pertama di produksi akan menghasilkan layar yang sama rusaknya.

## Yang dibangun

Satu perbaikan utuh, bukan tiga tambalan terpisah:

1. Tabel mini master data bisa merender baris di ketiga layar.
2. Data lokal dan demo mengisi `kurs` dan `konversi_satuan`, supaya kelas bug ini tidak bisa bersembunyi di balik empty state — termasuk di Vercel.
3. Penjaga di `pnpm verify` yang gagal bila ada server component merender komponen klien gabungan lagi.

## Acceptance criteria

- [ ] Dengan minimal satu baris `kurs` dan satu baris `konversi_satuan`, `/pengaturan/mata-uang`, `/pengaturan/satuan`, dan `/pengaturan/produk` menampilkan barisnya, bukan error state.
- [ ] Error state hanya muncul untuk kegagalan data yang nyata (query gagal), bukan untuk daftar yang berisi.
- [ ] `pnpm db:seed:local` mengisi kedua daftar; `pnpm db:seed:demo:check` ikut memeriksanya; halaman Vercel demo tetap normal setelah seed.
- [ ] `pnpm verify` gagal pada contoh yang sengaja melanggar pola ini, dan hijau setelah perbaikan.
- [ ] Bukti di `05-evidence.md` memuat screenshot 1280px ketiga layar dengan baris terisi.

## Yang belum terbukti

Klaim "modul Produksi juga kena" belum terverifikasi. Pemindaian kode tidak menemukan pola yang sama di `src/modules/produksi/**`; bila gejalanya ada, penyebabnya kemungkinan lain dan perlu catatan terpisah.
