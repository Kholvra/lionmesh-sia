# Issues

Catatan temuan yang **belum menjadi item backlog**. Isinya bukti dan usulan, bukan komitmen kerja.

## Bedanya dengan folder lain

| Folder | Isi | Siapa yang mengerjakan |
|---|---|---|
| `docs/product/items/` | item backlog yang sudah punya ID dan status | track pemilik |
| `docs/tech-debt/` | utang teknis pada item yang sudah selesai | tech lead |
| `docs/issues/` | temuan lintas item yang **belum punya ID item** | belum ada |

Kalau sebuah issue disetujui untuk dikerjakan, ia naik menjadi item `FND-*`/`C-*` di `backlog.md`, lalu file di sini ditandai `promoted` dengan ID item-nya. File tidak dihapus.

## Konvensi

- Nama file: `ISSUE-NNN-<slug>.md`, nomor tidak dipakai ulang.
- Status: `open` · `decided` · `promoted` · `closed`.
- Setiap temuan memakai kode `FNN` agar bisa dirujuk dari PR atau diskusi.
- Satu file = satu tema. Temuan yang tidak berhubungan dibuat file baru.

## Daftar

| ID | Judul | Status | Dicatat |
|---|---|---|---|
| `ISSUE-001` | [SSOT komponen UI: header, tombol, kartu, state halaman](ISSUE-001-ssot-komponen-ui.md) | `open` | 2026-11-23 |
| `ISSUE-002` | [Cacat shell `FND-009`: prerender `Date.now()` dan scroll 1280](ISSUE-002-cacat-shell-fnd-009.md) | `open` | 2026-11-23 |
| `ISSUE-003` | [Audit runtime dashboard, sidebar, dan navigasi](ISSUE-003-audit-dashboard-sidebar-nav.md) | `open` | 2026-11-28 |
| `ISSUE-004` | [Tabel mini master data gagal dirender dari server component](ISSUE-004-tabel-mini-master-data-server-component.md) | `open` | 2026-12-07 |
| `ISSUE-005` | [Kalender mengabaikan `minValue`](ISSUE-005-kalender-mengabaikan-min-value.md) | `open` | 2026-12-07 |
| `ISSUE-006` | [Pulihkan kontras input dan rapikan restyle komponen bersama (PRIORITY)](<ISSUE-006-restyle-komponen-bersama (PRIORITY).md>) | `ready-for-agent` | 2026-12-08 |

## Batch audit basis data 2026-12-07

Hasil audit perbandingan skema dokumen desain dengan implementasi. Ditulis sebagai tiket kerja
`NN-<slug>.md` (penomoran dependensi, satu tiket per file) agar bisa dikerjakan agen satu per satu.
Tiket tidak menggantikan item backlog: item tetap harus punya ID `FND-*`/`C-*`/`PD-*`/`PG-*`/`PR-*`/`GJ-*`
sebelum masuk `backlog.md`.

Nomor `01`–`24` **tidak** melanjutkan nomor `ISSUE-NNN`; keduanya hidup berdampingan.

| Tiket | Judul | Blocked by | Status |
|---|---|---|---|
| `01` | [Tarif pajak dokumen berasal dari satu skema](01-tarif-pajak-satu-skema.md) | — | done |
| `02` | [Tunjangan tetap payroll memakai kunci yang benar](02-tunjangan-tetap-payroll.md) | — | done |
| `03` | [Alur Pendapatan atomik per aksi](03-pendapatan-atomik.md) | 01 | done |
| `04` | [Tandai dokumen diposting saat jurnalnya terbit](04-diposting-saat-jurnal-terbit.md) | 03 | done |
| `05` | [Akrual payroll mengakui utang BPJS dan PPh 21](05-liabilitas-bpjs-pph21.md) | 02 | done |
| `06` | [Tutup tahun menutup 703 dan 603](06-tutup-tahun-703-603.md) | 04 | done |
| `07` | [Penerimaan barang jadi dihitung per-WO, bukan per-attempt](07-penerimaan-barang-jadi-per-wo.md) | — | done |
| `08` | [Toleransi reject dan biaya per unit dihitung per-WO](08-toleransi-reject-per-wo.md) | — | done |
| `09` | [Satu sumber transaksi hanya boleh punya satu jurnal](09-unique-sumber-jurnal.md) | — | ready-for-agent |
| `10` | [Approval tidak bisa disetujui di atas isi dokumen yang sudah berubah](10-approval-snapshot-tidak-berubah.md) | 04 | ready-for-agent |
| `11` | [Data referensi wajib tersedia dari migrasi](11-data-referensi-dari-migrasi.md) | 06 | ready-for-agent |
| `12` | [Tulis stok dan jurnal dikunci di database](12-kunci-tulis-stok-jurnal.md) | 03 | ready-for-agent |
| `13` | [Lampiran dokumen punya satu tempat penyimpanan](13-lampiran-satu-tempat.md) | 12 | ready-for-agent |
| `14` | [Perubahan status dan batas kredit pelanggan meninggalkan jejak](14-riwayat-pelanggan.md) | — | ready-for-agent |
| `15` | [Retur penjualan tidak bisa menghitung satu item dua kali](15-retur-unik-per-item-faktur.md) | 03 | ready-for-agent |
| `16` | [Invoice tidak bisa dibatalkan bila pembayarannya sudah teralokasi](16-pembatalan-invoice-cek-pembayaran.md) | — | ready-for-agent |
| `17` | [Jurnal invoice bertanggal dokumen dan menghormati periode terkunci](17-jurnal-invoice-tanggal-dokumen.md) | — | ready-for-agent |
| `18` | [Satu versi BOM bisa dipakai banyak perintah produksi](18-bom-versi-banyak-spk.md) | — | ready-for-agent |
| `19` | [Varians overhead dihitung dan dijurnal akhir periode](19-varians-overhead.md) | keputusan akun | blocked |
| `20` | [Status bahan siap hanya tercapai bila bahan benar-benar tersedia](20-gerbang-bahan-siap.md) | definisi bahan siap | blocked |
| `21` | [Tarif lembur, BPJS, dan PPh 21 disimpan sebagai data berversi](21-tarif-payroll-berversi.md) | — | done |
| `22` | [BPJS pemberi kerja ikut dihitung dan dijurnal](22-bpjs-pemberi-kerja.md) | 05, 21 | done |
| `23` | [Lembur hari istirahat bisa dihitung](23-lembur-hari-istirahat.md) | 21 + tarif bersumber | blocked |
| `24` | [Notifikasi benar-benar diproduksi oleh kejadian dokumen](24-notifikasi-diproduksi.md) | 10 | ready-for-agent |

Temuan MED dan LOW dari audit yang sama **belum** menjadi tiket; daftarnya ada di laporan audit.



## Lanjutan audit — MED/LOW (25–42)

Tiket bertema; setiap tiket memuat beberapa temuan sejenis di dalam acceptance criteria.

| Tiket | Judul | Blocked by | Status |
|---|---|---|---|
| `25` | [Tabel perantara yang hilang: utang, rekonsiliasi, QC, pajak, diskon](25-tabel-perantara-hilang.md) | Perlu keputusan bentuk `utang`/`piutang`: tabel tersendiri atau tetap turunan dengan aturan yang ditulis. | blocked |
| `26` | [Guard database untuk invoice dan pembayaran](26-guard-invoice-pembayaran.md) | — | ready-for-agent |
| `27` | [Lengkapi kolom audit D-32 di 29 tabel](27-kolom-audit-d32.md) | — | ready-for-agent |
| `28` | [Tanggal dan periode konsisten di semua jurnal](28-tanggal-periode-konsisten.md) | — | ready-for-agent |
| `29` | [Bentuk payroll: transfer 1:N, riwayat hitung, status tidak pasti](29-bentuk-payroll.md) | — | ready-for-agent |
| `30` | [Bentuk biaya produksi: presisi, overhead, SPK batal](30-bentuk-biaya-produksi.md) | Perlu keputusan perlakuan varians overhead (bertabrakan dengan tiket 19). | blocked |
| `31` | [Master, QC per baris, diskon, dan retur](31-master-qc-diskon-retur.md) | — | ready-for-agent |
| `32` | [Satu mekanisme otorisasi dan policy RLS lengkap](32-satu-otorisasi-rls.md) | — | ready-for-agent |
| `33` | [Baris jurnal kas membawa referensi rekening bank](33-referensi-rekening-jurnal.md) | — | ready-for-agent |
| `34` | [Dokumen: FK wajib, status per tipe, riwayat approval tidak bisa disisipi](34-dokumen-fk-status-riwayat.md) | — | ready-for-agent |
| `35` | [Tabel lampiran menggantikan kolom path](35-tabel-lampiran.md) | — | ready-for-agent |
| `36` | [`akun.tipe` untuk klasifikasi neraca vs laba-rugi](36-akun-tipe.md) | — | ready-for-agent |
| `37` | [BOM satu level ditegakkan](37-bom-satu-level.md) | — | ready-for-agent |
| `38` | [Presisi angka sesuai D-56](38-presisi-angka.md) | — | ready-for-agent |
| `39` | [`mutasi_stok` tipe/tanda dan FK sumber jurnal](39-mutasi-tipe-tanda-fk.md) | — | ready-for-agent |
| `40` | [Satukan sinonim status dan nama kolom](40-sinonim-status-nama.md) | — | ready-for-agent |
| `41` | [Prefix nomor dokumen sesuai format](41-prefix-nomor-dokumen.md) | — | ready-for-agent |
| `42` | [Rekonsiliasi baseline dokumen desain](42-rekonsiliasi-baseline-dokumen.md) | — | ready-for-agent |

## Temuan operasional & performa

| Tiket | Judul | Blocked by | Status |
|---|---|---|---|
| `43` | [Hilangkan N+1 query dan loading macet di modul Produksi](43-n-plus-one-dan-loading-produksi.md) | — | ready-for-agent |
