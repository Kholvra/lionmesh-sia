# Log audit UI Pendapatan — pelanggan, pesanan, retur (2026-11-30)

Cabang: `chore/pd-ui-customers-orders`. Lingkup: modul `pelanggan`, `pesanan`,
`retur`, rute `pelanggan`/`pesanan`/`retur`/`ketersediaan`/`piutang`, serta
cakupan sidebar untuk rute-rute tersebut dan pengalihan `/pendapatan/laporan`.
Perubahan hanya migrasi UI: alur aksi, skema, perhitungan, dan aturan izin tidak
diubah. Tidak ada perintah verifikasi yang dijalankan di lane ini; orchestrator
menjalankan gate sekali setelah semua lane masuk.

## Kontrak bersama yang dipakai

- Tombol: `Button` / `buttonVariants` dari `@/components/ui/button` (barrel
  keluarga; tidak ada deep import ke `button.tsx`). Tidak ada komponen bernama
  `SubmitButton` di repo; kontrak tombol kirim dipenuhi `Button` dengan
  `loading`/`busy`/`pending` (alias yang sama) atau `FormFooter busy={pending}`.
- Layout dan pesan: `PageHeader`, `PanelHeader`, `Notice`,
  `ActionStateNotice`, `LoadingState`, `ErrorState`, `EmptyState`,
  `NoPermissionState`, `MetricCardGrid`, `Badge`, `SegmentedTabs` (tidak
  dipakai di sini karena filter retur berbasis navigasi server), keluarga
  `Table`/`TableCard`, `useTableState`, `FormField`, `Input`/`TextArea`,
  `Select`/`Select.Item`, `ConfirmDialog`.
- Uang: `formatRupiah` dari `@/lib/format/money` menerima sen bilangan bulat.
  Nilai DB desimal rupiah dikonversi lebih dulu oleh `rupiahKeCents` lokal di
  masing-masing `format.ts`. Semua tampilan uang sekarang bulat dua desimal
  (`Rp 1.250,00`), bukan `Intl.NumberFormat` per modul.
- Tanggal: pembungkus lokal `formatTanggal` / `formatWaktu` meneruskan ke
  `@/lib/format/date` (Asia/Jakarta). Tidak ada `new Date(...)` + `Intl` lokal.
- Izin: hanya `cekIzin(peran, aksi)` dengan `MATRIKS_IZIN`; daftar peran lokal
  di UI dihapus.
- Token: tidak ada hex, px, atau ukuran tetap baru. Semua jarak, warna, dan
  tipografi memakai `var(--...)`; satu-satunya `Intl.NumberFormat` yang tersisa
  adalah `formatAngka` untuk bilangan biasa (bukan uang/tanggal).

## Temuan dan perbaikan per layar

### Pelanggan

| Layar | Temuan | Perbaikan |
| --- | --- | --- |
| Daftar + detail (`screen.tsx`) | `Akses Ditolak` rakitan lokal; header manual; daftar/detail tidak punya pesan galat master | `PageHeader`, state `ErrorState`/`EmptyState`, `Button` tautan; `queries.ts` meneruskan `daftarError`/`terpilihError` secara aditif |
| Tabel pelanggan | `<table>` dan `<select>`/`<input>` lokal, tombol tautan ber-class CSS module, tidak ada state muat | Keluarga `Table` + `TableCard`, `Badge`, `Button`, `Input`, `TableEmptyState`/`TableErrorState`, penanda memuat saat pencarian |
| Form tambah/ubah | Label inline `style={{...}}`, `<button>` submit, notifikasi CSS module | `FormField` (label di atas field), `Input`/`TextArea`, `FormFooter busy`, `ActionStateNotice` |
| Detail pelanggan | Kartu, `<dl>`, dan aksi memakai CSS module; daftar kontak tidak punya penjelasan saat ditutup | `PanelHeader`, daftar token-driven, `Badge`, `Button`, `Notice` untuk kontak terbatasi |
| Status pelanggan | `<button>` + notifikasi lokal | `Button`, `ActionStateNotice`, `ConfirmDialog` dari barrel |
| Batas kredit | Panel inline dengan `<button>`, `<input>`, dan notifikasi lokal | `PanelHeader`, `FormField`, `Input`, `Button`, `FormFooter`, `ActionStateNotice` |
| Route `loading`/`error` | CSS module yang sama dipakai ulang; tombol `<button>` di error boundary | `LoadingState` / `ErrorState` dengan `reset` |

Perilaku `canReadKontak` dari `core/pelanggan` tetap dipakai apa adanya.

### Pesanan

| Layar | Temuan | Perbaikan |
| --- | --- | --- |
| Daftar pesanan | Header manual, filter native `<select>`, tabel CSS module, galat query dibuang | `PageHeader`, `Button`, `Select`, `Input`, tabel + sorting/paging via `useTableState`, `TableErrorState` dengan `router.refresh()` |
| Form pesanan baru/ubah | `<select>`/`<input>` native, tabel baris lokal, `<button>` simpan/hapus, checklist simbol `✓`/`!` | `FormField` + `Select`/`Input` untuk setiap field (label di atas field), `Table` untuk baris, `Button`, `FormFooter`, `Notice`, checklist berbasis teks "Lolos"/"Perlu diperbaiki" |
| Detail pesanan | Kartu ringkasan, notifikasi, tabel, timeline, dan header semuanya CSS module; komentar berbahasa Inggris | `MetricCardGrid`, `Notice`, `PanelHeader`, `Table`, `EmptyState`, komentar dihapus; badge status pindah ke `actions` agar `PageHeader.title` tetap string |
| Panel cek & reservasi stok | `<table>`, `<select>`, `<input>`, `<button>` lokal; lebar `px` | `PanelHeader`, `Table`, `FormField` + `Select`/`Input`, `Button loading`, `EmptyState` saat tidak ada baris |
| Aksi pesanan (verifikasi/revisi/override/batal) | `<textarea>` dan `<button>` lokal, notifikasi CSS module | `TextArea` + `FormField`, `Button`, `Notice`, `PanelHeader`, `ConfirmDialog` dipertahankan |
| Ketersediaan barang | Tabel dan tombol CSS module, galat query dibuang | `PageHeader`, `TableCard` + `TableErrorState`/`TableEmptyState`, `Button`, `cekIzin("cek_alokasi_stok")` untuk aksi alokasi |
| Route `loading`/`error` | CSS module dihapus; belum ada boundary untuk `baru` dan `[id]` | `LoadingState`/`ErrorState` di semua rute pesanan, termasuk file boundary baru |

`queries.ts` kini mengembalikan `{ items, error }`, `{ detail, error }`, dan
`{ ..., error }` secara aditif agar state galat benar-benar berisi pesan
Indonesia. Tidak ada filter, penghitungan, atau aksi yang diubah. Tanggal default
pada formulir (`toISOString().slice(0, 10)`) sengaja tidak diubah karena itu
perilaku, bukan tampilan; tanggal yang ditampilkan tetap lewat helper Jakarta.

### Retur

| Layar | Temuan | Perbaikan |
| --- | --- | --- |
| Daftar retur | Filter `<Link>` ber-class CSS module, form pencarian native, tabel lokal, galat query dibuang | filter tetap navigasi server dengan `buttonVariants` pada `Link`, `Input`/`Button`, `Table` + `TableEmptyState`/`TableErrorState`, `NoPermissionState` |
| Ajukan retur | `<select>`/`<textarea>`/`<input>` dan tombol submit lokal; tidak ada galat referensi | `FormField` + `Select`/`Input`/`TextArea`, `FormFooter busy`, `Notice`, `ErrorState`/`EmptyState` saat faktur tidak tersedia |
| Detail retur | Ringkasan, tabel, notifikasi, dan timeline CSS module; ukuran `max-w-90` | `MetricCardGrid`, `PanelHeader`, `Table`, `Badge`, `Notice`, `EmptyState` / `ErrorState`, lebar memakai `var(--dialog-confirm-width)` |
| Aksi retur (setujui/tolak/QC/batal) | `<button>` dan `<textarea>` lokal | `Button`, `Notice`, `FormField` + `TextArea`, `ConfirmDialog` dipertahankan |
| Route `loading`/`error` | CSS module; boundary tidak ada untuk `baru` dan `[nomor]` | `LoadingState`/`ErrorState` di semua rute retur, termasuk file boundary baru |

Pembulatan ke rupiah penuh sebelum `formatRupiah` dipertahankan karena kolom DB
retur mengizinkan sen; formatter bersama menolak sen bukan nol.

### Rute piutang dan ketersediaan

- `piutang/page.tsx` tidak mengandung UI; layar berada di modul `faktur` (di
  luar file lane ini). File `loading.tsx` dan `error.tsx` ditambahkan agar rute
  punya state bersama.
- `ketersediaan/page.tsx` tidak mengandung UI; state `loading`/`error` ditambahkan,
  dan layar dimigrasi di `pesanan/ketersediaan-screen.tsx`.

## Sidebar dan pengalihan laporan

- Item baru: **Ketersediaan barang** (`/pendapatan/ketersediaan`).
- Gate sesuai layar: Faktur penjualan (`terbitkan_faktur`, `lihat_piutang`),
  Piutang (`lihat_piutang`), Pembayaran (`catat_pembayaran_piutang`,
  `verifikasi_pembayaran_piutang`, `lihat_piutang`), Retur penjualan (lima aksi
  yang sama dengan guard layar), Jurnal penjualan (`lihat_piutang`,
  `lihat_laporan_kas`, `terbitkan_faktur`), Laporan pendapatan
  (`lihat_laporan_penjualan`, `lihat_piutang`, `lihat_laporan_kas`).
- Pelanggan, Pesanan, Pengiriman, dan Ketersediaan sengaja **tanpa `aksi`**:
  guard layar hanya menolak pengguna tanpa peran (`!profile.peran`), sehingga
  membatasi sidebar ke satu peran akan menyembunyikan layar yang sebenarnya
  boleh dibaca. Alasan ini dicatat di sini sesuai permintaan audit.
- `/pendapatan/laporan/page.tsx` sebelumnya selalu mengalihkan ke tab penjualan;
  Finance (hanya `lihat_laporan_kas`) mendarat di halaman "Akses ditolak".
  Pengalihan sekarang memilih tab pertama yang diizinkan (penjualan → piutang →
  kas) dan jatuh ke `/pendapatan` bila tidak ada tab yang diizinkan.

## Temuan di luar lingkup file lane ini

- `src/modules/pendapatan/shared/status-badge.tsx`: masih mengimpor
  `@/components/ui/badge/badge` secara deep dan mendefinisikan ulang
  `StatusOption` yang struktural sama dengan versi barrel; mencatat
  `console.error` untuk status di luar daftar. Tidak diubah sesuai batas lane.
- `src/modules/pendapatan/faktur/piutang-screen.tsx` (milik lane billing):
  masih memakai `faktur.module.css`, `<button>`, `Intl.NumberFormat` uang, dan
  `Intl.DateTimeFormat` lokal. Rute `piutang` sudah diberi boundary bersama,
  tetapi layarnya perlu dimigrasi oleh pemilik modul faktur.
- `src/modules/pendapatan/{pengiriman,faktur,pembayaran,jurnal,laporan}/`:
  masih memakai stylesheet dan formatter lokal. Item sidebar untuk modul tersebut
  sudah diberi gate menurut guard layar masing-masing; migrasi visual bukan
  lingkup lane ini.
- `src/modules/pendapatan/pesanan/calc.ts`: komentar berbahasa Inggris pada
  rumus perhitungan. File logika tidak diubah agar perilaku tetap identik.

## Sengaja dibiarkan

- `formatAngka` pada `pesanan`/`retur` tetap memakai `Intl.NumberFormat` untuk
  bilangan satuan/qty (bukan mata uang dan bukan tanggal).
- Tanggal default input baru tetap memakai `toISOString` (perilaku lama);
  seluruh tanggal yang **ditampilkan** memakai helper Asia/Jakarta.
- Tidak ada perubahan pada aksi server, skema, `calc.ts`, atau modul `shared/`.
- Tidak ada verifikasi build/test/lint/format yang dijalankan di lane ini.
