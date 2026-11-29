# GJ-007 — Bukti Verifikasi

Tanggal: 2026-11-29. Branch `gj-007-jurnal-dan-laporan-payroll` dari `main` `6af2b0e`. Supabase lokal (`pnpm db:reset` + `pnpm db:seed:local`), dev server, Chromium headless lebar 1440.

Migrasi `0045_gj007_jurnal_payroll.sql` dan seed `0021_gj007_akun_payroll.sql` (nomor menunggu persetujuan tech lead, `D-09`). Semua jurnal lewat `post_journal()` core ledger (`D-07`); modul tidak menulis tabel jurnal.

- **Akrual** dibuat di dalam `setujui_payroll` (transaksi yang sama dengan persetujuan, `D-43`, `D-49`): debit `tenaga_kerja_langsung` (karyawan Produksi) dan `beban_gaji_admin` (Non-Produksi), kredit `utang_bpjs`, `utang_pph21`, `utang_gaji`. Nilai dari komponen draft di database, bukan dari klien.
- **Pembayaran** dibuat di dalam `kirim_batch_gaji` dan `ulang_transfer_gaji`, satu jurnal per percobaan transfer yang berhasil: debit `utang_gaji`, kredit `kas_bank`.
- **`DIPOSTING`** (`D-60 a`): status periode pindah ke `DIPOSTING` otomatis begitu akrual ada dan setiap transfer berhasil sudah dijurnal.
- **Pembalik**: `balik_jurnal_payroll` (Accounting, alasan wajib) memanggil `reverse_journal`; jurnal asli tidak berubah dan tidak bisa dibalik dua kali.
- **Laporan membaca buku besar** (`D-43`): view `laporan_payroll_ledger` dan `saldo_kewajiban_payroll` menjumlah baris jurnal; rincian per departemen dan per karyawan datang dari draft yang disetujui, karena jurnal tidak membawa dimensi itu. Layar membandingkan keduanya dan menampilkan "Rincian cocok dengan buku besar" atau selisihnya.

## Keputusan dan batas

- **Persetujuan payroll tidak lagi memeriksa bulan akhir periode payroll, tetapi bulan persetujuan.** Itu bulan tempat jurnal akrual dibuat (`D-60 d`, J-07). Bukti `GJ-005` AC-08 memakai bulan akhir periode; maknanya kini bulan saat disetujui.
- **Selisih pembulatan (AC-15).** Setiap komponen sudah dibulatkan per rupiah, sehingga debit dan kredit akrual sama persis dan baris selisih tidak muncul. Baris selisih tetap disiapkan ke akun `603` (`D-77`, perannya di COA masih `selisih_harga_pembelian`) untuk sisa yang mungkin ada. Kasus dengan sisa nyata tidak bisa dibuat dari komponen yang valid, jadi tidak diuji.
- **Akun `utang_bpjs` (211) dan `utang_pph21` (212) adalah placeholder** di seed `0021`; tech lead atau Accounting mengonfirmasi nomornya (pola yang sama dengan PG-008). Perannya sudah final.
- **AC-14 (lintas tahun)** diuji pada sifatnya: tanggal jurnal mengikuti saat persetujuan dan saat pembayaran, dan penguncian bulan berlaku per tanggal jurnal (bulan terkunci menolak pembayaran dan membatalkan seluruh batch). Skenario Desember → Januari secara harfiah tidak diuji, karena jam database tidak bisa diatur.
- Menu "Laporan penggajian" di sidebar diaktifkan (`src/components/shell/nav.ts`, satu entri, izin `lihat_laporan_payroll`). Itu berkas fondasi; mohon persetujuan tech lead.
- Jurnal payroll dibuka dari tombol di laporan (`/penggajian/laporan/jurnal`), tanpa menu baru.

## Uji database (login per peran, akses langsung ke API)

40 pemeriksaan, semua lolos.

| Kasus | Hasil |
|---|---|
| Persetujuan saat bulan akuntansi terkunci → "Persetujuan ditolak: periode akuntansi 11/2026 sudah ditutup."; tidak ada jurnal, status tetap `DIPERIKSA` | lolos |
| Persetujuan membuat tepat satu jurnal akrual; debit = kredit | lolos |
| TKL = beban Agus (Produksi) 3.000.578; beban administrasi = Rina 3.100.000; kredit BPJS 224.000, PPh 21 15.000, utang gaji 5.861.578 | lolos |
| Sumber, nomor, dan pemicu tersimpan (`PERIODE_GAJI/.../0001`, "Payroll disetujui Direksi") | lolos |
| Jurnal akrual kedua ditolak ("sudah ada"), jumlah tetap satu | lolos |
| Jurnal tidak balance (debit 100, kredit 90) ditolak oleh `post_journal`; jumlah jurnal tidak bertambah | lolos |
| Bulan terkunci menolak pembayaran dan membatalkan seluruh batch | lolos |
| Agus `DIBAYAR`, Rina `GAGAL_TRANSFER`: satu jurnal pembayaran (Dr utang gaji, Kr bank 2.890.578), tidak ada untuk Rina | lolos |
| Jurnal pembayaran kedua untuk percobaan yang sama ditolak ("sudah dijurnal"); percobaan gagal tidak bisa dijurnal | lolos |
| Transfer ulang Rina berhasil → jurnal kedua, periode `DIPOSTING`, saldo utang gaji nol | lolos |
| Laporan ledger = jumlah baris jurnal; beban per departemen = debit akrual di buku besar | lolos |
| Saldo utang BPJS 224.000 dan PPh 21 15.000 tampil | lolos |
| Finance dan Supervisor Lapangan: 0 baris dari semua view laporan; Direksi hanya ringkasan; HR hanya per karyawan, bukan jurnal | lolos |
| Pembalik: HR ditolak, tanpa alasan ditolak, Accounting diterima; jurnal asli tidak berubah (hash baris sama); pembalik kedua ditolak; saldo BPJS kembali nol | lolos |

## Uji layar

| AC | Hasil | Bukti |
|---|---|---|
| AC-01, AC-02, AC-05 | Lolos | Direksi menekan "Setujui payroll" → jurnal akrual muncul di `/penggajian/laporan/jurnal`, debit 13.250.578 = kredit 13.250.578 |
| AC-03, AC-04, AC-06, AC-12..AC-15 | Lolos (DB) | Lihat uji database |
| AC-07, AC-08 | Lolos | Laporan Accounting: kartu angka dari buku besar, "Rincian cocok dengan buku besar", tab Per departemen, Per karyawan, dan Tenaga kerja langsung |
| AC-09 | Lolos | Accounting mengisi alasan dan menekan "Balik jurnal"; jurnal pembalik tampil, jurnal asli bertanda "sudah dibalik" |
| AC-10 | Lolos | Finance dan Supervisor Lapangan tidak mendapat laporan; Direksi tanpa tab per karyawan dan tanpa tombol jurnal, dan dilarang membuka jurnal |
| AC-11 | Lolos | Jurnal pembayaran per karyawan tampil di layar jurnal |
| AC-16 | Lolos | "Kewajiban terbuka": utang BPJS dan utang PPh 21 |

Tanpa error halaman. Satu dari 16 cek layar tampak gagal pada putaran tanpa perbaikan tombol ("per karyawan 4 baris"): draft uji pada putaran itu hanya berisi dua karyawan, jadi cek keliru, bukan layarnya.

## Temuan di luar item (jangan diperbaiki di sini)

1. **`buttonVariants()` dipanggil dari komponen server padahal `button.tsx` adalah `"use client"`.** React melempar "Attempted to call buttonVariants() from the server", sehingga halaman error saat dibuka. Terbukti pada `/penggajian/payroll` (HR, Accounting), `/penggajian/periode`, dan panel persetujuan Direksi; kodenya ada di sekitar 20 layar penggajian dan pengeluaran. `pnpm verify` tidak menangkapnya karena halamannya dirender saat ada permintaan. Layar GJ-007 memakai pembungkus klien `shared/tautan-tombol.tsx`, jadi tidak terdampak. Perbaikan yang diusulkan: pindahkan `buttonVariants` ke berkas tanpa `"use client"` (patch tersedia terpisah).
2. Seed `0014` dipakai dua kali pada saat itu (GJ-002 dan PG-008) dan id akun `...0015` bentrok; sudah diperbaiki tech lead di #64.

`pnpm verify` (246 tes, termasuk 6 tes baru untuk hitungan uang laporan) dan `pnpm check:migrations` (45 berkas, nomor unik): exit 0.
