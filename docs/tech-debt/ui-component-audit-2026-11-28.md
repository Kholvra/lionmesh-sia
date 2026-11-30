# Audit komponen UI — 28 November 2026

- **Tanggal:** 2026-11-28
- **Branch:** `post-merge-consolidation`
- **Status:** Selesai — laporan audit saja. **Tidak ada perbaikan, refaktor, atau perubahan kode yang diterapkan.**
- **Ruang lingkup:** working tree saat ini, **termasuk perubahan Produksi yang belum di-commit**. Seluruh permukaan UI: **141 file TSX + 17 file CSS**, dibagi ke 13 area audit.
- **Metode:** 13 audit area read-only (primitif bersama, auth, frame aplikasi, shell/dashboard/notifikasi, master, pengaturan, laporan, periode, pengeluaran, penggajian, produksi SPK/BOM/hasil, produksi operasional, rute produksi). Setiap temuan wajib memiliki bukti `file:baris` dan dampak. Ambang kandidat ekstraksi: **≥3 kemunculan** dengan tanggung jawab yang sama (bukan sekadar tampilan mirip). Pemindaian deterministik (hex, ukuran font, lebar, warna, `outline-none`) dijalankan dengan skrip pemindaian read-only dan diverifikasi ulang saat penulisan laporan ini.
- **Limitasi:** audit **statis** saja. Tidak ada verifikasi browser/runtime, tidak ada pengukuran kontras di layar, tidak ada interaksi keyboard sungguhan, tidak ada test/lint/typecheck/build/format yang dijalankan sebagai bagian dari audit ini, dan tidak ada mutasi git. Temuan yang bergantung pada perilaku framework atau render akhir ditandai **[INFERENCE]** dan tidak dinyatakan sebagai fakta runtime.

> **Status gelombang 28 Nov 2026 (isi laporan di bawah TIDAK diubah — arsip beku):** seluruh temuan wave-able dikerjakan di branch `ui-wave` (7 commit di atas `234a19d`: `69bfcf6` palet D-72 → `033aa06` P1 → `f4a4d5f` ekstraksi P2 → `16edf4a` migrasi P2 → `1bac7e1` P3 → `658c780` titik-dua → `b2a170a` follow-up; `pnpm verify` hijau tiap fase). S1/S2/S3/S11 sudah dikerjakan pre-wave. Carve-out track 003 TIDAK dikerjakan di sini: `shell/**`, dashboard page, `metric-card`, `(app)/layout*` (§6.3–§6.4 → ISSUE-003). Parked: (a) ~~matriks peran~~ SELESAI 6 aksi `D-73` (`b2a170a`), (b) ~~tanda waktu~~ SELESAI `:` (`658c780`), (c) `shadow-card` (menunggu 003), (d) paging server → `docs/tech-debt/laporan-server-paging.md` (ditunda, tech lead), (e) ~~nama operator~~ SELESAI (`b2a170a`), (f) filter privasi #24b → dihapus, DB-side terbukti (`b2a170a`).

---

## 1. Ringkasan eksekutif

UI memiliki fondasi yang sudah kuat: token desain terpusat di `src/app/globals.css`, pustaka primitif di `src/components/ui/`, pola route tipis, serta adopsi luas `DataTable`/`useTableState`, `Form`/`FormField`/`Input`, `PageHeader`, `Notice`, dan state bersama. Namun fondasi itu **tidak dipakai secara konsisten**. Enam area—primitif bersama, auth, frame aplikasi, laporan, periode, dan terutama produksi—mengandung jalur alternatif buatan sendiri yang menggandakan logika aksesibilitas, status, format, dan styling.

Temuan mentah tingkat area: **158 temuan = 9 P1, 84 P2, 65 P3** (belum deduplikasi lintas area). Setelah deduplikasi, themes dominan adalah: (1) kontrol bentuk yang mengabaikan primitif, (2) tabel dan tombol buatan sendiri, (3) duplikasi adapter aksi/status/format, (4) dead CSS, (5) nilai Tailwind/CSS di luar token, (6) keadaan error tanpa pemulihan, dan (7) teks/status yang tidak benar secara faktual.

> **Catatan gate akhir:** gate proyek terakhir berwarna **merah** hanya karena error tipe yang sudah ada sebelumnya pada source yang belum di-commit (`src/modules/produksi/queries-pembelian-laporan.ts:85`), bukan karena laporan ini. Artefak audit documentation-only ini sendiri lolos `git diff --check` dan pemeriksaan referensi internal, serta tidak mengubah file lain.

### Skor kesehatan

| Dimensi | Rata-rata (0–4) | Bukti ringkas |
|---|---:|---|
| Aksesibilitas | **2,46 / 4** | Combobox tanpa navigasi panah/roving focus/`aria-activedescendant`, tab sebagai toggle, modal tanpa dialog semantics, 31 baris `outline-none`, 25+12+5 label tanpa asosiasi, breadcrumb ganda |
| Performa | **3,31 / 4** | `useTableState` dimemoisasi, tetapi `pageSize` dinonaktifkan di 11+ tabel, seluruh baris dikirim ke klien, rekonsiliasi serial, session dibaca dua kali |
| Theming / token | **2,46 / 4** | 334 baris TSX mengandung hex mentah, 52 baris font 11/15px, 11 baris `max-w-[1156px]`, 34 baris `#E88A06`, 31 baris `outline-none`, kontras gagal pada aksen utama |
| Responsivitas desktop | **3,38 / 4** | Shell 1280/1440 benar, tetapi `max-w-[1156px]`, breakpoint 1360, dan padding ganda menggeser konten |
| Integritas implementasi | **2,31 / 4** | `noValidate` pada `Form` bersama membuang validasi non-required, teks error palsu, angka dan status statis, data server direkonstruksi di klien, branch sukses yang tak terjangkau |

**Total: 13,9 / 20 — `Acceptable`.** Artinya: aplikasi layak dipakai dan tidak perlu dirombak, tetapi **tidak layak dinyatakan selesai** sebelum P1 aksesibilitas/integritas dan P2 substitusi primitif dibereskan. Skor rendah tidak merata: empat area produksi/primitif berada di 1–2 untuk aksesibilitas atau theming, sementara rute produksi dan penggajian berada di 3–4.

### Cakupan dan skor per area

| # | Area | TSX | CSS | A11y | Perf | Tema | Desktop | Integritas |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | Primitif UI & kontrak desain (`components/ui`, docs/design) | 19 | 6 | 1 | 3 | 1 | 3 | 2 |
| 2 | Login & auth (`login`, `auth-*`, `sign-out-button`) | 4 | 1 | 2 | 4 | 2 | 4 | 2 |
| 3 | Frame global & route states (`app/layout`, `(app)/layout`, loading/error) | 4 | 1 | 2 | 4 | 3 | 4 | 2 |
| 4 | Shell + dashboard + notifikasi | 9 | 3 | 3 | 4 | 3 | 4 | 3 |
| 5 | Master (`core/master`) | 14 | 1 | 3 | 3 | 3 | 3 | 2 |
| 6 | Pengaturan (`(app)/pengaturan`) | 13 | 1 | 3 | 4 | 3 | 3 | 3 |
| 7 | Laporan (`(app)/laporan`, tanpa `periode`) | 14 | 1 | 3 | 2 | 2 | 3 | 2 |
| 8 | Periode (`(app)/laporan/periode`) | 7 | 1 | 3 | 4 | 3 | 4 | 2 |
| 9 | Pengeluaran (`pemasok`, `permintaan`, rutenya) | 15 | 2 | 3 | 3 | 3 | 3 | 2 |
| 10 | Penggajian (`karyawan`) | 13 | 0 | 3 | 4 | 3 | 4 | 3 |
| 11 | Produksi SPK / BOM / hasil | 8 | 0 | 1 | 2 | 1 | 3 | 2 |
| 12 | Produksi operasional (KJK, pembelian, laporan, actor) | 6 | 0 | 1 | 3 | 1 | 2 | 2 |
| 13 | Rute produksi (`(app)/produksi`) | 15 | 0 | 4 | 3 | 4 | 4 | 3 |
| | **Total / rata-rata** | **141** | **17** | **2,46** | **3,31** | **2,46** | **3,38** | **2,31** |

Catatan: hitungan TSX per area mengikuti laporan area sumber; file yang dibaca sebagai konteks (primitif bersama, token docs, server action, query) **tidak** dihitung sebagai temuan area tersebut.

---

## 2. Temuan sistemik prioritas (P1/P2)

Berikut temuan lintas area yang paling berdampak. Bukti disalin persis dari laporan area; dampak dirangkum.

### P1 — harus ditangani lebih dulu

**S1. `CustomSelect` tidak mengimplementasikan pola combobox yang lengkap** — `src/components/ui/select.tsx:122-131,173,179,190-194`; kontrak `docs/design/COMPONENTS.md:224-225`; 7 call site di 3 file konsumen. Trigger adalah `<button role="combobox" aria-expanded aria-controls>` tanpa handler `keydown`, tanpa `aria-activedescendant`, tanpa roving focus, dan `<li>` mengapit `role="option"` sehingga kepemilikan listbox tidak valid. Tombol native masih dapat dibuka dengan Tab + Enter/Space, jadi ini **bukan** ketidakmampuan membuka/memilih sama sekali. **Dampak:** pengguna keyboard tidak bisa berpindah opsi dengan panah atau mengetahui opsi aktif; AT melihat struktur opsi yang salah. Perbaikan minimal: terapkan ARIA combobox pattern atau kembalikan ke `Select` native; hapus lapisan `<li>`.

**S2. `SegmentedTabs` meng-implementasi tab sebagai toggle button** — `src/components/ui/segmented-tabs.tsx:45-46`; 4 konsumen: `src/modules/produksi/kartu-jam-kerja/screen.tsx:179`, `src/modules/produksi/laporan/screen.tsx:177`, `src/modules/produksi/pembelian-bahan/daftar-screen.tsx:175`, `src/modules/produksi/perintah-produksi/screen.tsx:132`; kontrak `docs/design/COMPONENTS.md:311`. Tidak ada `tablist`/`tab`/`aria-selected`, navigasi panah, atau panel berlabel. **Dampak:** pembaca layar mengumumkan toggle tak berkaitan, bukan perpindahan tampilan. Perbaikan: pakai semantik tab + keyboard, atau dokumentasikan secara eksplisit sebagai filter pill.

**S3. Putih di atas brand-500 dilarang dan gagal kontras** — `src/components/ui/spk-stepper.tsx:30` (CIRCLE_CURRENT), `docs/design/DESIGN_TOKENS.md:319`, `docs/design/COMPONENTS.md:426`; 4 konsumen. Putih di `#ED8B00` = **2,53:1**, secara eksplisit dilarang; status juga hanya dibedakan warna/glif angka. **Dampak:** langkah aktif tidak terbaca pada aksen utama. Perbaikan: `--text-on-brand` (ink-900) seperti tombol primer lain.

**S4. Field bentuk mengabaikan `Form`/`FormField`/`Input`** — 25 label di 3 layar: `src/modules/produksi/perintah-produksi/tambah-screen.tsx:263,281,309,321,345,374`; `.../versi-baru-screen.tsx:298,315,323,360,383,411,443,460`; `.../hasil-produksi/detail-screen.tsx:264,280,295,307,328,340,355,373,395,411,424`; ditambah 12 field di `src/modules/produksi/kartu-jam-kerja/screen.tsx:61-86,413-529` dan `src/modules/produksi/pembelian-bahan/screen.tsx:210-320`; 5 di `src/modules/pengeluaran/permintaan/components/permintaan-actions.tsx:54-60,105-111` dan `permintaan-form.tsx:155-169,174-190,193-205`; 4 di `src/components/auth-form.tsx:73,76,78-81,86-89`. Label literal `*`, tanpa `htmlFor`, input tanpa `id`/`aria-invalid`/`aria-describedby`, error `<p>` tanpa `role="alert"`. **Dampak:** label/error tidak terasosiasi, fokus tidak dipindah ke field invalid, validasi server terbuang. Perbaikan: komposisi primitif yang sudah ada, tanpa komponen baru.

**S5. Modal "Catat jam kerja" tanpa dialog semantics** — `src/modules/produksi/kartu-jam-kerja/screen.tsx:399-415,421,440,461,475,487,499,514,527,538-545`. `<div fixed inset-0>` tanpa `role="dialog"`/`aria-modal`/`aria-labelledby`, tanpa pemindahan fokus, Escape, atau dismiss backdrop; 8 label tanpa `htmlFor`. **Dampak:** pengguna keyboard/AT tidak bisa mengidentifikasi field atau menutup overlay; tab bisa mencapai halaman belakang. Perbaikan: shell `<dialog>` native (pola fokus/Escape ada di `ConfirmDialog`) + `Form`/`FormField` di dalamnya.

**S6. "Selesai pada" adalah teks bebas dengan default UTC** — `src/modules/produksi/hasil-produksi/detail-screen.tsx:295-303,180,195,202`: `<input type="text">` tanpa validasi/format tanggal di klien, lalu `waktu = selesaiPadaInput.trim() || new Date().toISOString()` → `formData.set("tanggal", waktu)`. Server tetap menolak teks arbitrer lewat rantai validasi `src/modules/produksi/actions.ts:211-216` → `src/modules/produksi/validation/hasil-qc.ts:30-32,135-147` → `src/modules/produksi/validation/common.ts:6-7,220-236`, jadi **bukan** cacat audit trail/corruption. **Dampak:** pengguna mendapat error server umum, bukan pesan field-level; nilai kosong default memakai UTC ISO, bukan `Asia/Jakarta` (`DESIGN_TOKENS.md:277-279`). Perbaikan: `datetime-local` + validasi klien yang sejalan dengan skema server + normalisasi `Asia/Jakarta`.

**S7. Dua cacat auth: batas input dan pesan error palsu** — `src/components/auth-form.tsx:73,81,89` memakai `--border-subtle` (`#E2E8F0`, **1,23:1** di atas putih) alih-alih `--border-input` (`#8490A2`, 3,23:1 — lolos hanya untuk non-teks), sehingga gagal WCAG 1.4.11. `src/components/auth-error.tsx:8-10` mengubah semua `?error` menjadi "Sesi Anda sudah berakhir…", padahal produsennya `missing-auth-code` (`src/app/auth/callback/route.ts:16`) dan pesan Supabase mentah (`:25`). **Dampak:** field login tampak lebih lemah dari semua form lain; pengguna diberi alasan yang salah dan support tersesat.

**S8. Empat layar master menggandakan shell detail/list/state** — `src/modules/core/master/gudang/screen.tsx:45-153`, `satuan/screen.tsx:48-165`, `mata-uang/screen.tsx:54-175`, `produk/screen.tsx:51-197`. Kelima cabang `edit form → detail → not found → add form → no permission` dan panel `PageHeader + MasterTable` diulang ±140 baris ×4. **Dampak:** setiap perubahan status/izin/heading butuh 4 edit sinkron; drift sudah terlihat pada teks izin.

### P2 — sistemik, segera setelah P1

**S9. Tabel buatan sendiri menggantikan `DataTable`** — 14 tabel unik: 6 di SPK/BOM/hasil (`src/modules/produksi/perintah-produksi/screen.tsx:141-199`, `src/modules/produksi/perintah-produksi/detail-screen.tsx:191-215`, `src/modules/produksi/perintah-produksi/tambah-screen.tsx:410-435`, `src/modules/produksi/bom-produk/screen.tsx:103-174`, `src/modules/produksi/hasil-produksi/screen.tsx:66-126`, `src/modules/produksi/hasil-produksi/riwayat-screen.tsx:89-126`) dan 8 di produksi operasional (`src/modules/produksi/kartu-jam-kerja/screen.tsx:212,308`, `src/modules/produksi/kartu-jam-kerja/detail-hpp-screen.tsx:241,346`, `src/modules/produksi/pembelian-bahan/daftar-screen.tsx:169`, `src/modules/produksi/laporan/screen.tsx:202,291,373`). `DataTableProps` (`src/components/ui/data-table.types.ts:20-33`) tidak punya varian `compact`/`selectable` (`docs/design/COMPONENTS.md:369`), sehingga `<table>` + `<th>` + `EmptyState` ditulis ulang tanpa caption, `scope="col"`, `aria-sort`, 25-row cap, skeleton, atau error row. **Dampak:** duplication + cacat aksesibilitas/token ikut tersalin ke 14 tempat.

**S10. Adapter hasil aksi → `Notice` diulang 15 kali** — 8 situs master (`components/gudang-form.tsx:34,40`, `satuan-form.tsx:34,40`, `mata-uang-form.tsx:34,40`, `produk-form.tsx:54,60`, `kategori-produk-form.tsx:30,36`, `kurs-form.tsx:30,36`, `konversi-satuan-form.tsx:29,35`, `master-status-button.tsx:60,66`) dan 7 situs pengeluaran (`pemasok/components/pemasok-form.tsx:33-39`, `pemasok-status-button.tsx:44-51`, `permintaan/components/permintaan-form.tsx:61-66`, `permintaan-actions.tsx:33-36,64-67,85-88,115-118`). Dua ejaan status berbeda menghasilkan tone inkonsisten saat `status` idle tetapi `message` ada. **Dampak:** satu perubahan format notifikasi harus dilakukan 15 kali.

**S11. `Form` membuang semua validasi kecuali `valueMissing`** — `src/components/ui/form.tsx:43,85,108`; konsumen `src/modules/penggajian/karyawan/components/karyawan-form.tsx:45`. Karena `noValidate`, `getMissingFieldErrors` hanya memeriksa `required && validity.valueMissing`; `type`/`min`/`max`/`pattern`/`step`/`maxLength` tidak pernah menghasilkan error field. **Dampak:** data tidak valid (mis. NIK <16 digit) sampai ke `onSubmit` tanpa pesan pemulihan.

**S12. Kebenaran domain/izin diturunkan ulang di UI** — `src/components/ui/status-badge.tsx:23-70` menyimpan peta status produksi/posting/gudang padahal `src/components/ui/README.md:17` mewajibkan status dimiliki pemanggil; `src/modules/pengeluaran/permintaan/components/permintaan-actions.tsx:134-141,143-159` menebak aturan transisi 5 status; `src/modules/pengeluaran/pemasok/screen.tsx:26-29` + `pemasok-form.tsx:86-88` mengulang peran baca/PIC 3 kali; `src/modules/produksi/kartu-jam-kerja/detail-hpp-screen.tsx:47-55,112-158` merakit jurnal akuntansi dan gate posting di klien. **Dampak:** perubahan aturan server tidak sinkron dengan tombol/teks yang ditampilkan (server tetap mengamanankan, jadi ini bukan celah keamanan, melainkan UI yang menyesatkan).

**S13. Dead CSS sebagai sumber gaya kedua** — 29 selector di `dashboard.module.css` + `notifikasi.module.css`; ~18 di `laporan.module.css:97-201,276-290`; 5 di `periode.module.css:5-27,169-188`; 24 grup di `pemasok.module.css`/`permintaan.module.css`; ~50 baris di `master.module.css`; 5 di `pengaturan/page.module.css`; 15 kunci tak terpakai di `penggajian/ui/kelas.ts`; plus duplikasi peta `COMPACT_BADGE`/`COMPACT_TONE` terhadap modul CSS-nya (`status-badge.tsx:74-85`, `status-badge.module.css:3-35`) pada varian yang **tetap dipakai** ≥6 konsumen. **Dampak:** editor berikutnya mengubah aturan yang sudah tidak dipakai, atau menambah duplikat baru; dua peta tone compact bisa divergent.

**S14. Error tanpa pemulihan dan error ganda** — 23 `ErrorState variant="inline"` tanpa `onRetry` di laporan (`screens/neraca.tsx:48,71,77` … `kartu-persediaan.tsx:58,59,60,115,121,135`); 6 di produksi operasional (`kartu-jam-kerja/screen.tsx:139`, `detail-hpp-screen.tsx:166`, `daftar-screen.tsx:109`, `pembelian-bahan/screen.tsx:110`, `laporan/screen.tsx:64,80`); akses ditolak ikut tampil sebagai error yang bisa di-`Coba lagi` (`permintaan/queries.ts:41,44-52,91` → `permintaan/screen.tsx:68-71` → `permintaan-table.tsx:81`); dashboard menampilkan error yang sama dua kali dengan dua tombol retry (`src/app/(app)/page.tsx:66-73,112-114` + `antrean-table.tsx:88-93`). **Dampak:** pengguna harus reload penuh atau diberi harapan palsu.

**S15. Padding shell dan lebar konten menyimpang** — `src/app/(app)/pengaturan/page.module.css:1-4` dan `src/modules/pengeluaran/permintaan/permintaan.module.css:1-5` menambahkan padding 32px di dalam `.main` yang sudah ber-padding (`src/app/(app)/layout.module.css:9-15,18-23`); `max-w-[1156px]` ×11 di 3 file produksi mengabaikan `--layout-content-max: 1440px`; breakpoint `min-width: 1360px` (`dashboard.module.css:245`) di luar skala 1280/1440/1600. **Dampak:** konten bergeser 32px dan kehilangan 32px lebar pada viewport minimum; kartu metrik tidak pernah mencapai 4×1 (`metric-card.tsx:194` vs `docs/design/LAYOUTS.md:153-155`).

**S16. Availabilitas state global belum tertutup** — `(app)/layout.tsx:15` menjalankan `requireSesi()` tetapi tidak ada root `error.tsx`/`global-error.tsx` (`src/app/layout.tsx:16-25`); tidak ada `not-found.tsx` sama sekali padahal `notFound()` dipakai di `laporan/[laporan]/page.tsx:20` dan `laporan/periode/[periode]/tutup/page.tsx:34`. **[INFERENCE]** kegagalan layout atau 404 jatuh ke UI default Next tanpa `lang="id"`, shell, dan tombol "Coba lagi".

---

## 3. Matriks ekstraksi & reuse komponen/helper

Aturan: setiap kandidat harus memiliki **≥3 kemunculan** dan diklasifikasikan ke salah satu dari: *reuse existing primitive*, *extend existing primitive*, *extract shared component/helper*, *consolidate CSS/token*, atau *leave as-is*. Tabel ini adalah rekomendasi; **belum ada yang dikerjakan**.

| Kandidat | Bukti ≥3 kemunculan (`file:baris`) | Klasifikasi | Tindakan minimal |
|---|---|---|---|
| `DataTable` varian `compact` / `selectable` | `data-table.types.ts:20-33` + `docs/design/COMPONENTS.md:369`; 6 tabel SPK/BOM/hasil (`perintah-produksi/screen.tsx:141`, `perintah-produksi/detail-screen.tsx:191`, `perintah-produksi/tambah-screen.tsx:410`, `bom-produk/screen.tsx:103`, `hasil-produksi/screen.tsx:66`, `hasil-produksi/riwayat-screen.tsx:89`) + 8 tabel operasional (`kartu-jam-kerja/screen.tsx:212,308`, `kartu-jam-kerja/detail-hpp-screen.tsx:241,346`, `pembelian-bahan/daftar-screen.tsx:169`, `laporan/screen.tsx:202,291,373`) = 14 tabel unik | **Extend existing primitive** | Tambah `variant="compact"` (baris 40px) dan kolom seleksi di `DataTable`; migrasikan ke-14 tabel satu per satu. Jangan membuat komponen tabel paralel. |
| `ActionStateNotice` (adapter `useActionState` → `Notice`) | 8 master: `gudang-form.tsx:34,40`, `satuan-form.tsx:34,40`, `mata-uang-form.tsx:34,40`, `produk-form.tsx:54,60`, `kategori-produk-form.tsx:30,36`, `kurs-form.tsx:30,36`, `konversi-satuan-form.tsx:29,35`, `master-status-button.tsx:60,66`; 7 pengeluaran: `pemasok-form.tsx:33-39`, `pemasok-status-button.tsx:44-51`, `permintaan-form.tsx:61-66`, `permintaan-actions.tsx:33-36,64-67,85-88,115-118` | **Extract shared component/helper** | Satu komponen tipis di atas `Notice`, dipakai 15 situs; satukan ejaan `status`/`message`. |
| `MasterDetailPanel` + `MasterListPanel` (atau satu shell config-driven) | `gudang/screen.tsx:45-153`, `satuan/screen.tsx:48-165`, `mata-uang/screen.tsx:54-175`, `produk/screen.tsx:51-197` (4 layar × 5 cabang state) | **Extract shared component/helper** | Route menyisakan data/config; shell memiliki kelima cabang state dan `MasterTable`. |
| `MasterCrudForm` | `gudang-form.tsx:19-75`, `satuan-form.tsx:19-74`, `mata-uang-form.tsx:19-100`, `produk-form.tsx:23-150` | **Extend existing primitive + extract helper** | `Form`/`FormFooter`/`SubmitButton` tetap dipakai; bungkus `useActionState`, hidden `id`, `fieldErrors`, dua-tone notice. |
| `MasterMiniTable` | `produk/screen.tsx:209-254`, `satuan/screen.tsx:177-207`, `mata-uang/screen.tsx:191-221` + CSS `master.module.css:287-323` | **Extract shared component/helper** | Props `columns/rows/error/empty`; CSS compact tetap di dalam komponen. |
| `InlineMasterForm` | `kategori-produk-form.tsx:18-65`, `kurs-form.tsx:20-90`, `konversi-satuan-form.tsx:19-95` | **Extract shared component/helper** | Props fields + submit label; tidak menambah `FormFooter` (perbedaan disengaja). |
| `ReportFrame` (state machine chrome laporan) | 7 layar: `neraca.tsx:38-93`, `neraca-saldo.tsx:25-70`, `laba-rugi.tsx:24-76`, `arus-kas.tsx:32-119`, `buku-besar.tsx:33-117`, `daftar-jurnal.tsx:25-74`, `kartu-persediaan.tsx:44-139` | **Extract shared component/helper** | Satu helper di `screens/shared.tsx`: load opsi → parse periode → filter/empty/error frame + callback body. Sekalian hapus prop `periode` mati (`laporan-shell.tsx:10,14-18`). |
| `DocumentActionForm` | `permintaan-actions.tsx:23-42,44-72,74-93,95-123` (4 form transisi, hidden `id` `:31,52,82,103` dan `versi` `:32,53,83,104`) | **Extract shared component/helper** | Props `action,label,variant,reasonLabel?`; varian alasan wajib tetap eksplisit karena server mewajibkannya (`actions.ts:113-118,170-175`). |
| `PanelHeader` (judul + meta + aksi opsional) | `pemasok/screen.tsx:62-70,93-97,132-138`, `permintaan/screen.tsx:49-66,80-87`, `permintaan-form.tsx:123-130` (6) | **Extract shared component/helper** | Komponen presentasional `title/meta/action?`; evaluasi apakah bisa menjadi varian `PageHeader` yang lebih padat. |
| `DetailGrid` / checklist `dl` | 8 item: `kartu-pemeriksaan-periode.tsx:22-74`, `tutup-tahun.tsx:70-127`, CSS `periode.module.css:37-65`; utilitas ada di `shared.css:326-341` | **Consolidate CSS/token** | Pakai `composes: ui-details/ui-detail-item/ui-detail-value/ui-meta-label`; kalau gap 20px memang disengaja, dokumentasikan. |
| `HasilPemeriksaan` (nilai lulus/gagal) | 13 span: `kartu-pemeriksaan-periode.tsx:35,44,48,62,64`, `tutup-tahun.tsx:75,79,90,92,103,105,116,120`; 6 format hasil: `:40-54,56-66`, `tutup-tahun.tsx:99-108,112-125,181-185` | **Extract shared component/helper + consolidate CSS/token** | Komponen nilai presentasional; `StatusBadge variant="compact"` sudah dipakai ≥6 konsumen (`kartu-jam-kerja/screen.tsx`, `kartu-jam-kerja/detail-hpp-screen.tsx`, `pembelian-bahan/daftar-screen.tsx`, `laporan/screen.tsx`, `hasil-produksi/screen.tsx`) — satukan `COMPACT_BADGE`/`COMPACT_TONE` dengan `status-badge.module.css`, jangan hapus variannya. |
| State akses-ditolak / tidak-ditemukan karyawan | akses: `list-screen.tsx:19-26`, `detail-screen.tsx:140-149`, `form-screens.tsx:23,26,47,51,85,89` (5); not-found: `form-screens.tsx:23,47,85` + pola yang sama (3) | **Extract shared component/helper** | Dua helper karyawan-scoped di atas `ErrorState`/`EmptyState` compact; sekalian perbaiki teks palsu di `form-screens.tsx:23,47,85`. |
| State akses-ditolak lintas modul | 8 di master (`gudang/screen.tsx:91-93,121-124` … `produk/screen.tsx:114-116,148-151`), 5 di karyawan, 3 di pengeluaran (`permintaan/screen.tsx:68-71`, `pemasok/screen.tsx:31-43`) | **Extend existing primitive** | Satu `NoPermissionState` dengan teks permission yang menyebut peran yang dibutuhkan (`DESIGN_TOKENS.md` §13). |
| Tombol aksi & link aksi | 9 tombol SPK (`perintah-produksi/screen.tsx:115`, `detail-screen.tsx:224`, `tambah-screen.tsx:444,451`, `bom-produk/screen.tsx:78`, `versi-baru-screen.tsx:474,481`, `hasil-produksi/detail-screen.tsx:444,453`); 3 gaya tombol shell (`dashboard.module.css:67-88`, `refresh-button.tsx:13-21`, `sidebar.module.css:268-289`, `notifikasi.module.css:77-88`); 6 CSS periode (`periode.module.css:111-166`); 5 link tombol karyawan (`kelas.ts:56-68`, `detail-screen.tsx:182-183`, `karyawan-table.tsx:77,116,128`) | **Reuse existing primitive** | `SubmitButton`, `submitButtonClassName`, `TableActionLink`; hapus gaya lokal. Ini substitusi, bukan komponen baru. |
| Field bentuk (label + kontrol + error) | 25 SPK (lihat S4), 12 produksi operasional, 5 pengeluaran, 4 auth, 2 pada `CustomSelect` (`select.tsx:262-274`, `tambah-screen.tsx:265-268`) | **Reuse existing primitive + extend `CustomSelect`** | `Form`/`FormField`/`Input`/`Select`; `CustomSelect` perlu `id/name/required/aria-label` + hidden input. |
| Formatter tanggal/waktu | `dashboard/format.ts:1-19`, `src/app/(app)/laporan/periode/components/daftar-periode.tsx:48`, `master/riwayat-master.tsx:38` (3+ konsumen `lib/format/date.ts:73-76`); `pemasok/format.ts:38-42`, `permintaan/format.ts:16-25`, `karyawan/format.ts:5-27` (7 call site), 3 tabel bulan di SPK | **Reuse existing primitive** | Satu `@/lib/format/date` dengan opsi punctuation; `formatPeriode` tetap helper sempit. Opsi `.` vs `:` diputuskan di docs token, bukan per layar. |
| Formatter uang/angka | 36 panggilan di produksi operasional (`kartu-jam-kerja/screen.tsx:165,224,271,274,350,353,356,359,362`, `detail-hpp-screen.tsx:71,79,141,221,227,272,286,295,301,315,329,337,378,383`, `laporan/screen.tsx:152,299,340,343,346,349,381,417,420,423`, `pembelian-bahan/daftar-screen.tsx:214`, `pembelian-bahan/screen.tsx:103,226`); 10 label akun/sumber di laporan; `karyawan/format.ts` | **Reuse existing primitive + extend** | Satu `formatRp`, `formatRpCompact`, varian negatif ledger (kurungan) di `@/lib/format/money`; `Rp …,00` yang sudah disengaja tidak diubah. |
| Breadcrumb / `PageHeader` / state | Breadcrumb ≥3 gaya: `page-header.tsx:127-129,110-114`, `docs/design/COMPONENTS.md:110`; dua implementasi `PageHeader`/`States`: `page-header.tsx:40-77`, `states.tsx:41-51`, `shared.css:11-66,68-90` + 6 CSS konsumen (`notifikasi.module.css:7-19`, `master.module.css:8-16`, dll.) | **Consolidate CSS/token + reuse existing primitive** | Satu `<nav aria-label="Breadcrumb"><ol>` + `aria-current`; primitif TSX memakai `.ui-*` atau hapus duplikat `.ui-*`. |
| Error-boundary adapter pengaturan | 4 file byte-identik: `gudang/error.tsx:6-12`, `mata-uang/error.tsx:6-12`, `produk/error.tsx:6-12`, `satuan/error.tsx:6-12` | **Reuse existing primitive** | `<ErrorState reset={reset} />` — default `states.tsx:150-152` sudah sama persis. |
| Route adapter pengaturan | `gudang/page.tsx:14-30`, `mata-uang/page.tsx:14-30`, `produk/page.tsx:14-30`, `satuan/page.tsx:14-30` | **Extract shared component/helper** | Satu helper typed `searchParams → screen props`; setiap page hanya metadata + satu panggil. |
| Baris kosong dalam tabel | 6 di operasional (`kartu-jam-kerja/screen.tsx:288-296,380-388`, `daftar-screen.tsx:237-245`, `laporan/screen.tsx:271-279,353-361,430-440`); 4 di SPK (`perintah-produksi/screen.tsx:194-199`, `tambah-screen.tsx:410-435`, `bom-produk/screen.tsx:169-175`, `hasil-produksi/screen.tsx:121-127`) | **Extend existing primitive** | Masuk ke `DataTable` message row dari baris pertama matric ini; `TableEmptyRow` hanya jika tabel tetap handwritten. |
| Shell modal untuk form non-konfirmasi | 1 modal (`kartu-jam-kerja/screen.tsx:399-415`) tetapi 8 field tanpa label + pola `ConfirmDialog` tersedia (`confirm-dialog.tsx:32-36,88-99,231-232`) | **Leave as-is (below threshold), fix in-place** | Di bawah ambang ekstraksi: perbaiki **in-place** dengan `<dialog>` + `FormField`; `ConfirmDialog` bersifat konfirmasi-saja dan tidak dipaksa menjadi form modal. |
| Dua tabel daftar pengeluaran | `pemasok-table.tsx:34-102`, `permintaan-table.tsx:24-86` (2 kemunculan) | **Leave as-is** | Di bawah ambang; `DataTable`/`useTableState`/`StatusBadge` sudah memikul tanggung jawab. Ekstrak hanya jika ada unify lintas modul (master-table sebagai kasus ke-3). |
| Hub-link pengaturan vs master | `pengaturan/page.module.css:66-80` vs `master.module.css:236-250` (2 kemunculan) | **Leave as-is** | Di bawah ambang; konsolidasi ke `.ui-hub-link` saat salah satu file disentuh berikutnya. |
| Unwrap `params` dan wrapper rute produksi | 3 unwrap (`perintah-produksi/[nomorSpk]/page.tsx:13`, `hasil-produksi/[nomorSpk]/page.tsx:13`, `riwayat/page.tsx:13`); 10 wrapper sinkron; 13 objek metadata | **Leave as-is** | KISS: satu baris idiomatik per rute; helper hanya memindahkan literal, tidak menghapus logika. |
| Sort dinonaktifkan sengaja | `daftar-periode.tsx:16,20-21,75-83`, `notifikasi/daftar-notifikasi.tsx:43-104,130`, `report-table.tsx:31-33,42,62,66` | **Leave as-is** | `sort={null}` dan tanpa `sortValue` ⇒ handler tak pernah dipanggil; ini false positive, bukan kontrol mati. |

---

## 4. Token, Tailwind, dan CSS

### 4.1 Hasil pemindaian deterministik (terverifikasi)

| Pemindaian | Jumlah | Distribusi | Status |
|---|---:|---|---|
| Baris TSX mengandung hex mentah | **334 baris / 13 file** | terkonsentrasi di 8 file produksi SPK/BOM/hasil + 5 file produksi operasional | Defect pada aksen/status di luar token; **tidak** semua hex sama buruknya — nilai yang sudah ada di token wajib diganti, nilai yang memang tidak punya token didokumentasikan |
| `text-[11px]` / `text-[15px]` | **52 baris / 13 file** | produksi (8 file) + wrapper lain | 11px/15px dilarang eksplisit (`DESIGN_TOKENS.md:157`) |
| `max-w-[1156px]` | **11 baris / 3 file** | `kartu-jam-kerja/screen.tsx:138,146,153`, `detail-hpp-screen.tsx:165,173,181,191`, `laporan/screen.tsx:63,71,79,117` | Melebihi batas 1440 (`--layout-content-max`); lihat S15 |
| `#E88A06` | **34 baris / 10 file** | tombol primer produksi dan turunannya; stepper tidak termasuk karena memakai token brand-500 `#ED8B00` (lihat §4.2) | Bukan `brand-500 #ED8B00` / `brand-600 #D97D00` (`DESIGN_TOKENS.md:40`) |
| `outline-none` | **31 baris / 8 file** | KJK 8, pembelian 4, laporan 1, plus turunan lain | 21 hanya ganti 1px border, 3 tanpa pengganti sama sekali; token meminta ring 2px + offset 2px |

Catatan metodologis: angka di atas adalah **baris**, bukan jumlah charter komponen; satu baris dapat memuat beberapa utilitas. Tidak semua nilai arbitrary Tailwind dianggap cacat—hanya yang bertabrakan dengan token yang tersedia atau dengan aturan kontras/skala.

### 4.2 Kontras terverifikasi

| Pasangan | Rasio | Hasil | Bukti pemakaian |
|---|---:|---|---|
| Putih di `#E88A06` | **2,60:1** | **FAIL** (teks & tombol primer) | 34 baris produksi (tanpa stepper; lihat baris berikutnya) |
| Putih di `#ED8B00` (brand-500) | **2,53:1** | **FAIL**, dilarang eksplisit | `spk-stepper.tsx:30` vs `DESIGN_TOKENS.md:319` |
| `#E2E8F0` di putih | **1,23:1** | **FAIL** WCAG 1.4.11 | `auth-form.tsx:73,81,89` (`--border-subtle`) |
| `#8490A2` di putih | **3,23:1** | **PASS untuk non-teks saja** (gagal 4.5:1 untuk teks) | batas input normatif `--border-input`, `form.module.css:23` |

Perbaikan yang ditunjukkan sumber: pakai `--text-on-brand` (ink-900) pada aksen, `--border-input`/`--ink-400` pada input, dan token focus ring yang sudah ada.

### 4.3 Token gap dan drift CSS

- **Shadow off-token:** `shadow-card = 0 2px 8px rgba(18,23,38,0.06)` (`globals.css:150-152`) adalah "token keempat" di luar `shadow-sm/md/lg` (`globals.css:105-107`), sudah menyebar ke `metric-card.tsx:64`, `spk-stepper.tsx:26`, `notice.tsx:37`, 8 tabel operasional, dan `pembelian-bahan/screen.tsx:240,277` (shadows nyasar pada input/help text). Hapus utilitas dan migrasikan.
- **Motion:** `globals.css:162-205,207-215` memakai 200ms + `cubic-bezier(0.16,1,0.3,1)`, `slideDown` `-6px`, dan reduced-motion `0.01ms !important`, padahal `--motion-none: 0ms` sudah ada (`DESIGN_TOKENS.md:247-253`). `dashboard.module.css:245` menambah `--skeleton-stagger: 150ms`; produksi memakai `duration-150`; `transition-all` di `segmented-tabs.tsx:24` dan `metric-card.tsx:51-53`.
- **Button:** dua implementasi bertabrakan—`submit-button.tsx:23,38-41` berbasis `--button-lg-height` (40px) untuk semua size, `shared.css:193-195,218-220` memakai 40px/36px, sedangkan kontrak `DESIGN_TOKENS.md:227-228` adalah sm 32 / control 36 / lg 40. Lokal periode/laporan memakai 36px (`periode.module.css:111-166`, `laporan.module.css:77-95`); `shared.css:266-271` memberi `cursor: wait` pada semua disabled.
- **Tipografi:** tidak ada token `auth-hero`, `title/display/section` tracking—`page-header.tsx:48,76` memakai `tracking-[-0.01em]` literal, `login/page.tsx:85,94,135` mengarang 28/32px lewat `calc()` dan `leading-[1.2]`; 11/15px dilarang; `wordmark` memakai `-0.01em` padahal token section `-0.005em` (`sidebar.module.css:184`).
- **Padding shell:** lihat S15; `pemasok.module.css:1-3` bahkan memuat komentar eksplisit bahwa pergeseran x=252 → x=284 disebabkan padding lokal.
- **Width/measure:** `dashboard.module.css:245` 1360px; `notifikasi.module.css:52,59` `24rem/18rem`; `periode.module.css` dan laporan memakai angka on-grid tetapi belum ditokenisasi (`220px`, `180px`, `120px`).
- **Dead CSS:** dikelompokkan pada S13. Semua selector yang tidak punya referensi `styles.*` sebaiknya dihapus, bukan dipindah ke token.

---

## 5. Aksesibilitas & integritas implementasi (lintas area)

**Aksesibilitas.**
- Kontrol bentuk: S4 (25 + 12 + 5 + 4 + 2 field), `permintaan-form.tsx:219-223` error tanpa `aria-describedby`, `karyawan-table.tsx:113-122` nama aksesibel hanya "Cari", `auth-form.tsx:90` label dinamis + `aria-pressed` + offset fokus negatif (`-2px` vs token `+2px`).
- Dialog/navigasi: S1, S2, S5; breadcrumb ganda `page-header.tsx:110-114,127-129`; skip link tidak memindahkan fokus `(app)/layout.tsx:19,26` (target `<main>` tanpa `tabIndex={-1}`); `<main>` bersarang 9× di pengaturan (`pengaturan/page.tsx:48`, 8 file state); `aria-labelledby` mengarah ke `<div>` pembungkus sehingga nama section memuat seluruh deskripsi (`periode/page.tsx:113-122,127-136`, `tutup-tahun.tsx:52-62`); daftar alasan blokir tanpa konteks (`tutup-tahun.tsx:136-140`, `[periode]/tutup/page.tsx:73-77`).
- Tabel/AT: `aria-sort="none"` pada kolom non-sortable dan nama pagination tidak cocok dengan teks tampilan (`data-table-view.tsx:43,221-236`; WCAG 2.5.3); cycle aktif hanya visual (`sidebar.tsx:134-141,237,300-303`); child dinonaktifkan hanya lewat tooltip hover (`sidebar.tsx:91-99`); dua penanda aktif sekaligus di `/laporan` (`nav.ts:227-236`, `sidebar.tsx:291-303`).
- Focus: 31 baris `outline-none` (§4.1); tombol retry global tanpa ring/hover token (`(app)/error.tsx:42-58`); konfirmasi ireversibel memakai gaya primer biasa (`tutup-tahun.tsx:156-199`, `confirm-dialog.tsx:95,209`).

**Integritas.**
- Validasi: S6, S11; `tambah-screen.tsx:309-318` dropdown "Versi BOM" yang `onChange={() => undefined}`; `form-screens.tsx:23,47,85` alasan akses yang salah; `auth-error.tsx:8-10` penyebab palsu; `laporan/screen.tsx:18-32` switch tanpa `default`/`never`; `mata-uang/screen.tsx:184-188` + `kurs-form.tsx:49` prefill uncontrolled yang bisa mengirim mata uang lama **[INFERENCE]**.
- Data yang direkonstruksi/disajikan palsu: `kartu-jam-kerja/screen.tsx:88-128` dan `detail-hpp-screen.tsx:65-76` mengarang `nomorSpk`/`namaKaryawan`/`nik`/`totalTkl`/`status` serta menimpa `tanggalPosting` server; `detail-hpp-screen.tsx:47-55,112-158` jurnal + gate duplikat dengan klaim "diposting ke buku besar" padahal "Simulasi"; `laporan/screen.tsx:168-173` hint `"1 perintah dalam proses"` statis dan `Rp … jt` dengan titik desimal salah; `daftar-screen.tsx:85,142-150` banner hanya PR pertama; `hasil-produksi/detail-screen.tsx:307-315` operator `value="—"` padahal `createdBy` tersedia (`types.ts:27`).
- Status/teks: `status-badge.tsx:52-53` dua nilai sama-sama "WIP Dibebankan"; `produk-form.tsx:34-46,105-117` help "hanya satuan aktif" padahal mode edit menyuntik satuan nonaktif; `kategori-produk-form.tsx:14-28` prop edit tak terjangkau; `produk-form.tsx:15-45` formatter mati; `pembelian-bahan/screen.tsx:14-34` formatter mati; `laporan/screens/shared.tsx:18-19` konstanta fallback mati; `periode/page.tsx:87-94` cabang `berhasil=tahun-*` tanpa produser.
- Zona waktu: `bom-produk/versi-baru-screen.tsx:141,143,149` (UTC `slice(0,10)`), `hasil-produksi/detail-screen.tsx:180`, `pengeluaran/pemasok/format.ts:38-42`, `permintaan/format.ts:16-25`, `karyawan/format.ts:25-27` — semuanya mengabaikan `Asia/Jakarta` (`DESIGN_TOKENS.md:279`).

---

## 6. Laporan per area

Label prioritas di bawah mengikuti laporan area sumber; rekap agregat P1/P2/P3 (9/84/65) mengikuti hitungan terverifikasi pada bagian 1. Semua `file:baris` adalah bukti statis.

### 6.1 Primitif UI & kontrak desain — 19 TSX / 6 CSS
**Skor:** A11y 1 · Perf 3 · Tema 1 · Desktop 3 · Integritas 2

**P1**
- `src/components/ui/select.tsx:122-131,173,179,190-194` — combobox tanpa `keydown`/`aria-activedescendant`/roving focus, `<li>` mengapit option (S1).
- `src/components/ui/spk-stepper.tsx:30` — putih di `#ED8B00` 2,53:1, dilarang `DESIGN_TOKENS.md:319`; 4 konsumen (S3).
- `src/components/ui/segmented-tabs.tsx:45-46` — tab sebagai `aria-pressed`, 4 konsumen (S2).

**P2**
- `form.tsx:43,85,108` + `karyawan-form.tsx:45` — `noValidate` pada shared `Form` membuang semua constraint selain required. **Tidak** berlaku untuk `auth-form.tsx`, yang memakai `<form>` native dengan atribut `required` (S11).
- `status-badge.tsx:23-70` + `README.md:17` + 2 konsumen — peta status domain berada di paket UI (S12).
- `page-header.tsx:127-129,110-114` — breadcrumb dua implementasi, keduanya tanpa `<ol>`/`aria-current`.
- `globals.css:150-152` + `metric-card.tsx:64`, `spk-stepper.tsx:26`, `notice.tsx:37` — `shadow-card` off-token.
- `globals.css:162-205,207-215` — 200ms, `-6px`, reduced-motion `0.01ms` alih-alih token 0ms.
- `submit-button.tsx:23,38-41` + `shared.css:193-195,218-220` — salah pemetaan tinggi tombol (~20 situs).
- `globals.css:73`, `page-header.tsx:48,76` — tracking title/display tidak bertoken.
- `page-header.tsx:40-77`, `states.tsx:41-51`, `shared.css:11-66,68-90` + 6 CSS konsumen — dua implementasi paralel (sudah beda 24px vs 20px).
- `status-badge.tsx:74-85` + `status-badge.module.css:3-35` — varian `compact` **digunakan** oleh ≥6 konsumen, tetapi `COMPACT_BADGE`/`COMPACT_TONE` menduplikasi padding, radius, skala teks, dan kelima pasangan tone dari modul CSS. Konsolidasikan ke satu peta; jangan hapus varian.
- `status-badge.tsx:52-53` + `kartu-jam-kerja/screen.tsx:367`, `detail-hpp-screen.tsx:87` — `BELUM_POSTING` dan `DIBEBANKAN_SEMENTARA` sama-sama "WIP Dibebankan".
- `select.tsx:262-274,118-135` + `tambah-screen.tsx:265-268` — `CustomSelect` tidak bisa diasosiasikan dengan `FormField` (7 call site).
- `data-table-view.tsx:43,221-236` — nama pagination bertentangan dengan teks tampilan; `aria-sort` di semua header.
- `data-table.types.ts:20-33` + 6+8 konsumen (14 tabel unik) — tidak ada varian compact/selectable (S9).

**P3 dikelompokkan**
- *DRY:* sort cycle dua kali (`data-table-view.tsx:21-34`, `use-table-state.ts:237-243`); alias mati `index.ts:52,63,73` + `notice.tsx:91`; re-export tak berguna `custom-select.tsx:1-3` (3 import); error-row memakai `styles.paginationButton` (`data-table-view.tsx:116`).
- *Tema/respons:* `arrow-icon.tsx:9-10` (13px vs 16px), `select.tsx:173` (288px vs 320px), `spk-stepper.tsx:42` (2/56/80px vs 1px), `segmented-tabs.tsx:24` (`scale-[0.98]`); `metric-card.tsx:194` tidak mencapai 4×1 di ≥1360 (`LAYOUTS.md:153-155`).
- *Performa/KISS:* listener `mousedown` terpasang walau dropdown tertutup (`select.tsx:101-110`, 7 instance); `.ui-button:disabled { cursor: wait }` (`shared.css:266-271`).

**False positive / disengaja:** `CustomSelect`, `MetricCardGrid`, `Ringkasan`, `submitButtonClassName`, `FormFooter`, `SpkStepper`, `SegmentedTabs`, `TableActionLink` semuanya punya konsumen nyata; `DataTableView` memang internal; `LoadingState` dipakai route `loading.tsx`.

### 6.2 Login & auth — 4 TSX / 1 CSS
**Skor:** A11y 2 · Perf 4 · Tema 2 · Desktop 4 · Integritas 2

**P1**
- `auth-form.tsx:73,81,89` — batas input memakai `--border-subtle` (#E2E8F0, 1,23:1), bukan `--border-input` (S7).
- `auth-error.tsx:8-10` — semua callback error diberi pesan "sesi berakhir", padahal produsennya `route.ts:16,25` (S7).

**P2**
- `auth-form.tsx:90` — `aria-label` dinamis + `aria-pressed` + `outline-offset` −2px (token +2px).
- `auth-form.tsx:73,76,78-81,86-89` — 4 situs markup mengabaikan `Form`/`FormField`/`Input`.
- `sign-out-button.tsx:10,33-34,40` + `auth.module.css:12-30` — varian `light` mati (satu call site: `sidebar.tsx:340`) + label "Keluar"/"keluar" ganda.
- `sign-out-button.tsx:11-24,31-38` — tidak ada busy/disabled/aria-busy saat `await signOutAction()` (`:17`).
- `sign-out-button.tsx:35` — 4 warna Tailwind mentah + motion default + tanpa focus ring token.
- `login/page.tsx:85,94,135` — font 28/32px lewat `calc()` dan `leading-[1.2]`, token auth-hero tidak ada.

**P3 dikelompokkan**
- *DRY/Tema:* lebar diturunkan dua kali, 400px vs 420px (`page.tsx:89,124,132,151`); `.error` lokal menggandakan `Notice` (`auth.module.css:1-10`, 3 pemakai).

**Positif area:** `SubmitButton busy` + `Notice role=alert` dipakai (`auth-form.tsx:96-103`), `label htmlFor` benar, `autoComplete` benar, SVG `aria-hidden`, `Suspense` benar (`page.tsx:140-142`), `min-w` = 1280 sesuai kontrak.

### 6.3 Frame global & route states — 4 TSX / 1 CSS
**Skor:** A11y 2 · Perf 4 · Tema 3 · Desktop 4 · Integritas 2

**P2**
- `(app)/layout.tsx:19,26` + `sidebar.tsx:313,340` — skip link tidak memindahkan fokus; target `<main id="konten">` tanpa `tabIndex={-1}`.
- `(app)/layout.tsx:15`, `(app)/error.tsx:3`, `app/layout.tsx:16-25` — tidak ada root `error.tsx`/`global-error.tsx` untuk kegagalan layout yang sama **[INFERENCE]**.
- `app/layout.tsx:22-23` + `laporan/[laporan]/page.tsx:20`, `laporan/periode/[periode]/tutup/page.tsx:34` — tidak ada `not-found.tsx` bertema.
- `(app)/loading.tsx:3-13` — satu-satunya loading state buatan sendiri; tanpa `line-height`/`role="status"`, `aria-busy` tak pernah dihapus; 7 sibling sudah pakai `LoadingState`.
- `(app)/error.tsx:11-58` — menduplikasi `ErrorState`; tombol retry 36px tanpa hover/token focus (bandingkan `states.tsx:35-40,67-73,111-114`, `shared.css:236-245`).
- `app/layout.tsx:13` vs `sidebar.tsx:316` — deskripsi metadata menyebut "Akademik", padahal produk "Akuntansi".

**P3 dikelompokkan**
- *Tema/SSOT:* `1px`/`60ch` inline (`error.tsx:17,34`); casing `"lionmesh SIA"` vs 27 judul `"… — Lionmesh SIA"` (`layout.tsx:12`).

**False positive / disengaja:** `instant = false` memang disengaja untuk shell yang membaca sesi; `.main > *` max-width bukan duplikat `.ui-page`; `reset` mengikuti `RouteErrorProps` (`route-error-props.ts:4`).

### 6.4 Shell + dashboard + notifikasi — 9 TSX / 3 CSS
**Skor:** A11y 3 · Perf 4 · Tema 3 · Desktop 4 · Integritas 3

**P2**
- `(app)/page.tsx:66-73,112-114` + `antrean-table.tsx:88-93` + `data-table-view.tsx:114-130` — error sama dua kali dengan dua tombol "Coba lagi" dan cakupan teks yang bertentangan.
- `nav.ts:227-236` + `sidebar.tsx:291-303,237-239` — `/laporan` mengaktifkan cycle **dan** child; saat cycle tertutup, child aktif berada dalam `inert`.
- `dashboard.module.css:67-88`, `refresh-button.tsx:13-21`, `sidebar.module.css:268-289` + `sidebar.tsx:198-200`, `notifikasi.module.css:77-88` + `daftar-notifikasi.tsx:65-68` — 3 gaya tombol lokal menggantikan `SubmitButton`.
- `dashboard.module.css:7-31,54-60,96-111,119-173` dan `notifikasi.module.css:6-19,77-84,90-112` — 29 selector mati.

**P3 dikelompokkan**
- *A11y:* cycle aktif hanya visual (`sidebar.tsx:134-141,237,300-303`); child nonaktif hanya tooltip hover (`sidebar.tsx:91-99`).
- *Integritas:* retry pada state navigasi kosong tidak bisa mengubah apa pun (`sidebar.tsx:188-201,310-312,333`); `onSortChange={() => undefined}` di `daftar-notifikasi.tsx:43-104,130`.
- *DRY:* dua formatter timestamp (`dashboard/format.ts:1-19`, `antrean-table.tsx:64`, `periode-sekarang.tsx:12`, `daftar-notifikasi.tsx:51` vs `lib/format/date.ts:73-76`, `src/app/(app)/laporan/periode/components/daftar-periode.tsx:48`, `riwayat-master.tsx:38`); `.messageError` menggandakan `Notice` (`daftar-notifikasi.tsx:118`, `notifikasi.module.css:73-75`).
- *Tema:* 1360px, 150ms, `-0.01em`, `24rem/18rem` (`dashboard.module.css:245`, `sidebar.module.css:43,184`, `notifikasi.module.css:52,59`).
- *KISS:* bagian alur kerja statis dengan catatan "angka belum ditampilkan" (`page.tsx:23-36,118-141`) — boleh dibiarkan bila memang dokumentasi.

**False positive / disengaja:** 3 `PageHeader variant="section"` adalah reuse yang benar; card `.alert/.notice/.flowStep/.meta/.panelCard` punya tanggung jawab beda; `STATUS_EMAIL`/`STATUS_BACA` lokal adalah label presentasional untuk `StatusBadge`, bukan duplikasi status domain.

### 6.5 Master — 14 TSX / 1 CSS
**Skor:** A11y 3 · Perf 3 · Tema 3 · Desktop 3 · Integritas 2

**P1**
- `gudang/screen.tsx:45-153`, `satuan/screen.tsx:48-165`, `mata-uang/screen.tsx:54-175`, `produk/screen.tsx:51-197` — shell detail/list/state diulang 4× (S8).

**P2**
- 8 pasangan notice aksi (daftar lengkap di matriks `ActionStateNotice`).
- `gudang-form.tsx:19-75`, `satuan-form.tsx:19-74`, `mata-uang-form.tsx:19-100`, `produk-form.tsx:23-150` — shell CRUD lengkap diulang 4×.
- `produk/screen.tsx:209-254`, `satuan/screen.tsx:177-207`, `mata-uang/screen.tsx:191-221` + `master.module.css:287-323` — mini table 3×.
- `master.module.css:131-145` + 6 pemakai (`produk-form.tsx:83,112,131`, `konversi-satuan-form.tsx:48,64`, `kurs-form.tsx:49`) — `.select` lokal menggantikan `Select` (`select.tsx:33-36`).
- `mata-uang/screen.tsx:184-188` + `kurs-form.tsx:49` — prefill tidak mengikuti baris terpilih **[INFERENCE]**.

**P3 dikelompokkan**
- *DRY:* quick-add form 3× (`kategori-produk-form.tsx:18-65`, `kurs-form.tsx:20-90`, `konversi-satuan-form.tsx:19-95`); dead CSS ~50 baris (`master.module.css:7-17,41-47,61-63,236-276`).
- *Integritas:* prop edit kategori tak terjangkau (`kategori-produk-form.tsx:14-28`, `produk/screen.tsx:207`); help satuan kontradiktif (`produk-form.tsx:34-46,105-117`).
- *A11y:* 8 state tanpa izin tidak menyebut peran yang dibutuhkan (`gudang/screen.tsx:91-93,121-124` … `produk/screen.tsx:114-116,148-151`); id heading tetap pada `riwayat-master.tsx:15-19` **[INFERENCE]**.
- *Tema:* `flex: 1 1 260px` (`master.module.css:98`) dan padding 8px vs 12px (`:294-305`).

**Disengaja:** split 5/7 `.panelSempit/.panelLuas`, quick-add tanpa `FormFooter`, `.statusAction` di bawah tombol, `.tabelMini` sengaja padat, `.dangerButton` dipakai.

### 6.6 Pengaturan — 13 TSX / 1 CSS
**Skor:** A11y 3 · Perf 4 · Tema 3 · Desktop 3 · Integritas 3

**P2**
- 4 route-adapter identik: `gudang/page.tsx:14-30`, `mata-uang/page.tsx:14-30`, `produk/page.tsx:14-30`, `satuan/page.tsx:14-30`.
- 4 error boundary byte-identik: `gudang/error.tsx:6-12`, `mata-uang/error.tsx:6-12`, `produk/error.tsx:6-12`, `satuan/error.tsx:6-12` — sama dengan `DEFAULT_ERROR` (`states.tsx:150-152`).

**P3 dikelompokkan**
- *SSOT/DRY:* `teks` loading sama dengan `DEFAULT_LOADING` (`states.tsx:149`) di 4 `loading.tsx:7`; 5 selector mati + `.card`/`.detail dt` duplikat (`page.module.css:7-37,23-30,45-55`).
- *A11y:* 9 `<main>` bersarang (`page.tsx:48` + 8 file state) karena `states.tsx:85-90` juga render `<main>`.
- *Respons:* padding ganda (`page.module.css:1-4` vs `layout.module.css:9-15`).
- *Integritas:* judul "Akun saya" vs breadcrumb/sidebar "Pengaturan" dan tanpa metadata (`page.tsx:50-52`, `nav.ts:307`, `page.tsx:73-85`, `layout.tsx:11`); katalog master inline di route (`page.tsx:17-42,81-85`) — konsisten dengan pola hub lain, jadi **bukan cacat unik**.
- *Leave as-is:* hub-link 2 kemunculan (`page.module.css:66-80` vs `master.module.css:236-250`), di bawah ambang.

### 6.7 Laporan — 14 TSX / 1 CSS
**Skor:** A11y 3 · Perf 2 · Tema 2 · Desktop 3 · Integritas 2

**P2**
1. `laporan-shell.tsx:10,14-18` + ~15 argumen di 7 layar — prop `periode` dideklarasi tapi tidak didestruksikan.
2. State machine chrome diulang 7×: `neraca.tsx:38-93`, `neraca-saldo.tsx:25-70`, `laba-rugi.tsx:24-76`, `arus-kas.tsx:32-119`, `buku-besar.tsx:33-117`, `daftar-jurnal.tsx:25-74`, `kartu-persediaan.tsx:44-139`.
3. 23 `ErrorState variant="inline"` tanpa retry (`neraca.tsx:48,71,77`, `neraca-saldo.tsx:35,55`, `laba-rugi.tsx:34,55`, `arus-kas.tsx:45,46,90,96`, `buku-besar.tsx:46,47,93,96`, `daftar-jurnal.tsx:35,56`, `kartu-persediaan.tsx:58,59,60,115,121,135`); `states.tsx:126-137` hanya merender tombol bila ada prop retry.
4. `laporan-filter.tsx:40,63` + `laporan.module.css:63-75` — `className={styles.select}` membuang gaya `Select` (`select.tsx:285`).
5. `laporan.module.css:77-95` + `laporan-filter.tsx:81` — `.primaryButton` 36px vs `submit-button.tsx:23` 40px **[INFERENCE]** hasil render tergantung urutan stylesheet.
6. ~18 aturan CSS mati: `laporan.module.css:97-131,132-152,153-179,180-201,276-290`.
7. `kartu-persediaan.tsx:99-128` — rekonsiliasi di-await serial padahal hanya bergantung pada `supabase` + `periode` (`:62`).
8. `daftar-jurnal.tsx:62-72,97-109`, `buku-besar.tsx:105-116,151-162`, `arus-kas.tsx:107-117,142-153`, `kartu-persediaan.tsx:141-153,209-223`, `report-table.tsx:41,65` — seluruh baris periode dikirim ke klien **[INFERENCE]** berdampak pada bulan sibuk.

**P3 dikelompokkan**
- *Tema:* 3 px literal (`laporan.module.css:52,99,237`).
- *KISS:* `tidakMengurutkan()` mati (`report-table.tsx:31-33,42,62,66`); fallback `TEKS_PILIH_PERIODE` tak pernah dipakai (`screens/shared.tsx:18-19` + 7 layar).
- *SSOT/DRY:* 14 literal rute `/laporan/<slug>` (daftar lengkap di laporan sumber); 6 label akun + 4 label sumber (`neraca.tsx:32`, `laba-rugi.tsx:64,71`, `neraca-saldo.tsx:64`, `daftar-jurnal.tsx:68`, `buku-besar.tsx:130`; sumber: `arus-kas.tsx:111`, `buku-besar.tsx:109`, `daftar-jurnal.tsx:66`, `kartu-persediaan.tsx:146`).
- *Integritas/SOLID:* selisih rekonsiliasi tidak diberi `bahaya` (`kartu-persediaan.tsx:243-249` vs `neraca.tsx:113-118`); switch tanpa `never` (`screen.tsx:18-32`); route mengimpor tipe dari internal screen (`[laporan]/page.tsx:9`, `screens/shared.tsx:11-16`).

**False positive / disengaja:** `parameterTunggal` (`screens/shared.tsx:21-25`) menolak parameter ganda dan sengaja berbeda dari `lib/first-param.ts`; tidak ada kontrol export/download yang mati.

### 6.8 Periode — 7 TSX / 1 CSS
**Skor:** A11y 3 · Perf 4 · Tema 3 · Desktop 4 · Integritas 2

**P2**
1. `periode.module.css:111-166` + 6 pemakai (`page.tsx:161`, `form-tutup-periode.tsx:30,40`, `tutup-tahun.tsx:145`, `daftar-periode.tsx:56,64`) — gaya tombol lokal 36px/`not-allowed` vs 40px/`wait`.
2. `kartu-pemeriksaan-periode.tsx:22-74`, `tutup-tahun.tsx:70-127`, `periode.module.css:37-65` — 8 item `dl` menggandakan `.ui-details` (`shared.css:326-341`).
3. 13 span hasil biner (`kartu-pemeriksaan-periode.tsx:35,44,48,62,64`, `tutup-tahun.tsx:75,79,90,92,103,105,116,120`).
4. 6 format neraca/setengah-posting (`kartu-pemeriksaan-periode.tsx:40-54,56-66`, `tutup-tahun.tsx:99-108,112-125,181-185`).
5. `page.tsx:87-94`, `actions.ts:42`, `tutup-tahun.tsx:25-27,41-45,130-132,195` — cabang `berhasil=tahun-*` tak punya produser; dua mekanisme sukses.
6. `form-tutup-periode.tsx:26-47`, `periode.module.css:107,110-117,192-197` — footer dan notice dibuat sendiri, menggandakan `FormFooter`/`Notice`.
7. `page.tsx:113-122,127-136`, `tutup-tahun.tsx:52-62` — `aria-labelledby` ke wrapper memuat deskripsi ke dalam nama section.

**P3 dikelompokkan**
- *A11y:* konfirmasi ireversibel bergaya primer (`tutup-tahun.tsx:156-199`); daftar alasan blokir tanpa konteks (`tutup-tahun.tsx:136-140`, `[periode]/tutup/page.tsx:73-77`).
- *DRY/Tema:* `.warning` menggandakan `Notice` (`[periode]/tutup/page.tsx:61-68`, `periode.module.css:82-100`); 5 blok CSS mati (`periode.module.css:5-27,169-188`); campur `nada`/`tone` (4 situs).

**False positive / disengaja:** `sort={null}` + `initialSort: null` di `daftar-periode.tsx:16,20-21,75-83` bukan kontrol mati; status di `constants.ts:3-13` sesuai union ledger; placeholder 12 bulan adalah presentation shaping; `<a href="#tutup-tahun">` navigasi internal sah.

### 6.9 Pengeluaran — 15 TSX / 2 CSS
**Skor:** A11y 3 · Perf 3 · Tema 3 · Desktop 3 · Integritas 2

**P2**
1. `permintaan/queries.ts:41,44-52,91` → `permintaan/screen.tsx:68-71` → `permintaan-table.tsx:81` → `data-table-view.tsx:99-107` — penolakan akses dan error lookup disatukan jadi satu error yang bisa di-retry.
2. `permintaan/screen.tsx:37,78,184-190`, `queries.ts:74-82` — `?permintaan=` invalid/milik orang lain membuka form baru; cabang "tidak ditemukan" tak terjangkau bagi pemohon.
3. `permintaan-actions.tsx:134-141,143-159` vs `actions.ts:150-158`, `core/pengadaan/service.ts:97-110` — aturan transisi ditebak ulang di klien (5 status).
4. `pemasok/screen.tsx:26-29`, `pemasok-form.tsx:86-88`, `permissions.ts:20` — peran baca/PIC diulang 3×.
5. 7 adapter aksi → Notice (lihat matriks).
6. `permintaan-actions.tsx:23-42,44-72,74-93,95-123` — 4 form aksi dokumen hampir identik.
7. `pemasok/format.ts:38-42`, `permintaan/format.ts:16-25` vs `lib/format/date.ts:3,46-73` — formatter lokal tanpa `timeZone` **[INFERENCE]** bisa 7 jam off.

**P3 dikelompokkan**
- *DRY:* `PanelHeader` 6× (`pemasok/screen.tsx:62-70,93-97,132-138`, `permintaan/screen.tsx:49-66,80-87`, `permintaan-form.tsx:123-130`); 24 grup CSS mati (`pemasok.module.css:7,15,50,62,85,89,93,184-204`; `permintaan.module.css:7,11,15,45,53,69,73,77,154,166,177,182,249-263`).
- *A11y/DRY:* 5 field + 1 error tak terasosiasi (`permintaan-actions.tsx:54-60,105-111`, `permintaan-form.tsx:155-169,174-190,193-205,219-223`, `permintaan.module.css:154-180,202-211`). Satu-satunya `<textarea>` dibiarkan.
- *Respons:* padding ganda (`permintaan.module.css:1-5` vs `layout.module.css:18-23`); komentar di `pemasok.module.css:1-3` sudah memperingatkan pergeseran x=252→x=284.
- *Perf:* `Intl.NumberFormat` dibuat per sel (`pemasok/format.ts:29-35`, `pemasok-table.tsx:55-59`, `pemasok-detail.tsx:113-118`).
- *KISS:* `let nextKey = 2` module-level (`permintaan-form.tsx:31,136`).
- *Leave as-is:* dua tabel daftar (2 kemunculan, di bawah ambang).

### 6.10 Penggajian — 13 TSX / 0 CSS
**Skor:** A11y 3 · Perf 4 · Tema 3 · Desktop 4 · Integritas 3

**P2**
- `kelas.ts:1-3,29-39,42-47,51-55,56-68,81-87,89-98,108-121` — sistem kelas `ui` lokal: 59 aplikasi JSX, 15/42 kunci mati, gaps 24px vs 16px (`shared.css:326-331`), 24px vs 16px form grid (`kelas.ts:51` vs `shared.css:310-315`).
- `kelas.ts:1-3,17-26,56-68`, `list-screen.tsx:36`, `detail-screen.tsx:182-183`, `karyawan-table.tsx:77,116,128` — komentar FND-007 usang (klaim tidak ada Button/Select), 5 link tombol + 2 kontrol native menggantikan primitif.
- 5 state akses-ditolak + 3 tidak-ditemukan: `list-screen.tsx:19-26`, `detail-screen.tsx:140-149`, `form-screens.tsx:23,26,47,51,85,89`.
- `form-screens.tsx:23,47,85` + `akses.ts:8-14`, `permissions.ts:82,94-98` — teks akses salah: `baca_data_karyawan` justru diberikan ke HR/Accounting/Finance; gate yang gagal adalah `kelola_data_karyawan` (HR saja).

**P3 dikelompokkan**
- *A11y:* nama aksesibel pencarian hanya "Cari" (`karyawan-table.tsx:113-122`).
- *DRY/SSOT:* 7+2 call site formatter lokal (`format.ts:5-27`, `detail-screen.tsx:59,61,83,84,108,111,130`) vs `lib/format/date.ts:67,75` dan `dashboard/format.ts:3-11`; tanda titik vs titik dua (`DESIGN_TOKENS.md:277`).
- *Tema/DRY:* tabel riwayat gaji mengulang chrome (`detail-screen.tsx:95-113`, `kelas.ts:89-98`, `data-table.module.css:4-86`).

**False positive / disengaja:** `Rp …,00` hasil `BigInt*100` disengaja (`cleanup-audit-2026-11-27.md:178-186`); `status.ts:1` adalah dependency tipe-only yang diizinkan `README.md:14-16`; tidak ada hex/px mentah di target.

### 6.11 Produksi SPK / BOM / hasil — 8 TSX / 0 CSS
**Skor:** A11y 1 · Perf 2 · Tema 1 · Desktop 3 · Integritas 2

**P1**
- `hasil-produksi/detail-screen.tsx:295-303,180,195,202` — validasi klien untuk tanggal belum ada dan default memakai UTC ISO; server sudah menolak teks arbitrer (S6).
- 25 label tanpa asosiasi (S4; daftar lengkap pada bagian 2 dan matriks).

**P2**
3. 6 tabel buatan: `perintah-produksi/screen.tsx:141-199`, `perintah-produksi/detail-screen.tsx:191-215`, `tambah-screen.tsx:410-435`, `bom-produk/screen.tsx:103-174`, `hasil-produksi/screen.tsx:66-126`, `riwayat-screen.tsx:89-126`.
4. 9 tombol aksi mentah: `perintah-produksi/screen.tsx:115`, `detail-screen.tsx:224`, `tambah-screen.tsx:444,451`, `bom-produk/screen.tsx:78`, `versi-baru-screen.tsx:474,481`, `hasil-produksi/detail-screen.tsx:444,453`; `pending` tanpa `aria-busy`.
5. Off-token 8/8 file: wrapper `text-[#172335]` (`perintah-produksi/screen.tsx:86,95,102`; `detail-screen.tsx:102,110,118,128`; `tambah-screen.tsx:201,210,219,233`; `bom-produk/screen.tsx:51,60,67`; `versi-baru-screen.tsx:246,255,263`; `hasil-produksi/screen.tsx:34,43,51`; `riwayat-screen.tsx:45,53,60`; `detail-screen.tsx:113,121,129,223`), plus `#F3F4F6`, `#526174`, `#E5E7EB`, `rounded-[6px]/[10px]`, `text-[11px]/[15px]`, `py-2.5/3.5`, `gap-[14px]/[10px]`, `duration-150`, `h-[38px]`.
6. `tambah-screen.tsx:309-318` — dropdown "Versi BOM" dengan `onChange={() => undefined}`.
7. `tambah-screen.tsx:15-45` — `BULAN_ID`/`formatJadwalRange` mati (formatter ke-3).
8. `hasil-produksi/detail-screen.tsx:307-315` — operator `value="—"` padahal `createdBy` ada di `types.ts:27`.
9. `perintah-produksi/detail-screen.tsx:102-123`, `hasil-produksi/riwayat-screen.tsx:45-56`, `hasil-produksi/detail-screen.tsx:113-134` — cabang error/loading/empty kehilangan `PageHeader`/`h1`.
10. `tambah-screen.tsx:144,270`, `versi-baru-screen.tsx:194,449` — error validasi hanya di aggregate `Notice` (`tambah-screen.tsx:240-247`, `versi-baru-screen.tsx:274-279`), tidak menempel ke kontrol.
11. `versi-baru-screen.tsx:141,143,149`, `hasil-produksi/detail-screen.tsx:180` — "hari ini" dan default timestamp memakai UTC.

**P3 dikelompokkan**
- *Perf/A11y:* `pageSize: list?.length || 1` di 4 list (`perintah-produksi/screen.tsx:47-51`, `bom-produk/screen.tsx:31-37`, `hasil-produksi/screen.tsx:18`, `riwayat-screen.tsx:38-39`).
- *Integritas:* stepper tidak konsisten (`riwayat-screen.tsx:80`, `detail-screen.tsx:240-252`, `perintah-produksi/detail-screen.tsx:42-49` vs `spk-stepper.tsx:11-18`); status tidak dikenal jadi sel kosong (`perintah-produksi/screen.tsx:175-179`, `hasil-produksi/screen.tsx:102-106`).

**False positive / disengaja:** dua tabel satu baris "Kebutuhan bahan" tidak butuh paging; `EmptyState` sudah benar dipakai; angka `Sisa dikembalikan` dihitung nyata (`detail-screen.tsx:94-102`).

### 6.12 Produksi operasional — 6 TSX / 0 CSS
**Skor:** A11y 1 · Perf 3 · Tema 1 · Desktop 2 · Integritas 2

**P1**
- `kartu-jam-kerja/screen.tsx:399-415,421,440,461,475,487,499,514,527,538-545` — modal tanpa dialog semantics/focus/Escape, 8 field tanpa label (S5).

**P2**
2. 13 `outline-none` (`kartu-jam-kerja/screen.tsx:421,440,461,475,487,499,514,527`, `pembelian-bahan/screen.tsx:227,240,264,307`, `laporan/screen.tsx:125`); 3 tanpa pengganti visible.
3. 8 panel tabel buatan (`kartu-jam-kerja/screen.tsx:212,308`, `detail-hpp-screen.tsx:241,346`, `pembelian-bahan/daftar-screen.tsx:169`, `laporan/screen.tsx:202,291,373`), header `bg-[#F3F4F6] text-[12px] text-[#526174]`, body `divide-[#E5E7EB]/80`, tanpa `scope`/caption.
4. 6 baris empty state identik (`kartu-jam-kerja/screen.tsx:288-296,380-388`, `daftar-screen.tsx:237-245`, `laporan/screen.tsx:271-279,353-361,430-440`).
5. `kartu-jam-kerja/screen.tsx:88-128`, `detail-hpp-screen.tsx:65-76` — data server direkonstruksi di klien, termasuk `tanggalPosting` ditimpa `toLocaleString`.
6. `detail-hpp-screen.tsx:47-55,112-158,350-352` — jurnal + gate duplikat, klaim "diposting ke buku besar" padahal "Simulasi" (`:348`).
7. `laporan/screen.tsx:168-173` — hint statis dan `Rp … jt` dengan desimal titik.
8. `daftar-screen.tsx:85,142-150,196` — banner hanya PR pertama.
9. `actor-context.tsx:32-42`, `laporan/screen.tsx:26-35`, `kartu-jam-kerja/screen.tsx:205`, `detail-hpp-screen.tsx:108` — izin diturunkan dua kali dan peran mentah dipampilkan; **tidak ada divergensi aktif** saat ini **[INFERENCE]** risiko latent.
10. Off-token menyeluruh: `max-w-[1156px]` ×11, `text-[15px]/[11px]`, `py-2.5/3.5/1.5`, `mt-0.5`, `gap-[14px]`, `rounded-[6px]/[10px]`, `#E88A06/#D17B05`, `#B45309`, `#15803D`, `#DC2626`, `shadow-2xs`, `duration-150`.
11. 36 panggilan format angka (`kartu-jam-kerja/screen.tsx:165,224,271,274,350,353,356,359,362`, `detail-hpp-screen.tsx:71,79,141,221,227,272,286,295,301,315,329,337,378,383`, `laporan/screen.tsx:152,299,340,343,346,349,381,417,420,423`, `daftar-screen.tsx:214`, `pembelian-bahan/screen.tsx:103,226`); negatif `− Rp …` hijau di `detail-hpp-screen.tsx:328-329`.
12. 6 `ErrorState compact` tanpa `onRetry` (`kartu-jam-kerja/screen.tsx:139`, `detail-hpp-screen.tsx:166`, `daftar-screen.tsx:109`, `pembelian-bahan/screen.tsx:110`, `laporan/screen.tsx:64,80`).
13. 2 layar / 12 field mengabaikan `Form`/`FormField`/`Input` (`kartu-jam-kerja/screen.tsx:61-86,413-529`; `pembelian-bahan/screen.tsx:210-320`); KJK mengirim `wo_id`/`karyawan_id`/`tanggal` kosong (`:81-86`) padahal server mewajibkannya (`validation/kartu-jam-kerja.ts:16-21`).

**P3 dikelompokkan**
- *KISS:* 7 `useTableState` dengan paging dimatikan (`kartu-jam-kerja/screen.tsx:44,47`, `detail-hpp-screen.tsx:159`, `daftar-screen.tsx:81`, `laporan/screen.tsx:40,43,44`) — hapus `pageSize: rows.length` yang menonaktifkan paging.
- *KISS/Integritas:* formatter mati dan shadow nyasar (`pembelian-bahan/screen.tsx:14-34,240,277`).

**False positive / disengaja:** dua affordance akses-ditolak (2 kemunculan) beda otoritas (Produksi vs Accounting) — **leave as-is**; `spacing="wide"` dan `activeStep={2}` adalah keputusan kontekstual; `STATUS_*` sudah diimpor dari badge bersama.

### 6.13 Rute produksi — 15 TSX / 0 CSS
**Skor:** A11y 4 · Perf 3 · Tema 4 · Desktop 4 · Integritas 3

**P2**
- `produksi/layout.tsx:6` + `(app)/layout.tsx:14-15` + `lib/auth/server.ts:27-38,57,63` — `requireSesi()` dipanggil dua kali per request; `getSesiUser` tidak di-`cache()` ⇒ dua auth + profiles query **[INFERENCE]** dan jendela singkat ketidaksesuaian snapshot. Perbaikan: memoize di auth lib, **jangan** memindahkan provider ke `(app)/layout.tsx`.

**P3 dikelompokkan**
- *DRY/Integritas:* `biaya-hpp/[nomorSpk]/page.tsx:9-10` menyimpang dari kontrak 3 saudara (`perintah-produksi/[nomorSpk]/page.tsx:9-14`, `hasil-produksi/[nomorSpk]/page.tsx:9-14`, `riwayat/page.tsx:9-14`) karena memakai `useParams()` di klien (`detail-hpp-screen.tsx:3,20-21`) dan tanpa `Suspense` **[INFERENCE]**; 4 rute dinamis tanpa `notFound()` (sama + `biaya-hpp`); 3 metadata memakai `·`, bukan `—` (`kartu-jam-kerja/page.tsx:5`, `laporan/page.tsx:5`, `biaya-hpp/[nomorSpk]/page.tsx:5` vs 10 halaman lain).

**False positive / disengaja:** unwrap `params` (3), 10 wrapper sinkron, dan 13 objek metadata sengaja dibiarkan (KISS); rute `biaya-hpp` memang memetakan ke screen yang berada di folder `kartu-jam-kerja`; tidak adanya `loading.tsx`/`error.tsx` lokal disengaja karena boundary induk + state per-screen; `description` ekstra pada 3 halaman bukan copy-paste defect.

---

## 7. Temuan positif (dipertahankan)

- **Token & primitif:** `globals.css:4-121` komprehensif; tidak ada hex mentah dalam deklarasi token kecuali `shadow-card`; `StatusBadge` memakai pasangan teks+warna (`status-badge.tsx:87-103`); `ConfirmDialog` memakai `<dialog>` native + `showModal()`, `aria-labelledby`/`describedby`, fokus ke aksi paling aman, dan guard saat pending (`confirm-dialog.tsx:32-36,88-99,231-232`).
- **Tabel & state:** `DataTableView` benar-benar memiliki loading (5 skeleton `aria-hidden`), empty, error (`role="alert"` + retry), pagination, dan batas 25 baris (`data-table-view.tsx:74-134,160-241,285`); `useTableState` memoizes filter/sort/slice (`use-table-state.ts:139-189,197-255`); caption, `scope="col"`, `aria-sort` tersedia di sana; kolom numerik `tabular-nums`.
- **Form:** `FormField`/`Input` menghubungkan `htmlFor`, `aria-describedby`, `aria-invalid` dengan benar (`form-field.tsx:49-95`, `input.tsx:31-39`); `SubmitButton` memiliki `busy`/`aria-busy`/label "Memproses..." (`submit-button.tsx:62,81,84`).
- **Arsitektur:** batas server/client bersih; rute tipis di pengaturan, pengeluaran, penggajian, laporan, produksi; tidak ada Supabase atau aturan domain di komponen UI pada area-area tersebut; query-string sukses di karyawan di-whitelist (`detail-screen.tsx:25-28,37-39`); akses karyawan dan mutasi produksi dijaga server (`akses.ts:7-14`, `actions.ts:68-73`, `core/produksi/server.ts:65`).
- **Aksesibilitas yang sudah benar:** `html lang="id"` + font Inter (`app/layout.tsx:6-9,22`); landmark shell, skip link pertama, `<nav aria-label="Navigasi utama">`, satu `<main id="konten">`; accordion sidebar `aria-expanded`/`aria-controls` + `inert` (`sidebar.tsx:135-148`), `aria-current` pada link (`sidebar.tsx:77,107`), dark focus ring (`sidebar.module.css:129-134`) dan reduced-motion (`:317-322`); native `<select>` di laporan; `dl` native di periode.
- **Performa:** formatter module-level di penggajian (`format.ts:3-13`), memoized columns/counts, parallel reads di laporan dan penggajian, Suspense di sekitar period request (`periode-sekarang.tsx:8-14`), cancellation guard `aktif` di semua efek produksi.
- **Konsistensi lokal:** 4 form detail master di-key by id (`produk/screen.tsx:61-66`, dll.); 8 pemakaian `submitButtonClassName` di master; 1 `inputClass` untuk dua field auth; 1 array `CYCLES` + `iconProps` bersama; reduced-motion hadir di CSS pengeluaran/periode/sidebar.
- **Arsitektur checker:** 346 modul, 1269 dependensi, **0 pelanggaran** (lihat bagian 11).

---

## 8. Urutan perbaikan yang disarankan

**Tidak ada bagian dari urutan ini yang sudah dikerjakan.** Semua langkah memakai primitif yang sudah ada; tidak menambah pustaka atau pola baru.

1. **P1 — akses & data (duluan):**
   1. Perbaiki `CustomSelect` (ARIA combobox atau kembali ke `Select`) dan `SegmentedTabs` (semantik tab), `spk-stepper.tsx:30` → `--text-on-brand` (S1–S3).
   2. Ganti modal KJK dengan `<dialog>` + `FormField`; ubah input "Selesai pada" menjadi `datetime-local` valid (S5–S6).
   3. Komposisi `Form`/`FormField`/`Input` pada 25+12+5+4 field; `CustomSelect` menerima `id/name/required` + hidden input (S4).
   4. Batas input login → `--border-input`; `AuthError` branch berdasarkan nilai error nyata (S7).
   5. Ekstrak `MasterDetailPanel`/`MasterListPanel` agar 4 layar master berhenti diverge (S8).
2. **P2 — substitusi primitif & SSOT:**
   6. Tambah varian `compact`/`selectable` pada `DataTable`, lalu migrasikan 14 tabel buatan (6 SPK/BOM/hasil + 8 operasional; S9, matriks baris 1). Sekalian hapus baris empty state yang diulang.
   7. `ActionStateNotice` (15 situs), `DocumentActionForm` (4), `ReportFrame` (7), `PanelHeader` (6), `DetailGrid`/`HasilPemeriksaan` (8+13), state akses karyawan (8), route adapter pengaturan (4) — satu per satu, bukan big-bang.
   8. Tombol: ganti semua gaya lokal dengan `SubmitButton`/`submitButtonClassName`/`TableActionLink`; perbaiki pemetaan size 32/36/40 dan `cursor`.
   9. `Form`: tangani semua `validity.flags`, bukan hanya `valueMissing`; berikan error ke field dan fokus.
   10. Pindahkan peta status ke module `format.ts`, aturan transisi/izin ke server flag/helper; hilangkan data rekaan di `kartu-jam-kerja`/`detail-hpp`/`laporan`/`daftar-screen`.
   11. Satukan formatter tanggal dan uang ke `@/lib/format/date` dan `@/lib/format/money` (compact + negatif ledger).
   12. Error: satu permukaan error di dashboard; `onRetry` untuk 23+6 inline error; pisahkan denial akses dari error lookup yang bisa di-retry.
   13. Rute/state: skip link `tabIndex={-1}`, root `error.tsx`, `(app)/not-found.tsx`, metadata deskripsi & title template, 4 error boundary pengaturan → `ErrorState` default.
   14. Performa: `cache()` pada `getSesiUser`; paralelkan rekonsiliasi; paginasi server untuk laporan; hapus `pageSize: rows.length` yang menonaktifkan paging; naikkan listener dropdown hanya saat open.
3. **P2 — token & CSS:**
   15. Hapus `shadow-card`, motion off-token, dan 11 `max-w-[1156px]`; tambah token auth-hero/tracking yang memang dipakai; ganti hex aksen dengan `--brand-*`; ring focus 2px + offset 2px.
   16. Hapus semua grup CSS mati (29 + 18 + 5 + 24 + ~50 + 15 kunci), duplikat `.ui-*`, `.select` lokal, dan komponen `custom-select.tsx` re-export.
   17. Hilangkan padding ganda di pengaturan dan permintaan; breakpoint 1360 → 1440 atau token baru; grid metrik 4×1 di ≥1360 sesuai `LAYOUTS.md`.
4. **P3 — kerapian:** formatter mati, `nextKey` → `useRef`, alias mati, `onSortChange` no-op, `aria-current` cycle, tooltip child nonaktif, teks bantuan izin, casing metadata, dan item *leave as-is* pada matriks tetap tidak diubah tanpa alasan baru.

---

## 9. Batas verifikasi dan perintah yang sudah dijalankan

**Sudah dijalankan / terverifikasi:**
- 13 audit area read-only terhadap working tree (termasuk perubahan Produksi yang belum di-commit), dengan file konsumen/primitif dibaca sebagai bukti reuse, bukan sebagai temuan area lain.
- Pemeriksaan arsitektur: **346 modul, 1269 dependensi, 0 pelanggaran** (arah dependensi core→atas bersih) — hasil `pnpm arch:check` standalone yang dijalankan lebih awal.
- Pemindaian deterministik dengan skrip pemindaian read-only (diverifikasi ulang saat penulisan): 334 baris TSX mengandung hex mentah dalam 13 file; 52 baris `text-[11px]`/`text-[15px]` dalam 13 file; 11 baris `max-w-[1156px]` dalam 3 file; 34 baris `#E88A06` dalam 10 file; 31 baris `outline-none` dalam 8 file. Total file: 141 TSX, 17 CSS.
- Perhitungan kontras: putih/#E88A06 2,60:1; putih/#ED8B00 2,53:1; #E2E8F0/putih 1,23:1; #8490A2/putih 3,23:1.
- `git diff --check`: exit 0 pada draf akhir laporan ini.
- Verifikasi proyek akhir oleh orkestrator setelah draf selesai: `pnpm verify` **gagal (gate merah)**. `pnpm lint` exit 0 dengan 0 error dan 10 warning; `pnpm typecheck` exit 2 di `src/modules/produksi/queries-pembelian-laporan.ts:85` karena `createdAtShort` tidak ada pada data `Result` yang dibutuhkan `PurchaseRequestItem`. Karena `pnpm verify` berantai, `arch:check`/`test`/`build` tidak ikut berjalan dalam perintah tersebut; angka arsitektur di atas berasal dari pemeriksaan standalone sebelumnya. Kegagalan typecheck berada pada perubahan source yang belum di-commit dan **bukan** diakibatkan laporan audit ini; tidak ada perbaikan source yang dicoba.

**Tidak dijalankan oleh penulis laporan (sesuai batas tugas):** test, lint, typecheck, build, format, dev server, browser, screenshot, tab/AT manual, dan mutasi git. Lint/typecheck/verify di atas dijalankan oleh orkestrator setelah draf, bukan oleh tugas penulisan laporan ini. Karena itu:
- Semua temuan a11y adalah fakta **statika kode**, bukan pengamatan pembaca layar.
- Perilaku Next.js (`error.tsx` tidak membungkus layout segmen yang sama, `not-found` default di root layout), hasil render akhir tabrakan CSS, dan dampak volume baris diberi tanda **[INFERENCE]** pada tempatnya.
- Tidak ada klaim bahwa perbaikan telah diuji atau bahwa tampilan telah diverifikasi secara visual.

**File yang disentuh oleh tugas penulisan laporan ini:** hanya `docs/tech-debt/ui-component-audit-2026-11-28.md`. Tidak ada file sumber, dokumen lain, backlog, migrasi, atau konfigurasi yang diubah.
