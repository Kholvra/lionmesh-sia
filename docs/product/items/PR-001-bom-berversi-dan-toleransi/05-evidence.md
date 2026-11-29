# PR-001 — Bukti Verifikasi

Skrip `scripts/verify-pr-001.mjs` **proved by `node scripts/verify-pr-001.mjs` run 2026-11-29, exit 0** (log: `/tmp/ev-run2/verify-pr-001.log`). Tidak ada `[SKIP]`; semua assertion DB di skrip lolos.

## Prasyarat eksekusi

- Jalankan pada database lokal yang segar: `pnpm db:reset && pnpm db:seed:local`.
- Dari root repo: `node scripts/verify-pr-001.mjs`.
- Koneksi memakai `SUPABASE_DB_URL` (default `postgresql://postgres:postgres@127.0.0.1:54322/postgres`) dan penjaga `validasiLokal` menolak target non-lokal.
- Fixture produk memakai kode unik `PR001-<uuid>`; baris BOM bersifat append-only sehingga pembersihan hanya best-effort pada `k10_idempotensi`.

## Hasil eksekusi 2026-11-29

Baris PASS yang tercatat (urutan log): `AC-05`, `AC-01`, `AC-02`, `AC-03`, `AC-04`, `AC-10`, `AC-11`, `AC-12`, `AC-08`, `AC-13`, `B-03`; diakhiri `[verify-pr-001] selesai — semua pemeriksaan DB lolos.`

- `[PASS] AC-01: versi 1 tersimpan dengan dua komponen bertipe bahan`
- `[PASS] AC-02: versi 1 tetap A+B dan tanggalnya tidak berubah setelah versi 2`
- `[PASS] AC-03: toleransi scrap/reject tersimpan per versi (2.5/1.5 vs 7/6)`
- `[PASS] AC-04: qty 0 dan -1 ditolak DB; nol baris bom_versi (pesan UI tidak diuji)`
- `[PASS] AC-05: produk nonaktif ditolak; nol baris bom_versi`
- `[PASS] AC-08: tiga tabel BOM tidak memiliki kolom stok/harga/harga_rata`
- `[PASS] AC-10: tiga kasus invalid ditolak; nol baris bom_versi/produk_komponen`
- `[PASS] AC-11: berlaku_dari sama/lebih awal ditolak; jumlah versi tetap 2`
- `[PASS] AC-12: empat nilai toleransi di luar rentang ditolak; nol baris tersimpan`
- `[PASS] AC-13: sebelum/sama/di antara/setelah tanggal berlaku sesuai urutan versi`
- `[PASS] B-03: peran authenticated ditolak menulis bom_versi (RLS/grant)`

## Pemetaan AC

| AC | Hasil | Bukti / alasan |
|---|---|---|
| `AC-01` | proved by `node scripts/verify-pr-001.mjs` run 2026-11-29, exit 0 | RPC `k10_simpan_versi_bom` menyimpan 1 versi dengan dua komponen `bahan`; baris `bom`, `bom_versi`, `produk_komponen` dibaca ulang. |
| `AC-02` | proved by `node scripts/verify-pr-001.mjs` run 2026-11-29, exit 0 | Versi 2 hanya berisi komponen A; `berlaku_dari`, toleransi, dan daftar komponen versi 1 dibandingkan sebelum/sesudah. |
| `AC-03` | proved by `node scripts/verify-pr-001.mjs` run 2026-11-29, exit 0 | Toleransi scrap/reject versi 1 = 2.5/1.5 dan versi 2 = 7/6 dibaca langsung dari `bom_versi`. |
| `AC-04` | proved by `node scripts/verify-pr-001.mjs` run 2026-11-29, exit 0 | Qty `0` dan `-1` ditolak (`Baris komponen BOM tidak lengkap atau tidak valid.`) dan nol baris versi tersimpan. Pesan UI persis "Jumlah komponen harus lebih dari nol." belum diuji (butuh UI). |
| `AC-05` | proved by `node scripts/verify-pr-001.mjs` run 2026-11-29, exit 0 | Produk nonaktif ditolak `k10_simpan_versi_bom`; nol baris `bom_versi` untuk produk itu. |
| `AC-06` | belum terbukti | Status `TERJADWAL`/`BERLAKU`/`DIGANTIKAN` diturunkan di `src/core/produksi/queries.ts` (`getBomVersi`), bukan kolom/relasi DB; tidak ada oracle DB untuk status turunan ini. Perlu uji UI/service. |
| `AC-07` | belum terbukti | Ini pemeriksaan `pnpm check:migrations` (konflik nomor migrasi), bukan pemeriksaan data DB; skrip tidak menjalankan gate. |
| `AC-08` | proved by `node scripts/verify-pr-001.mjs` run 2026-11-29, exit 0 | `information_schema.columns` untuk `bom`, `bom_versi`, `produk_komponen` tidak memuat `stok`, `harga`, atau `harga_rata`. |
| `AC-09` | belum terbukti | `pnpm arch:check` dan review query tidak dijalankan skrip. Pemeriksaan tambahan B-03 **proved by `node scripts/verify-pr-001.mjs` run 2026-11-29, exit 0**: `authenticated` ditolak menulis `bom_versi` (RLS/grant). |
| `AC-10` | proved by `node scripts/verify-pr-001.mjs` run 2026-11-29, exit 0 | Versi kosong, komponen duplikat (unique violation), dan komponen bertipe `barang_jadi` ditolak; nol baris versi/komponen tersimpan. Pesan validasi UI tidak diverifikasi. |
| `AC-11` | proved by `node scripts/verify-pr-001.mjs` run 2026-11-29, exit 0 | `berlaku_dari` sama dengan dan lebih awal dari versi terakhir ditolak; jumlah versi tetap 2. |
| `AC-12` | proved by `node scripts/verify-pr-001.mjs` run 2026-11-29, exit 0 | Scrap/reject `-1` dan `100` ditolak; nol baris versi tersimpan. Pesan UI tidak diverifikasi. |
| `AC-13` | proved by `node scripts/verify-pr-001.mjs` run 2026-11-29, exit 0 | Query DB yang sama dengan `getBomVersiBerlaku` (`berlaku_dari <= tanggal`, urutan desc) menghasilkan `null` sebelum versi 1, versi 1 pada tanggal berlaku/di antara, versi 2 setelahnya. Fungsi TypeScript-nya sendiri belum dijalankan directly. |

## Catatan

- Bukti di atas berasal dari eksekusi DB nyata 2026-11-29; tidak ada lagi status "menunggu eksekusi orchestrator" untuk AC yang tercantum sebagai proved.
- `AC-06`, `AC-07`, `AC-09` memerlukan uji UI/gate yang tidak termasuk cakupan skrip DB ini.
- `AC-04`, `AC-10`, `AC-12` membuktikan penolakan di lapisan DB/RPC; kesetaraan pesan validasi UI masih perlu uji manual.
- Tidak ada keputusan tech lead yang menunggu untuk item ini.
