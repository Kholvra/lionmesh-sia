# ISSUE-003 — Audit runtime dashboard, sidebar, dan navigasi

**Status:** `done` · **Dicatat:** 2026-11-28 · **Pemilik keputusan kontrak:** tech lead · **Implementasi:** branch `ui-wave` (preview approved: child-utama + 404/403-ringkas + scroll-gutter; kontrak desain → `D-74`) · **Merge:** `main` @ `6a06dfa` (#60). F01 key env terisi terpisah.

**Sifat:** temuan audit dan arah perbaikan; belum menjadi item backlog. Kode dikerjakan, direview visual, dan merge.

**Baseline:** `main` @ `234a19d` · URL `http://localhost:3000/` · peran uji `Accounting`.

## Ringkasan

Database lokal berjalan dan sehat, tetapi dashboard berada dalam keadaan degraded karena konfigurasi key server belum lengkap. Sidebar memiliki masalah yang terpisah: semantik link/akordeon yang tidak jelas, state aktif ditaruh di parent siklus, child memakai ikon redundan, dan status ketersediaan route tidak sinkron dengan implementasi.

Audit browser pada `1440×960` dan `1280×800` memberi skor heuristik **22/40**. Temuan ini mencatat masalah serta arah visual yang diminta pengguna; tidak ada perubahan kode, `.env`, token desain, migrasi, atau backlog dalam audit ini.

## Konteks dan metode

- Browser runtime diperiksa langsung pada dashboard dan sidebar, termasuk submenu terbuka, state aktif, console, network, dan accessibility tree.
- Source dibaca untuk menelusuri alur data dashboard, konfigurasi Supabase, definisi navigasi, implementasi sidebar, dan keberadaan route.
- Skema dan jumlah data lokal diperiksa read-only melalui PostgreSQL container.
- Detektor deterministik source dijalankan sekali; visualisasi browser menemukan dua masalah kontras valid dan tiga false positive.
- Console browser: **0 error**, **0 exception**, **0 request gagal**, **0 HTTP ≥400**. Satu warning Next.js dev tentang cache bypass.
- Tidak ada key, token, atau nilai rahasia yang disalin ke dokumen ini.

## Istilah

**Nav** adalah singkatan dari *navigation*. Di repo ini, nav adalah daftar menu di `src/components/shell/nav.ts` yang dibaca dan ditampilkan oleh `src/components/shell/sidebar.tsx`. Setiap item menyimpan label, route, ikon, status ketersediaan, dan opsional izin peran.

## Temuan

### `F01` — P1: dashboard gagal karena key admin server belum tersedia

**Gejala:** banner “Sebagian ringkasan tidak tersedia”, body “Layanan dokumen belum tersedia. Hubungi administrator.”, kartu Pengeluaran/Penggajian “Gagal dimuat”, dan baris antrean error.

**Akar masalah yang diverifikasi:**

1. `src/app/(app)/page.tsx:44` memanggil `getDataDashboard()`.
2. `src/core/dashboard/queries.ts:198` memanggil `getDokumenExecutionContext()`.
3. `src/core/dokumen/server.ts:20` meminta admin client.
4. `src/lib/supabase/admin.ts:5-7` mengembalikan `null` jika `SUPABASE_SERVICE_ROLE_KEY` tidak ada.
5. `.env.local` hanya memiliki key publik/anon. Pemeriksaan `node --env-file=.env.local` menghasilkan `SUPABASE_SERVICE_ROLE_KEY=unset`.

PostgreSQL sendiri sehat: `supabase_db_lionmesh-sia` berstatus `healthy`, port `54322` listening. Ini bukan outage database.

**Dampak:** seluruh ringkasan dan antrean tidak dapat dibaca; pengguna melihat error yang tidak bisa diselesaikan tanpa administrator.

**Usulan penyelesaian:** isi `SUPABASE_SERVICE_ROLE_KEY` dengan key server-only lokal yang sesuai, lalu restart server. Key tidak boleh ditempel ke chat, log, atau dokumen.

### `F02` — P1: satu kegagalan diumumkan berulang dengan dua recovery

**Lokasi:** `src/app/(app)/page.tsx:65-74,112-115`; `src/app/(app)/dashboard/antrean-table.tsx:85-99`.

**Gejala:** error yang sama muncul di banner, baris tabel, dan empat kartu degraded. Ada dua region `role="alert"` dan dua tombol “Coba lagi” dengan gaya berbeda.

**Dampak:** screen reader mengumumkan masalah yang sama lebih dari sekali; pengguna tidak tahu apakah ada satu sumber gagal atau beberapa, dan tombol mana yang harus dipakai.

**Usulan penyelesaian:** satu error utama dengan sumber, waktu, dan satu retry. Kartu dan tabel menampilkan degradation inline yang ringkas tanpa mengulang alert.

### `F03` — P1: navigasi tidak sinkron dengan route yang sudah ada

**Lokasi:** `src/components/shell/nav.ts:34-292` dibandingkan dengan `src/app/(app)/**/page.tsx`.

Minimal tujuh layar sudah diimplementasikan tetapi masih `tersedia: false` di sidebar:

| Label sidebar | href di nav | Route implementasi | Status nav |
|---|---|---|---|
| Purchase Order (PO) | `/pengeluaran/po` | `/pengeluaran/purchase-order` | disabled |
| Penerimaan barang | `/pengeluaran/penerimaan` | `/pengeluaran/penerimaan` | disabled |
| Faktur pemasok | `/pengeluaran/faktur` | `/pengeluaran/invoice-pemasok` | disabled |
| Presensi & lembur | `/penggajian/presensi` | `/penggajian/presensi` | disabled |
| Periode gaji | `/penggajian/periode` | `/penggajian/periode` | disabled |
| Hitung gaji | `/penggajian/hitung` | `/penggajian/payroll` | disabled |
| Pembayaran gaji | `/penggajian/pembayaran` | `/penggajian/pembayaran` | disabled |

Route yang benar-benar belum tersedia antara lain seluruh route Pendapatan, `/pengeluaran/pembayaran`, dan `/penggajian/laporan`.

**Dampak:** fitur yang sudah bisa dibuka langsung terlihat seperti belum dibangun. Slug lama juga menyulitkan pemeliharaan dan tautan internal.

**Usulan penyelesaian:** aktifkan route yang ada, petakan slug PO/faktur/hitung ke route implementasi, dan tambahkan pemeriksaan bahwa setiap item `tersedia: true` memiliki route nyata.

### `F04` — P1: state aktif sidebar berada di parent, bukan child

**Lokasi:** `src/components/shell/sidebar.tsx:88-118,129-160,293-305`; `src/components/shell/sidebar.module.css:105-122`.

**Perilaku sekarang:** saat child diklik, `siklusAktif` membuat tombol parent mendapat `rowActive` dengan background orange penuh. Child yang dipilih hanya mendapat `childActive`, yaitu tebal dan background hover gelap.

**Dampak:** hierarki lokasi terlihat salah. Parent terasa seperti halaman aktif, sedangkan child yang benar-benar dibuka tidak menjadi penanda utama.

**Arah visual yang diminta pengguna:**

- Child yang dipilih menjadi penanda aktif utama.
- Child aktif memakai **teks oranye dan background subtle/netral**.
- Tidak ada garis oranye tambahan di kiri.
- Parent tidak memakai background orange penuh saat child aktif.
- Parent tetap menunjukkan keadaan expanded melalui chevron/state, bukan warna aktif.
- Child tidak memakai ikon; ikon hanya pada baris parent.

**Konflik kontrak:** `docs/design/COMPONENTS.md:64` sekarang menyatakan active cycle tetap highlighted pada child screen. Arah di atas adalah usulan perubahan kontrak desain dan belum dianggap keputusan tech lead.

### `F05` — P2: ikon child redundan dan ruang label terpakai sia-sia

**Lokasi:** `src/components/shell/sidebar.tsx:88-118`; `src/components/shell/nav.ts:41-223`.

**Gejala:** setiap child memakai ikon yang umumnya sama dengan ikon parent siklusnya. Ikon tidak membedakan child dan mempersempit teks.

**Dampak:** menu lebih berat dan label lebih mudah terpotong tanpa manfaat informasi tambahan.

**Usulan penyelesaian:** hapus ikon dari child. Pertahankan indentasi, tinggi baris, dan label teks agar struktur hierarki tetap terbaca. Ikon parent dipertahankan.

### `F06` — P2: availability dan footer tidak konsisten

**Lokasi:** `src/components/shell/sidebar.tsx:88-101,129-160,336-340`; `src/components/shell/sidebar.module.css:289-315`.

**Gejala:**

- Hanya Pendapatan yang menampilkan badge `BELUM`; child disabled lainnya hanya abu-abu dengan tooltip `title`.
- Child disabled tidak menjadi tab stop, sehingga penjelasan “segera hadir” tidak tersedia untuk keyboard.
- Saat submenu panjang dibuka, Notifikasi, Pengaturan, identitas, dan tombol keluar dapat tergeser keluar viewport dan memerlukan scroll.

**Dampak:** pengguna sulit membedakan “belum dibangun” dari “tidak terlihat karena izin”, dan kontrol utilitas menghilang saat navigasi paling dibutuhkan.

**Usulan penyelesaian:** tampilkan status ketersediaan secara terlihat, bedakan unavailable dari permission-hidden, dan pertahankan akses ke footer/utilitas.

### `F07` — P2: kartu dashboard terlihat clickable tetapi bukan link

**Lokasi:** `src/components/ui/metric-card.tsx:72-84`; `src/app/(app)/page.tsx:83-95`.

**Gejala:** variant `dashboard` selalu memiliki hover border orange, tetapi kartu dirender sebagai elemen non-interaktif tanpa navigasi.

**Dampak:** pengguna ingin mengklik kartu untuk masuk ke siklus, tetapi tidak terjadi apa-apa. Dashboard tidak berfungsi sebagai launch pad.

**Usulan penyelesaian:** jadikan kartu tautan ke antrean/siklus yang tersedia, atau hilangkan affordance hover jika kartu memang informasi saja.

### `F08` — P2: dua pasangan teks gagal kontras AA

| Lokasi | Pasangan | Rasio | Ambang |
|---|---|---:|---:|
| Header tabel di `src/components/ui/data-table.module.css` | `#6B7385` pada `#F1F5F9` | 4.34:1 | 4.5:1 |
| Nomor langkah di `src/app/(app)/dashboard/dashboard.module.css:197-209` | `#B25A00` pada `#FFF4E0` | 4.42:1 | 4.5:1 |

**Dampak:** teks kecil sulit dibaca, terutama pada monitor kantor dan pengguna low vision.

**Usulan penyelesaian:** pilih warna token yang menghasilkan rasio minimal 4.5:1 untuk kedua pasangan.

### `F09` — P2: overflow horizontal tepat di viewport minimum

**Lokasi:** `src/app/(app)/layout.module.css:1-4`; token `--layout-min-width` di `src/app/globals.css`.

**Gejala terverifikasi:** pada viewport 1280px, scrollbar vertikal 14px membuat `clientWidth=1266`, sementara `min-width` tetap 1280. Akibatnya `scrollWidth=1280` dan horizontal scrollbar muncul.

**Hubungan dengan issue lain:** gejala ini sudah dicatat di `ISSUE-002` `F02`. Dokumen ini tidak menduplikasi analisis opsi; issue tersebut tetap menjadi rujukan utama untuk penyelesaiannya.

### `F10` — P2: keadaan kosong dan belum tersedia tercampur dengan kegagalan

**Lokasi:** `src/core/dashboard/antrean.ts:18-21,139-176`; `src/core/dashboard/queries.ts:27-39`.

**Gejala:** kartu Pendapatan/Produksi “Belum tersedia”, Pengeluaran/Penggajian “Gagal dimuat”, dan antrean kosong/error adalah state berbeda. Tanpa penjelasan, semuanya terlihat seperti data yang belum diisi.

Data lokal juga benar-benar kosong untuk dokumen bisnis: `dokumen=0`, `pemasok=0`, `produk=0`. Seed berisi 13 profil, 15 akun, 1 gudang, dan 4 karyawan.

**Dampak:** sulit membedakan fitur yang belum dibangun, data yang belum di-seed, dan sistem yang gagal.

**Usulan penyelesaian:** pertahankan pemisahan state, tetapi tambahkan penjelasan singkat dan tindakan yang sesuai untuk masing-masing state.

### `F11` — P3: copy dan metadata belum sesuai produk

- `src/app/layout.tsx:13` menyebut “Sistem Informasi Akademik”, padahal produknya sistem informasi akuntansi.
- Breadcrumb “Dashboard” di `src/app/(app)/page.tsx:60` berupa teks statis, bukan link.
- Tombol keluar memakai label lowercase `keluar` dan Tailwind warna mentah di `src/components/sign-out-button.tsx:31-40`.
- Ikon primary sidebar berukuran 20px, sedangkan spesifikasi sidebar menyebut 16px.

## Prioritas penanganan yang diusulkan

| Urutan | Temuan | Alasan |
|---:|---|---|
| 1 | `F01` | Membuat dashboard dapat membaca data; prasyarat untuk menilai state sehat |
| 2 | `F03`, `F04`, `F05` | Navigasi adalah jalur utama kerja; state aktif dan route harus jujur |
| 3 | `F02`, `F07` | Mengurangi kebingungan dan membuat dashboard berguna sebagai launch pad |
| 4 | `F06`, `F08`, `F09`, `F10` | Aksesibilitas, recovery, dan konsistensi state |
| 5 | `F11` | Polish copy dan metadata |

## Kriteria penyelesaian

- [ ] Dashboard memuat ringkasan tanpa error konfigurasi pada lingkungan lokal yang dikonfigurasi benar.
- [ ] Satu sumber gagal menghasilkan satu alert utama dan satu retry.
- [ ] Setiap item nav `tersedia: true` memiliki route nyata dan slug yang benar.
- [ ] Child yang dipilih menjadi penanda aktif utama; parent tidak full orange.
- [ ] Child tidak menampilkan ikon; parent tetap menampilkan ikon dan state expanded.
- [ ] Child aktif memakai teks oranye dan background subtle/netral tanpa garis kiri.
- [ ] Status unavailable terlihat dan dapat dipahami tanpa hover.
- [ ] Kartu dashboard memiliki navigasi nyata atau tidak memiliki affordance clickable.
- [ ] Kedua pasangan kontras mencapai minimal 4.5:1.
- [ ] Viewport 1280px tidak menghasilkan horizontal scrollbar, mengikuti penyelesaian `ISSUE-002`.
- [ ] Metadata dan copy sidebar menggunakan istilah produk yang benar.
- [ ] Perubahan kontrak desain disetujui tech lead sebelum implementasi.

## Di luar cakupan

Catatan ini **belum** mengubah kode, `.env`, token desain, `docs/design/COMPONENTS.md`, backlog, migrasi, atau data database. Issue belum di-promote ke item `FND-*`/`C-*`.
