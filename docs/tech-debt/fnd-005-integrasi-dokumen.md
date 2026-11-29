# FND-005: integrasi dokumen sumber

## Kondisi saat ini

Operasi inventori manual sudah diuji dengan sesi dan izin Gudang. Integrasi QC diuji dengan dokumen sintetis di lingkungan terisolasi; dokumen dan aksi bisnis sebenarnya belum tersedia. Fixture tidak membuktikan transaksi atomik antara status dokumen dan mutasi stok, maupun keamanan saat permintaan diulang.

## Pekerjaan yang dibutuhkan

Saat item pemilik aksi dan dokumen sumber diimplementasikan, pastikan aksi memeriksa izin dan status dokumen di server, mengambil aktor dari sesi, serta hanya memanggil core untuk mutasi stok. Uji dengan dokumen dan sesi nyata: aksi sah, peran salah, dokumen tidak sah atau belum memenuhi syarat, payload yang dipalsukan, rollback, dan permintaan ulang atau bersamaan. Tentukan mekanisme idempotensi sebelum mengaktifkan retry otomatis.

## Dampak

Bukti pada FND-005 belum menjamin alur dokumen produksi aman atau atomik. Jangan menganggap fixture QC sebagai implementasi atau bukti integrasi fitur bisnis yang sebenarnya.

## Tindak lanjut P1 — 2026-11-29

Klaim pada `docs/tech-debt/INTERNAL-tindak-lanjut-2026-11-29.md` baris 47 sudah diverifikasi ulang terhadap worktree ini dan tetap benar: bukti lama memakai tabel/route fixture sintetis, bukan dokumen dan sesi nyata.

### Jalur dokumen nyata yang ditemukan

- Server Action QC penerimaan `catatQcAction` (`src/modules/pengeluaran/qc/actions.ts:20`) memanggil `catatQC` (`src/core/pengadaan/service.ts:280`), yang menjalankan RPC `public.catat_qc_penerimaan` (`supabase/migrations/0014_c013_domain_pengadaan.sql:923`). Satu pemanggilan RPC ini mencakup `UPDATE penerimaan_item`, `catat_mutasi_stok` per baris lulus, `post_journal`, dan `pindah_status_dokumen`. Artinya status dokumen `DITERIMA → QC_LULUS`, mutasi `MASUK`, `saldo_stok`, dan jurnal Dr `persediaan_bahan` / Cr `gr_ir` berada dalam **satu transaksi yang sama**.
- `catat_mutasi_stok` (definisi terakhir `supabase/migrations/0031_bulatkan_mutasi_rupiah.sql:12`) menserialisasi penulisan per pasangan produk–gudang memakai `pg_advisory_xact_lock`, mencabut `EXECUTE` dari `anon`/`authenticated`, serta menolak qty nol, backdate, dan keluar melebihi saldo.
- Jalur lain, `catatQcReturAction` (`src/modules/pendapatan/retur/actions.ts:441`), **tidak** memakai transaksi pembungkus: `catatMutasi`, `postJournal`, dan `pindahStatusDokumen` dipanggil satu per satu lewat client `service_role`. Bila jurnal gagal sesudah mutasi berhasil, mutasi tetap tersimpan sementara dokumen retur belum berstatus `SELESAI`. Ini bukan bukti atomisitas dan sengaja tidak diklaim oleh skrip baru.

### Bukti baru (PROVED — 2026-11-29)

Skrip `scripts/verify-fnd-005-atomic.mjs` ditambahkan. Skrip membangun dokumen nyata lewat RPC produksi (`ajukan_pr`, `periksa_pr`, `setujui_dokumen`, `buat_po`, `catat_penerimaan`) lalu memanggil `catat_qc_penerimaan` dengan aktor yang diambil dari `auth.uid()` (klaim sesi), bukan dari payload. Semua baris uji berada dalam satu transaksi yang di-`ROLLBACK` di akhir, sehingga dapat diulang.

Pemeriksaan yang ditegaskan skrip — **PROVED by `node scripts/verify-fnd-005-atomic.mjs` run 2026-11-29, exit 0** (`/tmp/ev-run2/verify-fnd-005-atomic.log`): 9 `[PASS]`, 0 `[FAIL]`, 0 `[SKIP]`; seluruh baris uji di-`ROLLBACK`.

| Id pemeriksaan | AC / kontrak yang dibuktikan |
|---|---|
| `AC-06/PRE-01` | `AC-06`, `PRE-01`, `B-01`, `INV-04`: peran `authenticated` ditolak memanggil RPC QC penerimaan |
| `PRE-01/B-01` | `PRE-01`, `B-01`: aktor bukan QC tanpa sesi ditolak `pengadaan_assert_peran` |
| `PRE-02/B-01` | `PRE-02`, `B-01`: dokumen tidak ada, versi basi, baris asing, qty lulus melebihi qty diterima ditolak tanpa mutasi |
| `AC-05/POST-01/PRE-01` | `AC-05`, `POST-01`, `PRE-01`: satu RPC mengubah status + mutasi + saldo + jurnal sekaligus; `created_by` mengikuti sesi walaupun payload `p_aktor_id` dipalsukan |
| `IDEM-01` | replay dengan versi lama ditolak; mutasi/jurnal tidak ganda |
| `IDEM-02` | replay dengan versi terbaru ditolak guard status `DITERIMA`; mutasi/jurnal tidak ganda |
| `AC-05/ROLLBACK-MUTASI_STOK` | `AC-05`, `POST-01`, `B-02`: gagal saat insert mutasi → status, saldo, jurnal, riwayat tidak berubah |
| `AC-05/ROLLBACK-JURNAL` | `AC-05`, `POST-01`, `B-02`: gagal saat insert jurnal (sesudah mutasi tertulis) → semua perubahan dibatalkan |
| `AC-05/ROLLBACK-RIWAYAT_STATUS` | `AC-05`, `POST-01`, `B-02`: gagal saat insert riwayat (sesudah `UPDATE dokumen`) → status kembali `DITERIMA`, mutasi dan jurnal hilang |

`node scripts/verify-fnd-005-atomic.mjs` dijalankan 2026-11-29, exit 0: `[PASS] AC-06/PRE-01` (permission denied), `PRE-01/B-01` (aktor bukan QC ditolak), `PRE-02/B-01` (dokumen/versi/baris/qty ditolak), `AC-05/POST-01/PRE-01` (status `DITERIMA→QC_LULUS`; mutasi+saldo 10; jurnal 160.00; actor dari sesi), `IDEM-01` dan `IDEM-02` (replay ditolak tanpa mutasi ganda), serta `AC-05/ROLLBACK-MUTASI_STOK`, `AC-05/ROLLBACK-JURNAL`, `AC-05/ROLLBACK-RIWAYAT_STATUS` (kegagalan disengaja membatalkan seluruh perubahan). versi dokumen dibaca sebagai `bigint` dan dikonversi ke angka sebelum dibandingkan. Tidak ada AC yang di-skip; `catatQcReturAction` tetap di luar cakupan seperti tercatat di atas.

### Putusan idempotensi — butuh tech lead

- Tidak ada kunci idempotensi eksplisit pada `catat_qc_penerimaan` maupun `catat_mutasi_stok`. `mutasi_stok.sumber_id` hanya ber-index, bukan unik, dan tidak memiliki FK ke dokumen sumber.
- Idempotensi jalur penerimaan bersifat **state-based**: status `DITERIMA`, `versi`, dan `SELECT ... FOR UPDATE` pada `penerimaan`. Percobaan ulang dengan versi basi menghasilkan error `Dokumen ini sudah diproses oleh pengguna lain...`; dengan versi terbaru menghasilkan error `QC hanya bisa dicatat pada penerimaan berstatus DITERIMA`. Tidak ada mutasi ganda, tetapi retry tidak menjadi no-op.
- Putusan yang diperlukan: apakah retry otomatis boleh diaktifkan dengan menganggap error di atas sebagai sukses (no-op), atau harus tetap gagal dan di-refresh oleh klien. Selama belum diputus, retry otomatis tidak boleh diaktifkan.

### Sisa celah

- Jalur retur penjualan (`catatQcReturAction`) masih bukan satu transaksi; butuh keputusan/pekerjaan terpisah oleh pemilik modul. Skrip ini tidak membuktikan atomisitas jalur tersebut.
- Server Action TypeScript tidak dipanggil langsung dari Node; skrip membuktikan RPC nyata yang dipanggil aksi beserta batas transaksinya di dalam fungsi database. Verifikasi HTTP/UI melalui sesi browser tidak termasuk.
- Uji kompetisi dua koneksi secara paralel belum dijalankan; skrip menguji replay berurutan. Mekanisme serialisasi (`SELECT ... FOR UPDATE` pada `penerimaan`) hanya diverifikasi dari sumber, bukan dieksekusi secara konkuren.
- Bukti lama `verify-fnd-005-session.mjs` tetap memakai fixture QC sintetis dan tidak diubah oleh pembaruan ini.
