# Delta UI audit — merged PR44–55 (28 November 2026)

- **Tanggal:** 2026-11-28
- **Status:** Temuan saja, belum dikerjakan. INTERNAL — tidak di-commit.
- **Baseline:** `ui-component-audit-2026-11-28.md` (158 temuan). Di bawah ini HANYA temuan baru + regresi dari 12 PR yang baru merge (rantai GJ #44–#49, rantai PG #50–#55).
- **Metode:** 2 scout read-only (area GJ, area PG), dedup terhadap baseline. Statis saja, tanpa runtime.
- **Total delta: 27 temuan (2 P1, 15 P2, 10 P3).**

> **Status gelombang 28 Nov 2026 (isi di bawah TIDAK diubah — arsip beku):** 27 temuan dikerjakan di branch `ui-wave` (P1 #1/#2-sebagian di `033aa06`, P2/P3 di `16edf4a`/`1bac7e1`; `pnpm verify` hijau). Parked butuh tech lead: (a) P1 #2 tiga file (penerimaan/qc/invoice — butuh aksi baca baru), (b) #24b filter privasi payroll (butuh kolom sumber di view+tipe+query), (c) matriks `queries.ts` GJ (butuh aksi MATRIKS_IZIN baru: otorisasi koreksi Manajemen, self-view Karyawan, read impor).

## PG — P1 (2)

1. **PPN invoice basi + total salah label** — `pengeluaran/invoice/components/invoice-form.tsx:54-60,169,176,183-184`: `ppn_nilai` uncontrolled (`defaultValue`) tidak ikut recompute saat qty/DPP diubah → tersimpan basi → invoice SELISIH/utang salah; label "Total DPP + PPN" padahal DPP saja. Owner: PG + tech-lead (kontrak three-way-match).
2. **Matriks peran lokal ×5 gantikan `cekIzin` di atas admin client** — `pemilihan/queries.ts:24-25,44`, `purchase-order/queries.ts:27-28,54`, `penerimaan/queries.ts:25-31,56`, `qc/queries.ts:22-28,41,91`, `invoice/queries.ts:15-20,51` (konteks admin via `pengadaan/server.ts:17-31`). Daftar = gate efektif bacaan admin; mis. Finance bisa baca invoice, Accounting/Manajemen baca PO. Perubahan matriks harus di 6+ tempat. Owner: tech-lead + PG.

## PG — P2 (7)

3. **Penolakan akses tanpa pemulihan + empty state kontradiktif** — `invoice/screen.tsx:68-75`, `qc/screen.tsx:56-63`, `qc/retur-screen.tsx:64-71`.
4. **21 tabel hand-rolled gantikan `DataTable`** — invoice (5 situs), pemilihan (2), penerimaan (4), PO (3), QC (7). 2 tanpa caption. Butuh varian compact/selectable.
5. **Form opt-out validasi + primitif ulang** — 7 form `noValidate` tanpa `error` ke FormField; select native copy; tombol submit tanpa `aria-busy` (14 situs).
6. **Adapter action→notice ×11 komponen (22 cabang)** — total 37 situs se-pengeluaran; butuh `ActionStateNotice` tunggal (S10).
7. **Formatter tanggal tak-aman-zona dipakai 6 layar** — `permintaan/format.ts:16-25` tanpa timeZone; menyebar dari 2 → 6 layar.
8. **Label "qty butuh" render tanggal** — `purchase-order/screen.tsx:165` (copy faktual salah).
9. **QC tutupi qty invalid sebagai nol** — `qc-form.tsx:24-27,73-78` (`NaN`→0, "0 gagal"); server hanya notice generik.

## PG — P3 (5)

10. **3 tabel reimplement pagination** — `po-table`, `pemilihan-table`, `penerimaan-table` (`useState(1)` + slice).
11. **12 route state files duplikat Loading/ErrorState + nested `<main>`** — purchase-order, penerimaan, qc, retur, invoice, pemilihan.
12. **Kode peran mentah di actor line** — 6 screen ("Aktor: {peran}").
13. **Copy/ARIA mismatch** — "Exception qty" Inggris; selisih `messageError` + `role="status"`.
14. **Map status inline duplikat konstanta modul** — `purchase-order/screen.tsx:146-149`, `penerimaan/screen.tsx:171-179`.

## GJ — P2 (8)

15. **Tombol submit hand-rolled** — `shared/form-aksi.tsx:88-91`, `absen-tombol.tsx:20-23` (disabled + teks ad-hoc, tanpa `aria-busy`/label kanonik). Dipakai semua form GJ.
16. **11+ tabel hand-rolled** — presensi, rekap (4 situs), payroll (5), pembayaran (2), slip, impor (3 file), `shared/riwayat-tabel`; hanya `TabelData` yang punya sort/paging/states.
17. **Checklist Accounting klaim "Sesuai" tanpa verifikasi** — `payroll/components/pemeriksaan.tsx:23-24` (2 dari 4 baris unconditional). False assurance data finansial.
18. **Matriks peran lokal (layar + `payroll/akses.ts` + `pembayaran/queries.ts`)** — bukan privilege escalation (mutasi tetap `assertIzin`), tapi UI bisa drift dari katalog izin.
19. **15 `Suspense fallback={null}` blank** — presensi, koreksi, periode, payroll, rekap, slip, impor. Tanpa cue progress.
20. **Format uang ad-hoc lewati formatter kanonik** — `payroll-screen` (angka telanjang + kata "rupiah"), `rincian-screen` selisih, `slip-screens`, `hitung.ts` `rp` tak terpakai. Langgar kontrak F4 whole-rupiah.
21. **Copy akses kontradiksi gate Supervisor** — presensi tolak Supervisor padahal RLS/migrasi mengizinkan (`presensi-screen:155`, `lembur-screens:22` vs `akses.ts:18-21`, migrasi 0018).
22. **NIK termasking render string kosong + separator gantung** — `rekap-screen:77,79,179`, `detail-screens:90-92` (`"Nama · "`). Seharusnya `—` atau field dihilangkan.

## GJ — P3 (5)

23. **Print dialog re-fire tiap reload URL sukses** — `cetak-otomatis.tsx:5-8` (query `?pesan=dicetak` tak pernah dibersihkan).
24. **Makna status ditebak dari teks alasan bebas** — `riwayat-screen:26-34` (`startsWith`), `payroll-screen:181-184` (filter privasi dari string copy!).
25. **Stepper selesai hanya visual + indeks inkonsisten** — `shared/stepper.tsx:10-19,30-34` (completion = glif `✓` aria-hidden + warna; step 2 tak terjangkau).
26. **Empty state tanpa aksi pemulihan** — presensi, rekap (2), slip, impor (padahal `shared/states.tsx` mendukung `aksi`).
27. **Cabang fallback mati** — `pembayaran-screen:88` (`null` tak terjangkau).

## Area bersih (nol temuan baru)

- Token/desain di GJ (var CSS semua); primitif shared dipakai luas di GJ (TabelData, PageHeader, Notice, Form, ConfirmDialog, ErrorState); Form GJ pakai native select (bebas S1); mutasi GJ semua `assertIzin`; sebagian besar render uang GJ via formatter kanonik; file <400 baris; tanpa console.
- PG: tanpa hex mentah/`outline-none`/console di layar baru; mutasi semua `cekIzin`; route tipis + metadata konsisten; tabel utama pakai DataTable + retry + caption; file <400 baris.

## Rekomendasi urutan fix wave (belum disetujui)

1. P1 PG (#1 invoice PPN — kebenaran uang!) + (#2 matriks peran) — duluan, sebelum data produksi tercemar.
2. P2 GJ #17 (false assurance finansial) + #20 (F4) + #21/#22 (akses/NIK).
3. P2 struktural (tabel, form, notice adapter, loading) per tim.
4. P3 + baseline P2/P3 tersisa.
