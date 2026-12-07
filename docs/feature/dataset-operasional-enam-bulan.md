Status: ready-for-agent

# Spec — Dataset operasional enam bulan

## Problem Statement

Aplikasi SIA akan ditunjukkan sebagai sistem yang sudah berjalan di produksi selama enam bulan. Kondisi sekarang tidak mendukung itu. Seed hanya mengisi master dasar: nol produk, nol pelanggan, nol pemasok, nol transaksi. Skrip dataset terpisah yang ada menulis penanda seperti `DEMO2025-…` ke nomor dokumen dan `… Demo` ke nama produk serta pelanggan, sehingga kata "demo" muncul di daftar, laporan, dan header detail. Skrip itu juga membuat satu dokumen untuk setiap status agar semua layar terisi, sehingga data terasa dipamerkan, bukan dihasilkan. Cakupannya pun tidak enam bulan, tidak punya saldo awal, tidak menutup periode, dan tidak menghasilkan rekonsiliasi bank, notifikasi, atau bukti transfer yang wajar.

Akibatnya, saat dibuka, aplikasi terlihat seperti prototipe: banyak layar kosong, laporan default bulan berjalan menampilkan nol, dan angka antar layar tidak saling cocok.

## Solution

Satu perintah seed menghasilkan **master lengkap + enam bulan operasi** yang saling konsisten:

- Operasi berjalan 1 Juni 2026 sampai 7 Desember 2026, dengan **saldo awal per 31 Mei 2026**.
- Juni sampai Oktober **ditutup**, November **ditutup 2 Desember**, Desember **terbuka dan berjalan**.
- Seluruh siklus hidup: pesanan → pengiriman → faktur → piutang → pembayaran → retur; permintaan pembelian → PO → penerimaan → QC → invoice → utang → pembayaran; SPK → bahan → tenaga kerja → overhead → hasil → QC → barang jadi → HPP; presensi → lembur → rekap → draft → periksa → setujui → transfer → slip.
- Angka saling mengikat: setiap jurnal balance, saldo stok sama dengan penjumlahan mutasi, umur piutang sama dengan faktur, gaji bersih sama dengan slip dan jurnal.
- Tidak ada kata `DEMO`, `dummy`, `contoh`, `uji`, atau `test` di data yang tampil di layar. Nama perusahaan, orang, dan produk fiktif tetapi plausibel; nomor dokumen mengikuti format resmi.
- Dataset deterministik: dua kali reset + seed menghasilkan data identik, dan seed menolak berjalan di atas data yang sudah ada.

## User Stories

1. Sebagai pemilik aplikasi, saya ingin satu perintah mengisi database dengan enam bulan operasi, supaya aplikasi langsung terlihat seperti sistem produksi.
2. Sebagai pemilik aplikasi, saya ingin tidak ada kata "demo", "dummy", "contoh", atau "uji" di layar mana pun, supaya data tidak terlihat seperti prototipe.
3. Sebagai pemilik aplikasi, saya ingin setiap nama pelanggan, pemasok, produk, dan karyawan plausibel, supaya audiens tidak meragukan data.
4. Sebagai pemilik aplikasi, saya ingin data tidak memuat identitas orang atau perusahaan nyata, supaya tidak ada masalah privasi.
5. Sebagai pemilik aplikasi, saya ingin dataset bisa dikembalikan ke kondisi awal dengan reset, supaya tidak ada sisa data lama.
6. Sebagai akuntan, saya ingin neraca saldo awal per 31 Mei 2026, supaya laporan Juni tidak dimulai dari nol.
7. Sebagai akuntan, saya ingin Juni sampai Oktober sudah ditutup dan November ditutup 2 Desember, supaya status tutup buku terlihat wajar.
8. Sebagai akuntan, saya ingin setiap jurnal balance, supaya laba rugi dan neraca bisa dipertanggungjawabkan.
9. Sebagai akuntan, saya ingin buku besar berisi transaksi sejak hari pertama, supaya laporan tidak hanya berisi bulan berjalan.
10. Sebagai akuntan, saya ingin saldo kas dan bank cocok dengan jurnal, supaya rekonsiliasi tidak menemukan selisih palsu.
11. Sebagai manajer, saya ingin dashboard menampilkan antrean persetujuan yang nyata, supaya terlihat sistem sedang dipakai hari ini.
12. Sebagai penjualan, saya ingin pesanan tersebar sepanjang enam bulan dengan status alami, supaya daftar dan filter status tidak kosong.
13. Sebagai penjualan, saya ingin pengiriman sebagian atas satu pesanan, supaya hubungan satu pesanan ke banyak pengiriman terlihat.
14. Sebagai penjualan, saya ingin piutang dengan lima bucket umur terisi, supaya laporan umur piutang bermakna.
15. Sebagai penjualan, saya ingin beberapa faktur lewat jatuh tempo, supaya pekerjaan penagihan terlihat nyata.
16. Sebagai penjualan, saya ingin retur penjualan yang merujuk faktur asal, supaya alur retur bisa ditunjukkan.
17. Sebagai gudang, saya ingin saldo stok awal dan mutasi harian, supaya layar ketersediaan dan kartu persediaan tidak nol.
18. Sebagai purchasing, saya ingin permintaan pembelian dengan status alami, supaya alur persetujuan terlihat.
19. Sebagai purchasing, saya ingin purchase order dan penerimaan sebagian, supaya sisa pesanan terlihat di layar.
20. Sebagai QC, saya ingin hasil pemeriksaan lulus dan gagal beserta catatan, supaya layar QC tidak kosong.
21. Sebagai produksi, saya ingin SPK dengan BOM, pemakaian bahan, jam kerja, hasil, dan biaya, supaya HPP per SPK bukan nol.
22. Sebagai produksi, saya ingin setiap hasil produksi punya baris QC, supaya laporan produksi tidak gagal dimuat.
23. Sebagai produksi, saya ingin beberapa SPK masih berjalan, supaya pekerjaan dalam proses terlihat.
24. Sebagai HR, saya ingin 30 karyawan di beberapa departemen, supaya rekap dan payroll punya isi.
25. Sebagai HR, saya ingin presensi enam bulan, supaya rekap, lembur, dan payroll bisa dihitung.
26. Sebagai supervisor lapangan, saya ingin sebagian presensi menunggu validasi, supaya antrean validasi terlihat.
27. Sebagai HR, saya ingin enam periode payroll lengkap dengan slip dan transfer, supaya riwayat gaji terlihat.
28. Sebagai finance, saya ingin BPJS karyawan dan pemberi kerja serta PPh 21 tercatat sebagai liabilitas, supaya beban dan utang cocok.
29. Sebagai finance, saya ingin pembayaran pelanggan dan pemasok dengan bukti transfer, supaya layar pembayaran lengkap.
30. Sebagai finance, saya ingin dua rekening bank dengan mutasi enam bulan, supaya rekonsiliasi bank bisa ditunjukkan.
31. Sebagai pengguna, saya ingin notifikasi untuk dokumen yang menunggu tindakan, supaya layar notifikasi tidak kosong.
32. Sebagai developer, saya ingin seed deterministik, supaya dua kali reset menghasilkan data identik.
33. Sebagai developer, saya ingin seed menolak berjalan dua kali, supaya data tidak dobel.
34. Sebagai developer, saya ingin seed berhenti dengan pesan jelas saat pemeriksaan konsistensi gagal, supaya dataset rusak tidak lolos.
35. Sebagai reviewer, saya ingin satu skrip pemeriksaan yang membuktikan angka saling cocok, supaya kualitas dataset bisa dinilai tanpa membuka semua layar.
36. Sebagai reviewer, saya ingin ada pemeriksaan rute terpisah yang bisa dijalankan saat curiga ada layar kosong, supaya saya tidak perlu membuka semuanya manual.

## Implementation Decisions

### Titik masuk dan nasib skrip lama

- `pnpm db:seed` menjadi satu-satunya perintah yang mengisi master **dan** enam bulan operasi. Ini pilihan B yang disetujui pengguna.
- Konsekuensinya, `FND-008 AC-06` ("seed tidak memuat transaksi") **tidak berlaku lagi** dan harus diganti keputusan baru oleh tech lead. AC-01, AC-02, AC-04, AC-07, AC-08, dan AC-09 tetap berlaku.
- Seluruh skrip dataset lama — termasuk skrip per status, skrip perbaikan, dan pemeriksa dataset lama — dihapus. Tidak ada perintah seed kedua.
- Seed tetap dijalankan setelah reset, dalam satu transaksi, dengan penjaga host lokal dan penjaga versi. Versi dataset dicatat di `_seed_meta`.

### Determinisme

- Data dihasilkan generator dengan PRNG berbenih tetap, bukan `Math.random()`.
- Setiap baris memakai UUID deterministik yang diturunkan dari kunci alami (misalnya jenis dokumen + nomor dokumen), bukan `gen_random_uuid()`. Jadi dua kali reset + seed menghasilkan himpunan baris identik, termasuk id.
- Tanggal jangkar disimpan sebagai satu nilai konfigurasi (`AS_OF = 2026-12-07`); seluruh tanggal diturunkan dari nilai itu, tidak ada `now()` yang ikut menentukan isi. Ini adalah snapshot akhir hari, bukan "hari ini" yang bergerak, sehingga tetap koheren saat dibuka kapan pun.

### Kerangka waktu

| Bagian | Isi |
|---|---|
| Saldo awal | 31 Mei 2026, balance |
| Operasi penuh | Juni–November 2026 |
| Tutup buku | Juni–Oktober ditutup pada awal bulan berikutnya; November ditutup 2 Desember |
| Bulan berjalan | 1–7 Desember 2026, terbuka, berisi pekerjaan yang belum selesai |

Desember sengaja diisi sekitar 20 dokumen dalam tujuh hari agar laporan yang default ke bulan berjalan tidak tampil kosong.

### Skala

- 30 karyawan (24 produksi, 6 non-produksi) di 4 departemen.
- 20 pelanggan (18 aktif, 2 nonaktif) dengan termin 14/30/45 hari.
- 12 pemasok dengan termin dan toleransi berbeda.
- 24 produk: 6 bahan, 3 barang dalam proses, 15 barang jadi, semuanya keluarga wiremesh.
- 8 versi BOM.
- 150 pesanan, 60 SPK, 6 periode gaji, 2 rekening bank.
- Perkiraan 25.000–30.000 baris, dengan target seed selesai di bawah tiga menit.
- Presensi boleh ditulis langsung (bukan lewat pembuatan dokumen satu per satu) untuk menjaga waktu seed, asalkan format nomor, status, dan riwayatnya tetap benar.

### Jalur tulis

Karena keputusan B berarti kode yang rusak tidak diperbaiki lebih dulu, generator memakai jalur hybrid:

- **Lewat service/RPC yang sehat**: pengadaan, produksi, pencatatan mutasi stok, posting jurnal, pembuatan dokumen.
- **Tulis langsung** hanya untuk lima jalur yang rusak: faktur + piutang, draft payroll, penerimaan barang jadi dan biaya produksi, tutup buku, dan penanda dokumen terposting.
- Menulis tabel milik core secara langsung melanggar aturan repo. Ini disetujui sebagai pengecualian untuk dataset, dan harus dicatat oleh tech lead. Skrip pemeriksaan menjadi jaring pengamannya.

### Master dan konfigurasi

- COA lengkap dengan peran di setiap akun, termasuk `ppn_keluaran`, `utang_bpjs`, `utang_pph21`, dan akun beban tenaga kerja pabrik.
- Konfigurasi PPN berversi dengan tarif efektif 11%.
- Tabel parameter payroll berversi: batas lembur, tarif lembur hari kerja dan hari istirahat, BPJS karyawan dan pemberi kerja, serta TER PPh 21 kategori A/B/C.
- Aturan approval untuk permintaan pembelian, pesanan dengan kredit, retur, dan periode gaji.
- Dua rekening bank, satu gudang utama dan satu gudang bahan, satuan dan konversi, kategori produk.

### Nilai regulasi yang dipakai

Nilai ini ditulis langsung di dataset tanpa anotasi sumber di baris data. Sumber dicatat sekali di bagian Further Notes untuk keperluan audit.

| Komponen | Nilai |
|---|---|
| PPN | 11% efektif (12% × DPP 11/12) |
| BPJS Kesehatan | 5% total: 4% pemberi kerja, 1% karyawan; plafon upah Rp12.000.000 |
| JHT | 3,7% pemberi kerja, 2% karyawan |
| JP | 2% pemberi kerja, 1% karyawan; plafon upah Rp11.086.300 sejak 1 Maret 2026 |
| JKK | 1,27% (pekerja pabrik/operator mesin) |
| JKM | 0,3% pemberi kerja |
| PPh 21 | TER bulanan kategori A/B/C |
| Upah minimum | Rp5.886.853 (UMK Karawang 2026) sebagai lantai gaji |

Gaji karyawan disusun di atas lantai itu dengan sebaran yang wajar: operator Rp5,9–7,5 juta, operator senior Rp8–9,5 juta, staf Rp6,5–9 juta, supervisor Rp11–13 juta, manajer Rp18–22 juta.

### Ritme bulanan yang dihasilkan

- **Pendapatan**: 20–28 pesanan per bulan, sebagian dikirim sebagian, 3–5 faktur lewat jatuh tempo pada bulan berjalan, pembayaran penuh dan sebagian, 1–2 retur per dua bulan.
- **Pengeluaran**: 5–7 permintaan pembelian per bulan dengan satu penolakan, 4–6 PO, penerimaan sebagian, satu QC gagal, invoice dan pembayaran termasuk satu pembayaran gagal transfer yang diulang.
- **Produksi**: 8–12 SPK per bulan, satu rework, satu reject di atas toleransi sehingga muncul kerugian produksi abnormal, dua SPK masih berjalan pada Desember.
- **Penggajian**: presensi hari kerja, beberapa keterlambatan, 6–10 pengajuan lembur per bulan, satu periode dengan rekap dikembalikan, enam periode selesai, Desember baru sampai rekap.
- **Penutupan**: setiap bulan ditutup setelah jurnal bulan itu lengkap; November ditutup 2 Desember.

### Penyimpangan yang sengaja ada

Sekitar 8% dokumen menyimpang dari jalur mulus, dengan alasan yang masuk akal dan tersebar, bukan satu dokumen per status:

- 3 faktur pelanggan lewat jatuh tempo, dua di antaranya dibayar sebagian.
- 1 retur penjualan selesai dan 1 masih diperiksa.
- 1 retur pemasok karena bahan tidak sesuai.
- 2 permintaan pembelian ditolak dengan alasan.
- 1 SPK rework dan 1 SPK reject di atas toleransi.
- 1 pembayaran pemasok gagal transfer lalu diulang.
- Beberapa presensi terlambat dan beberapa lembur dibatalkan.

### Nama, nomor, dan lampiran

- Nama perusahaan, orang, alamat, NIK, dan NPWP fiktif tetapi mengikuti format yang sah. Nama bank nyata boleh; nomor rekening sintetis.
- Nomor dokumen mengikuti `{TIPE}/{TAHUN}/{BULAN}/{URUT}` dengan prefiks yang lazim per jenis, tanpa kata "demo".
- 12–15 bukti transfer sintetis berformat netral, tanpa logo bank, disimpan sebagai lampiran dengan nama berkas yang wajar.
- Notifikasi dihasilkan untuk dokumen yang menunggu tindakan, dialamatkan ke peran yang berwenang.

### Pemeriksaan setelah seed

Seed berjalan diikuti pemeriksaan yang gagal keras bila salah satu tidak terpenuhi:

- Jumlah baris minimum per tabel inti.
- Setiap jurnal debit = kredit.
- Saldo kas/bank = penjumlahan baris jurnal kas.
- Piutang = total faktur dikurangi pembayaran dan retur.
- Utang = total invoice dikurangi pembayaran.
- Saldo stok = penjumlahan mutasi per produk per gudang.
- HPP per SPK = penjumlahan event biaya.
- Gaji bersih per slip = baris jurnal payroll.
- Setiap hasil produksi punya QC.
- Juni–Oktober berstatus tutup; Desember berstatus buka.
- Tidak ada string terlarang di kolom teks mana pun.
- Semua nomor dokumen cocok dengan pola format.

## Testing Decisions

- **Dua seam, beda peran.** Seam utama adalah keadaan database setelah seed dan menjadi satu-satunya gerbang: dataset belum dianggap selesai bila pemeriksaan database gagal. Seam kedua adalah pemeriksaan rute yang dijalankan terpisah saat dibutuhkan, bukan syarat seed.
- **Seam utama — keadaan database**: perintah seed dan pembacaan SQL setelahnya. Tidak ada unit test untuk generator; yang diuji adalah keadaan database, karena itu yang dilihat pengguna.
- **Pemeriksaan determinisme**: reset + seed dua kali, lalu bandingkan hash baris terurut untuk tabel inti. Ini menggantikan pemeriksaan snapshot lama yang hanya melihat empat tabel.
- **Pemeriksaan perilaku**: satu skrip verifikasi menjalankan seluruh daftar pemeriksaan di atas dan menjadi gerbang seed.
- **Seam kedua — rute utama**: dijalankan lewat perintah terpisah `pnpm db:verify:ui`, tidak dipanggil oleh `db:seed`. Untuk setiap rute, masuk sebagai peran yang berhak, ambil halaman dengan cookie sesi, lalu periksa tiga hal: status HTTP 200, teks penanda ada (nomor dokumen, nama pelanggan, atau total bukan nol), dan tidak ada state kosong maupun teks error. Rute yang diperiksa adalah dashboard, pesanan dan detailnya, pengiriman, faktur, piutang, laporan penjualan, purchase order, penerimaan, invoice pemasok, perintah produksi, biaya HPP per SPK, laporan produksi, payroll, slip, laba rugi, dan neraca.
- **Peran per rute**: pemeriksaan memakai sesi berbeda sesuai layar — Accounting untuk laporan dan pajak, Purchasing untuk pengadaan, HR untuk payroll, Produksi untuk SPK. Ini juga membuktikan view terfilter peran menampilkan data untuk peran yang benar.
- **Prior art**: pola `verify-c-010` dan `verify-c011` untuk sesi + baca halaman, serta `verify-fnd-005-atomic` untuk pemeriksaan database. Keduanya sudah ada di repo; tidak perlu runner baru.
- **Bukan pengujian**: kecepatan render, estetika layar, interaksi klik, dan jalur tulis aplikasi yang sedang rusak.

## Out of Scope

- Memperbaiki delapan blocker yang sudah dipetakan. Dataset melewatinya, bukan menyelesaikannya.
- Snapshot/restore dan naskah presentasi. Pengguna memilih tidak mengerjakannya.
- Data produksi nyata, identitas nyata, dan deployment.
- Aset tetap dan penyusutan (di luar cakupan `D-45`).
- Multi-mata uang (ditunda `D-38`).
- Mengubah kode perhitungan aplikasi atau copy UI.
- Pengujian end-to-end lintas siklus (`INT-002`). Pemeriksaan rute adalah smoke test baca yang dijalankan terpisah, bukan alur transaksi end-to-end dan bukan gerbang seed.

## Further Notes

- **Persetujuan tercatat**: pada 2026-12-07 pemilik pekerjaan menyetujui penggantian `FND-008 AC-06` dan pengecualian penulisan langsung ke tabel core untuk lima jalur. Entri keputusan bernomor di `decisions.md` tetap harus dibuat tech lead sebelum eksekusi; isi persetujuannya sudah dicatat di spec ini pada bagian Implementation Decisions.
- **Sumber nilai regulasi** (dicatat di sini, tidak di data): PPN — PMK 131/2024 dan PMK 11/2025; BPJS Ketenagakerjaan — PP 6/2025 dan laman resmi BPJS Ketenagakerjaan; plafon JP 2026 — ketentuan berlaku 1 Maret 2026; BPJS Kesehatan — PPU 5% dengan plafon Rp12 juta; TER PPh 21 — PMK 168/2023; UMK Karawang 2026 — Keputusan Gubernur Jawa Barat.
- **Risiko utama**: dataset menulis tabel core langsung, jadi invariant hanya dijaga skrip pemeriksaan. Bila pemeriksaan dilewati, data bisa tampak benar di satu layar dan salah di layar lain.
- **Setelah blocker diperbaiki**: dataset perlu digenerate ulang dan jalur tulis langsung dikurangi satu per satu. Spec ini tidak mengatur itu.
- **Istilah**: "dataset operasional" dipakai untuk himpunan data ini. Kata "demo" tidak dipakai di kode, nama berkas, perintah, penanda, maupun data.
