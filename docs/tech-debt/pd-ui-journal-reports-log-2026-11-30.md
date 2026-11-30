# Log audit & perbaikan UI — Jurnal & Laporan Pendapatan (30 November 2026)

Branch `chore/pd-ui-journal-reports`, baseline `main` @ `d45ad10`. Lingkup:
`src/modules/pendapatan/jurnal/`, `src/modules/pendapatan/laporan/`, dan rute
`src/app/(app)/pendapatan/{jurnal,laporan}/`. Perubahan bersifat migrasi UI:
alur data, query, filter, dan izin tidak diubah.

## Ringkasan temuan lintas layar
| Temuan | Perbaikan |
|---|---|
| Tombol submit dan pill filter memakai `<button>`/`<a>` + kelas CSS lokal | `Button` dan `buttonVariants` dari barrel `@/components/ui/button`; tautan tetap `Link` GET |
| Dua file CSS modul lokal (`jurnal.module.css`, `laporan.module.css`) berisi kartu, tabel, badge filter, dan tombol | Dihapus; semua gaya memakai komponen bersama + kelas token `var(--…)` |
| Tidak ada `loading.tsx` / `error.tsx`; detail tidak punya `not-found.tsx` | Ditambahkan per rute memakai `LoadingState`, `ErrorState`, `EmptyState` dari `components/ui/states` |
| Pesan "Akses Ditolak" menyebut peran lokal yang tidak cocok dengan gate | `NoPermissionState`; daftar peran diambil dari `MATRIKS_IZIN` lewat `cekIzin` |
| Format uang lokal `Intl.NumberFormat` dengan desimal, tanggal lokal tanpa zona | `formatUang` → `lib/format/money.ts` (rupiah utuh → sen), `formatTanggal` → `lib/format/date.ts` (Asia/Jakarta) |
| Label di atas field memakai `<label>` + `<input>` mentah | `FormField` + `Input` (label selalu di atas field) |
| Pesan validasi memakai `div role="alert"` lokal | `Notice nada="bahaya"` |
| Tabel, header, dan kartu ringkasan ditulis tangan | `Table`/`TableCard`, `TableEmptyState`, `Ringkasan`, `PageHeader` |
| Kode sumber/status masih huruf kapital mesin (`FAKTUR`, `DITERBITKAN`) | Pemetaan label Indonesia di `format.ts`; nilai data tidak diubah |

## Per layar

### `/pendapatan/jurnal` — `jurnal/screen.tsx`

- **Temuan:** tombol cari hand-rolled, tujuh pill filter dari CSS lokal, tabel
  `table/tr/th/td` mentah, pesan kosong tanpa pemulihan, copy akses menyebut
  "Accounting atau Manajemen" padahal `lihat_laporan_kas` juga memberi akses
  Finance, uang/tanggal diformat lokal, tanpa state loading/error rute.
- **Perbaikan:** `Button type="submit"`, pill `buttonVariants` dengan
  `aria-current`, `FormField`/`Input`, `PageHeader`, `Table`/`TableCard`,
  `EmptyState` dengan tautan "Hapus filter" bila filter aktif,
  `NoPermissionState` dengan peran dari `MATRIKS_IZIN`, helper `formatUang` +
  `formatTanggal`, `labelSumber` Indonesia. State rute: `loading.tsx`,
  `error.tsx`.

### `/pendapatan/jurnal/[id]` — `jurnal/detail-screen.tsx`

- **Temuan:** kartu ringkasan dan panel metadata dari CSS lokal, baris jurnal
  tanpa state kosong, tautan kembali memakai kelas tombol lokal, `notFound()`
  tanpa halaman not-found, tanggal/uang diformat lokal, copy akses tidak cocok
  dengan gate.
- **Perbaikan:** `PageHeader back=…`, `Ringkasan`, dua `TableCard` dengan
  `Table`/`TableEmptyState`, metadata dengan elemen `dl` dan kelas token,
  `NoPermissionState` (peran dari matriks), `formatUang`/`formatTanggal`,
  `labelSumber`. State rute: `loading.tsx`, `error.tsx`, `not-found.tsx`.

### `/pendapatan/laporan/kas` — `laporan/kas-screen.tsx`

- **Temuan:** tombol "Tampilkan" dan input bulan hand-rolled, validasi ditulis
  sebagai `div role="alert"`, ringkasan dan tabel dari CSS lokal, tanggal dan
  uang diformat lokal, pesan akses generik, tanpa state loading/error.
- **Perbaikan:** `Button`, `FormField`/`Input type="month"`, `Notice`,
  `Ringkasan`, `Table`/`TableCard`, `EmptyState` dengan tautan periode
  berjalan, `PageHeader` + `LaporanNav` sebagai actions, `formatUang`/
  `formatTanggal`, `labelSumber`; gate tetap `lihat_laporan_kas` dengan peran
  dari `MATRIKS_IZIN`. State rute: `loading.tsx`, `error.tsx`.

### `/pendapatan/laporan/penjualan` — `laporan/penjualan-screen.tsx`

- **Temuan:** sama seperti kas, ditambah nilai `FAKTUR`/`RETUR` dan status
  dokumen ditampilkan dalam kode mesin, label "Qty Terjual" bukan bahasa
  Indonesia, empat kartu ringkasan dan tiga tabel dari CSS lokal.
- **Perbaikan:** `Button`, `FormField`/`Input`, `Notice`, `Ringkasan`, tiga
  `TableCard`, `EmptyState`, `PageHeader` + `LaporanNav`, pemetaan
  `labelJenisDokumen`/`labelStatusDokumen`, "Jumlah Terjual", `formatUang`/
  `formatTanggal`; gate tetap `lihat_laporan_penjualan`. State rute:
  `loading.tsx`, `error.tsx`.

### `/pendapatan/laporan/piutang` — `laporan/piutang-screen.tsx`

- **Temuan:** tombol/input tanggal hand-rolled, validasi lokal, dua tabel dan
  ringkasan total dari CSS lokal, "Aging"/"Bucket" bukan bahasa Indonesia,
  tanggal faktur mentah (`YYYY-MM-DD`), tanpa state loading/error.
- **Perbaikan:** `Button`, `FormField`/`Input type="date"`, `Notice`,
  `Ringkasan`, dua `TableCard`, `EmptyState`, `PageHeader` + `LaporanNav`,
  label "Umur"/"Kelompok Umur", `formatUang`/`formatTanggal`; gate tetap
  `lihat_piutang`. State rute: `loading.tsx`, `error.tsx`.

### `/pendapatan/laporan` (indeks) — `laporan/page.tsx`

- **Temuan:** rute hanya melakukan `redirect("/pendapatan/laporan/penjualan")`,
  tidak ada UI.
- **Keputusan:** tidak diubah; tidak ada komponen atau state yang bisa dimigrasi
  tanpa mengubah perilaku.

### `laporan/components/laporan-nav.tsx`

- **Temuan:** tab laporan berupa `<Link>` dengan kelas CSS lokal dan tanpa
  penanda halaman aktif untuk pembaca layar.
- **Perbaikan:** `buttonVariants` (active = `default`, lainnya = `outline`),
  `aria-current="page"`, gating `canViewPiutang`/`canViewKas` tidak diubah.

## Temuan di luar lingkup (dilaporkan, tidak disentuh)

- `src/components/shell/nav.ts:84-95`: entri "Jurnal penjualan" dan "Laporan
  pendapatan" tidak memiliki `aksi`, sehingga navigasi tetap terlihat oleh
  peran yang ditolak layar. Entri "Laporan pendapatan" juga mengarah ke
  `/pendapatan/laporan` yang redirect ke `penjualan`; Finance (akses
  `lihat_laporan_kas`) akan mendarat di halaman "akses ditolak". Perlu
  keputusan pengguna: beri `aksi` pada tiap entri dan/atau arahkan default ke
  laporan yang diizinkan. `nav.ts` tidak disentuh sesuai pembagian kerja.
- `src/modules/pendapatan/shared/status-badge.tsx`: satu-satunya file di
  `shared/`; memakai `Badge` bersama tetapi masih mencatat pesan konsol
  berbahasa Inggris (`StatusBadge received a status outside its provided list.`)
  dan daftar status disuplai pemanggil. Layar dalam lingkup ini tidak
  menggunakannya, jadi tidak diubah.

## Sengaja tidak diubah

- Query tetap mengembalikan `[]` saat koneksi gagal, sehingga kegagalan query
  tidak dibedakan dari data kosong; mengubahnya masuk ke logika data, bukan
  migrasi UI. Error boundary rute menangani kegagalan render yang dilempar.
- Tidak ada `<select>` native di layar lingkup; filter sumber memakai tautan GET
  dan filter bulan/tanggal memakai input native. `Select` bersama (React Aria,
  client) akan mengubah mekanisme submit GET, jadi tidak dipaksakan.
- Tidak ada komponen `SubmitButton` terpisah di UI bersama baseline; peran itu
  dijalankan oleh `Button type="submit"` dari `@/components/ui/button` (alias
  `busy`/`pending` sudah tersedia untuk form dengan state).
- `formatAngka` pada laporan penjualan tetap memakai `Intl.NumberFormat` untuk
  jumlah barang (bukan mata uang); semua nilai uang memakai `formatUang`.
- `instant = false` dan metadata rute tidak diubah.

## File baru

- Helper: `jurnal/akses.ts`, `jurnal/format.ts`, `laporan/format.ts`.
- State rute: `loading.tsx`/`error.tsx` untuk jurnal, detail jurnal, kas,
  penjualan, piutang; `not-found.tsx` untuk detail jurnal.
- Dihapus: `jurnal/jurnal.module.css`, `laporan/laporan.module.css` (nol
  pemakai setelah migrasi).

Gate `lint`/`typecheck`/`arch:check`/`test`/`build` tidak dijalankan lane ini
sesuai aturan gelombang; orkestrator menjalankannya sekali setelah ketiga lane
selesai.
