# 2026-11-30 — Ukuran input/select dan jarak filter ke tabel

Foto: [`screenshots/2026-11-30-10-data-karyawan-filter.png`](screenshots/2026-11-30-10-data-karyawan-filter.png).
Layar: `/penggajian/karyawan`, komponen `src/modules/penggajian/karyawan/components/karyawan-table.tsx:154-182`.

## 1. Kenapa input "Nama atau NIK" lebih tinggi dari select "Status"

Keduanya memakai **variant default `md`**, tetapi resep `md` milik dua family berbeda:

| Kontrol | Sumber | Resep `md` | Tinggi |
|---|---|---|---|
| `Input` | `src/components/ui/input/input.tsx:109-116` | `px-[12px] py-[8px] text-[length:16px] leading-[24px]` | 24 + 8 + 8 = **40px** |
| `Select` | `src/components/ui/select/select-shared.tsx:56` | `py-2 px-3`; teks memakai kelas `text-md` | ± **36px** |

`InputBase` dan `Select` sama-sama default `size = "md"` (`input.tsx:149`, `select.tsx:128`), jadi ini bukan salah passing variant di halaman karyawan.

Akar bedanya: kelas `text-md` pada `sizes.md.text` tidak pernah ter-generate. Tidak ada token `--text-md` di `src/app/globals.css:64-79`, `@theme inline` hanya memetakan tiga token (`globals.css:133-137`), dan tema bawaan Tailwind v4 hanya punya `--text-sm` / `--text-base` (`node_modules/tailwindcss/theme.css:349-352`). Jadi bagian font-size/line-height dari resep `Select` tidak berlaku dan kontrol mengikuti ukuran teks yang diwariskan, sementara `Input` memakai nilai eksplisit 16px/24px. Hasilnya selisih ~4px seperti di foto.

Nilai kontrol desain adalah `--control-height: 36px` (`globals.css:106`) dengan `--font-size-body: 14px` / `--line-height-body: 20px` (`globals.css:71-72`). Jadi `Select` lebih dekat ke token; `Input md` justru memakai 16px/24px dari resep upstream. `ui.select` di `penggajian/ui/kelas.ts:34-41` sudah memakai `h-[var(--control-height)]` + `kontrolBody` (14px/20px dengan `!`), tetapi **`karyawan-table.tsx:168` tidak memakai kelas itu** — `Select` dipanggil polos. `Input` juga tidak diberi `size="sm"`.

Perbaikan yang perlu diputuskan: samakan keduanya ke satu resep, misalnya `Input size="sm"` + beri `ui.select` pada `Select`, atau perbaiki resep `Select md` agar memakai token `--font-size-body`/`--line-height-body` secara eksplisit. Yang terakhir menyentuh `src/components/ui/**` (milik `FND-007`), jadi tidak boleh diubah dari sini.

## 2. Jarak filter ke tabel: nol di halaman karyawan

`karyawan-table.tsx:154` membuka `<div className={ui.toolbar}>`, lalu `karyawan-table.tsx:182` langsung `<TableCard.Root>`. Definisi:

- `ui.toolbar` = `flex items-end gap-[var(--space-4)]` (`penggajian/ui/kelas.ts:70`) — `gap` ini hanya untuk antar field di dalam toolbar.
- `TableCard.Root` = `overflow-hidden rounded-xl bg-surface shadow-sm ring-1` (`table.tsx:226-229`) — tanpa margin atas.

Jadi jarak toolbar→kartu tabel benar **0px**, persis seperti yang terlihat di foto: garis bawah input menyentuh pinggir kartu.

## 3. Survey jarak di halaman lain

| Halaman | Pola | Jarak filter → tabel |
|---|---|---|
| `pendapatan/faktur`, `pembayaran`, `pengiriman`, `pesanan` | `.filterBar` dengan `margin-bottom: var(--space-4)` (masing-masing `*.module.css:153/153/144/159`) | **16px** |
| `pendapatan/jurnal` | `.toolbar` `margin-bottom: var(--space-4)` (`jurnal.module.css:112-119`) | **16px** |
| `pendapatan/retur` | `.toolbar` `margin-bottom: var(--space-4)` (`retur.module.css:138-145`) | **16px** |
| `penggajian/karyawan` | `ui.toolbar` lalu `TableCard.Root` tanpa margin | **0px** ← yang di foto |
| `penggajian/presensi`, `lembur` | `PilihPeriode` dan kartu sama-sama anak `ui.stack` (`grid gap-[var(--space-6)]`, `kelas.ts:19`) | **24px** |
| `produksi/perintah-produksi` | baris tombol `mt-5`, kartu `CARD_MT5_CLASS` (`mt-5`) | **20px** |
| `produksi/bom-produk` | input filter ada di dalam `TableCard.Header` | tidak ada jarak terpisah; header `px-4 md:px-6 py-5` |
| `pendapatan/laporan` (kas/penjualan/piutang) | form filter di dalam `.panelCard` (`padding: var(--space-6)`) | filter dan tabel berada di kartu terpisah; tidak ada `margin-bottom` pada `.filterForm` (`laporan.module.css:96-130`) |

**Nilai yang paling konsisten: 16px** (`--space-4`) di halaman daftar `pendapatan`. Dua outlier jelas: `penggajian/karyawan` 0px dan `penggajian/presensi`/`lembur` 24px.

## Status

Catatan investigasi saja, **belum ada perubahan kode**. Menyamakan kontrol dan jarak menyentuh cycle `GJ` dan mungkin `FND-007` untuk primitive, jadi perlu item backlog dan persetujuan tech lead.

## Rujukan

- `src/modules/penggajian/karyawan/components/karyawan-table.tsx:154-182`
- `src/modules/penggajian/ui/kelas.ts:19,34-41,70-71`
- `src/components/ui/input/input.tsx:100-125,146-233`
- `src/components/ui/select/select-shared.tsx:48-58`, `select.tsx:125-151`
- `src/components/ui/table/table.tsx:216-235`
- `src/app/globals.css:64-79,106,133-137`
