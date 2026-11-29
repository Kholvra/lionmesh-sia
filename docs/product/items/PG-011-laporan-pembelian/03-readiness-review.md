# PG-011 — Laporan pembelian, utang, dan pengeluaran kas — Readiness Review

Penilaian ulang: 2026-11-29, setelah tech lead mengunci Q-01 dan Q-03–Q-13 (jawaban verbatim di `00-discussion.md`, tabel Decisions). Q-02 sudah tertutup di luar cakupan. Sumber aturan: `docs/product/policies/definition-of-ready.md`.

## Checklist Definition of Ready

| # | Kriteria | Status | Bukti |
|---|---|---|---|
| 1 | Outcome sebagai perilaku terlihat | lolos | `01-requirement.md` Outcome: tiga laporan di layar — Daftar pembelian, Pembayaran pemasok, Sisa utang per invoice — dengan filter, tabel, penelusuran sumber, dan footer rekonsiliasi; baca-saja. Format terkunci `D-Q-01`. |
| 2 | Aktor dan izin jelas | lolos | `01-requirement.md` Aktor dan R-08: laporan 1 `lihat_laporan_pembelian` (D-33), laporan 2 `lihat_laporan_kas` + Finance ditambahkan saat implementasi (`D-Q-05`), laporan 3 `lihat_invoice_pemasok` (`D-Q-06`). Aksi dan peran tertentukan; penolakan tanpa hak di AC-12. |
| 3 | Status dan transisi eksplisit; jalur gagal juga | lolos | `01-requirement.md` Status: `TERCATAT` + `DIBAYAR_SEBAGIAN` default, `LUNAS` opt-in, `DIBATALKAN` selalu dikecualikan (`D-Q-04`); laporan tanpa state machine dan baca-saja. Jalur gagal di tabel Validasi dan pesan, diuji AC-03/AC-19/AC-20. |
| 4 | Validasi punya pesan yang bisa dibaca | lolos | `01-requirement.md` Validasi dan pesan: `Peran Anda tidak berwenang melihat laporan ini.`, `Pilih tanggal laporan.`, `Tanggal laporan tidak boleh melebihi hari ini.` (pola PD-009), `Tidak ada data pada filter ini.`; filter opsional bukan error (`D-Q-08`, `D-Q-09`, `D-Q-13`). |
| 5 | Acceptance criteria dapat dibuktikan | lolos | `02-acceptance-criteria.md` memuat 20 AC Given/When/Then dengan cara membuktikan; tidak ada penanda `terkunci Q-xx`. Oracle: `invoice_pemasok_sisa`, helper PD-009, `dokumen.nomor`, saldo kewajiban C-009. |
| 6 | Semua `depends on` berstatus `done` | lolos | `PG-008`, `PG-009`, `C-009` `done` (`docs/product/backlog.md:64-66,108`). |
| 7 | Tidak ada pertanyaan pemblokir terbuka | lolos | `00-discussion.md`: Q-01–Q-13 semuanya `Closed — locked 2026-11-29`; 13 jawaban tech lead verbatim dengan tanggal dan owner di tabel Decisions; tidak ada baris `Decision needed`. |
| 8 | Gate fondasi terpenuhi | lolos | `FND-001`–`FND-009` `done` (`docs/product/backlog.md:27-37`), termasuk AppShell `FND-009`. |
| 9 | Ukuran masuk akal untuk satu orang | lolos | `01-requirement.md` Size: `M`; tiga layar baca-saja tanpa migrasi/penulisan, satu sumber per laporan setelah Q-10/Q-11/Q-12 dikunci. |

Pemeriksaan bersyarat:

| Kondisi | Kriteria | Status | Bukti |
|---|---|---|---|
| Menyentuh uang | akun debit/kredit dan sumber angka disebut | lolos | `01-requirement.md` R-06: `sisa` per invoice dari `invoice_pemasok_sisa`, footer membandingkan total `Sisa` dengan saldo kewajiban jurnal C-009 (konvensi `debit−kredit`, kewajiban `-neto`), penjumlahan cents `bigint` via `moneyToCents`/`sumSigned` (`core/ledger/money.ts`). AC-09/AC-18. |
| Mengubah stok | arah mutasi dan efek ke `saldo_stok` disebut | lolos | Tidak berlaku: laporan tidak menulis stok; Q-10 hanya menetapkan qty invoice yang ditampilkan. |
| Menyentuh status dokumen | siapa yang boleh mengubah, dan jejak apa | lolos | Laporan tidak mengubah status (D-43, R-09); filter status mengikuti Q-04 dan diuji AC-11; perubahan status tetap menjadi milik PG-008/PG-009, tidak ada jejak baru dari laporan. |
| Melintasi modul | service core yang dipakai disebut | lolos | `01-requirement.md` Constraints/R-07: `core/pengadaan` (invoice, utang, pembayaran, rekening bank), `core/ledger` (uang dan angka jurnal C-009), `core/master` (pemasok/produk); D-25 dipatuhi. Cakupan laporan 2 ditetapkan Q-12. |
| Data pribadi | field dan pembaca disebut | lolos | Q-07: kolom `Rekening` hanya `nama_bank · nomor` (tanpa `nama_pemilik`, tanpa metode); pembaca laporan 2 `lihat_laporan_kas` + Finance, laporan 3 `lihat_invoice_pemasok` (Q-05/Q-06); AC-05/AC-12. |

## Verdict

`Ready`

Alasan: semua sembilan kriteria wajib dan lima pemeriksaan bersyarat Definition of Ready lolos dengan bukti di atas. Dependensi `PG-008`, `PG-009`, `C-009` dan gate fondasi `FND-001`–`FND-009` `done` (`backlog.md:27-37,64-66,108`). Tidak ada pertanyaan pemblokir: Q-01–Q-13 `Closed — locked 2026-11-29` dengan jawaban tech lead verbatim, owner, dan tanggal di `00-discussion.md` (tabel Decisions). Konflik yang semula menghalangi kini punya aturan yang dapat diuji: rumus/bucket PD-009 (Q-03), `invoice_pemasok_sisa` + footer rekonsiliasi C-009 dan status invoice (Q-04), akses baca (Q-05/Q-06), `Rekening` (Q-07), rentang tanggal bebas (Q-08), `Per tanggal` (Q-09), sumber baris laporan 1 (Q-10), baris pembayaran (Q-11), cakupan pembayaran pemasok (Q-12), dan filter opsional (Q-13). AC tidak perlu dijalankan untuk verdict ini — yang dibutuhkan DoR adalah kriteria yang dapat dibuktikan dengan langkah yang dapat diulang; eksekusi AC menjadi bagian implementasi. Q-02 (ekspor) tertutup di luar cakupan dan bukan pemblokir.

## Keputusan — semua terkunci 2026-11-29

| ID | Status | Owner | Rujukan jawaban |
|---|---|---|---|
| Q-01 | `Closed — locked 2026-11-29` | tech lead | `D-Q-01` — APPROVE draft WITH amendments from Q-07/Q-09/Q-12 |
| Q-02 | `Closed — locked 2026-11-29` | tech lead | `D-Q-02` — ekspor di luar cakupan |
| Q-03 | `Closed — locked 2026-11-29` | tech lead | `D-Q-03` — rumus PD-009; unifikasi core helper = tech-debt |
| Q-04 | `Closed — locked 2026-11-29` | tech lead | `D-Q-04` — `invoice_pemasok_sisa`; footer vs C-009; status default/opt-in/excluded |
| Q-05 | `Closed — locked 2026-11-29` | tech lead | `D-Q-05` — `lihat_laporan_kas` + Finance saat implementasi |
| Q-06 | `Closed — locked 2026-11-29` | tech lead | `D-Q-06` — `lihat_invoice_pemasok` |
| Q-07 | `Closed — locked 2026-11-29` | tech lead | `D-Q-07` — `Rekening` = `nama_bank · nomor` |
| Q-08 | `Closed — locked 2026-11-29` | tech lead | `D-Q-08` — rentang tanggal bebas, default bulan berjalan |
| Q-09 | `Closed — locked 2026-11-29` | tech lead | `D-Q-09` — `Per tanggal`, default+maks hari ini |
| Q-10 | `Closed — locked 2026-11-29` | tech lead | `D-Q-10` — baris per invoice, qty+total dari invoice |
| Q-11 | `Closed — locked 2026-11-29` | tech lead | `D-Q-11` — baris per pembayaran, invoice ref digabung koma |
| Q-12 | `Closed — locked 2026-11-29` | tech lead | `D-Q-12` — pembayaran pemasok saja; judul `Pembayaran pemasok` |
| Q-13 | `Closed — locked 2026-11-29` | tech lead | `D-Q-13` — semua filter opsional |

## Catatan implementasi (bukan pemblokir DoR)

| Hal | Keputusan terkait | Catatan |
|---|---|---|
| Matriks izin | `D-Q-05` | Tambahkan Finance ke `lihat_laporan_kas` saat implementasi; bukan aksi baru dan tidak menyentuh paket ini. |
| Aging helper | `D-Q-03` | Penyatuan rumus umur ke helper core dicatat sebagai tech-debt; gunakan `hitungUmurDanBucket` PD-009 apa adanya. |
| UI copy | `D-Q-01`, `D-Q-07`, `D-Q-09`, `D-Q-12` | Judul/kolom/pesan di `02-acceptance-criteria.md` mengikat, termasuk `Pembayaran pemasok`, `Rekening`, `Per tanggal`. |
| Kontrak desain | — | Belum dibuat; disusun setelah verdict `Ready` bila alur kerja memerlukannya. |
| Prioritas / owner | — | Tidak ditetapkan backlog; di luar kriteria DoR. |

## Readiness status

- Requirement package: lengkap; 13 pertanyaan tertutup (`D-Q-01`–`D-Q-13`), tidak ada `Decision needed`.
- Format laporan: disetujui tech lead dengan amandemen Q-07/Q-09/Q-12 dan terkunci 2026-11-29.
- Kontrak desain: belum dibuat untuk PG-011; tidak boleh diandaikan ada.
- Bukti: AC dapat dijalankan dengan oracle yang sudah ditetapkan; eksekusi menunggu implementasi (`delivery_status: not_started`).
- Dependensi: `PG-008`, `PG-009`, `C-009` `done`; gate fondasi `FND-001`–`FND-009` `done`.
- Verdict: `Ready` (2026-11-29).

## Risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Angka `sisa` berbeda dari saldo utang C-009 | Melanggar EPIC-PG gate 4 | Baris footer rekonsiliasi dan AC-18 dijalankan saat implementasi; `Selisih` ditampilkan bila tidak nol (Q-04) |
| Helper aging PD-009 belum tersatukan di core | Duplikasi rumus antaritem | Tech-debt tercatat (Q-03); PG-011 memakai helper PD-009 apa adanya |
| Finance belum masuk `lihat_laporan_kas` | Laporan 2 tidak dapat dibuka Finance | Perubahan matriks menjadi bagian implementasi (Q-05); diuji AC-12 |
| Rekening bank masih placeholder seed PG-009 | "Bank Uji" `0000000000` tampil di data nyata | AC-05 memakai nilai seed apa adanya; penggantian seed di luar cakupan item |
| Cakupan ekspor dimasukkan diam-diam | Melanggar Q-02/D-50 dan menambah scope | AC-13 memeriksa tidak ada kontrol unduhan |
| `Invoice ref` panjang dipotong tanpa jumlah | Penelusuran invoice hilang | Q-11/AC-06 mewajibkan potong + jumlah; rincian tetap di PG-009 |

## Handoff boundary

- Parent epic / milestone: `EPIC-PG` / `M1`; track PG-F pelaporan, level 10.
- Lane / sequence / predecessor: active; sequence belum ditetapkan; predecessor `PG-008`, `PG-009`, `C-009` (semuanya `done`).
- Foundation status / evidence: `FND-001`–`FND-009` `done` (`docs/product/backlog.md:27-37`).
- Artifact role / canonical source: `canonical` untuk paket item; `EPIC-PG` gate 4 dan `backlog.md:67,71` untuk gate dan dependensi. `EPIC-PG` sudah memuat PG-011, tidak perlu diubah.
- Next domain: kontrak desain / implementasi sesuai alur kerja; `00-discussion.md` dan `01-requirement.md` menjadi rujukan aturan terkunci, `02-acceptance-criteria.md` rujukan verifikasi.
- Required input artifacts: `01-requirement.md`, `02-acceptance-criteria.md`, `docs/product/backlog.md`, `docs/product/epics/EPIC-PG.md`, `docs/product/policies/definition-of-ready.md`, `docs/product/policies/matriks-izin.md`, `src/lib/auth/permissions.ts`, `src/core/ledger/*`, `src/core/pengadaan/queries.ts`, `src/modules/pendapatan/laporan/calc.ts`, migrasi `0014`, `0025`, `0026`, `0028`, `0034`.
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
