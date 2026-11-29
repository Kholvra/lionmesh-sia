# PG-011 — Laporan pembelian, utang, dan pengeluaran kas — Diskusi

## Konteks

PG-011 berada di track PG-F pelaporan, level 10, dengan `depends on`: `PG-008`, `PG-009`, `C-009` (`docs/product/backlog.md:67`). Ketiganya berstatus `done` di backlog. `EPIC-PG` gate 4 berbunyi: "Angka laporan `PG-011` sama dengan jurnal core dan saldo utang di `C-009`". `EPIC-PG` sudah mencantumkan `PG-011` di tabel cakupan PG-F, jadi tidak ada perubahan pada file epic.

Backlog (`docs/product/backlog.md:71`) memisahkan cakupan: PG-011 memiliki laporan **operasional** siklus pengeluaran (daftar pembelian per pemasok/periode, daftar pembayaran pemasok, sisa utang per invoice). Saldo utang di neraca dan aging sebagai lampiran laporan keuangan tetap milik `C-009`; tanpa PG-011, rujukan `C-009` ↔ `PG-009` tidak punya pemilik.

Tech lead menyetujui format tiga laporan di bawah sebagai **DRAFT dengan amandemen Q-07/Q-09/Q-12** (2026-11-29). Q-01–Q-13 semuanya `Closed — locked 2026-11-29`; jawaban verbatim ada di tabel Decisions. Format di bawah adalah format yang dikunci, bukan usulan lagi.

| # | Laporan (terkunci 2026-11-29) | Filter (terkunci) | Kolom (terkunci) | Status |
|---|---|---|---|---|
| 1 | Daftar pembelian | Rentang tanggal bebas (default bulan berjalan) + Pemasok (opsional) | Tanggal, nomor PO/penerimaan, pemasok, item, qty, total | `Closed — locked 2026-11-29` |
| 2 | Pembayaran pemasok | Rentang tanggal bebas (default bulan berjalan) + Pemasok (opsional) | Tanggal bayar, nomor, invoice ref, nominal, Rekening (`nama_bank · nomor`) | `Closed — locked 2026-11-29` |
| 3 | Sisa utang per invoice | Pemasok + Status (keduanya opsional) + `Per tanggal` (default dan maksimal hari ini) | Invoice, jatuh tempo, total, terbayar, sisa, umur utang; baris footer rekonsiliasi terhadap saldo jurnal `C-009` | `Closed — locked 2026-11-29` |

Keluaran adalah tiga layar filter + tabel di aplikasi. Tidak ada ekspor: tidak ada infrastruktur ekspor di repositori (pencarian UI/output gagal menemukan unduhan CSV/PDF; `PD-009` juga mencatat ekspor sebagai item terpisah, `D-50`). Ekspor menjadi cakupan terpisah (Q-02, tertutup).

## Actor / consumer

- Pembaca laporan 1: Purchasing, Accounting, Manajemen — aksi baca `lihat_laporan_pembelian` di `MATRIKS_IZIN` (`src/lib/auth/permissions.ts:40`), juga dipakai gate halaman PO dan pemilihan pemasok.
- Pembaca laporan 2: Accounting, Manajemen — `lihat_laporan_kas` (`src/lib/auth/permissions.ts:17`); Finance ditambahkan ke aksi ini saat implementasi sesuai Q-05 (perubahan matriks terjadi di implementasi, bukan di paket ini).
- Pembaca laporan 3: Accounting, Purchasing, Manajemen, Finance — `lihat_invoice_pemasok` (`src/lib/auth/permissions.ts:47`, Q-06).
- Sistem: menyusun angka dari tabel transaksi yang sudah ada dan dari aturan C-009. Laporan tidak menulis data.

## Problem

Siklus pengeluaran belum punya laporan operasional: daftar pembelian per pemasok/periode, daftar pembayaran pemasok, serta sisa utang per invoice harus dibaca satu per satu dari dokumen. Karena itu angka PG-008/PG-009 sulit ditelusuri ke angka yang ditampilkan `C-009`, padahal EPIC-PG gate 4 mensyaratkan keduanya sama.

## Desired outcome

- Tiga laporan dapat dibuka di layar dengan filter seperti tabel Konteks yang sudah dikunci.
- Setiap baris laporan dapat ditelusuri ke dokumen dan/atau baris jurnal yang menjadi sumbernya.
- Angka utang dan umur utang mengikuti rumus yang disepakati bersama `C-009`, bukan rumus baru.
- Membuka laporan tidak mengubah data apa pun.

## Known constraints

- **Sumber tabel terverifikasi** (dibaca dari migrasi, bukan dugaan):
  - `po` (`dokumen_id`, `pemasok_id`, `tanggal`), `po_item` (`produk_id`, `qty`, `harga_satuan`, `ppn_persen`, `urutan`) — `supabase/migrations/0014_c013_domain_pengadaan.sql:48-79`.
  - `penerimaan` (`dokumen_id`, `po_id`, `tanggal`), `penerimaan_item` (`qty_diterima`, `qty_lulus`) — migrasi yang sama, `:83-113`.
  - `invoice_pemasok` (`dokumen_id`, `penerimaan_id`, `pemasok_id`, `nomor_invoice`, `tanggal`, `termin_hari`, `jatuh_tempo`, `total`), `invoice_pemasok_item` (`qty`, `harga_satuan_dpp`) — `supabase/migrations/0028_pg008_invoice_pemasok.sql:45-90`.
  - `pembayaran_pemasok` (`dokumen_id`, `pemasok_id`, `rekening_bank_id`, `nominal`, `tanggal`, `bukti_transfer_path`, `jurnal_id`), `pembayaran_pemasok_alokasi` (`pembayaran_id`, `invoice_id`, `nominal`, `urutan`) — `supabase/migrations/0034_pg009_pembayaran_utang.sql:63-101`.
  - `rekening_bank` (`nama_bank`, `nomor`, `nama_pemilik`, `aktif`) — migrasi PG-009 yang sama, `:11-26`; seed placeholder `supabase/seeds/0017_pg009_rekening_bank.sql`.
  - `dokumen` (`tipe`, `nomor`, `periode`, `status`, `pembuat_id`) — `supabase/migrations/0007_dokumen_nomor_status_approval.sql:230-257`.
- **Query yang sudah ada**: `listInvoicePemasok`, `listUtangPemasok`, `listPembayaranPemasok`, `listRekeningBank` di `src/core/pengadaan/queries.ts:950-1007`, `:1200-1324`, `:1180-1198`. Fungsi SQL `invoice_pemasok_sisa(p_invoice_id)` di `supabase/migrations/0034_pg009_pembayaran_utang.sql:107-128` menghitung `greatest(total − sum(alokasi dengan status DIAJUKAN/DIPOSTING), 0)`. `listUtangPemasok` saat ini hanya memasukkan invoice `TERCATAT`/`DIBAYAR_SEBAGIAN` dengan sisa > 0 (`:1244-1250`), sejajar dengan status default hasil Q-04.
- **Rumus C-009 yang dibaca**: `src/core/ledger/report-queries.ts` (`listBarisJurnal` memakai `readAllPages`, sehingga laporan tidak boleh memotong baris secara diam-diam); `src/core/ledger/money.ts` (`moneyToCents`, `sumSigned`, uang bulat rupiah disimpan sebagai cents `bigint`); `src/core/ledger/report.ts:118-210` (`hitungBukuBesar`, `saldoNetoCents`, `hitungNeracaSaldo` memakai konvensi `debit-minus-credit`) dan `:258-331` (`hitungNeraca`, akun kewajiban memakai `-neto`).
- **Aging/utang sudah diputuskan**: C-009 tidak punya query aging. Q-03 memilih rumus PD-009 di `src/modules/pendapatan/laporan/calc.ts` (`hitungUmurDanBucket`, bucket `BELUM_JATUH_TEMPO`, `1_30`, `31_60`, `61_90`, `OVER_90`; `floor((tanggalLaporan − jatuhTempo)/1 hari)`). Penyatuan helper aging ke core dicatat sebagai tech-debt, bukan cakupan item ini. Q-04 memilih `invoice_pemasok_sisa` sebagai sumber `sisa` per invoice dan menambah baris footer rekonsiliasi terhadap saldo jurnal kewajiban C-009 (gate 4). Keduanya tetap diverifikasi di AC-18, bukan dianggap otomatis sama.
- Modul tidak boleh membaca tabel modul lain langsung (D-25); angka lintas siklus lewat service core. `src/core/pengadaan/queries.ts` sudah menyediakan pembacaan yang dipakai layar pengeluaran.
- Laporan hanya membaca (D-43). Periode C-009 adalah satu bulan kalender (D-50), tetapi filter PG-011 memakai rentang tanggal bebas dengan default bulan berjalan (Q-08) — bukan lock kalender.
- Uang disimpan `numeric(18,2)` dengan nilai bulat rupiah; C-009 menghitung dalam cents `bigint`, bukan `number` desimal (lihat `money.ts`).
- Tidak ada kolom "metode" pembayaran di `pembayaran_pemasok`; Q-07 menetapkan kolom `Rekening` berisi `nama_bank · nomor`. Menambah field metode adalah item terpisah.

## Keputusan yang sudah terkunci

| Sumber | Isi | Konsekuensi |
|---|---|---|
| `backlog.md:67` | `PG-011` level 10, `depends on` `PG-008`, `PG-009`, `C-009`, status `specified` | Dependensi semua `done`; verdict `Ready` di `03-readiness-review.md` |
| `backlog.md:71` | Laporan PG-011 bersifat operasional; saldo utang di neraca dan aging lampiran keuangan tetap `C-009` | PG-011 tidak mengambil alih laporan keuangan `C-009` |
| `EPIC-PG` gate 4 | Angka laporan `PG-011` sama dengan jurnal core dan saldo utang di `C-009` | Baris footer rekonsiliasi laporan 3 (Q-04, AC-18) |
| `D-25` | Modul tidak membaca tabel modul lain | Pakai service core, bukan query lintas modul di layar |
| `D-33` / `MATRIKS_IZIN` | `lihat_laporan_pembelian` = Purchasing, Accounting, Manajemen | Hak baca laporan 1; laporan 2/3 memakai aksi hasil Q-05/Q-06 |
| `D-43` | Laporan tidak menulis jurnal atau status dokumen | PG-011 bersifat baca-saja |
| `D-50` | Periode akuntansi satu bulan kalender; keluaran layar; ekspor terpisah | Ekspor di luar cakupan (Q-02); default rentang tanggal = bulan berjalan (Q-08) |
| `D-51(f)` | Aging memakai lima bucket umur | Lima bucket PD-009 dipakai sesuai Q-03 |
| `backlog.md:64-66,108` | `PG-008`, `PG-009`, `C-009` `done` | Tidak ada dependensi pemblokir dari sisi status |
| `readAllPages` C-009 | Daftar ditampilkan lengkap sampai habis | Tidak ada pemotongan baris diam-diam (R-10) |
| `core/ledger/money.ts` | Angka uang dihitung dalam cents `bigint` | Metode hitung, bukan rumus bisnis baru (R-06) |
| `D-25`, `core/pengadaan` | Pembacaan lewat service core yang sudah ada | `core/pengadaan`, `core/ledger`, `core/master`; bukan tabel lintas modul dari layar |
| `Q-01` (2026-11-29) | UI copy Indonesia dan validasi di `01-requirement.md` disetujui dengan amandemen Q-07/Q-09/Q-12 | Teks literal di `02-acceptance-criteria.md` mengikat |
| `Q-05` (2026-11-29) | `lihat_laporan_kas` + Finance ditambahkan ke aksi itu | Perubahan matriks izin dilakukan saat implementasi |

## Questions — semua terkunci 2026-11-29

| ID | Pertanyaan | Kenapa penting | Pemilik | Status |
|---|---|---|---|---|
| Q-01 | Apakah ketiga format draf tech lead disetujui apa adanya (filter dan kolom persis seperti tabel Konteks)? | Mengikat seluruh desain layar | Pengguna + tech lead | `Closed — locked 2026-11-29` |
| Q-02 | Ekspor CSV/PDF masuk PG-011 atau tidak? | Menentukan apakah ada output_selain_layar | Tech lead | `Closed — locked 2026-11-29` — di luar cakupan, ekspor = scope terpisah |
| Q-03 | Rumus umur utang dan bucket mana yang dipakai: PD-009 (`laporan/calc.ts`), faktur (`faktur/calc.ts`), atau rumus bersama baru di C-009? | Dua implementasi existing punya nama bucket berbeda; C-009 tidak punya aging | Pengguna + tech lead + owner C-009 | `Closed — locked 2026-11-29` |
| Q-04 | Sumber angka `terbayar`/`sisa`: jurnal akun kewajiban C-009 (`debit−kredit`, `-neto` untuk kewajiban) atau `invoice_pemasok_sisa` (`total − alokasi DIAJUKAN/DIPOSTING`)? Status invoice mana yang tampil (terminasuk `LUNAS`, `DIBATALKAN`)? | EPIC-PG gate 4 mensyaratkan angka sama dengan C-009, tetapi kedua sumber tidak otomatis sama | Tech lead + owner C-009 + Pengguna | `Closed — locked 2026-11-29` |
| Q-05 | Aksi izin untuk laporan 2 (pembayaran & pengeluaran kas): `lihat_laporan_kas` (Accounting, Manajemen), `lihat_laporan_pembelian` (Purchasing, Accounting, Manajemen), atau aksi baru? | Matriks tidak punya aksi "lihat laporan pembayaran pemasok"; Finance mengeksekusi pembayaran tetapi tidak ada di `lihat_laporan_pembelian` | Pengguna + tech lead | `Closed — locked 2026-11-29` |
| Q-06 | Aksi izin untuk laporan 3 (sisa utang per invoice): `lihat_laporan_pembelian`, `lihat_invoice_pemasok` (termasuk Finance), atau `lihat_laporan_keuangan` (termasuk Direksi)? | Ketiga aksi punya daftar peran berbeda; memilih salah satu mengubah siapa melihat angka utang | Pengguna + tech lead | `Closed — locked 2026-11-29` |
| Q-07 | Kolom "bank/metode" pada laporan 2: cukup `nama_bank · nomor` dari `rekening_bank`, atau ada "metode" lain yang belum tersimpan? | `pembayaran_pemasok` tidak punya field metode; hanya rekening dan bukti transfer | Pengguna + tech lead | `Closed — locked 2026-11-29` |
| Q-08 | Filter "Periode" berarti satu bulan kalender (D-50) atau rentang tanggal bebas? | Menentukan validasi dan cara filter tiga laporan | Pengguna + tech lead | `Closed — locked 2026-11-29` |
| Q-09 | Umur utang dihitung per tanggal berapa? Draf laporan 3 hanya punya filter pemasok + status, tanpa tanggal laporan | `hitungUmurDanBucket` membutuhkan `tanggalLaporan`; PD-009 memakai field `Tanggal Laporan` dengan batas hari ini | Pengguna + tech lead | `Closed — locked 2026-11-29` |
| Q-10 | Baris "daftar pembelian" berasal dari PO, penerimaan, atau invoice? Qty memakai `po_item.qty`, `penerimaan_item.qty_diterima`, `qty_lulus`, atau `invoice_pemasok_item.qty`; "total" memakai total PO atau `invoice_pemasok.total`? | Draf menyebut satu tabel dengan nomor PO/penerimaan, item, qty, dan total; sumber field belum ditetapkan | Pengguna + tech lead | `Closed — locked 2026-11-29` |
| Q-11 | Laporan 2 satu baris per pembayaran atau satu baris per alokasi invoice? Bagaimana invoice ref ditampilkan jika satu pembayaran mengalokasikan beberapa invoice? | `pembayaran_pemasok_alokasi` membuka relasi 1:banyak | Pengguna + tech lead | `Closed — locked 2026-11-29` |
| Q-12 | "Pengeluaran kas" pada laporan 2 hanya pembayaran pemasok (`pembayaran_pemasok`) atau seluruh kas keluar di jurnal `kas_bank` seperti arus kas C-009? | Judul laporan lebih luas dari filter pemasok; C-009 sudah punya arus kas lintas siklus | Pengguna + tech lead | `Closed — locked 2026-11-29` |
| Q-13 | Filter Pemasok (laporan 1–3) dan Status (laporan 3) bersifat wajib atau opsional? | Menentukan validasi dan apakah laporan boleh menampilkan semua pemasok sekaligus | Pengguna + tech lead | `Closed — locked 2026-11-29` |

## Decisions

Jawaban tech lead 2026-11-29 dicatat verbatim di kolom Decision; baris lama `[DRAFT — confirm-pending]` dan `[USULAN-AGEN]` disimpan sebagai riwayat dan telah disusuli oleh `D-Q-01`.

| ID | Decision | Date | Owner | Consequence |
|---|---|---|---|---|
| `D-Q-01` | APPROVE draft WITH amendments from Q-07/Q-09/Q-12. | 2026-11-29 | tech lead | Tiga format laporan dan UI copy terkunci; Q-01 ditutup; amandemen Q-07/Q-09/Q-12 berlaku |
| `D-Q-02` | Tertutup untuk item ini — **di luar cakupan**, tidak ada infrastruktur ekspor; ekspor = scope terpisah | 2026-11-29 | tech lead | Q-02 tertutup; tidak ada kontrol unduh/ekspor di PG-011 |
| `D-Q-03` | use PD-009 aging formula (`laporan/calc.ts`); unification into a core helper = recorded tech-debt, not this item. | 2026-11-29 | tech lead | `hitungUmurDanBucket` + lima bucket PD-009 dipakai; penyatuan ke core helper menjadi tech-debt, bukan cakupan |
| `D-Q-04` | per-invoice `sisa` from `invoice_pemasok_sisa`; reconciliation footer row vs C-009 journal balance (gate 4); statuses default TERCATAT+DIBAYAR_SEBAGIAN, LUNAS opt-in, DIBATALKAN always excluded. | 2026-11-29 | tech lead | `sisa` per invoice dari SQL `invoice_pemasok_sisa`; footer laporan 3 membandingkan total `Sisa` dengan saldo jurnal kewajiban C-009; status default/opt-in/excluded mengikat AC-09/AC-11/AC-18 |
| `D-Q-05` | `lihat_laporan_kas` + ADD Finance role to that action (matrix change at implementation). | 2026-11-29 | tech lead | Laporan 2 memakai `lihat_laporan_kas` (Accounting, Manajemen; Finance ditambahkan saat implementasi); matriks izin diubah di implementasi |
| `D-Q-06` | `lihat_invoice_pemasok`. | 2026-11-29 | tech lead | Laporan 3 dibaca oleh Accounting, Purchasing, Manajemen, Finance |
| `D-Q-07` | column = `nama_bank · nomor`, header renamed `Rekening` (no `metode` claim; a method field = separate item). | 2026-11-29 | tech lead | Kepala tabel laporan 2 adalah `Rekening`, bukan `Bank / Metode`; field metode tidak dibuat di item ini |
| `D-Q-08` | free date range filter (default current month), NOT calendar-month lock. | 2026-11-29 | tech lead | Filter `Periode` laporan 1/2 = rentang dua tanggal bebas; default bulan berjalan; aturan bulan kalender D-50 tidak dipakai sebagai lock |
| `D-Q-09` | ADD `Per tanggal` field (default+max = today, PD-009 pattern). | 2026-11-29 | tech lead | Laporan 3 punya field `Per tanggal` sebagai acuan umur; nilai awal dan batas maksimal hari ini; validasi mengikuti PD-009 |
| `D-Q-10` | rows per INVOICE PEMASOK (PO/penerimaan numbers as reference), qty+total from invoice; uninvoiced purchases explicitly out of view. | 2026-11-29 | tech lead | Satu baris per invoice; qty dan total dari `invoice_pemasok_item.qty` dan `invoice_pemasok.total`; nomor PO/penerimaan hanya referensi; pembelian tanpa invoice tidak tampil |
| `D-Q-11` | one row per PAYMENT; invoice refs comma-joined (truncate + count when long); allocation detail stays in PG-009 screens. | 2026-11-29 | tech lead | Satu baris per `pembayaran_pemasok`; `Invoice ref` digabung koma dan dipotong + jumlah bila panjang; rincian alokasi tetap di layar PG-009 |
| `D-Q-12` | supplier payments ONLY; report renamed `Pembayaran pemasok` (cross-cycle cash stays C-009). | 2026-11-29 | tech lead | Laporan 2 hanya `pembayaran_pemasok`; judul `Pembayaran pemasok`; kas keluar lintas siklus tetap di arus kas C-009 |
| `D-Q-13` | all filters OPTIONAL (default show all; date range defaults to current month). | 2026-11-29 | tech lead | Pemasok dan Status tanpa nilai = semua; hanya rentang tanggal yang punya default bulan berjalan; pesan wajib isi tidak dipakai |
| `[DRAFT — confirm-pending]` | Tiga format laporan seperti tabel Konteks; layar saja; tanpa ekspor | 2026-11-29 | tech lead | Q-01; dasar `01-requirement.md`, belum dikunci — **disusuli `D-Q-01`** |
| `D-25` | Data lintas siklus lewat service core | 2026-11-22 | Pengguna | Tidak ada query tabel modul lain dari layar |
| `D-33` | `lihat_laporan_pembelian` = Purchasing, Accounting, Manajemen | 2026-11-22 | Pengguna | Hak baca laporan 1; laporan 2/3 memakai hasil Q-05/Q-06 |
| `D-43` | Laporan tidak menulis jurnal/status | 2026-11-22 | Pengguna | Baca-saja |
| `D-50` | Periode satu bulan kalender; ekspor terpisah | 2026-11-22 | Pengguna | Ekspor di luar cakupan; default rentang tanggal hasil Q-08 tetap bulan berjalan |
| `D-51(f)` | Lima bucket aging | 2026-11-22 | Pengguna | Lima bucket PD-009 dipakai hasil Q-03 |
| `EPIC-PG` gate 4 | Angka PG-011 sama dengan jurnal core dan saldo utang C-009 | — | tech lead | Baris footer rekonsiliasi hasil Q-04 |
| `[USULAN-AGEN]` | UI copy Indonesia dan validasi di `01-requirement.md` | 2026-11-29 | Agen | Menunggu penguncian Pengguna/tech lead — **disetujui `D-Q-01` dengan amandemen** |

## Asumsi — dipromosikan ke keputusan 2026-11-29

Tidak ada asumsi pemblokir yang tersisa. Butir yang semula berstatus `[ASUMSI-AGEN]` kini mengikat sebagai berikut:

- `[LOCKED 2026-11-29]` Format draf dipakai sebagai dasar requirement dan disetujui dengan amandemen Q-07/Q-09/Q-12 (`D-Q-01`).
- `[LOCKED 2026-11-29]` Ketiga laporan bersifat baca-saja: membuka atau memfilter tidak menulis jurnal, saldo, status dokumen, atau konfigurasi (D-43).
- `[LOCKED 2026-11-29]` Angka uang dihitung dalam cents `bigint` dengan `moneyToCents`/`sumSigned` (`core/ledger`) — metode hitung, bukan rumus bisnis baru.
- `[LOCKED 2026-11-29]` Daftar ditampilkan lengkap sampai habis (pola `readAllPages` C-009), tanpa pemotongan baris diam-diam.
- `[LOCKED 2026-11-29]` Teks antarmuka dan pesan validasi di `01-requirement.md`/`02-acceptance-criteria.md` mengikat setelah `D-Q-01`.
- `[LOCKED 2026-11-29]` Pembacaan data memakai service core yang sudah ada (`core/pengadaan`, `core/ledger`, `core/master`), bukan tabel lintas modul dari layar (D-25).

Detail visual yang tidak mengubah perilaku tetap menjadi keputusan implementasi sesuai Definition of Ready.

## Rejected alternatives (optional)

- Ekspor CSV/PDF pada item ini: ditolak — tidak ada infrastruktur ekspor dan D-50 menempatkannya di cakupan terpisah (Q-02 tertutup).
- Membuat bucket aging baru untuk utang: ditolak — Q-03 memilih lima bucket PD-009; unifikasi core helper menjadi tech-debt.
- Menyamakan `sisa` dengan saldo jurnal 201 sebagai sumber per invoice: ditolak — Q-04 memilih `invoice_pemasok_sisa` dan menambah baris footer rekonsiliasi terhadap saldo C-009.
- Membaca tabel modul lain langsung dari layar: ditolak D-25.
- Field "metode" pembayaran pada laporan 2: ditolak — Q-07 menetapkan `Rekening` (`nama_bank · nomor`); field metode = item terpisah.
- Mengunci filter "Periode" ke satu bulan kalender: ditolak — Q-08 memilih rentang tanggal bebas dengan default bulan berjalan.
- Kas keluar lintas siklus di laporan 2: ditolak — Q-12 membatasi pada pembayaran pemasok; sisanya tetap di C-009.

## Next step

Q-01–Q-13 sudah `Closed — locked 2026-11-29` dengan jawaban tech lead verbatim di tabel Decisions. Paket ini siap untuk re-verdict `Ready`: `03-readiness-review.md` sudah dinilai ulang terhadap Definition of Ready dengan bukti terkunci. Perubahan matriks izin (Finance pada `lihat_laporan_kas`) dan tech-debt unifikasi helper aging menjadi catatan implementasi, bukan penghalang kesiapan.

## Pembaruan 2026-11-29

- Paket requirement dibuat dari draf tech lead. Format dicatat sebagai `confirm-pending`, bukan keputusan.
- Dependensi `PG-008`, `PG-009`, `C-009` dan gate fondasi `FND-001`–`FND-009` diverifikasi `done` di `backlog.md`.
- `EPIC-PG` sudah memuat `PG-011` di PG-F; tidak ada penyuntingan epic yang diperlukan.
- Pemeriksaan sumber menemukan konflik nyata pada rumus utang/aging (Q-03, Q-04), izin baca laporan 2/3 (Q-05, Q-06), dan beberapa field draf yang belum punya sumber terverifikasi (Q-07 sampai Q-13). Semua dicatat sebagai `Decision needed`, bukan diisi dengan tebakan.
- Tech lead mengunci Q-01 dan Q-03–Q-13 pada 2026-11-29; Q-02 sudah tertutup di luar cakupan. Semua 13 pertanyaan sekarang `Closed — locked 2026-11-29`; jawaban verbatim dan konsekuensinya ada di tabel Decisions.
- Asumsi pemblokir dipromosikan menjadi keputusan; `01-requirement.md` dan `02-acceptance-criteria.md` diselaraskan dengan amandemen Q-07/Q-09/Q-12 serta keputusan lainnya; `03-readiness-review.md` dinilai ulang.
