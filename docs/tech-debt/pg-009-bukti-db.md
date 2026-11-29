# PG-009: bukti database dan dua placeholder

Status: **bukti DB terverifikasi oleh skrip** (2026-11-29; `node scripts/verify-pg-009.mjs`, exit 0).
Skrip dijalankan dua kali berturut-turut pada database lokal yang sama.

## Skrip pembuktian

`node scripts/verify-pg-009.mjs`

Prasyarat: Supabase lokal hasil reset+seed oleh orchestrator, `SUPABASE_DB_URL`
lokal, `pg` terpasang. Skrip membangun tiga invoice `TERCATAT` untuk satu
pemasok (tanggal berbeda) plus fixture pembanding lewat RPC, membuat rekening
bank uji berlabel unik dan akun Accounting uji, lalu meng-`rollback` semua
tulisan di `finally`. Tarif PPN uji: satu baris `konfigurasi_pajak` berlabel
(`2097-01-01`, `5.00`, bukan tarif regulasi). Seed rekening `0017` tidak diubah.

## AC yang dinyatakan terbukti oleh skrip ini

Semua butir di bawah **proved by `node scripts/verify-pg-009.mjs` run 2026-11-29,
exit 0**; baris PASS aktual tercantum di "Hasil eksekusi" di bawah.
RPC nyata: `catat_pembayaran_pemasok`, `verifikasi_pembayaran_pemasok`,
`catat_hasil_transfer_pemasok`, `batalkan_pembayaran_pemasok`,
`invoice_pemasok_sisa`, `sahkan_invoice_pemasok`. Tabel yang diperiksa:
`dokumen`, `pembayaran_pemasok`, `pembayaran_pemasok_alokasi`,
`invoice_pemasok`, `jurnal`, `detail_jurnal`, `riwayat_status`.

- `AC-01` dan `AC-06` — pembayaran penuh diverifikasi Accounting lalu transfer
  berhasil menutup utang (`LUNAS`, sisa 0) dan membuat tepat satu jurnal
  seimbang Dr `utang_usaha` / Cr `kas_bank`.
- `AC-02` dan `AC-09` — pembayaran sebagian menyisakan selisih dan status
  `DIBAYAR_SEBAGIAN`; pembayaran kedua melunasi menjadi `LUNAS`.
- `AC-03` — satu pembayaran dialokasikan ke tiga invoice tertua; total alokasi
  sama dengan nominal dan urutannya terverifikasi.
- `AC-04` — nominal melebihi total sisa pemasok ditolak dengan pesan yang
  menyebut sisa.
- `AC-05` — nominal `0`, negatif, dan pecahan ditolak.
- `AC-07` — sisa invoice sama dengan total dikurangi alokasi; skrip juga
  membandingkan saldo jurnal 201 sebelum/sesudah transaksi.
- `AC-08` — transfer gagal berstatus `GAGAL_TRANSFER`, tanpa jurnal dan tanpa
  perubahan sisa; pembayaran ulang mengurangi utang sekali saja.
- `AC-10` — bukti transfer wajib saat transfer berhasil; path tersimpan pada
  pembayaran. **Tautan signed URL Storage/PDF-JPG/PNG 5 MB tidak diuji.**
- `AC-11` — periode terkunci dalam savepoint uji menolak transfer berhasil;
  jurnal dan saldo utang tidak berubah; savepoint di-rollback.
- `AC-12` — invoice yang belum `TERCATAT` tidak bisa dialokasikan (pesan DB:
  "Pemasok ini tidak punya utang yang bisa dibayar"; pesan spesifik UI belum
  dibuktikan).
- `AC-13` — riwayat pembayaran dan invoice mencatat `actor_id`/`created_at`.
- `AC-15` — hasil transfer ditolak sebelum verifikasi Accounting.
- `AC-16` — Finance ditolak saat memverifikasi; akun Accounting lain berhasil;
  `diverifikasi_oleh` tersimpan.
- `AC-17` — pembatalan tanpa alasan ditolak; dengan alasan membuat jurnal
  pembalik, status `DIBATALKAN`, sisa invoice pulih, riwayat tercatat.
- `AC-18` — tanggal mundur di periode terbuka diterima dan jurnal memakai
  tanggal itu; tanggal di periode terkunci ditolak.
- `AC-19` — pemohon PR yang invoice-nya sedang dibayar ditolak (peran uji
  diubah ke Finance dalam savepoint agar pemeriksaan pemisahan tugas tercapai).

`AC-14` (alur UI) dan pengujian berkas bukti transfer/storage **belum**
dibuktikan. Screenshot 1280px juga belum diambil.

## Placeholder yang masih butuh keputusan tech lead (tidak diubah)

- `rekening_bank` seed `0017`: "Bank Uji" nomor `0000000000` harus diganti
  dengan rekening perusahaan sebelum produksi (P2 #6). Skrip memakai rekening
  uji sendiri dan tidak memvalidasi nomor seed.
- Bucket privat `bukti-transfer`: kebijakan retensi/penghapusan berkas masih
  butuh keputusan (P2 #6).
- Status `DIPOSTING`, tepi balik status invoice, dan nomor migrasi `0034`
  tetap `D-09`, menunggu konfirmasi.

## Hasil eksekusi (2026-11-29)

`node scripts/verify-pg-009.mjs` → exit 0 (dua kali berturut-turut). Ringkasan:
`15 pemeriksaan lulus (semua tulisan di-rollback).`

- `[PASS] AC-01 dan AC-06` — invoice `LUNAS`; Dr `201` 525 = Cr `102` 525.
- `[PASS] AC-07` — sisa 525 → 425 setelah alokasi 100.
- `[PASS] AC-02 dan AC-09` — `DIBAYAR_SEBAGIAN → LUNAS` setelah pembayaran kedua.
- `[PASS] AC-03` — alokasi ke tiga invoice tertua: 525.00 + 525.00 + 100.00 = 1150.
- `[PASS] AC-04` — nominal 526 melebihi sisa utang pemasok 525.00 → ditolak.
- `[PASS] AC-05` — nominal 0, negatif, pecahan ditolak.
- `[PASS] AC-15` — hasil transfer ditolak sebelum verifikasi.
- `[PASS] AC-10` — bukti transfer wajib; path `uji://bukti-transfer/...pdf` tersimpan.
- `[PASS] AC-16` — Finance ditolak saat verifikasi; akun Accounting lain berhasil.
- `[PASS] AC-08` — `GAGAL_TRANSFER` tanpa jurnal; pembayaran ulang 25 → sisa 0 (utang berkurang sekali).
- `[PASS] AC-13` — riwayat `BUAT → POSTING` pada pembayaran; `BAYAR` pada invoice.
- `[PASS] AC-17` — jurnal pembalik 1; sisa utang pulih +100.
- `[PASS] AC-18 dan AC-11` — jurnal memakai 2097-06-15; periode Juli 2097 terkunci → ditolak.
- `[PASS] AC-12` — invoice `COCOK` belum `TERCATAT` tidak bisa dialokasikan (fixture kini melalui QC final).
- `[PASS] AC-19` — pemohon PR tidak boleh membayar invoice dari permintaannya sendiri.
