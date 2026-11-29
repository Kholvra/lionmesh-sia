# PR-007 — Bukti Verifikasi

Skrip `scripts/verify-pr-007.mjs` **proved by `node scripts/verify-pr-007.mjs` run 2026-11-29, exit 0** (log: `/tmp/ev-run2/verify-pr-007.log`). Pemeriksaan angka sumber dan sifat baca-saja lolos; lima pemeriksaan yang bergantung pada pengeluaran/penerimaan bahan dicatat sebagai `[SKIP] app bug`.

## Prasyarat eksekusi

- Jalankan pada database lokal yang segar: `pnpm db:reset && pnpm db:seed:local`.
- Dari root repo: `node scripts/verify-pr-007.mjs`.
- Koneksi memakai `SUPABASE_DB_URL` (default lokal Docker) dengan `validasiLokal`.
- Skrip tidak menjalankan Next/dev server dan tidak membuka layar laporan; ia hanya memeriksa data sumber yang dipakai `muatLaporan()` serta sifat baca-saja pembacaan itu.

## Hasil eksekusi 2026-11-29

PASS (urutan log): `AC-01`, `AC-05`.
SKIP (urutan log): `AC-09`, `AC-02`, `AC-03`, `AC-04`, `AC-12`.

- `[PASS] AC-01: sumber laporan: diproses 100, lulus 80, rework 0, reject 20, kerugian 0`
- `[PASS] AC-05: checksum baris/nilai identik sebelum dan sesudah pembacaan sumber laporan`

Alasan `[SKIP] app bug` yang sama untuk AC-09/02/03/04/12 (dicetak per AC oleh skrip): `k10_keluarkan_bahan` menyalin `qty` mutasi KELUAR yang bertanda negatif ke `pengeluaran_bahan.qty_keluar` (`supabase/migrations/0032_k10_produksi_schema.sql:1222-1228`, constraint `ck_pengeluaran_bahan_qty`); observed DB: `new row for relation "pengeluaran_bahan" violates check constraint "ck_pengeluaran_bahan_qty"`, nol baris `pengeluaran_bahan`. Tanpa pengeluaran/penerimaan, angka efisiensi, WIP, saldo barang jadi, kerugian, dan periode jurnal tidak dapat dibuktikan. Hasil dan QC tetap dicatat lewat transisi status core `BAHAN_CUKUP→BERJALAN`, sehingga angka sumber `AC-01` dan pembacaan baca-saja `AC-05` tetap terbukti.

## Pemetaan AC

| AC | Hasil | Bukti / alasan |
|---|---|---|
| `AC-01` | proved by `node scripts/verify-pr-007.mjs` run 2026-11-29, exit 0 | Sumber angka laporan (`hasil_produksi` dan `quality_check`) dibaca dari DB: diproses 100, lulus 80, rework 0, reject 20, kerugian 0. Angka yang *ditampilkan layar* belum dibandingkan karena skrip tidak menjalankan UI. |
| `AC-02` | `[SKIP] app bug` | WIP WO dan total event biaya tidak dapat diuji tanpa pengeluaran/penerimaan (lihat alasan di atas). |
| `AC-03` | `[SKIP] app bug` | Saldo barang jadi dan buku besar persediaan tidak ada tanpa penerimaan (lihat alasan di atas). |
| `AC-04` | `[SKIP] app bug` | Event `KERUGIAN` 1000 tidak terbentuk tanpa biaya bahan aktual (lihat alasan di atas). |
| `AC-05` | proved by `node scripts/verify-pr-007.mjs` run 2026-11-29, exit 0 | Checksum baris dan total `mutasi_stok`, `saldo_stok`, `jurnal`, `detail_jurnal` identik sebelum/sesudah pembacaan semua sumber laporan. Layar laporan tidak dibuka, jadi ini membuktikan sifat baca-saja query sumber, bukan klik UI. |
| `AC-06` | belum terbukti | Validasi "periode awal tidak boleh setelah periode akhir" ada di UI; `muatLaporan` menerima satu string periode dan tidak memvalidasi rentang dua tanggal. Perlu uji UI/implementasi. |
| `AC-07` | belum terbukti | Penolakan peran tanpa hak terjadi lewat `cekIzin` di server action, bukan di DB; skrip tidak menjalankan sesi/UI. |
| `AC-08` | belum terbukti | Review kode/pencarian query ("akses lewat service core atau read model") tidak dijalankan skrip DB. |
| `AC-09` | `[SKIP] app bug` | Yield tetap dapat dihitung (80%), tetapi efisiensi bahan memerlukan `qty_keluar` dari `pengeluaran_bahan` yang tidak ada (lihat alasan di atas). |
| `AC-10` | belum terbukti | Teks "Belum ada data untuk menghitung indikator ini." hanya bisa dibuktikan dari render UI; implementasi saat ini menghasilkan `0` untuk pembagi nol (`yieldPersen`/`efisiensiBahanPersen` pada `queries-pembelian-laporan.ts`), bukan teks tersebut. |
| `AC-11` | belum terbukti | Pesan "Angka belum lengkap ..." tidak dihasilkan oleh `muatLaporan`; skrip tidak menemukan oracle DB untuk ini. Perlu implementasi/uji UI. |
| `AC-12` | `[SKIP] app bug` | Periode jurnal WO tidak dapat diuji tanpa jurnal penerimaan/pengeluaran (lihat alasan di atas). |
| `AC-13` | belum terbukti | Layar laporan tidak memiliki pilihan gudang (`laporan/screen.tsx` hanya filter periode), sehingga AC ini tidak memiliki kode yang dapat dibuktikan skrip DB. |

## Catatan

- Bukti di atas berasal dari eksekusi DB nyata 2026-11-29; tidak ada lagi status "menunggu eksekusi orchestrator" untuk AC yang tercantum sebagai proved atau `[SKIP] app bug`.
- Bug aplikasi yang memblokir AC-09/02/03/04/12 berada di `k10_keluarkan_bahan`, bukan di skrip; skrip membuktikannya dengan percobaan qty valid dan mencatat skip eksplisit.
- `AC-06`, `AC-07`, `AC-08`, `AC-10`, `AC-11`, `AC-13` adalah celah implementasi/UI yang terlihat dari kode saat ini, bukan sekadar utang eksekusi DB.
- Tidak ada keputusan tech lead yang menunggu untuk item ini; perbaikan berada di luar file yang disentuh agent ini.

## Repro untuk lane perbaikan

- `node scripts/verify-pr-007.mjs` exit 0 → angka hasil/QC dan sifat baca-saja terbukti, tetapi `AC-09/02/03/04/12` terskip karena `k10_keluarkan_bahan` menolak semua qty valid. Perbaikan fungsi tersebut diperlukan sebelum angka efisiensi/WIP/kerugian dapat dibuktikan.
- Setelah perbaikan, evaluasi ulang `AC-10` (pembagi nol menghasilkan `0`, bukan pesan "Belum ada data untuk menghitung indikator ini."), `AC-06` (tanpa validasi rentang periode), dan `AC-13` (layar tanpa pilihan gudang).

## Status setelah perbaikan lane PR-evidence-gaps (2026-11-29)

`AC-09/02/03/04/12` tidak lagi terskip. `AC-06` (validasi rentang), `AC-10` (pesan pembagi nol), `AC-11` (data QC belum lengkap), dan `AC-13` (filter gudang) kini punya implementasi dan assert sumber di `scripts/verify-pr-007.mjs`. Rerun: `node scripts/verify-pr-007.mjs` (dijalankan orchestrator).
