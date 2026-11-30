# 2026-11-30 — Checklist konsistensi UI dan inventaris seluruh aplikasi

Dokumen kerja sementara di `docs/obrolan/`. Setelah terbukti dipakai untuk semua halaman, pindahkan ke `docs/design/`. Persetujuan tech lead sudah diberikan untuk menyelaraskan `docs/design/**` lebih dulu.

## 1. Sumber kebenaran yang dipakai

- Token: `src/app/globals.css` (`--space-*`, `--font-size-*`, `--radius-*`, `--control-height`, `--table-row-height`, `--table-header-height`, `--layout-*`).
- Geometri shell: kode yang berjalan. Sidebar `--layout-sidebar-width: 220px` (`globals.css:117`), dipakai `sidebar.tsx:93` dan `(app)/layout.tsx:30`; konten mulai x=252, lebar 996 di 1280, 1156 di 1440, maks 1440.
- Komposisi: `docs/design/LAYOUTS.md` bagian 1 dan pola halaman. Angka lama 200px/x232/1016 di bagian 12 sudah diselaraskan.
- Kontrak komponen: `docs/design/COMPONENTS.md`, dengan catatan nama prop kit yang sebenarnya (`COMPONENTS.md:15,152`): Button memakai `default/secondary/outline/ghost/link/destructive/destructive-outline`, bukan `primary/danger`.

## 2. Checklist "halaman yang benar"

Berlaku untuk semua halaman kecuali seluruh grup auth.

| Aspek | Patokan | Cara cek |
|---|---|---|
| Shell | Sidebar 220px, `main` `ms-[var(--layout-sidebar-width)] p-[var(--layout-page-gap)]`, tanpa padding lokal tambahan | `layout.tsx:30`, `sidebar.tsx:93` |
| Lebar | `max-w-[var(--layout-content-max)]`, tidak ada `max-w-[1156px]` atau angka lain | pemindai `literal-offtoken` + grep |
| PageHeader | Satu header per halaman; breadcrumb, judul, deskripsi; `PageHeader` dari kit | inspeksi TSX |
| Kartu | `p-[var(--space-5)]` (20px) atau `TableCard.Root` yang mengelola padding sendiri; tidak keduanya sekaligus | inspeksi + `literal-offtoken` |
| Tabel | `Table`/`TableCard` dari `@/components/ui/table`, caption, `TableEmptyState`, paginasi bila ada | pemindai `native-control` |
| Density tabel | Token 40px header / 48px baris. Primitive `Table size="sm"` menghasilkan 36/56 dan `md` 44/72 — catat sebagai penyimpang bila dipakai | `table.tsx:80-101` |
| Kontrol | `Button`, `Input`, `InputBase`, `Select`, `DatePickerField`, `FormField` dari kit; tidak ada `<button>`, `<select>`, `<input type=...>`, `<textarea>` mentah | pemindai `native-control-no-kit` |
| Tinggi kontrol | Token `--control-height: 36px`. `Input md` saat ini 40px (`input.tsx:109-116`), `Select md` ±36px karena `text-md` tidak ter-generate | catatan `2026-11-30-karyawan-control-dan-jarak.md` |
| Variant/size | Sesuai prop kit; alias lama hanya pada `FormFooter` (`primary/secondary/ghost/danger`, `form-footer.tsx:15-26`) | pemindai `prop` |
| Warna dan nilai | Semua lewat `var(--token)`; tidak ada hex, px arbitrary, atau font 11/15px di konsumen | pemindai `hex`, `literal-offtoken` |
| Jarak filter → tabel | Patokan 16px (`--space-4`), seperti halaman daftar pendapatan. Pengecualian harus dicatat | inspeksi per halaman |
| Penjajaran | Kontrol dalam satu toolbar punya tinggi sama; kalau ada label/hint di satu field, field lain menyediakan ruang yang setara | verifikasi visual 1280px |
| State | loading, empty, error, unauthorized harus ada; empty bukan tabel kosong tanpa pesan | inspeksi |
| Akses | Izin dari `MATRIKS_IZIN`/`cekIzin`, bukan literal peran di layar | inspeksi |

## 3. Cara menjalankan pemeriksaan

```bash
node scripts/audit-ui-consistency.mjs
```

Skrip read-only di `scripts/audit-ui-consistency.mjs`, tanpa dependency, tanpa menulis berkas. Cakupan: 362 file konsumen `.tsx`/`.css`. Dikecualikan: `src/components/ui/**` (primitive), `src/app/globals.css` (sumber token), seluruh auth — termasuk `(auth)`, `auth/*`, `auth-*`, `sign-out-*` — serta `proxy`/`middleware`.

Kategori keluaran:

- `hex`, `literal-offtoken`, `calc-literal`, `unknown-var`, `native-control-no-kit` → cacat keras.
- `literal-token` → nilainya sama token tapi ditulis literal; lebih baik `var(--...)`.
- `native-control` → kontrol native di berkas yang juga mengimpor kit; perlu ditinjau.
- `tailwind-scale`, `prop` → inventaris untuk tinjauan, bukan otomatis cacat.

Pemindaian statis tidak bisa membuktikan penjajaran visual, jadi checklist nomor 11–13 tetap perlu verifikasi browser 1280px.

## 4. Hasil pemindaian

Total 766 temuan: 60 cacat keras, 7 literal angka yang sama token, 279 pemakaian skala Tailwind bernama, 420 prop `variant`/`size`.

### 4.1 Cacat keras

| Kategori | Jumlah | Distribusi |
|---|---:|---|
| Kontrol native tanpa kit | 53 | `modules/pendapatan` 33, `modules/pengeluaran` 13, `app` 4, `modules/core` 1, `modules/penggajian` 1, `modules/produksi` 1 |
| `min-width: 240px` di luar token | 6 | `.searchGrow` di enam CSS module pendapatan |
| `min-height: 88px` di luar token | 1 | `.textarea` di `retur.module.css:342` |
| Hex mentah di konsumen | 0 | semua hex hanya ada di definisi token |

Rincian kontrol native:

- `<table>` 39: 33 di pendapatan, 13 total pengeluaran (termasuk 6 tabel di tiga layar laporan dan 6 di pembayaran/rekonsiliasi), 1 di `core/master/components/master-detail-panel.tsx:266`, 1 di `penggajian/karyawan/detail-screen.tsx:108`.
- `<button>` 13: 4 tombol retry di `error.tsx` pendapatan, 5 tombol submit filter di laporan/piutang/jurnal/retur, 3 tombol submit di laporan pengeluaran, 1 di `pendapatan/faktur/piutang-screen.tsx:92`.
- `<input>` 1: `produksi/perintah-produksi/detail-screen.tsx:396`, input number qty keluar di dialog issue.

Daftar `file:baris` lengkap ada di lampiran bawah.

### 4.2 Kenapa nilai tambahan itu muncul

- `.searchGrow { min-width: 240px; }` — menjaga kolom pencarian tidak kolaps saat filter diasah. Kebutuhannya nyata, tetapi tidak ada token untuk 240px. Rekomendasi: tambahkan token `--search-min-width` (atau setara) lewat tech lead, lalu ganti enam salinan.
- `.textarea { min-height: 88px; }` — textarea multi-baris butuh tinggi minimum; tidak ada token. Rekomendasi sama: token baru, bukan angka di tiap modul.
- `height: 48px` di lima CSS module pendapatan sama persis dengan `--table-row-height`. Ini drift murni: ganti `var(--table-row-height)`.
- `ml-0`, `mr-0`, `mb-0`, `p-0` mendominasi 279 pemakaian skala Tailwind (236 dari 279). Itu reset yang diwariskan dari adopsi komponen, bukan nilai desain baru; boleh dibiarkan, tetapi jangan dijadikan alasan menambah angka baru.
- Tabel native di pendapatan berasal dari era CSS module sebelum `Table` kit diadopsi. Sebagian butuh density padat yang belum tersedia di kit — itu alasan untuk memperluas `Table`, bukan membuat tabel baru.
- Tombol native memakai `styles.primaryButton`, `styles.secondaryButton`, atau `KELAS.tombol`; semuanya menduplikasi `Button`/`buttonVariants`. Tidak ada alasan fungsional.
- Input number di dialog SPK ditulis langsung; `Input` kit sudah menerima `type="number"` dan bisa dibungkus `FormField`.

### 4.3 Prop yang terlihat menyimpang tetapi tidak cacat

- `variant="danger"` di `penggajian/karyawan/components/nonaktif-form.tsx:59` adalah prop `FormFooter`, bukan `Button`; `FormFooter` memang punya alias `danger` yang dipetakan ke `destructive` (`form-footer.tsx:15-26`).
- `size="md"` di `bom-produk/screen.tsx:180`, `penerimaan-table.tsx:121`, `permintaan-table.tsx:121`, dan `hasil-produksi/screen.tsx:187` adalah prop sah `TableCard.Root`/`Table`.
- `size="default"` di `dashboard/refresh-button.tsx:16` adalah prop sah `Button`.
- Tidak ada `Button variant="primary"` atau `variant="danger"` yang salah arah.

### 4.4 Penyimpangan yang sudah ditemukan sebelumnya dan belum masuk pemindai

- Jarak filter → tabel: pendapatan 16px, karyawan 0px, presensi/lembur 24px, perintah produksi 20px, BOM filter di dalam `TableCard.Header`.
- Kartu produksi: hanya BOM yang memakai `TableCard`; sepuluh layar lain memakai `CARD_*` ber-`p-20`.
- Tinggi kontrol: `Input md` 40px vs `Select md` ±36px di `karyawan-table.tsx:157,168`.
- Density tabel: `Table sm/md` tidak sama dengan token 40/48.
- Empat halaman pengeluaran punya grid dengan `<div>` pembungkus tanpa `col-span-*`, membuat kolom kiri menyusut.

## 5. Rekomendasi urutan

1. **P1 — kontrol native.** Ganti 13 `<button>` dan 1 `<input>` dengan `Button`/`Input`; ini menyentuh `PD`, `PG`, `GJ`, `PR`, dan shell. Tidak ada perubahan primitive.
2. **P1 — tabel native.** Migrasikan 39 `<table>` ke `Table`/`TableCard` per siklus. Kalau density padat diperlukan, ajukan penambahan varian ke `FND-007`; jangan menulis tabel paralel.
3. **P2 — jarak dan kartu.** Tetapkan 16px sebagai jarak filter→tabel, dan satu pola kartu per jenis halaman. Seragamkan lima layar pengeluaran yang kolom kirinya menyusut.
4. **P2 — tinggi kontrol.** Samakan `Input` dan `Select` ke `--control-height: 36px`. Perbaikan resep `Select` menyentuh `FND-007`; sementara itu konsumen bisa memakai `ui.select` dan `size="sm"`.
5. **P3 — token gaps.** Tambah token untuk `min-width` pencarian dan `min-height` textarea; ganti `height: 48px` literal dengan `var(--table-row-height)`.
6. **P3 — verifikasi visual.** Jalankan pemeriksaan 1280px per pola halaman untuk menangkap ketidaksejajaran yang tidak terlihat oleh pemindai.

Semua perbaikan tetap satu item/branch/cycle sesuai aturan repo. Dokumen ini hanya memetakan; tidak ada perubahan kode aplikasi.

## Lampiran — kontrol native per file

```text
src/app/(app)/pendapatan/faktur/error.tsx:18                         <button>
src/app/(app)/pendapatan/pelanggan/error.tsx:18                      <button>
src/app/(app)/pendapatan/pengiriman/error.tsx:18                     <button>
src/app/(app)/pendapatan/pesanan/error.tsx:18                        <button>
src/modules/core/master/components/master-detail-panel.tsx:266      <table>
src/modules/pendapatan/faktur/components/faktur-form.tsx:182         <table>
src/modules/pendapatan/faktur/components/faktur-table.tsx:64         <table>
src/modules/pendapatan/faktur/detail-screen.tsx:124                  <table>
src/modules/pendapatan/faktur/piutang-screen.tsx:92,137              <button>, <table>
src/modules/pendapatan/jurnal/detail-screen.tsx:140                  <table>
src/modules/pendapatan/jurnal/screen.tsx:123,135                     <button>, <table>
src/modules/pendapatan/laporan/kas-screen.tsx:89,135                 <button>, <table>
src/modules/pendapatan/laporan/penjualan-screen.tsx:101,157,203,241  <button>, 3× <table>
src/modules/pendapatan/laporan/piutang-screen.tsx:94,125,159         <button>, 2× <table>
src/modules/pendapatan/pelanggan/components/pelanggan-table.tsx:79   <table>
src/modules/pendapatan/pembayaran/components/pembayaran-form.tsx:192 <table>
src/modules/pendapatan/pembayaran/components/pembayaran-table.tsx:64 <table>
src/modules/pendapatan/pembayaran/detail-screen.tsx:140              <table>
src/modules/pendapatan/pengiriman/components/pengiriman-form.tsx:178 <table>
src/modules/pendapatan/pengiriman/components/pengiriman-table.tsx:64 <table>
src/modules/pendapatan/pengiriman/detail-screen.tsx:120              <table>
src/modules/pendapatan/pesanan/components/alokasi-stok-panel.tsx:114 <table>
src/modules/pendapatan/pesanan/components/pesanan-form.tsx:262       <table>
src/modules/pendapatan/pesanan/components/pesanan-table.tsx:64       <table>
src/modules/pendapatan/pesanan/detail-screen.tsx:159                 <table>
src/modules/pendapatan/pesanan/ketersediaan-screen.tsx:71            <table>
src/modules/pendapatan/retur/components/retur-form.tsx:171           <table>
src/modules/pendapatan/retur/components/retur-table.tsx:26           <table>
src/modules/pendapatan/retur/detail-screen.tsx:141                   <table>
src/modules/pendapatan/retur/list-screen.tsx:110                     <button>
src/modules/pengeluaran/laporan/pembayaran-screen.tsx:96,109         <button>, <table>
src/modules/pengeluaran/laporan/pembelian-screen.tsx:104,117         <button>, <table>
src/modules/pengeluaran/laporan/sisa-utang-screen.tsx:111,124,175    <button>, 2× <table>
src/modules/pengeluaran/pembayaran/screen.tsx:114,158,269           3× <table>
src/modules/pengeluaran/rekonsiliasi/screen.tsx:148,185,255         3× <table>
src/modules/penggajian/karyawan/detail-screen.tsx:108                <table>
src/modules/produksi/perintah-produksi/detail-screen.tsx:396        <input type="number">
```
