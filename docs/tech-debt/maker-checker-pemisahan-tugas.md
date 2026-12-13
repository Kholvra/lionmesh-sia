# Maker-checker: daftar aturan “pembuat tidak boleh memeriksa sendiri”

## Konteks dan alasan

Aturan pemisahan tugas di Lionmesh SIA berasal dari `D-42` dan `D-48`
(`docs/product/decisions.md:70`, `:76`). Prinsipnya satu: orang yang membuat
atau mencatat dokumen tidak boleh menjadi orang yang memeriksa, menyetujui,
memverifikasi, atau menentukan hasil atas dokumen yang sama. Tujuannya bukan
sekadar kepatuhan prosedur; tanpa pemisahan ini satu operator dapat membuat
dokumen, menyetujuinya, lalu memposting jurnalnya tanpa ada orang kedua yang
melihat.

Titik gesek paling sering muncul saat eksplorasi lokal memakai seed
`pnpm db:seed:local`. Seed itu sengaja hanya membuat **satu akun per peran**
(`supabase/seeds/0009_fnd_003_akun_uji.sql:9-21`). Akibatnya:

- untuk kasus yang pembuat dan pemeriksanya **sama-sama satu peran** (misalnya
  invoice pemasok: Accounting mencatat dan Accounting mengesahkan), satu akun
  seed tidak bisa menyelesaikan alur;
- untuk kasus yang perannya berbeda, satu akun seed tetap bisa menyelesaikan
  alur, tetapi penguji harus berpindah akun pada langkah berikutnya;
- untuk kasus yang membutuhkan **dua orang dalam peran yang sama** (misalnya
  Supervisor Lapangan kedua pada validasi rekap presensi), seed tidak
  menyediakan akun kedua.

Dokumen ini mencatat semua aturan maker-checker yang benar-benar ada di kode
basis revisi `75b8ed8` (`main`), lengkap dengan pesan penolakan dan lokasi
`file:line`. Dokumen ini hanya dokumentasi; tidak ada kode, migrasi, seed, atau
database yang diubah.

## Aturan umum mesin approval generik (`0007`)

`dokumen.pembuat_id` diisi saat dokumen dibuat
(`supabase/migrations/0007_dokumen_nomor_status_approval.sql:621`). Tiga RPC
approval generik membandingkan kolom itu dengan aktor **sebelum** transisi
status:

| Fungsi | Perilaku | Bukti |
|---|---|---|
| `periksa_dokumen()` | Menolak pembuat dokumen; lalu meneruskan ke status menunggu approval atau `DISETUJUI` | `0007_dokumen_nomor_status_approval.sql:773-847`, cek `:801-802` |
| `setujui_dokumen()` | Menolak pembuat dokumen; lalu memeriksa peran per level dan menyetujui jenjang berikutnya | `0007_dokumen_nomor_status_approval.sql:849-936`, cek `:879-880` |
| `tolak_dokumen()` | Menolak pembuat dokumen; lalu menolak dokumen pada status menunggu approval | `0007_dokumen_nomor_status_approval.sql:972-1034`, cek `:1000-1001` |

Pesan ketiganya sama persis:

```text
Anda tidak bisa menyetujui dokumen yang Anda ajukan sendiri.
```

Selain larangan pembuat, `setujui_dokumen()` juga melarang orang yang sama
menyetujui dua jenjang berurutan:

```text
Jenjang berikutnya harus disetujui orang yang berbeda.
```

Bukti: `0007_dokumen_nomor_status_approval.sql:921-927`.

Pemeriksaan `pembuat_id` ada di dalam fungsi generik, jadi semua tipe dokumen
yang memanggil fungsi ini mewarisinya. Namun `setujui_dokumen()` dan
`tolak_dokumen()` baru melakukan transisi bila
`jenis_dokumen.perlu_approval` bernilai `true`. Pada revisi ini tipe yang
didaftarkan `true` hanya:

- `PERMINTAAN_PEMBELIAN` (PR) dan `PERIODE_GAJI` — didaftarkan oleh seed
  `supabase/seeds/0010_fnd_004_aturan_approval.sql:3-37`;
- tipe modul lain (`PURCHASE_ORDER`, `RETUR_PEMASOK`, `INVOICE_PEMASOK`,
  `WO`, `PEMBAYARAN_PEMASOK`, `SO`, `SJ`, `FP`, `BKM`, `RJ`) semuanya
  `perlu_approval=false`, sehingga guard maker-checker-nya berada di
  fungsi/aksi masing-masing, bukan di mesin generik.

Pemanggil mesin generik yang relevan:

- PR: `periksa_pr_dengan_nilai()` memanggil `periksa_dokumen()`
  (`supabase/migrations/0023_pg003_estimasi_nilai.sql:4-52`); persetujuan PR
  memanggil `setujui_dokumen()` lewat
  `src/modules/pengeluaran/permintaan/actions.ts:253` dan penolakan lewat
  `:296`.
- Payroll: `periksa_payroll()` memanggil `periksa_dokumen()`
  (`supabase/migrations/0020_gj005_periksa_setujui_payroll.sql:48-62`);
  `setujui_payroll()` memanggil `setujui_dokumen()` (`:68-82`).

## Tabel utama kasus maker-checker

| Dokumen/Aksi | Yang membuat (tidak boleh) | Yang seharusnya melakukan | Pesan penolakan persis seperti di kode | Bukti file:line |
|---|---|---|---|---|
| Periksa dokumen (generik `0007`) | Pembuat dokumen (`dokumen.pembuat_id`); pada PR berarti pemohon PR | Pemeriksa lain; peran dijaga pemanggil (PR: Purchasing, payroll: Accounting) | `Anda tidak bisa menyetujui dokumen yang Anda ajukan sendiri.` | `supabase/migrations/0007_dokumen_nomor_status_approval.sql:801-802`; pemanggil `0023_pg003_estimasi_nilai.sql:4-52`, `0020_gj005_periksa_setujui_payroll.sql:48-62` |
| Setujui dokumen (generik `0007`) | Pembuat dokumen (`dokumen.pembuat_id`) | Penyetuju level berikutnya dengan peran dari `approval_snapshot` (PR: Manajemen, payroll: Direksi) | `Anda tidak bisa menyetujui dokumen yang Anda ajukan sendiri.` | `supabase/migrations/0007_dokumen_nomor_status_approval.sql:879-880`; pemanggil `0020_gj005_periksa_setujui_payroll.sql:68-82`, `src/modules/pengeluaran/permintaan/actions.ts:253` |
| Tolak dokumen (generik `0007`) | Pembuat dokumen (`dokumen.pembuat_id`) | Penolak level berikutnya dengan peran yang sesuai | `Anda tidak bisa menyetujui dokumen yang Anda ajukan sendiri.` | `supabase/migrations/0007_dokumen_nomor_status_approval.sql:1000-1001`; pemanggil `src/modules/pengeluaran/permintaan/actions.ts:296` |
| Setujui jenjang berikutnya (generik `0007`) | Penyetuju jenjang sebelumnya pada siklus approval yang sama | Penyetuju jenjang berikutnya, orang berbeda | `Jenjang berikutnya harus disetujui orang yang berbeda.` | `supabase/migrations/0007_dokumen_nomor_status_approval.sql:921-927` |
| Invoice pemasok — sahkan | Pencatat invoice (Accounting) | Accounting lain; peran sama, orang berbeda | `Pencatat invoice tidak bisa mengesahkan invoice yang sama.` | `supabase/migrations/0028_pg008_invoice_pemasok.sql:544-576`, versi berlaku `0047_pg008_selisih_pembulatan.sql:6-38`; aksi `src/modules/pengeluaran/invoice/actions.ts:98-126` |
| Pembayaran utang — catat pembayaran | Pemohon PR asal invoice yang dialokasikan (bukan pencatat pembayaran) | Finance yang bukan pemohon PR tersebut | `Pemohon permintaan pembelian tidak boleh membayar invoice dari permintaannya sendiri` | `supabase/migrations/0034_pg009_pembayaran_utang.sql:285-292` (fungsi `catat_pembayaran_pemasok` di `:199`) |
| Pembayaran utang — verifikasi pembayaran | Pencatat pembayaran (Finance) | Accounting yang bukan pencatat | `Pencatat pembayaran tidak bisa memverifikasi pembayarannya sendiri.` | `supabase/migrations/0034_pg009_pembayaran_utang.sql:337-338` (fungsi `verifikasi_pembayaran_pemasok` di `:313`) |
| Retur pemasok — putuskan | Pengaju retur (Purchasing) | Accounting yang bukan pengaju | `Pengaju retur tidak bisa memutuskan retur sendiri.` | `supabase/migrations/0027_pg007_qc_retur_pemasok.sql:278-279` (fungsi `putuskan_retur_pemasok` di `:254`) |
| Payroll — periksa/setujui draft | Penghitung draft payroll (HR), yaitu `draft_payroll.created_by` | Accounting (periksa) atau Direksi (setujui), bukan penghitung | `Pemohon tidak boleh memeriksa atau menyetujui draft yang dihitungnya sendiri.` | `supabase/migrations/0020_gj005_periksa_setujui_payroll.sql:32-33` (guard `gj005_siapkan` di `:11`, dipakai `:48` dan `:68`); guard generik tambahan di `0007:801-802` (periksa) dan `0007:879-880` (setujui) |
| Pembayaran gaji — kirim batch | Penghitung draft payroll (HR) | Finance yang bukan penghitung draft | `Ditolak karena pemisahan tugas: penghitung draft tidak boleh mencatat pembayarannya.` | `supabase/migrations/0021_gj006_pembayaran_slip.sql:136-137` (fungsi `gj006_siapkan_bayar` di `:113`, dipanggil `kirim_batch_gaji` di `:221`) |
| Rekap presensi — validasi periode | Pencatat baris presensi/lembur di periode itu (`created_by`; di UI saat ini HR atau karyawan yang mengisi sendiri) | Supervisor Lapangan yang tidak tercatat sebagai pencatat satu baris pun di periode tersebut | `Validasi ditolak: pencatat presensi tidak boleh memvalidasi presensi yang dicatatnya sendiri.` | `supabase/migrations/0060_gj003_validasi_per_periode.sql:51-57` (fungsi `validasi_periode` di `:27`); versi lama `0018_gj003_rekap_validasi.sql:283-289`; cek layar `src/modules/penggajian/rekap/rules.ts:26-37` dan `rekap/actions.ts:48` |
| Hasil produksi — keputusan QC | Pencatat hasil produksi (`hasil_produksi.created_by`, peran Produksi) | QC yang bukan pencatat hasil | DB: `Pencatat hasil tidak boleh menjadi pemeriksa QC untuk hasil yang sama.` Layar/aksi: `Pencatat hasil tidak boleh menentukan QC atas hasilnya sendiri.` | `supabase/migrations/0057_pr008_toleransi_reject_per_wo.sql:60-61` (versi berlaku; asal `0032_k10_produksi_schema.sql:1552`, `0048_pr_evidence_gaps.sql:162`); validasi `src/modules/produksi/validation/hasil-qc.ts:17-18`, cek `:124-128`; aksi `src/modules/produksi/actions.ts:237-262` |
| Pengiriman penjualan — kirim | Pembuat pesanan (Penjualan) | Gudang/Pengiriman, bukan pembuat pesanan | `Pembuat pesanan tidak dapat mengirim barang untuk pesanannya sendiri.` | `src/modules/pendapatan/pengiriman/actions.ts:195-199` (aksi `kirimPengirimanAction` di `:159`, memanggil RPC di `:229`); RPC `kirim_pengiriman` di `supabase/migrations/0052_pendapatan_atomik.sql:89` tidak membandingkan pembuat pesanan |
| Retur penjualan — setujui | Pemohon retur (Penjualan atau Gudang) | Accounting yang bukan pemohon | `Pemohon retur tidak dapat menyetujui returnya sendiri.` | `src/modules/pendapatan/retur/actions.ts:269-271` (aksi `setujuiReturAction` di `:242`); tipe `RJ` `perlu_approval=false` di `0041_retur_penjualan.sql:4-6`, jadi tidak ada guard generik `0007` |
| Penerimaan pembayaran pelanggan — verifikasi | Pencatat penerimaan (Finance) | Accounting yang bukan pencatat | `Pencatat penerimaan tidak dapat memverifikasi penerimaannya sendiri.` | `supabase/migrations/0052_pendapatan_atomik.sql:461-463` (fungsi `verifikasi_pembayaran` di `:423`); cek aksi yang sama di `src/modules/pendapatan/pembayaran/actions.ts:173-176`; peran di `src/lib/auth/permissions.ts:22-23` |
| Pesanan penjualan — kembalikan untuk revisi | Pembuat pesanan (Penjualan) | Verifikator lain (Penjualan lain) | `Pembuat pesanan tidak dapat mengembalikan pesanannya sendiri.` | `src/modules/pendapatan/pesanan/actions.ts:440-441` (aksi `revisiPesananAction` di `:410`) |

Catatan untuk baris invoice pemasok: guard ada di RPC `sahkan_invoice_pemasok`,
bukan di server action. Karena itu pesan DB yang muncul apa adanya. Peran
pencatat dan pengesah sama-sama Accounting
(`src/lib/auth/permissions.ts:40-41`), sehingga secara praktik dibutuhkan dua
akun Accounting yang berbeda.

Catatan untuk baris pembayaran utang: pemeriksaan “pemohon PR” dilakukan per
invoice yang dialokasikan, dengan rantai
`invoice_pemasok → penerimaan → po → dokumen PR`
(`supabase/migrations/0034_pg009_pembayaran_utang.sql:285-292`). Pemeriksa
verifikasi pembayaran adalah Accounting, sedangkan pencatatnya Finance. Jika
satu akun memegang dua peran, guard ini tetap menolak orang yang sama.

## Dampak untuk pengujian manual

Seed lokal hanya punya satu akun per peran. Karena itu, sebelum menguji alur
maker-checker, tentukan dulu apakah kasusnya membutuhkan **orang kedua dengan
peran yang sama** atau cukup **peran lain**:

| Kasus | Akun kedua yang dibutuhkan | Alasan |
|---|---|---|
| Invoice pemasok | Accounting kedua (peran sama) | Pencatat dan pengesah sama-sama Accounting |
| Presensi/rekap | Supervisor Lapangan kedua (peran sama) bila akun Supervisor yang akan memvalidasi juga tercatat sebagai pencatat baris di periode itu | Guard membandingkan `created_by` baris presensi/lembur dengan aktor validasi; dengan seed satu peran, pencatat biasanya HR sehingga validasi Supervisor normal lolos |
| Pesanan penjualan — kembalikan untuk revisi | Penjualan kedua (peran sama) | Pembuat pesanan tidak boleh mengembalikan pesanannya sendiri |
| Periksa/setujui PR | Manajemen (peran berbeda) untuk menyetujui, Purchasing untuk memeriksa | Pemohon PR adalah Gudang/Produksi; peran pemeriksa sudah berbeda |
| Payroll — periksa/setujui | Accounting (periksa) atau Direksi (setujui), peran berbeda | Penghitung draft adalah HR |
| Pembayaran gaji | Finance, peran berbeda | Penghitung draft adalah HR |
| Retur pemasok | Accounting, peran berbeda | Pengaju retur adalah Purchasing |
| QC hasil produksi | QC, peran berbeda | Pencatat hasil adalah Produksi |
| Pengiriman penjualan | Gudang/Pengiriman, peran berbeda | Pembuat pesanan adalah Penjualan |
| Retur penjualan | Accounting, peran berbeda | Pemohon retur adalah Penjualan atau Gudang |
| Penerimaan pembayaran pelanggan | Accounting, peran berbeda | Pencatat penerimaan adalah Finance |
| Pembayaran utang — verifikasi | Accounting, peran berbeda | Pencatat pembayaran adalah Finance |
| Pembayaran utang — pemohon PR | Perlu pengujian RPC dengan perubahan peran dalam savepoint, bukan akun seed | Pemohon PR (Gudang/Produksi) dan pembayar (Finance) tidak bisa dirangkap satu akun seed; pola ini dipakai `docs/tech-debt/pg-009-bukti-db.md:56-57` |
| Verifikasi pesanan penjualan | Tidak perlu akun kedua; pembuat boleh memverifikasi sendiri | Pengecualian sadar `D-78` (`docs/product/decisions.md:107`) |

### Catatan lokal 2026-12-13

Pada 2026-12-13, invoice pemasok yang dibuat oleh `accounting@lionmesh.test`
tidak bisa disahkan oleh akun yang sama karena guard
`sahkan_invoice_pemasok` menolak `pembuat_id = aktor`. Untuk eksplorasi lokal,
sudah dibuatkan akun `accounting2@lionmesh.test` **di database lokal saja**,
bukan bagian dari `supabase/seeds/0009_fnd_003_akun_uji.sql`. Ini dicatat
sebagai catatan lokal, bukan rekomendasi menambahkan akun kedua ke seed
permanen; keputusan seed tetap milik tech lead. Pola yang sama sudah dipakai
skrip bukti PG-008, yang membuat akun Accounting uji sendiri untuk menguji
pemisahan tugas tanpa mengubah seed (`docs/tech-debt/pg-008-bukti-db.md:12`).

Untuk kasus yang hanya berbeda peran (misalnya Finance mencatat lalu Accounting
memverifikasi), seed sudah cukup: masuk sebagai `finance@lionmesh.test` untuk
mencatat, lalu masuk sebagai `accounting@lionmesh.test` untuk memverifikasi.
Untuk kasus yang membutuhkan dua orang dalam peran yang sama, gunakan akun
kedua yang dibuat manual di DB lokal atau uji langsung ke RPC dengan aktor
berbeda; jangan mengubah seed.

## Bukan maker-checker

Bagian ini sengaja dipisahkan supaya aturan “pembuat justru harus bertindak”
tidak tercampur dengan larangan maker-checker:

| Aturan | Siapa yang boleh | Bukti |
|---|---|---|
| Batalkan permintaan pembelian (PR) | Hanya pemohon PR itu | `supabase/migrations/0014_c013_domain_pengadaan.sql:504-525`; pesan `Hanya pemohon yang dapat membatalkan permintaan ini.` |
| Batalkan purchase order (PO) | Hanya Purchasing yang membuat PO itu | `supabase/migrations/0014_c013_domain_pengadaan.sql:680-710`; pesan `Hanya Purchasing pembuat PO yang dapat membatalkan PO ini.` |
| Batalkan retur pemasok | Hanya pengaju retur itu | `supabase/migrations/0027_pg007_qc_retur_pemasok.sql:301-328`; pesan `Hanya pengaju retur yang bisa membatalkan retur ini.` |
| Batalkan pengajuan lembur | Hanya pemohon lembur itu | `supabase/migrations/0017_gj002_presensi_lembur.sql:489-507`; pesan `Hanya pemohon yang bisa membatalkan pengajuan ini.` |
| Batalkan SPK | Hanya pemohon SPK itu | `supabase/migrations/0032_k10_produksi_schema.sql:1074-1107`; pesan `Hanya pemohon yang dapat membatalkan SPK.`; lapisan layanan juga memeriksa `src/core/produksi/service.ts:101-102` |
| Ubah draf pesanan penjualan | Hanya pembuat pesanan itu | `src/modules/pendapatan/pesanan/actions.ts:184-185`; pesan `Hanya pembuat pesanan yang dapat mengubah draf ini.` |
| Batalkan retur penjualan | Hanya pengaju retur itu | `src/modules/pendapatan/retur/actions.ts:405-406`; pesan `Hanya pengaju retur yang dapat membatalkan pengajuan ini.` |
| Catat presensi mandiri | Karyawan hanya boleh mencatat untuk dirinya sendiri | `supabase/migrations/0017_gj002_presensi_lembur.sql:257`; pesan `Karyawan hanya boleh mencatat untuk dirinya sendiri.` Ini aturan kepemilikan data, bukan approval. |

Pengecualian sadar yang perlu dicatat: `verifikasiPesananAction` **tidak**
menolak pembuat pesanan. `D-78` mencabut pemisahan tugas untuk verifikasi
pesanan karena seed lokal hanya punya satu akun Penjualan; verifikasi retur dan
penerimaan pembayaran tetap menolak pembuatnya sendiri
(`docs/product/decisions.md:107`). Bukti perilaku: guard `created_by === profile.id`
tidak ada di `src/modules/pendapatan/pesanan/actions.ts:254-408`, dan AC-10
PD-002 mencatat bahwa pembuat boleh memverifikasi
(`docs/product/items/PD-002-pesanan-penjualan-cek-kredit/05-evidence.md:21`).

## Hanya aturan peran berbeda (bukan larangan orang yang sama)

Beberapa pemisahan hanya dijaga oleh matriks peran, bukan oleh perbandingan
`actor_id` di kode. Artinya, selama `D-48` “satu akun satu peran” berlaku,
orang yang sama tidak bisa berada di dua sisi. Tetapi kode tidak akan menolak
jika suatu saat satu akun memegang dua peran:

| Aturan | Siapa di dua sisi | Bukti | Catatan |
|---|---|---|---|
| Penerimaan barang vs QC penerimaan | Gudang mencatat penerimaan; QC mencatat hasil QC | `supabase/migrations/0014_c013_domain_pengadaan.sql:725-740` (Gudang) dan `:923-936` (QC); peran di `src/lib/auth/permissions.ts:37-38` | Tidak ada perbandingan id pencatat penerimaan dengan aktor QC |
| Penerbitan faktur penjualan vs pengiriman | Accounting menerbitkan faktur; Gudang/Pengiriman mengirim barang | `src/modules/pendapatan/faktur/actions.ts:201-215` (`terbitkan_faktur`), `src/modules/pendapatan/pengiriman/actions.ts:159-172` (`buat_pengiriman`), peran di `src/lib/auth/permissions.ts:19-20`; RPC `0052_pendapatan_atomik.sql:89` dan `:269` tidak membandingkan id | Tidak ada pemeriksaan bahwa penerbit faktur bukan pengirim barang |
| QC barang retur penjualan vs pembuatan retur | Pembuat retur (Penjualan atau Gudang) vs QC pemisah barang retur | `src/modules/pendapatan/retur/actions.ts:441-446` (QC, izin `periksa_qc_barang_retur`) dan `:71-84` (pembuatan retur, izin `buat_pesanan`/`buat_pengiriman`) | Tidak ada perbandingan `created_by` dengan aktor QC; berbeda dengan `setujuiReturAction` yang memilikinya |
| Override batas kredit pesanan | Manajemen menyetujui; Penjualan membuat pesanan | `src/modules/pendapatan/pesanan/actions.ts:471-500`; peran di `src/lib/auth/permissions.ts:13` | Tidak ada perbandingan `created_by`; pemisahan hanya lewat peran Manajemen |
| Pencatatan hasil transfer pemasok | Finance mencatat hasil transfer; Accounting memverifikasi | `supabase/migrations/0034_pg009_pembayaran_utang.sql:352-388` (peran Finance di `:366`; yang diperiksa hanya `diverifikasi_oleh is not null` di `:386-388`, bukan perbandingan dengan aktor) | Guard yang menolak orang yang sama ada di `verifikasi_pembayaran_pemasok` (`:337-338`), bukan di pencatatan hasil transfer |

## Sisa pertanyaan terbuka

- **Tipe dokumen apa saja yang seharusnya memakai mesin `0007`?** Pada revisi
  ini hanya `PERMINTAAN_PEMBELIAN` dan `PERIODE_GAJI` yang
  `perlu_approval=true` (seed `0010`). Tipe modul lain memilih
  `perlu_approval=false` dan menulis guard sendiri. Belum ada keputusan apakah
  invoice, retur, pembayaran, atau pengiriman harus dipindahkan ke mesin
  generik atau tetap memakai guard lokal.
- **`tolakReturAction` tidak memeriksa `created_by`, sedangkan
  `setujuiReturAction` memeriksa.** Saat ini peran pemohon (Penjualan) dan
  penolak (Accounting) berbeda, sehingga tidak bisa terjadi dengan aturan
  `D-48`; tetapi bila suatu saat satu akun memegang dua peran, penolakan bisa
  dilakukan oleh pemohonnya sendiri. Belum ada keputusan apakah guard ini perlu
  disamakan.
- **`D-78` vs antrean dashboard.** `verifikasiPesananAction` mengizinkan
  pembuat memverifikasi pesanannya sendiri, tetapi antrean tindakan masih
  menyaring `dokumen.pembuatId !== aktor.id` untuk SO
  (`src/core/dashboard/antrean.ts:49`). Dengan satu akun Penjualan, pesanan
  sendiri tidak muncul di antrean meskipun aksinya diizinkan. Belum ada
  keputusan apakah filter antrean harus mengikuti `D-78`.
- **Pesan `periksa_dokumen` memakai kata “menyetujui”** meskipun aksinya
  “memeriksa”. Pesannya identik dengan `setujui_dokumen` dan
  `tolak_dokumen`; belum ada keputusan apakah perlu pesan khusus untuk tahap
  pemeriksaan.
- **Akun kedua untuk seed.** `accounting2@lionmesh.test` hanya ada di DB lokal
  (catatan 2026-12-13 di atas), bukan di seed. Menambah akun kedua per peran
  akan memudahkan eksplorasi tetapi menambah permukaan data uji; keputusan
  tetap di tech lead. Sampai ada keputusan, jangan mengubah seed.

## Batas dan cara verifikasi

- Semua `file:line` di atas diperiksa langsung pada revisi `75b8ed8` (`main`)
  di worktree ini; nomor baris dapat bergeser setelah perubahan berikutnya.
- Isi dokumen ini hanya berasal dari kode dan dokumen yang ada di repo.
  Catatan `accounting2@lionmesh.test` dan insiden 2026-12-13 adalah catatan
  eksplorasi lokal yang diberikan untuk dokumentasi ini, bukan baris di seed
  atau migrasi.
