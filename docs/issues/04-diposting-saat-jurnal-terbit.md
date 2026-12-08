# 04: Tandai dokumen diposting saat jurnalnya terbit

**Pemilik:** core dokumen (`FND-004`) + semua penulis jurnal · **Prasyarat:** nomor migrasi dari tech lead
**Gejala:** tidak ada pemanggil yang pernah menandai dokumen terposting, sehingga setiap dokumen yang menjurnal terbaca "setengah posting" dan tutup buku menolak bulannya sendiri.

**Apa yang dibangun:** Setiap dokumen yang menerbitkan jurnal mencatat bahwa ia sudah diposting, dan tutup buku bisa menutup bulan yang berisi penerimaan QC, invoice pemasok, dan pembayaran.

**Blocked by:** 03 (agar hanya ada satu mekanisme, bukan dua)

**Status:** done

- [x] Setiap dokumen yang menerbitkan jurnal menyimpan penanda sudah diposting beserta waktunya, dalam transaksi yang sama dengan jurnalnya.
- [x] Daftar dokumen setengah posting kosong untuk bulan yang seluruh dokumennya sudah terjurnal.
- [x] Tutup periode berhasil pada bulan berisi penerimaan QC, invoice pemasok, dan pembayaran pelanggan.
- [x] Uji negatif: dokumen yang jurnalnya dihapus paksa tetap terdeteksi sebagai setengah posting.
- [x] Dokumen yang sudah diposting tidak bisa kembali ke belum diposting tanpa jurnal pembalik.
- [x] Bukti di PR: tutup periode satu bulan nyata, plus uji negatifnya.

## Bukti

Tanggal: 2026-12-08 · Branch: `issue-04-diposting-saat-jurnal` · Migrasi: `0053_diposting_saat_jurnal.sql`

| AC | Hasil | Bukti |
|---|---|---|
| Setiap dokumen yang menerbitkan jurnal menyimpan penanda dan waktunya | Lulus | Kolom `jurnal.dokumen_id` diisi trigger sebelum insert; trigger setelah insert menyalakan `dokumen.diposting` dan `diposting_at` di transaksi yang sama. |
| Daftar setengah posting kosong untuk bulan yang seluruh dokumennya terjurnal | Lulus | `c010_hitung_setengah_posting(2026, 6..12)` = 0 pada dataset seed. |
| Tutup periode berhasil pada bulan berisi QC, invoice pemasok, dan pembayaran | Lulus | `tutup_periode(2026, 11)` berhasil setelah November dibuka kembali di transaksi uji. |
| Uji negatif: jurnal dihapus paksa tetap terdeteksi | Lulus | Dengan `session_replication_role=replica`, satu jurnal Juni dihapus; `c010_daftar_setengah_posting(2026,6)` memuat dokumennya. |
| Jurnal yang gagal tidak menyalakan diposting | Lulus | Periode dikunci sebelum `post_journal`; dokumen tetap `diposting=false`. |
| Jurnal di luar periode dokumen tidak mengunci periode | Lulus | Jurnal Januari 2027 untuk dokumen Desember 2026 menaut ke dokumen tetapi tidak menyalakan `diposting`; `c010_hitung_setengah_posting(2026,12)=0`. |
| Jurnal tanggal terakhir bulan tetap masuk periode | Lulus | Jurnal 31 Desember 2026 10:00 WIB menyalakan `diposting` dokumen Desember; daftar setengah posting Desember tetap 0. |
| Dokumen terposting tidak bisa kembali tanpa jurnal pembalik | Lulus | Tanpa pembalik, `pindah_status_dokumen(..., 'BATAL', ...)` ditolak. Setelah `reverse_journal`, pembatalan yang sama berhasil. |

Perintah:

```text
pnpm check:migrations              -> ok, 53 berkas
pnpm db:reset && pnpm db:seed     -> selesai
node scripts/verify-issue-04.mjs  -> 9 PASS
pnpm verify                       -> VERIFY_OK
```

Catatan: `SALDO_AWAL` tidak punya dokumen, sehingga jurnalnya tetap `dokumen_id = null`. Jurnal produksi yang sumbernya mutasi stok juga tidak menautkan dokumen; dokumen SPK tetap tertaut lewat jurnal biaya yang memakai id dokumen. Backfill tidak mengubah baris `jurnal` lama (trigger immutable); detektor memetakan jurnal lama lewat `dokumen_untuk_jurnal`. Jendela bulan tetap mengikuti D-68: jurnal di luar periode dokumen tidak menyalakan `diposting` dan tidak mengunci periode dokumen.
