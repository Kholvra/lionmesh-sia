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
size: unset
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

Pengguna yang berwenang dapat membuka tiga laporan **di layar** — Daftar pembelian, Pembayaran & pengeluaran kas, dan Sisa utang per invoice — dengan filter sesuai draf tech lead. Setiap laporan menampilkan tabel yang dapat ditelusuri ke dokumen atau baris jurnal sumbernya, tidak mengubah data, dan angka utangnya mengikuti satu rumus yang disepakati dengan `C-009`.

Format di atas adalah `[DRAFT — confirm-pending]` (Q-01). Tidak ada ekspor pada item ini (Q-02).

## Aktor

| Aktor | Peran pada item ini | Sumber |
|---|---|---|
| Purchasing | membaca Daftar pembelian (laporan 1) | `lihat_laporan_pembelian` = Purchasing, Accounting, Manajemen (`src/lib/auth/permissions.ts:40`) |
| Accounting | membaca Daftar pembelian; calon pembaca laporan 2/3 | `lihat_laporan_pembelian`; laporan 2/3 menunggu Q-05/Q-06 |
| Manajemen | membaca Daftar pembelian; calon pembaca laporan 2/3 | `lihat_laporan_pembelian`; laporan 2/3 menunggu Q-05/Q-06 |
| Finance | mengeksekusi pembayaran, tetapi belum ditetapkan sebagai pembaca laporan 2/3 | `bayar_pemasok` = Finance; tidak termasuk `lihat_laporan_pembelian` — Q-05/Q-06 |
| Sistem | memvalidasi filter, membaca lewat service core, merakit tabel | D-25, D-43 |

Aksi izin untuk laporan 2 dan 3 **belum ditetapkan**. `Decision needed` Q-05/Q-06, pemilik Pengguna + tech lead. Tidak ada aksi baru yang diciptakan di dokumen ini.

## Ringkasan (derived)

- Track PG-F pelaporan, level 10 (`docs/product/backlog.md:67`). `depends on`: `PG-008`, `PG-009`, `C-009`; semuanya `done`. Tidak ada `blocks` yang tercantum di backlog (`INT-001` tidak mencantumkan PG-011).
- `EPIC-PG` gate 4: angka PG-011 harus sama dengan jurnal core dan saldo utang di `C-009`.
- Tiga laporan operasional; saldo utang di neraca dan aging sebagai lampiran laporan keuangan tetap milik `C-009` (`backlog.md:71`).
- Semua format filter dan kolom berstatus `confirm-pending` (Q-01). Aturan yang belum punya sumber diserahkan ke Q-03–Q-13; tidak ada angka yang dihitung dari asumsi.

## Cakupan

### Termasuk

- Laporan 1 — Daftar pembelian: filter Periode + Pemasok; kolom Tanggal, Nomor PO/penerimaan, Pemasok, Item, Qty, Total (R-02).
- Laporan 2 — Pembayaran & pengeluaran kas: filter Periode + Pemasok; kolom Tanggal bayar, Nomor, Invoice ref, Nominal, Bank/metode (R-03).
- Laporan 3 — Sisa utang per invoice: filter Pemasok + Status; kolom Invoice, Jatuh tempo, Total, Terbayar, Sisa, Umur utang (R-04).
- Penelusuran setiap baris ke dokumen dan/atau baris jurnal sumber (R-07).
- Perhitungan uang dalam cents `bigint` mengikuti pola `core/ledger` C-009 (R-06).
- Daftar tampil lengkap, tidak dipotong diam-diam (R-10).

### Tidak termasuk

- Ekspor CSV/PDF, unduhan, atau cetak: tidak ada infrastruktur ekspor; menjadi scope terpisah (Q-02, D-50).
- Penulisan jurnal, perubahan saldo, perubahan status dokumen, dan tutup buku (D-43, `C-010`).
- Laporan keuangan standar buku besar, neraca saldo, laba rugi, neraca, arus kas, dan kartu persediaan (`C-009`).
- Laporan penjualan/piutang/aging pelanggan (`PD-009`) dan laporan produksi (`PR-007`).
- Pembuatan bucket aging baru atau rumus utang baru tanpa keputusan (Q-03, Q-04).

## Constraints & invariants

- Modul tidak membaca tabel modul lain secara langsung; data lewat service core (D-25). Pembacaan yang tersedia: `core/pengadaan` untuk invoice, utang, pembayaran, dan rekening bank; `core/ledger` untuk angka jurnal dan konvensi uang; `core/master` untuk pemasok/produk.
- Laporan bersifat baca-saja. Jumlah baris jurnal, saldo, status dokumen, dan status periode sebelum = sesudah dibuka (D-43).
- Angka uang memakai `moneyToCents`/`sumSigned` (`src/core/ledger/money.ts`) dan konvensi `debit-minus-credit` seperti `C-009`; tidak memakai `number` desimal untuk penjumlahan uang.
- Sumber angka `terbayar`/`sisa` dan definisi status filter belum diputuskan; melihat Q-04. Tidak boleh ada angka dari rumus yang dibuat sendiri.
- Umur utang membutuhkan tanggal acuan; draf tidak menyebutnya (Q-09).
- Periode: draf menyebut "Periode" tanpa butiran; apakah satu bulan kalender (D-50) atau rentang bebas belum diputuskan (Q-08).
- RLS dan izin berlaku sebelum query dijalankan; pengguna tanpa hak tidak melihat angka (D-33, Q-05/Q-06).
- Tidak ada ekspor (Q-02).

## Behavior / rules

### Aturan (draft `confirm-pending`, keputusan terkunci, atau `Decision needed`; lihat `00-discussion.md`)

- `R-01` `[DRAFT — confirm-pending]` Tiga laporan tampil sebagai filter + tabel. Format filter dan kolom mengikuti tabel di Konteks `00-discussion.md`. Tidak ada kontrol unduh/ekspor (Q-01, Q-02).
- `R-02` `[DRAFT — confirm-pending]` Laporan 1 menampilkan baris pembelian dengan kolom Tanggal, Nomor PO/penerimaan, Pemasok, Item, Qty, Total, difilter oleh Periode dan Pemasok. Nomor mengikuti `dokumen.nomor`; sumber qty dan total **Decision needed** Q-10; granularitas baris (PO/penerimaan/invoice/item) **Decision needed** Q-10.
- `R-03` `[DRAFT — confirm-pending]` Laporan 2 menampilkan Tanggal bayar, Nomor, Invoice ref, Nominal, Bank/metode, difilter oleh Periode dan Pemasok. Bank berasal dari `rekening_bank.nama_bank` dan `.nomor` (verified); arti "metode" **Decision needed** Q-07; satu baris per pembayaran atau per alokasi **Decision needed** Q-11; apakah kas keluar di luar pembayaran pemasok ikut **Decision needed** Q-12.
- `R-04` `[DRAFT — confirm-pending]` Laporan 3 menampilkan Invoice, Jatuh tempo, Total, Terbayar, Sisa, Umur utang, difilter oleh Pemasok dan Status. Daftar nilai Status dan apakah `LUNAS`/`DIBATALKAN` ikut **Decision needed** Q-04; tanggal acuan umur **Decision needed** Q-09.
- `R-05` Umur utang memakai rumus yang dipilih pada Q-03. Dua implementasi yang ada adalah `src/modules/pendapatan/laporan/calc.ts` dan `src/modules/pendapatan/faktur/calc.ts`; keduanya menghitung `floor((tanggalLaporan − jatuhTempo)/1 hari)` tetapi memakai nama bucket berbeda. C-009 tidak punya query aging. **Decision needed** — tidak ada bucket baru yang dibuat di sini.
- `R-06` `Terbayar`/`Sisa` memakai sumber yang dipilih pada Q-04: baik saldo jurnal kewajiban C-009 (`moneyToCents` + `sumSigned` `debit-minus-credit`, kewajiban `-neto` di `hitungNeraca`) maupun `invoice_pemasok_sisa` (`greatest(total − alokasi DIAJUKAN/DIPOSTING, 0)`). Keduanya tidak otomatis sama. Penjumlahan memakai cents `bigint`. **Decision needed**.
- `R-07` Setiap baris dapat ditelusuri ke `dokumen.nomor` dan/atau baris jurnal yang menjadi sumbernya. Tidak ada angka tanpa sumber (pola INV-02 C-009).
- `R-08` Akses laporan 1 memakai `lihat_laporan_pembelian` = Purchasing, Accounting, Manajemen (D-33). Akses laporan 2 dan 3 **Decision needed** Q-05/Q-06. Pengguna tanpa hak ditolak sebelum query.
- `R-09` Laporan tidak menulis apa pun: tidak ada jurnal, saldo, status dokumen, status periode, atau riwayat baru (D-43).
- `R-10` Tabel menampilkan seluruh baris yang lolos filter, memakai pola `readAllPages` seperti `listBarisJurnal` C-009; tidak ada pemotongan baris diam-diam.
- `R-11` Validasi filter mengikuti aturan yang diputuskan pada Q-08 (Periode), Q-13 (pemasok/status wajib atau opsional), Q-04 (nilai Status). Pesan usulan ada di tabel Validasi dan pesan.
- `R-12` Teks antarmuka di tabel Validasi dan pesan serta judul/kolom di `02-acceptance-criteria.md` adalah `[USULAN-AGEN]` dan menunggu penguncian Q-01.

### Alur utama

1. Pengguna dengan hak membuka salah satu dari tiga laporan melalui navigasi Siklus Pengeluaran / Laporan (nama halaman menunggu Q-01).
2. Pengguna mengisi filter sesuai laporan (R-02, R-03, R-04). Apakah filter wajib menunggu Q-13.
3. Sistem memvalidasi filter (R-11); bila gagal, menampilkan pesan dan tidak menjalankan query.
4. Sistem membaca data lewat service core (D-25) dan merakit angka dengan aturan R-05, R-06 setelah Q-03/Q-04 dikunci.
5. Sistem menampilkan seluruh baris yang lolos filter (R-10), dengan penelusuran sumber (R-07). Tidak ada tulisan (R-09).

### Status

Laporan tidak punya state machine; laporan dibuat saat dibuka dan bersifat baca-saja.

| Objek | Status yang dibaca | Efek pada laporan |
|---|---|---|
| Invoice (`dokumen` tipe `INVOICE_PEMASOK`) | `COCOK`, `SELISIH`, `TERCATAT`, `DIBAYAR_SEBAGIAN`, `LUNAS`, `DIBATALKAN` (`supabase/migrations/0028_pg008_invoice_pemasok.sql:15-23`) | Daftar nilai yang boleh menjadi filter Status **Decision needed** Q-04; `listUtangPemasok` saat ini hanya memasukkan `TERCATAT`/`DIBAYAR_SEBAGIAN` dengan sisa > 0 |
| Pembayaran (`dokumen` tipe `PEMBAYARAN_PEMASOK`) | `DIAJUKAN`, `DIPOSTING`, `GAGAL_TRANSFER`, `DIBATALKAN` (`supabase/migrations/0034_pg009_pembayaran_utang.sql:36-42`) | Status yang tampil di laporan 2 **Decision needed** Q-12 |
| Periode (`FND-006`) | `terbuka`, `terkunci` (`C-009`) | Laporan hanya membaca; tidak mengubah periode |

### Validasi dan pesan

Seluruh teks di bawah adalah `[USULAN-AGEN]` (Q-01); yang diikat adalah kondisi, bukan kalimat final.

| Kondisi gagal | Perilaku yang diharapkan (copy usulan) |
|---|---|
| Pengguna tanpa hak membuka laporan | Ditolak sebelum query; `Peran Anda tidak berwenang melihat laporan ini.` (Q-05/Q-06 untuk laporan 2/3) |
| Periode belum dipilih pada laporan 1 atau 2 | `Pilih periode laporan.` (bila Q-08 menetapkan periode wajib) |
| Format periode tidak sesuai aturan Q-08 | Pesan menyebut format periode yang diterima; query tidak dijalankan |
| Pemasok belum dipilih pada laporan yang mewajibkannya | `Pilih pemasok.` (bila Q-13 menetapkan wajib) |
| Status belum dipilih pada laporan 3 | `Pilih status.` (bila Q-13 menetapkan wajib) |
| Nilai Status tidak dikenal | Ditolak; pesan menyebut nilai yang diterima (daftar menunggu Q-04) |
| Tanggal acuan umur tidak tersedia | `Pilih tanggal laporan.` (bila Q-09 menetapkan field tanggal laporan) |
| Tidak ada baris yang lolos filter | Tabel kosong dengan `Tidak ada data pada filter ini.` |

## Success

- Ketiga laporan dapat dibuka oleh peran yang ditetapkan, tanpa ekspor.
- Setiap angka dapat ditelusuri ke dokumen atau baris jurnal sumbernya.
- Angka utang PG-011 sesuai dengan aturan yang diputuskan pada Q-04 dan memenuhi `EPIC-PG` gate 4.
- Membuka dan memfilter tidak mengubah data apa pun.

## Edge cases (optional)

- Satu pembayaran memiliki beberapa alokasi invoice (Q-11).
- Invoice berstatus `LUNAS` atau `DIBATALKAN` ketika filter Status dipakai (Q-04).
- Jatuh tempo sebelum tanggal acuan sehingga umur utang positif; sebaliknya belum jatuh tempo (Q-03, Q-09).
- Periode tanpa transaksi: tabel kosong, bukan error.
- Data bank placeholder dari seed PG-009 masih dipakai (`rekening_bank` "Bank Uji", nomor `0000000000`).

## Decision references (optional)

- `00-discussion.md`: Q-01–Q-13; `[DRAFT — confirm-pending]`; `[USULAN-AGEN]`.
- `docs/product/backlog.md:67,71`; `docs/product/epics/EPIC-PG.md` gate 4.
- `docs/product/policies/definition-of-ready.md`; `docs/product/policies/matriks-izin.md`.
- `src/lib/auth/permissions.ts:17,24,40,47,109`; `src/core/ledger/money.ts`; `src/core/ledger/report-queries.ts`; `src/core/ledger/report.ts`; `src/core/pengadaan/queries.ts`.
- `supabase/migrations/0014_c013_domain_pengadaan.sql`, `0025_pg005_purchase_order.sql`, `0026_pg006_penerimaan.sql`, `0028_pg008_invoice_pemasok.sql`, `0034_pg009_pembayaran_utang.sql`.
- `src/modules/pendapatan/laporan/calc.ts` dan `src/modules/pendapatan/faktur/calc.ts` (dua rumus aging yang bertentangan).

## Catatan serah terima

Requirement ini mengikat format yang **masih `confirm-pending`** dan perilaku baca-saja. Aturan yang belum punya satu sumber yang sah — umur utang (Q-03), sisa utang dan status (Q-04), izin laporan 2/3 (Q-05/Q-06), field bank/metode (Q-07), periode (Q-08), tanggal acuan (Q-09), sumber qty/total (Q-10), granularitas invoice ref (Q-11), cakupan kas (Q-12), dan filter wajib (Q-13) — sengaja dibiarkan sebagai `Decision needed`. Implementasi tidak boleh mengisi kekosongan itu dengan asumsi. Belum ada `04-design-contract.md` untuk item ini.
