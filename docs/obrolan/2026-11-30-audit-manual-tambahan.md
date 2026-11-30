# 2026-11-30 — Audit manual tambahan (orchestrated)

Tindak lanjut dari [`2026-11-30-ui-konsistensi-checklist.md`](2026-11-30-ui-konsistensi-checklist.md). Enam pembaca `scout` membaca seluruh file di enam irisan secara paralel; orkestrator membaca ulang baris yang dikutip sebelum memasukkan temuan di bawah. Cakupan: semua siklus, shell, core, lib, laporan, pengaturan, dashboard, notifikasi. **Auth dan `src/components/ui/**` tetap dikecualikan.** Tidak ada kode aplikasi yang diubah.

Satu kandidat dibuang setelah verifikasi: klaim bahwa status `DIPOSTING` salah memberi pesan "belum disetujui Direksi" di `pembayaran-screen.tsx:97-99` tidak benar — kode sudah mengecualikan `DIPOSTING` dari cabang itu.

## 1. Pendapatan

| Prioritas | Bukti | Temuan | Tindakan |
|---|---|---|---|
| Tinggi | `pelanggan/screen.tsx:71,79,100` | `aria-labelledby` tidak punya pasangan di state normal; hanya empty state yang punya `id`. Dua panel utama tanpa nama untuk pembaca layar. | Taruh id di heading tabel dan di heading semua cabang detail, atau pakai `aria-label` statis. |
| Tinggi | `pelanggan/screen.tsx:28`, `pengiriman/list-screen.tsx:23`, `pesanan/list-screen.tsx:22`, `ketersediaan-screen.tsx:18` | Gate baca hanya `Boolean(profile.peran)`/`!profile.peran`. Karena `requireSesi()` selalu mengisi peran, cabang "Akses Ditolak" tidak pernah jalan. | Pakai `cekIzin` dengan aksi baca yang sesuai. |
| Tinggi | `faktur/faktur.module.css:2-13` vs `jurnal/jurnal.module.css:1-12` | Dua shell dalam satu siklus: grup A `max-width` 1440 + header `mb-8` + kartu `p-5`; grup B tanpa max-width + header tanpa margin + kartu `p-6`. | Satukan ke geometri grup A yang sesuai checklist. |
| Menengah | `jurnal/detail-screen.tsx:183,197` | `ID Jurnal` hanya `id.slice(0, 8)` dan tidak bisa diklik, padahal rute `/pendapatan/jurnal/[id]` ada. | Tautkan ID penuh; bila tetap dipotong, sebut "Prefix ID" dan tetap tautkan. |
| Menengah | `jurnal/detail-screen.tsx:134`, `pesanan/components/alokasi-stok-panel.tsx:92` | Teks UI membocorkan `core/ledger (\`postJournal\`)` dan `(PD-003)`. | Tulis ulang sebagai copy produk. |
| Menengah | `jurnal/screen.tsx:96-102`, `retur/list-screen.tsx:80-94`, `laporan/components/laporan-nav.tsx` | Tab aktif hanya dibedakan class; tidak ada `aria-current`/`aria-selected`. | Tambahkan `aria-current="page"` pada item aktif. |
| Menengah | `pelanggan/queries.ts:37-40`, `pelanggan/components/pelanggan-table.tsx:53` | Query membatasi 100 baris, tetapi subtitle memakai `items.length`, bukan `total`. Error query tampil sebagai "Belum ada data". | Pakai `data.total`, tampilkan pagination, bedakan error dari empty. |
| Menengah | `faktur/queries.ts:63,72` | `.limit(100)` diterapkan di SQL, lalu pencarian `cari` dilakukan di JavaScript. Data lama tak pernah ketemu. | Dorong `.ilike()` ke query; sisakan filter klien hanya untuk field turunan. |
| Menengah | `retur/schema.ts:35` | Label mensyaratkan catatan QC bila qty lulus 0/selisih, skema menyatakannya `.optional().nullable()`. | Tambah `superRefine` dan error field. |
| Menengah | `pelanggan/components/pelanggan-table.tsx:127`, `pesanan/ketersediaan-screen.tsx:110` | Tinggi tombol inline 30px/32px, bukan `--control-height` 36px. | Pakai prop size kit atau `var(--control-height)`. |
| Menengah | `pelanggan/components/pelanggan-form.tsx:60-67` | Notifikasi sukses/gagal tanpa `role="status"`/`role="alert"`. | Tambahkan role pada tiga komponen form master. |

## 2. Pengeluaran

| Prioritas | Bukti | Temuan | Tindakan |
|---|---|---|---|
| Tinggi | `laporan/pembelian-screen.tsx:65-82`, `laporan/pembayaran-screen.tsx:57-74` | Satu `<label>Periode</label>` hanya terikat ke input `dari`; input `sampai` tanpa label. | `fieldset`/`legend` atau dua label tersembunyi. |
| Tinggi | `invoice/components/invoice-form.tsx:140-169`, `invoice/components/invoice-actions.tsx:214-224` | Input qty/harga `defaultValue` (uncontrolled) dan baris di luar halaman di-unmount; state hanya di `qty`/`harga`, tidak ada hidden snapshot seperti `po-form.tsx`. Nilai lama tidak ikut terkirim. | Controlled input + hidden input per baris seperti di PO, atau matikan paginasi pada tabel yang bisa diedit. |
| Tinggi | `qc/components/qc-form.tsx:121-129`, `retur-form.tsx:187` | Input tampak memakai `defaultValue`, sehingga setelah pindah halaman tampilan kembali ke nilai awal walaupun state berbeda; retur mengirim `""` untuk baris di luar halaman. | Bind `value={qty[index]}` dan pulihkan dari state ber-kunci. |
| Menengah | `qc/components/qc-form.tsx:77-84` | `fieldErrors` dihitung untuk semua baris, tetapi hanya dirender di baris yang terlihat; submit bisa gagal tanpa pesan. | Ringkasan error di atas tabel atau batasi validasi pada field yang dikirim. |
| Menengah | `pembayaran/screen.tsx:104-111`, `rekonsiliasi/screen.tsx:111-118` | Pesan penolakan akses ditampilkan sebagai `Notice`, lalu diikuti "Tidak ada utang"/"Belum ada mutasi". | Bedakan hasil denial dengan tipe khusus dan render `AksesDitolak`. |
| Menengah | `rekonsiliasi/queries.ts:71` | Gate baca memakai `peran !== "Accounting"`, sementara aksi memakai `cekIzin("rekonsiliasi_bank")`. | Samakan keduanya ke `cekIzin`. |
| Menengah | `rekonsiliasi/queries.ts:65,115` | `jendelaHari` selalu 0 dan ditampilkan ke user sebagai "jendela 0 hari". | Hitung dari konstanta pencocokan atau hapus dari tampilan. |
| Menengah | `laporan/sisa-utang-screen.tsx:175-196` | Tabel rekonsiliasi hanya punya `<tfoot>`, tanpa caption/`<thead>`. | Ganti ke `<dl>` berlabel atau tambahkan caption dan header. |
| Menengah | `ui/kelas.ts:22` | Border error memakai `--status-danger-bg`, warna yang sama dengan latar, jadi tidak terlihat. | Pakai token border status yang benar. |
| Menengah | `permintaan/screen.tsx:67-68`, `pemasok/screen.tsx:52`, `qc/screen.tsx:61,80` | Kartu `p-5` membungkus `TableCard.Root`, menghasilkan dua permukaan dan inset 20px. | Pindahkan `PanelHeader` ke `TableCard.Header`, hapus kartu luar. |
| Menengah | `pemilihan/screen.tsx:64,200`, `perbandingan-table.tsx:95-105` | Tabel perbandingan menerima semua pemasok, termasuk nonaktif, dan menyorot yang termurah; form penetapan hanya menerima yang aktif. | Kirim `pemasokAktif` atau beri badge "nonaktif" dan jangan sorot. |
| Menengah | `pemilihan/perbandingan.ts:124`, `pemilihan/perbandingan.test.ts` | `perluAlasan()` hanya dipakai test; form tidak mewajibkan alasan walau aturan server memerlukannya. | Sambungkan ke `PenetapanForm`. |

## 3. Produksi

| Prioritas | Bukti | Temuan | Tindakan |
|---|---|---|---|
| Tinggi | `laporan/screen.tsx:390,425`, `queries-pembelian-laporan.ts:154`, `laporan/page.tsx:16` | Tab efektif untuk Gudang adalah `persediaan`, tetapi `muatLaporan` dikirimi state mentah `produksi`; server menolak dengan pesan akses. | Kirim `effectiveActiveTab` dan jadikan sumbernya sesi, bukan client context. |
| Tinggi | `bom-produk/page.tsx:8-10`, `perintah-produksi/page.tsx:8-10`, `hasil-produksi/page.tsx:8-10`, `queries.ts:172-231` | Hanya sebagian rute yang punya `cekIzin`; sebagian besar hanya `requireSesi`. Tombol disembunyikan di klien, tetapi data tetap bisa dibaca peran apa pun. | Tambah gate server pada rute/query; jangan percaya `activeRole` klien. |
| Tinggi | `queries.ts:285-306`, `status.ts` (status hasil hanya `DIPROSES`/`REWORK`) | `HASIL_DICATAT`, `QC_PASSED`, `SELESAI` semua diubah jadi `DIPROSES`; baris selesai masih menawarkan "Catat hasil" yang tidak bisa dieksekusi. | Turunkan label dari `statusInti` dan arahkan baris selesai ke Riwayat/HPP. |
| Tinggi | `actions.ts:160-188`, `hasil-produksi/detail-screen.tsx:228-236` | Konfirmasi menolak `qty_sisa > 0`, tetapi aksi `kembalikanBahanKeGudang` tidak punya pemanggil. | Sambungkan alur pengembalian atau izinkan sisa dengan status eksplisit. |
| Tinggi | `hasil-produksi/detail-screen.tsx:204-208` | Input QC mulai dari `""` dan `"0"`; `Number("") === 0`, sehingga tombol bisa mengirim keputusan `REJECTED` tanpa isian. | Validasi lokal jumlah dan field error sebelum submit. |
| Menengah | `laporan/screen.tsx:495-509` | `<select>` periode dengan label tanpa `htmlFor`/id; pemindai tidak menangkap karena pola baris. | Pakai `Select` dalam `FormField` atau pasangkan id/label. |
| Menengah | `bom-produk/versi-baru-screen.tsx:421-424` | `FormField id` dan `<div id>` memakai id yang sama; label menunjuk ke div bukan kontrol. | Jadikan catatan status sebagai `<p aria-live="polite">` tanpa id ganda. |
| Menengah | `kartu-jam-kerja/detail-hpp-screen.tsx:439-467` | Form overhead muncul sebelum `PageHeader`, jadi judul halaman bukan elemen pertama. | Pindahkan `PageHeader` ke atas. |
| Menengah | `kartu-jam-kerja/screen.tsx:307-323` | Validasi modal hanya jam dan tarif; `wo_id`, `karyawan_id`, `tanggal` dikirim kosong dan ditolak server lewat notice umum. | Validasi semua field wajib dan petakan ke `FormField error`. |
| Menengah | `hasil-produksi/screen.tsx:155-166`, `detail-screen.tsx`, `riwayat-screen.tsx` | Cabang loading/error/empty menghilangkan `PageHeader`, sehingga breadcrumb hilang saat gagal. | Naikkan satu `PageHeader` di atas cabang state. |

## 4. Penggajian

| Prioritas | Bukti | Temuan | Tindakan |
|---|---|---|---|
| Tinggi | `lembur/[id]/batal/page.tsx:7-9`, `presensi/lembur-screens.tsx:174-190` | Rute batal lembur hanya membaca param; form tampil untuk lembur orang lain atau yang sudah divalidasi. Server baru menolak saat submit. | Gate rute dan periksa pemohon + status sebelum render. |
| Tinggi | `rekap/riwayat-screen.tsx:19-26` | Semua transisi yang tidak dikenal diberi label "Dibuka ulang", termasuk persetujuan, pembayaran, dan posting. | Tambahkan pemetaan status akhir; ubah fallback ke "Perubahan status". |
| Menengah | `pembayaran/ulang-screen.tsx:38,62` | Notice "transfer gagal" dan form retry tampil untuk baris apa pun dari URL, termasuk yang sudah dibayar. | Syaratkan status `GAGAL_TRANSFER` sebelum render. |
| Menengah | `presensi/presensi-screen.tsx:122,142` | Peringatan periode tutup hanya menyebut presensi, sementara CTA lembur tetap aktif padahal server menolak. | Sebut lembur dan sembunyikan/nonaktifkan CTA. |
| Menengah | `payroll/payroll-screen.tsx:131-140,179` | Tombol hitung tampil saat draft masih bisa dihitung, sementara teks kosong mengatakan baru bisa setelah tervalidasi. | Sembunyikan tombol sampai periode tervalidasi. |
| Menengah | `presensi-screen.tsx:160-164`, `payroll-screen.tsx:164-166`, `pembayaran-screen.tsx:91-93` | `ui.cardHeader` memakai `items-center`, sedangkan `PilihPeriode` ber-label `items-end`; kontrol berlabel dan badge/link jadi tidak sejajar. | Ratakan ke `items-end` atau sediakan spacer label. |
| Menengah | `karyawan/components/karyawan-table.tsx:134,183` | Filter awal `AKTIF`, badge memakai `rows.length` (semua status). | Hitung badge dari hasil filter. |
| Menengah | `presensi/koreksi-screen.tsx:22-24`, `koreksi-actions.ts:44-45` | Opsi otorisasi tidak bergantung pada tanggal, tetapi aksi mensyaratkan otorisasi periode tersebut. | Filter opsi berdasarkan tanggal/periode. |
| Menengah | `presensi/koreksi-screen.tsx:36`, `presensi/queries.ts:97` | Pemilih karyawan hanya memakai karyawan aktif, sehingga koreksi historis untuk mantan karyawan mustahil. | Pakai daftar yang terlihat + rentang tanggal periode. |
| Menengah | `impor/impor-screens.tsx:51-52`, `impor/actions.ts:79` | Dropdown menawari periode tutup yang pasti ditolak server. | Tampilkan hanya periode `TERBUKA`. |
| Menengah | `karyawan/rules.ts:96-101` | Validasi hanya menolak tanggal yang sama persis; tanggal mundur diterima dan membuat gaji pokok tak pernah berlaku. | Tolak tanggal `<=` tanggal berlaku terakhir. |
| Rendah | `rekap/rekap-screen.tsx:100,198` | Kolom aksi tanpa nama dan badge validasi departemen diulang di tiap karyawan. | Beri nama kolom dan pindahkan badge ke header seksi. |
| Rendah | `jurnal/laporan-screen.tsx:65-66,87` | `PilihPeriode` tidak membawa `tab`, sehingga mengganti periode mengembalikan ke tab default. | Simpan `tab` sebagai field tersembunyi. |

## 5. Shell, core, dan route state

| Prioritas | Bukti | Temuan | Tindakan |
|---|---|---|---|
| Tinggi | `layout.tsx:19-32`, `states.tsx:111-113` | Skip link menuju `<main id="konten">` tanpa `tabIndex={-1}`; komponen state `variant="full"` menghasilkan `<main>` kedua di dalam shell. | Tambah `tabIndex=-1`, pakai `focus:` serta `compact`/`inline` di dalam shell. |
| Tinggi | `lib/auth/server.ts:45-52,59-68`, `layout.tsx:15` | `requireSesi()` tidak menolak `profile.peran === null`; shell tetap terbangun dengan sebagian nav tersembunyi. | Blok peran null di layout atau arahkan ke halaman unauthorized. |
| Menengah | `layout.module.css:1-3`, `layout.tsx:41` | `styles.shell` tidak terdefinisi; fallback streaming berupa div kosong tanpa min-width atau status. | Definisikan `.shell` atau render `LoadingState`. |
| Menengah | `shell/nav.ts:43,49,219,225`, `sidebar.tsx:333` | Item nav tanpa `aksi` tampil untuk semua peran walaupun ada aksi baca di matriks; beberapa rute juga tanpa gate. | Tambah `aksi` pada nav dan gate rute dengan kunci yang sama. |
| Menengah | `core/master/queries.ts:46`, `produk/screen.tsx:46-48` | Kegagalan `listSatuan` dilaporkan sebagai "Daftar kategori gagal dimuat". | Pisahkan error per sumber dan tampilkan dekat kontrolnya. |
| Menengah | `app/(app)/error.tsx:1-20`, `app/(app)/loading.tsx` | Route state root memakai gaya inline dan tombol native, sementara boundary lain memakai kit. | Pakai `ErrorState`/`LoadingState` dengan variant dalam shell. |
| Menengah | `with-admin-action.ts:9-12`, `auth/server.ts:128,143`, `core/master/actions.ts:98` | Pesan sesi habis/akses ditolak diulang literal. | Ekspor konstanta dari `lib/auth` dan pakai ulang. |
| Rendah | `core/master/components/riwayat-master.tsx:14,16` | `id="riwayat-master"` statis pada komponen yang bisa dipakai dua kali. | Pakai `useId()`. |
| Rendah | `core/master/components/master-table.tsx:71,133,142` | Tabel diberi `aria-label` dan `<caption>` identik; baris aktif memakai `aria-current="true"`. | Pilih satu mekanisme; gunakan `aria-current="page"`. |

## 6. Laporan, pengaturan, dashboard, notifikasi

| Prioritas | Bukti | Temuan | Tindakan |
|---|---|---|---|
| Tinggi | `core/notifikasi/queries.ts:11,56-67`, `notifikasi/page.tsx:26-27` | Jumlah belum dibaca dihitung dari 50 baris teratas, jadi under-report saat notifikasi lebih banyak. | Query hitungan terpisah. |
| Tinggi | `daftar-notifikasi.tsx:120-126`, `core/notifikasi/queries.ts:6,35-38` | `tautan` dan `nomor_dokumen` dimuat tetapi judul dirender sebagai `<span>`; tidak ada jalan ke dokumen. | Bungkus judul dengan `Link` internal yang divalidasi. |
| Tinggi | `daftar-notifikasi.tsx:131-147` | `sedangProses` dari satu `useTransition` dipakai semua tombol "Tandai dibaca". | Lacak id yang diproses. |
| Menengah | `antrean-table.tsx:146-163` | `TablePagination` berada di luar `TableCard.Root`, tidak seperti tabel lain. | Pindahkan ke dalam kartu. |
| Menengah | `page.tsx:29-32,45-51` | Dashboard menyatakan Pendapatan dan Produksi "Belum dibangun" padahal rutenya ada. | Turunkan status dari registry nav/rute. |
| Menengah | `core/dashboard/antrean.ts:116-125` | `tautan` selalu null, sehingga nomor dokumen di antrean tidak bisa diklik. | Isi tautan per jenis dokumen. |
| Menengah | `laporan/screens/arus-kas.tsx:38,59,63` vs `daftar-laporan.ts:34` | Deskripsi menjanjikan kas dan bank, implementasi mengambil satu akun `kas_bank` dengan `find`. | Agregasi semua akun atau tambah filter akun. |
| Menengah | `laporan/screens/laba-rugi.tsx:76-101`, `neraca.tsx:99-118` | Seksi/notice bersebelahan tanpa jarak vertikal. | Bungkus isi laporan dalam `flex flex-col gap-6`. |
| Menengah | `laporan/periode/page.tsx:94-116` | Banner sukses hanya dari `?berhasil=` URL, tanpa memeriksa status periode sebenarnya. | Verifikasi dari data atau pakai flash server one-shot. |
| Menengah | `pengaturan/page.tsx:76-77` | "Status akun" selalu `Aktif`, padahal `Profile.aktif` tersedia. | Render dari `profile.aktif`. |
| Menengah | `laporan/periode/[periode]/tutup/page.tsx:72-86` | Instruksi "muat ulang halaman" tanpa kontrol refresh; tombol tetap disabled tanpa alasan terhubung. | Tambah `RefreshButton` dan `aria-describedby`. |
| Menengah | `laporan/periode/page.tsx:55-66` | Gagal memuat daftar periode hanya notice tanpa retry. | Tambahkan `RefreshButton`. |
| Rendah | `pengaturan/mata-uang/loading.tsx:6` vs `gudang/loading.tsx:6` | Copy loading tidak seragam di empat rute master. | Satukan pola "Memuat master …". |

## Catatan metode

- Temuan di atas adalah hasil baca manual, bukan output `audit-ui-consistency.mjs`; sebagian memang sengaja tidak tertangkap pemindai (label tanpa `htmlFor`, uncontrolled input, state branch, gate peran, copy).
- Sebuah temuan kandidat dari irisan Penggajian dibuang karena sudah ditangani kode; tidak dimasukkan ke daftar.
- Ini bukan perubahan kode. Perbaikan tetap mengikuti satu item/branch/cycle dan batas `FND-007` untuk primitive.
