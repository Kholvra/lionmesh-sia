# Siklus MSDM & Penggajian

> **Sumber:** [Makalah Siklus Penggajian](https://docs.google.com/document/d/1q92O1lUEE2aNPSfPsTb571qy24N5-I-m6S-8qTcYG30/edit?usp=sharing)
> (diunduh 2026-12-12). Ringkasan makalah, bukan aturan baru.
>
> **Dokumen ini bukan:** backlog atau spesifikasi. Yang mengikat adalah
> `docs/product/backlog.md`, `docs/product/decisions.md`, dan
> `items/GJ-*/02-acceptance-criteria.md`.

## 1. Tujuan siklus

Menghitung dan membayar hak karyawan secara terkendali: data induk karyawan,
presensi dan lembur, rekap yang divalidasi, kalkulasi payroll, persetujuan,
pencairan, slip gaji, serta jurnal dan laporan biaya tenaga kerja.

Makalah menekankan **pemisahan fungsi**: HR menyiapkan, Accounting memeriksa
dan menjurnal, Finance mengeksekusi, Direksi menyetujui.

## 2. Aktor dan tanggung jawab

| Aktor | Tanggung jawab menurut makalah |
|---|---|
| Karyawan | Catat kehadiran, ajukan lembur/izin, terima slip gaji |
| Supervisor Lapangan | Periksa, rekap, setujui lembur dan absensi bawahannya |
| HR | Kelola master karyawan, himpun rekap, proses draf payroll |
| Finance | Verifikasi dana, periksa draf, eksekusi transfer gaji |
| Accounting | Periksa draf, konfirmasi COA, jurnal akrual, catat kas ke buku besar |
| Direksi | Evaluasi ringkasan dan setujui pencairan final |

## 3. Subproses

| No | Subproses | Aktivitas utama | Hasil |
|---|---|---|---|
| 1 | Pengelolaan data karyawan | Perbarui data baru, mutasi, penyesuaian gaji, terminasi | Data induk terverifikasi |
| 2 | Perekapan absensi & lembur | Kumpulkan catatan presensi dan SPL | Rekap presensi dan lembur |
| 3 | Validasi kehadiran | Verifikasi kehadiran dan keabsahan lembur | Presensi tervalidasi |
| 4 | Kalkulasi payroll | Hitung gaji kotor, lembur, tunjangan, potongan BPJS, PPh 21 | Draf daftar gaji |
| 5 | Pemeriksaan & persetujuan | Audit Accounting, persetujuan Direksi | Payroll disetujui |
| 6 | Pencairan dana | Transfer kolektif ke rekening karyawan | Bukti transfer dan slip |
| 7 | Penjurnalan akuntansi | Posting beban ke produksi atau operasional | Jurnal dan buku besar |

## 4. Alur bisnis

1. HR memelihara data karyawan: NIK, golongan upah, nomor rekening, status PTKP,
   dan unit penempatan (Produksi atau Non-Produksi).
2. Pada tanggal cut-off (makalah menyebut tanggal 20), data absensi ditarik.
   Presensi tanggal 21 sampai akhir bulan masuk periode berikutnya; gaji
   dibayarkan tanggal 25 bulan berjalan.
3. Supervisor memeriksa kesesuaian kehadiran dengan jadwal shift dan memastikan
   lembur didasari instruksi kerja resmi.
4. Sistem menghitung komponen penambah (gaji pokok, tunjangan kehadiran, uang
   lembur) dan pengurang (potongan ketidakhadiran, BPJS, estimasi PPh 21).
5. Accounting memeriksa silang draf; Direksi menyetujui pengeluaran kas.
6. Finance memproses pemindahbukuan massal, sistem menerbitkan bukti dan slip.
7. Accounting membukukan jurnal dan mengalokasikan gaji pabrik ke biaya
   produksi, gaji staf ke beban operasional.

## 5. Data dan dokumen

| Data / dokumen | Fungsi |
|---|---|
| Data master karyawan | Identitas, jabatan, departemen, tarif, nomor rekening |
| Kartu / log presensi | Rekap jam masuk, pulang, kehadiran |
| Surat Perintah Lembur (SPL) | Otorisasi kerja tambahan |
| Draf perhitungan payroll | Rincian kotor, potongan, neto |
| Formulir approval gaji | Bukti pengesahan Direksi |
| Payroll sheet | Daftar pembayaran seluruh karyawan |
| Bukti transfer bank | Konfirmasi pemindahbukuan |
| Slip gaji | Rincian hak dan potongan per karyawan |
| Jurnal penggajian | Pembebanan biaya dan utang/kas |
| Laporan biaya tenaga kerja | Alokasi biaya untuk evaluasi dan HPP |

## 6. Layar aplikasi

| Layar | Rute | Fungsi |
|---|---|---|
| Karyawan | `/penggajian/karyawan` | Master karyawan, gaji pokok, PTKP |
| Presensi | `/penggajian/presensi` | Catat kehadiran harian |
| Lembur | `/penggajian/lembur` | Ajukan dan setujui lembur |
| Rekap presensi | `/penggajian/rekap` | Rekap dan validasi supervisor |
| Impor presensi | `/penggajian/impor` | Impor CSV dari mesin presensi |
| Periode gaji | `/penggajian/periode` | Rentang periode payroll |
| Hitung gaji | `/penggajian/payroll` | Hitung, periksa, setujui payroll |
| Pembayaran gaji | `/penggajian/pembayaran` | Eksekusi transfer, tandai dibayar |
| Slip gaji | `/penggajian/slip` | Terbitkan dan lihat slip |
| Jurnal payroll | `/penggajian/jurnal` | Jurnal akrual dan pembayaran |
| Laporan penggajian | `/penggajian/laporan` | Biaya tenaga kerja dan kewajiban |

## 7. Akun dan jurnal

**Jurnal akrual** dibuat saat payroll `DISETUJUI`:

| Baris | Akun | Sisi |
|---|---|---|
| Beban gaji produksi | 601 Tenaga kerja langsung | Debit |
| Beban gaji administrasi | 701 Beban gaji administrasi | Debit |
| Utang gaji | 210 Utang gaji | Kredit |
| Utang BPJS | 211 Utang BPJS | Kredit |
| Utang PPh 21 | 212 Utang PPh 21 | Kredit |
| Beban BPJS pemberi kerja | 604 Beban BPJS pemberi kerja | Debit |
| Utang BPJS pemberi kerja | 213 Utang BPJS pemberi kerja | Kredit |
| Selisih pembulatan | 603 Selisih pembulatan | Debit atau kredit |

**Jurnal pembayaran** dibuat per karyawan saat `DIBAYAR`:

```text
Dr 210 Utang gaji
    Cr 102 Bank
```

Akun mengikuti peran di `FND-006`; modul tidak menulis nomor akun sendiri.

## 8. Peran Gudang di siklus ini

Gudang tidak memiliki akses ke modul penggajian. Gaji tenaga kerja pabrik
dibebankan oleh Accounting ke 601, bukan oleh Gudang.

## 9. Catatan selisih sumber dan aplikasi

| Hal | Makalah sumber | Aplikasi |
|---|---|---|
| Cut-off dan tanggal bayar | Tanggal 20 dan 25 | Periode gaji memakai rentang `mulai`–`selesai`; tanggal tidak dikunci konstanta |
| Klasifikasi karyawan | Produksi dan Non-Produksi | Tipe karyawan menentukan akun 601 atau 701 |
| Potongan BPJS/PPh 21 | Dihitung dari tarif | Tarif masih mengikuti konfigurasi yang ada; akrual dicatat sebagai utang |
| Setoran BPJS/PPh 21 ke negara | Tidak ada use case | Belum dijurnal; saldo tampil sebagai kewajiban di laporan |
| Slip gaji | Dokumen | Diterbitkan sistem dan disimpan di Storage |

Catatan ini bukan pekerjaan yang disetujui; perubahan perilaku tetap lewat
backlog.
