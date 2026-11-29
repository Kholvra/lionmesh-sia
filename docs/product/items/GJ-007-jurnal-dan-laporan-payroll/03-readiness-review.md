# GJ-007 — Readiness Review

## Verdict

`Needs decision` — satu-satunya penahan: akun selisih pembulatan payroll (lihat bawah). Semua dependensi `done`; siap menjadi `Ready` begitu putusan itu ada.

## Definition of Ready — evidence

| # | Check | Evidence | Status |
|---|---|---|---|
| 1 | Outcome sebagai perilaku | 01 bagian Outcome | Lolos |
| 2 | Aktor dan izin jelas | 01 bagian Aktor dan "Siapa boleh melihat"; J-11 terjawab (`[USULAN-AGEN]` sebagian) | Lolos |
| 3 | Status dan transisi eksplisit, jalur gagal juga | 01 bagian Status dan Jurnal: pemicu per status (`DISETUJUI`, `DIBAYAR`, `DIPOSTING`); kegagalan jurnal ditolak (AC-03) | Lolos |
| 4 | Validasi punya pesan | 01 bagian Validasi (balance, akun, periode, status, duplikat) | Lolos |
| 5 | AC bisa dibuktikan dengan langkah | 02 AC-01 sampai AC-16; uji lewat query tabel jurnal dan agregat | Lolos |
| 6 | `depends on` berstatus `done` | `backlog.md`: `GJ-006` = `done` (PR #48); `FND-006` = `done` | Lolos |
| 7 | Tidak ada pertanyaan pemblokir terbuka | 00 tanpa pertanyaan terbuka; J-01 sampai J-11 terjawab; J-02, J-06, J-07 dengan `[USULAN-AGEN]` | Lolos |
| 8 | Gate fondasi terpenuhi | `FND-001`–`FND-009` semua `done` | Lolos |
| 9 | Ukuran wajar untuk satu orang satu track | Usulan `M` (agen) | Lolos |

Kondisi bersyarat:

| Kondisi | Berlaku? | Evidence |
|---|---|---|
| Menyentuh uang | Ya | Akun peran dan sumber angka (draft `DISETUJUI`, pembayaran `DIBAYAR`); tabel jurnal di 01; `D-41`, `D-35`, `D-49` |
| Mengubah stok | Tidak | Alokasi TKL ke WIP bukan mutasi stok (`D-44` 4) |
| Menyentuh status dokumen | Ya | Pemicu dari `DISETUJUI`, `DIBAYAR`, `DIPOSTING`; kontrak `PRE-02`, `INV-02` |
| Melintasi modul | Ya | `postJournal()` (`D-07`); tidak membaca produksi (`D-25`) |
| Menyentuh data pribadi | Ya | Laporan per karyawan. Pembaca di 01 (`[USULAN-AGEN]`) |

## Dependensi yang belum done

Tidak ada — `GJ-006`, `FND-006`, dan gate fondasi semuanya `done` per audit 2026-11-29.

## Keputusan `[USULAN-AGEN]` (disahkan `D-58`)

Tidak ada pertanyaan terbuka. Yang disahkan `D-58`: J-02 (tabel jurnal sebagai peran akun; setoran BPJS dan PPh 21 tidak dijurnal di item ini), J-06 (kolom laporan), J-07 (lintas tahun), J-10 (primitive UI), J-11 (pembaca laporan per karyawan), dan porsi perusahaan BPJS.

## Pertentangan yang perlu dikunci koordinator

- ~~`D-46` vs `D-49` soal `DIPOSTING`~~ SELESAI via `D-60`: akrual saat `DISETUJUI`; `DIPOSTING` = seluruh jurnal (akrual + pembayaran) selesai.
- ~~Setoran BPJS/PPh 21~~ SELESAI via `D-60(b)`: di luar cakupan, tidak dijurnal; saldo hanya tampil di laporan. `GJ-005` "menunggu nomor COA" adalah salah baca — tidak ada akun yang perlu dibuat.
- `Decision needed: akun selisih pembulatan payroll` (Owner: tech lead). Usulan agen: finalkan akun `603` (placeholder PG-008) sebagai akun selisih lintas siklus, dipakai payroll juga. Alternatif: akun khusus baru, atau lipat ke beban gaji. Tanpa ini jurnal tidak balance → implementasi tidak boleh mulai.

## Risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Waktu jurnal salah antara akrual dan pembayaran | Laporan periode keliru | AC-01, AC-14; `D-49` |
| Akun peran belum punya nomor di `FND-006` | Jurnal tidak bisa dibuat | Validasi peran (Validasi di 01); `FND-006` mengisi konfigurasi |
| Saldo BPJS dan PPh 21 tidak pernah nol tanpa setoran | Laporan menampilkan kewajiban | AC-16; keputusan setoran di koordinator |

## Agent suggestions awaiting approval

| Hal | Usulan | Kenapa |
|---|---|---|
| Priority | `P1` (analisis §5.5) | Analisis membedakan P0 dan P1 |
| Size | `M` | Satu jurnal akrual, satu jurnal pembayaran, dua laporan |
| Tabel jurnal | Peran akun di 01 (bagian Jurnal) | Dipakai sebagai draf; `[USULAN-AGEN]` menunggu kunci |

## Readiness status

`Needs decision` (alasan tunggal: akun selisih pembulatan, menunggu tech lead).

## Handoff boundary

- Parent epic / milestone: `EPIC-GJ` / M1
- Lane / sequence / predecessor: active, level 7 (derived); predecessor `GJ-006` dan `FND-006`
- Foundation status / evidence: `partial`
- Artifact role / canonical source: canonical
- Next domain: `design-contracts` (sudah ditulis di 04, status `Proposed`), lalu `quick-dev` setelah `Ready`
- Required input artifacts: `decisions.md` (D-07, D-25, D-35, D-41, D-43, D-44, D-46, D-49, D-50); `analisis-sia.md` §6.7, §6.9, §8.3, §9.2 G12; makalah UC-GJ-10, UC-GJ-11, KF-GJ-07; `EPIC-GJ`; `ARCH-001` contract
- Implementation plan: `Not created`
- Out of scope for this skill: setup execution, technical task breakdown, contract compilation, test strategy, and code changes.

## Links

- Requirement: `01-requirement.md`
- AC: `02-acceptance-criteria.md`
- Contract: `04-design-contract.md`
- Bukti: `05-evidence.md`
