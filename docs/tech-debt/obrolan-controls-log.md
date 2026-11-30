# Obrolan fix — kontrol native, state input, dan route state (2026-11-30)

Cabang: `chore/obrolan-controls`, basis `fb4ccf7`. Ruang lingkup: lampiran
`kontrol native per file` dan temuan uncontrolled input di
`docs/INTERNAL-obrolan/*.md`, ditambah `app/(app)/error.tsx` dan
`app/(app)/loading.tsx`. Catatan obrolan **tidak** di-commit dan tidak ikut
`git add`. Semua perubahan dibiarkan belum di-commit; gate dijalankan oleh
orchestrator satu kali per lane.

## STEP ZERO — verifikasi ulang

Setiap `file:baris` yang dikutip dibaca dulu di worktree ini. Catatan dibuat
sebelum lane PD selesai, sehingga sebagian besar entri pendapatan sudah tidak
ada lagi di baris tersebut. Hanya temuan yang masih terlihat sekarang yang
diperbaiki.

## Yang diperbaiki

### Route state

- `src/app/(app)/error.tsx` — gaya inline dan `<button>` retry → `ErrorState`
  dengan `variant="compact"`, `reset={reset}`, copy lama dipertahankan;
  `error.digest` tetap tampil (digabung ke `teks`). `compact` sengaja dipilih
  agar tidak menghasilkan `<main>` kedua di dalam shell.
- `src/app/(app)/loading.tsx` — div `aria-busy` manual → `LoadingState`
  `variant="inline"` (tetap `role="status"`/`aria-busy`, copy "Muat…").
- Tiga error boundary pendapatan (`faktur`, `pembayaran`, `pengiriman`) — retry
  native → `ErrorState variant="compact"` dengan judul/teks dan `reset` lama.

### Tombol dan filter

- `pendapatan/faktur/piutang-screen.tsx:92` — submit native → `Button type="submit"`
  ("Terapkan").
- `pengeluaran/laporan/components/laporan-shell.tsx` — konstanta lokal
  `INPUT`/`TOMBOL`/`KOLOM` dan kunci `KELAS` terkait dihapus; konsumen memakai
  primitive kit.
- Tiga layar laporan pengeluaran (`pembelian`, `pembayaran`, `sisa-utang`) —
  `<button>` submit → `Button`, `<input type="date">` → `DatePickerField`,
  `<select>` → `Select` + `FormField`, raw `<table>` → `Table`/`TableCard`.
  Nama parameter GET (`dari`, `sampai`, `pemasok`, `status`, `perTanggal`),
  nilai awal, batas `max=hariIni`, aksi form, dan copy dipertahankan. Label
  kedua tanggal yang hilang diberi `fieldset`/`legend` + nama aksesibel
  "Dari"/"Sampai" tanpa mengubah teks terlihat.
- `pengeluaran/laporan/components/laporan-filter.tsx` (baru) — adapter klien
  `TanggalFilter` dan `SelectFilter`. `DatePickerField` adalah komponen klien
  berkendali dengan hidden input ISO (`name`), jadi `TanggalFilter` menyimpan
  nilai di `useState` dan meneruskan `value`/`onChange`; komponen di-key menurut
  nilai agar navigasi GET menyegarkan nilai. `Select` memakai `name` dari
  `FormField` sehingga `HiddenSelect` React Aria tetap mengirim `pemasok`/
  `status`; opsi kosong dipertahankan sebagai "Semua …".

### Input tidak terkendali saat paginasi

- `pengeluaran/invoice/components/invoice-form.tsx` — qty/harga → `Input`
  kit yang terikat `qty[index]`/`harga[index]`, plus hidden snapshot
  (`penerimaan_item_id`, `qty`, `harga_satuan_dpp`) untuk baris di luar halaman,
  mengikuti pola `po-form.tsx`. Urutan FormData tetap: baris terlihat lalu
  baris tersembunyi, sesuai parser `ambilBaris`.
- `pengeluaran/invoice/components/invoice-actions.tsx` — tabel koreksi memakai
  state qty/harga per indeks, input terikat state, dan snapshot baris off-page.
- `pengeluaran/qc/components/qc-form.tsx` — `defaultValue` → `value={qty[index]}`;
  snapshot off-page yang sudah ada tetap dipakai.
- `pengeluaran/qc/components/retur-form.tsx` — qty retur dipindah ke state
  ber-kunci `penerimaanItemId`; input terlihat dan hidden snapshot memakai state
  yang sama. Sebelumnya qty yang diketik pada halaman lain hilang saat submit.
- `produksi/perintah-produksi/detail-screen.tsx` — input number qty keluar di
  dialog issue (baris sekarang 503) → `Input type="number"` + `FormField`,
  `min`/`step`/`value`/`onChange` tidak berubah.

### Tabel native

Migrasi ke `Table`/`TableCard.Root` `size="sm"`, caption/aria-label, alignment
numerik, tautan, empty state, dan kunci baris dipertahankan:

- Pendapatan (10): `faktur/components/faktur-form.tsx`,
  `faktur/components/faktur-table.tsx`, `faktur/detail-screen.tsx`,
  `faktur/piutang-screen.tsx`, `pembayaran/components/pembayaran-form.tsx`,
  `pembayaran/components/pembayaran-table.tsx`, `pembayaran/detail-screen.tsx`,
  `pengiriman/components/pengiriman-form.tsx`,
  `pengiriman/components/pengiriman-table.tsx`, `pengiriman/detail-screen.tsx`.
- Pengeluaran laporan (4): `pembelian-screen.tsx`, `pembayaran-screen.tsx`,
  dua tabel di `sisa-utang-screen.tsx` termasuk tabel rekonsiliasi C-009
  (`tfoot` tiga baris tetap ada).
- Pengeluaran operasional (6): tiga tabel di `pembayaran/screen.tsx` dan tiga
  di `rekonsiliasi/screen.tsx`.
- Lainnya (2): `core/master/components/master-detail-panel.tsx` (`MiniTable`)
  dan `penggajian/karyawan/detail-screen.tsx`.

`MiniTable` dan tabel yang sudah berada di dalam kartu lokal memakai
`rounded-none bg-transparent shadow-none ring-0` agar tidak muncul kartu
bertumpuk. Enam sel yang semula `<th scope="row">` diberi `role="rowheader"`
pada `Table.Cell` agar semantik baris tidak turun.

## Dropped stale — tidak disentuh

| Temuan lama | Alasan |
|---|---|
| `pendapatan/{pelanggan,pesanan}/error.tsx:18` | Sudah `ErrorState` dari kit; tidak ada `<button>` retry. |
| `pendapatan/jurnal/detail-screen.tsx:140`, `jurnal/screen.tsx:123,135` | Sudah `TableCard`/`Table`. |
| `pendapatan/laporan/kas-screen.tsx:89,135` | Sudah `Button` + `TableCard`/`Table`. |
| `pendapatan/laporan/penjualan-screen.tsx:101,157,203,241` | Sudah `Button` + tiga `TableCard`/`Table`. |
| `pendapatan/laporan/piutang-screen.tsx:94,125,159` | Sudah `Button` + `TableCard`/`Table`. |
| `pendapatan/pelanggan/components/pelanggan-table.tsx:79` | Sudah `TableCard`/`Table`. |
| `pendapatan/pesanan/components/{alokasi-stok-panel.tsx:114,pesanan-form.tsx:262,pesanan-table.tsx:64}`, `pesanan/detail-screen.tsx:159`, `pesanan/ketersediaan-screen.tsx:71` | Seluruhnya sudah `TableCard`/`Table`. |
| `pendapatan/retur/components/{retur-form.tsx:171,retur-table.tsx:26}`, `retur/detail-screen.tsx:141`, `retur/list-screen.tsx:110` | Sudah `Button` + `TableCard`/`Table`. |
| "5 tombol filter PD" (jurnal, kas, penjualan, piutang laporan, retur list) | Semua sudah memakai `Button` atau `buttonVariants`; tidak ada submit native. |
| "6 tabel di tiga layar laporan pengeluaran" | Hitungan lama; worktree hanya punya 4 tabel (1/1/2), semuanya sudah dimigrasi. |
| "1 `<input>` native" di ringkasan | Count lama tidak menghitung lima `<input type="date">` di laporan pengeluaran; semuanya ikut dimigrasi. Di SPK, baris kutipan 396 sudah bergeser menjadi 503; temuan aslinya masih ada dan diperbaiki di baris 503. |
| `qc/retur-form.tsx:187` klaim `defaultValue` | Di worktree baris itu adalah hidden snapshot `value=""`, bukan `defaultValue`. Masalah kehilangan qty saat paginasi tetap nyata dan diperbaiki lewat state ber-kunci. |
| `pembayaran/components/catat-form.tsx:107` (`Input type="date"`) | Sudah memakai `Input` kit dan bukan bagian dari temuan kontrol native; sengaja tidak diubah. |
| Dua `<input>` native lain di `produksi/perintah-produksi/detail-screen.tsx:432,443` (form ubah SPK) | Di luar temuan `file:baris` yang ditugaskan; dicatat untuk lane berikutnya, tidak diubah di sini. |

Tombol native lain yang baru terlihat di `pendapatan/{faktur,pembayaran,pengiriman}/components/*-actions.tsx`
juga di luar lampiran dan sengaja dibiarkan; perubahan di sana bukan bagian dari
temuan yang diverifikasi ulang.

## Kebutuhan varian densitas (tidak dibuat sendiri)

- `TableSize` kit hanya `sm` (kepala 36px, baris 56px, `px-5 py-3`) dan `md`
  (44px/72px, `px-6 py-4`). Tabel lama memakai kepala 40px, baris 48px,
  `px-4 py-3`; `MiniTable` lebih padat lagi (8px/12px, header ukuran label).
  `sm` adalah pendekatan terdekat, bukan padanan piksel. Perlu varian baru di
  kit (mis. `xs`/`compact` yang memakai token `--table-header-height`,
  `--table-row-height`, dan padding 12/16px), bukan tabel paralel di modul.
- Kit belum punya `Table.Footer`; tabel C-009 memakai `<tfoot>` semantik dengan
  `th scope="row"` dan `Table.Cell`/kelas token. `Table.Foot` bisa ditambahkan
  di kit jika pola ini berulang.
- `Table.Cell` hanya merender `<td>`; `role="rowheader"` dipakai untuk
  mengembalikan semantik `<th scope="row">` pada tabel yang memang memilikinya.

## Catatan verifikasi

Tidak ada lint, typecheck, test, build, `arch:check`, atau formatter yang
dijalankan di lane ini. Pemeriksaan yang dilakukan: verifikasi `file:baris`
terhadap worktree, inspeksi manual diff, dan penelusuran mental alur FormData
GET (`dari`/`sampai`/`pemasok`/`status`/`perTanggal`) serta urutan hidden
snapshot pada FormData aksi server. Gate dijalankan sekali oleh orchestrator.
