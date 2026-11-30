# Log obrolan — perbaikan layout (lane `obrolan-layout`)

Basis: `main` @ `fb4ccf7`, branch `chore/obrolan-layout`. Semua temuan dari
`docs/INTERNAL-obrolan/*.md` (catatan bersifat read-only) diverifikasi ulang dengan
membaca `file:line` yang dikutip sebelum diperbaiki. Hanya temuan yang masih sesuai
kode saat ini yang diubah. **Perubahan sengaja dibiarkan belum di-commit** untuk
ditinjau user. Tidak ada perubahan logika, query, izin, atau state.

## 1. Daftar perbaikan

### 1.1 Grid wrapper pengeluaran (5 layar) — dikonfirmasi

Pembungkus `<div>`/`<>` antara grid 12 kolom dan `<section className="... col-span-6">`
membuat `col-span-6` tidak berlaku; kolom kiri menyusut. Pembungkus kiri kini menjadi
grid item `min-w-0 col-span-6`, dan `col-span-6` pada `<section>` di dalamnya dihapus.
Susunan dua/aba panel kiri bertumpuk vertikal dengan `marginTop` yang sudah ada
tidak diubah.

- `src/modules/pengeluaran/pembayaran/screen.tsx:95-96`
- `src/modules/pengeluaran/invoice/screen.tsx:63-65` — fragment `<>` di dalam grid
  juga dibuang (tidak membuat DOM, jadi tidak mengubah susunan).
- `src/modules/pengeluaran/penerimaan/screen.tsx:72-73`
- `src/modules/pengeluaran/purchase-order/screen.tsx:99-100`
- `src/modules/pengeluaran/qc/retur-screen.tsx:63-64`

Lima panel yang disebut sebagai "tidak bermasalah" (`pemasok`, `permintaan`,
`pemilihan`, `qc`, `rekonsiliasi`) tetap tidak disentuh.

### 1.2 Kartu tabel produksi → `TableCard` (10 layar / 14 kartu) — dikonfirmasi

Mengikuti pola BOM (`bom-produk/screen.tsx:180-260`): pembungkus `CARD_*` / class
lokal yang langsung mengelilingi `Table` + `TablePagination` diganti
`TableCard.Root` + `TableCard.Header`. Judul `<h2>` berpindah ke `title`;
`SegmentedTabs`, ringkasan total, dan deskripsi masuk ke `contentTrailing` /
`description`. Properti panel tab (`id`, `hidden`, `role`, `aria-labelledby`) dan
semua prop `Table`/paginasi/caption dipertahankan. Import `CARD_*` yang sudah tak
dipakai dibersihkan; kartu non-tabel di file yang sama tidak diubah.

`TableCard.Root` menguasai density lewat context (`table.tsx:118-119,216-235`), jadi
`size` Root disamakan **persis** dengan `size` tabel yang sudah ada — tidak ada
perubahan density:

| Berkas | Root `size` | Catatan |
|---|---|---|
| `produksi/bom-produk/screen.tsx` | `md` | sudah memakai `TableCard` sejak awal, tidak diubah |
| `produksi/perintah-produksi/screen.tsx` | `sm` | filter `SegmentedTabs` jadi `contentTrailing`; class hover/transisi dipertahankan |
| `produksi/perintah-produksi/detail-screen.tsx` | `sm` | kartu detail/form lain tidak disentuh |
| `produksi/perintah-produksi/tambah-screen.tsx` | `sm` | tetap di dalam `Form` |
| `produksi/hasil-produksi/screen.tsx` | `md` | `size="md"` eksplisit sudah ada di tabel; dipertahankan |
| `produksi/hasil-produksi/detail-screen.tsx` | `sm` | pesan error field tetap di bawah tabel dalam kartu |
| `produksi/hasil-produksi/riwayat-screen.tsx` | `sm` | — |
| `produksi/kartu-jam-kerja/screen.tsx` | `sm` | 2 kartu tab; total jam/TKL jadi `contentTrailing`; seleksi tabel tidak diubah |
| `produksi/kartu-jam-kerja/detail-hpp-screen.tsx` | `sm` | 2 kartu; deskripsi simulasi jurnal jadi `description` |
| `produksi/laporan/screen.tsx` | `sm` | 3 panel tab; `TabelLaporan` (tabel+paginasi) tetap apa adanya |
| `produksi/pembelian-bahan/daftar-screen.tsx` | `sm` | filter `SegmentedTabs` jadi `contentTrailing` |

Margin vertikal lama dipertahankan lewat `className` Root: `mt-5` untuk
`CARD_MT5_CLASS`, `mt-4` untuk `CARD_CLASS`/`CARD_COLUMN_CLASS`, `mt-3` untuk
class lokal di `tambah-screen.tsx`.

### 1.3 Jarak filter → tabel 16px (`--space-4`) — dikonfirmasi

- `src/modules/penggajian/karyawan/components/karyawan-table.tsx:182` —
  `TableCard.Root` diberi `mt-[var(--space-4)]`; jarak sebelumnya 0px.
- `src/modules/penggajian/presensi/presensi-screen.tsx:160-178` —
  `cardHeader` berisi `PilihPeriode` + kartu tabel dibungkus `grid gap-[var(--space-4)]`
  di dalam `ui.stack` (`gap-6`); jarak filter→tabel 24px → 16px.
- `src/modules/penggajian/presensi/lembur-screens.tsx:64-84` — pembungkus
  `grid gap-[var(--space-4)]` untuk `PilihPeriode`, notice opsional, dan kartu/empty
  state; tombol aksi tetap berada di `ui.stack` (24px).

Klaim 16px pada pendapatan **masih berlaku sebagian** setelah merge:
`faktur.module.css:153-157`, `pembayaran.module.css:153-157`, dan
`pengiriman.module.css:144-148` memakai `.filterBar { margin-bottom: var(--space-4) }`;
`retur/list-screen.tsx:81` memakai `mb-[var(--space-4)]`. Tiga berkas ini tidak diubah.
Detail path yang sudah stale ada di §2.

### 1.4 Tinggi kontrol — dikonfirmasi

- `src/modules/penggajian/karyawan/components/karyawan-table.tsx:157,168` —
  `Input` sekarang `size="sm"` (14px/20px → 36px dengan padding resep), `Select`
  memakai `className={ui.select}` (`h-[var(--control-height)]`, 14px/20px) seperti
  yang disarankan catatan. Sebelumnya `Input md` 40px (`input.tsx:109-116`) berdampingan
  dengan `Select md` ~36px.
- `src/components/ui/select/select-shared.tsx:56` — resep `md` memakai
  `text-[length:var(--font-size-body)] leading-[var(--line-height-body)]`
  menggantikan `text-md` yang tidak pernah ter-generate (tidak ada `--text-md`
  di `globals.css`; `@theme inline` hanya memetakan tiga token). Diubah **hanya**
  baris resep `md`; `sm`/`lg`, struktur, dan perilaku komponen tidak disentuh.
  Ini satu-satunya perubahan di `src/components/ui/**` pada lane ini (dengan
  persetujuan tech-lead).

### 1.5 Drift token literal — dikonfirmasi sebagian

`height: 48px` → `var(--table-row-height)` pada tiga CSS module yang masih ada:

- `src/modules/pendapatan/faktur/faktur.module.css:242`
- `src/modules/pendapatan/pembayaran/pembayaran.module.css:242`
- `src/modules/pendapatan/pengiriman/pengiriman.module.css:233`

Nilainya identik dengan token `globals.css:110`, jadi tidak ada perubahan visual.

## 2. Temuan catatan yang dibuang / sudah stale (tidak diubah)

| Catatan | Alasan verifikasi |
|---|---|
| Checklist §4.2/§5: "`height: 48px` di lima CSS module pendapatan" | Hanya tiga yang ada saat ini. `jurnal.module.css` dan `retur.module.css` sudah tidak ada; `grep` seluruh `src/**/*.css` hanya menemukan tiga literals + definisi token. Ketiga yang ada sudah diperbaiki. |
| Checklist §4.2/§5: ".searchGrow `min-width: 240px` di enam CSS module pendapatan" | Hanya tiga salinan yang masih ada (`faktur:192`, `pembayaran:192`, `pengiriman:183`). Tidak diubah; lihat §3. |
| Checklist §4.2: ".textarea `min-height: 88px` di `retur.module.css:342`" | Berkas CSS tersebut tidak ada lagi dan tidak ada `88px` sama sekali di `src/**/*.css`. Tidak ada yang diperbaiki; lihat §3 bila nilai itu masih diinginkan. |
| Catatan karyawan §3: "pendapatan `jurnal` 16px via `jurnal.module.css:112-119`" | CSS module tidak ada. `jurnal/screen.tsx:55` sekarang memakai `grid gap-[var(--space-6)]`, sehingga jarak filter→tabel adalah **24px**, bukan 16px. Tidak diubah di lane ini (di luar daftar outlier yang ditugaskan); perlu keputusan terpisah. |
| Catatan karyawan §3: "`pesanan` 16px via `pesanan.module.css:159`" | Berkas tidak ada. Filter sudah berada di dalam `TableCard.Header` (`pesanan/components/pesanan-table.tsx:154` dst.), jadi tidak ada jarak filter→tabel tersendiri. |
| Catatan karyawan §3: "`retur` 16px via `retur.module.css:138-145`" | Path CSS stale, tetapi substansinya masih benar lewat `retur/list-screen.tsx:81` (`mb-[var(--space-4)]`). Tidak diubah. |
| Checklist §4.4: "empat halaman pengeluaran punya grid dengan `<div>` pembungkus" | Lima layar masih benar (lihat §1.1); angka empat sudah stale. Kelima layar diperbaiki. |
| Catatan produksi: `perintah-produksi/detail-screen.tsx:308` sebagai kartu tabel | Baris 308 kini berada di dalam `Notice`; kartu tabel berada di 359-418. Judul dan tabel tetap sesuai deskripsi catatan, jadi temuan inti dipakai dengan line number baru. |
| Catatan produksi: `laporan/screen.tsx:580,606,635` dan `kartu-jam-kerja/screen.tsx:496,599` | Baris-baris itu sekarang adalah `SegmentedTabs`/prop `className`, bukan pembuka kartu; kartu pertama/ke-2/ke-3 laporan ada di 606/632/661 dan panel kartu jam kerja di 494/597. Isi temuan tetap diverifikasi lewat baris baru. |
| Catatan produksi: "`hasil-produksi/screen.tsx` size default `md`" | Sejak merge tabel memakai `size="md"` eksplisit (`screen.tsx:187`). Density efektif tidak berubah; Root `md` dipertahankan, bukan diubah ke `sm`. |
| Catatan pembayaran: perbaikan dengan "ganti `<div>` dengan fragment" | Tidak dipakai: pada `pembayaran`, `penerimaan`, `purchase-order`, dan `retur` ada dua/aba section bertumpuk di dalam pembungkus; menjadikan semuanya grid item akan merusak tumpukan vertikal. Pembungkus dijadikan grid item instead. |

## 3. Keputusan token yang masih dibutuhkan user

Nilai berikut sengaja **tidak** diubah/diciptakan di lane ini karena tidak ada token
resmi dan perubahan menyentuh desain, bukan perbaikan drift:

1. **`min-width: 240px` (`.searchGrow`, 3 salinan: `faktur:192`, `pembayaran:192`,
   `pengiriman:183`).** Perlu token baru mis. `--search-min-width` (atau nama
   disetujui tech lead) sebelum literals diganti. Tiga salinan dibiarkan apa adanya.
2. **`min-height: 88px` (textarea).** Tidak ada lagi di kode saat ini, tetapi bila
   tinggi minimum textarea tetap diinginkan, perlu token baru mis.
   `--textarea-min-height`; jangan menulis angka per modul. Tidak ada penyisipan
   nilai ini pada lane ini.
3. **Density tabel.** `Table size="sm"` menghasilkan header 36px/baris 56px, `md`
   44px/72px (`table.tsx:80-101`), sedangkan token desain 40px/48px. Sesuai instruksi,
   setiap layar mempertahankan `sm`/`md` yang sudah ada (termasuk `md` di
   `hasil-produksi/screen.tsx`). Penyamakan ke token 40/48 akan mengubah density
   banyak layar dan perlu keputusan terpisah (FND-007 + tech lead).
4. **Kelas `text-md` yang belum ter-generate di primitive lain.** Perbaikan di lane
   ini hanya menyentuh resep `Select md`. Pemakaian `text-md` lain — antara lain
   `TableCard.Header` (`table.tsx:275-277`), `select-item.tsx:32,39`,
   `multi-select.tsx:41-42`, dan `_upstream/**` — masih mengandalkan inheritance.
   Perlu keputusan apakah `text-md` dipetakan di `globals.css` atau diganti eksplisit
   dengan token body di semua primitive (`FND-007`).

## 4. Catatan verifikasi

Perubahan ini belum dijalankan melalui gate apa pun (lint/typecheck/test/build/arch)
sesuai pembagian kerja; orkestrator yang menjalankannya sekali per lane. Tidak ada
commit/push/PR dan tidak ada perintah database yang dijalankan. Berkas
`docs/INTERNAL-obrolan/**` tidak disentuh dan tidak ditambahkan ke git.
