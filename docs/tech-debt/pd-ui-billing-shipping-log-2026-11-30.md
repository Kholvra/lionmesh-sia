# Audit dan perbaikan UI PD — billing & shipping (2026-11-30)

Cabang: `chore/pd-ui-billing-shipping`. Ruang lingkup: modul `faktur`, `pembayaran`,
`pengiriman`, dan empat direktori rute `src/app/(app)/pendapatan/{faktur,pembayaran,pengiriman}/`.
Tidak ada perubahan pada `src/components/shell/nav.ts` maupun
`src/modules/pendapatan/shared/` (temuan dicatat di bawah). Semua perubahan
bersifat migrasi UI; query, aksi server, kalkulasi, skema, dan kontrak rute tidak
diubah.

## Ringkasan temuan lintas layar

| Temuan | Perbaikan |
| --- | --- |
| Tiga modul CSS (`faktur.module.css`, `pembayaran.module.css`, `pengiriman.module.css`) memuat ~1.369 baris aturan tombol/input/tabel/header yang identik, termasuk `!important`, `48px`, dan warna hardcode | File CSS dihapus; diganti konstanta kelas token-only `ui.ts` per modul (mirip pola `pengeluaran/ui/kelas.ts`) serta komponen bersama |
| `<button>`, `<select>`, `<input>`, `<textarea>` rakitan lokal dan `Link` dengan kelas tombol lokal | `Button`/`buttonVariants` (barrel `@/components/ui/button`), `FormFooter` (submit dengan `busy`/`pending`), `Input`/`TextArea`, `Select`, `Notice`/`ActionStateNotice` |
| Header halaman dan judul panel ditulis manual (breadcrumb, `h1`, `h2`) | `PageHeader` dan `PanelHeader` dari barrel `@/components/ui` |
| State hanya berupa paragraf "kosong"; tidak ada error terpisah; error boundary rute memakai `<button>` lokal | `EmptyState`, `ErrorState`, `LoadingState` dari barrel `@/components/ui` (retry memakai `reset`) |
| Pesan aksi memakai `div.alertBox` dengan `role` manual | `Notice` dengan `tone="error" | "success" | "info"` |
| Format uang lokal memakai `Intl.NumberFormat` dengan desimal tak menentu; tanggal memakai zona lokal server | Pembungkus lokal `formatRupiah` → `formatRupiah` kanonik `@/lib/format/money` (sen bulat), `formatTanggal`/`formatWaktu` → `@/lib/format/date` (Asia/Jakarta), `hariIniJakarta()` untuk nilai awal tanggal di UI |
| Copy menyebut peran tertentu ("Hanya peran Accounting…", "Finance/Gudang…"); satu halaman hanya mengecek `profile.peran` | Copy akses ditolak generik; gating tetap via `cekIzin`, dan untuk pengiriman via keanggotaan `MATRIKS_IZIN` tanpa daftar peran lokal |
| Label status "Draft" (Inggris) | Label tampilan "Draf"; kode status `DRAFT` tidak berubah |
| Nilai inline `style={{ ... }}` dengan `px`/warna token | Dihapus; seluruh layout memakai token `var(--…)` atau kelas bersama |

`SubmitButton` tidak diekspor sebagai komponen terpisah di codebase; kontraknya
ada pada `Button` (`busy`/`pending`/`loading`) dan `FormFooter`, keduanya dipakai
di semua formulir yang dimigrasi.

## Faktur penjualan

### `list-screen.tsx` — daftar faktur
- Temuan: header manual; tombol `Link` berkelas lokal; akses ditolak menyebut peran; tidak ada error state saat pengambilan data gagal; tidak ada empty state eksplisit di luar tabel.
- Perbaikan: `PageHeader` + `buttonVariants` untuk tautan piutang dan pembuat faktur; `ErrorState` untuk akses ditolak dan kegagalan fetch; tabel memakai `EmptyState`; semua kelas berasal dari `ui.ts`.

### `baru-screen.tsx` — buat faktur
- Temuan: header manual; copy akses ditolak menyebut peran; tanggal awal memakai UTC; tidak ada penanganan error maupun kondisi tanpa surat jalan siap faktur.
- Perbaikan: `PageHeader`; `ErrorState` generik untuk akses ditolak/kegagalan fetch; `hariIniJakarta()` untuk tanggal awal; `EmptyState` saat daftar pengiriman kosong. Tarif PPN dan logika pembuatan draf tidak diubah.

### `detail-screen.tsx` — rincian faktur
- Temuan: `titleRow` dan statistik rakitan; tabel dan riwayat memakai CSS lokal serta `style` inline; notifikasi pembatalan memakai `div.alertBox`; tidak ada error state; `notFound()` berisiko tertelan bila fetch dibungkus try/catch.
- Perbaikan: `PageHeader` (judul + status), `PanelHeader`, konstanta `ui.ts`, `Notice` untuk pembatalan, `EmptyState` untuk riwayat kosong, `ErrorState` untuk fetch gagal. `notFound()` dipanggil di luar blok `try/catch` agar 404 tetap berfungsi.

### `piutang-screen.tsx` — daftar piutang & umur faktur
- Temuan: filter memakai `<label>/<input>/<button>` lokal; ringkasan bucket dan tabel memakai CSS lokal dan inline grid; copy "Aging" berbahasa Inggris; tidak ada error state.
- Perbaikan: `PageHeader`, `FormField` + `Input` + `Button` pada filter dengan label di atas kolom, ringkasan dan tabel memakai kelas token, `EmptyState` untuk baris kosong, `ErrorState` untuk fetch gagal, copy "Umur Piutang". Izin `lihat_piutang` tidak diubah.

### `components/faktur-table.tsx`, `components/faktur-form.tsx`, `components/faktur-actions.tsx`
- Temuan: filter rakitan, `<select>` native, daftar barang tanpa state kosong, footer formulir dan aksi memakai tombol lokal, notifikasi sukses/gagal memakai `div.alertBox`.
- Perbaikan: `Input` + `Select` pada filter (URL query tidak diubah), `FormField`/`Input`/`Select`/`TextArea` pada formulir, `FormFooter` dengan `busy={isPending}`, `Notice` untuk hasil aksi, `EmptyState` untuk daftar kosong, `Button`/`buttonVariants` untuk aksi terbit/batal.

## Penerimaan pembayaran

### `list-screen.tsx` — daftar penerimaan
- Temuan: header dan tombol lokal; akses ditolak menyebut peran; tidak ada error state.
- Perbaikan: `PageHeader`, `buttonVariants` untuk tautan faktur dan penerimaan baru, `ErrorState` generik untuk akses ditolak/kegagalan fetch, `EmptyState` pada tabel.

### `baru-screen.tsx` — catat penerimaan
- Temuan: header manual; copy akses ditolak menyebut peran; tanggal UTC; tidak ada error/empty state.
- Perbaikan: `PageHeader`, `ErrorState` generik, `hariIniJakarta()`, `EmptyState` bila tidak ada pelanggan dengan tagihan terbuka. Logika `nominalStr` tidak diubah.

### `detail-screen.tsx` — rincian penerimaan
- Temuan: statistik, tabel alokasi, meta list, dan riwayat memakai CSS lokal serta inline style; status ditampilkan sebagai kode mentah; tidak ada error state; `notFound()` berisiko tertelan.
- Perbaikan: `PageHeader`, `PanelHeader`, `StatusBadge` dari shared, kelas token `ui.ts`, `EmptyState` untuk alokasi/riwayat kosong, `ErrorState` untuk fetch gagal, `notFound()` di luar `try/catch`.

### `components/pembayaran-table.tsx`, `components/pembayaran-form.tsx`, `components/pembayaran-actions.tsx`
- Temuan: filter native, field/textarea lokal, footer submit lokal, `div.alertBox` untuk error/success/catatan pemisahan tugas; `ConfirmDialog` masih diimpor dari jalur dalam.
- Perbaikan: `Input` + `Select`, `FormField`, `TextArea`, `FormFooter`, `Notice`, dan `ConfirmDialog` dari barrel `@/components/ui/dialog`. Simulasi FIFO, status, dan pemeriksaan pembuat vs verifikator tidak diubah.

## Pengiriman & surat jalan

### `list-screen.tsx` — daftar pengiriman
- Temuan: gate hanya `!profile.peran` (bukan `cekIzin`); header dan tombol lokal; tidak ada error state.
- Perbaikan: gate berbasis keanggotaan `MATRIKS_IZIN` (semua peran valid tetap lolos, setara perilaku lama), `canCreate` tetap `cekIzin("buat_pengiriman")`; `PageHeader`, `buttonVariants`, `ErrorState`, `EmptyState`.

### `baru-screen.tsx` — buat pengiriman
- Temuan: header manual; copy akses ditolak menyebut peran; tanggal UTC; tidak ada error/empty state.
- Perbaikan: `PageHeader`, `ErrorState` generik, `hariIniJakarta()`, `EmptyState` bila tidak ada pesanan siap kirim.

### `detail-screen.tsx` — rincian surat jalan
- Temuan: gate hanya `!profile.peran`; kartu/tabel/riwayat memakai CSS lokal dan inline style; notifikasi diterima/dibatalkan memakai `div.alertBox`; tidak ada error state; `notFound()` berisiko tertelan.
- Perbaikan: gate `MATRIKS_IZIN` setara lama, `canAct` tetap `cekIzin("buat_pengiriman")`; `PageHeader`, `PanelHeader`, `Notice`, `EmptyState`, `ErrorState`, `notFound()` di luar `try/catch`; konstanta `ui.ts`.

### `components/pengiriman-table.tsx`, `components/pengiriman-form.tsx`, `components/pengiriman-actions.tsx`
- Temuan: `<select>` filter native, qty kirim `<input>` lokal dengan lebar `px`, footer dan aksi lokal, `div.alertBox`, `ConfirmDialog` dari jalur dalam.
- Perbaikan: `Input` + `Select`, `FormField` + `Input`, `FormFooter`, `Notice`, `ConfirmDialog` dari barrel, `EmptyState`; perhitungan qty, alokasi, dan konfirmasi stok tidak diubah.

## Rute (loading/error boundaries)

Enam berkas rute (`{faktur,pembayaran,pengiriman}/{loading,error}.tsx`) sebelumnya
mengimpor modul CSS yang sama dan memakai `<button>` lokal untuk retry. Semua
kini memakai `LoadingState` / `ErrorState` dari barrel `@/components/ui` dengan
copy Indonesia dan `onRetry={reset}`; `PAGE_CLASS` diambil dari `ui.ts` modul
masing-masing. Rute `baru/` dan `[nomor]/` mewarisi boundary ini, sehingga
setiap layar memiliki state loading/error.

## Temuan di luar ruang lingkup (tidak diubah)

- `src/components/shell/nav.ts`: entri `Pengiriman`, `Faktur penjualan`, `Piutang`,
  dan `Pembayaran` pada siklus Pendapatan tidak memiliki field `aksi`, sementara
  layar terkait melakukan gating. Pengguna tanpa izin tetap melihat tautan dan
  kemudian menerima halaman "Akses ditolak". Disarankan pemilik `nav.ts`
  menambahkan `aksi` (`buat_pengiriman`; `terbitkan_faktur`/`lihat_piutang`;
  `lihat_piutang`; `catat_pembayaran_piutang`/`verifikasi_pembayaran_piutang`).
- `src/modules/pendapatan/shared/status-badge.tsx`: berfungsi sebagai adaptor
  `StatusOption` → `Badge`; tidak ditemukan cacat. Pemeriksaan status di luar
  daftar hanya mencatat `console.error` pada `NODE_ENV !== "production"`.
  Seluruh pemanggil di tiga modul memakai daftar status dari `types.ts`.

## Sengaja tidak diubah

- `actions.ts`, `calc.ts`, `queries.ts`, `schema.ts`, `constants.ts`, dan tes:
  perubahan di sana bukan migrasi UI.
- Kode status domain (`DRAFT`, `DITERBITKAN`, `DICATAT`, dll.), URL, filter query,
  dan pesan server action dipertahankan agar perilaku identik.
- Halaman rute `/pendapatan/piutang/page.tsx` berada di luar direktori rute yang
  ditugaskan; hanya komponen `piutang-screen.tsx` yang diubah.
- Konstanta kelas `ui.ts` sengaja dibuat per modul (duplikat sadar) mengikuti
  pola `pengeluaran/ui/kelas.ts`, agar tidak menambah modul `shared/` baru.
- Gate/check untuk `peran` kosong pada pengiriman diganti dengan pemeriksaan
  keanggotaan `MATRIKS_IZIN` sehingga tidak ada daftar peran lokal baru.

## Verifikasi

`pnpm verify` (lint, typecheck, `arch:check`, 246 tes, dan build) lulus dengan
kode keluar 0. Perbaikan yang menyusul audit: impor `StatusBadge` pada tabel
pengiriman, varian `FormFooter` `danger` pada pembatalan faktur, dan penggunaan
`BigInt(...)` alih-alih literal `0n`/`100n` sesuai target TypeScript proyek.
