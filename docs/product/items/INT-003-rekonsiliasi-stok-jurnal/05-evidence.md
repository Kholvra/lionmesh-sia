# INT-003 — Bukti Verifikasi

## Prosedur

Prasyarat data uji bersih: `pnpm db:reset && pnpm db:seed:local`. Jalankan dari
akar repo:

```bash
node scripts/verify-int-003.mjs
```

Skrip hanya boleh memakai database lokal Docker. Seluruh fixture, selisih uji,
dan perubahan akun/constraint berada dalam satu transaksi dan di-rollback di
`finally`; pemeriksaan residu memakai koneksi terpisah setelah rollback. Skrip
dapat diulang tanpa `db:reset`. Untuk melihat hasil pada layar, masuk sebagai
`accounting@lionmesh.test` (sandi lokal `lionmesh-dev-2026`) dan buka
`/laporan/rekonsiliasi-stok`; layar hanya membaca lewat core.

Aturan pembulatan (PT-03): `nilai = qty × harga_rata` dihitung dengan
bilangan bulat berskala 4 untuk qty dan harga, lalu dibulatkan **setengah ke
atas ke dua desimal** (`cents = round(qty₄ × harga₄ / 10⁶)`). Perbandingan
memakai toleransi nol pada `numeric(18,4)` dan `numeric(18,2)`.

## Daftar bukti per AC

| AC | Prosedur dalam skrip | Output yang diharapkan |
|---|---|---|
| `AC-01` | Fixture: mutasi MASUK 10 @100, opname ke 8, dua pasangan lain; bandingkan tiap `saldo.qty` dengan `sum(mutasi.qty)`. | Status `lulus` pada data bersih; baris contoh `qtySaldo = 8.0000`, `qtyMutasi = 8.0000`. Suntikan `+0.0001` memunculkan `qty_mutasi` dengan selisih `+0.0001`. |
| `AC-02` | Baca tiap baris `saldo_stok`, hitung `qty × harga_rata` dengan aturan di atas, lalu suntik `nilai +0.01`. | `nilaiSaldoCents = nilaiHitungCents` pada data bersih; suntikan memunculkan `nilai_saldo` dengan selisih `+0.01` pada produk dan gudang uji. |
| `AC-03` | Jumlahkan `saldo_stok.nilai` dan saldo neto baris jurnal pada peran akun 120/121/122 dari `C-009`. Suntik jurnal seimbang dengan debit persediaan `0.01`. | Kedua total sama pada data bersih (`RINGKASAN_INT003`: `totalSaldoCents = totalJurnalCents`). Suntikan memunculkan `jurnal_persediaan` dengan selisih `-0.01`, menyebut ketiga nomor akun. |
| `AC-04` | Suntik `qty +0.0001` dan `nilai tersimpan +0.02` (nilai hitung hanya naik `+0.01`), lalu periksa semua entri `selisih`. | Minimal dua entri; tiap entri memuat kode produk, kode gudang (atau `Semua produk`/`Semua gudang` untuk agregat), dan angka selisih. Entri `nilai_saldo` `+0.01` dan `jurnal_persediaan` `+0.02` tampil; tidak ada entri tanpa label. |
| `AC-05` | Snapshot jumlah/nilai `mutasi_stok`, `saldo_stok`, `jurnal`, `detail_jurnal` sebelum dan sesudah dua kali rekonsiliasi; periksa sumber inti/kueri tidak mengandung DML. | Snapshot identik sebelum dan sesudah. Lulus pemeriksaan statis: layar memanggil `muatRekonsiliasiStok`, inti dan kueri tidak menulis. |
| `AC-06` | Jalankan fungsi core dua kali atas data yang sama dan bandingkan JSON. | Kedua hasil identik (jumlah baris, daftar selisih, ringkasan). |
| `AC-07` | Catat opname uji `qty fisik 8` terhadap saldo `10` (selisih `-2`, mutasi `PENYESUAIAN` dibuat oleh `FND-005`), jurnal penyesuaiannya diposting. Suntik selisih fisik `+0.0001` lalu hitung jumlah mutasi sebelum/sesudah. | Entri `stok_fisik` muncul dengan `keterangan` berisi id opname dan selisih `+0.0001`; jumlah `mutasi_stok` tidak berubah karena rekonsiliasi. Rekonsiliasi tidak membuat mutasi penyesuaian. |
| `AC-08` | Nonaktifkan akun `121` di dalam savepoint, baca akun aktif seperti core, jalankan rekonsiliasi. | `status = "ditolak"`, `akunKurang` memuat `121 (Barang dalam proses)`, pesan: `Akun persediaan belum ditetapkan: 121 (Barang dalam proses).` |
| `AC-09` | Di dalam savepoint, lepas constraint `ck_saldo_stok_qty_non_negative`, sunting saldo menjadi `-1.0000`, jalankan rekonsiliasi. | Entri `saldo_negatif` dengan selisih `-1.0000`; saldo tetap `-1.0000` sesudah rekonsiliasi; constraint kembali setelah savepoint di-rollback. |
| `AC-10` | Buat gudang uji dengan saldo, lalu nonaktifkan (`aktif = false`). | Baris pasangan produk/gudang itu tetap ada dengan `qtySaldo = 4.0000` walaupun gudang nonaktif. |
| `AC-11` | Suntik `qty +0.0001` dan `nilai tersimpan +0.02` pada pasangan yang sama, sehingga beda terhadap hitungan `qty × harga_rata` tepat `0,01`. | Kedua entri (`qty_mutasi`, `nilai_saldo`) tampil dengan selisih masing-masing `+0.0001` dan `+0.01`. |

## Ringkasan mesin

Skrip menutup dengan dua baris yang dipakai penguji:

```text
RINGKASAN_INT003 {"pasangan":<n>,"status":"lulus","totalSaldoCents":"<sen>","totalJurnalCents":"<sen>"}
RESIDU_INT003 {"mutasi":<n>,"saldo":<n>,"jurnal":<n>,"detail":<n>}
```

`RINGKASAN_INT003.status` harus `lulus`; `RESIDU_INT003` harus sama dengan
jumlah baris sebelum fixture (dicetak oleh skrip bila terjadi residu). Baris
`[PASS] AC-01 … AC-11` harus sebelas, dan tidak ada baris `[FAIL]`.

## Batasan bukti

Skrip membuktikan aturan rekonsiliasi dan jalur baca core tanpa menjalankan
layar Next.js; layar `/laporan/rekonsiliasi-stok` memakai fungsi core yang sama
dan diverifikasi statis oleh `AC-05`. Tidak ada migrasi atau seed baru: item ini
hanya membaca `mutasi_stok`, `saldo_stok`, hasil opname (`D-52`), dan jurnal
persediaan. Eksekusi terhadap database lokal dilakukan oleh penguji setelah
dependensi `INT-001` selesai; tidak ada tulisan permanen oleh skrip ini.
