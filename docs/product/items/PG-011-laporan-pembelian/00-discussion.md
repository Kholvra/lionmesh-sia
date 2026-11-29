# PG-011 — Laporan pembelian, utang, dan pengeluaran kas — Diskusi

## Konteks

PG-011 berada di track PG-F pelaporan, level 10, dengan `depends on`: `PG-008`, `PG-009`, `C-009` (`docs/product/backlog.md:67`). Ketiganya berstatus `done` di backlog. `EPIC-PG` gate 4 berbunyi: "Angka laporan `PG-011` sama dengan jurnal core dan saldo utang di `C-009`". `EPIC-PG` sudah mencantumkan `PG-011` di tabel cakupan PG-F, jadi tidak ada perubahan pada file epic.

Backlog (`docs/product/backlog.md:71`) memisahkan cakupan: PG-011 memiliki laporan **operasional** siklus pengeluaran (daftar pembelian per pemasok/periode, daftar pembayaran dan pengeluaran kas, sisa utang per invoice). Saldo utang di neraca dan aging sebagai lampiran laporan keuangan tetap milik `C-009`; tanpa PG-011, rujukan `C-009` ↔ `PG-009` tidak punya pemilik.

Tech lead telah menyetujui format tiga laporan di bawah sebagai **DRAFT**. Status seluruh format: `confirm-pending` — draf ini dicatat sebagai usulan, bukan keputusan terkunci, dan tidak boleh diperluas dengan aturan bisnis baru.

| # | Laporan (draft) | Filter (draft) | Kolom (draft) | Status |
|---|---|---|---|---|
| 1 | Daftar pembelian | Periode + pemasok | Tanggal, nomor PO/penerimaan, pemasok, item, qty, total | `confirm-pending` |
| 2 | Pembayaran & pengeluaran kas | Periode + pemasok | Tanggal bayar, nomor, invoice ref, nominal, bank/metode | `confirm-pending` |
| 3 | Sisa utang per invoice | Pemasok + status | Invoice, jatuh tempo, total, terbayar, sisa, umur utang | `confirm-pending` |

Keluaran adalah tiga layar filter + tabel di aplikasi. Tidak ada ekspor: tidak ada infrastruktur ekspor di repositori (pencarian UI/output gagal menemukan unduhan CSV/PDF; `PD-009` juga mencatat ekspor sebagai item terpisah, `D-50`). Ekspor menjadi cakupan terpisah (lihat Q-02).

## Actor / consumer

- Pembaca laporan 1: Purchasing, Accounting, Manajemen — aksi baca `lihat_laporan_pembelian` di `MATRIKS_IZIN` (`src/lib/auth/permissions.ts:40`), juga dipakai gate halaman PO dan pemilihan pemasok.
- Pembaca laporan 2 dan 3: **belum ditetapkan**. Matriks punya kandidat yang tidak saling cocok (`lihat_laporan_kas`, `lihat_laporan_pembelian`, `lihat_invoice_pemasok`, `lihat_laporan_keuangan`); lihat Q-05 dan Q-06.
- Sistem: menyusun angka dari tabel transaksi yang sudah ada dan dari aturan C-009. Laporan tidak menulis data.

## Problem

Siklus pengeluaran belum punya laporan operasional: daftar pembelian per pemasok/periode, daftar pembayaran dan pengeluaran kas, serta sisa utang per invoice harus dibaca satu per satu dari dokumen. Karena itu angka PG-008/PG-009 sulit ditelusuri ke angka yang ditampilkan `C-009`, padahal EPIC-PG gate 4 mensyaratkan keduanya sama.

## Desired outcome

- Tiga laporan dapat dibuka di layar dengan filter sesuai draf yang `confirm-pending`.
- Setiap baris laporan dapat ditelusuri ke dokumen dan/atau baris jurnal yang menjadi sumbernya.
- Angka utang dan umur utang mengikuti satu rumus yang disepakati bersama `C-009`, bukan rumus baru.
- Membuka laporan tidak mengubah data apa pun.

## Known constraints

- **Sumber tabel terverifikasi** (dibaca dari migrasi, bukan dugaan):
  - `po` (`dokumen_id`, `pemasok_id`, `tanggal`), `po_item` (`produk_id`, `qty`, `harga_satuan`, `ppn_persen`, `urutan`) — `supabase/migrations/0014_c013_domain_pengadaan.sql:48-79`.
  - `penerimaan` (`dokumen_id`, `po_id`, `tanggal`), `penerimaan_item` (`qty_diterima`, `qty_lulus`) — migrasi yang sama, `:83-113`.
  - `invoice_pemasok` (`dokumen_id`, `penerimaan_id`, `pemasok_id`, `nomor_invoice`, `tanggal`, `termin_hari`, `jatuh_tempo`, `total`), `invoice_pemasok_item` (`qty`, `harga_satuan_dpp`) — `supabase/migrations/0028_pg008_invoice_pemasok.sql:45-90`.
  - `pembayaran_pemasok` (`dokumen_id`, `pemasok_id`, `rekening_bank_id`, `nominal`, `tanggal`, `bukti_transfer_path`, `jurnal_id`), `pembayaran_pemasok_alokasi` (`pembayaran_id`, `invoice_id`, `nominal`, `urutan`) — `supabase/migrations/0034_pg009_pembayaran_utang.sql:63-101`.
  - `rekening_bank` (`nama_bank`, `nomor`, `nama_pemilik`, `aktif`) — migrasi PG-009 yang sama, `:11-26`; seed placeholder `supabase/seeds/0017_pg009_rekening_bank.sql`.
  - `dokumen` (`tipe`, `nomor`, `periode`, `status`, `pembuat_id`) — `supabase/migrations/0007_dokumen_nomor_status_approval.sql:230-257`.
- **Query yang sudah ada**: `listInvoicePemasok`, `listUtangPemasok`, `listPembayaranPemasok`, `listRekeningBank` di `src/core/pengadaan/queries.ts:950-1007`, `:1200-1324`, `:1180-1198`. Fungsi SQL `invoice_pemasok_sisa(p_invoice_id)` di `supabase/migrations/0034_pg009_pembayaran_utang.sql:107-128` menghitung `greatest(total − sum(alokasi dengan status DIAJUKAN/DIPOSTING), 0)`. `listUtangPemasok` hanya memasukkan invoice `TERCATAT`/`DIBAYAR_SEBAGIAN` dengan sisa > 0 (`:1244-1250`).
- **Rumus C-009 yang dibaca**: `src/core/ledger/report-queries.ts` (`listBarisJurnal` memakai `readAllPages`, sehingga laporan tidak boleh memotong baris secara diam-diam); `src/core/ledger/money.ts` (`moneyToCents`, `sumSigned`, uang bulat rupiah disimpan sebagai cents `bigint`); `src/core/ledger/report.ts:118-210` (`hitungBukuBesar`, `saldoNetoCents`, `hitungNeracaSaldo` memakai konvensi `debit-minus-credit`) dan `:258-331` (`hitungNeraca`, akun kewajiban memakai `-neto`).
- **Konflik aging/utang**: C-009 tidak punya query aging utang. Rumus umur ada di dua tempat dengan nama bucket berbeda: `src/modules/pendapatan/laporan/calc.ts:8-45` (PD-009: `BELUM_JATUH_TEMPO`, `OVER_90`) dan `src/modules/pendapatan/faktur/calc.ts:2-14,78-99` (`belum_jatuh_tempo`, `lebih_90`). Keduanya memakai `floor((tanggalLaporan − jatuhTempo)/1 hari)`. Sumber utang C-009 adalah jurnal akun kewajiban, sedangkan `invoice_pemasok_sisa` adalah `total invoice − alokasi pembayaran`. Keduanya tidak otomatis sama. Lihat Q-03 dan Q-04 — **Decision needed**, rumus tidak diciptakan di dokumen ini.
- Modul tidak boleh membaca tabel modul lain langsung (D-25); angka lintas siklus lewat service core. `src/core/pengadaan/queries.ts` sudah menyediakan pembacaan yang dipakai layar pengeluaran.
- Laporan hanya membaca (D-43). Periode C-009 adalah satu bulan kalender (D-50); apakah filter "Periode" PG-011 mengikuti aturan yang sama belum diputuskan (Q-08).
- Uang disimpan `numeric(18,2)` dengan nilai bulat rupiah; C-009 menghitung dalam cents `bigint`, bukan `number` desimal (lihat `money.ts`).
- Tidak ada kolom "metode" pembayaran di `pembayaran_pemasok`; yang ada adalah rekening tujuan dan bukti transfer (Q-07).

## Keputusan yang sudah terkunci

| Sumber | Isi | Konsekuensi |
|---|---|---|
| `backlog.md:67` | `PG-011` level 10, `depends on` `PG-008`, `PG-009`, `C-009`, status `idea` | Dependensi semua `done`; status item belum `ready` |
| `backlog.md:71` | Laporan PG-011 bersifat operasional; saldo utang di neraca dan aging lampiran keuangan tetap `C-009` | PG-011 tidak mengambil alih laporan keuangan `C-009` |
| `EPIC-PG` gate 4 | Angka laporan `PG-011` sama dengan jurnal core dan saldo utang di `C-009` | Rumus utang wajib selaras dengan C-009 (Q-04) |
| `D-25` | Modul tidak membaca tabel modul lain | Pakai service core, bukan query lintas modul di layar |
| `D-33` / `MATRIKS_IZIN` | `lihat_laporan_pembelian` = Purchasing, Accounting, Manajemen | Hak baca laporan 1; laporan 2/3 belum punya aksi yang pasti |
| `D-43` | Laporan tidak menulis jurnal atau status dokumen | PG-011 bersifat baca-saja |
| `D-50` | Periode akuntansi satu bulan kalender; keluaran layar; ekspor terpisah | Dasar Q-08 dan alasan ekspor di luar cakupan |
| `D-51(f)` | Aging memakai lima bucket umur | Harus diputuskan bucket mana yang dipakai PG-011 (Q-03) |
| `backlog.md:64-66,108` | `PG-008`, `PG-009`, `C-009` `done` | Tidak ada dependensi pemblokir dari sisi status |

## Open questions

| ID | Pertanyaan | Kenapa penting | Pemilik | Status |
|---|---|---|---|---|
| Q-01 | Apakah ketiga format draf tech lead disetujui apa adanya (filter dan kolom persis seperti tabel Konteks)? | Mengikat seluruh desain layar | Pengguna + tech lead | `confirm-pending` — draf disetujui sebagai usulan, belum dikunci |
| Q-02 | Ekspor CSV/PDF masuk PG-011 atau tidak? | Menentukan apakah ada output_selain_layar | Tech lead | Tertutup untuk item ini — **di luar cakupan**, tidak ada infrastruktur ekspor; ekspor = scope terpisah |
| Q-03 | Rumus umur utang dan bucket mana yang dipakai: PD-009 (`laporan/calc.ts`), faktur (`faktur/calc.ts`), atau rumus bersama baru di C-009? | Dua implementasi existing punya nama bucket berbeda; C-009 tidak punya aging | Pengguna + tech lead + owner C-009 | **Terbuka — Decision needed** |
| Q-04 | Sumber angka `terbayar`/`sisa`: jurnal akun kewajiban C-009 (`debit−kredit`, `-neto` untuk kewajiban) atau `invoice_pemasok_sisa` (`total − alokasi DIAJUKAN/DIPOSTING`)? Status invoice mana yang tampil (terminasuk `LUNAS`, `DIBATALKAN`)? | EPIC-PG gate 4 mensyaratkan angka sama dengan C-009, tetapi kedua sumber tidak otomatis sama | Tech lead + owner C-009 + Pengguna | **Terbuka — Decision needed** |
| Q-05 | Aksi izin untuk laporan 2 (pembayaran & pengeluaran kas): `lihat_laporan_kas` (Accounting, Manajemen), `lihat_laporan_pembelian` (Purchasing, Accounting, Manajemen), atau aksi baru? | Matriks tidak punya aksi "lihat laporan pembayaran pemasok"; Finance mengeksekusi pembayaran tetapi tidak ada di `lihat_laporan_pembelian` | Pengguna + tech lead | **Terbuka — Decision needed** |
| Q-06 | Aksi izin untuk laporan 3 (sisa utang per invoice): `lihat_laporan_pembelian`, `lihat_invoice_pemasok` (termasuk Finance), atau `lihat_laporan_keuangan` (termasuk Direksi)? | Ketiga aksi punya daftar peran berbeda; memilih salah satu mengubah siapa melihat angka utang | Pengguna + tech lead | **Terbuka — Decision needed** |
| Q-07 | Kolom "bank/metode" pada laporan 2: cukup `nama_bank · nomor` dari `rekening_bank`, atau ada "metode" lain yang belum tersimpan? | `pembayaran_pemasok` tidak punya field metode; hanya rekening dan bukti transfer | Pengguna + tech lead | **Terbuka — Decision needed** |
| Q-08 | Filter "Periode" berarti satu bulan kalender (D-50) atau rentang tanggal bebas? | Menentukan validasi dan cara filter tiga laporan | Pengguna + tech lead | **Terbuka — Decision needed** |
| Q-09 | Umur utang dihitung per tanggal berapa? Draf laporan 3 hanya punya filter pemasok + status, tanpa tanggal laporan | `hitungUmurDanBucket` membutuhkan `tanggalLaporan`; PD-009 memakai field `Tanggal Laporan` dengan batas hari ini | Pengguna + tech lead | **Terbuka — Decision needed** |
| Q-10 | Baris "daftar pembelian" berasal dari PO, penerimaan, atau invoice? Qty memakai `po_item.qty`, `penerimaan_item.qty_diterima`, `qty_lulus`, atau `invoice_pemasok_item.qty`; "total" memakai total PO atau `invoice_pemasok.total`? | Draf menyebut satu tabel dengan nomor PO/penerimaan, item, qty, dan total; sumber field belum ditetapkan | Pengguna + tech lead | **Terbuka — Decision needed** |
| Q-11 | Laporan 2 satu baris per pembayaran atau satu baris per alokasi invoice? Bagaimana invoice ref ditampilkan jika satu pembayaran mengalokasikan beberapa invoice? | `pembayaran_pemasok_alokasi` membuka relasi 1:banyak | Pengguna + tech lead | **Terbuka — Decision needed** |
| Q-12 | "Pengeluaran kas" pada laporan 2 hanya pembayaran pemasok (`pembayaran_pemasok`) atau seluruh kas keluar di jurnal `kas_bank` seperti arus kas C-009? | Judul laporan lebih luas dari filter pemasok; C-009 sudah punya arus kas lintas siklus | Pengguna + tech lead | **Terbuka — Decision needed** |
| Q-13 | Filter Pemasok (laporan 1–3) dan Status (laporan 3) bersifat wajib atau opsional? | Menentukan validasi dan apakah laporan boleh menampilkan semua pemasok sekaligus | Pengguna + tech lead | **Terbuka — Decision needed** |

## Decisions

| ID | Decision | Date | Owner | Consequence |
|---|---|---|---|---|
| `[DRAFT — confirm-pending]` | Tiga format laporan seperti tabel Konteks; layar saja; tanpa ekspor | 2026-11-29 | tech lead | Q-01; dasar `01-requirement.md`, belum dikunci |
| `D-25` | Data lintas siklus lewat service core | 2026-11-22 | Pengguna | Tidak ada query tabel modul lain dari layar |
| `D-33` | `lihat_laporan_pembelian` = Purchasing, Accounting, Manajemen | 2026-11-22 | Pengguna | Q-05, Q-06 |
| `D-43` | Laporan tidak menulis jurnal/status | 2026-11-22 | Pengguna | Baca-saja |
| `D-50` | Periode satu bulan kalender; ekspor terpisah | 2026-11-22 | Pengguna | Q-02, Q-08 |
| `D-51(f)` | Lima bucket aging | 2026-11-22 | Pengguna | Q-03 |
| `EPIC-PG` gate 4 | Angka PG-011 sama dengan jurnal core dan saldo utang C-009 | — | tech lead | Q-04 |
| `[USULAN-AGEN]` | UI copy Indonesia dan validasi di `01-requirement.md` | 2026-11-29 | Agen | Menunggu penguncian Pengguna/tech lead |

## Assumptions (agent-proposed)

Semua poin di bawah adalah **asumsi agen**, bukan keputusan:

- `[ASUMSI-AGEN]` Format draf dipakai sebagai dasar penulisan requirement, tetapi tetap `confirm-pending` (Q-01).
- `[ASUMSI-AGEN]` Ketiga laporan bersifat baca-saja: membuka atau memfilter tidak menulis jurnal, saldo, status dokumen, atau konfigurasi (D-43).
- `[ASUMSI-AGEN]` Semua angka uang dihitung dalam cents `bigint` dengan bantuan `core/ledger` (`moneyToCents`, `sumSigned`), bukan `number` desimal — mengikuti C-009. Ini adalah metode hitung, bukan rumus bisnis baru.
- `[ASUMSI-AGEN]` Daftar ditampilkan lengkap sampai habis (pola `readAllPages` C-009), tanpa pemotongan baris diam-diam.
- `[ASUMSI-AGEN]` Teks antarmuka yang diuji secara literal di `02-acceptance-criteria.md` adalah usulan; implementasi boleh mengubah kalimat hanya setelah Q-01 dikunci.
- `[ASUMSI-AGEN]` Pembacaan data memakai service core yang sudah ada (`core/pengadaan`, `core/ledger`, `core/master`), bukan tabel lintas modul dari layar. Service final untuk laporan 2/3 mengikuti Q-04/Q-12.

## Rejected alternatives (optional)

- Ekspor CSV/PDF pada item ini: ditolak — tidak ada infrastruktur ekspor dan D-50 menempatkannya di cakupan terpisah (Q-02).
- Membuat bucket aging baru untuk utang tanpa keputusan: ditolak — dua implementasi existing sudah berbeda (Q-03).
- Menyamakan `sisa` dengan saldo jurnal 201 tanpa keputusan: ditolak — `invoice_pemasok_sisa` memakai alokasi berstatus `DIAJUKAN`, yang belum tentu sejajar dengan jurnal yang diposting (Q-04).
- Layar membaca tabel modul lain langsung: ditolak D-25.

## Next step

Kunci Q-03 sampai Q-13 oleh pemiliknya, lalu kunci Q-01 (format dan UI copy). Setelah itu `03-readiness-review.md` dapat dinilai ulang. Sampai keputusan itu ada, paket ini **tidak** boleh dinyatakan `Ready`.

## Pembaruan 2026-11-29

- Paket requirement dibuat dari draf tech lead. Format dicatat sebagai `confirm-pending`, bukan keputusan.
- Dependensi `PG-008`, `PG-009`, `C-009` dan gate fondasi `FND-001`–`FND-009` diverifikasi `done` di `backlog.md`.
- `EPIC-PG` sudah memuat `PG-011` di PG-F; tidak ada penyuntingan epic yang diperlukan.
- Pemeriksaan sumber menemukan konflik nyata pada rumus utang/aging (Q-03, Q-04), izin baca laporan 2/3 (Q-05, Q-06), dan beberapa field draf yang belum punya sumber terverifikasi (Q-07 sampai Q-13). Semua dicatat sebagai `Decision needed`, bukan diisi dengan tebakan.
