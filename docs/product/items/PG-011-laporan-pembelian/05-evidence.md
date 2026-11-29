---
item_id: PG-011
status: gates-green-pending-db-verification
date: 2026-11-29
branch: pg-011-purchase-reports
---

# PG-011 — Bukti Verifikasi dan Perintah

Gate `pnpm verify` (lint + typecheck + arch:check + test + build) sudah dijalankan
pada branch ini dan lulus (245 tes, 0 gagal). Verifikasi database/UI tetap
dijalankan orkestrator secara serial saat merge; hasilnya belum dicatat di
berkas ini. Perintah di bawah adalah prosedur ulang yang dapat dijalankan
orang lain dari akar repositori.

## Perintah otomatis

```bash
# Gate standar repositori — sudah dijalankan: pnpm verify → exit 0
pnpm lint
pnpm typecheck
pnpm arch:check
pnpm test
pnpm build

# Tes unit khusus PG-011 (filter, aging PD-009, qty, invoice ref)
node --test --experimental-strip-types src/modules/pengeluaran/laporan/calc.test.ts

# Tidak ada migrasi/seed baru pada item ini
pnpm check:migrations
```

Hasil terakhir: `pnpm verify` exit 0 — lint, typecheck, arch:check, test
(245 lulus, 0 gagal termasuk 6 tes `calc.test.ts`), dan build semuanya lulus.

## Perintah lingkungan untuk verifikasi UI/DB

```bash
pnpm db:reset
pnpm db:seed
pnpm dev --port 3000
```

Akun uji (seed): `purchasing@lionmesh.test`, `accounting@lionmesh.test`,
`manajemen@lionmesh.test`, `finance@lionmesh.test`, sandi
`lionmesh-dev-2026`. Bila kombinasi data belum ada di seed, buat lewat alur UI
PG-008/PG-009 yang sudah ada — jangan menulis tabel langsung.

Tiga rute:

| Laporan | Rute | Aksi izin |
|---|---|---|
| Daftar Pembelian | `/pengeluaran/laporan/pembelian` | `lihat_laporan_pembelian` |
| Pembayaran pemasok | `/pengeluaran/laporan/pembayaran` | `lihat_laporan_kas` (Finance ditambahkan) |
| Sisa Utang per Invoice | `/pengeluaran/laporan/sisa-utang` | `lihat_invoice_pemasok` |

## Cara membuktikan setiap AC

| AC | Cara verifikasi |
|---|---|
| AC-01 | Masuk Purchasing, buka rute 1; bandingkan judul, label `Periode`/`Pemasok`, tombol `Tampilkan`, tujuh kepala tabel, dan nilai awal tanggal (tanggal 1 sampai akhir bulan berjalan). |
| AC-02 | Filter satu pemasok + rentang; cocokkan tiap baris ke `invoice_pemasok`/`invoice_pemasok_item` dan nomor dokumen PO/penerimaan lewat `core/pengadaan`. Pastikan PO tanpa invoice tidak muncul. |
| AC-03 | Pakai rentang/pemasok tanpa data; teks `Tidak ada data pada filter ini.` tampil tanpa error. |
| AC-04 | Buka rute 2 sebagai Accounting/Finance; bandingkan judul `Pembayaran pemasok`, label, dan kepala `Tanggal Bayar`, `Nomor`, `Invoice Ref`, `Nominal`, `Rekening`; pastikan tidak ada `Metode`. |
| AC-05 | Untuk pembayaran memakai rekening seed, kolom `Rekening` harus `Bank Uji · 0000000000` (`nama_bank · nomor`, tanpa `nama_pemilik`). |
| AC-06 | Buat pembayaran dengan beberapa alokasi lewat UI PG-009; laporan 2 tetap satu baris, `Invoice Ref` digabung koma; untuk daftar panjang, teks dipotong dan diikuti `(+n)`. |
| AC-07 | Bandingkan baris laporan 2 dengan jurnal kas keluar non-pembayaran di `/laporan/arus-kas`; baris di luar `pembayaran_pemasok` tidak tampil di laporan 2. |
| AC-08 | Buka rute 3; judul, label `Pemasok`/`Status`, `Per tanggal` = hari ini dengan `max` hari ini, enam kepala tabel, dan panel footer `Rekonsiliasi C-009` tampil. |
| AC-09 | Untuk setiap invoice, hitung oracle `select public.invoice_pemasok_sisa('<invoice_id>')`; `Sisa` = oracle, `Terbayar` = `total − sisa`, keduanya cents `bigint`. |
| AC-10 | Jalankan `calc.test.ts` (kasus 0/10/45/90/121 hari); bandingkan angka + label `Belum Jatuh Tempo`, `1–30 Hari`, `31–60 Hari`, `61–90 Hari`, `> 90 Hari` pada layar dengan `hitungUmurDanBucket` PD-009. |
| AC-11 | Tanpa Status: hanya `TERCATAT` + `DIBAYAR_SEBAGIAN`; pilih `LUNAS`: invoice LUNAS ikut tampil; minta `DIBATALKAN`: ditolak dengan daftar nilai yang diterima dan tidak muncul. |
| AC-12 | Login per peran: Finance ditolak di laporan 1, hanya diizinkan laporan 2/3; peran di luar daftar melihat `Peran Anda tidak berwenang melihat laporan ini.` sebelum query. Periksa `MATRIKS_IZIN.lihat_laporan_kas`. |
| AC-13 | Telusuri ketiga halaman dan permintaan jaringan: tidak ada tombol `Ekspor`/`Unduh` maupun rute unduhan. |
| AC-14 | Hitung `count(jurnal)`, `count(detail_jurnal)`, status dokumen, status periode sebelum/sesudah membuka dan memfilter ketiga laporan; semua angka identik (query hanya `SELECT`/RPC `stable`). |
| AC-15 | Siapkan lebih dari 1000 baris invoice/pembayaran lewat alur UI; jumlah baris UI sama dengan jumlah baris yang lolos filter. `listInvoicePemasok`, `listPembayaranPemasok`, `listPenerimaan`, dan `listBarisJurnal` memakai `readAllPages`. |
| AC-16 | Kosongkan satu per satu `Pemasok`, `Status`, dan `Periode`; tidak ada pesan `Pilih pemasok.`/`Pilih status.`; semua data muncul dan rentang bulan berjalan dipakai ulang. |
| AC-17 | Ikuti tautan nomor PO/penerimaan/pembayaran/invoice pada baris; nomor sama dengan `dokumen.nomor` dan sumber dokumen/jurnal dapat dibuka. |
| AC-18 | Dengan pemasok dan `Per tanggal` yang sama, bandingkan footer `Total Sisa`, `Saldo C-009`, `Selisih = Total Sisa − Saldo C-009` terhadap saldo kewajiban `utang_usaha` C-009 untuk dokumen dalam cakupan. `Selisih = 0` memenuhi gate 4; selain itu tetap ditampilkan. |
| AC-19 | Isi `Per tanggal` dengan besok → `Tanggal laporan tidak boleh melebihi hari ini.`; isi format selain `YYYY-MM-DD` → `Pilih tanggal laporan.`; tabel tetap kosong. |
| AC-20 | Isi mulai > akhir pada laporan 1/2 → `Tanggal mulai tidak boleh melebihi tanggal akhir.`; tabel kosong tanpa angka. |

## Catatan implementasi yang diverifikasi saat review

- Sumber angka: `invoice_pemasok_sisa` lewat `core/pengadaan`
  (`getSisaInvoicePemasok`), jurnal dan konvensi cents dari `core/ledger`,
  pembacaan lain dari `core/pengadaan`, `core/pemasok`, dan `core/master`.
  Layar tidak mengquery tabel modul lain (D-25) dan tidak menulis (D-43).
- Rumus aging PD-009 direproduksi di
  `src/modules/pengeluaran/laporan/calc.ts` karena ARCH-01 melarang impor
  lintas modul; unifikasi helper core tetap tech-debt sesuai D-Q-03. Label dan
  `floor((Per tanggal − jatuh tempo)/1 hari)` identik.
- Footer laporan 3 membatasi saldo jurnal pada peran akun `utang_usaha` dan
  nomor dokumen invoice/pembayaran dalam cakupan filter, memakai konvensi
  kewajiban `-neto` C-009. Pembayaran `DIAJUKAN` mengurangi `Sisa` tanpa
  jurnal; selisih yang timbul sengaja ditampilkan, bukan disembunyikan.
- Tidak ada migrasi, seed, atau kontrol ekspor baru. Perubahan
  `MATRIKS_IZIN.lihat_laporan_kas` hanya satu baris sesuai D-Q-05.
