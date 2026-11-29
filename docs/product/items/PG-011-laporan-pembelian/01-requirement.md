---
id: PG-011
slug: laporan-pembelian
title: Laporan pembelian, utang, dan pengeluaran kas
epic: EPIC-PG
milestone: M1
lane: active
sequence: unset
type: feature
req_status: specified
delivery_status: not_started
priority: unset
size: M
depends_on:
  - PG-008
  - PG-009
  - C-009
blocks: []
owner_role: unset
package: docs/product/items/PG-011-laporan-pembelian
---

# PG-011 — Laporan pembelian, utang, dan pengeluaran kas — Requirement

## Masalah

Siklus pengeluaran menghasilkan PO, penerimaan, invoice, dan pembayaran, tetapi tidak punya tampilan operasional yang merangkum ketiganya per pemasok dan periode. Angka yang tersedia di dokumen tidak langsung dapat ditelusuri ke angka yang ditampilkan `C-009`, padahal `EPIC-PG` gate 4 mensyaratkan keduanya sama.

## Outcome

Pengguna yang berwenang dapat membuka tiga laporan **di layar** — Daftar pembelian, Pembayaran pemasok, dan Sisa utang per invoice — tanpa ekspor. Setiap laporan menampilkan tabel yang dapat ditelusuri ke dokumen atau baris jurnal sumbernya, tidak mengubah data, dan angka utangnya mengikuti aturan yang sudah dikunci bersama `C-009` (rumus PD-009 dan `invoice_pemasok_sisa` dengan baris footer rekonsiliasi).

Format dan aturan di bawah mengikat sejak 2026-11-29: Q-01 disetujui dengan amandemen Q-07/Q-09/Q-12, dan Q-03–Q-13 dikunci oleh tech lead (lihat tabel Decisions di `00-discussion.md`). Tidak ada ekspor pada item ini (Q-02, tertutup).

## Aktor

| Aktor | Peran pada item ini | Sumber |
|---|---|---|
| Purchasing | membaca Daftar pembelian (laporan 1) dan Sisa utang per invoice (laporan 3) | `lihat_laporan_pembelian` = Purchasing, Accounting, Manajemen (`src/lib/auth/permissions.ts:40`, D-33); `lihat_invoice_pemasok` (`src/lib/auth/permissions.ts:47`, Q-06) |
| Accounting | membaca ketiga laporan | `lihat_laporan_pembelian`; `lihat_laporan_kas` = Accounting, Manajemen (`src/lib/auth/permissions.ts:17`, Q-05); `lihat_invoice_pemasok` (Q-06) |
| Manajemen | membaca ketiga laporan | `lihat_laporan_pembelian`; `lihat_laporan_kas` (Q-05); `lihat_invoice_pemasok` (Q-06) |
| Finance | membaca laporan 2 dan 3; tidak membaca laporan 1 | `lihat_laporan_kas` + Finance ditambahkan ke aksi itu saat implementasi (Q-05); `lihat_invoice_pemasok` sudah memuat Finance (Q-06); tidak termasuk `lihat_laporan_pembelian` |
| Sistem | memvalidasi filter, membaca lewat service core, merakit tabel dan baris footer rekonsiliasi | D-25, D-43, R-06 |

Aksi izin sudah ditetapkan: laporan 1 `lihat_laporan_pembelian`, laporan 2 `lihat_laporan_kas` dengan penambahan peran Finance pada matriks saat implementasi (Q-05), laporan 3 `lihat_invoice_pemasok` (Q-06). Pengguna tanpa hak ditolak sebelum query. Tidak ada aksi baru yang diciptakan di paket ini.

## Ringkasan (derived)

- Track PG-F pelaporan, level 10 (`docs/product/backlog.md:67`). `depends on`: `PG-008`, `PG-009`, `C-009`; semuanya `done`. Tidak ada `blocks` yang tercantum di backlog (`INT-001` tidak mencantumkan PG-011).
- `EPIC-PG` gate 4: angka PG-011 harus sama dengan jurnal core dan saldo utang di `C-009`; dipenuhi lewat baris footer rekonsiliasi laporan 3 (Q-04, AC-18).
- Tiga laporan operasional; saldo utang di neraca dan aging sebagai lampiran laporan keuangan tetap milik `C-009` (`backlog.md:71`).
- Semua format filter dan kolom terkunci 2026-11-29 (Q-01, Q-07–Q-13). Q-03–Q-13 closed; tidak ada `Decision needed` yang tersisa.
- Penyatuan rumus aging ke helper core dicatat sebagai tech-debt, bukan cakupan item ini (Q-03).

## Cakupan

### Termasuk

- Laporan 1 — Daftar pembelian: filter `Periode` berupa rentang tanggal bebas (default bulan berjalan) dan Pemasok opsional; kolom Tanggal, Nomor PO, Nomor Penerimaan, Pemasok, Item, Qty, Total. Satu baris per invoice pemasok; qty dan total berasal dari invoice; nomor PO/penerimaan hanya referensi; pembelian tanpa invoice tidak tampil (R-02, Q-08, Q-10, Q-13).
- Laporan 2 — Pembayaran pemasok: filter `Periode` berupa rentang tanggal bebas (default bulan berjalan) dan Pemasok opsional; kolom Tanggal bayar, Nomor, Invoice ref, Nominal, Rekening. Satu baris per pembayaran pemasok; `Invoice ref` digabung dengan koma dan dipotong disertai jumlah bila terlalu panjang (R-03, Q-08, Q-11, Q-12, Q-13).
- Laporan 3 — Sisa utang per invoice: filter Pemasok dan Status opsional serta `Per tanggal` dengan nilai awal dan batas maksimal hari ini; kolom Invoice, Jatuh tempo, Total, Terbayar, Sisa, Umur utang; ditutup baris footer rekonsiliasi terhadap saldo jurnal kewajiban `C-009` (R-04, R-06, Q-04, Q-09, Q-13).
- Status invoice pada laporan 3: default `TERCATAT` dan `DIBAYAR_SEBAGIAN`; `LUNAS` masuk bila dipilih (opt-in); `DIBATALKAN` selalu dikecualikan (Q-04).
- Umur utang memakai `hitungUmurDanBucket` dan lima bucket PD-009 di `src/modules/pendapatan/laporan/calc.ts` dengan `Per tanggal` sebagai acuan (R-05, Q-03, Q-09).
- `Terbayar`/`Sisa` per invoice dari `invoice_pemasok_sisa`; penjumlahan memakai cents `bigint` mengikuti `core/ledger` (R-06, Q-04).
- Penelusuran setiap baris ke dokumen dan/atau baris jurnal sumber (R-07).
- Daftar tampil lengkap, tidak dipotong diam-diam (R-10).

### Tidak termasuk

- Ekspor CSV/PDF, unduhan, atau cetak: tidak ada infrastruktur ekspor; menjadi scope terpisah (Q-02, D-50).
- Penulisan jurnal, perubahan saldo, perubahan status dokumen, dan tutup buku (D-43, `C-010`).
- Laporan keuangan standar buku besar, neraca saldo, laba rugi, neraca, arus kas, dan kartu persediaan (`C-009`), termasuk kas keluar lintas siklus (Q-12).
- Laporan penjualan/piutang/aging pelanggan (`PD-009`) dan laporan produksi (`PR-007`).
- Pembelian yang belum difakturkan: secara eksplisit di luar tampilan laporan 1 (Q-10).
- Field/kolom "metode" pembayaran dan rincian alokasi invoice di laporan 2: metode = item terpisah (Q-07); rincian alokasi tetap di layar PG-009 (Q-11).
- Pembuatan bucket aging baru atau helper core baru pada item ini (Q-03).

## Constraints & invariants

- Modul tidak membaca tabel modul lain secara langsung; data lewat service core (D-25). Pembacaan yang tersedia: `core/pengadaan` untuk invoice, utang, pembayaran, dan rekening bank; `core/ledger` untuk angka jurnal dan konvensi uang; `core/master` untuk pemasok/produk.
- Laporan bersifat baca-saja. Jumlah baris jurnal, saldo, status dokumen, dan status periode sebelum = sesudah dibuka (D-43).
- Angka uang memakai `moneyToCents`/`sumSigned` (`src/core/ledger/money.ts`) dan konvensi `debit-minus-credit` seperti `C-009`; tidak memakai `number` desimal untuk penjumlahan uang.
- Sumber angka `terbayar`/`sisa` per invoice adalah `invoice_pemasok_sisa` (`greatest(total − alokasi DIAJUKAN/DIPOSTING, 0)`); keselarasan dengan `C-009` dibuktikan oleh baris footer rekonsiliasi, bukan diandaikan (Q-04, AC-18).
- Umur utang memakai satu rumus PD-009 dengan lima bucket dan tanggal acuan `Per tanggal` (Q-03, Q-09).
- Filter `Periode` laporan 1/2 adalah rentang tanggal bebas dengan default bulan berjalan; bukan satu bulan kalender terkunci (Q-08). Pemasok dan Status bersifat opsional; bila kosong, semua nilai ditampilkan (Q-13).
- `Per tanggal` laporan 3 memiliki nilai awal hari ini dan tidak boleh melebihi hari ini, mengikuti pola validasi PD-009 (Q-09).
- RLS dan izin berlaku sebelum query dijalankan; pengguna tanpa hak tidak melihat angka (D-33, Q-05, Q-06).
- Tidak ada ekspor (Q-02).

## Behavior / rules

### Aturan (terkunci 2026-11-29; lihat tabel Decisions di `00-discussion.md`)

- `R-01` `[locked Q-01]` Tiga laporan tampil sebagai filter + tabel: Daftar pembelian, Pembayaran pemasok, Sisa utang per invoice. Tidak ada kontrol unduh/ekspor (Q-01, Q-02, Q-12).
- `R-02` `[locked Q-10, Q-08, Q-13]` Laporan 1 menampilkan satu baris per invoice pemasok dengan kolom Tanggal, Nomor PO, Nomor Penerimaan, Pemasok, Item, Qty, Total. Qty memakai `invoice_pemasok_item.qty`, total memakai `invoice_pemasok.total`; nomor PO/penerimaan adalah referensi dari dokumen terkait. Pembelian tanpa invoice tidak tampil. Filter: rentang tanggal (default bulan berjalan) dan Pemasok opsional.
- `R-03` `[locked Q-07, Q-11, Q-12, Q-08, Q-13]` Laporan 2 menampilkan Tanggal bayar, Nomor, Invoice ref, Nominal, Rekening, satu baris per `pembayaran_pemasok`. `Rekening` menampilkan `nama_bank · nomor` dari `rekening_bank`, tanpa klaim metode. `Invoice ref` berisi nomor invoice yang dialokasikan, digabung dengan koma dan dipotong disertai jumlah bila terlalu panjang; rincian alokasi tetap di layar PG-009. Hanya pembayaran pemasok yang tampil; kas keluar lintas siklus tetap di C-009. Filter: rentang tanggal (default bulan berjalan) dan Pemasok opsional.
- `R-04` `[locked Q-04, Q-09, Q-13]` Laporan 3 menampilkan Invoice, Jatuh tempo, Total, Terbayar, Sisa, Umur utang dan baris footer rekonsiliasi. Filter Pemasok dan Status opsional; `Per tanggal` berdefault hari ini dan dibatasi maksimal hari ini. Status invoice yang tampil: `TERCATAT` + `DIBAYAR_SEBAGIAN` secara default, `LUNAS` bila dipilih (opt-in), `DIBATALKAN` selalu dikecualikan.
- `R-05` `[locked Q-03]` Umur utang memakai `hitungUmurDanBucket` dari `src/modules/pendapatan/laporan/calc.ts` dengan lima bucket `BELUM_JATUH_TEMPO`, `1–30 Hari`, `31–60 Hari`, `61–90 Hari`, `> 90 Hari` dan `floor((Per tanggal − jatuhTempo)/1 hari)`. Helper core bersama menjadi tech-debt, bukan cakupan ini.
- `R-06` `[locked Q-04]` `Terbayar`/`Sisa` per invoice memakai `invoice_pemasok_sisa` (`greatest(total − alokasi DIAJUKAN/DIPOSTING, 0)`). Penjumlahan memakai cents `bigint` dengan `moneyToCents`/`sumSigned`. Baris footer menunjukkan total `Sisa`, saldo jurnal kewajiban C-009 untuk cakupan filter yang sama, dan `Selisih`; gate 4 terpenuhi bila `Selisih` = 0, bila tidak, footer menampilkan selisih tersebut sebagai penanda ketidaksesuaian.
- `R-07` `[locked Q-01]` Setiap baris dapat ditelusuri ke `dokumen.nomor` dan/atau baris jurnal yang menjadi sumbernya. Tidak ada angka tanpa sumber (pola INV-02 C-009).
- `R-08` `[locked Q-05, Q-06]` Akses laporan 1 memakai `lihat_laporan_pembelian` (Purchasing, Accounting, Manajemen). Laporan 2 memakai `lihat_laporan_kas` (Accounting, Manajemen; Finance ditambahkan pada matriks saat implementasi). Laporan 3 memakai `lihat_invoice_pemasok` (Accounting, Purchasing, Manajemen, Finance). Pengguna tanpa hak ditolak sebelum query.
- `R-09` `[locked Q-01]` Laporan tidak menulis apa pun: tidak ada jurnal, saldo, status dokumen, status periode, atau riwayat baru (D-43).
- `R-10` `[locked Q-01]` Tabel menampilkan seluruh baris yang lolos filter, memakai pola `readAllPages` seperti `listBarisJurnal` C-009; tidak ada pemotongan baris diam-diam. Pemotongan yang disengaja hanya berlaku pada teks `Invoice ref` menurut R-03.
- `R-11` `[locked Q-08, Q-09, Q-13, Q-04]` Validasi filter: rentang tanggal bebas dengan `dari` ≤ `sampai`; `Per tanggal` tidak melebihi hari ini; Status hanya nilai yang dikenal; Pemasok dan Status boleh kosong (= semua). Pesan ada di tabel Validasi dan pesan.
- `R-12` `[locked Q-01]` Teks antarmuka di tabel Validasi dan pesan serta judul/kolom di `02-acceptance-criteria.md` mengikat sebagai bagian dari format yang disetujui.

### Alur utama

1. Pengguna dengan hak membuka salah satu dari tiga laporan melalui navigasi Siklus Pengeluaran / Laporan (Daftar pembelian, Pembayaran pemasok, Sisa utang per invoice).
2. Pengguna mengisi atau mengosongkan filter sesuai laporan (R-02, R-03, R-04). Rentang tanggal laporan 1/2 default bulan berjalan; Pemasok/Status boleh kosong; laporan 3 memakai `Per tanggal` default hari ini (Q-08, Q-09, Q-13).
3. Sistem memvalidasi filter (R-11); bila gagal, menampilkan pesan dan tidak menjalankan query.
4. Sistem membaca data lewat service core (D-25) dan merakit angka dengan aturan R-05, R-06.
5. Sistem menampilkan seluruh baris yang lolos filter (R-10), dengan penelusuran sumber (R-07) dan baris footer rekonsiliasi pada laporan 3 (R-06). Tidak ada tulisan (R-09).

### Status

Laporan tidak punya state machine; laporan dibuat saat dibuka dan bersifat baca-saja.

| Objek | Status yang dibaca | Efek pada laporan |
|---|---|---|
| Invoice (`dokumen` tipe `INVOICE_PEMASOK`) | `COCOK`, `SELISIH`, `TERCATAT`, `DIBAYAR_SEBAGIAN`, `LUNAS`, `DIBATALKAN` (`supabase/migrations/0028_pg008_invoice_pemasok.sql:15-23`) | Default `TERCATAT` + `DIBAYAR_SEBAGIAN`; `LUNAS` opt-in; `DIBATALKAN` selalu dikecualikan (Q-04) |
| Pembayaran (`dokumen` tipe `PEMBAYARAN_PEMASOK`) | `DIAJUKAN`, `DIPOSTING`, `GAGAL_TRANSFER`, `DIBATALKAN` (`supabase/migrations/0034_pg009_pembayaran_utang.sql:36-42`) | Laporan 2 hanya membaca `pembayaran_pemasok`; tidak ada filter status baru (Q-12) |
| Periode (`FND-006`) | `terbuka`, `terkunci` (`C-009`) | Laporan hanya membaca; tidak mengubah periode |

### Validasi dan pesan

Teks di bawah adalah bagian dari format yang disetujui (`D-Q-01`); pola `Per tanggal` mengikuti PD-009 (`D-Q-09`).

| Kondisi gagal | Perilaku yang diharapkan (copy) |
|---|---|
| Pengguna tanpa hak membuka laporan | Ditolak sebelum query; `Peran Anda tidak berwenang melihat laporan ini.` (Q-05/Q-06 untuk laporan 2/3) |
| Rentang tanggal tidak valid atau `dari` > `sampai` | `Tanggal mulai tidak boleh melebihi tanggal akhir.` untuk urutan terbalik; untuk format salah, pesan menyebut format tanggal yang diterima; query tidak dijalankan (Q-08) |
| `Per tanggal` kosong atau bukan `YYYY-MM-DD` | `Pilih tanggal laporan.`; query tidak dijalankan (Q-09) |
| `Per tanggal` melebihi hari ini | `Tanggal laporan tidak boleh melebihi hari ini.` (Q-09, pola PD-009) |
| Nilai Status tidak dikenal | Ditolak; pesan menyebut nilai yang diterima: `TERCATAT`, `DIBAYAR_SEBAGIAN`, `LUNAS` (Q-04) |
| Pemasok atau Status dikosongkan | Bukan error: ditampilkan semua pemasok dan/atau semua status yang diizinkan (Q-13) |
| Rentang tanggal dikosongkan pada laporan 1/2 | Bukan error: dipakai default bulan berjalan (Q-08, Q-13) |
| Tidak ada baris yang lolos filter | Tabel kosong dengan `Tidak ada data pada filter ini.` |

## Success

- Ketiga laporan dapat dibuka oleh peran yang ditetapkan, tanpa ekspor.
- Setiap angka dapat ditelusuri ke dokumen atau baris jurnal sumbernya.
- Angka utang PG-011 sesuai dengan `invoice_pemasok_sisa`, dan baris footer rekonsiliasi memenuhi `EPIC-PG` gate 4 (`Selisih` = 0).
- Membuka dan memfilter tidak mengubah data apa pun.

## Size

`M` — tiga layar baca-saja tanpa migrasi atau penulisan data. Q-10, Q-11, dan Q-12 menetapkan satu sumber per laporan, sehingga ukuran ini masuk akal untuk satu orang dalam track PG-F.

## Edge cases (optional)

- Satu pembayaran memiliki beberapa alokasi invoice: satu baris pembayaran dengan `Invoice ref` digabung koma, dipotong + jumlah bila panjang; rincian alokasi dibuka di layar PG-009 (Q-11).
- Invoice berstatus `LUNAS` tampil hanya bila dipilih; `DIBATALKAN` tidak tampil walau dipilih (Q-04).
- Pembelian tanpa invoice tidak masuk laporan 1 meski ada PO/penerimaan (Q-10).
- Kas keluar `kas_bank` di luar pembayaran pemasok tidak masuk laporan 2 (Q-12).
- Jatuh tempo sebelum `Per tanggal` menghasilkan umur positif; sebaliknya masuk bucket `Belum Jatuh Tempo` (Q-03, Q-09).
- Periode tanpa transaksi: tabel kosong, bukan error.
- Data bank placeholder dari seed PG-009 masih dipakai (`rekening_bank` "Bank Uji", nomor `0000000000`).

## Decision references (optional)

- `00-discussion.md`: Q-01–Q-13 (semua `Closed — locked 2026-11-29`) dan tabel Decisions (jawaban tech lead verbatim).
- `docs/product/backlog.md:67,71`; `docs/product/epics/EPIC-PG.md` gate 4.
- `docs/product/policies/definition-of-ready.md`; `docs/product/policies/matriks-izin.md`.
- `src/lib/auth/permissions.ts:17,24,40,47,109`; `src/core/ledger/money.ts`; `src/core/ledger/report-queries.ts`; `src/core/ledger/report.ts`; `src/core/pengadaan/queries.ts`.
- `src/modules/pendapatan/laporan/calc.ts` (rumus dan lima bucket yang dipakai; `faktur/calc.ts` tidak dipakai).
- `supabase/migrations/0014_c013_domain_pengadaan.sql`, `0025_pg005_purchase_order.sql`, `0026_pg006_penerimaan.sql`, `0028_pg008_invoice_pemasok.sql`, `0034_pg009_pembayaran_utang.sql`.

## Catatan serah terima

Requirement ini mengikat format dan aturan yang sudah dikunci pada 2026-11-29: umur utang memakai PD-009 (Q-03), `sisa` per invoice memakai `invoice_pemasok_sisa` dengan footer rekonsiliasi C-009 (Q-04), izin laporan 2/3 memakai `lihat_laporan_kas`/`lihat_invoice_pemasok` (Q-05/Q-06), kolom `Rekening` (Q-07), rentang tanggal bebas (Q-08), `Per tanggal` (Q-09), baris per invoice dengan qty/total dari invoice (Q-10), baris per pembayaran (Q-11), cakupan pembayaran pemasok saja (Q-12), dan filter opsional (Q-13). Dua catatan implementasi: Finance ditambahkan ke `lihat_laporan_kas` pada matriks izin (Q-05), dan penyatuan rumus aging ke helper core menjadi tech-debt (Q-03). Belum ada `04-design-contract.md` untuk item ini.
