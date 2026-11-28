# Tech debt: paging baris server untuk laporan (ditunda)

Tanggal: 2026-11-28. Status: `open`. Keputusan: tech lead — diterima risikonya, kerjakan kalau terbukti lambat.

## Masalah

Layar laporan (`src/app/(app)/laporan/screens/*`, via `ReportTable`) mengunduh seluruh baris satu periode ke klien lalu paging di browser. Ratusan baris aman; ribuan baris (bulan sibuk) = loading lambat + memori berat.

Sumber: audit UI §6.7 item 8 (`daftar-jurnal.tsx`, `buku-besar.tsx`, `arus-kas.tsx`, `kartu-persediaan.tsx`, `report-table.tsx`), dikonfirmasi M3 wave-2 (`ReportTable` masih client-paginate).

## Perbaikan saat dikerjakan

Paging di query (fetch per halaman), bukan di komponen. Estimasi: perubahan query + `ReportTable` + `ReportFrame` callback.

## Terkait

- `docs/tech-debt/ui-component-audit-2026-11-28.md` §6.7
- Indonesia: bukan bug fungsional — laporan benar, hanya tidak scalable.
