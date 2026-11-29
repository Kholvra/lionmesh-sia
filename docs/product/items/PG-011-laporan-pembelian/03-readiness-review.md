# PG-011 — Laporan pembelian, utang, dan pengeluaran kas — Readiness Review

## Checklist Definition of Ready

| # | Kriteria | Status | Catatan |
|---|---|---|---|
| 1 | Outcome sebagai perilaku terlihat | lolos | `01-requirement.md` Outcome: tiga laporan di layar dengan filter + tabel, baca-saja, dapat ditelusuri ke sumber. Format masih `confirm-pending` (Q-01). |
| 2 | Aktor dan izin jelas | belum lolos | Laporan 1: `lihat_laporan_pembelian` = Purchasing, Accounting, Manajemen (D-33). Laporan 2/3 tidak punya aksi yang pasti — Q-05/Q-06, `Decision needed`. |
| 3 | Status dan transisi eksplisit; jalur gagal juga | belum lolos | Laporan tidak punya state machine, tetapi daftar nilai Status untuk laporan 3 belum diputuskan (Q-04) dan aturan wajib filter belum diputuskan (Q-13). Jalur gagal tercantum di tabel Validasi, tapi isinya menunggu keputusan. |
| 4 | Validasi punya pesan yang bisa dibaca | belum lolos | Pesan usulan tersedia (`Pilih periode laporan.`, `Pilih pemasok.`, `Pilih status.`, `Tidak ada data pada filter ini.`), tetapi field wajib dan daftar Status bergantung Q-08/Q-13/Q-04. |
| 5 | Acceptance criteria dapat dibuktikan | belum lolos | 18 AC tersedia; `AC-09`, `AC-10`, `AC-11`, `AC-18` bertanda `terkunci Q-03/Q-04/Q-09` dan belum bisa dijalankan sampai rumus/sumber diputuskan. |
| 6 | Semua `depends on` berstatus `done` | lolos | `PG-008`, `PG-009`, `C-009` `done` (`docs/product/backlog.md:64-66,108`). |
| 7 | Tidak ada pertanyaan pemblokir terbuka | belum lolos | 13 pertanyaan: Q-02 tertutup; Q-01 `confirm-pending`; Q-03–Q-13 terbuka dengan status `Decision needed`. |
| 8 | Gate fondasi terpenuhi | lolos | `FND-001`–`FND-009` `done` (`backlog.md:27-37`). |
| 9 | Ukuran masuk akal untuk satu orang | belum lolos | Ukuran M adalah usulan agen; cakupan belum tetap sampai Q-10, Q-11, Q-12, dan Q-13 dikunci. |

Pemeriksaan bersyarat:

| Kondisi | Kriteria | Status | Catatan |
|---|---|---|---|
| Menyentuh uang | akun debit/kredit dan sumber angka disebut | belum lolos | Sumber `Terbayar`/`Sisa` bentrok: saldo jurnal kewajiban C-009 (`debit−kredit`, kewajiban `-neto`) vs `invoice_pemasok_sisa` (alokasi `DIAJUKAN`/`DIPOSTING`). Q-04, `Decision needed`. |
| Mengubah stok | arah mutasi dan efek ke `saldo_stok` disebut | lolos | Tidak berlaku: laporan tidak menulis stok. Q-10 hanya mengatur sumber qty yang ditampilkan. |
| Menyentuh status dokumen | siapa yang boleh mengubah, dan jejak apa | belum lolos | Laporan tidak mengubah status, tetapi daftar Status yang bisa difilter belum diputuskan (Q-04). |
| Melintasi modul | service core yang dipakai disebut | lolos | `core/pengadaan` (invoice, utang, pembayaran, rekening bank), `core/ledger` (konvensi uang dan angka jurnal C-009), `core/master` (pemasok/produk). D-25 dipatuhi. Cakupan laporan 2 masih menunggu Q-12. |
| Data pribadi | field dan pembaca disebut | belum lolos | `rekening_bank` memuat `nama_pemilik` dan `nomor`; draft kolom "Bank / Metode" belum menetapkan field mana yang tampil (Q-07) dan pembaca laporan 2/3 belum ditetapkan (Q-05/Q-06). |

## Verdict

`Needs decision`

Alasan: dependensi dan gate fondasi sudah terpenuhi, tetapi ada sebelas keputusan terbuka (Q-03–Q-13) plus format yang masih `confirm-pending` (Q-01). Konflik nyata ditemukan pada rumus utang/aging (Q-03/Q-04), izin baca laporan 2/3 (Q-05/Q-06), dan field yang tidak punya sumber tunggal (Q-07–Q-13). Menyatakan `Ready` berarti mengarang aturan bisnis yang harusnya diputuskan Pengguna, tech lead, dan owner C-009. Ekspor sudah tertutup di luar cakupan (Q-02) dan bukan pemblokir.

## Blockers / decisions needed

| Jenis | Item | Pemilik |
|---|---|---|
| Format | Q-01 — kunci tiga format filter/kolom dan UI copy; status saat ini `confirm-pending` | Pengguna + tech lead |
| Rumus | Q-03 — rumus umur utang dan bucket: PD-009 vs faktur vs C-009 bersama | Pengguna + tech lead + owner C-009 |
| Rumus | Q-04 — sumber `Terbayar`/`Sisa`, status invoice yang tampil, dan keselarasan dengan neraca C-009 | Tech lead + owner C-009 + Pengguna |
| Izin | Q-05 — aksi baca laporan 2 (pembayaran & pengeluaran kas) | Pengguna + tech lead |
| Izin | Q-06 — aksi baca laporan 3 (sisa utang per invoice) | Pengguna + tech lead |
| Field | Q-07 — arti kolom "bank/metode"; field metode tidak ada di `pembayaran_pemasok` | Pengguna + tech lead |
| Filter | Q-08 — Periode = satu bulan kalender (D-50) atau rentang bebas | Pengguna + tech lead |
| Filter | Q-09 — tanggal acuan untuk `Umur Utang` | Pengguna + tech lead |
| Sumber data | Q-10 — baris, qty, dan total pada Daftar pembelian | Pengguna + tech lead |
| Sumber data | Q-11 — granularitas baris dan tampilan Invoice Ref untuk banyak alokasi | Pengguna + tech lead |
| Cakupan | Q-12 — laporan 2 hanya pembayaran pemasok atau seluruh kas keluar `kas_bank` | Pengguna + tech lead |
| Validasi | Q-13 — filter Pemasok/Status wajib atau opsional | Pengguna + tech lead |

Q-02 (ekspor) tertutup: di luar cakupan PG-011 dan tidak masuk tabel pemblokir.

## Agent suggestions awaiting approval

| Hal | Usulan | Alasan |
|---|---|---|
| Ukuran | M | Tiga layar baca-saja; dapat mengecil bila Q-10/Q-11/Q-12 memilih sumber tunggal yang sudah punya helper |
| Prioritas | belum ditetapkan | backlog tidak menetapkan prioritas PG-011 |
| Owner | belum ditetapkan | backlog tidak memuat pemilik track PG-F |
| UI copy | judul `Daftar Pembelian`, `Pembayaran & Pengeluaran Kas`, `Sisa Utang per Invoice`; tombol `Tampilkan`; pesan di `01-requirement.md` | `[USULAN-AGEN]`, menunggu Q-01 |
| Periode | satu bulan kalender mengikuti D-50 | `[USULAN-AGEN]`; harus dikunci Q-08 |
| Angka | cents `bigint` via `core/ledger` | `[ASUMSI-AGEN]` metode hitung, bukan rumus bisnis |
| Akses laporan 1 | `lihat_laporan_pembelian` | sudah ada di MATRIKS_IZIN (D-33) |

## Readiness status

- Requirement package: lengkap sebagai draf, 13 pertanyaan — Q-02 tertutup, Q-01 `confirm-pending`, Q-03–Q-13 terbuka.
- Format laporan: `[DRAFT — confirm-pending]`, disetujui tech lead sebagai usulan, belum dikunci Pengguna.
- Kontrak desain: belum dibuat untuk PG-011; tidak boleh diandaikan ada.
- Bukti: belum dijalankan; AC yang bergantung pada Q-03/Q-04/Q-09 belum dapat dibuktikan.
- Dependensi: `PG-008`, `PG-009`, `C-009` `done`; gate fondasi `FND-001`–`FND-009` `done`.

## Risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Rumus utang PG-011 berbeda dari saldo utang C-009 | Melanggar EPIC-PG gate 4 | Kunci Q-04 sebelum AC-09/AC-18 dijalankan |
| Bucket aging PG-011 berbeda dari PD-009/faktur | Angka umur tidak konsisten antarlaporan | Kunci Q-03 sebelum AC-10 dijalankan |
| Izin laporan 2/3 salah | Kebocoran angka pembayaran/utang ke peran yang tidak berhak atau sebaliknya | Kunci Q-05/Q-06; uji AC-12 untuk tiap peran |
| Rekening bank masih placeholder seed PG-009 | "Bank Uji" `0000000000` tampil di laporan produksi | Tech lead mengganti seed sebelum verifikasi data nyata |
| Cakupan ekspor dimasukkan diam-diam | Melanggar Q-02/D-50 dan menambah scope tanpa desain | AC-13 memeriksa tidak ada kontrol unduhan |
| Sumber qty/total dan Invoice Ref tidak ditetapkan | Baris laporan tidak dapat ditelusuri | Kunci Q-10/Q-11 sebelum AC-02/AC-06 |

## Handoff boundary

- Parent epic / milestone: `EPIC-PG` / `M1`; track PG-F pelaporan, level 10.
- Lane / sequence / predecessor: active; sequence belum ditetapkan; predecessor `PG-008`, `PG-009`, `C-009` (semuanya `done`).
- Foundation status / evidence: `FND-001`–`FND-009` `done` (`docs/product/backlog.md:27-37`).
- Artifact role / canonical source: `canonical` untuk paket item; `EPIC-PG` gate 4 dan `backlog.md:67,71` untuk gate dan dependensi. `EPIC-PG` sudah memuat PG-011, tidak perlu diubah.
- Next domain: keputusan Pengguna/tech lead/owner C-009 untuk Q-01 dan Q-03–Q-13; setelah itu `design-contracts`, lalu `quick-dev` hanya bila verdict berubah menjadi `Ready`.
- Required input artifacts: `01-requirement.md`, `02-acceptance-criteria.md`, `docs/product/backlog.md`, `docs/product/epics/EPIC-PG.md`, `docs/product/policies/definition-of-ready.md`, `docs/product/policies/matriks-izin.md`, `src/lib/auth/permissions.ts`, `src/core/ledger/*`, `src/core/pengadaan/queries.ts`, migrasi `0014`, `0025`, `0026`, `0028`, `0034`.
- Implementation plan: `Not created`.
- Out of scope for this skill: setup execution, technical task breakdown, contract compilation, test strategy, dan perubahan kode.

## Links

- `00-discussion.md`
- `01-requirement.md`
- `02-acceptance-criteria.md`
- `docs/product/backlog.md`
- `docs/product/epics/EPIC-PG.md`
- `docs/product/policies/definition-of-ready.md`
- `docs/product/policies/matriks-izin.md`
- `docs/product/items/C-009-laporan-keuangan/01-requirement.md`
- `docs/product/items/PD-009-laporan-penjualan-piutang-kas/01-requirement.md`
- `src/lib/auth/permissions.ts`
