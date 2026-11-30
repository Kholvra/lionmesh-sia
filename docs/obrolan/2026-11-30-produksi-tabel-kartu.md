# 2026-11-30 — Audit tabel dan kartu di modul produksi

Foto: [`screenshots/2026-11-30-08-perintah-produksi.png`](screenshots/2026-11-30-08-perintah-produksi.png) dan [`screenshots/2026-11-30-09-bom-produk.png`](screenshots/2026-11-30-09-bom-produk.png).

## Jawaban singkat

**Ya, semua layar produksi yang menampilkan tabel sudah memakai family `Table` global**, bersama `TableEmptyState`, `TablePagination`, dan `useTableState`. Tidak ada `<table>` mentah di `src/modules/produksi/**`. Yang berbeda bukan komponen tabelnya, melainkan **pembungkus kartu dan density-nya**.

## Kenapa Perintah produksi beda dari BOM

| Aspek | BOM (`bom-produk/screen.tsx:180-260`) | Perintah produksi (`perintah-produksi/screen.tsx:234-298`) |
|---|---|---|
| Kartu | `TableCard.Root size="md"` | `<section className={CARD_MT5_CLASS}>` + transisi hover |
| Judul | `TableCard.Header` dengan badge `N produk` | `<h2>` biasa |
| Filter | input + tombol di `contentTrailing` header | `SegmentedTabs` di dalam kartu |
| Padding kartu | root tanpa padding; header `px-4 md:px-6 py-5` (`table.tsx:226-229,267-268`) | `p-[var(--space-5)]` mengelilingi **semua** konten (`page-classes.ts:15-16`) |
| Table size | default `md`, diwariskan dari kartu (`table.tsx:118-119`) | `size="sm"` (`screen.tsx:250`) |

Jadi di foto #1 tabel dan tab filter masuk ~20px dari tepi kartu, sementara di foto #2 header tabel mepet tepi kartu dan baris tabel menempati lebar penuh. Itu "padding tambahan" yang terlihat.

Density juga ikut beda (`table.tsx:80-101`): `sm` = header `h-9`, baris `h-14`, sel `px-5`; `md` = header `h-11`, baris `h-18`, sel `px-6`. Aturan desain menyebut baris tabel 48px dan kontrol 36px — perintah produksi memakai `sm` (56px/baris), BOM memakai `md` (72px/baris). Perlu dicek mana yang sesuai `DESIGN_TOKENS.md` / `LAYOUTS.md` sebelum menyamakan.

`SegmentedTabs` sendiri punya latar `bg-[var(--bg-subtle)]` dan `p-[var(--space-1)]` (`segmented-tabs.tsx:32`), jadi strip abu-abu di foto #1 berada di dalam padding kartu, bukan padding tambahan dari tab.

## Inventaris seluruh layar produksi

Semua entri di bawah memakai `Table` dari `@/components/ui/table`.

| Layar | Kartu pembungkus | Table size |
|---|---|---|
| `bom-produk/screen.tsx` | `TableCard.Root size="md"` + `TableCard.Header` | diwariskan `md` |
| `perintah-produksi/screen.tsx` | `CARD_MT5_CLASS` (p-5) | `sm` |
| `perintah-produksi/detail-screen.tsx:308` | `CARD_COLUMN_CLASS` (p-5) | `sm` |
| `perintah-produksi/tambah-screen.tsx:435` | class lokal `px-5 py-[var(--space-3)]` | `sm` |
| `hasil-produksi/screen.tsx:174` | `CARD_MT5_CLASS` (p-5) | default `md` |
| `hasil-produksi/detail-screen.tsx:476` | `CARD_CLASS` (p-5) | `sm` |
| `hasil-produksi/riwayat-screen.tsx:131` | `CARD_COLUMN_CLASS` (p-5) | `sm` |
| `kartu-jam-kerja/screen.tsx:433,496,599` | `CARD_CLASS` / `CARD_COLUMN_CLASS` (p-5) | `sm` |
| `kartu-jam-kerja/detail-hpp-screen.tsx:515,582` | `CARD_MT5_CLASS` (p-5) | `sm` |
| `laporan/screen.tsx:580,606,635` | `CARD_COLUMN_CLASS` (p-5) | `sm` (lewat `TabelLaporan`) |
| `pembelian-bahan/daftar-screen.tsx:290` | `CARD_COLUMN_CLASS` (p-5) | `sm` |

Tanpa tabel (form/detail): `bom-produk/versi-baru-screen.tsx`, `pembelian-bahan/screen.tsx`, serta bagian detail di `perintah-produksi/detail-screen.tsx:277` dan `hasil-produksi/detail-screen.tsx`.

Ringkasnya: **hanya BOM yang memakai `TableCard`**. Sepuluh layar lain membungkus `Table` dengan kartu `CARD_*` dari `page-classes.ts` yang punya `p-[var(--space-5)]`. Itu sumber ketidakkonsistenan visualnya, bukan penggunaan tabel yang berbeda.

## Hal lain yang terlihat di foto

- Foto #1: tombol tambah SPK diganti pesan `Pembuatan SPK dibatasi hanya untuk peran Produksi (Aktor saat ini: Purchasing)` oleh `perintah-produksi/screen.tsx:218-230` karena `can("create_spk")` false. Ini gate peran yang disengaja, bukan error render.
- Kedua foto menampilkan empty state dari `TableEmptyState` (`perintah-produksi/screen.tsx:275`, `bom-produk/screen.tsx:228`). Apakah datanya memang kosong perlu dicek terpisah; tidak bisa disimpulkan dari screenshot.

## Status

Catatan investigasi saja, **belum ada perubahan kode**. Menyamakan kartu menyentuh cycle `PR`, jadi perlu item backlog dan persetujuan tech lead. `src/components/ui/**` milik `FND-007` — jangan mengubah `TableCard` atau `page-classes.ts` dari sini.

## Rujukan

- `src/components/ui/table/table.tsx:80-101,118-119,216-235,252-296`
- `src/components/ui/page-classes.ts:8-16`
- `src/components/ui/segmented-tabs.tsx:32`
- `src/components/ui/README.md:5-15`
