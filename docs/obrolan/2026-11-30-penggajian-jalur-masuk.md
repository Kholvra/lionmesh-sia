# 2026-11-30 — Audit jalur masuk siklus penggajian

Metode: seluruh `page.tsx` penggajian didaftar, lalu dicari semua `href`, `redirect()`, `router.push()`, `action`, `back`, dan item `nav.ts` yang menuju `/penggajian/**`. Kondisi tombol dicocokkan dengan izin dan status dokumen di DB lokal.

## Status perbaikan (2026-11-30)

- Sidebar penggajian sekarang memuat **Presensi, Lembur, Rekap presensi, Periode gaji, Hitung gaji, Pembayaran gaji, Slip gaji, Impor presensi, Jurnal payroll, Laporan penggajian**.
- Item mati **Daftar gaji** dihapus dari `nav.ts`; sitemap `INFORMATION_ARCHITECTURE.md` diselaraskan ke route nyata.
- Halaman periode sekarang punya tombol **Lihat rekap** untuk setiap periode dan **Buka ulang periode** bila status `TERVALIDASI`.
- `GJ-007` ditandai `done` di backlog sesuai commit close-out `d45ad10` (PR #67).

## Ringkasan temuan

| # | Temuan | Bukti | Dampak |
|---|---|---|---|
| 1 | **`/penggajian/slip` tidak punya pintu masuk sama sekali** | Tidak ada `href`/redirect dari luar folder slip; `nav.ts` tidak punya item slip | Daftar slip, detail slip, dan slip pengganti hanya bisa dibuka dengan mengetik URL |
| 2 | **`/penggajian/impor` tidak punya pintu masuk sama sekali** | Tidak ada `href`/redirect dari luar folder impor; `nav.ts` tidak punya item impor | HR tidak bisa menemukan impor presensi dari UI |
| 3 | **`/penggajian/rekap` tidak ada di sidebar** | `nav.ts:249-306` hanya berisi Karyawan, Presensi, Periode, Hitung gaji, Pembayaran, Jurnal, Laporan | Supervisor Lapangan tidak punya jalan ke layar validasi rekap; hanya bisa lewat URL |
| 4 | **`/penggajian/lembur` tidak ada di sidebar** | `nav.ts` tidak punya item lembur; link hanya dari presensi mandiri (`presensi-screen.tsx:142-143`) | HR tidak punya tombol ke daftar lembur; hanya Karyawan yang bisa dari presensi |
| 5 | **`/penggajian/periode/buka-ulang` hanya muncul jika periode `TERVALIDASI`** | `rekap-screen.tsx:158` | DB sekarang tidak punya periode `TERVALIDASI`, jadi tombolnya tidak pernah tampil |
| 6 | **`/penggajian/pembayaran/.../ulang` hanya muncul untuk status `GAGAL_TRANSFER`** | `pembayaran-screen.tsx:53` | DB sekarang belum ada transfer gagal, jadi tombol tidak tampil |
| 7 | **`/penggajian/slip/...` hanya muncul setelah `DIBAYAR`** | `slip-screens.tsx:47` | DB sekarang belum ada payroll dibayar/slip, jadi tidak ada baris yang bisa diklik |
| 8 | **`/penggajian/impor/[id]` hanya dari daftar impor** | `impor-screens.tsx:56` | Karena daftar impor tidak punya pintu masuk dan DB 0 impor, halaman ini tidak terjangkau |
| 9 | **Nav punya item mati `/penggajian/daftar-gaji`** | `nav.ts` item `tersedia: false`, tidak ada `page.tsx` | Tidak merusak, tetapi membingungkan saat audit nav |

## Tabel lengkap per rute

Keterangan: **✅** ada tombol/link normal; **⚠️** hanya muncul pada kondisi tertentu; **❌** tidak ada pintu masuk selain URL.

| Rute | Pintu masuk | Kondisi | Status |
|---|---|---|---|
| `/penggajian/karyawan` | Sidebar "Karyawan"; kartu Penggajian di dashboard | peran `baca_data_karyawan` | ✅ |
| `/penggajian/karyawan/tambah` | Tombol "Tambah karyawan" di header daftar | HR dan `akses.bolehMengubah` | ✅ |
| `/penggajian/karyawan/[id]` | Link "Lihat" di tabel karyawan | baris ada | ✅ |
| `/penggajian/karyawan/[id]/ubah` | "Edit data" di detail; "Perbaiki di data karyawan" di pembayaran | karyawan aktif + boleh ubah | ✅ |
| `/penggajian/karyawan/[id]/status` | "Ubah status" di detail | karyawan aktif + boleh ubah | ✅ |
| `/penggajian/presensi` | Sidebar "Presensi & lembur"; link dari rekap/impor | HR atau Karyawan terhubung | ✅ |
| `/penggajian/presensi/catat` | Tombol di header presensi; empty state; link dari rekap | HR (`bolehCatatAtasNama`) | ✅ |
| `/penggajian/presensi/koreksi` | Link "Koreksi presensi periode tertutup" di halaman periode | HR, bukan Manajemen | ✅ |
| `/penggajian/lembur` | Link "Lihat pengajuan saya" di presensi mandiri; "Perbaiki data" di rekap | Karyawan; atau rekap dikembalikan | ⚠️ tidak ada di sidebar |
| `/penggajian/lembur/ajukan` | Tombol di presensi mandiri dan daftar lembur | `bolehAjukanLembur` | ✅ |
| `/penggajian/lembur/[id]` | "Lihat detail" di daftar lembur; redirect setelah ajukan/batal | baris lembur ada | ✅ |
| `/penggajian/lembur/[id]/ubah` | "Perbaiki lembur" di detail | status menunggu + periode terbuka | ⚠️ kondisional |
| `/penggajian/lembur/[id]/batal` | "Batalkan pengajuan" di detail | status menunggu + pemilik | ⚠️ kondisional |
| `/penggajian/rekap` | Empty state payroll; empty state periode; redirect buka ulang | tidak ada draft / tidak ada periode | ⚠️ tidak ada di sidebar |
| `/penggajian/rekap/[karyawanId]` | Nama karyawan / "Lihat detail" di rekap | rekap bisa dibuka | ✅ |
| `/penggajian/rekap/kembalikan` | "Kembalikan ke HR" di rekap | Supervisor dengan departemen | ⚠️ kondisional |
| `/penggajian/rekap/riwayat` | "Lihat riwayat rekap"/"Lihat riwayat" | rekap bisa dibuka | ✅ |
| `/penggajian/periode` | Sidebar "Periode gaji" | HR/Manajemen | ✅ |
| `/penggajian/periode/buka-ulang` | Link di rekap | periode `TERVALIDASI` | ⚠️ saat ini tidak ada |
| `/penggajian/payroll` | Sidebar "Hitung gaji" | HR/Accounting/Finance/Direksi | ✅ |
| `/penggajian/payroll/[periodeId]/[karyawanId]` | Nama karyawan di tabel draft | baris draft ada | ✅ |
| `/penggajian/payroll/[periodeId]/kembalikan` | "Kembalikan ke HR" di panel persetujuan | Accounting, status `DIPERIKSA` | ⚠️ kondisional |
| `/penggajian/payroll/tarif` | "Tabel tarif"/"Lihat tabel tarif" di payroll | `akses.rincian` | ⚠️ kondisional role |
| `/penggajian/pembayaran` | Sidebar "Pembayaran gaji" | HR/Accounting/Finance/Direksi | ✅ |
| `/penggajian/pembayaran/[periodeId]/[karyawanId]/ulang` | "Coba ulang" di tabel transfer | status `GAGAL_TRANSFER` | ⚠️ saat ini tidak ada |
| `/penggajian/slip` | Tidak ada | — | ❌ orphan |
| `/penggajian/slip/[periodeId]/[karyawanId]` | "Lihat slip" di daftar slip | status `DIBAYAR` + daftar slip terbuka | ⚠️ daftar slip orphan |
| `/penggajian/slip/[periodeId]/[karyawanId]/pengganti` | "Cetak slip pengganti" di detail slip | slip sudah ada | ⚠️ butuh slip dulu |
| `/penggajian/impor` | Tidak ada | — | ❌ orphan |
| `/penggajian/impor/[id]` | Nama berkas di riwayat impor | ada hasil impor | ⚠️ daftar impor orphan |
| `/penggajian/impor/pengaturan` | "Kelola profil dan pemetaan" di impor | daftar impor terbuka | ⚠️ daftar impor orphan |
| `/penggajian/jurnal` | Sidebar "Jurnal payroll" | Accounting | ✅ |
| `/penggajian/laporan` | Sidebar "Laporan penggajian" | HR/Accounting/Direksi | ✅ |

## Kondisi DB sekarang

- `/penggajian/periode/buka-ulang` tidak punya tombol karena tidak ada periode `TERVALIDASI`.
- `/penggajian/pembayaran/.../ulang` tidak punya tombol karena belum ada transfer `GAGAL_TRANSFER`.
- `/penggajian/slip` dan turunannya kosong karena 0 slip dan belum ada payroll `DIBAYAR`.
- `/penggajian/impor` dan turunannya kosong karena 0 impor.
- `/penggajian/rekap` bisa dibuka lewat empty state payroll November/Desember, tetapi tidak lewat sidebar.
- `/penggajian/lembur` untuk HR tidak punya tombol dari presensi; hanya Karyawan yang punya tombol dari presensi mandiri.

## Rekomendasi

1. Tambahkan item nav **Rekap presensi** untuk HR dan Supervisor; gate dengan `rekap_presensi` atau `validasi_presensi`.
2. Tambahkan item nav **Lembur** untuk HR dan Karyawan; saat ini hanya bisa lewat presensi mandiri.
3. Tambahkan tombol **Slip gaji** di halaman pembayaran setelah batch dibayar, atau item nav untuk HR.
4. Tambahkan tombol **Impor presensi** di halaman presensi/rekap untuk HR.
5. Hapus item nav mati `/penggajian/daftar-gaji` atau beri route.
6. Pastikan tombol `Buka ulang periode` juga muncul dari halaman periode, bukan hanya dari rekap.
