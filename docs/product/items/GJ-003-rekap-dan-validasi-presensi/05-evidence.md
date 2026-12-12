# GJ-003 — Bukti Verifikasi

Tanggal: 2026-11-27. Branch `gj-003-rekap-dan-validasi-presensi`, ditumpuk di atas `gj-002-presensi-dan-lembur` (#44). Supabase lokal (`pnpm db:reset` + `pnpm db:seed:local`), dev server, Chromium headless lebar 1440.

Data di Supabase lewat migrasi `0018_gj003_rekap_validasi.sql` (nomor menunggu persetujuan tech lead, `D-09`) dan seed `0015_gj003_rekap.sql`. Status periode tetap di core dokumen; validasi per departemen dan perbaikan lembur disimpan append-only dan tampil di riwayat.

Keputusan yang diambil saat menulis migrasi:

- `departemen.supervisor_id` (Q-01); seed menugaskan satu akun Supervisor ke keempat departemen, setiap departemen tetap divalidasi sendiri (Q-05).
- `periode_gaji.putaran_rekap` naik saat rekap dikembalikan atau dibuka ulang, sehingga validasi putaran lama tetap menjadi jejak.
- Presensi dan lembur satu departemen menjadi `TERVALIDASI` saat departemen itu divalidasi; periode menjadi `TERVALIDASI` setelah semua departemen yang punya karyawan aktif tervalidasi (AC-11).
- Supervisor membaca karyawan departemennya lewat `karyawan_rekap` tanpa NIK (GJ-001 AC-08).

## Uji database (supabase-js, login per peran)

24/24 lolos: Supervisor membaca 4 karyawan dan 92 presensi November tanpa NIK; Accounting 0 baris; Supervisor tidak bisa menyimpan rekap; HR tidak bisa memvalidasi; validasi ganda ditolak; pengembalian tanpa alasan ditolak; putaran naik ke 2 lalu 3; buka ulang tanpa otorisasi ditolak; Karyawan tidak bisa memperbaiki lembur; HR memperbaiki lembur dengan alasan.

## Uji layar

| AC | Hasil | Bukti |
|---|---|---|
| AC-01 | Lolos | HR → Rekap November → "Simpan rekap & tutup periode" → periode Rekap |
| AC-02 | Lolos | Supervisor → "Validasi rekap Produksi" → departemen Divalidasi |
| AC-03, AC-10 | Lolos | Supervisor mengembalikan Administrasi dengan alasan; HR melihat "Supervisor Lapangan mengembalikan rekap Administrasi: Rina cuti 5 Nov belum dicatat"; tanpa alasan ditolak (DB) |
| AC-04 | Lolos (DB) | HR memanggil `validasi_departemen` → "Anda tidak punya izin untuk tindakan ini." |
| AC-05 | Sebagian | Periode belum Tervalidasi tidak bisa direkap ulang atau divalidasi; penolakan hitung payroll dibuktikan di GJ-004 |
| AC-06 | Lolos | Periode Tervalidasi menolak entri baru (GJ-002) dan hanya bisa dibuka lewat otorisasi |
| AC-07 | Lolos | Manajemen memberi otorisasi; HR "Buka ulang ke Rekap" → periode Rekap, putaran naik, semua departemen validasi ulang |
| AC-08 | Lolos (DB) | `rekap_periode` menolak karyawan aktif tanpa entri dan Hadir tanpa jam pulang |
| AC-09 | Lolos (DB) | `validasi_departemen` menolak bila entri departemen dicatat oleh Supervisor itu sendiri |
| AC-11 | Lolos | Departemen Gudang tanpa karyawan tidak perlu divalidasi; periode Tervalidasi setelah tiga departemen |

Riwayat rekap menampilkan validasi per departemen, pengembalian beserta alasan, dan buka ulang dengan nama pemberi otorisasi. Accounting membuka rekap → "Rekap dibuka HR untuk seluruh karyawan dan Supervisor Lapangan untuk departemennya." Tanpa error halaman.

`pnpm verify` dan `pnpm check:migrations` (18 berkas, nomor unik): exit 0.

## Revisi 2026-12-10 — validasi per periode (`D-79`)

Branch `gj-003-validasi-per-periode`. Supabase lokal (`supabase db reset` dengan migrasi sampai `0061`, lalu `node scripts/dataset/generate.mjs`), dev server, Chromium headless lebar 1280. Akun Supervisor dataset tidak ditugaskan ke departemen mana pun; sejak `D-79` penugasan itu tidak lagi membatasi rekap.

Perubahan perilaku: satu Supervisor Lapangan memvalidasi atau mengembalikan rekap seluruh periode dengan satu keputusan (migrasi `0060`); alasan pengembalian selalu tampil bagi HR beserta tautan perbaikan; stepper memuat seluruh siklus enam langkah (Rekap → Validasi → Draft payroll → Periksa → Setujui → Bayar) dan tampil bagi setiap peran di layar rekap, payroll, dan pembayaran; periode Dibayar atau Diposting menampilkan semua langkah selesai ([8](screenshots/d79-8-stepper-siklus.png); diperiksa sebagai HR, Accounting, Direksi, dan Finance).

### Uji database (supabase-js, login per peran, periode Rekap)

| Uji | Hasil |
|---|---|
| HR memanggil `validasi_periode` | Ditolak: "Anda tidak punya izin untuk tindakan ini." |
| Accounting memanggil `validasi_periode` | Ditolak: "Anda tidak punya izin untuk tindakan ini." |
| HR memanggil `kembalikan_rekap` | Ditolak: "Anda tidak punya izin untuk tindakan ini." |
| Supervisor mengembalikan tanpa alasan | Ditolak: "Alasan pengembalian wajib diisi." |
| RPC lama `validasi_departemen` | Tidak ada lagi di skema |
| Supervisor membaca `karyawan_rekap` | 30 baris, NIK terisi 0 |

### Uji layar

| AC | Hasil | Bukti |
|---|---|---|
| AC-02 | Lolos | Supervisor → "Validasi rekap" → konfirmasi → periode Tervalidasi; 600/600 presensi periode Tervalidasi; riwayat `REKAP → TERVALIDASI` "Rekap periode tervalidasi" ([1](screenshots/d79-1-supervisor-rekap.png), [4](screenshots/d79-4-konfirmasi.png), [5](screenshots/d79-5-tervalidasi.png)) |
| AC-03 | Lolos | Supervisor mengembalikan dengan alasan "Presensi Agus Setiawan 18 Des tercatat 08:00, seharusnya 08:45." → periode Terbuka; HR melihat pengirim, waktu, alasan, tautan Perbaiki presensi dan Perbaiki lembur ([2](screenshots/d79-2-form-kembalikan.png), [3](screenshots/d79-3-hr-alasan-pengembalian.png)) |
| AC-04 | Lolos (DB) | Lihat tabel uji database |
| AC-10 | Lolos | Form kembalikan tanpa alasan ditolak di layar dan di database |
| Riwayat | Lolos | Pengembalian, simpan ulang, dan validasi tampil berurutan dengan aktor dan waktu ([6](screenshots/d79-6-riwayat.png)) |

Catatan data: entri pembuatan Periode 2026-12 di dataset bertanggal 20 Des 2026, lebih baru dari waktu uji. Sebelum perbaikan, entri itu dianggap perubahan status terakhir sehingga alasan pengembalian tidak tampil; entri pembuatan kini diabaikan.

Serah terima ke HR: setelah validasi, layar Hitung gaji HR menampilkan kartu "Rekap siap dihitung" berisi Supervisor yang memvalidasi, waktunya, dan ringkasan lembur tervalidasi ("4 lembur tervalidasi, total 8 jam"), dengan tombol **Hitung draft payroll** di dalam kartu ([7](screenshots/d79-7-hr-siap-dihitung.png)). Peran lain tetap melihat "Belum ada draft payroll".

`tsc --noEmit`, `eslint`, `depcruise`, `node --test` (263 lolos), `check-migrations` (60 berkas), dan `next build`: exit 0.
