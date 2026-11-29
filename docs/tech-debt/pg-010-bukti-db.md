# PG-010: bukti database dan tiga keputusan sementara

Status: **bukti DB terverifikasi oleh skrip** (2026-11-29; `node scripts/verify-pg-010.mjs`, exit 0).
Skrip dijalankan dua kali berturut-turut pada database lokal yang sama.

## Skrip pembuktian

`node scripts/verify-pg-010.mjs`

Prasyarat: Supabase lokal hasil reset+seed oleh orchestrator, `SUPABASE_DB_URL`
lokal, `pg` terpasang. Skrip membuat rekening bank uji berlabel unik, jenis
sumber jurnal uji berkode valid (`IMPPG010…`) dan lima baris jurnal `kas_bank`
lewat `post_journal`; semua tulisan di-`rollback` di `finally`. Konfigurasi seed
`0018` tidak diubah.

## AC yang dinyatakan terbukti oleh skrip ini

Semua butir di bawah **proved by `node scripts/verify-pg-010.mjs` run 2026-11-29,
exit 0**; baris PASS aktual tercantum di "Hasil eksekusi" di bawah.
RPC nyata: `impor_mutasi_bank`, `cocokkan_mutasi_bank` (lewat helper
`rekonsiliasi_cocokkan_satu`), `pasangkan_mutasi_bank`,
`tandai_selisih_mutasi_bank`, `lepas_pasangan_mutasi_bank`,
`simpan_profil_pemetaan_bank`, `post_journal`. Tabel yang diperiksa:
`impor_mutasi_bank`, `mutasi_bank`, `mutasi_bank_riwayat`, `detail_jurnal`,
`jurnal`, `profil_pemetaan_bank`.

- `AC-01` — berkas uji dua baris diimpor; kedua baris tersimpan sebagai mutasi.
- `AC-02` — impor ulang dengan hash sama ditolak; jumlah mutasi tidak berubah.
- `AC-03` — `p_baris` bukan array ditolak dengan pesan "Berkas tidak memuat
  baris mutasi" (**proksi DB**; parser header CSV ada di lapisan modul/UI).
- `AC-04` — baris dengan tanggal tidak terbaca menolak seluruh impor dan pesan
  menyebut nomor baris; tidak ada mutasi dari berkas itu.
- `AC-05` — mutasi dengan nominal, tanggal dalam jendela, dan referensi yang
  sama dengan baris jurnal kas berstatus `COCOK` dan terhubung ke
  `jurnal_detail_id`.
- `AC-06` — mutasi tanpa pasangan berstatus `BELUM_COCOK` dengan nominalnya.
- `AC-07` — baris jurnal kas tanpa mutasi tampil sebagai sisi buku yang belum
  cocok (dicek lewat query anti-join).
- `AC-08` — pasangan jurnal identik **baru** (belum terpakai `AC-05`) membuat
  mutasi tetap `BELUM_COCOK` (tidak dipasangkan otomatis).
- `AC-09` dan `AC-10` — impor/pencocokan tidak mengubah jumlah jurnal, saldo
  kas, atau saldo utang; tidak ada jurnal baru untuk `SELISIH`.
- `AC-11` — riwayat mencatat aksi `COCOK` dan `SELISIH` dengan `actor_id` dan
  `created_at`.
- `AC-13` — baris di luar bulan periode ditolak dengan pesan yang menyebut
  periode.
- `AC-14` — penandaan `SELISIH` tanpa alasan ditolak; dengan alasan tersimpan
  dan alokasi manual berikutnya menghasilkan `COCOK`.
- `AC-15` — pasangan manual ganda ditolak baik karena mutasi maupun baris
  jurnal sudah berpasangan.
- `AC-16` — Finance ditolak saat mengimpor; Accounting berhasil. (Kerahasiaan
  nomor/nama rekening di layar peran lain tetap UI-only.)
- `AC-17` — profil pemetaan tersimpan dan dapat dipakai ulang (id sama).
  Penolakan kolom yang belum dipetakan terjadi di parser UI, bukan DB.

`AC-03` sisi format CSV, `AC-12` (alur UI tanpa skrip), `AC-16` tampilan field
rekening, `AC-17` penolakan kolom belum dipetakan, dan screenshot 1280px
**belum** dibuktikan skrip ini.

## Keputusan yang masih terbuka (tidak diubah skrip)

1. **Rekening bank** diambil dari `rekening_bank` PG-009 (P2 #6); skrip
   memakai rekening uji sendiri.
2. **Tanpa dimensi rekening pada jurnal** (R-04): pencocokan memakai semua
   baris akun 102, bukan per rekening. Skrip tidak dapat membuktikan R-04
   penuh; risiko pencocokan salah dengan dua rekening bernilai sama tetap ada.
3. **Jendela 3 hari** dari seed `0018` masih placeholder (P2 #7). Skrip hanya
   membaca `rekonsiliasi_jendela_hari()` dan tidak mengubahnya.

Nomor migrasi `0035` dan konfirmasi jendela tetap `D-09`/keputusan tech lead.

## Hasil eksekusi (2026-11-29)

`node scripts/verify-pg-010.mjs` → exit 0 (dua kali berturut-turut). Ringkasan:
`15 pemeriksaan lulus (semua tulisan di-rollback).`

- `[PASS] AC-01` — dua baris berkas uji tersimpan sebagai mutasi.
- `[PASS] AC-02` — impor ulang hash sama ditolak; jumlah mutasi tetap.
- `[PASS] AC-03` — `Berkas tidak memuat baris mutasi` (proksi DB untuk parser CSV).
- `[PASS] AC-04` — `Baris 2 tanggal tidak terbaca`; seluruh impor ditolak.
- `[PASS] AC-13` — `Baris 1 di luar periode 2098-05`.
- `[PASS] AC-05` — mutasi referensi `BUKU-UJI-…-1` cocok 1:1 dengan detail jurnal.
- `[PASS] AC-06` — mutasi tanpa pasangan `BELUM_COCOK`, nominal 750000.00.
- `[PASS] AC-07` — sisi buku tanpa mutasi tampil belum cocok (anti-join).
- `[PASS] AC-08` — dua kandidat jurnal identik baru → `BELUM_COCOK`, keduanya tetap belum berpasangan.
- `[PASS] AC-09 dan AC-10` — jurnal, saldo kas, utang tidak berubah.
- `[PASS] AC-14` — alasan wajib; dengan alasan status `SELISIH` tersimpan.
- `[PASS] AC-11` — riwayat `COCOK`/`SELISIH` mencatat aktor dan `created_at`.
- `[PASS] AC-15` — pasangan manual 1:1 diverifikasi; pasangan ganda ditolak.
- `[PASS] AC-16` — Finance ditolak saat impor; Accounting berhasil mengimpor 1 baris.
- `[PASS] AC-17` — profil pemetaan tersimpan dan dipakai ulang (id sama).
