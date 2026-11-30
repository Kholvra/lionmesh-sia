# 2026-11-30 — Tujuh screenshot Pengeluaran berikutnya

Foto-foto: [`screenshots/`](screenshots/) (awalan `2026-11-30-01` sampai `2026-11-30-07`).
Catatan sebelumnya: [`2026-11-30-pengeluaran-pembayaran-pemasok.md`](2026-11-30-pengeluaran-pembayaran-pemasok.md).

## Daftar foto

| # | Berkas | Halaman | Peran di sidebar | Yang terlihat |
|---|---|---|---|---|
| 1 | `2026-11-30-01-sisa-utang.png` | `/pengeluaran/laporan/sisa-utang` | Purchasing | Filter pemasok/status/per tanggal, `Tidak ada data pada filter ini.`, tiga angka Rp 0,00 |
| 2 | `2026-11-30-02-daftar-pembelian.png` | `/pengeluaran/laporan/pembelian` | Purchasing | Periode 11/01/2026–11/30/2026, `Tidak ada data pada filter ini.` |
| 3 | `2026-11-30-03-sisa-utang-status.png` | `/pengeluaran/laporan/sisa-utang` (variant filter) | Purchasing | Sama seperti #1 |
| 4 | `2026-11-30-04-pembayaran-pemasok-purchasing.png` | `/pengeluaran/pembayaran` | Purchasing | Kartu kiri sangat sempit; pesan `Peran Anda tidak memiliki akses ke pembayaran pemasok.` |
| 5 | `2026-11-30-05-retur-pemasok.png` | `/pengeluaran/retur-pemasok` | Purchasing | Dua kartu kiri sangat sempit, tabel praktis tak terbaca |
| 6 | `2026-11-30-06-daftar-pembelian-kontrol.png` | `/pengeluaran/laporan/pembelian` | Purchasing | Fokus pada kontrol tanggal, pemasok, tombol |
| 7 | `2026-11-30-07-sisa-utang-kontrol.png` | `/pengeluaran/laporan/sisa-utang` | Purchasing | Fokus pada kontrol pemasok, status, tanggal, tombol |

## Temuan 1 — layout sempit terjadi di lima layar, bukan hanya Pembayaran

Pola yang sama: grid 12 kolom punya anak langsung berupa `<div>` pembungkus tanpa `col-span-*`. `<section className="col-span-6">` di dalamnya bukan grid item, jadi `col-span-6`-nya diabaikan dan kolom kiri menyusut jadi satu kolom implisit.

| Berkas | Baris pembungkus |
|---|---|
| `src/modules/pengeluaran/pembayaran/screen.tsx` | 95 |
| `src/modules/pengeluaran/invoice/screen.tsx` | 63-64 (ada `<>` fragment di dalam grid) |
| `src/modules/pengeluaran/penerimaan/screen.tsx` | 72 |
| `src/modules/pengeluaran/purchase-order/screen.tsx` | 99 |
| `src/modules/pengeluaran/qc/retur-screen.tsx` | 63 |

Yang **tidak** bermasalah karena `<section>`-nya langsung menjadi grid item (fragment tidak membuat elemen DOM): `pemasok/screen.tsx:40`, `permintaan/screen.tsx:66`, `pemilihan/screen.tsx:106`, `qc/screen.tsx:58-205`, `rekonsiliasi/screen.tsx:118`.

Perbaikan: jadikan pembungkus sebagai grid item (`min-w-0 col-span-6`) dan hapus `col-span-6` dari section di dalamnya, atau buang pembungkus supaya section menjadi grid item langsung. Perlu verifikasi visual juga di invoice/penerimaan/PO karena kedua panel kiri bertumpuk vertikal di dalam pembungkus itu.

## Temuan 2 — pesan akses di foto #4 bukan bug data

Purchasing tidak termasuk `lihat_pembayaran_pemasok` (`src/lib/auth/permissions.ts:48`: Finance, Accounting, Manajemen). Query berhenti lebih awal (`pembayaran/queries.ts:46-48`), jadi `0 invoice` dan `0 dokumen` di foto #4 adalah efek penolakan akses. Ini sama seperti catatan sebelumnya, hanya perannya sekarang Purchasing.

Peran Purchasing **memang diizinkan** untuk `lihat_laporan_pembelian` (`permissions.ts:40`) dan `lihat_invoice_pemasok` (`permissions.ts:47`), jadi halaman laporan di foto #1–#3 tidak ditolak.

## Temuan 3 — tabel laporan kosong belum bisa disimpulkan

Teks `Tidak ada data pada filter ini.` berasal dari `laporan/components/laporan-shell.tsx:81-83`. Filter default laporan pembelian adalah bulan berjalan (`pembelian-screen.tsx:36-38`: 2026-11-01 sampai 2026-11-30), cocok dengan tanggal di foto. Dari screenshot saja tidak bisa dibedakan antara "memang belum ada invoice yang memenuhi filter" dan "ada masalah data/akses". Perlu dicek lewat query/DB sebelum menyimpulkan bug.

## Temuan 4 — kontrol filter belum memakai primitive UI global

`laporan/components/laporan-shell.tsx:12-15` mendefinisikan `INPUT` dan `TOMBOL` sendiri dengan className, lalu dipakai ulang:

- `laporan/pembelian-screen.tsx:69-83` — `<input type="date">` native untuk dari/sampai
- `laporan/pembelian-screen.tsx:90-102` — `<select>` native untuk pemasok
- `laporan/pembelian-screen.tsx:104-106` — `<button>` native untuk Tampilkan
- `laporan/sisa-utang-screen.tsx:66-78,84-96` — dua `<select>` native
- `laporan/sisa-utang-screen.tsx:102-109` — `<input type="date">` native
- `laporan/sisa-utang-screen.tsx:111-113` — `<button>` native
- `pembayaran/components/catat-form.tsx:107` — sudah pakai `Input`, tetapi tetap `type="date"` native

Primitive global yang sudah tersedia dan dipakai modul lain:

- `DatePickerField` / `DateRangePickerField` dari `@/components/ui/datepicker` (`datepicker/index.ts:24-38`). Adapter punya prop `name` dan hidden input untuk submit ISO (`datepicker/adapter.tsx:71,157,195,281`). Contoh pakai: `invoice/components/invoice-form.tsx:206`, `core/master/components/kurs-form.tsx:60`.
- `Select` / `SelectItem` dari `@/components/ui/select` (`select/index.ts:11-16`), adapter punya `name` (`select/field-adapter.ts:22,41`).
- `Button` / `buttonVariants` dari `@/components/ui/button`, sudah dipakai luas di modul lain.

Catatan sebelum mengganti: `DatePickerField` dan `Select` adalah client component (`"use client"` pada `datepicker/adapter.tsx:19`, `select/field-adapter.ts:1`), sementara layar laporan adalah server component dengan form GET. Adapter sudah menyiapkan hidden input bernama, jadi migrasi dimungkinkan, tetapi default value dan alur submit perlu diuji. `src/components/ui/**` adalah milik `FND-007` — **jangan mengubah primitive**, cukup pakai yang ada.

## Status

Catatan investigasi saja, **belum ada perubahan kode**. Temuan 1 dan 4 menyentuh cycle `PG`, jadi perbaikannya perlu item backlog dan persetujuan tech lead. Temuan 3 perlu dicek dulu sebelum dibuka sebagai issue.

## Rujukan

- `src/lib/auth/permissions.ts:40,47,48`
- `src/components/ui/README.md` — kontrak primitive bersama
- `docs/architecture/contracts/ARCH-001-batas-core-modul/contract.md` — batas modul
