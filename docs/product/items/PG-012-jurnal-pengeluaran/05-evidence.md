# PG-012 — Evidence

- Tanggal: 2026-12-12
- Lingkungan: Next.js 16.4.6 dev (`localhost:3001`), Supabase lokal Docker, dataset `0016`, Node 24
- Prasyarat: `pnpm db:reset && pnpm db:seed:local`, lalu `pnpm dev`
- Perintah bukti: `node scripts/dataset/verify-ui-pg012.mjs` (login per peran lewat Supabase Auth, lalu ambil halaman)

## Hasil AC

| AC | Hasil | Bukti |
|---|---|---|
| AC-01 | ✅ | `verify-ui-pg012` → tabel daftar hanya memuat Penerimaan barang, Invoice pemasok, Pembayaran pemasok; tidak ada label siklus lain. `112 jurnal` pada dataset `0016`. |
| AC-02 | ✅ | `?sumber=INVOICE_PEMASOK` → jumlah baris lebih kecil dari tanpa filter (42 dari 112). |
| AC-03 | ✅ | Detail memuat `Baris Jurnal`, `Akun`, `Peran Akun`, `Debit`, `Kredit`. |
| AC-04 | ✅ | Total debit = total kredit pada detail yang diuji. SQL: dari 1041 jurnal di DB lokal, **0** yang `sum(debit) <> sum(kredit)`. |
| AC-05 | ✅ | Tautan sumber menuju `/pengeluaran/penerimaan?penerimaan=`, `/pengeluaran/invoice-pemasok?invoice=`, `/pengeluaran/pembayaran?bayar=`. |
| AC-06 | ✅ | Fixture manual (lihat bawah): pembalik yang jurnal asalnya `PENERIMAAN_BARANG` tampil, pembalik yang asalnya `FAKTUR` tidak tampil. |
| AC-07 | ✅ | Login `karyawan@lionmesh.test` → teks `tidak berwenang` pada daftar maupun detail; query tidak dijalankan. |
| AC-08 | ✅ | Tidak ada form POST dan tidak ada input `debit`/`kredit`/`akun_id` pada daftar maupun detail. `queries.ts` hanya `select`. |
| AC-09 | ✅ | `?q=zzz-tidak-ada` → `Tidak ada jurnal ...` (empty state, bukan halaman kosong). |
| AC-10 | ✅ | `/pengeluaran/jurnal/bukan-uuid` → respons server memuat `Jurnal tidak ditemukan` dan tidak merender tabel jurnal. |

```
$ node scripts/dataset/verify-ui-pg012.mjs
PASS AC-01 daftar hanya memuat sumber pengeluaran
PASS AC-02 filter sumber mempersempit daftar
PASS AC-03 detail menampilkan akun, peran, debit, kredit
PASS AC-04 total debit sama dengan total kredit
PASS AC-05 nomor transaksi asal menuju dokumen sumber yang benar
PASS AC-09 daftar kosong memakai empty state
PASS AC-10 id tidak valid menghasilkan not found
PASS AC-07 peran tanpa izin ditolak sebelum query
PASS AC-08 halaman tidak menawarkan aksi tulis
[verify:pg012] 9/9 lulus
```

## Fixture AC-06

Seed tidak memuat satu pun jurnal `PEMBALIKAN`, jadi AC-06 tidak bisa diuji dari data bawaan. Fixture dibuat di DB lokal, diuji, lalu DB direset ulang. Trigger `check_jurnal_balance` menolak jurnal tanpa dua baris detail, dan `trg_prevent_jurnal_mutation` menolak penghapusan jurnal yang sudah diposting — karena itu pembersihan dilakukan dengan `pnpm db:reset`.

```sql
-- dua jurnal pembalik berpasangan detail 1/1 (debit/kredit)
-- UJI-BALIK-PENJUALAN -> jurnal asal FAKTUR              (harus TIDAK tampil)
-- UJI-BALIK-BELI      -> jurnal asal PENERIMAAN_BARANG   (harus tampil)
```

Hasil:

```
status: 200
pembalik dari penerimaan tampil : true
pembalik dari penjualan tampil  : false
```

## Bukti visual (1280px)

| Berkas | Isi |
|---|---|
| `screenshots/daftar-jurnal.png` | Daftar 112 jurnal, filter sumber, pencarian, enam kolom |
| `screenshots/daftar-kosong.png` | Empty state saat pencarian tidak menemukan apa pun |
| `screenshots/detail-jurnal.png` | Detail: akun 120/202, peran, debit, kredit, total sama |

## Cacat yang ditemukan dan TIDAK diperbaiki di sini

Pada 1280px kolom **Total Kredit** di daftar terpotong di tepi kanan, sehingga nilai rupiahnya tidak terbaca utuh. Cacat ini tidak berasal dari layar PG-012 melainkan dari lebar tabel pada primitif bersama.

Keadaannya, dari dua pengukuran:

| Viewport | Lebar area konten | Lebar tabel | Sel melewati batas |
|---|---|---|---|
| 1408 CSS | ~1156 px | 1109 px | **0** (muat, tidak ada yang terpotong) |
| 1280 CSS | 996 px | tabel butuh >996 px | kolom **Total Kredit** terpotong di tepi kanan |

Jadi tabel ini **tidak bermasalah di 1408**, dan mulai terpotong di 1280. `TableRoot` sebenarnya sudah membungkus `<table>` dengan `overflow-x-auto`, dan elemen `<table>`-nya memakai `w-full overflow-x-hidden`. Apakah wrapper itu benar-benar bisa digulir pada 1280 belum terbukti: satu pengukuran di 1280 melaporkan `scrollWidth == clientWidth == 996` (tidak ada yang bisa digulir) sementara kolom terakhir terpotong, tetapi pengukuran itu belum berhasil saya ulang secara terkendali.

Karena itu mekanismenya **belum saya simpulkan**. Yang pasti: pada 1280 isinya tidak terbaca utuh. Perbaikannya ada di primitif tabel bersama milik `FND-007` — di luar jalur yang boleh disentuh `PG-012` (`src/modules/pengeluaran/**` + route-nya) dan menyentuh 39 layar bertabel. Perlu reproduksi di jendela 1280 sungguhan sebelum diputuskan, bukan ditambal dari sini.

Catatan jujur: percobaan membungkus tabel dengan `overflow-x-auto` + `min-w-max` di layar ini tidak menyelesaikan, dan sudah saya revert — tidak ikut di PR ini.

## Catatan lain

- `not-found.tsx` untuk route detail **ditambahkan** di PR ini. Sebelumnya tidak ada, sehingga `notFound()` jatuh ke `loading.tsx` induk dan halaman berhenti di "Memuat halaman..." dengan HTTP 200. Pola yang sama sudah dipakai `pendapatan/jurnal/[id]/not-found.tsx`.
- Status HTTP untuk halaman not-found tetap **200** karena boundary-nya berada di dalam Suspense induk; perilaku ini sama dengan `pendapatan/jurnal`. Yang diuji adalah isi respons server, bukan kode status.
- Di browser (`next dev` + Cache Components), halaman not-found berhenti di "Memuat halaman..." dan tidak pernah commit. Ini **bukan** regresi PR ini: `/pendapatan/jurnal/bukan-uuid`, yang sudah ada sebelum PR dan punya `not-found.tsx` sendiri, berperilaku persis sama. Karena itu AC-10 dibuktikan dari HTML respons server, dan screenshot halaman not-found sengaja tidak dilampirkan daripada menampilkan loading state yang menyesatkan.
- Halaman hanya baca: tidak ada nomor dokumen baru, `core/dokumen` tidak dipanggil, `postJournal()` tidak dipanggil.
