# Log perbaikan delta UI — 29 November 2026

Branch `chore/ui-polish` (baseline `main` @ `f9f3d87`). Sumber: `INTERNAL-ui-delta-2026-11-28.md` (27 temuan) dan `INTERNAL-tindak-lanjut-2026-11-29.md` §P3#4. Status "sudah beres" diverifikasi terhadap kode pada baseline (hasil gelombang `ui-wave` / PR #60–#61); tidak diulang kerjaannya.

## P1

| # | Temuan | Status | Bukti |
|---|---|---|---|
| 1 | PPN invoice basi + label total salah | **Diperbaiki lane ini (lanjutan)** | UI sudah read-only/terhitung di baseline; sekarang PPN **dihitung ulang dari tarif master berlaku pada tanggal invoice** saat `catat`/`koreksi` dan diperiksa ulang sebelum `sahkan` (`core/pengadaan/rules.ts`, `core/pengadaan/service.ts`). Nilai dari klien tidak lagi dipercaya untuk jurnal/utang. Migrasi tidak disentuh (milik D-09). |
| 2 | Matriks peran lokal ×5 menggantikan `cekIzin` | **Diperbaiki lane ini (lanjutan)** | Kelima file yang disebut sudah memakai `cekIzin` di baseline. Sisa daftar lokal `PERAN_BACA` di `pengeluaran/pembayaran/queries.ts` diganti `cekIzin(peran, "lihat_pembayaran_pemasok")`; aksi baca baru dengan peran identik ditambahkan ke `MATRIKS_IZIN`. |

## P2 — Pengeluaran

| # | Temuan | Status | Bukti |
|---|---|---|---|
| 3 | Penolakan akses tanpa pemulihan + empty state kontradiktif | **Diperbaiki lane ini** | `ui/akses-ditolak.tsx`: pesan peran + tautan "Kembali ke dashboard"; dipakai lebih awal pada layar invoice, QC, dan retur sebelum query dijalankan. |
| 4 | 21 tabel hand-rolled → `DataTable` | **Sudah beres di baseline** | Situs yang disebut audit memakai `Table`/`TableCard`/`useTableState` atau `DataTable` (termasuk caption). Tabel baru di PG-009/PG-010 dan satu tabel detail GJ dibuat setelah audit, bukan bagian dari 27 temuan; tidak diubah agar tidak melebar. |
| 5 | Form `noValidate`, select native, submit tanpa `aria-busy` | **Sudah beres di baseline** | `FormField error=...` pada `pemasok-form`/`permintaan-form`, `Select` bersama, seluruh tombol submit memakai `Button busy={pending}`. |
| 6 | Adapter action→notice ×11 komponen | **Sudah beres di baseline** | `ActionStateNotice` dipakai di semua komponen aksi Pengeluaran; cabang sukses/gagal tidak dirender manual. |
| 7 | Formatter tanggal tak-aman-zona (6 layar) | **Sudah beres di baseline** | `permintaan/format.ts` mendelegasikan ke `lib/format/date.ts` (Asia/Jakarta) untuk tanggal dan waktu. |
| 8 | Label "qty butuh" merender tanggal | **Sudah beres di baseline** | `purchase-order/screen.tsx` memisahkan "butuh {qty} barang" dan "tanggal butuh {tanggal}"; tidak ada copy keliru tersisa. |
| 9 | QC menyamarkan qty invalid sebagai nol | **Sudah beres di baseline** | `qc-form.tsx`: pola desimal + batas qty diterima divalidasi di klien (`fieldErrors`, `preventDefault`) dan di skema server. |

## P3 — Pengeluaran

| # | Temuan | Status | Bukti |
|---|---|---|---|
| 10 | 3 tabel mengimplementasikan pagination sendiri | **Sudah beres di baseline** | `po-table`, `pemilihan-table`, `penerimaan-table` memakai `useTableState` + `TablePagination`. |
| 11 | 12 file route duplikat Loading/ErrorState + `<main>` bersarang | **Sudah beres di baseline** | File route Pengeluaran memakai `LoadingState`/`ErrorState` dari `components/ui/states`; tidak ada `<main>` bersarang di layar modul. |
| 12 | Kode peran mentah di actor line | **Diperbaiki lane ini** | `labelAktor` kini dipakai di layar pembayaran, permintaan, rekonsiliasi, dan tabel pemasok (4 situs yang tersisa). |
| 13 | Copy/ARIA tidak cocok | **Sudah beres di baseline** | Tidak ada "Exception qty"; error memakai `role="alert"` dan `messageError`, bukan `role="status"`. |
| 14 | Map status inline duplikat konstanta | **Sudah beres di baseline** | Layar PO/penerimaan mengimpor `STATUS_PO`, `STATUS_PENERIMAAN`, `STATUS_PERMINTAAN_PO` dari modul format. |

## P2 — Penggajian

| # | Temuan | Status | Bukti |
|---|---|---|---|
| 15 | Tombol submit hand-rolled | **Sudah beres di baseline** | `shared/form-aksi.tsx` dan `presensi/components/absen-tombol.tsx` memakai `Button busy={pending}` dengan label Indonesia. |
| 16 | 11+ tabel hand-rolled | **Sudah beres di baseline** | Presensi, rekap, payroll, pembayaran, slip, impor, dan riwayat memakai `TabelData` (sort/paging/empty). Satu tabel detail karyawan hasil PR #61 di luar daftar audit. |
| 17 | Checklist Accounting klaim "Sesuai" tanpa verifikasi | **Sudah beres di baseline** | `payroll/components/pemeriksaan.tsx` membandingkan ringkasan vs rincian; baris tak teruji berstatus "Belum diperiksa". |
| 18 | Matriks peran lokal (layar + `akses.ts` + `pembayaran/queries.ts`) | **Sudah beres di baseline** | Semua gate tersebut memanggil `cekIzin`; mutasi tetap melalui `assertIzin`/server. |
| 19 | 15 `Suspense fallback={null}` | **Diperbaiki lane ini (terakhir)** | 14 fallback sudah diganti di baseline; satu sisanya di `app/login/page.tsx` kini memakai `LoadingState variant="inline"`. |
| 20 | Format uang ad-hoc | **Sudah beres di baseline** | Semua tampilan uang GJ lewat `lib/format/money.ts` (`formatRupiah`, `formatRpLedger`); nilai rupiah bulat dikonversi ke sen secara eksplisit. |
| 21 | Copy akses kontradiksi gate Supervisor | **Sudah beres di baseline** | `presensi/akses.ts` dan layar presensi/lembur tidak lagi menolak Supervisor; copy mengikuti `validasi_presensi`. |
| 22 | NIK termasking kosong + separator gantung | **Sudah beres di baseline** | `rekap-screen`/`detail-screens` menampilkan `—` atau menghilangkan field bila NIK kosong. |

## P3 — Penggajian

| # | Temuan | Status | Bukti |
|---|---|---|---|
| 23 | Print dialog re-fire tiap reload URL sukses | **Sudah beres di baseline** | `slip/components/cetak-otomatis.tsx` memakai ref guard dan menghapus `?pesan` setelah `window.print()`. |
| 24 | Makna status ditebak dari teks alasan bebas | **Sudah beres di baseline** | `rekap/riwayat-screen.tsx` memetakan pasangan `dari`/`ke`; filter privasi payroll berasal dari akses/ringkasan, bukan string copy. Tidak ada `startsWith` tersisa di kedua file. |
| 25 | Stepper selesai hanya visual + indeks inkonsisten | **Sudah beres di baseline** | `shared/stepper.tsx` menulis status ke `aria-label` per langkah; keempat indeks `langkahRekap` dapat tercapai. |
| 26 | Empty state tanpa aksi pemulihan | **Sudah beres di baseline** | `Keadaan aksi={...}` dipakai pada presensi, rekap (2), slip, dan impor. |
| 27 | Cabang fallback mati di pembayaran | **Diperbaiki lane ini** | `pembayaran-screen.tsx` tidak lagi memakai `!`; hasil `null` kini menampilkan "Akses ditolak" + tautan dashboard. |

## Tindak lanjut P3#4 — nav gaps

| Route | Keputusan | Bukti |
|---|---|---|
| `/pengeluaran/pemilihan-pemasok` | **Ditambahkan** ke sidebar Pengeluaran dengan `aksi: "lihat_laporan_pembelian"`, mengikuti gate `pemilihan/queries.ts`. | `components/shell/nav.ts` |
| `/pengeluaran/qc` | **Ditambahkan** dengan `aksi: "lihat_hasil_qc"`, sama dengan gate `qc/queries.ts`. | `components/shell/nav.ts` |
| `/pengeluaran/retur-pemasok` | **Ditambahkan** dengan `aksi: "lihat_hasil_qc"`, sama dengan gate baca `qc/queries.ts` (tombol mutasi tetap dibatasi `ajukan_retur_pemasok`/`setujui_retur_pemasok`). | `components/shell/nav.ts` |

Ketiganya sudah memiliki `page.tsx`, sehingga `nav.test.ts` tetap valid. Tidak ada rute yang sengaja disembunyikan.

## Catatan

- Tidak ada migrasi/seed, backlog, CI, atau file `INTERNAL-*` yang diubah.
- `nav.ts` dan `permissions.ts` sengaja disentuh seminimal mungkin: tiga entri nav dan satu aksi baca baru dengan daftar peran yang sama dengan daftar lokal lama.
- Gate `pnpm verify` dan verifikasi DB diserahkan ke orkestrator (aturan gelombang).
